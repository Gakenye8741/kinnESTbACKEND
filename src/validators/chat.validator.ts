// src/validators/chat.validator.ts
import { z } from "zod";
import { conversationKindEnum } from "../drizzle/schema";


/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const body = z.string().trim().min(1, "Write something").max(5000, "Message is too long");
const mediaUrl = z.url({ protocol: /^https$/, error: "Invalid photo link" }).max(1000);
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothing = { message: "Nothing to update" };
const kind = z.enum(conversationKindEnum.enumValues);

/* =========================================================
   PARAMS & QUERIES
   ========================================================= */
export const conversationParamValidator = z.object({ conversationId: uuid });
export const messageParamValidator = z.object({ messageId: uuid });
export const memberParamValidator = z.object({ memberId: uuid });
export const pageValidator = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.date().optional(),
});
export const messageSearchValidator = pageValidator.extend({
  term: z.string().trim().min(2, "Search for at least 2 letters").max(80),
});

/* =========================================================
   CONVERSATIONS
   ========================================================= */
export const createConversationValidator = z
  .strictObject({
    kind: kind.default("direct"),
    activityId: uuid.optional(),
    title: z.string().trim().max(255).optional(),
    description: z.string().trim().max(1000).optional(),
    avatarUrl: z.url({ protocol: /^https$/ }).optional(),
    memberIds: z.array(uuid).min(1, "Pick at least one member").max(50),
  })
  .refine((v) => v.kind !== "group" || !!v.title, {
    message: "Group chats need a title",
    path: ["title"],
  })
  .refine((v) => v.kind !== "activity" || !!v.activityId, {
    message: "Activity chats need an activityId",
    path: ["activityId"],
  });

export const updateConversationValidator = z
  .strictObject({
    title: z.string().trim().max(255).nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const addMembersValidator = z.strictObject({
  memberIds: z.array(uuid).min(1, "Pick at least one member").max(50),
});

/* =========================================================
   MESSAGES
   ========================================================= */
export const sendMessageValidator = z
  .strictObject({
    body: body.optional(),
    mediaUrl: mediaUrl.optional(),
  })
  .refine((v) => v.body || v.mediaUrl, { message: "Add text or a photo", path: ["body"] });

export const updateMessageValidator = z
  .strictObject({
    body: body.optional(),
    mediaUrl: mediaUrl.nullable().optional(),
  })
  .refine(notEmpty, nothing);

  /* =========================================================
   GROUP MANAGEMENT
   ========================================================= */
export const updateGroupValidator = z
  .strictObject({
    title: z.string().trim().min(1).max(255).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    avatarUrl: z.url({ protocol: /^https$/ }).nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const memberRoleValidator = z.strictObject({
  role: z.enum(["admin", "member"]),
});

export const muteValidator = z.strictObject({
  mutedUntil: z.coerce.date().nullable(),
});

export const pinMessageValidator = z.strictObject({
  pinned: z.boolean(),
});

export type TUpdateGroup = z.infer<typeof updateGroupValidator>;
export type TMemberRole = z.infer<typeof memberRoleValidator>;
export type TMute = z.infer<typeof muteValidator>;
export type TPinMessage = z.infer<typeof pinMessageValidator>;

/* =========================================================
   TYPES
   ========================================================= */
export type TPage = z.infer<typeof pageValidator>;
export type TCreateConversation = z.infer<typeof createConversationValidator>;
export type TUpdateConversation = z.infer<typeof updateConversationValidator>;
export type TAddMembers = z.infer<typeof addMembersValidator>;
export type TSendMessage = z.infer<typeof sendMessageValidator>;
export type TUpdateMessage = z.infer<typeof updateMessageValidator>;