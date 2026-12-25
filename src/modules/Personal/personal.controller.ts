// personal.controller.ts
import { RequestHandler, Response } from "express";
import {
  PersonalError,
  countUnreadNotificationsService,
  createCapsuleService,
  createGoalService,
  createNotificationService,
  createSkillService,
  createSongService,
  createSuggestionService,
  createSupportRequestService,
  deleteCapsuleService,
  deleteGoalService,
  deleteNotificationService,
  deleteSkillService,
  deleteSongService,
  deleteSuggestionService,
  deleteSupportRequestService,
  getCapsuleService,
  getGoalService,
  getNotificationService,
  getSkillService,
  getSongService,
  getSuggestionService,
  getSupportRequestService,
  getViewerService,
  listGoalsService,
  listMyCapsulesService,
  listNotificationsService,
  listOpenedCapsulesService,
  listSkillsService,
  listSongsService,
  listSuggestionsService,
  listSupportRequestsService,
  markAllNotificationsReadService,
  markNotificationReadService,
  updateGoalService,
  updateSkillService,
  updateSongService,
  updateSuggestionStatusService,
  updateSupportStatusService,
} from "./personal.service";
import {
  capsuleParamValidator,
  createCapsuleValidator,
  createGoalValidator,
  createNotificationValidator,
  createSkillValidator,
  createSongValidator,
  createSuggestionValidator,
  createSupportRequestValidator,
  goalParamValidator,
  memberParamValidator,
  notificationFilterValidator,
  notificationParamValidator,
  pageValidator,
  skillParamValidator,
  songParamValidator,
  suggestionFilterValidator,
  suggestionParamValidator,
  supportFilterValidator,
  supportParamValidator,
  updateGoalValidator,
  updateNotificationValidator,
  updateSkillValidator,
  updateSongValidator,
  updateSuggestionStatusValidator,
  updateSupportStatusValidator,
} from "../../validators/personal.validator";

