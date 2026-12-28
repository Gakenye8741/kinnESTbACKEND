// src/modules/push/push.controller.ts

import type { NextFunction, Request, Response } from "express";
import {
  deletePushTokenService, getMemberNotificationsService, getUnreadCountService,
  markAllNotificationsReadService, markNotificationReadService, PushError,
  savePushTokenService, sendPushService,
} from "./push.service";


/* ========== HELPERS ========== */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// requireAuth puts `member` and `sessionId` on the request
const getAuth = (req: Request) =>
  req.member && req.sessionId ? { memberId: req.member.id, sessionId: req.sessionId } : undefined;

type Auth = NonNullable<ReturnType<typeof getAuth>>;

/** Checks the login and turns errors into responses. */
const handle =
  (action: (req: Request, res: Response, auth: Auth) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const auth = getAuth(req);
      if (!auth) {
        res.status(401).json({ message: "Not signed in" });
        return;
      }
      await action(req, res, auth);
    } catch (err) {
      if (err instanceof PushError) {
        res.status(err.httpStatus).json({ message: err.message, code: err.code });
        return;
      }
      next(err);
    }
  };

/* ========== DEVICE TOKENS ========== */
export const savePushTokenController = handle(async (req, res, auth) => {
  const { token, platform } = req.body ?? {};
  if (typeof token !== "string" || (platform !== "ios" && platform !== "android")) {
    return res.status(400).json({ message: "token and platform (ios or android) are required" });
  }
  await savePushTokenService({ token, platform, memberId: auth.memberId, sessionId: auth.sessionId });
  res.status(200).json({ message: "Push token saved" });
});

export const deletePushTokenController = handle(async (req, res, auth) => {
  const { token } = req.body ?? {};
  if (typeof token !== "string") return res.status(400).json({ message: "token is required" });
  await deletePushTokenService(auth.memberId, token);
  res.status(200).json({ message: "Push token removed" });
});

export const testPushController = handle(async (_req, res, auth) => {
  await sendPushService([auth.memberId], { title: "Habari 👋", body: "Push is working!", data: { url: "/" } });
  res.status(200).json({ message: "Test push requested" });
});

/* ========== NOTIFICATIONS ========== */
export const getMyNotificationsController = handle(async (_req, res, auth) => {
  const [data, unread] = await Promise.all([
    getMemberNotificationsService(auth.memberId),
    getUnreadCountService(auth.memberId),
  ]);
  res.status(200).json({ data, unread });
});

export const markNotificationReadController = handle(async (req, res, auth) => {
  const id = String(req.params.id);
  if (!UUID.test(id)) return res.status(400).json({ message: "Invalid notification id" });
  const data = await markNotificationReadService(id, auth.memberId);
  res.status(200).json({ data });
});

export const markAllNotificationsReadController = handle(async (_req, res, auth) => {
  await markAllNotificationsReadService(auth.memberId);
  res.status(200).json({ message: "All notifications marked as read" });
});