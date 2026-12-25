// money.service.ts
import db, { dbDirect } from "../../drizzle/db";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import {
  funds, contributions, expenses, expenseApprovals, moneyAuditLog, members, activities,
  type TSelectMembers, type TSelectFunds, type TSelectContributions,
  type TSelectExpenses, type TSelectExpenseApprovals,
} from "../../drizzle/schema";
import type {
  TPage, TCreateFund, TUpdateFund, TCreateContribution, TConfirmContribution,
  TCreateExpense, TUpdateExpense,
  TContributionFilter,
} from "../../validators/money.validator";

/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class MoneyError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "MoneyError";
  }
}

export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType">;

const TREASURER_ROLES = ["admin", "treasurer", "chairman", "vice_chairman", "secretary"];
const isParent = (v: Viewer) => v.memberType === "parent";
const isTreasurer = (v: Viewer) => TREASURER_ROLES.includes(v.role);
const isAdmin = (v: Viewer) => v.role === "admin";

const assertCousin = (v: Viewer) => {
  if (isParent(v)) throw new MoneyError("Parents can view only", 403);
};
const assertTreasurer = (v: Viewer) => {
  if (!isTreasurer(v)) throw new MoneyError("Treasurers only", 403);
};
const assertAdmin = (v: Viewer) => {
  if (!isAdmin(v)) throw new MoneyError("Admins only", 403);
};
const assertOwnerOrTreasurer = (v: Viewer, ownerId: string) => {
  assertCousin(v);
  if (v.id !== ownerId && !isTreasurer(v)) throw new MoneyError("Not yours to change", 403);
};

const money2 = (v: string | number) => Number(v).toFixed(2);

/* =========================================================
   VIEWER
   ========================================================= */
export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true },
  });
  if (!m) throw new MoneyError("Account is not active", 403);
  return m;
};

/* =========================================================
   AUDIT LOG
   ========================================================= */
const audit = async (
  actorId: string,
  entity: "fund" | "contribution" | "expense" | "approval",
  entityId: string,
  action: string,
  before: unknown,
  after: unknown,
  note?: string | null,
  tx: typeof db | any = db
) => {
  await tx.insert(moneyAuditLog).values({
    actorId, entity, entityId, action,
    before: before ? JSON.stringify(before) : null,
    after: after ? JSON.stringify(after) : null,
    note: note ?? null,
  });
};

export const listAuditLogService = async (v: Viewer, entity?: string, entityId?: string, page: TPage = { limit: 50 }) => {
  assertAdmin(v);
  const rows = await db.query.moneyAuditLog.findMany({
    where: and(
      entity ? eq(moneyAuditLog.entity, entity) : undefined,
      entityId ? eq(moneyAuditLog.entityId, entityId) : undefined,
      page.before ? lt(moneyAuditLog.createdAt, page.before) : undefined
    ),
    with: { actor: { columns: { id: true, fullName: true, nickname: true } } },
    orderBy: [desc(moneyAuditLog.createdAt)],
    limit: page.limit,
  });
  return rows;
};

/* =========================================================
   1. FUNDS
   ========================================================= */
const fundShape = {
  activity: { columns: { id: true, title: true, status: true, startsAt: true } },
} as const;

const fundTotals = async (fundId: string) => {
  const [c] = await db
    .select({ total: sql<string>`COALESCE(SUM(${contributions.amount}), 0)` })
    .from(contributions)
    .where(and(eq(contributions.fundId, fundId), eq(contributions.status, "confirmed")));
  const [e] = await db
    .select({ total: sql<string>`COALESCE(SUM(${expenses.amount}), 0)` })
    .from(expenses)
    .where(eq(expenses.fundId, fundId));
  const contributed = Number(c?.total ?? 0);
  const spent = Number(e?.total ?? 0);
  return { contributed: money2(contributed), spent: money2(spent), balance: money2(contributed - spent) };
};

const presentFund = async (v: Viewer, fund: TSelectFunds & { activity: { id: string; title: string; status: string; startsAt: Date | null } | null }) => {
  const totals = await fundTotals(fund.id);
  const target = Number(fund.target);
  const contributed = Number(totals.contributed);
  const progress = target > 0 ? Math.min(100, Math.round((contributed / target) * 100)) : 0;
  return {
    ...fund,
    ...totals,
    progress,
    isTreasurer: isTreasurer(v),
    canContribute: !isParent(v),
  };
};

