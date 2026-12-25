// src/middlewares/auth.middleware.ts
import { RequestHandler } from "express";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { TSelectMembers } from "../drizzle/schema";
import { getActiveSessionByTokenHashService } from "../modules/Auth/Auth.service";


export const SESSION_COOKIE_NAME = "cousins_session";
export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

declare global {
  namespace Express {
    interface Request {
      member?: { id: string; role: TSelectMembers["role"] };
      sessionId?: string;
    }
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const session = token ? await getActiveSessionByTokenHashService(hashToken(token)) : undefined;
    if (!session) return void res.status(401).json({ error: "Please log in." });
    req.member = { id: session.member.id, role: session.member.role };
    req.sessionId = session.id;
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole = (...roles: TSelectMembers["role"][]): RequestHandler => (req, res, next) => {
  if (!req.member || !roles.includes(req.member.role))
    return void res.status(403).json({ error: "You are not allowed to do that." });
  next();
};

export const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });