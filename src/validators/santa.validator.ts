// src/validators/santa.validator.ts
import { z } from "zod";

/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const text = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const price = z.coerce.number().min(0, "Price cannot be negative").max(1_000_000).multipleOf(0.01);
const link = z.url({ protocol: /^https$/, error: "Use a secure https link" });
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);

/* =========================================================
   PARAMS
   ========================================================= */
export const activityParamValidator = z.object({ activityId: uuid });
export const participantParamValidator = z.object({ activityId: uuid, memberId: uuid });
export const wishParamValidator = z.object({ activityId: uuid, wishId: uuid });

/* =========================================================
   ACTIVITY & PARTICIPANTS
   ========================================================= */
export const createSantaValidator = z.strictObject({
  title: text("Title", 255),
  description: z.string().trim().max(1000).optional(),
  exchangeDate: z.coerce.date({ error: "Enter the gift exchange date" }),
  budget: price.positive("Budget must be above zero").optional(),
});
export const updateSantaValidator = createSantaValidator.partial().refine(notEmpty, { message: "Nothing to update" });
export const participantsValidator = z.strictObject({
  memberIds: z.array(uuid).min(1, "Choose at least one cousin").max(200)
    .transform((ids) => [...new Set(ids)]),
});

/* =========================================================
   WISHES & HINTS
   ========================================================= */
export const addWishValidator = z.strictObject({
  item: text("Item", 255),
  price: price.optional(),
  note: z.string().trim().max(500).optional(),
  link: link.optional(),
});
export const updateWishValidator = z
  .strictObject({
    item: text("Item", 255).optional(),
    price: price.nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
    link: link.nullable().optional(),
  })
  .refine(notEmpty, { message: "Nothing to update" });
export const hintValidator = z.strictObject({ body: text("Message", 500) });

/* =========================================================
   TYPES
   ========================================================= */
export type TCreateSanta = z.infer<typeof createSantaValidator>;
export type TUpdateSanta = z.infer<typeof updateSantaValidator>;
export type TParticipants = z.infer<typeof participantsValidator>;
export type TAddWish = z.infer<typeof addWishValidator>;
export type TUpdateWish = z.infer<typeof updateWishValidator>;
export type THint = z.infer<typeof hintValidator>;