export const listFundsService = async (v: Viewer, page: TPage & { status?: "open" | "closed" }) => {
  const rows = await db.query.funds.findMany({
    where: page.before ? lt(funds.createdAt, page.before) : undefined,
    with: fundShape,
    orderBy: [desc(funds.createdAt)],
    limit: page.limit,
  });
  // parents only see totals (never individual contributions)
  return Promise.all(rows.map((r) => presentFund(v, r)));
};

export const getFundService = async (v: Viewer, fundId: string) => {
  const row = await db.query.funds.findFirst({ where: eq(funds.id, fundId), with: fundShape });
  if (!row) throw new MoneyError("Fund not found", 404);
  return presentFund(v, row);
};

export const createFundService = async (v: Viewer, data: TCreateFund) => {
  assertTreasurer(v);
  if (data.activityId) {
    const activity = await db.query.activities.findFirst({ where: eq(activities.id, data.activityId) });
    if (!activity) throw new MoneyError("Activity not found", 404);
  }
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.insert(funds).values({
      title: data.title,
      target: money2(data.target),
      monthlyAmount: data.monthlyAmount ? money2(data.monthlyAmount) : null,
      dueDay: data.dueDay ?? null,
      activityId: data.activityId ?? null,
      description: data.description ?? null,
    }).returning();
    if (!row) throw new MoneyError("Failed to create fund", 500);
    await audit(v.id, "fund", row.id, "created", null, row, null, tx);
    return row;
  });
};

export const updateFundService = async (v: Viewer, fundId: string, data: TUpdateFund) => {
  assertTreasurer(v);
  const before = await db.query.funds.findFirst({ where: eq(funds.id, fundId) });
  if (!before) throw new MoneyError("Fund not found", 404);
  if (data.activityId) {
    const activity = await db.query.activities.findFirst({ where: eq(activities.id, data.activityId) });
    if (!activity) throw new MoneyError("Activity not found", 404);
  }
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.update(funds).set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.target !== undefined ? { target: money2(data.target) } : {}),
      ...(data.monthlyAmount !== undefined ? { monthlyAmount: data.monthlyAmount === null ? null : money2(data.monthlyAmount) } : {}),
      ...(data.dueDay !== undefined ? { dueDay: data.dueDay } : {}),
      ...(data.activityId !== undefined ? { activityId: data.activityId } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
    }).where(eq(funds.id, fundId)).returning();
    if (!row) throw new MoneyError("Fund not found", 404);
    await audit(v.id, "fund", fundId, "updated", before, row, null, tx);
    return row;
  });
};

export const deleteFundService = async (v: Viewer, fundId: string) => {
  assertAdmin(v);
  const before = await db.query.funds.findFirst({ where: eq(funds.id, fundId) });
  if (!before) throw new MoneyError("Fund not found", 404);
  return dbDirect.transaction(async (tx) => {
    await tx.delete(funds).where(eq(funds.id, fundId));
    await audit(v.id, "fund", fundId, "deleted", before, null, null, tx);
    return { deleted: fundId };
  });
};

export const fundLedgerService = async (v: Viewer, fundId: string, page: TPage) => {
  const fund = await getFundService(v, fundId);
  const contribs = await db.query.contributions.findMany({
    where: and(eq(contributions.fundId, fundId), isParent(v) ? eq(contributions.memberId, v.id) : undefined),
    with: { member: { columns: { id: true, fullName: true, nickname: true } } },
    orderBy: [desc(contributions.paidAt)],
    limit: page.limit,
  });
  const exps = await db.query.expenses.findMany({
    where: eq(expenses.fundId, fundId),
    with: { recordedBy: { columns: { id: true, fullName: true, nickname: true } } },
    orderBy: [desc(expenses.createdAt)],
    limit: page.limit,
  });
  return { fund, contributions: contribs, expenses: exps };
};

/* =========================================================
   2. CONTRIBUTIONS
   ========================================================= */
const contributionShape = {
  member: { columns: { id: true, fullName: true, nickname: true } },
  confirmedBy: { columns: { id: true, fullName: true, nickname: true } },
  fund: { columns: { id: true, title: true } },
} as const;

