import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertIsAdmin } from "../src/lib/domain";
import { requireAuthenticatedUser } from "./lib/auth";

/**
 * Ensures the signed-in Clerk user has a local user profile record.
 */
export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized: sign in required");

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) return existing;

    const id = await ctx.db.insert("users", {
      clerkId: identity.subject,
      displayName: identity.name ?? identity.nickname ?? "Neighbor",
      role: "user",
      trustedLender: false,
      createdAt: Date.now(),
    });
    return await ctx.db.get(id);
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();
  },
});

export const listUsersForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    assertIsAdmin(actor);
    return await ctx.db.query("users").collect();
  },
});

export const setTrustedLender = mutation({
  args: {
    targetClerkId: v.string(),
    trustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    assertIsAdmin(actor);

    const target = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", args.targetClerkId))
      .unique();
    if (!target) throw new Error("NotFound: user not found");

    await ctx.db.patch(target._id, { trustedLender: args.trustedLender });
    return { ok: true };
  },
});
