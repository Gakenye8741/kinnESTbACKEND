// src/routes/auth.routes.ts
import { Router } from "express";
import {
  signup,
  login,
  createResetCode,
  passwordResetConfirm,
  changePassword,
  getMe,
  updateProfile,
  logout,
  logoutAll,
  mySessions,
  revokeSession,
  createInvite,
  changeRole,
  changeStatus,
  uploadAvatar,
} from "./Auth.controller";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";

const authRouter = Router();

/* =========================================================
   PUBLIC  (no session required)
   ========================================================= */

authRouter.post("/signup", signup);
authRouter.post("/login", login);

// Password reset (no session — proves identity with OTP)
// createResetCode is ADMIN-only in the controller (code is shown once to hand to the cousin)
authRouter.post("/password/reset", requireAuth, requireRole("admin"), createResetCode);
authRouter.post("/password/reset/confirm", passwordResetConfirm);

/* =========================================================
   AUTHENTICATED  (valid session required)
   ========================================================= */

authRouter.get("/me", requireAuth, getMe);
authRouter.patch("/me", requireAuth, updateProfile);

authRouter.post("/logout", requireAuth, logout);
authRouter.post("/logout/all", requireAuth, logoutAll);

authRouter.get("/sessions", requireAuth, mySessions);
authRouter.post("/sessions/:id/revoke", requireAuth, revokeSession);

authRouter.post("/password/change", requireAuth, changePassword);

authRouter.post("/me/avatar", requireAuth, uploadAvatar);

/* =========================================================
   ADMIN  (session + role = admin)
   ========================================================= */

authRouter.post("/admin/invites", requireAuth, requireRole("admin"), createInvite);
authRouter.patch("/admin/members/role", requireAuth, requireRole("admin"), changeRole);
authRouter.patch("/admin/members/status", requireAuth, requireRole("admin"), changeStatus);

export default authRouter;