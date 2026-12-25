// personal.routes.ts  (mount at /api/personal)
import { Router } from "express";
import {
  countUnreadNotifications,
  createCapsule,
  createGoal,
  createNotification,
  createSkill,
  createSong,
  createSuggestion,
  createSupportRequest,
  deleteCapsule,
  deleteGoal,
  deleteNotification,
  deleteSkill,
  deleteSong,
  deleteSuggestion,
  deleteSupportRequest,
  getCapsule,
  getGoal,
  getNotification,
  getSkill,
  getSong,
  getSuggestion,
  getSupportRequest,
  listGoals,
  listMyCapsules,
  listNotifications,
  listOpenedCapsules,
  listSkills,
  listSongs,
  listSuggestions,
  listSupportRequests,
  markAllNotificationsRead,
  markNotificationRead,
  updateGoal,
  updateSkill,
  updateSong,
  updateSuggestionStatus,
  updateSupportStatus,
} from "./personal.controller";
import { requireAuth } from "../../middleware/auth.middleware";

const personalRouter = Router();
personalRouter.use(requireAuth);

/* =========================================================
   SKILLS
   ========================================================= */
personalRouter.get("/skills", listSkills);
personalRouter.post("/skills", createSkill);
personalRouter.get("/skills/:skillId", getSkill);
personalRouter.patch("/skills/:skillId", updateSkill);
personalRouter.delete("/skills/:skillId", deleteSkill);

/* =========================================================
   GOALS
   ========================================================= */
personalRouter.get("/goals", listGoals);
personalRouter.post("/goals", createGoal);
personalRouter.get("/goals/:goalId", getGoal);
personalRouter.patch("/goals/:goalId", updateGoal);
personalRouter.delete("/goals/:goalId", deleteGoal);

/* =========================================================
   TIME CAPSULES
   ========================================================= */
personalRouter.get("/capsules", listMyCapsules);
personalRouter.get("/capsules/opened", listOpenedCapsules);
personalRouter.post("/capsules", createCapsule);
personalRouter.get("/capsules/:capsuleId", getCapsule);
personalRouter.delete("/capsules/:capsuleId", deleteCapsule);

/* =========================================================
   PLAYLIST
   ========================================================= */
personalRouter.get("/songs", listSongs);
personalRouter.post("/songs", createSong);
personalRouter.get("/songs/:songId", getSong);
personalRouter.patch("/songs/:songId", updateSong);
personalRouter.delete("/songs/:songId", deleteSong);

/* =========================================================
   SUGGESTIONS
   ========================================================= */
personalRouter.get("/suggestions", listSuggestions);
personalRouter.post("/suggestions", createSuggestion);
personalRouter.get("/suggestions/:suggestionId", getSuggestion);
personalRouter.patch("/suggestions/:suggestionId/status", updateSuggestionStatus);
personalRouter.delete("/suggestions/:suggestionId", deleteSuggestion);

/* =========================================================
   SUPPORT REQUESTS
   ========================================================= */
personalRouter.get("/support-requests", listSupportRequests);
personalRouter.post("/support-requests", createSupportRequest);
personalRouter.get("/support-requests/:requestId", getSupportRequest);
personalRouter.patch("/support-requests/:requestId/status", updateSupportStatus);
personalRouter.delete("/support-requests/:requestId", deleteSupportRequest);

/* =========================================================
   NOTIFICATIONS / REMINDERS
   ========================================================= */
personalRouter.get("/notifications", listNotifications);
personalRouter.get("/notifications/count", countUnreadNotifications);
personalRouter.post("/notifications", createNotification);
personalRouter.post("/notifications/read-all", markAllNotificationsRead);
personalRouter.get("/notifications/:notificationId", getNotification);
personalRouter.patch("/notifications/:notificationId", markNotificationRead);
personalRouter.delete("/notifications/:notificationId", deleteNotification);

export default personalRouter;