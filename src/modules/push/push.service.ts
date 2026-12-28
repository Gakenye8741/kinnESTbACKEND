// src/modules/push/push.service.ts

import { and, count, desc, eq, gt, inArray, isNull, lt, lte, ne, or } from "drizzle-orm";
import {
  conversationMembers, members, notifications, pushTickets, pushTokens, sessions,
  TInsertPushTokens, TSelectNotifications, TSelectPushTokens,
} from "../../drizzle/schema";
import db from "../../drizzle/db";


/* ========== CONSTANTS & ERRORS ========== */
const RECEIPT_DELAY_MS = 15 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type PushPayload = { title: string; body: string; data?: Record<string, unknown> };

export class PushError extends Error {
  constructor(
    message: string,
    public readonly code: "TOKEN_INVALID" | "NOTIFICATION_NOT_FOUND" | "DB_ERROR",
    public readonly httpStatus: number = 400
  ) {
    super(message);
    this.name = "PushError";
  }
}

/* ========== EXPO CLIENT ========== */
// expo-server-sdk is ESM only and this backend is CommonJS, so load it with import()
type ExpoSdk = typeof import("expo-server-sdk", { with: { "resolution-mode": "import" } });
type ExpoClient = InstanceType<ExpoSdk["Expo"]>;
type ExpoMessage = Parameters<ExpoClient["chunkPushNotifications"]>[0][number];

let loading: Promise<{ Expo: ExpoSdk["Expo"]; expo: ExpoClient }> | undefined;
const getExpo = () =>
  (loading ??= import("expo-server-sdk").then(({ Expo }) => ({
    Expo,
    expo: new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN }),
  })));

/* ========== DEVICE TOKENS ========== */
/** The same phone may sign in as someone else, so the token moves to them. */
export const savePushTokenService = async (input: TInsertPushTokens): Promise<TSelectPushTokens> => {
  const { Expo } = await getExpo();
  if (!Expo.isExpoPushToken(input.token)) throw new PushError("Invalid push token", "TOKEN_INVALID");
  const [saved] = await db
    .insert(pushTokens)
    .values(input)
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { memberId: input.memberId, sessionId: input.sessionId, platform: input.platform, updatedAt: new Date() },
    })
    .returning();
  if (!saved) throw new PushError("Failed to save push token", "DB_ERROR", 500);
  return saved;
};

export const deletePushTokenService = async (memberId: string, token: string): Promise<void> => {
  await db.delete(pushTokens).where(and(eq(pushTokens.token, token), eq(pushTokens.memberId, memberId)));
};

const removeDeadTokens = async (tokens: string[]): Promise<void> => {
  if (tokens.length) await db.delete(pushTokens).where(inArray(pushTokens.token, tokens));
};

/* ========== SENDING ========== */
/** Push to every signed-in phone of these members. */
export const sendPushService = async (memberIds: string[], payload: PushPayload): Promise<void> => {
  if (!memberIds.length) return;
  const rows = await db
    .select({ token: pushTokens.token })
    .from(pushTokens)
    .innerJoin(sessions, eq(sessions.id, pushTokens.sessionId))
    .innerJoin(members, eq(members.id, pushTokens.memberId))
    .where(and(
      inArray(pushTokens.memberId, memberIds),
      isNull(sessions.revokedAt),
      gt(sessions.expiresAt, new Date()),
      eq(members.isActive, true),
      isNull(members.deletedAt),
    ));

  const { expo } = await getExpo();
  const messages: ExpoMessage[] = rows.map((r) => ({
    to: r.token, sound: "default", channelId: "default", ...payload,
  }));

  for (const chunk of expo.chunkPushNotifications(messages)) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      const waiting: { id: string; token: string }[] = [];
      const dead: string[] = [];
      tickets.forEach((ticket, i) => {
        const token = chunk[i].to as string;
        if (ticket.status === "ok") waiting.push({ id: ticket.id, token });
        else if (ticket.details?.error === "DeviceNotRegistered") dead.push(token);
        else console.error("[PUSH] rejected", ticket.message);
      });
      if (waiting.length) await db.insert(pushTickets).values(waiting).onConflictDoNothing();
      await removeDeadTokens(dead);
    } catch (err) {
      console.error("[PUSH] send failed", err);
    }
  }
};

