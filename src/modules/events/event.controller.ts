// event.controller.ts
import { RequestHandler, Response } from "express";
import {
  EventError,
  cancelMyRsvpService,
  createActionItemService,
  createActivityService,
  createBringItemService,
  createDecisionService,
  createMeetingService,
  createPollService,
  deleteActionItemService,
  deleteActivityService,
  deleteBringItemService,
  deleteDecisionService,
  deleteMeetingService,
  deletePollService,
  getActivityService,
  getMeetingService,
  getPollService,
  getRsvpService,
  getViewerService,
  listActionItemsService,
  listActivitiesService,
  listAttendanceService,
  listBringItemsService,
  listDecisionsService,
  listMeetingsService,
  listPollsService,
  listRsvpsService,
  recordAttendanceService,
  removeVoteService,
  updateActionItemService,
  updateActivityService,
  updateBringItemService,
  updateMeetingService,
  updatePollService,
  upsertRsvpService,
  voteService,
} from "./event.service";
import {
  actionItemParamValidator,
  activityFilterValidator,
  activityParamValidator,
  attendanceParamValidator,
  attendanceValidator,
  bringItemParamValidator,
  createActionItemValidator,
  createActivityValidator,
  createBringItemValidator,
  createDecisionValidator,
  createMeetingValidator,
  createPollValidator,
  decisionParamValidator,
  meetingParamValidator,
  optionParamValidator,
  pageValidator,
  pollParamValidator,
  rsvpParamValidator,
  updateActionItemValidator,
  updateActivityValidator,
  updateBringItemValidator,
  updateMeetingValidator,
  updatePollValidator,
  upsertRsvpValidator,
  voteValidator,
} from "../../validators/event.validator";

const sendError = (res: Response, err: unknown): void => {
  if (err instanceof EventError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[EVENT UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   ACTIVITIES
   ========================================================= */
export const listActivities: RequestHandler = async (req, res) => {
  try {
    const query = activityFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listActivitiesService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getActivity: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getActivityService(viewer, params.data.activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createActivity: RequestHandler = async (req, res) => {
  try {
    const body = createActivityValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Activity created.", data: await createActivityService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateActivity: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateActivityValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Activity updated.", data: await updateActivityService(viewer, params.data.activityId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteActivity: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Activity removed.", data: await deleteActivityService(viewer, params.data.activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   RSVPs + TRANSPORT
   ========================================================= */
export const upsertRsvp: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = upsertRsvpValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "RSVP saved.", data: await upsertRsvpService(viewer, params.data.activityId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getRsvp: RequestHandler = async (req, res) => {
  try {
    const params = rsvpParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getRsvpService(viewer, params.data.activityId, params.data.memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listRsvps: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listRsvpsService(viewer, params.data.activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const cancelMyRsvp: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "RSVP cancelled.", data: await cancelMyRsvpService(viewer, params.data.activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   BRING ITEMS
   ========================================================= */
export const listBringItems: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listBringItemsService(viewer, params.data.activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createBringItem: RequestHandler = async (req, res) => {
  try {
    const params = activityParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = createBringItemValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Item added.", data: await createBringItemService(viewer, params.data.activityId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateBringItem: RequestHandler = async (req, res) => {
  try {
    const params = bringItemParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateBringItemValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Item updated.", data: await updateBringItemService(viewer, params.data.itemId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteBringItem: RequestHandler = async (req, res) => {
  try {
    const params = bringItemParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Item removed.", data: await deleteBringItemService(viewer, params.data.itemId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   POLLS
   ========================================================= */
export const listPolls: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const activityId = typeof req.query.activityId === "string" ? req.query.activityId : undefined;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listPollsService(viewer, activityId, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getPoll: RequestHandler = async (req, res) => {
  try {
    const params = pollParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getPollService(viewer, params.data.pollId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createPoll: RequestHandler = async (req, res) => {
  try {
    const body = createPollValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Poll created.", data: await createPollService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updatePoll: RequestHandler = async (req, res) => {
  try {
    const params = pollParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updatePollValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Poll updated.", data: await updatePollService(viewer, params.data.pollId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deletePoll: RequestHandler = async (req, res) => {
  try {
    const params = pollParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Poll removed.", data: await deletePollService(viewer, params.data.pollId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const vote: RequestHandler = async (req, res) => {
  try {
    const params = pollParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = voteValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Vote recorded.", data: await voteService(viewer, params.data.pollId, body.data.optionId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeVote: RequestHandler = async (req, res) => {
  try {
    const params = pollParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Vote removed.", data: await removeVoteService(viewer, params.data.pollId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   MEETINGS
   ========================================================= */
export const listMeetings: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMeetingsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getMeeting: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getMeetingService(viewer, params.data.meetingId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createMeeting: RequestHandler = async (req, res) => {
  try {
    const body = createMeetingValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Meeting created.", data: await createMeetingService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateMeeting: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateMeetingValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Meeting updated.", data: await updateMeetingService(viewer, params.data.meetingId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteMeeting: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Meeting removed.", data: await deleteMeetingService(viewer, params.data.meetingId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ATTENDANCE
   ========================================================= */
export const recordAttendance: RequestHandler = async (req, res) => {
  try {
    const params = attendanceParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = attendanceValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.present ? "Marked present." : "Marked absent.",
      data: await recordAttendanceService(viewer, params.data.meetingId, params.data.memberId, body.data),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAttendance: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAttendanceService(viewer, params.data.meetingId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ACTION ITEMS
   ========================================================= */
export const listActionItems: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listActionItemsService(viewer, params.data.meetingId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createActionItem: RequestHandler = async (req, res) => {
  try {
    const params = meetingParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = createActionItemValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Action item added.", data: await createActionItemService(viewer, params.data.meetingId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateActionItem: RequestHandler = async (req, res) => {
  try {
    const params = actionItemParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateActionItemValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Action item updated.", data: await updateActionItemService(viewer, params.data.actionItemId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteActionItem: RequestHandler = async (req, res) => {
  try {
    const params = actionItemParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Action item removed.", data: await deleteActionItemService(viewer, params.data.actionItemId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   DECISIONS
   ========================================================= */
export const listDecisions: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listDecisionsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createDecision: RequestHandler = async (req, res) => {
  try {
    const body = createDecisionValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Decision recorded.", data: await createDecisionService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteDecision: RequestHandler = async (req, res) => {
  try {
    const params = decisionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Decision removed.", data: await deleteDecisionService(viewer, params.data.decisionId) });
  } catch (err) {
    return sendError(res, err);
  }
};