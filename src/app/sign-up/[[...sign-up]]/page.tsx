import { SignUp } from "@clerk/nextjs";
import { isEnvConfigured } from "@/lib/env";

export default function SignUpPage() {
  if (!isEnvConfigured()) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold">Clerk Not Configured</h1>
        <p className="mt-2 text-sm text-slate-600">
          Set <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
          <code>CLERK_SECRET_KEY</code> in <code>.env.local</code>.
        </p>
      </main>
    );
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <SignUp forceRedirectUrl="/dashboard" />
    </main>
  );
}
