// src/modules/Spotlight/spotlight.controller.ts
import type { RequestHandler } from "express";
import { getPersonOfTheWeekService, SpotlightError } from "./spotlight.service";

export const getPersonOfTheWeek: RequestHandler = async (req, res, next) => {
  try {
    // anyAuthenticatedUser has already set req.member
    res.status(200).json({ data: await getPersonOfTheWeekService(req.member!.id) });
  } catch (err) {
    if (err instanceof SpotlightError) return void res.status(err.httpStatus).json({ error: err.message });
    next(err);
  }
};