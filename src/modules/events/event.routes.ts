// event.routes.ts  (mount at /api/events)
import { Router } from "express";
import {
  cancelMyRsvp,
  createActionItem,
  createActivity,
  createBringItem,
  createDecision,
  createMeeting,
  createPoll,
  deleteActionItem,
  deleteActivity,
  deleteBringItem,
  deleteDecision,
  deleteMeeting,
  deletePoll,
  getActivity,
  getMeeting,
  getPoll,
  getRsvp,
  listActionItems,
  listActivities,
  listAttendance,
  listBringItems,
  listDecisions,
  listMeetings,
  listPolls,
  listRsvps,
  recordAttendance,
  removeVote,
  updateActionItem,
  updateActivity,
  updateBringItem,
  updateMeeting,
  updatePoll,
  upsertRsvp,
  vote,
} from "./event.controller";
import { requireAuth } from "../../middleware/auth.middleware";

const eventRouter = Router();
eventRouter.use(requireAuth);

/* =========================================================
   ACTIVITIES
   ========================================================= */
eventRouter.get("/activities", listActivities);
eventRouter.post("/activities", createActivity);
eventRouter.get("/activities/:activityId", getActivity);
eventRouter.patch("/activities/:activityId", updateActivity);
eventRouter.delete("/activities/:activityId", deleteActivity);

/* =========================================================
   RSVPs + TRANSPORT
   ========================================================= */
eventRouter.get("/activities/:activityId/rsvps", listRsvps);
eventRouter.post("/activities/:activityId/rsvp", upsertRsvp);
eventRouter.delete("/activities/:activityId/rsvp", cancelMyRsvp);
eventRouter.get("/activities/:activityId/rsvps/:memberId", getRsvp);

/* =========================================================
   BRING ITEMS
   ========================================================= */
eventRouter.get("/activities/:activityId/items", listBringItems);
eventRouter.post("/activities/:activityId/items", createBringItem);
eventRouter.patch("/items/:itemId", updateBringItem);
eventRouter.delete("/items/:itemId", deleteBringItem);

/* =========================================================
   POLLS
   ========================================================= */
eventRouter.get("/polls", listPolls);
eventRouter.post("/polls", createPoll);
eventRouter.get("/polls/:pollId", getPoll);
eventRouter.patch("/polls/:pollId", updatePoll);
eventRouter.delete("/polls/:pollId", deletePoll);
eventRouter.post("/polls/:pollId/vote", vote);
eventRouter.delete("/polls/:pollId/vote", removeVote);

/* =========================================================
   MEETINGS + LEADERSHIP
   ========================================================= */
eventRouter.get("/meetings", listMeetings);
eventRouter.post("/meetings", createMeeting);
eventRouter.get("/meetings/:meetingId", getMeeting);
eventRouter.patch("/meetings/:meetingId", updateMeeting);
eventRouter.delete("/meetings/:meetingId", deleteMeeting);

eventRouter.get("/meetings/:meetingId/attendance", listAttendance);
eventRouter.patch("/meetings/:meetingId/attendance/:memberId", recordAttendance);

eventRouter.get("/meetings/:meetingId/action-items", listActionItems);
eventRouter.post("/meetings/:meetingId/action-items", createActionItem);
eventRouter.patch("/action-items/:actionItemId", updateActionItem);
eventRouter.delete("/action-items/:actionItemId", deleteActionItem);

eventRouter.get("/decisions", listDecisions);
eventRouter.post("/decisions", createDecision);
eventRouter.delete("/decisions/:decisionId", deleteDecision);

export default eventRouter;