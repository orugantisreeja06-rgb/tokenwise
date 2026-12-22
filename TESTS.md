# TESTS.md

Run everything: `npm test` (Vitest). CI also runs lint, type-check and a production build.
All tests are deterministic and offline. **Where a test needs an LLM or `fetch`, it uses a clearly
labelled test double; no test calls a real model.**

| File | Tests | Covers |
|---|---|---|
| `tests/engine.test.ts` | 16 | Cost engine: base formula; zero volume; cache read/write math; batch share; missing batch price assumes no discount; scheduled price changes; **levers not double-counted** (savings sum exactly; caching credited on the recommended model, not the replaced one; no credit if already caching); quality requirement never violated; provider allow-list; unconfirmed-price models never recommended; honest low-savings band; high-savings band |
| `tests/validation.test.ts` | 4 | Workload schema: negative/fractional/non-numeric volumes, shares outside 0-1, unknown model/task, line-count limits |
| `tests/catalog.test.ts` | 3 | Catalog integrity: 6+ providers each with flagship and small model, every price has URL/date/tier placement, sorted schedules |
| `tests/intake-output.test.ts` | 11 | **LLM output validation**: JSON in fences/prose; non-JSON rejected; hallucinated model id nulled; out-of-range lines dropped not repaired; all-invalid -> error; empty -> "no workload"; rounding + unknown keys/inferred names ignored; >12 lines rejected; upstream failure -> fallback message; timeout aborts the call; user text never enters the system prompt and every catalog id is in the prompt |
| `tests/intake-handler.test.ts` | 12 | `/api/intake` logic: honest "AI not configured" (no fake answer); over-long/short input rejected before the model is called; per-IP rate limit + Retry-After; daily spend cap; cap resets on a new UTC day; invalid model reply -> manual-form message; worst-case call cost derived from catalog price; budget can never exceed $5/day; real Anthropic client (stubbed fetch) sends the key in a header only and errors on non-OK |
| `tests/form-validation.test.ts` | 7 | Number parsing (`40k`, `1.5m`, commas); per-field error messages; percent -> fraction; per-line error ids; pristine-form detection; AI line -> draft keeps stated values, leaves unknown numbers blank, flags assumed defaults |
| `tests/persistence.test.ts` | 5 | Save/restore round trip incl. inferred flags; clean start with no/blocked storage; corrupt JSON, wrong version and tampered values ignored; never throws when storage is full; clear |
| `tests/flow.test.ts` | 3 | Form values reach the engine unchanged (hand-computed $400); percentages, caching flag and provider preference carry through; AI line -> user completes -> calculation |

**Total: 61, all passing** (`npm test`).

## Verified manually (not automated)

A real-browser run (headless Chromium against `next start`) checked: validation messages and focus
on first invalid field; persistence across a real reload; report appears and is removed when an input
changes; the AI-unavailable fallback with no API key; Clear form + reload. This script is **not**
committed as an automated test yet; adding Playwright to CI is a remaining task.

## Not covered

- Live LLM behaviour (no API key in the build environment).
- React components in isolation (logic was kept in pure modules and tested there).
