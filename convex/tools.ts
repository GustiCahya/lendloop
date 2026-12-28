import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertCanModifyTool, toPublicTool } from "../src/lib/domain";
import { requireAuthenticatedUser } from "./lib/auth";

/**
 * Public read-only list of available tools: name and category only, zero owner PII.
 */
export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_available", (q) => q.eq("isAvailable", true))
      .collect();

    return tools.map((t) =>
      toPublicTool({
        _id: String(t._id),
        name: t.name,
        category: t.category,
        condition: t.condition,
        description: t.description,
        ownerId: t.ownerId,
        isAvailable: t.isAvailable,
      })
    );
  },
});

/**
 * Authenticated list of all tools with availability and trusted-lender badge.
 */
export const listAllForMember = query({
  args: {
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAuthenticatedUser(ctx);
    const allTools =
      args.category && args.category !== "all"
        ? await ctx.db
            .query("tools")
            .withIndex("by_category", (q) => q.eq("category", args.category!))
            .collect()
        : await ctx.db.query("tools").collect();

    const users = await ctx.db.query("users").collect();
    const userMap = new Map(users.map((u) => [u.clerkId, u]));

    return allTools.map((t) => {
      const owner = userMap.get(t.ownerId);
      return {
        _id: t._id,
        name: t.name,
        category: t.category,
        condition: t.condition,
        description: t.description,
        ownerId: t.ownerId,
        ownerName: owner?.displayName ?? "Neighbor",
        trustedLender: owner?.trustedLender ?? false,
        isAvailable: t.isAvailable,
        createdAt: t.createdAt,
      };
    });
  },
});

export const listMyListings = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    return await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", actor.userId))
      .collect();
  },
});

export const createTool = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const name = args.name.trim();
    const description = args.description.trim();
    if (!name || !description) {
      throw new Error("BadRequest: name and description are required");
    }

    return await ctx.db.insert("tools", {
      name,
      category: args.category.trim().toLowerCase(),
      condition: args.condition.trim(),
      description,
      ownerId: actor.userId,
      isAvailable: true,
      createdAt: Date.now(),
    });
  },
});

export const updateTool = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: v.string(),
    condition: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("NotFound: tool not found");

    assertCanModifyTool(actor, tool.ownerId, "edit");

    await ctx.db.patch(args.toolId, {
      name: args.name.trim(),
      category: args.category.trim().toLowerCase(),
      condition: args.condition.trim(),
      description: args.description.trim(),
    });
    return { ok: true };
  },
});

export const deleteTool = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireAuthenticatedUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("NotFound: tool not found");

    assertCanModifyTool(actor, tool.ownerId, "delete");

    await ctx.db.delete(args.toolId);
    return { ok: true };
  },
});