/** Chat messages: skips the sender and anyone who muted the chat. */
export const pushToConversationService = async (
  conversationId: string,
  senderId: string,
  payload: PushPayload
): Promise<void> => {
  const rows = await db
    .select({ memberId: conversationMembers.memberId })
    .from(conversationMembers)
    .where(and(
      eq(conversationMembers.conversationId, conversationId),
      ne(conversationMembers.memberId, senderId),
      or(isNull(conversationMembers.mutedUntil), lt(conversationMembers.mutedUntil, new Date())),
    ));
  await sendPushService(rows.map((r) => r.memberId), payload);
};

/* ========== IN-APP NOTIFICATIONS ========== */
/** Saved now, pushed by the worker once `sendAt` arrives. */
export const createNotificationsService = async (
  memberIds: string[],
  payload: PushPayload,
  sendAt: Date = new Date()
): Promise<void> => {
  if (!memberIds.length) return;
  await db.insert(notifications).values(memberIds.map((memberId) => ({
    memberId, title: payload.title, message: payload.body, data: payload.data, sendAt,
  })));
};

export const getMemberNotificationsService = (memberId: string, limit = 50): Promise<TSelectNotifications[]> =>
  db.select().from(notifications)
    .where(and(eq(notifications.memberId, memberId), lte(notifications.sendAt, new Date())))
    .orderBy(desc(notifications.sendAt))
    .limit(limit);

export const getUnreadCountService = async (memberId: string): Promise<number> => {
  const [row] = await db.select({ total: count() }).from(notifications).where(and(
    eq(notifications.memberId, memberId), isNull(notifications.readAt), lte(notifications.sendAt, new Date())
  ));
  return row?.total ?? 0;
};

export const markNotificationReadService = async (id: string, memberId: string): Promise<TSelectNotifications> => {
  const [updated] = await db.update(notifications).set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.memberId, memberId)))
    .returning();
  if (!updated) throw new PushError("Notification not found", "NOTIFICATION_NOT_FOUND", 404);
  return updated;
};

export const markAllNotificationsReadService = async (memberId: string): Promise<void> => {
  await db.update(notifications).set({ readAt: new Date() }).where(and(
    eq(notifications.memberId, memberId), isNull(notifications.readAt), lte(notifications.sendAt, new Date())
  ));
};

/* ========== CRON HELPERS ========== */
export const sendDueNotificationsService = async (): Promise<number> => {
  // Claim first, so two servers never send the same row
  const due = db.select({ id: notifications.id }).from(notifications)
    .where(and(isNull(notifications.sentAt), lte(notifications.sendAt, new Date())))
    .limit(100)
    .for("update", { skipLocked: true });
  const claimed = await db.update(notifications).set({ sentAt: new Date() })
    .where(inArray(notifications.id, due))
    .returning();

  for (const n of claimed) {
    try {
      await sendPushService([n.memberId], {
        title: n.title ?? "Cousins Corner",
        body: n.message,
        data: { ...n.data, notificationId: n.id },
      });
    } catch (err) {
      // Put it back so the next run retries it
      console.error("[PUSH] notification failed", err);
      await db.update(notifications).set({ sentAt: null }).where(eq(notifications.id, n.id));
    }
  }
  return claimed.length;
};

export const checkPushReceiptsService = async (): Promise<number> => {
  const rows = await db.select().from(pushTickets)
    .where(lt(pushTickets.createdAt, new Date(Date.now() - RECEIPT_DELAY_MS)))
    .limit(1000);
  const tokenOf = new Map(rows.map((r) => [r.id, r.token]));
  let checked = 0;
  const { expo } = await getExpo();

  for (const ids of expo.chunkPushNotificationReceiptIds([...tokenOf.keys()])) {
    const receipts = await expo.getPushNotificationReceiptsAsync(ids);
    const dead: string[] = [];
    for (const [id, receipt] of Object.entries(receipts)) {
      if (receipt.status === "ok") continue;
      if (receipt.details?.error === "DeviceNotRegistered") dead.push(tokenOf.get(id)!);
      else console.error("[PUSH] delivery failed", receipt.message);
    }
    await removeDeadTokens(dead);
    const done = Object.keys(receipts);
    if (done.length) await db.delete(pushTickets).where(inArray(pushTickets.id, done));
    checked += done.length;
  }

  // Expo drops receipts after about a day
  await db.delete(pushTickets).where(lt(pushTickets.createdAt, new Date(Date.now() - ONE_DAY_MS)));
  return checked;
};