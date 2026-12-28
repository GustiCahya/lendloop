import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import {
  assertCanActOnLoan,
  assertCanRequestBorrow,
  assertIsAdmin,
  isLoanOverdue,
  validateBorrowDates,
} from "../src/lib/domain";
import { signHmacPayload } from "../src/lib/security";
import { requireAuthenticatedUser } from "./lib/auth";

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    validateBorrowDates(args.startDate, args.endDate);

    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("NotFound: tool not found");
    if (!tool.isAvailable) {
      throw new Error("Conflict: tool is currently loaned out");
    }
    assertCanRequestBorrow(actor.userId, tool.ownerId);

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: args.toolId,
      ownerId: tool.ownerId,
      borrowerId: actor.userId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.scheduler.runAfter(0, internal.loans.dispatchN8nRequestWebhook, {
      loanId: String(loanId),
      toolName: tool.name,
      status: "pending",
      startDate: args.startDate,
      endDate: args.endDate,
    });

    return loanId;
  },
});

export const updateLoanStatus = mutation({
  args: {
    loanId: v.id("loans"),
    action: v.union(
      v.literal("approve"),
      v.literal("decline"),
      v.literal("return")
    ),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("NotFound: loan not found");

    assertCanActOnLoan(
      actor,
      { ownerId: loan.ownerId, borrowerId: loan.borrowerId },
      args.action
    );

    const tool = await ctx.db.get(loan.toolId);
    if (!tool) throw new Error("NotFound: tool not found");

    let nextStatus: "approved" | "declined" | "returned";
    if (args.action === "approve") {
      if (loan.status !== "pending") {
        throw new Error("Conflict: only pending requests can be approved");
      }
      if (!tool.isAvailable) {
        throw new Error("Conflict: tool is already loaned out");
      }
      nextStatus = "approved";
      await ctx.db.patch(loan.toolId, { isAvailable: false });
    } else if (args.action === "decline") {
      if (loan.status !== "pending") {
        throw new Error("Conflict: only pending requests can be declined");
      }
      nextStatus = "declined";
    } else {
      if (loan.status !== "approved") {
        throw new Error("Conflict: only approved loans can be marked returned");
      }
      nextStatus = "returned";
      await ctx.db.patch(loan.toolId, { isAvailable: true });
    }

    await ctx.db.patch(args.loanId, {
      status: nextStatus,
      updatedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.loans.dispatchN8nRequestWebhook, {
      loanId: String(args.loanId),
      toolName: tool.name,
      status: nextStatus,
      startDate: loan.startDate,
      endDate: loan.endDate,
    });

    return { ok: true, status: nextStatus };
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", actor.userId))
      .collect();
    return await hydrateLoans(ctx, loans);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", actor.userId))
      .collect();
    return await hydrateLoans(ctx, loans);
  },
});

export const listAllLoansForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    assertIsAdmin(actor);
    const loans = await ctx.db.query("loans").collect();
    return await hydrateLoans(ctx, loans);
  },
});

async function hydrateLoans(ctx: any, loans: any[]) {
  const results = [];
  for (const l of loans) {
    const tool = await ctx.db.get(l.toolId);
    results.push({
      ...l,
      toolName: tool?.name ?? "Deleted tool",
      toolCategory: tool?.category ?? "other",
    });
  }
  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Outbound HMAC-signed webhook to n8n with data minimization (opaque loanId + toolName + status + dates).
 */
export const dispatchN8nRequestWebhook = internalAction({
  args: {
    loanId: v.string(),
    toolName: v.string(),
    status: v.string(),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (_ctx, args) => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_HMAC_SECRET;
    if (!webhookUrl || !secret) {
      console.warn("Skipping n8n webhook dispatch: N8N_WEBHOOK_URL or LENDLOOP_HMAC_SECRET unset");
      return;
    }

    const timestampMs = Date.now();
    const rawBody = JSON.stringify({
      event: "loan.status_changed",
      loanId: args.loanId,
      toolName: args.toolName,
      status: args.status,
      startDate: args.startDate,
      endDate: args.endDate,
    });
    const signature = await signHmacPayload(secret, timestampMs, rawBody);

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-LendLoop-Timestamp": String(timestampMs),
        "X-LendLoop-Signature": signature,
      },
      body: rawBody,
    });

    if (!res.ok) {
      throw new Error(`n8n webhook returned HTTP ${res.status}`);
    }
  },
});

export const getOverdueLoansInternal = internalQuery({
  args: { todayDate: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = [];
    for (const loan of approved) {
      if (!isLoanOverdue(loan, args.todayDate)) continue;
      const tool = await ctx.db.get(loan.toolId);
      overdue.push({
        loanId: String(loan._id),
        toolName: tool?.name ?? "Tool",
        borrowerId: loan.borrowerId,
        endDate: loan.endDate,
      });
    }
    return overdue;
  },
});

export const recordAutomationAckInternal = internalMutation({
  args: {
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    eventType: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationLogs")
      .withIndex("by_idempotency_key", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey)
      )
      .unique();

    if (existing) {
      return { deduplicated: true, logId: existing._id };
    }

    const now = Date.now();
    const logId = await ctx.db.insert("automationLogs", {
      loanId: args.loanId,
      idempotencyKey: args.idempotencyKey,
      eventType: args.eventType,
      message: args.message,
      createdAt: now,
    });

    await ctx.db.patch(args.loanId, {
      lastAutomationSummary: args.message,
      lastAutomationAt: now,
    });

    return { deduplicated: false, logId };
  },
});
