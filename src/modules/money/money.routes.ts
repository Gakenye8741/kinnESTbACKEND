// money.routes.ts  (mount at /api/money)
import { Router } from "express";
import {
  approveExpense,
  confirmContribution,
  createContribution,
  createExpense,
  createFund,
  deleteContribution,
  deleteExpense,
  deleteFund,
  fundLedger,
  getContribution,
  getExpense,
  getFund,
  listAuditLog,
  listContributions,
  listExpenses,
  listFunds,
  updateExpense,
  updateFund,
} from "./money.controller";
import { requireAuth } from "../../middleware/auth.middleware";

const moneyRouter = Router();
moneyRouter.use(requireAuth);

/* =========================================================
   FUNDS
   ========================================================= */
moneyRouter.get("/funds", listFunds);
moneyRouter.post("/funds", createFund);
moneyRouter.get("/funds/:fundId", getFund);
moneyRouter.patch("/funds/:fundId", updateFund);
moneyRouter.delete("/funds/:fundId", deleteFund);
moneyRouter.get("/funds/:fundId/ledger", fundLedger);

/* =========================================================
   CONTRIBUTIONS
   ========================================================= */
moneyRouter.get("/contributions", listContributions);
moneyRouter.post("/contributions", createContribution);
moneyRouter.get("/contributions/:contributionId", getContribution);
moneyRouter.patch("/contributions/:contributionId/confirm", confirmContribution);
moneyRouter.delete("/contributions/:contributionId", deleteContribution);

/* =========================================================
   EXPENSES
   ========================================================= */
moneyRouter.get("/expenses", listExpenses);
moneyRouter.post("/expenses", createExpense);
moneyRouter.get("/expenses/:expenseId", getExpense);
moneyRouter.patch("/expenses/:expenseId", updateExpense);
moneyRouter.patch("/expenses/:expenseId/approve", approveExpense);
moneyRouter.delete("/expenses/:expenseId", deleteExpense);

/* =========================================================
   AUDIT LOG (admin only — enforced in service)
   ========================================================= */
moneyRouter.get("/audit", listAuditLog);

export default moneyRouter;