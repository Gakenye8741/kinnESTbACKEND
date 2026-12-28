// src/modules/push/push.routes.ts

import { Router } from "express";
import {
  deletePushTokenController, getMyNotificationsController, markAllNotificationsReadController,
  markNotificationReadController, savePushTokenController, testPushController,
} from "./push.controller";
import { requireAuth } from "../../middleware/auth.middleware";

const pushRouter = Router();

/* ========== DEVICE TOKENS ========== */
pushRouter.post("/push/token", requireAuth, savePushTokenController);
pushRouter.delete("/push/token", requireAuth, deletePushTokenController);
pushRouter.post("/push/test", requireAuth, testPushController);

/* ========== NOTIFICATIONS ========== */
pushRouter.get("/notifications", requireAuth, getMyNotificationsController);
pushRouter.patch("/notifications/read-all", requireAuth, markAllNotificationsReadController);
pushRouter.patch("/notifications/:id/read", requireAuth, markNotificationReadController);

export default pushRouter;