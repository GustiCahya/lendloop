const MAX_REPLAY_WINDOW_MS = 5 * 60 * 1000;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

/**
 * Signs `${timestampMs}.${rawBody}` using HMAC-SHA256 and returns lowercase hex.
 */
export async function signHmacPayload(
  secret: string,
  timestampMs: number,
  rawBody: string
): Promise<string> {
  if (!secret) throw new Error("Missing HMAC secret");
  const key = await importHmacKey(secret);
  const enc = new TextEncoder();
  const message = `${timestampMs}.${rawBody}`;
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(message)
  );
  return toHex(sig);
}

/**
 * Verifies an HMAC-SHA256 signature with replay-window and constant-time checks.
 */
export async function verifyHmacPayload(
  secret: string,
  timestampMs: number,
  rawBody: string,
  providedHex: string,
  nowMs: number = Date.now()
): Promise<boolean> {
  if (!secret || !providedHex || !Number.isFinite(timestampMs)) return false;
  if (Math.abs(nowMs - timestampMs) > MAX_REPLAY_WINDOW_MS) return false;

  const expectedHex = await signHmacPayload(secret, timestampMs, rawBody);
  return constantTimeEqual(expectedHex, providedHex.trim().toLowerCase());
}

/**
 * Builds a deterministic idempotency key for daily overdue reminder write-backs.
 */
export function buildReminderIdempotencyKey(
  loanId: string,
  reminderDate: string
): string {
  return `overdue:${loanId}:${reminderDate}`;
}
