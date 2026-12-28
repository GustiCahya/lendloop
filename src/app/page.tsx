"use client";

import { SignInButton, SignedIn, SignedOut } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { isEnvConfigured } from "@/lib/env";
import { api } from "@/lib/convexApi";
import type { PublicTool } from "@/lib/domain";

function PublicToolsList() {
  const tools = useQuery(api.tools.listPublicAvailable) as
    | PublicTool[]
    | undefined;

  if (tools === undefined) {
    return (
      <p className="text-sm text-slate-500">Loading available tools...</p>
    );
  }

  if (tools.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
        No available tools listed right now. Sign in to list the first tool in your neighborhood.
      </div>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {tools.map((tool) => (
        <li
          key={tool._id}
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-xs"
        >
          <span className="font-medium text-slate-900">{tool.name}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {tool.category}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function HomePage() {
  const configured = isEnvConfigured();

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <header className="mb-10 flex flex-col gap-4 border-b border-slate-200 pb-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            LendLoop
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Borrow what you need. Lend what you don&apos;t.
          </p>
        </div>

        <div>
          {configured ? (
            <>
              <SignedOut>
                <SignInButton mode="modal" forceRedirectUrl="/dashboard">
                  <button
                    type="button"
                    className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Sign in to lend or borrow
                  </button>
                </SignInButton>
              </SignedOut>
              <SignedIn>
                <Link
                  href="/dashboard"
                  className="inline-block rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Open Dashboard
                </Link>
              </SignedIn>
            </>
          ) : (
            <Link
              href="/sign-in"
              className="inline-block rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign in to lend or borrow
            </Link>
          )}
        </div>
      </header>

      <section aria-labelledby="available-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="available-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Available Neighborhood Tools
          </h2>
          <span className="text-xs text-slate-500">
            Read-only preview (no neighbor details shown publicly)
          </span>
        </div>

        {configured ? (
          <PublicToolsList />
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            Connect Clerk and Convex in <code>.env.local</code> to view live neighborhood listings.
          </div>
        )}
      </section>
    </main>
  );
}
