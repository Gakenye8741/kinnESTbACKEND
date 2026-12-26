// src/middlewares/auth.middleware.ts
import { RequestHandler } from "express";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { TSelectMembers } from "../drizzle/schema";
import { getActiveSessionByTokenHashService } from "../modules/Auth/Auth.service";

// =========================================================
//  CONSTANTS + TYPES
// =========================================================
export const SESSION_COOKIE_NAME = "cousins_session";

/** Real role union from your Drizzle schema. */
export type FamilyRole = TSelectMembers["role"];

export const hashToken = (t: string): string =>
  crypto.createHash("sha256").update(t).digest("hex");

declare global {
  namespace Express {
    interface Request {
      member?: { id: string; role: FamilyRole };
      sessionId?: string;
    }
  }
}

// =========================================================
//  SESSION LOOKUP (cookie → member + role)
// =========================================================
const lookupSession = async (token: string | undefined) => {
  if (!token) return undefined;
  return getActiveSessionByTokenHashService(hashToken(token));
};

// =========================================================
//  LOW-LEVEL GUARDS (existing API — unchanged)
// =========================================================

/**
 * Requires a valid session cookie. Returns 401 if missing/invalid.
 * On success, attaches `req.member` and `req.sessionId`.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const session = await lookupSession(token);

    if (!session) {
      return void res.status(401).json({ error: "Please log in." });
    }

    req.member = { id: session.member.id, role: session.member.role };
    req.sessionId = session.id;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Requires `req.member.role` to be one of `roles`. Must run after `requireAuth`.
 * Returns 403 otherwise.
 */
export const requireRole =
  (...roles: FamilyRole[]): RequestHandler =>
  (req, res, next) => {
    if (!req.member || !roles.includes(req.member.role)) {
      return void res
        .status(403)
        .json({ error: "You are not allowed to do that." });
    }
    next();
  };

// =========================================================
//  FACTORY API (mirrors Pasted text.txt style)
// =========================================================

/**
 * Combined session auth + role check.
 * `requiredRoles === "any"` → any authenticated member allowed.
 * Otherwise only members whose role is in the list.
 */
export const authMiddleware = (
  requiredRoles: FamilyRole | FamilyRole[] | "any"
): RequestHandler => {
  const allowed: FamilyRole[] | null =
    requiredRoles === "any"
      ? null
      : Array.isArray(requiredRoles)
        ? requiredRoles
        : [requiredRoles];

  return async (req, res, next) => {
    try {
      const token = req.cookies?.[SESSION_COOKIE_NAME];
      const session = await lookupSession(token);

      if (!session) {
        return void res.status(401).json({ error: "Please log in." });
      }

      req.member = { id: session.member.id, role: session.member.role };
      req.sessionId = session.id;

      if (allowed && !allowed.includes(session.member.role)) {
        return void res
          .status(403)
          .json({ error: "You are not allowed to do that." });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};

/**
 * Optional auth: attaches `req.member` when the session is valid,
 * otherwise continues as guest. Never blocks.
 */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const session = await lookupSession(token);

    if (session) {
      req.member = { id: session.member.id, role: session.member.role };
      req.sessionId = session.id;
    }

    next();
  } catch (err) {
    next(err);
  }
};

// =========================================================
//  ROLE-BASED CONVENIENCE EXPORTS (your enum)
// =========================================================

/** Only `admin`. */
export const adminAuth = authMiddleware("admin");

/** Only `chairman`. */
export const chairmanAuth = authMiddleware("chairman");

/** Only `vice_chairman`. */
export const viceChairmanAuth = authMiddleware("vice_chairman");

/** Only `secretary`. */
export const secretaryAuth = authMiddleware("secretary");

/** Only `treasurer`. */
export const treasurerAuth = authMiddleware("treasurer");

/** Only `organising_secretary`. */
export const organisingSecretaryAuth = authMiddleware("organising_secretary");

/** Only `welfare_officer`. */
export const welfareOfficerAuth = authMiddleware("welfare_officer");

/** Only `member`. */
export const memberAuth = authMiddleware("member");

/**
 * Admin OR organising_secretary — matches `santa.routes.ts`'s `organisers` guard.
 */
export const adminOrOrganiserAuth = authMiddleware([
  "admin",
  "organising_secretary",
]);

/**
 * Leadership roles — handy for events / general management routes.
 */
export const leadershipAuth = authMiddleware([
  "admin",
  "chairman",
  "vice_chairman",
  "secretary",
  "organising_secretary",
]);

/**
 * Any authenticated member, regardless of role.
 */
export const anyAuthenticatedUser = authMiddleware("any");

// =========================================================
//  RATE LIMIT (unchanged)
// =========================================================
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
});