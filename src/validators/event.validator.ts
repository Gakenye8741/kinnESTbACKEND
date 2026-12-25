// src/validators/event.validator.ts
import { z } from "zod";
import {
  activityTypeEnum, activityStatusEnum, rsvpEnum, requestStatusEnum,
} from "../drizzle/schema";

/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothing = { message: "Nothing to update" };

const title = z.string().trim().min(1, "Title is required").max(255, "Title is too long");
const text = (max = 2000) => z.string().trim().min(1, "Write something").max(max, "Text is too long");

/* =========================================================
   PARAMS & QUERIES
   ========================================================= */
export const activityParamValidator = z.object({ activityId: uuid });
export const rsvpParamValidator = z.object({ activityId: uuid, memberId: uuid });
export const bringItemParamValidator = z.object({ itemId: uuid });
export const pollParamValidator = z.object({ pollId: uuid });
export const optionParamValidator = z.object({ pollId: uuid, optionId: uuid });
export const meetingParamValidator = z.object({ meetingId: uuid });
export const attendanceParamValidator = z.object({ meetingId: uuid, memberId: uuid });
export const actionItemParamValidator = z.object({ actionItemId: uuid });
export const decisionParamValidator = z.object({ decisionId: uuid });

export const pageValidator = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.date().optional(),
});

export const activityFilterValidator = pageValidator.extend({
  type: z.enum(activityTypeEnum.enumValues).optional(),
  status: z.enum(activityStatusEnum.enumValues).optional(),
  upcoming: z.coerce.boolean().optional(),
});

/* =========================================================
   ACTIVITIES
   ========================================================= */
export const createActivityValidator = z
  .strictObject({
    type: z.enum(activityTypeEnum.enumValues),
    title,
    description: z.string().trim().max(2000).optional(),
    location: z.string().trim().max(500).optional(),
    meetingLink: z.url({ protocol: /^https$/ }).max(1000).optional(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
    budget: z.coerce.number().positive().max(9_999_999_999).optional(),
    visibleToParents: z.boolean().default(false),
  })
  .refine((v) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, {
    message: "Ends after it starts",
    path: ["endsAt"],
  });

export const updateActivityValidator = z
  .strictObject({
    status: z.enum(activityStatusEnum.enumValues).optional(),
    title: title.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    location: z.string().trim().max(500).nullable().optional(),
    meetingLink: z.url({ protocol: /^https$/ }).max(1000).nullable().optional(),
    startsAt: z.coerce.date().nullable().optional(),
    endsAt: z.coerce.date().nullable().optional(),
    budget: z.coerce.number().positive().max(9_999_999_999).nullable().optional(),
    visibleToParents: z.boolean().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   RSVPs + TRANSPORT
   ========================================================= */
export const upsertRsvpValidator = z.strictObject({
  status: z.enum(rsvpEnum.enumValues),
  travellingFrom: z.string().trim().max(120).optional(),
  spareSeats: z.coerce.number().int().min(0).max(50).default(0),
  note: z.string().trim().max(500).optional(),
});

/* =========================================================
   BRING ITEMS
   ========================================================= */
export const createBringItemValidator = z.strictObject({
  item: z.string().trim().min(1, "What are you bringing?").max(255),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
});
export const updateBringItemValidator = z
  .strictObject({
    item: z.string().trim().min(1).max(255).optional(),
    quantity: z.coerce.number().int().min(1).max(1000).optional(),
    memberId: uuid.nullable().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   POLLS
   ========================================================= */
export const createPollValidator = z
  .strictObject({
    activityId: uuid.optional(),
    question: text(500),
    closesAt: z.coerce.date().optional(),
    options: z
      .array(z.string().trim().min(1).max(255))
      .min(2, "Add at least two options")
      .max(10, "At most ten options"),
  })
  .refine((v) => new Set(v.options).size === v.options.length, {
    message: "Options must be different",
    path: ["options"],
  });

export const updatePollValidator = z
  .strictObject({
    question: text(500).optional(),
    closesAt: z.coerce.date().nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const voteValidator = z.strictObject({ optionId: uuid });

/* =========================================================
   MEETINGS + LEADERSHIP
   ========================================================= */
export const createMeetingValidator = z.strictObject({
  heldAt: z.coerce.date(),
  title: z.string().trim().max(255).optional(),
  agenda: z.string().trim().max(5000).optional(),
  minutes: z.string().trim().max(20000).optional(),
  venue: z.string().trim().max(500).optional(),
});

export const updateMeetingValidator = z
  .strictObject({
    heldAt: z.coerce.date().optional(),
    title: z.string().trim().max(255).nullable().optional(),
    agenda: z.string().trim().max(5000).nullable().optional(),
    minutes: z.string().trim().max(20000).nullable().optional(),
    venue: z.string().trim().max(500).nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const attendanceValidator = z.strictObject({
  present: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export const createActionItemValidator = z.strictObject({
  task: text(1000),
  assigneeId: uuid.optional(),
  dueAt: z.coerce.date().optional(),
});

export const updateActionItemValidator = z
  .strictObject({
    task: text(1000).optional(),
    assigneeId: uuid.nullable().optional(),
    dueAt: z.coerce.date().nullable().optional(),
    status: z.enum(requestStatusEnum.enumValues).optional(),
  })
  .refine(notEmpty, nothing);

export const createDecisionValidator = z.strictObject({
  decision: text(2000),
  meetingId: uuid.optional(),
});

/* =========================================================
   TYPES
   ========================================================= */
export type TPage = z.infer<typeof pageValidator>;
export type TActivityFilter = z.infer<typeof activityFilterValidator>;
export type TCreateActivity = z.infer<typeof createActivityValidator>;
export type TUpdateActivity = z.infer<typeof updateActivityValidator>;
export type TUpsertRsvp = z.infer<typeof upsertRsvpValidator>;
export type TCreateBringItem = z.infer<typeof createBringItemValidator>;
export type TUpdateBringItem = z.infer<typeof updateBringItemValidator>;
export type TCreatePoll = z.infer<typeof createPollValidator>;
export type TUpdatePoll = z.infer<typeof updatePollValidator>;
export type TCreateMeeting = z.infer<typeof createMeetingValidator>;
export type TUpdateMeeting = z.infer<typeof updateMeetingValidator>;
export type TAttendance = z.infer<typeof attendanceValidator>;
export type TCreateActionItem = z.infer<typeof createActionItemValidator>;
export type TUpdateActionItem = z.infer<typeof updateActionItemValidator>;
export type TCreateDecision = z.infer<typeof createDecisionValidator>;