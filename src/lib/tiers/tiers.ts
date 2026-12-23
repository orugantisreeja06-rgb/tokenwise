
import type { ModelPricing } from "@/lib/pricing/types";

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat assistant",
  classification: "Classification / extraction",
  summarization: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

/** 1 = frontier, 2 = strong, 3 = efficient. Lower is more capable. */
export type QualityTier = 1 | 2 | 3;

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good-enough",
  "cheapest",
] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  "good-enough": "Good enough is fine",
  cheapest: "Cheapest that works",
};

/** Highest (least capable) tier number acceptable for each requirement. */
export const MAX_TIER_FOR: Record<QualityRequirement, QualityTier> = {
  frontier: 1,
  "good-enough": 2,
  cheapest: 3,
};

export const TIER_LABELS: Record<QualityTier, string> = {
  1: "Frontier",
  2: "Strong",
  3: "Efficient",
};

type Profile = Record<TaskType, QualityTier>;

/**
 * Capability profiles. These are JUDGMENT, not measurements. MODEL_TIERS.md
 * documents the basis for each placement and what must be replaced with a
 * public benchmark link before this ships.
 */
const PROFILES = {
  frontier: {
    chat: 1,
    classification: 1,
    summarization: 1,
    code: 1,
    rag: 1,
    agentic: 1,
  },
  strong: {
    chat: 1,
    classification: 1,
    summarization: 1,
    code: 2,
    rag: 1,
    agentic: 2,
  },
  solid: {
    chat: 2,
    classification: 1,
    summarization: 2,
    code: 2,
    rag: 2,
    agentic: 3,
  },
  efficient: {
    chat: 3,
    classification: 2,
    summarization: 2,
    code: 3,
    rag: 3,
    agentic: 3,
  },
} as const satisfies Record<string, Profile>;

type ProfileName = keyof typeof PROFILES;

interface TierPlacement {
  profile: ProfileName;
  /** What the placement rests on. Never an unsourced claim of superiority. */
  basis: string;
  sourceUrl: string;
}

const ANTHROPIC_MODELS =
  "https://platform.claude.com/docs/en/about-claude/pricing";
const OPENAI_PRICING =
  "https://developers.openai.com/api/docs/pricing";
const GEMINI_PRICING =
  "https://ai.google.dev/gemini-api/docs/pricing";
const MISTRAL_PRICING =
  "https://docs.mistral.ai/inference/pricing";
const DEEPSEEK_PRICING =
  "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_MODELS =
  "https://console.groq.com/docs/models";

export const TIER_PLACEMENTS: Record<string, TierPlacement> = {
  "openai/gpt-6.3-astra": {
    profile: "frontier",
    basis:
      "Listed first under OpenAI's 'Flagship models' and priced highest in the family. Relative capability inferred from OpenAI's own ordering (judgment).",
    sourceUrl: OPENAI_PRICING,
  },
  "openai/gpt-6.2-sol": {
    profile: "strong",
    basis:
      "Second tier in OpenAI's flagship list. Placement inferred from family ordering (judgment).",
    sourceUrl: OPENAI_PRICING,
  },
  "openai/gpt-6.1-terra": {
    profile: "solid",
    basis:
      "Third tier in OpenAI's flagship list. Placement inferred from family ordering (judgment).",
    sourceUrl: OPENAI_PRICING,
  },
  "openai/gpt-6-luna": {
    profile: "efficient",
    basis:
      "Smallest model in OpenAI's flagship list, priced lowest. Inferred from family ordering (judgment).",
    sourceUrl: OPENAI_PRICING,
  },

  "anthropic/claude-fable-5.2": {
    profile: "frontier",
    basis:
      "Anthropic describes it as 'for demanding reasoning and long-horizon agentic work' and prices it highest.",
    sourceUrl: ANTHROPIC_MODELS,
  },
  "anthropic/claude-opus-5.5": {
    profile: "frontier",
    basis:
      "Anthropic describes it as 'for long-running agentic coding and knowledge work'. Treated as frontier-class.",
    sourceUrl: ANTHROPIC_MODELS,
  },
  "anthropic/claude-sonnet-5.5": {
    profile: "strong",
    basis:
      "Anthropic describes it as 'the best combination of speed and intelligence'. Code/agentic held at tier 2 (judgment).",
    sourceUrl: ANTHROPIC_MODELS,
  },
  "anthropic/claude-haiku-5.5": {
    profile: "efficient",
    basis:
      "Anthropic positions it 'for high-volume, latency-sensitive tasks such as classification, extraction, and routing'.",
    sourceUrl: ANTHROPIC_MODELS,
  },

  "google/gemini-4-argon": {
    profile: "frontier",
    basis: "Google calls it 'our flagship reasoning model'.",
    sourceUrl: GEMINI_PRICING,
  },
  "google/gemini-3.8-flash": {
    profile: "strong",
    basis:
      "Google calls it 'our most intelligent Flash model'. Placed below the flagship (judgment).",
    sourceUrl: GEMINI_PRICING,
  },
  "google/gemini-3.5-flash-lite": {
    profile: "efficient",
    basis:
      "Google positions it as 'cost-efficient, optimized for high-volume agentic tasks, translation, and simple data processing'.",
    sourceUrl: GEMINI_PRICING,
  },
  "google/gemini-helium": {
    profile: "efficient",
    basis:
      "Provisional placement in the efficient profile for intake and extraction workloads. This is a judgment, not a benchmark measurement.",
    sourceUrl: GEMINI_PRICING,
  },

  "mistral/mistral-large-4": {
    profile: "solid",
    basis:
      "Mistral's largest listed model, but priced far below other flagships. Held at tier 2 for most tasks (judgment).",
    sourceUrl: MISTRAL_PRICING,
  },
  "mistral/mistral-small-4": {
    profile: "efficient",
    basis: "Mistral's small general-purpose model (judgment).",
    sourceUrl: MISTRAL_PRICING,
  },
  "mistral/ministral-3-3b": {
    profile: "efficient",
    basis:
      "Smallest Ministral model; intended for edge/high-volume use (judgment).",
    sourceUrl: MISTRAL_PRICING,
  },

  "deepseek/deepseek-v4-pro": {
    profile: "solid",
    basis:
      "DeepSeek's larger listed model (judgment; no independent benchmark linked yet).",
    sourceUrl: DEEPSEEK_PRICING,
  },
  "deepseek/deepseek-flash": {
    profile: "efficient",
    basis:
      "DeepSeek's smaller listed model (judgment; no independent benchmark linked yet).",
    sourceUrl: DEEPSEEK_PRICING,
  },

  "groq/gpt-oss-120b": {
    profile: "solid",
    basis:
      "Open-weight 120B model; the larger of the two production models Groq lists (judgment).",
    sourceUrl: GROQ_MODELS,
  },
  "groq/gpt-oss-20b": {
    profile: "efficient",
    basis:
      "Open-weight 20B model; the smaller of Groq's two production models (judgment).",
    sourceUrl: GROQ_MODELS,
  },
};

/** Capability tier of a model for a task. Throws if the model has no placement. */
export function tierFor(
  model: Pick<ModelPricing, "id">,
  task: TaskType,
): QualityTier {
  const placement = TIER_PLACEMENTS[model.id];
  if (!placement) {
    throw new Error(`No tier placement for ${model.id}`);
  }
  return PROFILES[placement.profile][task];
}

export function meetsRequirement(
  model: Pick<ModelPricing, "id">,
  task: TaskType,
  requirement: QualityRequirement,
): boolean {
  return tierFor(model, task) <= MAX_TIER_FOR[requirement];
}
