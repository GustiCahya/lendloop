import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanActOnLoan,
  assertCanModifyTool,
  assertCanRequestBorrow,
  assertIsAdmin,
  isLoanOverdue,
  toPublicTool,
  validateBorrowDates,
} from "../src/lib/domain.js";

test("toPublicTool strips owner PII and private fields", () => {
  const pub = toPublicTool({
    _id: "tool_1",
    name: "Cordless Drill",
    category: "power tools",
    condition: "Good",
    description: "18V DeWalt",
    ownerId: "user_abc",
    ownerName: "Alice",
    isAvailable: true,
  });

  assert.deepEqual(pub, {
    _id: "tool_1",
    name: "Cordless Drill",
    category: "power tools",
  });
  assert.equal("ownerId" in pub, false);
  assert.equal("ownerName" in pub, false);
  assert.equal("description" in pub, false);
});

test("RBAC enforces owner-only edits for user and global remove for admin", () => {
  const userActor = { userId: "u1", role: "user" as const };
  const adminActor = { userId: "admin1", role: "admin" as const };

  assert.doesNotThrow(() => assertCanModifyTool(userActor, "u1", "edit"));
  assert.throws(
    () => assertCanModifyTool(userActor, "u2", "edit"),
    /Forbidden/i
  );
  assert.throws(
    () => assertCanModifyTool(userActor, "u2", "delete"),
    /Forbidden/i
  );

  // Admin can remove any listing
  assert.doesNotThrow(() => assertCanModifyTool(adminActor, "u2", "delete"));

  // Only admin can mark Trusted Lender
  assert.throws(() => assertIsAdmin(userActor), /Forbidden/i);
  assert.doesNotThrow(() => assertIsAdmin(adminActor));
});

test("Loan RBAC prevents self-borrowing and unauthorized approvals", () => {
  const owner = { userId: "owner_1", role: "user" as const };
  const borrower = { userId: "borrower_1", role: "user" as const };
  const stranger = { userId: "stranger_1", role: "user" as const };

  assert.throws(() => assertCanRequestBorrow("owner_1", "owner_1"), /own tool/i);
  assert.doesNotThrow(() => assertCanRequestBorrow("borrower_1", "owner_1"));

  // Approve/decline: only tool owner
  assert.doesNotThrow(() =>
    assertCanActOnLoan(owner, { ownerId: "owner_1", borrowerId: "borrower_1" }, "approve")
  );
  assert.throws(
    () =>
      assertCanActOnLoan(borrower, { ownerId: "owner_1", borrowerId: "borrower_1" }, "approve"),
    /Forbidden/i
  );
  assert.throws(
    () =>
      assertCanActOnLoan(stranger, { ownerId: "owner_1", borrowerId: "borrower_1" }, "decline"),
    /Forbidden/i
  );

  // Mark returned: owner or borrower
  assert.doesNotThrow(() =>
    assertCanActOnLoan(borrower, { ownerId: "owner_1", borrowerId: "borrower_1" }, "return")
  );
});

test("validateBorrowDates and isLoanOverdue handle date boundaries", () => {
  assert.doesNotThrow(() => validateBorrowDates("2026-12-28", "2026-12-30"));
  assert.throws(
    () => validateBorrowDates("2026-12-30", "2026-12-28"),
    /endDate/i
  );
  assert.throws(
    () => validateBorrowDates("2026-02-30", "2026-03-01"),
    /valid YYYY-MM-DD/i
  );

  assert.equal(
    isLoanOverdue({ status: "approved", endDate: "2026-12-27" }, "2026-12-28"),
    true
  );
  assert.equal(
    isLoanOverdue({ status: "approved", endDate: "2026-12-28" }, "2026-12-28"),
    false
  );
  assert.equal(
    isLoanOverdue({ status: "returned", endDate: "2026-12-20" }, "2026-12-28"),
    false
  );
});
