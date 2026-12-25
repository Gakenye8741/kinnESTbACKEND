// personal.service.ts
import db from "../../drizzle/db";
import { and, asc, count, desc, eq, gt, isNull, lt, or, type SQL } from "drizzle-orm";
import {
  skills, goals, timeCapsules, playlistSongs, suggestions,
  supportRequests, notifications, members,
  type TSelectMembers, type TSelectGoals, type TSelectSuggestions,
  type TSelectSupportRequests, type TSelectNotifications,
} from "../../drizzle/schema";
import type {
  TPage, TSuggestionFilter, TSupportFilter, TNotificationFilter,
  TCreateSkill, TUpdateSkill, TCreateGoal, TUpdateGoal,
  TCreateCapsule, TCreateSong, TUpdateSong,
  TCreateSuggestion, TCreateSupportRequest, TCreateNotification,
} from "../../validators/personal.validator";

/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class PersonalError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "PersonalError";
  }
}

export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType">;

const LEADERS = ["admin", "chairman", "vice_chairman", "secretary", "treasurer", "organising_secretary", "welfare_officer"];
const WELFARE = ["admin", "chairman", "vice_chairman", "secretary", "welfare_officer"];

const isParent = (v: Viewer) => v.memberType === "parent";
const isLeader = (v: Viewer) => LEADERS.includes(v.role);
const isWelfare = (v: Viewer) => WELFARE.includes(v.role);
const isAdmin = (v: Viewer) => v.role === "admin";

const assertCousin = (v: Viewer) => {
  if (isParent(v)) throw new PersonalError("Parents can view only", 403);
};
const assertLeader = (v: Viewer) => {
  if (!isLeader(v)) throw new PersonalError("Leaders only", 403);
};
const assertWelfare = (v: Viewer) => {
  if (!isWelfare(v)) throw new PersonalError("Welfare officers only", 403);
};
const assertAdmin = (v: Viewer) => {
  if (!isAdmin(v)) throw new PersonalError("Admins only", 403);
};
const assertOwnerOrAdmin = (v: Viewer, ownerId: string | null) => {
  assertCousin(v);
  if (ownerId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to change", 403);
};

const person = { id: true, fullName: true, nickname: true, avatarUrl: true } as const;

/* =========================================================
   VIEWER
   ========================================================= */
export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true },
  });
  if (!m) throw new PersonalError("Account is not active", 403);
  return m;
};

/* =========================================================
   1. SKILLS
   ========================================================= */
export const listSkillsService = async (v: Viewer, memberId?: string, page: TPage = { limit: 50 }) => {
  assertCousin(v);
  return db.query.skills.findMany({
    where: and(
      memberId ? eq(skills.memberId, memberId) : undefined,
      page.before ? lt(skills.id, page.before as any) : undefined
    ),
    with: { member: { columns: person } },
    orderBy: [asc(skills.name)],
    limit: page.limit,
  });
};

export const getSkillService = async (v: Viewer, skillId: string) => {
  assertCousin(v);
  const row = await db.query.skills.findFirst({ where: eq(skills.id, skillId), with: { member: { columns: person } } });
  if (!row) throw new PersonalError("Skill not found", 404);
  return row;
};

export const createSkillService = async (v: Viewer, data: TCreateSkill) => {
  assertCousin(v);
  const [row] = await db.insert(skills).values({
    memberId: v.id, name: data.name, canTeach: data.canTeach, description: data.description ?? null,
  }).returning();
  return row!;
};

export const updateSkillService = async (v: Viewer, skillId: string, data: TUpdateSkill) => {
  const before = await db.query.skills.findFirst({ where: eq(skills.id, skillId) });
  if (!before) throw new PersonalError("Skill not found", 404);
  assertOwnerOrAdmin(v, before.memberId);
  const [row] = await db.update(skills).set(data).where(eq(skills.id, skillId)).returning();
  return row!;
};

