// src/validators/members.validator.ts
import { z } from "zod";
import { familyRoleEnum, memberTypeEnum } from "../drizzle/schema";

/* ========== 1. SHARED ========== */
const uuid = z.uuid("Invalid ID");
const text = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} is too long`).nullable().optional();
const phone = z
  .string({ error: "Phone number is required" })
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(?:\+?254|0)?[17]\d{8}$/, "Enter a valid Kenyan phone number"))
  .transform((v) => `+254${v.slice(-9)}`);
const date = z.coerce.date({ error: "Enter a valid date" });
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothingToUpdate = { message: "Nothing to update" };

/* ========== 2. PARAMS & QUERIES ========== */
export const idParamValidator = z.object({ id: uuid });
export const memberIdParamValidator = z.object({ memberId: uuid });
export const familyLinkParamValidator = z.object({ memberId: uuid, relatedId: uuid });
export const roleParamValidator = z.object({ role: z.enum(familyRoleEnum.enumValues) });
export const townParamValidator = z.object({ town: text("Town", 120) });

export const pageQueryValidator = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
});
export const searchQueryValidator = pageQueryValidator.extend({ term: text("Search word", 80) });
export const birthdayQueryValidator = z.object({
  days: z.coerce.number().int().min(0).max(366).default(30),
});
export const countQueryValidator = z.object({ memberType: z.enum(memberTypeEnum.enumValues).optional() });

/* ========== 3. PROFILE ========== */
const httpsUrl = z.url({ protocol: /^https$/, error: "Use a secure https link" });

export const updateProfileValidator = z
  .strictObject({
    fullName: text("Full name", 255).min(2, "Full name is too short").optional(),
    nickname: optionalText("Nickname", 80),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")).nullable().optional(),
    avatarUrl: httpsUrl.nullable().optional(),
    bio: optionalText("Bio", 500),
    town: optionalText("Town", 120),
    birthDate: date
      .min(new Date("1900-01-01"), "Birth date is too old")
      .refine((d) => d <= new Date(), "Birth date cannot be in the future")
      .optional(),
    lowDataMode: z.boolean().optional(),
  })
  .refine(notEmpty, nothingToUpdate);
export const avatarValidator = z.strictObject({ avatarUrl: httpsUrl.nullable() });
export const lowDataModeValidator = z.strictObject({ lowDataMode: z.boolean() });

/* ========== 4. FAMILY LINKS ========== */
export const addFamilyLinkValidator = z
  .strictObject({ memberId: uuid, relatedId: uuid, relation: text("Relation", 60), note: optionalText("Note", 500) })
  .refine((v) => v.memberId !== v.relatedId, { message: "Choose a different cousin", path: ["relatedId"] });
export const updateFamilyLinkValidator = z
  .strictObject({ relation: text("Relation", 60).optional(), note: optionalText("Note", 500) })
  .refine(notEmpty, nothingToUpdate);

/* ========== 5. EMERGENCY CONTACTS ========== */
export const addEmergencyContactValidator = z.strictObject({
  name: text("Name", 255),
  phone,
  relation: optionalText("Relation", 60),
});
export const updateEmergencyContactValidator = addEmergencyContactValidator.partial().refine(notEmpty, nothingToUpdate);

/* ========== 6. SKILLS ========== */
export const addSkillValidator = z.strictObject({
  name: text("Skill", 120),
  canTeach: z.boolean().default(true),
  description: optionalText("Description", 500),
});
export const updateSkillValidator = z
  .strictObject({
    name: text("Skill", 120).optional(),
    canTeach: z.boolean().optional(),
    description: optionalText("Description", 500),
  })
  .refine(notEmpty, nothingToUpdate);

/* ========== 7. GOALS ========== */
export const addGoalValidator = z.strictObject({
  title: text("Title", 255),
  description: optionalText("Description", 1000),
  targetAt: date.refine((d) => d > new Date(), "Target date must be in the future").optional(),
});
export const updateGoalValidator = z
  .strictObject({
    title: text("Title", 255).optional(),
    description: optionalText("Description", 1000),
    targetAt: date.optional(),
  })
  .refine(notEmpty, nothingToUpdate);
export const goalBuddyValidator = z.strictObject({ buddyId: uuid.nullable() });

/* ========== 8. ADMIN ========== */
export const changeRoleValidator = z.strictObject({ role: z.enum(familyRoleEnum.enumValues) });
export const changeMemberTypeValidator = z.strictObject({ memberType: z.enum(memberTypeEnum.enumValues) });
export const transferRoleValidator = z.strictObject({
  role: z.enum(familyRoleEnum.enumValues).exclude(["member", "admin"]),
  toMemberId: uuid,
});

/* ========== 9. TYPES ========== */
export type TPageQuery = z.infer<typeof pageQueryValidator>;
export type TSearchQuery = z.infer<typeof searchQueryValidator>;
export type TBirthdayQuery = z.infer<typeof birthdayQueryValidator>;
export type TUpdateProfile = z.infer<typeof updateProfileValidator>;
export type TAddFamilyLink = z.infer<typeof addFamilyLinkValidator>;
export type TUpdateFamilyLink = z.infer<typeof updateFamilyLinkValidator>;
export type TAddEmergencyContact = z.infer<typeof addEmergencyContactValidator>;
export type TUpdateEmergencyContact = z.infer<typeof updateEmergencyContactValidator>;
export type TAddSkill = z.infer<typeof addSkillValidator>;
export type TUpdateSkill = z.infer<typeof updateSkillValidator>;
export type TAddGoal = z.infer<typeof addGoalValidator>;
export type TUpdateGoal = z.infer<typeof updateGoalValidator>;
export type TGoalBuddy = z.infer<typeof goalBuddyValidator>;
export type TChangeRole = z.infer<typeof changeRoleValidator>;
export type TChangeMemberType = z.infer<typeof changeMemberTypeValidator>;
export type TTransferRole = z.infer<typeof transferRoleValidator>;