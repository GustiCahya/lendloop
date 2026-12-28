# LendLoop

Neighborhood tool-lending board with automated request notifications and daily overdue reminders.

Tagline: **Borrow what you need. Lend what you don't.**

---

## Architecture

- **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS)
  - Public page (`/`): read-only list of available tools (`name` and `category` only, zero owner PII) + Clerk sign-in CTA.
  - Authenticated dashboard (`/dashboard`): browse & filter tools, request borrow date ranges, manage `My listings`, `My requests`, `Incoming requests`, view recent automation activity, and `Admin` moderation.
- **Auth:** Clerk (`@clerk/nextjs`) wired to Convex via `ConvexProviderWithClerk` and `convex/auth.config.ts`.
- **Backend & Data:** Convex (`convex/schema.ts`, `tools.ts`, `loans.ts`, `users.ts`, `http.ts`).
- **Workflow Automation:** n8n (`docker-compose.yml` + exported JSONs in `n8n/workflows/`).

---

## Local Setup

### 1. Environment Variables

Copy `.env.example` to `.env.local` (for Next.js) and `.env` (for Docker Compose):

```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — from your Clerk dashboard.
- `CLERK_JWT_ISSUER_DOMAIN` — Clerk JWT issuer URL (configured with a `convex` JWT template).
- `NEXT_PUBLIC_CONVEX_URL` / `CONVEX_DEPLOYMENT` — from `npx convex dev`.
- `CONVEX_SITE_URL` — your Convex HTTP actions base URL (e.g. `https://<slug>.convex.site`).
- `LENDLOOP_HMAC_SECRET` — shared 32-byte random hex secret set in `.env`, Convex Dashboard Environment Variables, and n8n environment.
- `N8N_WEBHOOK_URL` — e.g. `http://localhost:5678/webhook/lendloop-request-event` (or ngrok/tunnel URL when Convex Cloud calls local n8n).

### 2. Install & Run Next.js + Convex

```bash
npm install
npx convex dev
npm run dev
```

Run tests and build verification:

```bash
npm test
npm run lint
npm run build
```

### 3. Run n8n Locally via Docker

```bash
docker compose up -d
```

1. Open `http://localhost:5678`.
2. Import the three workflows from `n8n/workflows/`:
   - `error-handler.json`
   - `request-notification.json`
   - `overdue-reminders.json`
3. Activate all workflows. Secrets are read from `$env.LENDLOOP_HMAC_SECRET` and `$env.CONVEX_SITE_URL` — never stored inside workflow JSON files.

---

## Security & Data-Minimization Decisions

1. **Public Data Minimization (`REQ-01`):** `tools:listPublicAvailable` projects records through `toPublicTool()`, returning only `_id`, `name`, and `category`—never `ownerId`, `ownerName`, or borrower info.
2. **Server-Enforced RBAC (`REQ-03`):** Every Convex mutation/query checks `ctx.auth.getUserIdentity()` and calls shared guards (`assertCanModifyTool`, `assertCanActOnLoan`, `assertIsAdmin`) so UI-bypassed requests fail with `Forbidden`.
3. **Bidirectional HMAC-SHA256 (`REQ-04`):** Both Convex → n8n webhooks and n8n → Convex HTTP actions sign `${timestampMs}.${rawBody}` using HMAC-SHA256 (`X-LendLoop-Timestamp`, `X-LendLoop-Signature`), verified with constant-time comparison and a 5-minute replay window.
4. **Minimal Webhook Payloads:** Outbound webhook payloads send only `{ event, loanId, toolName, status, startDate, endDate }`—no emails, addresses, or profile PII.
5. **Idempotent Write-Backs & Error Visibility:** `overdue-reminders.json` sends deterministic `idempotencyKey` (`overdue:<loanId>:<YYYY-MM-DD>`) to `/api/automation/reminder-ack`, deduplicated via `automationLogs.by_idempotency_key`. HTTP nodes use `retry` (3 attempts) and route failures to `error-handler.json`.

---

## What I Would Change for Production

- **Transactional Email / Push Provider:** Replace the mock `console.log` notification step in n8n with a dedicated provider (e.g., Resend or Postmark) using n8n encrypted Credentials, resolving recipient contact info just-in-time via an authenticated internal lookup.
- **Per-Tool Date Overlap Index:** Enforce date-range overlap checks across `approved` loans on the same tool inside a Convex transaction if future multi-booking is added.
- **Observability & Alerting:** Forward `error-handler.json` and Convex HTTP errors to Sentry/Datadog and PagerDuty/Slack alerts.
- **Managed Secret Rotation:** Rotate `LENDLOOP_HMAC_SECRET` periodically with dual-key verification windows.
