# ARCHITECTURE.md

**Status: draft written during Phase 5. Deployment, latency numbers and the 10k/day section need real data before submission.**

## System diagram

```mermaid
flowchart LR
  V[Visitor browser] -->|1. optional text| I[/api/intake/]
  I --> G{Guard: input cap, per-IP limit, daily spend cap}
  G -->|passes| L[Claude Haiku 5.5]
  L --> S[Zod schema validation]
  S -->|validated lines or fallback message| V
  V -->|2. reviewed form| R[/api/reports/]
  R --> D[(Postgres: reports, leads, rate_limits, daily_spend)]
  V -->|3. open /r/id| P[Report page]
  P --> D
  P --> E[Deterministic cost engine + price catalog]
  P -->|metadata| O[/r/id/opengraph-image/]
  V -->|4. optional email| LD[/api/leads/]
  LD --> D
  LD --> M[Resend email]
```

## Data flow: plain English to final report

1. Visitor types a description. `/api/intake` rejects bad/oversized input, then rate-limits per IP and reserves
   estimated spend in the database (atomic), and only then calls the model.
2. The model's JSON is validated line by line. Invalid lines are dropped, unknown model ids become null, nothing is repaired or invented.
3. Lines land in the form marked **inferred**. The user reviews/edits; nothing is calculated before that.
4. On Calculate, the browser validates, then `POST /api/reports`. The server re-validates, drops free-text names, and stores
   **only the inputs and the price date** under a random 64-bit id.
5. `/r/<id>` reads the inputs and runs the deterministic engine on every view with the stored price date, so the numbers
   are reproducible and nothing computed is ever stored. AI never touches the numbers.
6. Optionally the visitor leaves an email (`/api/leads`): stored first, emailed second, response says honestly whether it was emailed.

## Why this stack

- **Next.js (App Router) + TypeScript:** the report must be server-rendered with per-report metadata and a dynamically generated
  image for link previews, and the LLM key must stay on a server. One framework does pages, API routes and `next/og`.
  Alternatives (a Vite SPA + separate API) would need a second deployment and a separate OG renderer.
- **Zod everywhere data crosses a boundary** (form, API, LLM output, stored JSON read back from the DB).
- **Postgres via `pg` (any provider) behind small interfaces.** Reports, leads, rate-limit counters and spend all live in one
  database the app already needs. Tests run the same SQL on PGlite; a dev-only in-memory store exists and is refused in production
  unless `ALLOW_MEMORY_STORE=1`.
- **Recharts** for charts, each with a "view as a table" fallback for screen readers.

## Keeping LLM cost and latency bounded

- One model call per intake, max 1,500 input characters, `max_tokens` 1,000, 15s timeout, no retries, no streaming, no tools.
- Worst-case cost per call is computed from the catalog price of the model used (< $0.001). A daily budget (default $2, **hard ceiling $5**,
  enforced in code) is reserved atomically in Postgres *before* each call, so concurrent instances cannot overshoot it.
- Per-IP limit: 6 intake calls / 10 min. When any limit or the cap is hit the endpoint returns a clear message and the manual form still works.
- Everything else (engine, charts, reports) is deterministic and free to run.

## Abuse protection and what happens at the limits

| Endpoint | Protections | When exceeded |
|---|---|---|
| `/api/intake` | 15-1500 chars; 6 calls / 10 min / IP; daily spend cap (max $5) | 400 / 429 + `Retry-After` / 503 "daily limit", UI falls back to the form |
| `/api/reports` | JSON only, 40 KB, server-side re-validation; 20 / hour / IP | 413 / 429; UI still shows results locally |
| `/api/leads` | JSON only, 5 KB; strict email + length validation, control characters stripped; 5 / hour / IP; honeypot field; idempotent per (report, email, intent) | 429; honeypot bots get a normal-looking success and nothing is stored |

Limits are **fixed windows** stored in Postgres (`rate_limits`), keyed by a salted hash of the IP, so raw addresses are never stored and
all server instances share one count. A fixed window can allow a 2x burst at a window boundary; accepted for simplicity.
`DATABASE_URL` unset in production means no storage: the API says so (503) instead of silently losing data.

## Privacy

Stored: report inputs (no names), leads (email, optional company/role/spend band, intent), hashed-IP counters.
Public report pages and OG images are built only from report inputs, so they cannot contain email or company. Reports are `noindex`.
Anyone with a report link can see it (no login); ids are random and unguessable but not secret-grade.

## What I would change for 10,000 reports a day (~7/min average, bursts maybe 10x)

- The engine is pure CPU and cheap; render cost is dominated by the DB read and the OG image. Cache report pages and OG images at the CDN
  (reports are immutable once created: `Cache-Control: public, s-maxage=...`), which removes most reads.
- Move rate limiting to Redis/Upstash (lower latency than a Postgres write per request) or the edge/WAF for the coarse layer.
- Use a connection pooler (Neon/Supabase pooled URL) and keep the pool tiny per serverless instance.
- Send email through a queue with retry instead of inline; add bounce/complaint handling and double opt-in before any marketing use.
- Add a retention policy and an unsubscribe/delete flow for leads; add `price_alerts` recomputation as a scheduled job.
- Replace the hand-maintained catalog with a reviewed, versioned data file and a CI check that flags stale `checkedOn` dates.
