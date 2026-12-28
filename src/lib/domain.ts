export type UserRole = "admin" | "user";

export interface Actor {
  userId: string;
  role: UserRole;
}

export interface ToolRecord {
  _id: string;
  name: string;
  category: string;
  condition: string;
  description: string;
  ownerId: string;
  ownerName?: string;
  isAvailable: boolean;
}

export interface PublicTool {
  _id: string;
  name: string;
  category: string;
}

export const TOOL_CATEGORIES = [
  "power tools",
  "garden",
  "kitchen",
  "camping",
  "hand tools",
  "other",
] as const;

export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Projects a tool record down to public-safe fields with zero owner PII.
 */
export function toPublicTool(tool: ToolRecord): PublicTool {
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
  };
}

export function assertIsAdmin(actor: Actor): void {
  if (actor.role !== "admin") {
    throw new Error("Forbidden: admin role required");
  }
}

export function assertCanModifyTool(
  actor: Actor,
  toolOwnerId: string,
  action: "edit" | "delete"
): void {
  if (action === "delete" && actor.role === "admin") return;
  if (toolOwnerId !== actor.userId) {
    throw new Error(`Forbidden: cannot ${action} another user's listing`);
  }
}

export function assertCanRequestBorrow(
  borrowerId: string,
  toolOwnerId: string
): void {
  if (borrowerId === toolOwnerId) {
    throw new Error("BadRequest: cannot request to borrow your own tool");
  }
}

export function assertCanActOnLoan(
  actor: Actor,
  loan: { ownerId: string; borrowerId: string },
  action: "approve" | "decline" | "return"
): void {
  if (action === "approve" || action === "decline") {
    if (actor.userId !== loan.ownerId) {
      throw new Error("Forbidden: only the tool owner can approve or decline");
    }
    return;
  }
  if (actor.userId !== loan.ownerId && actor.userId !== loan.borrowerId) {
    throw new Error("Forbidden: only the tool owner or borrower can mark returned");
  }
}

export function validateBorrowDates(startDate: string, endDate: string): void {
  if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) {
    throw new Error("BadRequest: startDate and endDate must be valid YYYY-MM-DD dates");
  }
  if (endDate < startDate) {
    throw new Error("BadRequest: endDate must be on or after startDate");
  }
}

export function isLoanOverdue(
  loan: { status: string; endDate: string },
  todayDate: string
): boolean {
  return loan.status === "approved" && loan.endDate < todayDate;
}
