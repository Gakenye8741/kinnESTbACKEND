// src/modules/push/push.routes.ts

import { Router } from "express";
import {
  deletePushTokenController, getMyNotificationsController, markAllNotificationsReadController,
  markNotificationReadController, savePushTokenController, testPushController,
} from "./push.controller";
import { anyAuthenticatedUser } from "../../middleware/auth.middleware";


const pushRouter = Router();

/* ========== DEVICE TOKENS ========== */
pushRouter.post("/push/token", anyAuthenticatedUser, savePushTokenController);
pushRouter.delete("/push/token", anyAuthenticatedUser, deletePushTokenController);
pushRouter.post("/push/test", anyAuthenticatedUser, testPushController);

/* ========== NOTIFICATIONS ========== */
pushRouter.get("/notifications", anyAuthenticatedUser, getMyNotificationsController);
pushRouter.patch("/notifications/read-all", anyAuthenticatedUser, markAllNotificationsReadController);
pushRouter.patch("/notifications/:id/read", anyAuthenticatedUser, markNotificationReadController);

export default pushRouter;