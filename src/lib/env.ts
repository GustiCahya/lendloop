export function isEnvConfigured(): boolean {
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  return (
    pk.startsWith("pk_") &&
    !pk.includes("replace_me") &&
    convexUrl.startsWith("https://") &&
    !convexUrl.includes("replace-me")
  );
}