export const deleteSkillService = async (v: Viewer, skillId: string) => {
  const before = await db.query.skills.findFirst({ where: eq(skills.id, skillId) });
  if (!before) throw new PersonalError("Skill not found", 404);
  assertOwnerOrAdmin(v, before.memberId);
  await db.delete(skills).where(eq(skills.id, skillId));
  return { deleted: skillId };
};

/* =========================================================
   2. GOALS
   ========================================================= */
export const listGoalsService = async (v: Viewer, memberId?: string, page: TPage = { limit: 50 }) => {
  assertCousin(v);
  const target = memberId ?? v.id;
  if (target !== v.id && !isLeader(v)) throw new PersonalError("Not yours to view", 403);
  return db.query.goals.findMany({
    where: eq(goals.memberId, target),
    with: { member: { columns: person }, buddy: { columns: person } },
    orderBy: [desc(goals.createdAt)],
    limit: page.limit,
  });
};

export const getGoalService = async (v: Viewer, goalId: string) => {
  const row = await db.query.goals.findFirst({
    where: eq(goals.id, goalId),
    with: { member: { columns: person }, buddy: { columns: person } },
  });
  if (!row) throw new PersonalError("Goal not found", 404);
  const involved = row.memberId === v.id || row.buddyId === v.id || isLeader(v);
  if (!involved) throw new PersonalError("Not yours to view", 403);
  return row;
};

export const createGoalService = async (v: Viewer, data: TCreateGoal) => {
  assertCousin(v);
  if (data.buddyId) {
    const buddy = await db.query.members.findFirst({ where: eq(members.id, data.buddyId) });
    if (!buddy) throw new PersonalError("Buddy not found", 404);
    if (buddy.id === v.id) throw new PersonalError("Pick someone else as your buddy", 400);
  }
  const [row] = await db.insert(goals).values({
    memberId: v.id,
    buddyId: data.buddyId ?? null,
    title: data.title,
    description: data.description ?? null,
    targetAt: data.targetAt ?? null,
  }).returning();
  return row!;
};

export const updateGoalService = async (v: Viewer, goalId: string, data: TUpdateGoal) => {
  const before = await db.query.goals.findFirst({ where: eq(goals.id, goalId) });
  if (!before) throw new PersonalError("Goal not found", 404);
  if (before.memberId !== v.id && before.buddyId !== v.id && !isAdmin(v))
    throw new PersonalError("Not yours to change", 403);
  if (data.buddyId) {
    const buddy = await db.query.members.findFirst({ where: eq(members.id, data.buddyId) });
    if (!buddy) throw new PersonalError("Buddy not found", 404);
  }
  const [row] = await db.update(goals).set(data).where(eq(goals.id, goalId)).returning();
  return row!;
};

