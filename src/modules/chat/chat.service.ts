// chat.service.ts
import db from "../../drizzle/db";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import {
  conversations, conversationMembers, messages, members,
  type TSelectMembers, type TSelectConversations, type TSelectMessages,
} from "../../drizzle/schema";
import { isMyUpload, isMyVideoUpload, isRealImage, isRealVideo, storeImage, storeVideo, smallImage, smallVideo } from "../../middleware/media";
import type {
  TPage, TCreateConversation, TUpdateConversation, TAddMembers,
  TSendMessage, TUpdateMessage,
  TUpdateGroup,
} from "../../validators/chat.validator";
import { pushToConversationService } from "../push/push.service";

/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class ChatError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "ChatError";
  }
}

export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType" | "lowDataMode">;

const person = { id: true, fullName: true, nickname: true, avatarUrl: true } as const;

/** Each helper only changes its own kind of link. */
const lighter = (url: string) => smallVideo(smallImage(url));

/* =========================================================
   VIEWER (same shape as feed)
   ========================================================= */
export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true, lowDataMode: true },
  });
  if (!m) throw new ChatError("Account is not active", 403);
  return m;
};

/* =========================================================
   ACCESS HELPERS
   ========================================================= */
/** Every conversation the viewer belongs to. */
const myConversationIds = async (v: Viewer) => {
  const rows = await db.select({ id: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(eq(conversationMembers.memberId, v.id));
  return rows.map((r) => r.id);
};

/** True only if the viewer is a member of the conversation. */
export const isInConversationService = async (v: Viewer, conversationId: string) => {
  const [row] = await db.select({ id: conversationMembers.conversationId })
    .from(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)))
    .limit(1);
  return !!row;
};

/** Throws unless the viewer is a member. */
const assertInConversation = async (v: Viewer, conversationId: string) => {
  if (!(await isInConversationService(v, conversationId)))
    throw new ChatError("You are not part of this chat", 403);
};

/** Conversation must exist. */
const getConversationRow = async (conversationId: string) => {
  const row = await db.query.conversations.findFirst({ where: eq(conversations.id, conversationId) });
  if (!row) throw new ChatError("Conversation not found", 404);
  return row;
};

/* =========================================================
   1. READING
   ========================================================= */
const conversationShape = {
  conversationMembersAsConversation: {
    columns: { memberId: true, joinedAt: true, lastReadAt: true },
    with: { member: { columns: person } },
  },
} as const;

type ConversationRow = TSelectConversations & {
  conversationMembersAsConversation: {
    memberId: string; joinedAt: Date; lastReadAt: Date | null;
    member: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null };
  }[];
};

const presentConversation = (v: Viewer, row: ConversationRow) => ({
  ...row,
  memberCount: row.conversationMembersAsConversation.length,
  members: row.conversationMembersAsConversation.map((m) => m.member),
  isMember: row.conversationMembersAsConversation.some((m) => m.memberId === v.id),
});

export const listMyConversationsService = async (v: Viewer, page: TPage) => {
  const ids = await myConversationIds(v);
  if (!ids.length) return [];
  const rows = await db.query.conversations.findMany({
    where: inArray(conversations.id, ids),
    with: conversationShape,
    orderBy: [desc(conversations.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentConversation(v, r));
};

export const getConversationService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  const row = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
    with: conversationShape,
  });
  if (!row) throw new ChatError("Conversation not found", 404);
  return presentConversation(v, row);
};

export const listConversationMembersService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  return db.query.conversationMembers.findMany({
    where: eq(conversationMembers.conversationId, conversationId),
    with: { member: { columns: person } },
  });
};

/* =========================================================
   2. CONVERSATIONS — WRITE
   ========================================================= */
/** A new chat or group picture must be a photo this member uploaded through the app. */
const assertMyPicture = (data: object, memberId: string) => {
  const { avatarUrl } = data as { avatarUrl?: string | null };
  if (avatarUrl && !isMyUpload(avatarUrl, memberId))
    throw new ChatError("Upload the photo through the app first");
};

