import type { QualityTier, TaskType } from "@/lib/tiers/tiers";

export type LeverId =
  | "downgrade"
  | "routing"
  | "caching"
  | "batch"
  | "committed";

/** Order in which levers are applied. Each lever acts on the previous result. */
export const LEVER_ORDER: readonly LeverId[] = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed",
];

export const LEVER_LABELS: Record<LeverId, string> = {
  downgrade: "Model downgrade",
  routing: "Routing",
  caching: "Prompt caching",
  batch: "Batch pricing",
  committed: "Meterline committed capacity",
};

export interface LeverStep {
  lever: LeverId;
  applied: boolean;
  /** Monthly cost after this step. */
  costAfter: number;
  /** Marginal saving of this step vs the previous step (never negative). */
  savings: number;
  /** One-line explanation, deterministic. */
  detail: string;
}

export interface ModelOption {
  modelId: string;
  name: string;
  provider: string;
  tier: QualityTier;
  /** Monthly cost at list price with the line's own volumes (no levers). */
  listMonthly: number;
  /** Monthly cost with caching and batch applied on this model. */
  optimizedMonthly: number;
  /** Saving of `optimizedMonthly` vs the line's current baseline. */
  savingsVsCurrent: number;
  tradeoff: string;
  verification: string;
}

export interface LineResult {
  lineId: string;
  name: string;
  task: TaskType;
  currentModelId: string;
  currentMonthly: number;
  recommendedModelId: string;
  routedModelId: string | null;
  routedShare: number;
  steps: LeverStep[];
  leverSavings: Record<LeverId, number>;
  optimizedMonthly: number;
  savingsMonthly: number;
  /** Top three qualifying options (by optimised cost). */
  options: ModelOption[];
  reason: string;
  warnings: string[];
}

export type SavingsBand = "high" | "medium" | "low";

export interface Report {
  asOf: string;
  lines: LineResult[];
  currentMonthly: number;
  /** After every lever except Meterline's committed discount. */
  optimizedBeforeCommitted: number;
  optimizedMonthly: number;
  savingsMonthly: number;
  savingsAnnual: number;
  /** Savings excluding the committed discount (what you can get alone). */
  savingsWithoutCommitted: number;
  leverTotals: Record<LeverId, number>;
  band: SavingsBand;
  alreadyEfficient: boolean;
  assumptions: {
    cacheHitRate: number;
    committedDiscount: number;
  };
}