export const listContributionsService = async (v: Viewer, page: TContributionFilter) => {
  const rows = await db.query.contributions.findMany({
    where: and(
      page.fundId ? eq(contributions.fundId, page.fundId) : undefined,
      page.memberId ? eq(contributions.memberId, page.memberId) : undefined,
      page.status ? eq(contributions.status, page.status) : undefined,
      isParent(v) ? eq(contributions.memberId, v.id) : undefined,
      page.before ? lt(contributions.paidAt, page.before) : undefined
    ),
    with: contributionShape,
    orderBy: [desc(contributions.paidAt)],
    limit: page.limit,
  });
  return rows;
};

export const getContributionService = async (v: Viewer, contributionId: string) => {
  const row = await db.query.contributions.findFirst({
    where: eq(contributions.id, contributionId),
    with: contributionShape,
  });
  if (!row) throw new MoneyError("Contribution not found", 404);
  if (isParent(v) && row.memberId !== v.id) throw new MoneyError("Parents see only their own payments", 403);
  return row;
};

export const createContributionService = async (v: Viewer, data: TCreateContribution) => {
  assertCousin(v);
  const fund = await db.query.funds.findFirst({ where: eq(funds.id, data.fundId) });
  if (!fund) throw new MoneyError("Fund not found", 404);
  if (data.mpesaCode) {
    const dup = await db.query.contributions.findFirst({ where: eq(contributions.mpesaCode, data.mpesaCode) });
    if (dup) throw new MoneyError("That M-Pesa code is already recorded", 409);
  }
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.insert(contributions).values({
      fundId: data.fundId,
      memberId: v.id,
      amount: money2(data.amount),
      mpesaCode: data.mpesaCode ?? null,
      status: "pending",
      forMonth: data.forMonth ?? null,
      note: data.note ?? null,
    }).returning();
    if (!row) throw new MoneyError("Failed to record contribution", 500);
    await audit(v.id, "contribution", row.id, "created", null, row, null, tx);
    return row;
  });
};

/** Treasurer confirms/rejects someone else's payment. They cannot confirm their own. */
export const confirmContributionService = async (v: Viewer, contributionId: string, data: TConfirmContribution) => {
  assertTreasurer(v);
  const before = await db.query.contributions.findFirst({ where: eq(contributions.id, contributionId) });
  if (!before) throw new MoneyError("Contribution not found", 404);
  if (before.memberId === v.id)
    throw new MoneyError("You cannot confirm your own payment — ask another treasurer", 403);
  if (before.status !== "pending")
    throw new MoneyError(`Payment already ${before.status}`, 409);

  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.update(contributions).set({
      status: data.status,
      confirmedById: v.id,
      confirmedAt: new Date(),
      note: data.note ?? before.note ?? null,
    }).where(eq(contributions.id, contributionId)).returning();
    if (!row) throw new MoneyError("Contribution not found", 404);
    await audit(v.id, "contribution", contributionId, data.status, before, row, data.note ?? null, tx);
    return row;
  });
};

/** Self-confirmation is blocked; a member can only record, not approve. */
export const selfConfirmContributionService = async (_v: Viewer, _id: string, _data: TConfirmContribution) => {
  throw new MoneyError("Confirmations must come from another treasurer", 403);
};

export const deleteContributionService = async (v: Viewer, contributionId: string) => {
  const before = await db.query.contributions.findFirst({ where: eq(contributions.id, contributionId) });
  if (!before) throw new MoneyError("Contribution not found", 404);
  assertOwnerOrTreasurer(v, before.memberId);
  if (before.status === "confirmed" && !isAdmin(v))
    throw new MoneyError("Only an admin can delete a confirmed payment", 403);
  return dbDirect.transaction(async (tx) => {
    await tx.delete(contributions).where(eq(contributions.id, contributionId));
    await audit(v.id, "contribution", contributionId, "deleted", before, null, null, tx);
    return { deleted: contributionId };
  });
};

/* =========================================================
   3. EXPENSES + TWO APPROVERS
   ========================================================= */
const expenseShape = {
  fund: { columns: { id: true, title: true } },
  recordedBy: { columns: { id: true, fullName: true, nickname: true } },
  expenseApprovalsAsExpense: {
    columns: { memberId: true, approvedAt: true, note: true },
    with: { member: { columns: { id: true, fullName: true, nickname: true } } },
  },
} as const;

