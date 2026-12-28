# LendLoop — Implementation Tasks (`tasks.md`)

## Phase 1: Project Scaffold & Foundation
- [ ] `T-01`: Scaffold Next.js App Router + TypeScript + Tailwind + Clerk + Convex + `docker-compose.yml` (n8n).
- [ ] `T-02`: Add `.env.example`, `AGENTS.md`, and `node:test` test runner (`npm test`).

## Phase 2: Security, RBAC & HMAC Helpers (TDD: Red → Green → Refactor)
- [ ] `T-03`: Write failing tests for pure RBAC authorization guards, date-range/borrow validation, HMAC-SHA256 sign/verify (constant-time), and idempotency key deduplication (`Red`).
- [ ] `T-04`: Implement `src/lib/security.ts` and `src/lib/domain.ts` shared by Convex & tests until all tests pass (`Green` → `Refactor`).

## Phase 3: Convex Schema, Functions & HTTP Actions
- [ ] `T-05`: Implement `convex/schema.ts` (`tools`, `loans`, `users`, `automationLogs`).
- [ ] `T-06`: Implement `convex/tools.ts`, `convex/loans.ts`, `convex/users.ts` with strict Clerk identity + Convex RBAC enforcement and minimal public projection.
- [ ] `T-07`: Implement `convex/http.ts` (`GET /api/overdue-loans`, `POST /api/automation/reminder-ack`) with HMAC verification and idempotent write-backs, plus outbound signed webhook trigger to n8n.

## Phase 4: Next.js UI & n8n Workflows
- [ ] `T-08`: Build public landing page (`/`), authenticated dashboard (`/dashboard`) with category filter, `My listings`, `My requests`, `Incoming requests`, `Admin` controls, and loan automation activity badges.
- [ ] `T-09`: Create & export `n8n/workflows/request-notification.json`, `n8n/workflows/overdue-reminders.json`, and `n8n/workflows/error-handler.json` (zero hardcoded secrets).

## Phase 5: Verification & Documentation
- [ ] `T-10`: Write `README.md` (setup, env vars, architecture, security & data-minimization decisions, production changes).
- [ ] `T-11`: Run `npm run build`, `npm test`, secret scan on n8n JSONs, and browser smoke check; run independent reviewer audit against `spec.md`.
