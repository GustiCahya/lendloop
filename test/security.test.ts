import assert from "node:assert/strict";
import test from "node:test";
import {
  buildReminderIdempotencyKey,
  signHmacPayload,
  verifyHmacPayload,
} from "../src/lib/security.js";

test("signHmacPayload and verifyHmacPayload succeed for valid payload and timestamp", async () => {
  const secret = "test-secret-32-bytes-minimum-123456";
  const body = JSON.stringify({ loanId: "loan_1", status: "approved" });
  const ts = 1_700_000_000_000;

  const sig = await signHmacPayload(secret, ts, body);
  const ok = await verifyHmacPayload(secret, ts, body, sig, ts + 30_000);
  assert.equal(ok, true);
});

test("verifyHmacPayload rejects tampered body, wrong secret, or stale timestamp", async () => {
  const secret = "test-secret-32-bytes-minimum-123456";
  const body = JSON.stringify({ loanId: "loan_1", status: "approved" });
  const ts = 1_700_000_000_000;
  const sig = await signHmacPayload(secret, ts, body);

  // Tampered body
  assert.equal(
    await verifyHmacPayload(
      secret,
      ts,
      JSON.stringify({ loanId: "loan_1", status: "returned" }),
      sig,
      ts + 1_000
    ),
    false
  );

  // Wrong secret
  assert.equal(
    await verifyHmacPayload("wrong-secret", ts, body, sig, ts + 1_000),
    false
  );

  // Replay outside 5-minute window
  assert.equal(
    await verifyHmacPayload(secret, ts, body, sig, ts + 6 * 60_000),
    false
  );
});

test("buildReminderIdempotencyKey is deterministic per loan and date", () => {
  const k1 = buildReminderIdempotencyKey("loan_42", "2026-12-28");
  const k2 = buildReminderIdempotencyKey("loan_42", "2026-12-28");
  const k3 = buildReminderIdempotencyKey("loan_42", "2026-12-29");
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
