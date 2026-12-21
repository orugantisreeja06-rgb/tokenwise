# TESTS.md

Run everything: `npm test` (Vitest). Also run in CI with lint and type-check.

| File | Tests | Covers |
|---|---|---|
| `tests/engine.test.ts` | 16 | Base cost formula; zero volume; cache read/write math; batch share; missing batch price assumes no discount; scheduled price changes; **levers not double-counted** (savings sum exactly, caching credited on the recommended model not the replaced one, no caching credit if already caching); quality requirement never violated; provider allow-list; unconfirmed-price models never recommended; honest "low savings" band; high-savings band |
| `tests/validation.test.ts` | 4 | Workload input validation: negative/fractional/non-numeric volumes, shares outside 0-1, unknown model/task, line count limits |
| `tests/catalog.test.ts` | 3 | Catalog integrity: 6+ providers each with flagship and small model, every price has a URL, date and tier placement, schedules sorted, cache price never above input |

Total: 23 passing (verified by running `npm test`).

## Not yet written (required by the brief)

- **At least 2 tests on validating LLM output** — the plain-English intake feature does not exist yet; these are written with it.
