# AGENTS.md — LendLoop

## Core Rules
- Follow `specs/001-lendloop/spec.md` and `specs/001-lendloop/tasks.md`.
- **RBAC at the server boundary:** Enforce `admin` vs `user` ownership inside Convex queries, mutations, and HTTP actions—never rely on UI-only hiding.
- **Data minimization:** Public tool queries must return only `name` and `category` (plus `_id`). Webhook payloads to n8n must include only opaque IDs and minimum required fields—no unnecessary PII.
- **Bidirectional HMAC & Idempotency:** Sign all Convex ↔ n8n HTTP calls with HMAC-SHA256 (`crypto.timingSafeEqual` / Web Crypto) and deduplicate write-backs with idempotency keys.
- **No secrets in repo or n8n JSON:** Use environment variables and n8n credential references only.
- **Verification before completion:** Run `npm run build` and `npm test` after every final edit.