export const createConversationService = async (v: Viewer, data: TCreateConversation) => {
  assertMyPicture(data, v.id);

  // everyone in the list must exist and be active
  const found = await db.query.members.findMany({
    where: and(inArray(members.id, data.memberIds), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true },
  });
  if (found.length !== new Set(data.memberIds).size)
    throw new ChatError("One or more members do not exist", 400);

  // direct chats: exactly two people, and reuse if one already exists
  if (data.kind === "direct") {
    const unique = Array.from(new Set([v.id, ...data.memberIds]));
    if (unique.length !== 2) throw new ChatError("A direct chat is between exactly two people", 400);
    const otherId = unique.find((id) => id !== v.id)!;
    const existing = await db.query.conversations.findFirst({
      where: and(
        eq(conversations.kind, "direct"),
        sql`EXISTS (
          SELECT 1 FROM conversation_members cm1
          WHERE cm1.conversation_id = ${conversations.id} AND cm1.member_id = ${v.id}
        )`,
        sql`EXISTS (
          SELECT 1 FROM conversation_members cm2
          WHERE cm2.conversation_id = ${conversations.id} AND cm2.member_id = ${otherId}
        )`,
        sql`(SELECT COUNT(*) FROM conversation_members cm3 WHERE cm3.conversation_id = ${conversations.id}) = 2`
      ),
    });
    if (existing) return existing;
  }

  return db.transaction(async (tx) => {
    const [conv] = await tx.insert(conversations).values({
      kind: data.kind,
      activityId: data.activityId ?? null,
      title: data.title ?? null,
      description: data.description ?? null,
      avatarUrl: data.avatarUrl ?? null,
    }).returning();
    if (!conv) throw new ChatError("Failed to create conversation", 500);

    const allIds = Array.from(new Set([v.id, ...data.memberIds]));
    await tx.insert(conversationMembers)
      .values(allIds.map((memberId) => ({
        conversationId: conv.id,
        memberId,
        // whoever creates a group can manage it
        role: data.kind !== "direct" && memberId === v.id ? ("admin" as const) : ("member" as const),
      })))
      .onConflictDoNothing();

    return conv;
  });
};

export const updateConversationService = async (v: Viewer, conversationId: string, data: TUpdateConversation) => {
  await assertInConversation(v, conversationId);
  const conv = await getConversationRow(conversationId);
  if (conv.kind === "direct" && data.title) throw new ChatError("Direct chats cannot be renamed", 400);
  assertMyPicture(data, v.id);
  const [updated] = await db.update(conversations).set(data).where(eq(conversations.id, conversationId)).returning();
  return updated!;
};

export const addMembersService = async (v: Viewer, conversationId: string, data: TAddMembers) => {
  await assertInConversation(v, conversationId);
  const conv = await getConversationRow(conversationId);
  if (conv.kind === "direct") throw new ChatError("Cannot add people to a direct chat", 400);

  const found = await db.query.members.findMany({
    where: and(inArray(members.id, data.memberIds), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true },
  });
  if (found.length !== new Set(data.memberIds).size)
    throw new ChatError("One or more members do not exist", 400);

  await db.insert(conversationMembers)
    .values(data.memberIds.map((memberId) => ({ conversationId, memberId })))
    .onConflictDoNothing();

  return listConversationMembersService(v, conversationId);
};

export const removeMemberService = async (v: Viewer, conversationId: string, memberId: string) => {
  const conv = await getConversationRow(conversationId);
  if (conv.kind === "direct") throw new ChatError("Cannot remove people from a direct chat", 400);
  // an admin may remove anyone; otherwise only yourself
  const isAdmin = v.role === "admin";
  if (!isAdmin && v.id !== memberId) throw new ChatError("Not yours to remove", 403);
  await db.delete(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, memberId)));
  return { removed: memberId };
};

export const leaveConversationService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  const conv = await getConversationRow(conversationId);
  if (conv.kind === "direct") throw new ChatError("Cannot leave a direct chat", 400);
  await db.delete(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)));
  return { left: conversationId };
};

export const deleteConversationService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  if (v.role !== "admin") throw new ChatError("Admins only", 403);
  const [row] = await db.delete(conversations).where(eq(conversations.id, conversationId)).returning();
  if (!row) throw new ChatError("Conversation not found", 404);
};

/* =========================================================
   3. MESSAGES — READ
   ========================================================= */
const messageShape = {
  sender: { columns: person },
} as const;

const presentMessage = (v: Viewer, row: TSelectMessages & { sender: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null } }) => ({
  ...row,
  mediaUrl: row.mediaUrl && v.lowDataMode ? lighter(row.mediaUrl) : row.mediaUrl,
});

