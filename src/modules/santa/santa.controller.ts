// santa.controller.ts
import { RequestHandler, Response } from "express";
import {
  SantaError,
  addParticipantsService,
  addWishService,
  cancelSantaService,
  closeSantaService,
  createSantaService,
  deleteWishService,
  drawSantaService,
  getMyMatchService,
  getSantaService,
  getViewerService,
  listHintsService,
  listMyWishesService,
  listParticipantsService,
  listSantasService,
  removeParticipantService,
  sendHintService,
  updateSantaService,
  updateWishService,
} from "./santa.service";
import {
  activityParamValidator,
  addWishValidator,
  createSantaValidator,
  hintValidator,
  participantParamValidator,
  participantsValidator,
  updateSantaValidator,
  updateWishValidator,
  wishParamValidator,
} from "../../validators/santa.validator";

/* =========================================================
   UTILS
   ========================================================= */
const sendError = (res: Response, err: unknown): void => {
  if (err instanceof SantaError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[SANTA UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   ACTIVITY
   ========================================================= */
export const createSanta: RequestHandler = async (req, res) => {
  try {
    const parsedBody = createSantaValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ santa: await createSantaService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listSantas: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ santas: await listSantasService() });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getSanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ santa: await getSantaService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateSanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const parsedBody = updateSantaValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ santa: await updateSantaService(viewer, activityId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const closeSanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ santa: await closeSantaService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const cancelSanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ santa: await cancelSantaService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PARTICIPANTS
   ========================================================= */
export const listParticipants: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ participants: await listParticipantsService(activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addParticipants: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const parsedBody = participantsValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { memberIds } = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ participants: await addParticipantsService(viewer, activityId, memberIds) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeParticipant: RequestHandler = async (req, res) => {
  try {
    const parsedParams = participantParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId, memberId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    await removeParticipantService(viewer, activityId, memberId);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   DRAW AND MATCH
   ========================================================= */
export const drawSanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ result: await drawSantaService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getMyMatch: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.set("Cache-Control", "no-store");
    res.json({ match: await getMyMatchService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   WISHES
   ========================================================= */
export const listMyWishes: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ wishes: await listMyWishesService(viewer, activityId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addWish: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const parsedBody = addWishValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ wish: await addWishService(viewer, activityId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateWish: RequestHandler = async (req, res) => {
  try {
    const parsedParams = wishParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId, wishId } = parsedParams.data;
    const parsedBody = updateWishValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ wish: await updateWishService(viewer, activityId, wishId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteWish: RequestHandler = async (req, res) => {
  try {
    const parsedParams = wishParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId, wishId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    await deleteWishService(viewer, activityId, wishId);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ANONYMOUS HINTS
   ========================================================= */
export const listHintsToMyPerson: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.set("Cache-Control", "no-store");
    res.json({ hints: await listHintsService(viewer, activityId, "giver") });
  } catch (err) {
    return sendError(res, err);
  }
};

export const sendHintToMyPerson: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const parsedBody = hintValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { body } = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ hints: await sendHintService(viewer, activityId, "giver", body) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listHintsFromMySanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const viewer = await getViewerService(req.member!.id);
    res.set("Cache-Control", "no-store");
    res.json({ hints: await listHintsService(viewer, activityId, "receiver") });
  } catch (err) {
    return sendError(res, err);
  }
};

export const replyToMySanta: RequestHandler = async (req, res) => {
  try {
    const parsedParams = activityParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { activityId } = parsedParams.data;
    const parsedBody = hintValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { body } = parsedBody.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ hints: await sendHintService(viewer, activityId, "receiver", body) });
  } catch (err) {
    return sendError(res, err);
  }
};