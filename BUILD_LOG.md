# BUILD_LOG.md

> The brief requires one honest entry per day, compared against git history. Entries below
> contain only what was actually done. Fill in the hours and the rest yourself.

## Day 1 — 2026-12-21
**Hours worked:** TODO (fill in honestly)
**Shipped today:** Project scaffold (Next.js 16 / TypeScript / Tailwind / Zod / Vitest); verified price catalog for 6 providers with scheduled price changes and per-price verification status; quality-tier placements (marked as judgment); deterministic cost engine with ordered, non-double-counting levers; 23 passing tests; lint, type-check and CI workflow; PRICING_SOURCES.md generated from code.
**Learned:** Provider pages disagree with third-party trackers and sometimes with each other (Mistral's two pricing pages; Groq's page unreachable; Gemini prices change on scheduled dates). Probing the engine with the brief's example scenario exposed a recommendation resting on an unconfirmed price, so unconfirmed prices can no longer drive a recommendation.
**Stuck on:** Groq's official price page could not be opened; Gemini page copy is from Oct 19; no independent benchmark links yet for MODEL_TIERS.md.
**Tomorrow:** TODO

## Day 1 (continued) — 2026-12-21 — Phase 4
**Shipped (addendum):** Workload form (all brief fields, multi-line, preferred providers) with validation to the engine's own schema and state persisted in localStorage; plain-English intake via a server-side Anthropic call with Zod-validated output, inferred-value badges, review-before-calculate, and fallback to the manual form; per-IP rate limit, input cap and a daily spend cap derived from catalog price; report preview wired to the engine. 61 tests.
**Learned:** My own cap test looped 1e6 times, so a broken cap would have hung CI rather than failed; found only because a mutation run timed out. Fixed and re-mutated.
**Stuck on:** No API key in the build environment, so the live LLM path is untested against the real model.
**Assumption (per brief's "write it in BUILD_LOG"):** intake model is Claude Haiku 5.5; in-memory rate limiting is acceptable until Phase 5 hardening.

## Day 1 (continued) — 2026-12-23 — Phase 5
**Shipped (addendum):** Results dashboard (headline numbers, upper-bound labelling, keep-your-models scenario, Meterline 20% shown separately, charts with table fallbacks, top-three options, lever order, assumptions, pricing-source disclosures); shareable `/r/<id>` pages with Open Graph/Twitter tags and generated share images; email lead capture with server-side validation, honeypot, idempotency and Resend support; Postgres storage with durable per-IP rate limits and a shared daily spend cap. 109 tests; real-browser run against a Postgres-protocol server.
**Learned:** Next renders `generateMetadata` and the page in parallel, so the same report was read twice per view (fixed with React `cache`). An unhandled `pg` pool `error` event can crash a serverless process (handler added). My PGlite test server allows one connection, which surfaced both. axe-core caught a stray element inside a `<dl>`.
**Stuck on:** No Resend or Anthropic key here, so live email and live LLM paths are untested. Not deployed yet.
**Assumptions (per the brief):** public reports omit free-text line names (stricter than the brief requires); `book_call` and `price_alerts` only record interest, there is no scheduling or alert sending yet.
