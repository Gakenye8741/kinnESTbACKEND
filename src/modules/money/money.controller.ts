// money.controller.ts
import { RequestHandler, Response } from "express";
import {
  MoneyError,
  approveExpenseService,
  confirmContributionService,
  createContributionService,
  createExpenseService,
  createFundService,
  deleteContributionService,
  deleteExpenseService,
  deleteFundService,
  fundLedgerService,
  getContributionService,
  getExpenseService,
  getFundService,
  getViewerService,
  listAuditLogService,
  listContributionsService,
  listExpensesService,
  listFundsService,
  updateExpenseService,
  updateFundService,
} from "./money.service";
import {
  approveExpenseValidator,
  confirmContributionValidator,
  contributionFilterValidator,
  contributionParamValidator,
  createContributionValidator,
  createExpenseValidator,
  createFundValidator,
  expenseParamValidator,
  fundFilterValidator,
  fundParamValidator,
  pageValidator,
  updateExpenseValidator,
  updateFundValidator,
} from "../../validators/money.validator";

/* =========================================================
   UTILS
   ========================================================= */
const sendError = (res: Response, err: unknown): void => {
  if (err instanceof MoneyError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[MONEY UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   FUNDS
   ========================================================= */
export const listFunds: RequestHandler = async (req, res) => {
  try {
    const query = fundFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listFundsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getFund: RequestHandler = async (req, res) => {
  try {
    const params = fundParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getFundService(viewer, params.data.fundId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createFund: RequestHandler = async (req, res) => {
  try {
    const body = createFundValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Fund created.", data: await createFundService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateFund: RequestHandler = async (req, res) => {
  try {
    const params = fundParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateFundValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Fund updated.", data: await updateFundService(viewer, params.data.fundId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteFund: RequestHandler = async (req, res) => {
  try {
    const params = fundParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Fund removed.", data: await deleteFundService(viewer, params.data.fundId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const fundLedger: RequestHandler = async (req, res) => {
  try {
    const params = fundParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await fundLedgerService(viewer, params.data.fundId, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   CONTRIBUTIONS
   ========================================================= */
export const listContributions: RequestHandler = async (req, res) => {
  try {
    const query = contributionFilterValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listContributionsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getContribution: RequestHandler = async (req, res) => {
  try {
    const params = contributionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getContributionService(viewer, params.data.contributionId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createContribution: RequestHandler = async (req, res) => {
  try {
    const body = createContributionValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Contribution recorded. Waiting for confirmation.", data: await createContributionService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const confirmContribution: RequestHandler = async (req, res) => {
  try {
    const params = contributionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = confirmContributionValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.status === "confirmed" ? "Payment confirmed." : "Payment rejected.",
      data: await confirmContributionService(viewer, params.data.contributionId, body.data),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteContribution: RequestHandler = async (req, res) => {
  try {
    const params = contributionParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Contribution removed.", data: await deleteContributionService(viewer, params.data.contributionId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   EXPENSES
   ========================================================= */
export const listExpenses: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const fundId = typeof req.query.fundId === "string" ? req.query.fundId : undefined;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listExpensesService(viewer, { ...query.data, fundId }) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getExpense: RequestHandler = async (req, res) => {
  try {
    const params = expenseParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getExpenseService(viewer, params.data.expenseId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createExpense: RequestHandler = async (req, res) => {
  try {
    const body = createExpenseValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Expense recorded. Needs two approvals.", data: await createExpenseService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateExpense: RequestHandler = async (req, res) => {
  try {
    const params = expenseParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateExpenseValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Expense updated.", data: await updateExpenseService(viewer, params.data.expenseId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const approveExpense: RequestHandler = async (req, res) => {
  try {
    const params = expenseParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = approveExpenseValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    const result = await approveExpenseService(viewer, params.data.expenseId, body.data.note);
    res.json({
      message: result.fullyApproved ? "Expense fully approved." : `Approval recorded (${result.approvalCount}/2).`,
      data: result,
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteExpense: RequestHandler = async (req, res) => {
  try {
    const params = expenseParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Expense removed.", data: await deleteExpenseService(viewer, params.data.expenseId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   AUDIT
   ========================================================= */
export const listAuditLog: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const entity = typeof req.query.entity === "string" ? req.query.entity : undefined;
    const entityId = typeof req.query.entityId === "string" ? req.query.entityId : undefined;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAuditLogService(viewer, entity, entityId, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};