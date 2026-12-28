import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import { verifyHmacPayload } from "../src/lib/security";

const http = httpRouter();

async function verifyRequestHmac(
  request: Request,
  rawBody: string
): Promise<boolean> {
  const secret = process.env.LENDLOOP_HMAC_SECRET ?? "";
  const tsHeader = request.headers.get("X-LendLoop-Timestamp") ?? "";
  const sigHeader = request.headers.get("X-LendLoop-Signature") ?? "";
  const tsMs = Number(tsHeader);
  return await verifyHmacPayload(secret, tsMs, rawBody, sigHeader);
}

http.route({
  path: "/api/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const ok = await verifyRequestHmac(request, "GET:/api/overdue-loans");
    if (!ok) {
      return new Response(JSON.stringify({ error: "Invalid HMAC signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const todayDate = new Date().toISOString().slice(0, 10);
    const loans = await ctx.runQuery(internal.loans.getOverdueLoansInternal, {
      todayDate,
    });

    return new Response(JSON.stringify({ todayDate, loans }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

http.route({
  path: "/api/automation/reminder-ack",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const ok = await verifyRequestHmac(request, rawBody);
    if (!ok) {
      return new Response(JSON.stringify({ error: "Invalid HMAC signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    let payload: {
      loanId?: string;
      idempotencyKey?: string;
      eventType?: string;
      message?: string;
    };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Malformed JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!payload.loanId || !payload.idempotencyKey || !payload.message) {
      return new Response(
        JSON.stringify({
          error: "loanId, idempotencyKey, and message are required",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = await ctx.runMutation(
      internal.loans.recordAutomationAckInternal,
      {
        loanId: payload.loanId as Id<"loans">,
        idempotencyKey: payload.idempotencyKey,
        eventType: payload.eventType ?? "overdue_reminder",
        message: payload.message,
      }
    );

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
