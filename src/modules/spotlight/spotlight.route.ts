// src/modules/Spotlight/spotlight.routes.ts
import { Router } from "express";
import { anyAuthenticatedUser } from "../../middleware/auth.middleware";
import { getPersonOfTheWeek } from "./spotlight.controller";

export const spotlightRouter = Router();

// GET /api/spotlight
spotlightRouter.get("/", anyAuthenticatedUser, getPersonOfTheWeek);
export default spotlightRouter;