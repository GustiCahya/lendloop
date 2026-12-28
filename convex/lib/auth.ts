import { MutationCtx, QueryCtx } from "../_generated/server";
import { Actor, UserRole } from "../../src/lib/domain";

export async function requireAuthenticatedUser(
  ctx: QueryCtx | MutationCtx
): Promise<{ actor: Actor; displayName: string }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized: sign in required");
  }

  const clerkId = identity.subject;
  const existing = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
    .unique();

  const role: UserRole = existing?.role ?? "user";
  const displayName =
    existing?.displayName ?? identity.name ?? identity.nickname ?? "Neighbor";

  return {
    actor: { userId: clerkId, role },
    displayName,
  };
}
