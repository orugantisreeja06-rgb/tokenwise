/** Provider identifiers. The six required by the Meterline brief. */
export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (open-weight hosting)",
};

export type SizeClass = "flagship" | "mid" | "small";

/**
 * How well we could verify a price. The UI shows this next to every price so
 * sample or secondary data is never presented as verified.
 */
export type Verification =
  | "official-page" // read from the provider's own pricing page
  | "official-excerpt" // official domain, read via a search excerpt only
  | "official-page-older-snapshot" // official page, but the retrieved copy is old
  | "secondary-only"; // official page unreachable; confirmed by trackers only

export interface BatchPrice {
  inputPerM: number;
  outputPerM: number;
  /**
   * Cached-read price when a batch request also hits the cache.
   * null = discounts do not stack; cached prefix is billed at batch input.
   */
  cacheReadPerM: number | null;
}

/** Prices in USD per 1M tokens, effective from a given date (inclusive). */
export interface PricePoint {
  effectiveFrom: string; // ISO date, e.g. "2026-12-01"
  inputPerM: number;
  outputPerM: number;
  /** null = provider has no cache discount we could verify. */
  cacheReadPerM: number | null;
  /** null = cache misses are billed at the normal input price. */
  cacheWritePerM: number | null;
  /** null = no batch discount we could verify (engine will not assume one). */
  batch: BatchPrice | null;
}

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  name: string;
  size: SizeClass;
  schedule: PricePoint[]; // sorted ascending by effectiveFrom
  sourceUrl: string;
  batchSourceUrl?: string;
  checkedOn: string; // ISO date we last read the source
  verification: Verification;
  notes: string[];
}

/** A price point with the model it belongs to, resolved for one date. */
export interface ResolvedPrice extends PricePoint {
  modelId: string;
  asOf: string;
}
