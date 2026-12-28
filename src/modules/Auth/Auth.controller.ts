// src/controllers/auth.controller.ts
import { RequestHandler, Response } from "express";
import crypto from "crypto";
import { promisify } from "util";
import {
  AuthError,
  type OtpPurpose,
  createInviteService,
  createSessionService,
  getMemberByEmailService,
  getMemberByIdService,
  getMemberByPhoneOrEmailService,
  getMemberByPhoneService,
  getMemberSessionsService,
  issueOtpService,
  registerMemberService,
  revokeAllMemberSessionsService,
  revokeSessionService,
  setMemberActiveService,
  updateLastLoginService,
  updateMemberPasswordService,
  updateMemberProfileService,
  updateMemberRoleService,
  verifyAndConsumeOtpService,
} from "./Auth.service";
import {
  signupValidator,
  loginValidator,
  changePasswordValidator,
  passwordResetRequestValidator,
  passwordResetConfirmValidator,
  updateProfileValidator,
  createInviteValidator,
  roleChangeValidator,
  memberStatusValidator,
} from "../../validators/auth.validator";

import type { TSelectMembers } from "../../drizzle/schema";
import { hashToken, SESSION_COOKIE_NAME } from "../../middleware/auth.middleware";
import { sendInviteEmail, sendOtpEmail, sendStatusEmail, sendWelcomeEmail } from "../../middleware/mailer";
import { isRealImage, photoUpload, storeImage } from "../../middleware/media";


/* =========================================================
   CONSTANTS
   ========================================================= */
const SESSION_DURATION_DAYS = 30;
const RESET_EXPIRY_MINUTES = 60;
const INVITE_EXPIRY_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/* =========================================================
   UTILS
   ========================================================= */
const scrypt = promisify(crypto.scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;

const hashPassword = async (password: string) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
};

const verifyPassword = async (password: string, stored: string) => {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const candidate = await scrypt(password, salt, 64);
  return expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate);
};

/** Keyed hash, so short codes cannot be guessed from a leaked database. */
const hashCode = (code: string) => {
  const secret = process.env.OTP_SECRET;
  if (!secret) throw new Error("OTP_SECRET is not set");
  return crypto.createHmac("sha256", secret).update(code).digest("hex");
};

const publicMember = (m: TSelectMembers) => ({
  id: m.id,
  fullName: m.fullName,
  nickname: m.nickname,
  phone: m.phone,
  email: m.email,
  role: m.role,
  memberType: m.memberType,
  avatarUrl: m.avatarUrl,
  bio: m.bio,
  town: m.town,
  birthDate: m.birthDate,
  lowDataMode: m.lowDataMode,
  isPhoneVerified: m.isPhoneVerified,
});