export const listMessagesService = async (v: Viewer, conversationId: string, page: TPage) => {
  await assertInConversation(v, conversationId);
  const rows = await db.query.messages.findMany({
    where: and(
      eq(messages.conversationId, conversationId),
      isNull(messages.deletedAt),
      page.before ? lt(messages.createdAt, page.before) : undefined
    ),
    with: messageShape,
    orderBy: [desc(messages.createdAt)],
    limit: page.limit,
  });
  return rows.reverse().map((r) => presentMessage(v, r));
};

export const getMessageService = async (v: Viewer, messageId: string) => {
  const row = await db.query.messages.findFirst({
    where: and(eq(messages.id, messageId), isNull(messages.deletedAt)),
    with: { ...messageShape, conversation: true },
  });
  if (!row) throw new ChatError("Message not found", 404);
  if (!(await isInConversationService(v, row.conversationId)))
    throw new ChatError("You are not part of this chat", 403);
  return presentMessage(v, row);
};

export const searchMessagesService = async (v: Viewer, conversationId: string, term: string, page: TPage) => {
  await assertInConversation(v, conversationId);
  const escaped = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db.query.messages.findMany({
    where: and(
      eq(messages.conversationId, conversationId),
      isNull(messages.deletedAt),
      ilike(messages.body, escaped)
    ),
    with: messageShape,
    orderBy: [desc(messages.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentMessage(v, r));
};

export const countUnreadService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  const [cm] = await db.select({ lastReadAt: conversationMembers.lastReadAt })
    .from(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)))
    .limit(1);
  if (!cm) throw new ChatError("Conversation not found", 404);
  const lastRead = cm.lastReadAt ?? new Date(0);
  const [r] = await db.select({ total: count() }).from(messages)
    .where(and(
      eq(messages.conversationId, conversationId),
      isNull(messages.deletedAt),
      gt(messages.createdAt, lastRead)
    ));
  return r?.total ?? 0;
};

/* =========================================================
   4. MESSAGES — WRITE
   ========================================================= */
/** Tells the other people in the chat. Muted members are skipped. */
const notifyNewMessage = async (senderId: string, message: TSelectMessages) => {
  const [conv, sender] = await Promise.all([
    getConversationRow(message.conversationId),
    db.query.members.findFirst({ where: eq(members.id, senderId), columns: { fullName: true, nickname: true } }),
  ]);
  const name = sender?.nickname || sender?.fullName || "A cousin";
  const title = conv.kind === "direct" ? name : conv.title || "Family chat";
  const text = message.body?.slice(0, 140) || "📎 Sent an attachment";

  await pushToConversationService(conv.id, senderId, {
    title,
    body: conv.kind === "direct" ? text : `${name}: ${text}`,
    data: { url: `/chat/${conv.id}?title=${encodeURIComponent(title)}&kind=${conv.kind}` },
  });
};

export const sendMessageService = async (v: Viewer, conversationId: string, data: TSendMessage) => {
  await assertInConversation(v, conversationId);
  if (data.mediaUrl && !isMyUpload(data.mediaUrl, v.id) && !isMyVideoUpload(data.mediaUrl, v.id))
    throw new ChatError("Upload the photo or video through the app first");

  const [row] = await db.insert(messages).values({
    conversationId,
    senderId: v.id,
    body: data.body ?? null,
    mediaUrl: data.mediaUrl ?? null,
  }).returning();
  // Not awaited: a push problem must never stop a message from sending
  notifyNewMessage(v.id, row!).catch((err) => console.error("[CHAT PUSH FAILED]", err));
  return row!;
};

export const updateMessageService = async (v: Viewer, messageId: string, data: TUpdateMessage) => {
  const row = await db.query.messages.findFirst({
    where: and(eq(messages.id, messageId), isNull(messages.deletedAt)),
  });
  if (!row) throw new ChatError("Message not found", 404);
  if (row.senderId !== v.id) throw new ChatError("Not yours to change", 403);
  if (data.mediaUrl && !isMyUpload(data.mediaUrl, v.id) && !isMyVideoUpload(data.mediaUrl, v.id))
    throw new ChatError("Upload the photo through the app first");

  const [updated] = await db.update(messages)
    .set({ ...data, editedAt: new Date() })
    .where(eq(messages.id, messageId))
    .returning();
  return updated!;
};

export const deleteMessageService = async (v: Viewer, messageId: string) => {
  const row = await db.query.messages.findFirst({
    where: and(eq(messages.id, messageId), isNull(messages.deletedAt)),
  });
  if (!row) throw new ChatError("Message not found", 404);
  const isAdmin = v.role === "admin";
  if (row.senderId !== v.id && !isAdmin) throw new ChatError("Not yours to change", 403);
  await db.update(messages).set({ deletedAt: new Date() }).where(eq(messages.id, messageId));
};

