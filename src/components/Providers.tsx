"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import React, { useMemo } from "react";
import { isEnvConfigured } from "@/lib/env";

export function Providers({ children }: { children: React.ReactNode }) {
  const configured = isEnvConfigured();
  const convex = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!url || url.includes("replace-me")) return null;
    return new ConvexReactClient(url);
  }, []);

  if (!configured || !convex) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Setup required: add valid Clerk and Convex keys in <code>.env.local</code> (see <code>README.md</code>) to enable live auth and database sync.
        </div>
        {children}
      </div>
    );
  }

  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