const sendError = (res: Response, err: unknown): void => {
  if (err instanceof AuthError)
    return void res.status(err.httpStatus).json({ error: err.message, code: err.code });
  console.error("[AUTH UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

const verifyOtp = (phone: string, purpose: OtpPurpose, code: string) =>
  verifyAndConsumeOtpService(phone, purpose, async (stored) => hashCode(code) === stored);

/* =========================================================
   SIGNUP & LOGIN
   ========================================================= */
export const signup: RequestHandler = async (req, res) => {
  try {
    const parsed = signupValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const { password, inviteCode, ...profile } = data;
    const member = await registerMemberService(
      { ...profile, passwordHash: await hashPassword(password) },
      async (stored) => hashCode(inviteCode) === stored
    );

    // Welcome email — fire-and-forget so mail failure never fails signup.
    if (member.email) {
      void sendWelcomeEmail(member.email, member.fullName);
    }

    res.status(201).json({ message: "Welcome to the family app. Please log in.", member: publicMember(member) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const login: RequestHandler = async (req, res) => {
  try {
    const parsed = loginValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { identifier, password, deviceName } = parsed.data;

    const member = await getMemberByPhoneOrEmailService(identifier);
    if (!member?.isActive || !member.passwordHash || !(await verifyPassword(password, member.passwordHash)))
      throw new AuthError("Invalid credentials", "INVALID_CREDENTIALS", 401);

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * DAY);
    await createSessionService({ memberId: member.id, tokenHash: hashToken(token), expiresAt, deviceName });
    await updateLastLoginService(member.id);
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", expires: expiresAt, path: "/",
    });
    res.json({ message: `Welcome back, ${member.fullName.split(" ")[0]}!`, member: publicMember(member) });
  } catch (err) {
    return sendError(res, err);
  }
};
/* =========================================================
   PASSWORDS
   ========================================================= */
/** Admin only. Emails the code when the member has an address; otherwise returns it once. */
/* =========================================================
   PASSWORDS
   ========================================================= */
/** Admin only. Always emails the reset code to the member's email. */
export const createResetCode: RequestHandler = async (req, res) => {
  try {
    const parsed = passwordResetRequestValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { email } = parsed.data;

    const member = await getMemberByEmailService(email);
    if (!member?.isActive) throw new AuthError("Member not found", "USER_NOT_FOUND", 404);
    if (!member.email) throw new AuthError("Member has no email on file", "USER_NOT_FOUND", 400);

    const code = crypto.randomInt(100000, 1000000).toString();
    await issueOtpService({
      phone: member.phone, // OTP table is keyed by phone; use the member's phone
      purpose: "password_reset",
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + RESET_EXPIRY_MINUTES * 60 * 1000),
    });

    await sendOtpEmail(member.email, member.fullName, code, "password_reset");

    res.set("Cache-Control", "no-store").status(201).json({
      message: "Reset code sent to the member's email.",
      expiresInMinutes: RESET_EXPIRY_MINUTES,
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const passwordResetConfirm: RequestHandler = async (req, res) => {
  try {
    const parsed = passwordResetConfirmValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { email, code, newPassword } = parsed.data;

    const member = await getMemberByEmailService(email);
    if (!member) throw new AuthError("Member not found", "USER_NOT_FOUND", 404);

    await verifyOtp(member.phone, "password_reset", code);
    await updateMemberPasswordService(member.id, await hashPassword(newPassword));
    await revokeAllMemberSessionsService(member.id);

    if (member.email) {
      void sendStatusEmail(
        member.email,
        member.fullName,
        "Your Jamaagram password was reset",
        "Password reset",
        [
          "Your password was just changed. You've been signed out of all devices.",
          "If this wasn't you, contact our support team immediately.",
        ]
      );
    }

    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" }).json({ message: "Password reset. Please log in." });
  } catch (err) {
    return sendError(res, err);
  }
};



export const changePassword: RequestHandler = async (req, res) => {
  try {
    const parsed = changePasswordValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { currentPassword, newPassword } = parsed.data;

    const member = await getMemberByIdService(req.member!.id);
    if (!member?.passwordHash || !(await verifyPassword(currentPassword, member.passwordHash)))
      throw new AuthError("Current password is wrong", "INVALID_CREDENTIALS", 401);
    await updateMemberPasswordService(member.id, await hashPassword(newPassword));
    await revokeAllMemberSessionsService(member.id, req.sessionId);

    if (member.email) {
      void sendStatusEmail(
        member.email,
        member.fullName,
        "Your Jamaagram password was changed",
        "Password changed",
        [
          "Your password was just changed and all other sessions were signed out.",
          "If this wasn't you, contact our support team immediately.",
        ]
      );
    }

    res.json({ message: "Password changed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PROFILE & SESSIONS
   ========================================================= */
export const getMe: RequestHandler = async (req, res) => {
  try {
    const member = await getMemberByIdService(req.member!.id);
    if (!member) throw new AuthError("Member not found", "USER_NOT_FOUND", 404);
    res.json({ member: publicMember(member) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateProfile: RequestHandler = async (req, res) => {
  try {
    const parsed = updateProfileValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    if (!Object.keys(data).length) return void res.status(400).json({ error: "Nothing to update." });
    const member = await updateMemberProfileService(req.member!.id, data);
    res.json({ member: publicMember(member) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const logout: RequestHandler = async (req, res) => {
  try {
    await revokeSessionService(req.sessionId!);
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" }).json({ message: "Logged out." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const logoutAll: RequestHandler = async (req, res) => {
  try {
    await revokeAllMemberSessionsService(req.member!.id);
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" }).json({ message: "Logged out on all devices." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const mySessions: RequestHandler = async (req, res) => {
  try {
    const list = await getMemberSessionsService(req.member!.id);
    res.json({
      sessions: list.map((s) => ({
        id: s.id, deviceName: s.deviceName, createdAt: s.createdAt,
        expiresAt: s.expiresAt, isCurrent: s.id === req.sessionId,
      })),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const revokeSession: RequestHandler = async (req, res) => {
  try {
    const list = await getMemberSessionsService(req.member!.id);
    if (!list.some((s) => s.id === req.params.id)) return void res.status(404).json({ error: "Session not found." });
    await revokeSessionService(String(req.params.id));
    res.json({ message: "Session revoked." });
  } catch (err) {
    return sendError(res, err);
  }
};


/* =========================================================
   ADMIN (mounted behind requireRole)
   ========================================================= */
export const createInvite: RequestHandler = async (req, res) => {
  try {
    const parsed = createInviteValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { phone, memberType, email } = parsed.data;

    if (!email) return void res.status(400).json({ error: "Email is required to send the invite." });

    const code = crypto.randomBytes(9).toString("base64url");
    await createInviteService({
      phone,
      memberType,
      email,
      codeHash: hashCode(code),
      invitedById: req.member!.id,
      expiresAt: new Date(Date.now() + INVITE_EXPIRY_DAYS * DAY),
    });

    const inviter = await getMemberByIdService(req.member!.id);
    await sendInviteEmail(email, null, {
      inviteCode: code,
      memberType,
      invitedByName: inviter?.fullName ?? null,
      expiresInDays: INVITE_EXPIRY_DAYS,
    });

    res.set("Cache-Control", "no-store").status(201).json({
      message: "Invite code emailed to the invitee.",
      expiresInDays: INVITE_EXPIRY_DAYS,
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const changeRole: RequestHandler = async (req, res) => {
  try {
    const parsed = roleChangeValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId, role } = parsed.data;

    if (memberId === req.member!.id) return void res.status(400).json({ error: "You cannot change your own role." });
    res.json({ member: publicMember(await updateMemberRoleService(memberId, role)) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const changeStatus: RequestHandler = async (req, res) => {
  try {
    const parsed = memberStatusValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId, isActive } = parsed.data;

    if (memberId === req.member!.id) return void res.status(400).json({ error: "You cannot deactivate yourself." });
    const member = await setMemberActiveService(memberId, isActive);

    if (member.email) {
      void sendStatusEmail(
        member.email,
        member.fullName,
        isActive ? "Your Jamaagram account was reactivated" : "Your Jamaagram account was deactivated",
        isActive ? "Welcome back" : "Account deactivated",
        isActive
          ? ["An admin has reactivated your account. You can log in again."]
          : ["An admin has deactivated your account. You will not be able to log in until it is reactivated."]
      );
    }

    res.json({ member: publicMember(member) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const uploadAvatar: RequestHandler = (req, res) => {
  photoUpload(req, res, async (uploadErr: unknown) => {
    try {
      if (uploadErr) return void res.status(400).json({ error: (uploadErr as Error).message });
      if (!req.file) return void res.status(400).json({ error: "Choose a photo first." });
      if (!isRealImage(req.file.buffer)) return void res.status(400).json({ error: "That file is not a valid photo." });

      const avatarUrl = await storeImage(req.file.buffer, req.member!.id);
      const member = await updateMemberProfileService(req.member!.id, { avatarUrl });
      res.json({ member: publicMember(member) });
    } catch (err) {
      return sendError(res, err);
    }
  });
};