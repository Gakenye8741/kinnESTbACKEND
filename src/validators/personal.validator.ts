// src/validators/personal.validator.ts
import { z } from "zod";
import { requestStatusEnum } from "../drizzle/schema";

/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothing = { message: "Nothing to update" };

const short = (max = 255) => z.string().trim().min(1, "Required").max(max, "Too long");
const body = (max = 2000) => z.string().trim().min(1, "Write something").max(max, "Text is too long");

/* =========================================================
   PARAMS & QUERIES
   ========================================================= */
export const skillParamValidator = z.object({ skillId: uuid });
export const goalParamValidator = z.object({ goalId: uuid });
export const capsuleParamValidator = z.object({ capsuleId: uuid });
export const songParamValidator = z.object({ songId: uuid });
export const suggestionParamValidator = z.object({ suggestionId: uuid });
export const supportParamValidator = z.object({ requestId: uuid });
export const notificationParamValidator = z.object({ notificationId: uuid });
export const memberParamValidator = z.object({ memberId: uuid });

export const pageValidator = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.date().optional(),
});

export const suggestionFilterValidator = pageValidator.extend({
  status: z.enum(requestStatusEnum.enumValues).optional(),
});

export const supportFilterValidator = pageValidator.extend({
  status: z.enum(requestStatusEnum.enumValues).optional(),
  role: z.enum(["requester", "handler", "all"]).optional(),
});

export const notificationFilterValidator = pageValidator.extend({
  unreadOnly: z.coerce.boolean().optional(),
});

/* =========================================================
   SKILLS
   ========================================================= */
export const createSkillValidator = z.strictObject({
  name: short(120),
  canTeach: z.boolean().default(true),
  description: z.string().trim().max(1000).optional(),
});

export const updateSkillValidator = z
  .strictObject({
    name: short(120).optional(),
    canTeach: z.boolean().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   GOALS
   ========================================================= */
export const createGoalValidator = z.strictObject({
  title: short(255),
  description: z.string().trim().max(2000).optional(),
  buddyId: uuid.optional(),
  targetAt: z.coerce.date().optional(),
});

export const updateGoalValidator = z
  .strictObject({
    title: short(255).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    buddyId: uuid.nullable().optional(),
    targetAt: z.coerce.date().nullable().optional(),
    isDone: z.boolean().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   TIME CAPSULES
   ========================================================= */
export const createCapsuleValidator = z.strictObject({
  message: body(5000),
  opensAt: z.coerce.date().refine((d) => d > new Date(), "Must open in the future"),
});

/* =========================================================
   PLAYLIST
   ========================================================= */
export const createSongValidator = z.strictObject({
  title: short(255),
  artist: z.string().trim().max(255).optional(),
  link: z.url({ protocol: /^https$/ }).max(1000).optional(),
});

export const updateSongValidator = z
  .strictObject({
    title: short(255).optional(),
    artist: z.string().trim().max(255).nullable().optional(),
    link: z.url({ protocol: /^https$/ }).max(1000).nullable().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   SUGGESTIONS
   ========================================================= */
export const createSuggestionValidator = z.strictObject({
  body: body(2000),
  anonymous: z.boolean().default(false),
});

export const updateSuggestionStatusValidator = z.strictObject({
  status: z.enum(requestStatusEnum.enumValues),
});

/* =========================================================
   SUPPORT REQUESTS
   ========================================================= */
export const createSupportRequestValidator = z.strictObject({
  handlerId: uuid,
  details: body(3000),
});

export const updateSupportStatusValidator = z.strictObject({
  status: z.enum(requestStatusEnum.enumValues),
});

/* =========================================================
   NOTIFICATIONS
   ========================================================= */
export const createNotificationValidator = z.strictObject({
  memberId: uuid,
  title: z.string().trim().max(255).optional(),
  message: body(1000),
  sendAt: z.coerce.date().optional(),
});

export const updateNotificationValidator = z
  .strictObject({
    read: z.boolean().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   TYPES
   ========================================================= */
export type TPage = z.infer<typeof pageValidator>;
export type TSuggestionFilter = z.infer<typeof suggestionFilterValidator>;
export type TSupportFilter = z.infer<typeof supportFilterValidator>;
export type TNotificationFilter = z.infer<typeof notificationFilterValidator>;

export type TCreateSkill = z.infer<typeof createSkillValidator>;
export type TUpdateSkill = z.infer<typeof updateSkillValidator>;
export type TCreateGoal = z.infer<typeof createGoalValidator>;
export type TUpdateGoal = z.infer<typeof updateGoalValidator>;
export type TCreateCapsule = z.infer<typeof createCapsuleValidator>;
export type TCreateSong = z.infer<typeof createSongValidator>;
export type TUpdateSong = z.infer<typeof updateSongValidator>;
export type TCreateSuggestion = z.infer<typeof createSuggestionValidator>;
export type TCreateSupportRequest = z.infer<typeof createSupportRequestValidator>;
export type TCreateNotification = z.infer<typeof createNotificationValidator>;