const presentExpense = (v: Viewer, row: TSelectExpenses & {
  fund: { id: string; title: string };
  recordedBy: { id: string; fullName: string; nickname: string | null };
  expenseApprovalsAsExpense: { memberId: string; approvedAt: Date; note: string | null; member: { id: string; fullName: string; nickname: string | null } }[];
}) => ({
  ...row,
  approvalCount: row.expenseApprovalsAsExpense.length,
  approvedByMe: row.expenseApprovalsAsExpense.some((a) => a.memberId === v.id),
  fullyApproved: row.expenseApprovalsAsExpense.length >= 2,
  canApprove: !isParent(v) && !row.expenseApprovalsAsExpense.some((a) => a.memberId === v.id) && row.recordedById !== v.id,
});

export const listExpensesService = async (v: Viewer, page: TPage & { fundId?: string }) => {
  const rows = await db.query.expenses.findMany({
    where: and(
      page.fundId ? eq(expenses.fundId, page.fundId) : undefined,
      page.before ? lt(expenses.createdAt, page.before) : undefined
    ),
    with: expenseShape,
    orderBy: [desc(expenses.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentExpense(v, r));
};

export const getExpenseService = async (v: Viewer, expenseId: string) => {
  const row = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId), with: expenseShape });
  if (!row) throw new MoneyError("Expense not found", 404);
  return presentExpense(v, row);
};

export const createExpenseService = async (v: Viewer, data: TCreateExpense) => {
  assertTreasurer(v);
  const fund = await db.query.funds.findFirst({ where: eq(funds.id, data.fundId) });
  if (!fund) throw new MoneyError("Fund not found", 404);
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.insert(expenses).values({
      fundId: data.fundId,
      purpose: data.purpose,
      amount: money2(data.amount),
      receiptUrl: data.receiptUrl ?? null,
      recordedById: v.id,
      spentAt: data.spentAt ?? null,
    }).returning();
    if (!row) throw new MoneyError("Failed to record expense", 500);
    await audit(v.id, "expense", row.id, "created", null, row, null, tx);
    return row;
  });
};

export const updateExpenseService = async (v: Viewer, expenseId: string, data: TUpdateExpense) => {
  assertTreasurer(v);
  const before = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
  if (!before) throw new MoneyError("Expense not found", 404);
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.update(expenses).set({
      ...(data.purpose !== undefined ? { purpose: data.purpose } : {}),
      ...(data.amount !== undefined ? { amount: money2(data.amount) } : {}),
      ...(data.receiptUrl !== undefined ? { receiptUrl: data.receiptUrl } : {}),
      ...(data.spentAt !== undefined ? { spentAt: data.spentAt } : {}),
    }).where(eq(expenses.id, expenseId)).returning();
    if (!row) throw new MoneyError("Expense not found", 404);
    await audit(v.id, "expense", expenseId, "updated", before, row, null, tx);
    return row;
  });
};

/** One of two required approvals. The recorder cannot approve their own expense. */
export const approveExpenseService = async (v: Viewer, expenseId: string, note?: string) => {
  assertCousin(v);
  const before = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
  if (!before) throw new MoneyError("Expense not found", 404);
  if (before.recordedById === v.id)
    throw new MoneyError("You cannot approve your own expense — need a second person", 403);

  return dbDirect.transaction(async (tx) => {
    const [existing] = await tx.select().from(expenseApprovals)
      .where(and(eq(expenseApprovals.expenseId, expenseId), eq(expenseApprovals.memberId, v.id)))
      .limit(1);
    if (existing) throw new MoneyError("You already approved this expense", 409);

    const [row] = await tx.insert(expenseApprovals).values({
      expenseId, memberId: v.id, note: note ?? null,
    }).returning();
    if (!row) throw new MoneyError("Failed to record approval", 500);

    const [{ total }] = await tx.select({ total: count() }).from(expenseApprovals)
      .where(eq(expenseApprovals.expenseId, expenseId));

    await audit(v.id, "approval", expenseId, "approved", null, row, note ?? null, tx);
    return { approval: row, approvalCount: total, fullyApproved: total >= 2 };
  });
};

export const deleteExpenseService = async (v: Viewer, expenseId: string) => {
  assertAdmin(v);
  const before = await db.query.expenses.findFirst({ where: eq(expenses.id, expenseId) });
  if (!before) throw new MoneyError("Expense not found", 404);
  return dbDirect.transaction(async (tx) => {
    await tx.delete(expenses).where(eq(expenses.id, expenseId));
    await audit(v.id, "expense", expenseId, "deleted", before, null, null, tx);
    return { deleted: expenseId };
  });
};