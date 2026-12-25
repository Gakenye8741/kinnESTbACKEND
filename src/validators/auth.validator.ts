// src/validators/auth.validator.ts
import { z } from "zod";
import { familyRoleEnum } from "../drizzle/schema";

/* =========================================================
   1. SHARED PRIMITIVES
   ========================================================= */

/** Accepts 07.., 01.., 254.. or +254.. and always returns +254XXXXXXXXX */
const kenyanPhone = z
  .string({ error: "Phone number is required" })
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(?:\+?254|0)?[17]\d{8}$/, "Enter a valid Kenyan phone number"))
  .transform((v) => `+254${v.slice(-9)}`);

const fullName = z
  .string({ error: "Full name is required" })
  .trim()
  .min(2, "Full name must be at least 2 characters")
  .max(255, "Full name is too long");

const nickname = z.string().trim().min(1).max(80, "Nickname is too long");

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));

const newPassword = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long")
  .regex(/[A-Za-z]/, "Add at least one letter")
  .regex(/\d/, "Add at least one number")
  .refine((v) => new TextEncoder().encode(v).length <= 72, "Password is too long");

const sixDigits = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .regex(/^\d{6}$/, `${label} must be exactly 6 digits`);

const inviteCode = z
  .string({ error: "Invite code is required" })
  .trim()
  .min(6, "Invite code is too short")
  .max(64, "Invite code is too long");

const uuid = z.uuid("Invalid ID");

const otpPurpose = z.enum(["login", "phone_verify", "password_reset"]).default("phone_verify");

/* =========================================================
   2. INVITES & SIGNUP  (invite-only)
   ========================================================= */

export const createInviteValidator = z.strictObject({
  phone: kenyanPhone,
  email: email.optional(),
  memberType: z.enum(["cousin", "parent"]).default("cousin"),
});

/** No role or memberType here: both are decided by the server. */
export const signupValidator = z.strictObject({
  fullName,
  nickname: nickname.optional(),
  phone: kenyanPhone,
  email: email.optional().nullable(),
  password: newPassword,
  inviteCode,
});

export const firstAdminValidator = z.strictObject({
  fullName,
  phone: kenyanPhone,
  password: newPassword,
});

/* =========================================================
   3. OTP
   ========================================================= */

export const requestOtpValidator = z.strictObject({
  phone: kenyanPhone,
  purpose: otpPurpose,
});

export const resendOtpValidator = requestOtpValidator;

export const verifyOtpValidator = z.strictObject({
  phone: kenyanPhone,
  code: sixDigits("Code"),
  purpose: otpPurpose,
});

/* =========================================================
   4. LOGIN & PASSWORDS
   ========================================================= */

export const loginValidator = z.strictObject({
  identifier: z
    .string({ error: "Phone number or email is required" })
    .trim()
    .min(1, "Phone number or email is required")
    .transform((v) => {
      if (v.includes("@")) return v.toLowerCase();
      const cleaned = v.replace(/[\s-]/g, "");
      const m = cleaned.match(/^(?:\+?254|0)?([17]\d{8})$/);
      return m ? `+254${m[1]}` : v;
    })
    .refine(
      (v) =>
        v.includes("@")
          ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
          : /^\+254[17]\d{8}$/.test(v),
      "Enter a valid Kenyan phone number or email address"
    ),
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(100),
  deviceName: z.string().trim().max(120).optional(),
});

export const changePasswordValidator = z
  .strictObject({ currentPassword: z.string().min(1).max(100), newPassword })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "Choose a different password",
    path: ["newPassword"],
  });

/** Admin requests a reset code for a member's EMAIL (code is always emailed). */
export const passwordResetRequestValidator = z.strictObject({ email });

/** Member confirms reset using EMAIL + code + new password. */
export const passwordResetConfirmValidator = z.strictObject({
  email,
  code: sixDigits("Code"),
  newPassword,
});

/* =========================================================
   5. PROFILE
   ========================================================= */

export const updateProfileValidator = z.strictObject({
  fullName: fullName.optional(),
  nickname: nickname.nullable().optional(),
  email: email.nullable().optional(),
  avatarUrl: z.url({ protocol: /^https$/, error: "Use a secure https link" }).nullable().optional(),
  bio: z.string().trim().max(500, "Bio is too long").nullable().optional(),
  town: z.string().trim().max(120).nullable().optional(),
  birthDate: z.coerce.date().max(new Date(), "Birth date cannot be in the future").optional(),
  lowDataMode: z.boolean().optional(),
});

/* =========================================================
   6. ADMIN ONLY
   ========================================================= */

export const roleChangeValidator = z.strictObject({
  memberId: uuid,
  role: z.enum(familyRoleEnum.enumValues),
});

export const memberStatusValidator = z.strictObject({
  memberId: uuid,
  isActive: z.boolean(),
});

/* =========================================================
   7. TYPES
   ========================================================= */

export type TCreateInvite = z.infer<typeof createInviteValidator>;
export type TSignup = z.infer<typeof signupValidator>;
export type TFirstAdmin = z.infer<typeof firstAdminValidator>;
export type TRequestOtp = z.infer<typeof requestOtpValidator>;
export type TResendOtp = z.infer<typeof resendOtpValidator>;
export type TVerifyOtp = z.infer<typeof verifyOtpValidator>;
export type TLogin = z.infer<typeof loginValidator>;
export type TChangePassword = z.infer<typeof changePasswordValidator>;
export type TPasswordResetRequest = z.infer<typeof passwordResetRequestValidator>;
export type TPasswordResetConfirm = z.infer<typeof passwordResetConfirmValidator>;
export type TUpdateProfile = z.infer<typeof updateProfileValidator>;
export type TRoleChange = z.infer<typeof roleChangeValidator>;
export type TMemberStatus = z.infer<typeof memberStatusValidator>;