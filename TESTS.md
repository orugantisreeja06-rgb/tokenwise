# TESTS.md

Run everything: `npm test` (Vitest). CI runs lint, type-check, tests and a production build.
All automated tests are deterministic and offline. **Where a test needs an LLM, `fetch` or a database it
uses a clearly labelled test double or an in-process database; no test calls a real model or email provider.**
Database tests run the production SQL on PGlite (Postgres compiled to WASM), so they exercise real Postgres semantics.

| File | Tests | Covers |
|---|---|---|
| `tests/engine.test.ts` | 16 | Cost engine: base formula; zero volume; cache read/write math; batch share; no batch price -> no discount; scheduled price changes; **levers not double-counted** (savings sum exactly; caching credited on the recommended model, not the replaced one; no credit if already caching); quality requirement never violated; provider allow-list; unconfirmed-price models never recommended; honest low-savings band; high-savings band |
| `tests/validation.test.ts` | 4 | Workload schema validation |
| `tests/catalog.test.ts` | 3 | Catalog integrity: providers, sources, dates, tier placements |
| `tests/intake-output.test.ts` | 11 | **LLM output validation** (fences/prose, bad JSON, hallucinated model id, out-of-range lines dropped, empty, rounding, >12 lines, upstream failure, timeout, prompt-injection separation) |
| `tests/intake-handler.test.ts` | 12 | `/api/intake`: honest "AI not configured"; input caps; per-IP limit; daily spend cap; $5/day ceiling; Anthropic client (stubbed fetch) |
| `tests/form-validation.test.ts` | 7 | Form parsing/validation messages; AI line -> draft with inferred flags |
| `tests/persistence.test.ts` | 5 | localStorage save/restore, corrupt/tampered data, blocked storage |
| `tests/flow.test.ts` | 3 | Form values flow unchanged into the engine; AI line -> user completes -> calculation |
| `tests/report-summary.test.ts` | 11 | **Phase 5**: "keep your models" engine option; upper-bound labelling (which levers need a quality check, when the headline is an upper bound); Meterline 20% is exactly 20% of what remains and levers sum; chart data and shared labels; pricing disclosures flag unverified/older prices; Open Graph copy ("Up to", already-efficient, cents for small amounts) |
| `tests/stores.test.ts` | 11 | **Phase 5**: one contract run against the memory AND Postgres stores (report round trip, lead idempotency, rate-limit windows, concurrent spend reservations never exceed the cap); foreign key; corrupt stored report -> null; report id format/uniqueness/validation |
| `tests/reports-handler.test.ts` | 7 | **Phase 5**: report creation (server re-validation, free-text names dropped, size/type limits, per-IP limit with Retry-After, honest 503 without storage); **privacy: a public report never contains the email/company/role of anyone who saved it**; malformed ids never reach the DB; frozen price date gives identical numbers on every view |
| `tests/leads-handler.test.ts` | 14 | **Phase 5**: lead validation (normalisation, header-injection, length, enums); stored then emailed; email never echoed; idempotent; honest `emailed:false` with no provider or on provider failure; honeypot; unknown report; content-type and size; per-IP limit; storage missing; email template escaping; Resend client (stubbed fetch) |
| `tests/limiter.test.ts` | 5 | **Phase 5 durable rate limiting** on real Postgres semantics: shared across separate server instances; survives a restart; window reset and independence; daily spend cap shared across instances; raw IPs never written to the DB |

**Total: 109, all passing** (`npm test`). Mutation checks done by hand this phase: removing name stripping, the honeypot, or the rate-limit comparison each makes tests fail.

## Browser end-to-end (manual, script committed, not in CI)

`e2e/browser.e2e.mjs` drives headless Chromium against `next start` with a real Postgres wire-protocol server
(PGlite socket server + the production `pg` driver). Last run, all passing: Phase 4 behaviours still work
(validation, persistence, AI-unavailable fallback); form -> shareable `/r/<id>`; headline numbers, upper-bound
badge and warning, both charts, top-three table, lever steps, pricing disclosures; copy-link puts the page URL on
the clipboard; lead form (server-side validation, honest "no email sent" message, duplicate detection); no
private name/email/company in the rendered page; **report and lead survive an app-server restart**; unknown id -> 404;
low-savings report shows the honest message and price-alert form; high-savings report shows the Meterline panel;
no-database deployment still shows results locally; axe-core (WCAG 2 A/AA) reports no violations on the results
page; no horizontal overflow at 390px; no console errors.

## Not covered

- Live LLM behaviour and live Resend delivery (no API keys in the build environment).
- True multi-connection Postgres concurrency (PGlite serialises queries). Cap and counter updates are single atomic
  `INSERT ... ON CONFLICT` statements, which Postgres executes atomically, but that guarantee is Postgres's, not proven by these tests.
- Lighthouse scores (needs a deployed URL).
- React components in isolation (logic is in pure modules; behaviour covered by the browser run).
