// santa.routes.ts  (mount at /api/santa)
import { Router } from "express";
import {
  createSanta,
  listSantas,
  getSanta,
  updateSanta,
  closeSanta,
  cancelSanta,
  listParticipants,
  addParticipants,
  removeParticipant,
  drawSanta,
  getMyMatch,
  listMyWishes,
  addWish,
  updateWish,
  deleteWish,
  listHintsToMyPerson,
  sendHintToMyPerson,
  listHintsFromMySanta,
  replyToMySanta,
} from "./santa.controller";
import { adminAuth, requireAuth, requireRole } from "../../middleware/auth.middleware";

const santaRouter = Router();
santaRouter.use(requireAuth);
const organisers = requireRole("admin", "organising_secretary");

/* =========================================================
   ACTIVITY
   ========================================================= */
santaRouter.post("/", adminAuth, createSanta);
santaRouter.get("/", listSantas);
santaRouter.get("/:activityId", getSanta);
santaRouter.patch("/:activityId", organisers, updateSanta);
santaRouter.patch("/:activityId/close", organisers, closeSanta);
santaRouter.patch("/:activityId/cancel", organisers, cancelSanta);

/* =========================================================
   PARTICIPANTS
   ========================================================= */
santaRouter.get("/:activityId/participants", listParticipants);
santaRouter.post("/:activityId/participants", organisers, addParticipants);
santaRouter.delete("/:activityId/participants/:memberId", removeParticipant);

/* =========================================================
   DRAW AND MATCH
   ========================================================= */
santaRouter.post("/:activityId/draw", organisers, drawSanta);
santaRouter.get("/:activityId/my-match", getMyMatch);

/* =========================================================
   WISHES
   ========================================================= */
santaRouter.get("/:activityId/wishes", listMyWishes);
santaRouter.post("/:activityId/wishes", addWish);
santaRouter.patch("/:activityId/wishes/:wishId", updateWish);
santaRouter.delete("/:activityId/wishes/:wishId", deleteWish);

/* =========================================================
   ANONYMOUS HINTS
   ========================================================= */
santaRouter.get("/:activityId/hints/my-person", listHintsToMyPerson);
santaRouter.post("/:activityId/hints/my-person", sendHintToMyPerson);
santaRouter.get("/:activityId/hints/my-santa", listHintsFromMySanta);
santaRouter.post("/:activityId/hints/my-santa", replyToMySanta);

export default santaRouter;