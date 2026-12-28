# LendLoop — Specification (`spec.md`)

**Project:** LendLoop (Fluence International Full-Stack Take-Home)  
**Stack:** Next.js (App Router), TypeScript, Clerk (Auth), Convex (DB + Server Functions + HTTP Actions), n8n (Docker)

---

## 1. Requirements & Acceptance Criteria

| ID | Requirement | Edge Cases / Security Traps | Verified By |
| :--- | :--- | :--- | :--- |
| `REQ-01` | Public page with LendLoop name, tagline, read-only list of available tools (**name & category only, zero owner PII**), and Clerk sign-in CTA. | Never leak `ownerId`, `ownerEmail`, `ownerName`, or borrower info on public query. | Unit test + Browser check |
| `REQ-02` | Authenticated CRUD: list tool (`name`, `category`, `condition`, `description`), request borrow (date range), approve/decline own tool requests, mark returned, filter by category, `My listings`, `My requests`, `Incoming requests`. | Invalid date range (`endDate < startDate`), borrowing own tool, double-approving overlapping dates. | Unit tests (`convex` logic) |
| `REQ-03` | Server-enforced RBAC in Convex functions (`admin` vs `user`). `admin`: remove any listing, view all loans, mark lender as `Trusted Lender`. `user`: edit/delete only own listings, act only on own tools/requests. | Direct mutation calls bypassing UI must throw `Unauthorized` / `Forbidden`. | RBAC unit tests |
| `REQ-04` | Two n8n workflows (`request-notification.json`, `overdue-reminders.json`) + `error-handler.json`. Bidirectional **HMAC-SHA256** signed payloads, data minimization, **idempotent** write-backs, retries + error workflow, plus recent automation activity on loans. | Tampered HMAC signature -> `401`; duplicate retry with same `idempotencyKey` -> no duplicate reminder/activity. | HMAC & idempotency unit tests |
| `REQ-05` | Deliverables: GitHub repo, exported n8n JSONs (zero secrets), `docker-compose.yml` for n8n, `README.md` (setup, env vars, architecture, security/data-minimization, prod changes). | Scan exported n8n JSONs & repo for accidental secrets. | Repo audit + `npm run build` + `npm test` |

---

## 2. Deliberate Non-Goals (Scope Guard)
- No real email/SMTP delivery required (n8n logs structured mock notifications + writes activity back to Convex; easy to swap in SMTP/Slack node).
- No payment/deposit processing.