const sendError = (res: Response, err: unknown): void => {
  if (err instanceof PersonalError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[PERSONAL UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   SKILLS
   ========================================================= */
export const listSkills: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const memberId = typeof req.query.memberId === "string" ? req.query.memberId : undefined;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listSkillsService(viewer, memberId, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getSkill: RequestHandler = async (req, res) => {
  try {
    const params = skillParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getSkillService(viewer, params.data.skillId) });
  } catch (err) { return sendError(res, err); }
};

export const createSkill: RequestHandler = async (req, res) => {
  try {
    const body = createSkillValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Skill added.", data: await createSkillService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const updateSkill: RequestHandler = async (req, res) => {
  try {
    const params = skillParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateSkillValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Skill updated.", data: await updateSkillService(viewer, params.data.skillId, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const deleteSkill: RequestHandler = async (req, res) => {
  try {
    const params = skillParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Skill removed.", data: await deleteSkillService(viewer, params.data.skillId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   GOALS
   ========================================================= */
export const listGoals: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const memberId = typeof req.query.memberId === "string" ? req.query.memberId : undefined;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listGoalsService(viewer, memberId, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getGoal: RequestHandler = async (req, res) => {
  try {
    const params = goalParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getGoalService(viewer, params.data.goalId) });
  } catch (err) { return sendError(res, err); }
};

export const createGoal: RequestHandler = async (req, res) => {
  try {
    const body = createGoalValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Goal created.", data: await createGoalService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const updateGoal: RequestHandler = async (req, res) => {
  try {
    const params = goalParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateGoalValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Goal updated.", data: await updateGoalService(viewer, params.data.goalId, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const deleteGoal: RequestHandler = async (req, res) => {
  try {
    const params = goalParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Goal removed.", data: await deleteGoalService(viewer, params.data.goalId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   TIME CAPSULES
   ========================================================= */
export const listMyCapsules: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyCapsulesService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const listOpenedCapsules: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listOpenedCapsulesService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getCapsule: RequestHandler = async (req, res) => {
  try {
    const params = capsuleParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getCapsuleService(viewer, params.data.capsuleId) });
  } catch (err) { return sendError(res, err); }
};

export const createCapsule: RequestHandler = async (req, res) => {
  try {
    const body = createCapsuleValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Time capsule sealed.", data: await createCapsuleService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const deleteCapsule: RequestHandler = async (req, res) => {
  try {
    const params = capsuleParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Capsule removed.", data: await deleteCapsuleService(viewer, params.data.capsuleId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   PLAYLIST
   ========================================================= */
export const listSongs: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listSongsService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getSong: RequestHandler = async (req, res) => {
  try {
    const params = songParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getSongService(viewer, params.data.songId) });
  } catch (err) { return sendError(res, err); }
};

export const createSong: RequestHandler = async (req, res) => {
  try {
    const body = createSongValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Song added.", data: await createSongService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const updateSong: RequestHandler = async (req, res) => {
  try {
    const params = songParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateSongValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Song updated.", data: await updateSongService(viewer, params.data.songId, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const deleteSong: RequestHandler = async (req, res) => {
  try {
    const params = songParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Song removed.", data: await deleteSongService(viewer, params.data.songId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   SUGGESTIONS
   ========================================================= */
export const listSuggestions: RequestHandler = async (req, res) => {
  try {
    const query = suggestionFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listSuggestionsService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getSuggestion: RequestHandler = async (req, res) => {
  try {
    const params = suggestionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getSuggestionService(viewer, params.data.suggestionId) });
  } catch (err) { return sendError(res, err); }
};

export const createSuggestion: RequestHandler = async (req, res) => {
  try {
    const body = createSuggestionValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Suggestion submitted.", data: await createSuggestionService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const updateSuggestionStatus: RequestHandler = async (req, res) => {
  try {
    const params = suggestionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateSuggestionStatusValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Suggestion status updated.", data: await updateSuggestionStatusService(viewer, params.data.suggestionId, body.data.status) });
  } catch (err) { return sendError(res, err); }
};

export const deleteSuggestion: RequestHandler = async (req, res) => {
  try {
    const params = suggestionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Suggestion removed.", data: await deleteSuggestionService(viewer, params.data.suggestionId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   SUPPORT REQUESTS
   ========================================================= */
export const listSupportRequests: RequestHandler = async (req, res) => {
  try {
    const query = supportFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listSupportRequestsService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const getSupportRequest: RequestHandler = async (req, res) => {
  try {
    const params = supportParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getSupportRequestService(viewer, params.data.requestId) });
  } catch (err) { return sendError(res, err); }
};

export const createSupportRequest: RequestHandler = async (req, res) => {
  try {
    const body = createSupportRequestValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Request sent.", data: await createSupportRequestService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const updateSupportStatus: RequestHandler = async (req, res) => {
  try {
    const params = supportParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateSupportStatusValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Request status updated.", data: await updateSupportStatusService(viewer, params.data.requestId, body.data.status) });
  } catch (err) { return sendError(res, err); }
};

export const deleteSupportRequest: RequestHandler = async (req, res) => {
  try {
    const params = supportParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Request removed.", data: await deleteSupportRequestService(viewer, params.data.requestId) });
  } catch (err) { return sendError(res, err); }
};

/* =========================================================
   NOTIFICATIONS / REMINDERS
   ========================================================= */
export const listNotifications: RequestHandler = async (req, res) => {
  try {
    const query = notificationFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listNotificationsService(viewer, query.data) });
  } catch (err) { return sendError(res, err); }
};

export const countUnreadNotifications: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countUnreadNotificationsService(viewer) });
  } catch (err) { return sendError(res, err); }
};

export const getNotification: RequestHandler = async (req, res) => {
  try {
    const params = notificationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getNotificationService(viewer, params.data.notificationId) });
  } catch (err) { return sendError(res, err); }
};

export const createNotification: RequestHandler = async (req, res) => {
  try {
    const body = createNotificationValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Notification sent.", data: await createNotificationService(viewer, body.data) });
  } catch (err) { return sendError(res, err); }
};

export const markNotificationRead: RequestHandler = async (req, res) => {
  try {
    const params = notificationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateNotificationValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.read ? "Marked as read." : "Marked as unread.",
      data: await markNotificationReadService(viewer, params.data.notificationId, body.data.read ?? true),
    });
  } catch (err) { return sendError(res, err); }
};

export const markAllNotificationsRead: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    const count = await markAllNotificationsReadService(viewer);
    res.json({ message: `Marked ${count} notification(s) as read.`, data: count });
  } catch (err) { return sendError(res, err); }
};

export const deleteNotification: RequestHandler = async (req, res) => {
  try {
    const params = notificationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Notification removed.", data: await deleteNotificationService(viewer, params.data.notificationId) });
  } catch (err) { return sendError(res, err); }
};