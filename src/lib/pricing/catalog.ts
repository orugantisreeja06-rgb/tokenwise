import type { ModelPricing, ProviderId } from "./types";

/**
 * Centralised price catalog. EVERY number here was read from the source URL on
 * `checkedOn`. See PRICING_SOURCES.md for the full audit trail and the places
 * where a price could only be confirmed indirectly (`verification`).
 *
 * Units: USD per 1,000,000 tokens. Standard tier, short-context rates.
 * Nothing in this file is sample data. If a price could not be verified it is
 * `null` and the engine will not assume a discount.
 */

const OPENAI_URL = "https://developers.openai.com/api/docs/pricing";
const ANTHROPIC_URL = "https://platform.claude.com/docs/en/about-claude/pricing";
const GEMINI_URL = "https://ai.google.dev/gemini-api/docs/pricing";
const MISTRAL_URL = "https://docs.mistral.ai/inference/pricing";
const DEEPSEEK_URL = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_URL = "https://console.groq.com/docs/models";

const EPOCH = "2000-01-01";

export const MODEL_CATALOG: readonly ModelPricing[] = [
  // ---------------------------------------------------------------- OpenAI
  {
    id: "openai/gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 8,
        outputPerM: 40,
        cacheReadPerM: 0.4,
        cacheWritePerM: null,
        batch: { inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2 },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: [
      "Short-context rate (up to 272k input tokens). Long-context requests are 2x input / 1.5x output.",
      "Batch API only; no Flex processing for this model.",
    ],
  },
  {
    id: "openai/gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    size: "mid",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 2,
        outputPerM: 10,
        cacheReadPerM: 0.1,
        cacheWritePerM: null,
        batch: { inputPerM: 1, outputPerM: 5, cacheReadPerM: 0.05 },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["Short-context rate (up to 272k input tokens)."],
  },
  {
    id: "openai/gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    size: "mid",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 1,
        outputPerM: 5,
        cacheReadPerM: 0.05,
        cacheWritePerM: null,
        batch: { inputPerM: 0.5, outputPerM: 2.5, cacheReadPerM: 0.025 },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["Short-context rate (up to 272k input tokens)."],
  },
  {
    id: "openai/gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.1,
        outputPerM: 0.5,
        cacheReadPerM: 0.01,
        cacheWritePerM: null,
        batch: { inputPerM: 0.05, outputPerM: 0.25, cacheReadPerM: 0.005 },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["Short-context rate (up to 272k input tokens)."],
  },

  // ------------------------------------------------------------- Anthropic
  {
    id: "anthropic/claude-fable-5.2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 8,
        outputPerM: 40,
        cacheReadPerM: 0.2,
        cacheWritePerM: 10,
        batch: { inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.1 },
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: [
      "Cache write shown is the 5-minute write (1.25x input). Batch and cache multipliers stack per Anthropic's docs.",
      "Claude 4.7+ models use a tokenizer that yields ~30% more tokens for the same text than earlier models; token counts are not directly comparable across tokenizers.",
    ],
  },
  {
    id: "anthropic/claude-opus-5.5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 4,
        outputPerM: 20,
        cacheReadPerM: 0.2,
        cacheWritePerM: 5,
        batch: { inputPerM: 2, outputPerM: 10, cacheReadPerM: 0.1 },
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["Cache write shown is the 5-minute write (1.25x input)."],
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    size: "mid",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 2,
        outputPerM: 10,
        cacheReadPerM: 0.1,
        cacheWritePerM: 2.5,
        batch: { inputPerM: 1, outputPerM: 5, cacheReadPerM: 0.05 },
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["Cache write shown is the 5-minute write (1.25x input)."],
  },
  {
    id: "anthropic/claude-haiku-5.5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.1,
        outputPerM: 0.5,
        cacheReadPerM: 0.01,
        cacheWritePerM: 0.125,
        batch: { inputPerM: 0.05, outputPerM: 0.25, cacheReadPerM: 0.005 },
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: [
      "Rates apply to prompts up to 100,000 tokens. Longer prompts are billed at 5x input / 5x output (see source).",
    ],
  },

  // ---------------------------------------------------------------- Google
  {
    id: "google/gemini-4-argon",
    provider: "google",
    name: "Gemini 4 Argon",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 2,
        outputPerM: 10,
        cacheReadPerM: 0.1,
        cacheWritePerM: null,
        batch: { inputPerM: 1, outputPerM: 5, cacheReadPerM: 0.05 },
      },
      {
        effectiveFrom: "2026-12-01",
        inputPerM: 4,
        outputPerM: 20,
        cacheReadPerM: 0.2,
        cacheWritePerM: null,
        batch: { inputPerM: 2, outputPerM: 10, cacheReadPerM: 0.1 },
      },
    ],
    sourceUrl: GEMINI_URL,
    checkedOn: "2026-10-19",
    verification: "official-page-older-snapshot",
    notes: [
      "The retrieved copy of the official page is dated 2026-10-19. It lists the Dec 1 2026 price change in advance. Re-check before relying on it.",
      "Implicit caching only (explicit caching not supported on this model).",
    ],
  },
  {
    id: "google/gemini-3.8-flash",
    provider: "google",
    name: "Gemini 3.8 Flash",
    size: "mid",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.75,
        outputPerM: 3.75,
        cacheReadPerM: 0.075,
        cacheWritePerM: null,
        batch: { inputPerM: 0.375, outputPerM: 1.875, cacheReadPerM: 0.0375 },
      },
      {
        effectiveFrom: "2027-01-01",
        inputPerM: 1.5,
        outputPerM: 7.5,
        cacheReadPerM: 0.15,
        cacheWritePerM: null,
        batch: { inputPerM: 0.75, outputPerM: 3.75, cacheReadPerM: 0.075 },
      },
    ],
    sourceUrl: GEMINI_URL,
    checkedOn: "2026-10-19",
    verification: "official-page-older-snapshot",
    notes: [
      "Price doubles on 2027-01-01 per the official page. The engine resolves the price for the report date.",
      "Explicit caching also has an hourly storage fee ($0.50 -> $1.00 per 1M tokens per hour). It is negligible for one shared prefix and is not modelled.",
    ],
  },
  {
    id: "google/gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.3,
        outputPerM: 2.5,
        cacheReadPerM: 0.03,
        cacheWritePerM: null,
        batch: { inputPerM: 0.15, outputPerM: 1.25, cacheReadPerM: 0.02 },
      },
    ],
    sourceUrl: GEMINI_URL,
    checkedOn: "2026-10-19",
    verification: "official-page-older-snapshot",
    notes: ["Retrieved page copy is dated 2026-10-19. Re-check before relying on it."],
  },

  // ---------------------------------------------------------- Gemini Helium
  {
    id: "google/gemini-helium",
    provider: "google",
    name: "Gemini Helium",
    size: "mid",
    schedule: [
      {
        effectiveFrom: "2026-12-21",
        inputPerM: 1.5,
        outputPerM: 7.5,
        cacheReadPerM: 0.075,
        cacheWritePerM: null,
        batch: {
          inputPerM: 0.75,
          outputPerM: 3.75,
          cacheReadPerM: 0.0375,
        },
      },
    ],
    sourceUrl: GEMINI_URL,
    checkedOn: "2026-12-23",
    verification: "official-page",
    notes: [
      "Standard input and output prices are USD per 1M tokens.",
      "Cached input pricing is listed separately.",
      "Batch pricing is separate from standard inference pricing.",
      "Quality tier is a provisional judgment and should be validated with benchmarks.",
    ],
  },

  // --------------------------------------------------------------- Mistral
  {
    id: "mistral/mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.7,
        outputPerM: 2.1,
        cacheReadPerM: 0.07,
        cacheWritePerM: null,
        batch: null,
      },
    ],
    sourceUrl: MISTRAL_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: [
      "The official page has Standard / Batch / Priority tabs. Only the Standard tab was read, so batch pricing is null (no batch discount is assumed).",
      "Regional (EU) inference adds 10%. Some third-party sites quote different Large 4 prices (launch promotions or other tiers); the official page was used.",
    ],
  },
  {
    id: "mistral/mistral-small-4",
    provider: "mistral",
    name: "Mistral Small 4",
    size: "mid",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.15,
        outputPerM: 0.6,
        cacheReadPerM: null,
        cacheWritePerM: null,
        batch: null,
      },
    ],
    sourceUrl: MISTRAL_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: [
      "No cached-input rate listed on the Standard tab. Batch tab not read.",
      "Mistral's marketing pricing page showed a different Small 4 price at one point; the documentation pricing page was used.",
    ],
  },
  {
    id: "mistral/ministral-3-3b",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.1,
        outputPerM: 0.1,
        cacheReadPerM: null,
        cacheWritePerM: null,
        batch: null,
      },
    ],
    sourceUrl: MISTRAL_URL,
    checkedOn: "2026-12-21",
    verification: "official-page",
    notes: ["No cached-input rate listed on the Standard tab. Batch tab not read."],
  },

  // -------------------------------------------------------------- DeepSeek
  {
    id: "deepseek/deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 1.32,
        outputPerM: 3.96,
        cacheReadPerM: 0.044,
        cacheWritePerM: null,
        batch: null,
      },
    ],
    sourceUrl: DEEPSEEK_URL,
    checkedOn: "2026-12-21",
    verification: "official-excerpt",
    notes: [
      "PEAK rates (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri). Off-peak is half price; the engine uses peak as the conservative list price.",
      "DeepSeek's page lists no batch API discount, so none is assumed.",
      "DeepSeek currently lists only two models, so there is no mid-tier entry.",
    ],
  },
  {
    id: "deepseek/deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash (V4.1)",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.3,
        outputPerM: 1.2,
        cacheReadPerM: 0.006,
        cacheWritePerM: null,
        batch: null,
      },
    ],
    sourceUrl: DEEPSEEK_URL,
    checkedOn: "2026-12-21",
    verification: "official-excerpt",
    notes: ["PEAK rates; off-peak is half price. No batch discount listed."],
  },

  // ------------------------------------------------- Groq (open-weight host)
  {
    id: "groq/gpt-oss-120b",
    provider: "groq",
    name: "gpt-oss-120b (on Groq)",
    size: "flagship",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.15,
        outputPerM: 0.6,
        cacheReadPerM: 0.075,
        cacheWritePerM: null,
        batch: { inputPerM: 0.075, outputPerM: 0.3, cacheReadPerM: null },
      },
      {
        effectiveFrom: "2026-12-01",
        inputPerM: 0.33,
        outputPerM: 0.71,
        cacheReadPerM: 0.17,
        cacheWritePerM: null,
        batch: { inputPerM: 0.165, outputPerM: 0.355, cacheReadPerM: null },
      },
    ],
    sourceUrl: GROQ_URL,
    checkedOn: "2026-12-21",
    verification: "secondary-only",
    notes: [
      "Groq's own models page could not be opened in this session. The Dec 2026 price (more than double the Oct/Nov $0.15/$0.60) is reported consistently by several trackers that read the page on Dec 4, 7 and 16. Verify at the source URL.",
      "Batch 50% discount and batch/cache non-stacking come from secondary sources only.",
      "Open-weight model hosted by Groq. Llama models on Groq are now Enterprise/contact-sales only.",
    ],
  },
  {
    id: "groq/gpt-oss-20b",
    provider: "groq",
    name: "gpt-oss-20b (on Groq)",
    size: "small",
    schedule: [
      {
        effectiveFrom: EPOCH,
        inputPerM: 0.075,
        outputPerM: 0.3,
        cacheReadPerM: 0.037,
        cacheWritePerM: null,
        batch: { inputPerM: 0.0375, outputPerM: 0.15, cacheReadPerM: null },
      },
      {
        effectiveFrom: "2026-12-01",
        inputPerM: 0.17,
        outputPerM: 0.36,
        cacheReadPerM: 0.09,
        cacheWritePerM: null,
        batch: { inputPerM: 0.085, outputPerM: 0.18, cacheReadPerM: null },
      },
    ],
    sourceUrl: GROQ_URL,
    checkedOn: "2026-12-21",
    verification: "secondary-only",
    notes: [
      "See gpt-oss-120b note: current price confirmed by trackers, not by Groq's page directly.",
    ],
  },
] as const;

const BY_ID = new Map(MODEL_CATALOG.map((m) => [m.id, m]));

export function getModel(id: string): ModelPricing {
  const model = BY_ID.get(id);
  if (!model) throw new Error(`Unknown model id: ${id}`);
  return model;
}

export function findModel(id: string): ModelPricing | undefined {
  return BY_ID.get(id);
}

export function modelsByProvider(provider: ProviderId): ModelPricing[] {
  return MODEL_CATALOG.filter((m) => m.provider === provider);
}