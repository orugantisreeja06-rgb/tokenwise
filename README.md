# TokenWise — LLM Cost Optimizer

**Status: work in progress. Done: pricing data, cost engine, workload form, AI intake, results page with charts, lead capture, shareable URLs with Open Graph images, durable rate limiting. Not yet built: deployment, launch/entrepreneurial documents, bonus features.**

A free tool for engineers and founders: describe an LLM workload, see what it costs today and
which cheaper models and pricing levers (caching, batch, routing) would cut the bill — with
every price traced to an official source and every assumption stated.

## What exists

- `src/lib/pricing` — price catalog (6 providers), per-price source URL, check date and verification status
- `src/lib/tiers` — quality tiers per task type (judgment; see MODEL_TIERS.md)
- `src/lib/engine` — deterministic cost engine; levers applied in a fixed order so nothing is double-counted
- `src/lib/schemas` — Zod validation of workload input
- `src/lib/intake` — AI intake: prompt, output schema, extraction, rate/spend guards, `/api/intake` handler
- `src/lib/form` — form drafts, validation, localStorage persistence
- `src/lib/report`, `src/lib/server`, `src/lib/store`, `src/lib/limits`, `src/lib/leads`, `src/lib/email`, `src/lib/db` — report creation/loading, lead capture, Postgres + dev memory stores, durable limiter, Resend email
- `src/components`, `src/app` — UI (Next.js App Router): form, results dashboard + charts, `/r/[id]` shared page + Open Graph image
- `tests/` — 109 tests; `e2e/` — browser script (manual)

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY to enable AI intake
npm run dev                  # http://localhost:3000
npm test            # run the tests
npm run lint
npm run typecheck
node --experimental-strip-types scripts/gen-pricing-sources.mjs   # regenerate PRICING_SOURCES.md
```

## Decisions so far

1. **Levers apply in a fixed order** (downgrade -> routing -> caching -> batch -> committed), each on the previous result, and each lever's saving is its marginal drop. Savings therefore always sum to the total.
2. **Unconfirmed prices never drive a recommendation.** Models whose price could only be confirmed by third parties can be a user's *current* model but are never recommended.
3. **Missing price = no discount assumed.** No verified batch price means batch is treated as unavailable.
4. **Scheduled price changes are modelled** (Gemini Dec 1 / Jan 1), and a report records the date its prices are for.
5. **Reports store inputs, not results.** A shared report holds only inputs and the price date; the engine recomputes on view. Numbers are reproducible, can never disagree with the engine, and no private text is stored in a public record.
6. **Savings are labelled an upper bound whenever they depend on switching models**, and a "keep your models" scenario is always shown beside the headline.
7. **Plain-number money with micro-dollar cleaning** rather than a decimal library; display rounds to cents.

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Enables plain-English intake. Server-only. Without it the form works and the intake box says AI is unavailable. |
| `INTAKE_DAILY_BUDGET_USD` | No | Estimated daily spend cap for intake (default 2, hard max 5). |
| `DATABASE_URL` | **Yes in production** | Any Postgres (Neon, Supabase, ...). Stores reports, leads and durable rate-limit counters. Schema is created automatically (`db/schema.sql`). Without it production refuses to save/share (results still show locally). |
| `DATABASE_POOL_MAX` | No | Connections per instance (default 3). |
| `ALLOW_MEMORY_STORE` | No | Set `1` to allow non-durable in-memory storage in production (demo only). Automatic in development. |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Transactional email. Without them leads are stored and the UI says no email was sent. |
| `APP_URL` | Recommended | Public base URL for emails and Open Graph tags. |
| `RATE_LIMIT_SALT` | No | Salt for hashing IPs in rate-limit keys. |

## Local database without installing Postgres

```bash
node scripts/dev-pg.mjs   # in-memory Postgres on 127.0.0.1:5433 (one connection at a time)
DATABASE_URL='postgres://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable' DATABASE_POOL_MAX=1 npm run dev
```

## Browser e2e (manual)

See the header of `e2e/browser.e2e.mjs` (needs `playwright-core`, `axe-core`, a Chromium binary).

## Still to build

Deployment, the entrepreneurial documents (GTM, UNIT_ECONOMICS, LANDING_COPY, METRICS), real customer conversations, and the bonus features.