export const markReadService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  await db.update(conversationMembers)
    .set({ lastReadAt: new Date() })
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)));
  return { conversationId, lastReadAt: new Date() };
};

/* =========================================================
   5. PHOTOS (reuse the same Cloudinary helper)
   ========================================================= */
export const uploadChatPhotoService = async (v: Viewer, file?: { buffer: Buffer }) => {
  if (!file) throw new ChatError("Attach a photo (field name: photo)");
  if (!isRealImage(file.buffer)) throw new ChatError("Attach a JPG, PNG or WEBP photo");
  try {
    return await storeImage(file.buffer, v.id);
  } catch (err) {
    console.error("[CHAT PHOTO UPLOAD FAILED]", err);
    throw new ChatError("Photo upload failed. Please try again.", 502);
  }
};

export const uploadChatVideoService = async (v: Viewer, file?: { buffer: Buffer }) => {
  if (!file) throw new ChatError("Attach a video (field name: video)");
  if (!isRealVideo(file.buffer)) throw new ChatError("Attach an MP4, MOV or WEBM video");
  try {
    return await storeVideo(file.buffer, v.id);
  } catch (err) {
    console.error("[CHAT VIDEO UPLOAD FAILED]", err);
    throw new ChatError("Video upload failed. Please try again.", 502);
  }
};

/* =========================================================
   0. GROUP ROLE HELPERS
   ========================================================= */
const GROUP_ADMIN = "admin";
const GROUP_MEMBER = "member";

const getMembership = async (conversationId: string, memberId: string) => {
  const [row] = await db.select().from(conversationMembers)
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, memberId)))
    .limit(1);
  return row ?? null;
};

const assertGroupAdmin = async (v: Viewer, conversationId: string) => {
  const conv = await getConversationRow(conversationId);
  if (conv.kind === "direct") throw new ChatError("Not a group", 400);
  const me = await getMembership(conversationId, v.id);
  if (!me) throw new ChatError("You are not part of this chat", 403);
  if (me.role !== GROUP_ADMIN && v.role !== "admin")
    throw new ChatError("Group admins only", 403);
  return conv;
};

/* =========================================================
   0a. WHATSAPP-STYLE CHAT LIST
   ========================================================= */
/**
 * Every conversation the viewer is in, with:
 *  - the last message preview (sender name + body + time)
 *  - unread count (messages after lastReadAt)
 *  - group metadata (member count, my role, muted flag, pinned flag)
 *  - sorted: pinned first, then by lastMessageAt desc
 */
export const listMyChatsService = async (v: Viewer) => {
  const memberships = await db.select().from(conversationMembers)
    .where(eq(conversationMembers.memberId, v.id));
  if (!memberships.length) return [];

  const ids = memberships.map((m) => m.conversationId);

  const convs = await db.query.conversations.findMany({
    where: inArray(conversations.id, ids),
    with: {
      conversationMembersAsConversation: {
        columns: { memberId: true, joinedAt: true, lastReadAt: true, role: true },
        with: { member: { columns: person } },
      },
    },
  });

  const lastMessages = await Promise.all(
    convs.map((c) =>
      db.query.messages.findFirst({
        where: and(eq(messages.conversationId, c.id), isNull(messages.deletedAt)),
        with: { sender: { columns: person } },
        orderBy: [desc(messages.createdAt)],
      })
    )
  );

  const unread = await Promise.all(
    convs.map(async (c) => {
      const mine = memberships.find((m) => m.conversationId === c.id)!;
      const lastRead = mine.lastReadAt ?? new Date(0);
      const [r] = await db.select({ total: count() }).from(messages)
        .where(and(
          eq(messages.conversationId, c.id),
          isNull(messages.deletedAt),
          gt(messages.createdAt, lastRead)
        ));
      return r?.total ?? 0;
    })
  );

  const chats = convs.map((c, i) => {
    const mine = memberships.find((m) => m.conversationId === c.id)!;
    const last = lastMessages[i];
    return {
      id: c.id,
      kind: c.kind,
      title: c.kind === "direct" ? directTitle(c, v.id) : c.title,
      avatarUrl:
        c.kind === "direct"
          ? (c.conversationMembersAsConversation.find((m) => m.memberId !== v.id)?.member.avatarUrl ?? null)
          : c.avatarUrl,
      description: c.description,
      activityId: c.activityId,
      memberCount: c.conversationMembersAsConversation.length,
      members: c.conversationMembersAsConversation.map((m) => m.member),
      myRole: mine.role,
      isMuted: !!mine.mutedUntil && mine.mutedUntil > new Date(),
      mutedUntil: mine.mutedUntil,
      isPinned: !!mine.pinnedAt,
      pinnedAt: mine.pinnedAt,
      lastReadAt: mine.lastReadAt,
      unreadCount: unread[i],
      lastMessage: last
        ? {
            id: last.id,
            body: last.body,
            mediaUrl: last.mediaUrl && v.lowDataMode ? lighter(last.mediaUrl) : last.mediaUrl,
            senderId: last.senderId,
            senderName: last.sender.fullName,
            createdAt: last.createdAt,
          }
        : null,
      lastMessageAt: last?.createdAt ?? null,
    };
  });

  // pinned first, then most recent
  return chats.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const at = a.lastMessageAt?.getTime() ?? 0;
    const bt = b.lastMessageAt?.getTime() ?? 0;
    return bt - at;
  });
};

