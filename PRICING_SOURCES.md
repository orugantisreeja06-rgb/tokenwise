# PRICING_SOURCES.md

Generated from `src/lib/pricing/catalog.ts` by `scripts/gen-pricing-sources.mjs`. Do not edit by hand.

All prices are USD per 1M tokens, Standard tier, short-context rates. Where a model has a
scheduled price change, every price point is listed with its effective date; the engine
resolves the price for the report date.

**Verification levels** (also shown next to prices in the app):
- verified on the official page
- official domain, read from a search excerpt (page not opened in full)
- official page, but the retrieved copy is OLDER than the check date — re-verify
- NOT confirmed at the source — price comes from third-party trackers; excluded from recommendations

## OpenAI

- GPT-6.3 Astra: input $8 / output $40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.4 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $4 / output $20; cached read in batch $0.2
  - Status: verified on the official page
  - Note: Short-context rate (up to 272k input tokens). Long-context requests are 2x input / 1.5x output.
  - Note: Batch API only; no Flex processing for this model.
- GPT-6.2 Sol: input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.1 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $1 / output $5; cached read in batch $0.05
  - Status: verified on the official page
  - Note: Short-context rate (up to 272k input tokens).
- GPT-6.1 Terra: input $1 / output $5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.05 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.5 / output $2.5; cached read in batch $0.025
  - Status: verified on the official page
  - Note: Short-context rate (up to 272k input tokens).
- GPT-6 Luna: input $0.1 / output $0.5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.01 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.05 / output $0.25; cached read in batch $0.005
  - Status: verified on the official page
  - Note: Short-context rate (up to 272k input tokens).

## Anthropic

- Claude Fable 5.2: input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $10 / read $0.2 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $4 / output $20; cached read in batch $0.1
  - Status: verified on the official page
  - Note: Cache write shown is the 5-minute write (1.25x input). Batch and cache multipliers stack per Anthropic's docs.
  - Note: Claude 4.7+ models use a tokenizer that yields ~30% more tokens for the same text than earlier models; token counts are not directly comparable across tokenizers.
- Claude Opus 5.5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $5 / read $0.2 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $2 / output $10; cached read in batch $0.1
  - Status: verified on the official page
  - Note: Cache write shown is the 5-minute write (1.25x input).
- Claude Sonnet 5.5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $2.5 / read $0.1 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $1 / output $5; cached read in batch $0.05
  - Status: verified on the official page
  - Note: Cache write shown is the 5-minute write (1.25x input).
- Claude Haiku 5.5: input $0.1 / output $0.5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $0.125 / read $0.01 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.05 / output $0.25; cached read in batch $0.005
  - Status: verified on the official page
  - Note: Rates apply to prompts up to 100,000 tokens. Longer prompts are billed at 5x input / 5x output (see source).

## Google (Gemini)

- Gemini 4 Argon: input $2 / output $10 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-10-19
  - Prompt caching: write n/a / read $0.1 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $1 / output $5; cached read in batch $0.05
- Gemini 4 Argon (from 2026-12-01): input $4 / output $20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-10-19
  - Prompt caching: write n/a / read $0.2 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $2 / output $10; cached read in batch $0.1
  - Status: official page, but the retrieved copy is OLDER than the check date — re-verify
  - Note: The retrieved copy of the official page is dated 2026-10-19. It lists the Dec 1 2026 price change in advance. Re-check before relying on it.
  - Note: Implicit caching only (explicit caching not supported on this model).
- Gemini 3.8 Flash: input $0.75 / output $3.75 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-10-19
  - Prompt caching: write n/a / read $0.075 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.375 / output $1.875; cached read in batch $0.0375
- Gemini 3.8 Flash (from 2027-01-01): input $1.5 / output $7.5 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-10-19
  - Prompt caching: write n/a / read $0.15 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.75 / output $3.75; cached read in batch $0.075
  - Status: official page, but the retrieved copy is OLDER than the check date — re-verify
  - Note: Price doubles on 2027-01-01 per the official page. The engine resolves the price for the report date.
  - Note: Explicit caching also has an hourly storage fee ($0.50 -> $1.00 per 1M tokens per hour). It is negligible for one shared prefix and is not modelled.
- Gemini 3.5 Flash-Lite: input $0.3 / output $2.5 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-10-19
  - Prompt caching: write n/a / read $0.03 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.15 / output $1.25; cached read in batch $0.02
  - Status: official page, but the retrieved copy is OLDER than the check date — re-verify
  - Note: Retrieved page copy is dated 2026-10-19. Re-check before relying on it.

