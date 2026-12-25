// src/validators/money.validator.ts
import { z } from "zod";
import { paymentCheckEnum } from "../drizzle/schema";

/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothing = { message: "Nothing to update" };

const money = z.coerce
  .number({ error: "Amount is required" })
  .positive("Amount must be greater than 0")
  .max(9_999_999_999, "Amount is too large");

const mpesaCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{10}$/, "M-Pesa code must be 10 letters/numbers");

const title = z.string().trim().min(1, "Title is required").max(255, "Title is too long");
const purpose = z.string().trim().min(1, "Purpose is required").max(1000, "Purpose is too long");

/* =========================================================
   PARAMS & QUERIES
   ========================================================= */
export const fundParamValidator = z.object({ fundId: uuid });
export const contributionParamValidator = z.object({ contributionId: uuid });
export const expenseParamValidator = z.object({ expenseId: uuid });
export const memberParamValidator = z.object({ memberId: uuid });

export const pageValidator = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce.date().optional(),
});

export const fundFilterValidator = pageValidator.extend({
  status: z.enum(["open", "closed"]).optional(),
});

/* =========================================================
   FUNDS
   ========================================================= */
export const createFundValidator = z.strictObject({
  title,
  target: money,
  monthlyAmount: money.optional(),
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  activityId: uuid.optional(),
  description: z.string().trim().max(1000).optional(),
});

export const updateFundValidator = z
  .strictObject({
    title: title.optional(),
    target: money.optional(),
    monthlyAmount: money.nullable().optional(),
    dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    activityId: uuid.nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   CONTRIBUTIONS
   ========================================================= */
export const createContributionValidator = z.strictObject({
  fundId: uuid,
  amount: money,
  mpesaCode: mpesaCode.optional(),
  forMonth: z.coerce.date().optional(),
  note: z.string().trim().max(500).optional(),
});

/** The treasurer records/confirms someone else's payment. */
export const confirmContributionValidator = z.strictObject({
  status: z.enum(paymentCheckEnum.enumValues), // "pending" | "confirmed" | "rejected"
  note: z.string().trim().max(500).optional(),
});

/** A member confirming their own payment — requires a second confirmer. */
export const selfContributionValidator = createContributionValidator;

/* =========================================================
   EXPENSES
   ========================================================= */
export const createExpenseValidator = z.strictObject({
  fundId: uuid,
  purpose,
  amount: money,
  receiptUrl: z.url({ protocol: /^https$/ }).max(1000).optional(),
  spentAt: z.coerce.date().optional(),
});

export const updateExpenseValidator = z
  .strictObject({
    purpose: purpose.optional(),
    amount: money.optional(),
    receiptUrl: z.url({ protocol: /^https$/ }).max(1000).nullable().optional(),
    spentAt: z.coerce.date().nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const approveExpenseValidator = z.strictObject({
  note: z.string().trim().max(500).optional(),
});

/* =========================================================
   TYPES
   ========================================================= */
export type TPage = z.infer<typeof pageValidator>;
export type TCreateFund = z.infer<typeof createFundValidator>;
export type TUpdateFund = z.infer<typeof updateFundValidator>;
export type TCreateContribution = z.infer<typeof createContributionValidator>;
export type TConfirmContribution = z.infer<typeof confirmContributionValidator>;
export type TCreateExpense = z.infer<typeof createExpenseValidator>;
export type TUpdateExpense = z.infer<typeof updateExpenseValidator>;

export const contributionFilterValidator = pageValidator.extend({
  fundId: uuid.optional(),
  status: z.enum(paymentCheckEnum.enumValues).optional(),
  memberId: uuid.optional(),
});

export type TContributionFilter = z.infer<typeof contributionFilterValidator>;