"use client";

import { UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { isEnvConfigured } from "@/lib/env";
import { api } from "@/lib/convexApi";
import { TOOL_CATEGORIES } from "@/lib/domain";

type TabKey = "browse" | "my-listings" | "my-requests" | "incoming" | "admin";

function formatRelativeActivity(ts?: number, summary?: string) {
  if (!summary || !ts) return null;
  const diffDays = Math.floor((Date.now() - ts) / 86_400_000);
  const when =
    diffDays <= 0
      ? "today"
      : diffDays === 1
      ? "1 day ago"
      : `${diffDays} days ago`;
  return `${summary} (${when})`;
}

function DashboardContent() {
  const syncUser = useMutation(api.users.syncCurrentUser);
  const currentUser = useQuery(api.users.getCurrentUser) as any;

  const [tab, setTab] = useState<TabKey>("browse");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Create / Edit tool state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toolName, setToolName] = useState("");
  const [toolCategory, setToolCategory] = useState<string>(TOOL_CATEGORIES[0]);
  const [toolCondition, setToolCondition] = useState("Good");
  const [toolDesc, setToolDesc] = useState("");

  // Borrow request state
  const [borrowToolId, setBorrowToolId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    syncUser({}).catch(() => {});
  }, [syncUser]);

  const allTools = useQuery(api.tools.listAllForMember, {
    category: categoryFilter,
  }) as any[] | undefined;
  const myListings = useQuery(api.tools.listMyListings) as any[] | undefined;
  const myRequests = useQuery(api.loans.listMyRequests) as any[] | undefined;
  const incomingRequests = useQuery(api.loans.listIncomingRequests) as
    | any[]
    | undefined;

  const isAdmin = currentUser?.role === "admin";
  const adminLoans = useQuery(
    api.loans.listAllLoansForAdmin,
    isAdmin ? {} : "skip"
  ) as any[] | undefined;
  const adminUsers = useQuery(
    api.users.listUsersForAdmin,
    isAdmin ? {} : "skip"
  ) as any[] | undefined;

  const createTool = useMutation(api.tools.createTool);
  const updateTool = useMutation(api.tools.updateTool);
  const deleteTool = useMutation(api.tools.deleteTool);
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const updateLoanStatus = useMutation(api.loans.updateLoanStatus);
  const setTrustedLender = useMutation(api.users.setTrustedLender);

  const runAction = async (fn: () => Promise<unknown>, okText: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await fn();
      setStatusMsg(okText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await runAction(
        () =>
          updateTool({
            toolId: editingId,
            name: toolName,
            category: toolCategory,
            condition: toolCondition,
            description: toolDesc,
          }),
        "Listing updated."
      );
      setEditingId(null);
    } else {
      await runAction(
        () =>
          createTool({
            name: toolName,
            category: toolCategory,
            condition: toolCondition,
            description: toolDesc,
          }),
        "Tool listed."
      );
    }
    setToolName("");
    setToolDesc("");
  };

  const handleRequestBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowToolId) return;
    await runAction(
      () => requestBorrow({ toolId: borrowToolId, startDate, endDate }),
      "Borrow request submitted."
    );
    setBorrowToolId(null);
    setStartDate("");
    setEndDate("");
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <Link href="/" className="text-xl font-bold text-slate-900">
            LendLoop
          </Link>
          <p className="text-xs text-slate-500">
            Signed in as {currentUser?.displayName ?? "..."} (
            {currentUser?.role ?? "user"})
          </p>
        </div>
        <UserButton />
      </header>

      {errorMsg && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}

      <nav className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["browse", "Browse Tools"],
            ["my-listings", "My Listings"],
            ["my-requests", "My Requests"],
            ["incoming", "Incoming Requests"],
            ...(isAdmin ? ([["admin", "Admin"]] as const) : []),
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium ${
              tab === key
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "browse" && (
        <section>
          <div className="mb-4 flex items-center gap-3">
            <label htmlFor="catFilter" className="text-sm font-medium">
              Category:
            </label>
            <select
              id="catFilter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All categories</option>
              {TOOL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(allTools ?? []).map((t) => (
              <div
                key={t._id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{t.name}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        t.isAvailable
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {t.isAvailable ? "Available" : "Loaned Out"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {t.category} · Condition: {t.condition} · Owner:{" "}
                    {t.ownerName}
                    {t.trustedLender && (
                      <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                        Trusted Lender
                      </span>
                    )}
                  </p>
                  <p className="mt-2 text-sm text-slate-700">{t.description}</p>
                </div>

                {t.isAvailable && t.ownerId !== currentUser?.clerkId && (
                  <div className="mt-4">
                    {borrowToolId === t._id ? (
                      <form
                        onSubmit={handleRequestBorrow}
                        className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            required
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <input
                            type="date"
                            required
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="rounded bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Send Request
                          </button>
                          <button
                            type="button"
                            onClick={() => setBorrowToolId(null)}
                            className="rounded border border-slate-300 px-3 py-1 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setBorrowToolId(t._id)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Request to Borrow
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "my-listings" && (
        <section className="grid gap-6 md:grid-cols-2">
          <form
            onSubmit={handleSaveTool}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <h2 className="font-semibold text-slate-900">
              {editingId ? "Edit Listing" : "List a Tool"}
            </h2>
            <input
              type="text"
              required
              placeholder="Tool name (e.g. Cordless Drill)"
              value={toolName}
              onChange={(e) => setToolName(e.target.value)}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={toolCategory}
                onChange={(e) => setToolCategory(e.target.value)}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              >
                {TOOL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Condition"
                value={toolCondition}
                onChange={(e) => setToolCondition(e.target.value)}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Short description..."
              value={toolDesc}
              onChange={(e) => setToolDesc(e.target.value)}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                {editingId ? "Save Changes" : "Publish Tool"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setToolName("");
                    setToolDesc("");
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {(myListings ?? []).map((t) => (
              <div
                key={t._id}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t.name}</h3>
                  <span className="text-xs text-slate-500">{t.category}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{t.description}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(t._id);
                      setToolName(t.name);
                      setToolCategory(t.category);
                      setToolCondition(t.condition);
                      setToolDesc(t.description);
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () => deleteTool({ toolId: t._id }),
                        "Listing removed."
                      )
                    }
                    className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "my-requests" && (
        <section className="space-y-3">
          {(myRequests ?? []).map((l) => {
            const act = formatRelativeActivity(
              l.lastAutomationAt,
              l.lastAutomationSummary
            );
            return (
              <div
                key={l._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {l.toolName}{" "}
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs">
                      {l.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {l.startDate} to {l.endDate}
                  </div>
                  {act && (
                    <div className="mt-1 text-xs text-blue-700">{act}</div>
                  )}
                </div>
                {l.status === "approved" && (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () => updateLoanStatus({ loanId: l._id, action: "return" }),
                        "Marked returned."
                      )
                    }
                    className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Returned
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      {tab === "incoming" && (
        <section className="space-y-3">
          {(incomingRequests ?? []).map((l) => {
            const act = formatRelativeActivity(
              l.lastAutomationAt,
              l.lastAutomationSummary
            );
            return (
              <div
                key={l._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {l.toolName}{" "}
                    <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs">
                      {l.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Dates: {l.startDate} to {l.endDate}
                  </div>
                  {act && (
                    <div className="mt-1 text-xs text-blue-700">{act}</div>
                  )}
                </div>
                <div className="flex gap-2">
                  {l.status === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () =>
                              updateLoanStatus({
                                loanId: l._id,
                                action: "approve",
                              }),
                            "Request approved."
                          )
                        }
                        className="rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            () =>
                              updateLoanStatus({
                                loanId: l._id,
                                action: "decline",
                              }),
                            "Request declined."
                          )
                        }
                        className="rounded border border-red-200 px-3 py-1.5 text-xs text-red-700"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {l.status === "approved" && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () =>
                            updateLoanStatus({
                              loanId: l._id,
                              action: "return",
                            }),
                          "Marked returned."
                        )
                      }
                      className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Returned
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {tab === "admin" && isAdmin && (
        <section className="space-y-6">
          <div>
            <h2 className="mb-2 font-semibold text-slate-900">
              Manage Trusted Lenders
            </h2>
            <div className="space-y-2">
              {(adminUsers ?? []).map((u) => (
                <div
                  key={u._id}
                  className="flex items-center justify-between rounded border border-slate-200 bg-white px-4 py-2 text-sm"
                >
                  <span>
                    {u.displayName} ({u.role})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () =>
                          setTrustedLender({
                            targetClerkId: u.clerkId,
                            trustedLender: !u.trustedLender,
                          }),
                        "Updated Trusted Lender badge."
                      )
                    }
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {u.trustedLender ? "Revoke Trusted" : "Mark Trusted Lender"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-2 font-semibold text-slate-900">
              All Listings (Moderation)
            </h2>
            <div className="space-y-2">
              {(allTools ?? []).map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded border border-slate-200 bg-white px-4 py-2 text-sm"
                >
                  <span>
                    {t.name} ({t.category}) — {t.ownerName}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () => deleteTool({ toolId: t._id }),
                        "Listing removed by admin."
                      )
                    }
                    className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                  >
                    Remove Listing
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-2 font-semibold text-slate-900">All Loans</h2>
            <div className="space-y-2">
              {(adminLoans ?? []).map((l) => (
                <div
                  key={l._id}
                  className="rounded border border-slate-200 bg-white px-4 py-2 text-xs"
                >
                  {l.toolName} · {l.status} · {l.startDate} → {l.endDate}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default function DashboardPage() {
  if (!isEnvConfigured()) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="mt-2 text-sm text-slate-600">
          Configure Clerk and Convex in <code>.env.local</code> to load live data.
        </p>
      </main>
    );
  }
  return <DashboardContent />;
}
