# TokenWise — LLM Cost Optimizer

**Status: work in progress (engine + data layer done; UI, intake, lead capture, sharing not yet built).**

A free tool for engineers and founders: describe an LLM workload, see what it costs today and
which cheaper models and pricing levers (caching, batch, routing) would cut the bill — with
every price traced to an official source and every assumption stated.

## What exists

- `src/lib/pricing` — price catalog (6 providers), per-price source URL, check date and verification status
- `src/lib/tiers` — quality tiers per task type (judgment; see MODEL_TIERS.md)
- `src/lib/engine` — deterministic cost engine; levers applied in a fixed order so nothing is double-counted
- `src/lib/schemas` — Zod validation of workload input
- `tests/` — 23 tests

## Quick start

```bash
npm install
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
5. **Plain-number money with micro-dollar cleaning** rather than a decimal library; display rounds to cents.

## Still to build

Workload form with persisted state, plain-English intake (LLM + schema validation + fallback), results page and charts, lead capture + email, shareable URL + OG image, abuse protection, deployment, and the entrepreneurial documents (GTM, UNIT_ECONOMICS, LANDING_COPY, METRICS).
