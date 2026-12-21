# MODEL_TIERS.md

**Status: DRAFT. Every placement below is judgment, not measurement.**
No independent benchmark was read while building this, so none is cited or implied. Each
placement rests on the provider's own documented positioning (linked). Before launch, replace
the "judgment" notes with a public leaderboard/benchmark link per task type (for example an
Artificial Analysis or LMArena page) — the brief requires one for every placement.

## Tiers

| Tier | Label | Meaning |
|---|---|---|
| 1 | Frontier | Provider's top model class; acceptable when the user says "must stay frontier" |
| 2 | Strong | Acceptable for "good enough is fine" |
| 3 | Efficient | Acceptable only for "cheapest that works" |

A requirement allows models at its tier or better: frontier -> tier 1, good-enough -> tiers 1-2, cheapest -> tiers 1-3.

## Capability profiles (task -> tier)

| Profile | chat | classification | summarisation | code | RAG | agentic |
|---|---|---|---|---|---|---|
| frontier | 1 | 1 | 1 | 1 | 1 | 1 |
| strong | 1 | 1 | 1 | 2 | 1 | 2 |
| solid | 2 | 1 | 2 | 2 | 2 | 3 |
| efficient | 3 | 2 | 2 | 3 | 3 | 3 |

Where judgment was used: classification/extraction is tier 1 for "solid" models and tier 2 for
"efficient" ones because bounded-output tasks are the easiest to downgrade; agentic is the
hardest task, so errors compounding across steps keep even strong mid-tier models at tier 2-3.

## Placements

| Model | Profile | Basis | Source |
|---|---|---|---|
| GPT-6.3 Astra | frontier | Listed first under OpenAI's "Flagship models", highest price. Ordering inferred (judgment). | https://developers.openai.com/api/docs/pricing |
| GPT-6.2 Sol | strong | Second in OpenAI's flagship list (judgment). | same |
| GPT-6.1 Terra | solid | Third in the list (judgment). | same |
| GPT-6 Luna | efficient | Smallest/cheapest in the list (judgment). | same |
| Claude Fable 5.2 | frontier | Anthropic: "for demanding reasoning and long-horizon agentic work". | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Opus 5.5 | frontier | Anthropic: "for long-running agentic coding and knowledge work". | same |
| Claude Sonnet 5.5 | strong | Anthropic: "the best combination of speed and intelligence". Code/agentic held at tier 2 (judgment). | same |
| Claude Haiku 5.5 | efficient | Anthropic: "for high-volume, latency-sensitive tasks such as classification, extraction, and routing". | same |
| Gemini 4 Argon | frontier | Google: "our flagship reasoning model". | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 3.8 Flash | strong | Google: "our most intelligent Flash model". Below flagship (judgment). | same |
| Gemini 3.5 Flash-Lite | efficient | Google: "cost-efficient, optimized for high-volume agentic tasks, translation, and simple data processing". | same |
| Mistral Large 4 | solid | Largest listed Mistral model, priced far below other flagships (judgment). | https://docs.mistral.ai/inference/pricing |
| Mistral Small 4 | efficient | Small general-purpose model (judgment). | same |
| Ministral 3 (3B) | efficient | Smallest Ministral (judgment). | same |
| DeepSeek V4 Pro | solid | Larger of two listed models (judgment; no benchmark linked). | https://api-docs.deepseek.com/quick_start/pricing |
| DeepSeek Flash | efficient | Smaller of two listed models (judgment; no benchmark linked). | same |
| gpt-oss-120b (Groq) | solid | Larger of Groq's two production models (judgment). | https://console.groq.com/docs/models |
| gpt-oss-20b (Groq) | efficient | Smaller of Groq's two (judgment). | same |

## Why this matters for the numbers

The engine can report very large savings (e.g. moving a frontier chat workload to a Tier-2
model can cut list cost by ~90%+). That arithmetic is correct at list prices, but it is only as
trustworthy as these placements. The results page must present such figures as an upper bound
that holds *if the cheaper model passes the user's own evaluation*, and must never claim
equivalent quality.