## Mistral

- Mistral Large 4: input $0.7 / output $2.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.07 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: no verified batch price — none assumed
  - Status: verified on the official page
  - Note: The official page has Standard / Batch / Priority tabs. Only the Standard tab was read, so batch pricing is null (no batch discount is assumed).
  - Note: Regional (EU) inference adds 10%. Some third-party sites quote different Large 4 prices (launch promotions or other tiers); the official page was used.
- Mistral Small 4: input $0.15 / output $0.6 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read n/a per 1M tokens (write n/a = misses billed at normal input)
  - Batch: no verified batch price — none assumed
  - Status: verified on the official page
  - Note: No cached-input rate listed on the Standard tab. Batch tab not read.
  - Note: Mistral's marketing pricing page showed a different Small 4 price at one point; the documentation pricing page was used.
- Ministral 3 (3B): input $0.1 / output $0.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read n/a per 1M tokens (write n/a = misses billed at normal input)
  - Batch: no verified batch price — none assumed
  - Status: verified on the official page
  - Note: No cached-input rate listed on the Standard tab. Batch tab not read.

## DeepSeek

- DeepSeek V4 Pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.044 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: no verified batch price — none assumed
  - Status: official domain, read from a search excerpt (page not opened in full)
  - Note: PEAK rates (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri). Off-peak is half price; the engine uses peak as the conservative list price.
  - Note: DeepSeek's page lists no batch API discount, so none is assumed.
  - Note: DeepSeek currently lists only two models, so there is no mid-tier entry.
- DeepSeek Flash (V4.1): input $0.3 / output $1.2 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Prompt caching: write n/a / read $0.006 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: no verified batch price — none assumed
  - Status: official domain, read from a search excerpt (page not opened in full)
  - Note: PEAK rates; off-peak is half price. No batch discount listed.

## Groq (open-weight hosting)

- gpt-oss-120b (on Groq): input $0.15 / output $0.6 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: write n/a / read $0.075 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.075 / output $0.3; cached read in batch n/a
- gpt-oss-120b (on Groq) (from 2026-12-01): input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: write n/a / read $0.17 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.165 / output $0.355; cached read in batch n/a
  - Status: NOT confirmed at the source — price comes from third-party trackers; excluded from recommendations
  - Note: Groq's own models page could not be opened in this session. The Dec 2026 price (more than double the Oct/Nov $0.15/$0.60) is reported consistently by several trackers that read the page on Dec 4, 7 and 16. Verify at the source URL.
  - Note: Batch 50% discount and batch/cache non-stacking come from secondary sources only.
  - Note: Open-weight model hosted by Groq. Llama models on Groq are now Enterprise/contact-sales only.
- gpt-oss-20b (on Groq): input $0.075 / output $0.3 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: write n/a / read $0.037 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.0375 / output $0.15; cached read in batch n/a
- gpt-oss-20b (on Groq) (from 2026-12-01): input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: write n/a / read $0.09 per 1M tokens (write n/a = misses billed at normal input)
  - Batch: input $0.085 / output $0.18; cached read in batch n/a
  - Status: NOT confirmed at the source — price comes from third-party trackers; excluded from recommendations
  - Note: See gpt-oss-120b note: current price confirmed by trackers, not by Groq's page directly.

## Known gaps (read before trusting a number)

- **Groq**: groq.com/pricing now redirects to the homepage and console.groq.com/docs/models could not be opened in the session that built this catalog. The Dec 2026 gpt-oss prices come from several trackers that report reading Groq's page on Dec 4, 7 and 16. Until someone confirms them at the source, Groq models are selectable as a *current* model but are never recommended.
- **Gemini**: the retrieved copy of the official page is dated 2026-10-19. It announces the Dec 1 2026 (Argon) and Jan 1 2027 (3.8 Flash) increases in advance, but anything published after Oct 19 is not reflected.
- **Mistral**: only the Standard tab was read. Batch rates exist on the page but were not captured, so no Mistral batch discount is assumed. A few Mistral models (Mistral 5 Nano/Flash) appear on the page with non-round prices that may include a modifier, so they were left out.
- **DeepSeek**: peak-hour prices are used as list price; off-peak is half.
- **Tokenizers**: Claude 4.7+ models produce ~30% more tokens for the same text than older tokenizers (per Anthropic). Token counts the user enters for one provider are not exactly transferable to another; the engine does not adjust for this.
- **Legacy models** (e.g. GPT-4-class) are not in the catalog because no current official price was verified for them.