export const deleteGoalService = async (v: Viewer, goalId: string) => {
  const before = await db.query.goals.findFirst({ where: eq(goals.id, goalId) });
  if (!before) throw new PersonalError("Goal not found", 404);
  if (before.memberId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to change", 403);
  await db.delete(goals).where(eq(goals.id, goalId));
  return { deleted: goalId };
};

/* =========================================================
   3. TIME CAPSULES
   ========================================================= */
export const listMyCapsulesService = async (v: Viewer, page: TPage = { limit: 50 }) => {
  assertCousin(v);
  return db.query.timeCapsules.findMany({
    where: eq(timeCapsules.authorId, v.id),
    orderBy: [desc(timeCapsules.opensAt)],
    limit: page.limit,
  });
};

export const listOpenedCapsulesService = async (v: Viewer, page: TPage = { limit: 50 }) => {
  assertCousin(v);
  return db.query.timeCapsules.findMany({
    where: lt(timeCapsules.opensAt, new Date()),
    with: { author: { columns: person } },
    orderBy: [desc(timeCapsules.opensAt)],
    limit: page.limit,
  });
};

export const getCapsuleService = async (v: Viewer, capsuleId: string) => {
  const row = await db.query.timeCapsules.findFirst({
    where: eq(timeCapsules.id, capsuleId),
    with: { author: { columns: person } },
  });
  if (!row) throw new PersonalError("Capsule not found", 404);
  const unlocked = row.opensAt <= new Date();
  // author can see their own sealed capsule; others only when unlocked
  if (!unlocked && row.authorId !== v.id)
    throw new PersonalError("This capsule has not opened yet", 403);
  return row;
};

export const createCapsuleService = async (v: Viewer, data: TCreateCapsule) => {
  assertCousin(v);
  const [row] = await db.insert(timeCapsules).values({
    authorId: v.id, message: data.message, opensAt: data.opensAt,
  }).returning();
  return row!;
};

export const deleteCapsuleService = async (v: Viewer, capsuleId: string) => {
  const before = await db.query.timeCapsules.findFirst({ where: eq(timeCapsules.id, capsuleId) });
  if (!before) throw new PersonalError("Capsule not found", 404);
  if (before.authorId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to change", 403);
  await db.delete(timeCapsules).where(eq(timeCapsules.id, capsuleId));
  return { deleted: capsuleId };
};

/* =========================================================
   4. PLAYLIST
   ========================================================= */
export const listSongsService = async (v: Viewer, page: TPage = { limit: 100 }) => {
  assertCousin(v);
  return db.query.playlistSongs.findMany({
    with: { addedBy: { columns: person } },
    orderBy: [desc(playlistSongs.createdAt)],
    limit: page.limit,
  });
};

export const getSongService = async (v: Viewer, songId: string) => {
  assertCousin(v);
  const row = await db.query.playlistSongs.findFirst({
    where: eq(playlistSongs.id, songId),
    with: { addedBy: { columns: person } },
  });
  if (!row) throw new PersonalError("Song not found", 404);
  return row;
};

export const createSongService = async (v: Viewer, data: TCreateSong) => {
  assertCousin(v);
  const [row] = await db.insert(playlistSongs).values({
    addedById: v.id, title: data.title, artist: data.artist ?? null, link: data.link ?? null,
  }).returning();
  return row!;
};

export const updateSongService = async (v: Viewer, songId: string, data: TUpdateSong) => {
  const before = await db.query.playlistSongs.findFirst({ where: eq(playlistSongs.id, songId) });
  if (!before) throw new PersonalError("Song not found", 404);
  if (before.addedById !== v.id && !isLeader(v)) throw new PersonalError("Not yours to change", 403);
  const [row] = await db.update(playlistSongs).set(data).where(eq(playlistSongs.id, songId)).returning();
  return row!;
};

export const deleteSongService = async (v: Viewer, songId: string) => {
  const before = await db.query.playlistSongs.findFirst({ where: eq(playlistSongs.id, songId) });
  if (!before) throw new PersonalError("Song not found", 404);
  if (before.addedById !== v.id && !isLeader(v)) throw new PersonalError("Not yours to change", 403);
  await db.delete(playlistSongs).where(eq(playlistSongs.id, songId));
  return { deleted: songId };
};

/* =========================================================
   5. SUGGESTIONS (anonymous supported)
   ========================================================= */
const presentSuggestion = (v: Viewer, row: TSelectSuggestions & { author: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null } | null }) => ({
  ...row,
  isMine: row.authorId === v.id,
  // hide author unless admin or it's yours
  author: isAdmin(v) || row.authorId === v.id ? row.author : null,
});

export const listSuggestionsService = async (v: Viewer, page: TSuggestionFilter) => {
  assertCousin(v);
  const rows = await db.query.suggestions.findMany({
    where: and(
      page.status ? eq(suggestions.status, page.status) : undefined,
      page.before ? lt(suggestions.createdAt, page.before) : undefined
    ),
    with: { author: { columns: person } },
    orderBy: [desc(suggestions.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentSuggestion(v, r));
};

export const getSuggestionService = async (v: Viewer, suggestionId: string) => {
  assertCousin(v);
  const row = await db.query.suggestions.findFirst({
    where: eq(suggestions.id, suggestionId),
    with: { author: { columns: person } },
  });
  if (!row) throw new PersonalError("Suggestion not found", 404);
  return presentSuggestion(v, row);
};

export const createSuggestionService = async (v: Viewer, data: TCreateSuggestion) => {
  assertCousin(v);
  const [row] = await db.insert(suggestions).values({
    authorId: data.anonymous ? null : v.id,
    body: data.body,
  }).returning();
  return row!;
};

export const updateSuggestionStatusService = async (v: Viewer, suggestionId: string, status: "open" | "in_progress" | "done") => {
  assertLeader(v);
  const [row] = await db.update(suggestions).set({ status }).where(eq(suggestions.id, suggestionId)).returning();
  if (!row) throw new PersonalError("Suggestion not found", 404);
  return row;
};

export const deleteSuggestionService = async (v: Viewer, suggestionId: string) => {
  const before = await db.query.suggestions.findFirst({ where: eq(suggestions.id, suggestionId) });
  if (!before) throw new PersonalError("Suggestion not found", 404);
  if (before.authorId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to delete", 403);
  await db.delete(suggestions).where(eq(suggestions.id, suggestionId));
  return { deleted: suggestionId };
};

/* =========================================================
   6. SUPPORT REQUESTS
   ========================================================= */
const presentSupport = (v: Viewer, row: TSelectSupportRequests & {
  requester: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null };
  handler: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null };
}) => {
  const involved = row.requesterId === v.id || row.handlerId === v.id || isWelfare(v);
  return {
    ...row,
    // only the two parties or welfare see full details
    details: involved ? row.details : "•••••",
    isRequester: row.requesterId === v.id,
    isHandler: row.handlerId === v.id,
    canRespond: row.handlerId === v.id || isWelfare(v),
  };
};

export const listSupportRequestsService = async (v: Viewer, page: TSupportFilter) => {
  assertCousin(v);
  const scope = page.role ?? "all";
  const where = and(
    page.status ? eq(supportRequests.status, page.status) : undefined,
    scope === "requester" ? eq(supportRequests.requesterId, v.id) : undefined,
    scope === "handler" ? eq(supportRequests.handlerId, v.id) : undefined,
    page.before ? lt(supportRequests.createdAt, page.before) : undefined
  );
  const rows = await db.query.supportRequests.findMany({
    where,
    with: { requester: { columns: person }, handler: { columns: person } },
    orderBy: [desc(supportRequests.createdAt)],
    limit: page.limit,
  });
  // a plain member sees only requests they're involved in; welfare/admin see all
  if (!isWelfare(v)) {
    return rows.filter((r) => r.requesterId === v.id || r.handlerId === v.id).map((r) => presentSupport(v, r));
  }
  return rows.map((r) => presentSupport(v, r));
};

export const getSupportRequestService = async (v: Viewer, requestId: string) => {
  const row = await db.query.supportRequests.findFirst({
    where: eq(supportRequests.id, requestId),
    with: { requester: { columns: person }, handler: { columns: person } },
  });
  if (!row) throw new PersonalError("Request not found", 404);
  if (row.requesterId !== v.id && row.handlerId !== v.id && !isWelfare(v))
    throw new PersonalError("Not yours to view", 403);
  return presentSupport(v, row);
};

export const createSupportRequestService = async (v: Viewer, data: TCreateSupportRequest) => {
  assertCousin(v);
  if (data.handlerId === v.id) throw new PersonalError("Pick someone else to handle this", 400);
  const handler = await db.query.members.findFirst({
    where: and(eq(members.id, data.handlerId), eq(members.isActive, true), isNull(members.deletedAt)),
  });
  if (!handler) throw new PersonalError("Handler not found", 404);
  const [row] = await db.insert(supportRequests).values({
    requesterId: v.id, handlerId: data.handlerId, details: data.details,
  }).returning();
  return row!;
};

export const updateSupportStatusService = async (v: Viewer, requestId: string, status: "open" | "in_progress" | "done") => {
  const before = await db.query.supportRequests.findFirst({ where: eq(supportRequests.id, requestId) });
  if (!before) throw new PersonalError("Request not found", 404);
  const canChange = before.handlerId === v.id || before.requesterId === v.id || isWelfare(v);
  if (!canChange) throw new PersonalError("Not yours to change", 403);
  const [row] = await db.update(supportRequests).set({ status }).where(eq(supportRequests.id, requestId)).returning();
  return row!;
};

export const deleteSupportRequestService = async (v: Viewer, requestId: string) => {
  const before = await db.query.supportRequests.findFirst({ where: eq(supportRequests.id, requestId) });
  if (!before) throw new PersonalError("Request not found", 404);
  if (before.requesterId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to delete", 403);
  await db.delete(supportRequests).where(eq(supportRequests.id, requestId));
  return { deleted: requestId };
};

/* =========================================================
   7. NOTIFICATIONS / REMINDERS
   ========================================================= */
const presentNotification = (v: Viewer, row: TSelectNotifications) => ({
  ...row,
  isMine: row.memberId === v.id,
});

export const listNotificationsService = async (v: Viewer, page: TNotificationFilter) => {
  const rows = await db.query.notifications.findMany({
    where: and(
      eq(notifications.memberId, v.id),
      page.unreadOnly ? isNull(notifications.readAt) : undefined,
      page.before ? lt(notifications.sendAt, page.before) : undefined
    ),
    orderBy: [desc(notifications.sendAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentNotification(v, r));
};

export const countUnreadNotificationsService = async (v: Viewer) => {
  const [r] = await db.select({ total: count() }).from(notifications)
    .where(and(eq(notifications.memberId, v.id), isNull(notifications.readAt)));
  return r?.total ?? 0;
};

export const getNotificationService = async (v: Viewer, notificationId: string) => {
  const row = await db.query.notifications.findFirst({ where: eq(notifications.id, notificationId) });
  if (!row) throw new PersonalError("Notification not found", 404);
  if (row.memberId !== v.id) throw new PersonalError("Not yours to view", 403);
  return row;
};

/** Any cousin can send a reminder to someone else (e.g. a leader nudging the group). */
export const createNotificationService = async (v: Viewer, data: TCreateNotification) => {
  assertCousin(v);
  const target = await db.query.members.findFirst({ where: eq(members.id, data.memberId) });
  if (!target) throw new PersonalError("Member not found", 404);
  if (data.memberId !== v.id && !isLeader(v))
    throw new PersonalError("Only leaders can notify others", 403);
  const [row] = await db.insert(notifications).values({
    memberId: data.memberId,
    title: data.title ?? null,
    message: data.message,
    sendAt: data.sendAt ?? new Date(),
  }).returning();
  return row!;
};

/** Mark as read (or unread) — only the recipient can do this. */
export const markNotificationReadService = async (v: Viewer, notificationId: string, read: boolean) => {
  const before = await db.query.notifications.findFirst({ where: eq(notifications.id, notificationId) });
  if (!before) throw new PersonalError("Notification not found", 404);
  if (before.memberId !== v.id) throw new PersonalError("Not yours to change", 403);
  const [row] = await db.update(notifications)
    .set({ readAt: read ? new Date() : null })
    .where(eq(notifications.id, notificationId))
    .returning();
  return row!;
};

export const markAllNotificationsReadService = async (v: Viewer) => {
  const rows = await db.update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.memberId, v.id), isNull(notifications.readAt)))
    .returning({ id: notifications.id });
  return rows.length;
};

export const deleteNotificationService = async (v: Viewer, notificationId: string) => {
  const before = await db.query.notifications.findFirst({ where: eq(notifications.id, notificationId) });
  if (!before) throw new PersonalError("Notification not found", 404);
  if (before.memberId !== v.id && !isAdmin(v)) throw new PersonalError("Not yours to delete", 403);
  await db.delete(notifications).where(eq(notifications.id, notificationId));
  return { deleted: notificationId };
};