/** For a direct chat, show the other person's name instead of a title. */
function directTitle(
  c: { kind: string; title: string | null; conversationMembersAsConversation: { memberId: string; member: { fullName: string } }[] },
  myId: string
): string | null {
  if (c.kind !== "direct") return c.title;
  const other = c.conversationMembersAsConversation.find((m) => m.memberId !== myId);
  return other?.member.fullName ?? c.title;
}

/* =========================================================
   0b. GROUP INFO / EDIT / ADMIN / MUTE / PIN
   ========================================================= */
export const updateGroupService = async (v: Viewer, conversationId: string, data: TUpdateGroup) => {
  await assertGroupAdmin(v, conversationId);
  assertMyPicture(data, v.id);
  const [updated] = await db.update(conversations).set(data).where(eq(conversations.id, conversationId)).returning();
  if (!updated) throw new ChatError("Conversation not found", 404);
  return updated;
};

export const setMemberRoleService = async (v: Viewer, conversationId: string, memberId: string, role: "admin" | "member") => {
  await assertGroupAdmin(v, conversationId);
  if (v.id === memberId && role === GROUP_MEMBER)
    throw new ChatError("You cannot demote yourself", 400);
  const [updated] = await db.update(conversationMembers)
    .set({ role })
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, memberId)))
    .returning();
  if (!updated) throw new ChatError("Member not in this group", 404);
  return updated;
};

export const muteConversationService = async (v: Viewer, conversationId: string, mutedUntil: Date | null) => {
  await assertInConversation(v, conversationId);
  const [updated] = await db.update(conversationMembers)
    .set({ mutedUntil })
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)))
    .returning();
  if (!updated) throw new ChatError("Conversation not found", 404);
  return updated;
};

export const pinConversationService = async (v: Viewer, conversationId: string, pinned: boolean) => {
  await assertInConversation(v, conversationId);
  const [updated] = await db.update(conversationMembers)
    .set({ pinnedAt: pinned ? new Date() : null })
    .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.memberId, v.id)))
    .returning();
  if (!updated) throw new ChatError("Conversation not found", 404);
  return updated;
};

/* =========================================================
   0c. PINNED MESSAGES
   ========================================================= */
// A pinned message is just a message flagged in-memory via conversationMembers.pinnedAt on the
// conversation. For per-message pinning we add a tiny helper table later — for now we expose
// the latest message as the "pinned preview" which is what WhatsApp shows at the top.
export const getPinnedMessageService = async (v: Viewer, conversationId: string) => {
  await assertInConversation(v, conversationId);
  const row = await db.query.messages.findFirst({
    where: and(eq(messages.conversationId, conversationId), isNotNull(messages.pinnedAt), isNull(messages.deletedAt)),
    with: { sender: { columns: person } },
    orderBy: [desc(messages.pinnedAt)],
  });
  return row ? presentMessage(v, row) : null;
};

export const pinMessageService = async (v: Viewer, messageId: string, pinned: boolean) => {
  const row = await db.query.messages.findFirst({ where: eq(messages.id, messageId) });
  if (!row) throw new ChatError("Message not found", 404);
  await assertInConversation(v, row.conversationId);
  const [updated] = await db.update(messages)
    .set({ pinnedAt: pinned ? new Date() : null })
    .where(eq(messages.id, messageId))
    .returning();
  return updated!;
};