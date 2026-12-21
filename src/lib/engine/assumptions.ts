import type { TaskType } from "@/lib/tiers/tiers";

/**
 * Every modelling assumption in one place so it can be shown to the user and
 * challenged by an engineer who manages an LLM budget.
 */
export const ASSUMPTIONS = {
  /**
   * Share of the repeated prefix that is served from cache once caching is on.
   * The remainder pays the cache-write price (or normal input if the provider
   * has no separate write price). 90% is a deliberately cautious steady state:
   * real hit rates depend on traffic gaps vs the provider's cache TTL.
   */
  cacheHitRate: 0.9,

  /** Meterline committed-capacity discount: flat 20% off list, per the brief. */
  committedDiscount: 0.2,

  /**
   * Share of requests assumed "easy" enough to route to a small model.
   * Judgment values; they exist so the routing lever is explicit and editable.
   * - chat / rag: many turns are simple lookups or follow-ups.
   * - summarization: short, well-bounded inputs route well.
   * - code: only boilerplate-style requests; most need the stronger model.
   * - agentic: failures compound across steps, so route very little.
   * - classification: the downgrade lever already moves the whole line.
   * Routing is disabled for "must stay frontier" and "cheapest that works".
   */
  routedShare: {
    chat: 0.5,
    classification: 0,
    summarization: 0.4,
    code: 0.2,
    rag: 0.5,
    agentic: 0.15,
  } satisfies Record<TaskType, number>,

  thresholds: {
    /** Savings at or above this surface Meterline prominently. */
    highMonthlySavings: 1000,
    /** Savings below this are reported honestly as "not worth chasing". */
    lowMonthlySavings: 50,
    /** Savings below this share of current spend count as already efficient. */
    alreadyEfficientShare: 0.05,
  },
} as const;
