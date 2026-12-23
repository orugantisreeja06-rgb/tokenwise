import { MODEL_CATALOG, getModel } from "@/lib/pricing/catalog";
import { resolvePrice } from "@/lib/pricing/resolve";
import type { ModelPricing, ProviderId } from "@/lib/pricing/types";
import { PROVIDER_LABELS } from "@/lib/pricing/types";
import type { Workload, WorkloadLine } from "@/lib/schemas/workload";
import {
  TASK_LABELS,
  TIER_LABELS,
  meetsRequirement,
  tierFor,
  QUALITY_LABELS,
} from "@/lib/tiers/tiers";
import { ASSUMPTIONS } from "./assumptions";
import { clean, segmentCost, type UsageShape } from "./cost";
import {
  LEVER_ORDER,
  type LeverId,
  type LeverStep,
  type LineResult,
  type ModelOption,
  type Report,
} from "./types";

const EPS = 1e-9;

interface Segment {
  model: ModelPricing;
  requests: number;
}

export interface AnalyzeOptions {
  /** ISO date the prices are resolved for (scheduled price changes apply). */
  asOf: string;
  allowedProviders?: readonly ProviderId[];
  hitRate?: number;
  committedDiscount?: number;
  /**
   * Default true. When false the engine never changes the user's model and
   * never routes: only caching, batch and committed capacity are applied.
   * Used for the "keep your models" scenario, whose savings carry no quality risk.
   */
  modelChanges?: boolean;
}

/** Models whose price was not confirmed at the source never drive a recommendation. */
export function isRecommendable(m: ModelPricing): boolean {
  return m.verification !== "secondary-only";
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function emptyLeverMap(): Record<LeverId, number> {
  return { downgrade: 0, routing: 0, caching: 0, batch: 0, committed: 0 };
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

/**
 * Applies the levers to one workload line, in LEVER_ORDER, each on the state
 * left by the previous one:
 *
 *  1. downgrade  - pick the cheapest model that meets the quality bar
 *  2. routing    - send an assumed share of easy requests to a smaller model
 *  3. caching    - cache the repeated prefix on whichever model(s) remain
 *  4. batch      - batch the share of traffic that can wait, on those models
 *  5. committed  - flat Meterline discount on what is left
 *
 * Why this order: caching and batch prices are model-specific, so they must be
 * computed AFTER the model decision, otherwise we would credit caching savings
 * on a model the user is about to stop using. Each lever's reported saving is
 * the marginal drop from the previous step, so the savings always sum exactly
 * to (current - final) and nothing can be counted twice.
 */
export function analyzeLine(line: WorkloadLine, opts: AnalyzeOptions): LineResult {
  const { asOf } = opts;
  const hitRate = opts.hitRate ?? ASSUMPTIONS.cacheHitRate;
  const committed = opts.committedDiscount ?? ASSUMPTIONS.committedDiscount;
  const usage: UsageShape = {
    inputTokens: line.inputTokens,
    outputTokens: line.outputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
  };
  const N = line.requestsPerMonth;
  const current = getModel(line.currentModelId);
  const warnings: string[] = [];

  const price = (m: ModelPricing) => resolvePrice(m, asOf);
  const segCost = (m: ModelPricing, requests: number, cacheOn: boolean, batchShare: number) =>
    segmentCost({ price: price(m), requests, usage, cacheOn, batchShare, hitRate });
  const total = (segs: Segment[], cacheOn: boolean, batchShare: number) =>
    clean(segs.reduce((sum, s) => sum + segCost(s.model, s.requests, cacheOn, batchShare), 0));

  // A model can be a recommendation target only if the user allows its
  // provider AND its price was confirmed from the provider's own page. A
  // headline saving must never rest on a price we could not verify.
  const allowed = (m: ModelPricing) =>
    isRecommendable(m) &&
    (!opts.allowedProviders ||
      opts.allowedProviders.length === 0 ||
      opts.allowedProviders.includes(m.provider));

  // ---- baseline: what they pay today (caching only if they already use it)
  const baseline = segCost(current, N, line.cachingEnabledToday, 0);

  if (!meetsRequirement(current, line.task, line.quality)) {
    warnings.push(
      `${current.name} is rated ${TIER_LABELS[tierFor(current, line.task)]} for ${TASK_LABELS[line.task].toLowerCase()}, below your "${QUALITY_LABELS[line.quality]}" requirement.`,
    );
  }

  // ---- 1. downgrade: cheapest qualifying model, judged on its optimised cost
  const optimised = (m: ModelPricing) => segCost(m, N, true, line.batchableShare);
  const qualifying = MODEL_CATALOG.filter(
    (m) => allowed(m) && meetsRequirement(m, line.task, line.quality),
  );

  let target = current;
  let targetOptimised = optimised(current);
  for (const m of opts.modelChanges === false ? [] : qualifying) {
    if (m.id === current.id) continue;
    // A "downgrade" must also be cheaper at list price, so this lever's own
    // saving is never negative.
    if (segCost(m, N, line.cachingEnabledToday, 0) > baseline + EPS) continue;
    const o = optimised(m);
    if (o < targetOptimised - EPS) {
      target = m;
      targetOptimised = o;
    }
  }
  const afterDowngrade = segCost(target, N, line.cachingEnabledToday, 0);

  // ---- 2. routing: only for "good enough", where the user accepts a mix
  let routed: ModelPricing | null = null;
  let routedShare = 0;
  let afterRouting = afterDowngrade;
  const share =
    line.quality === "good-enough" && opts.modelChanges !== false
      ? ASSUMPTIONS.routedShare[line.task]
      : 0;
  if (share > 0) {
    const targetListPerRequest = segCost(target, 1_000_000, line.cachingEnabledToday, 0);
    let best: ModelPricing | null = null;
    let bestCost = Infinity;
    for (const m of MODEL_CATALOG) {
      if (!allowed(m) || m.id === target.id) continue;
      if (segCost(m, 1_000_000, line.cachingEnabledToday, 0) >= targetListPerRequest - EPS) continue;
      const o = optimised(m);
      if (o < bestCost - EPS) {
        best = m;
        bestCost = o;
      }
    }
    if (best) {
      const mixed = clean(
        segCost(target, N * (1 - share), line.cachingEnabledToday, 0) +
          segCost(best, N * share, line.cachingEnabledToday, 0),
      );
      if (mixed < afterDowngrade - EPS) {
        routed = best;
        routedShare = share;
        afterRouting = mixed;
      }
    }
  }
  const segments: Segment[] = routed
    ? [
        { model: target, requests: N * (1 - routedShare) },
        { model: routed, requests: N * routedShare },
      ]
    : [{ model: target, requests: N }];

  // ---- 3. caching on whichever model(s) remain
  let afterCaching = afterRouting;
  let cachingApplied = false;
  if (!line.cachingEnabledToday && line.repeatedPrefixShare > 0) {
    const c = total(segments, true, 0);
    if (c < afterRouting - EPS) {
      afterCaching = c;
      cachingApplied = true;
    }
  }
  const cacheFlag = line.cachingEnabledToday || cachingApplied;

  // ---- 4. batch on the share of traffic that can wait
  let afterBatch = afterCaching;
  let batchApplied = false;
  if (line.batchableShare > 0) {
    const b = total(segments, cacheFlag, line.batchableShare);
    if (b < afterCaching - EPS) {
      afterBatch = b;
      batchApplied = true;
    }
  }
  if (line.batchableShare > 0 && !batchApplied) {
    warnings.push(
      "No verified batch discount for the recommended model, so none was assumed.",
    );
  }

  // ---- 5. Meterline committed capacity: flat discount on the remainder
  const afterCommitted = clean(afterBatch * (1 - committed));

  const costs: Record<LeverId, number> = {
    downgrade: afterDowngrade,
    routing: afterRouting,
    caching: afterCaching,
    batch: afterBatch,
    committed: afterCommitted,
  };
  const applied: Record<LeverId, boolean> = {
    downgrade: target.id !== current.id,
    routing: routed !== null,
    caching: cachingApplied,
    batch: batchApplied,
    committed: afterBatch > 0,
  };
  const details: Record<LeverId, string> = {
    downgrade: applied.downgrade
      ? `${current.name} -> ${target.name}`
      : "Current model is already the lowest-cost qualifying option",
    routing: routed
      ? `${pct(routedShare)} of requests to ${routed.name}, rest stay on ${target.name}`
      : "Not applied",
    caching: cachingApplied
      ? `Cache ${pct(line.repeatedPrefixShare)} repeated prefix (assumes ${pct(hitRate)} hit rate)`
      : line.cachingEnabledToday
        ? "Already caching today"
        : "No cache saving available",
    batch: batchApplied
      ? `${pct(line.batchableShare)} of traffic via batch API`
      : "Not applied",
    committed: `${pct(committed)} flat discount on list price (assumption)`,
  };

  const steps: LeverStep[] = [];
  const leverSavings = emptyLeverMap();
  let previous = baseline;
  for (const lever of LEVER_ORDER) {
    const savings = clean(Math.max(0, previous - costs[lever]));
    leverSavings[lever] = savings;
    steps.push({ lever, applied: applied[lever], costAfter: costs[lever], savings, detail: details[lever] });
    previous = costs[lever];
  }

  // ---- top three options, deterministic trade-off text
  const currentTier = tierFor(current, line.task);
  const options: ModelOption[] = [...qualifying]
    .map((m) => ({ m, o: optimised(m) }))
    .sort((a, b) => a.o - b.o || a.m.id.localeCompare(b.m.id))
    .slice(0, 3)
    .map(({ m, o }) => {
      const tier = tierFor(m, line.task);
      const parts: string[] = [];
      if (m.id === current.id) parts.push("Your current model");
      else if (m.provider === current.provider) parts.push("Same provider, no new integration");
      else parts.push("New provider integration needed");
      if (tier > currentTier) parts.push("lower capability tier, so run your own eval first");
      if (m.verification === "secondary-only") parts.push("price not confirmed on the provider's page");
      return {
        modelId: m.id,
        name: m.name,
        provider: PROVIDER_LABELS[m.provider],
        tier,
        listMonthly: segCost(m, N, false, 0),
        optimizedMonthly: o,
        savingsVsCurrent: clean(baseline - o),
        tradeoff: parts.join("; "),
        verification: m.verification,
      };
    });

  // ---- one-sentence reason
  let reason: string;
  if (baseline <= 0) {
    reason = "No volume entered, so there is nothing to optimise yet.";
  } else {
    const levers: string[] = [];
    if (applied.routing) levers.push("routing");
    if (applied.caching) levers.push("prompt caching");
    if (applied.batch) levers.push("batch pricing");
    const tail = levers.length ? `, then add ${joinList(levers)}` : "";
    if (applied.downgrade) {
      const cut = 1 - afterDowngrade / baseline;
      reason = `Move to ${target.name}: it rates ${TIER_LABELS[tierFor(target, line.task)]} for ${TASK_LABELS[line.task].toLowerCase()}, which meets "${QUALITY_LABELS[line.quality]}", at ${pct(cut)} lower list cost${tail}.`;
    } else if (levers.length) {
      reason = `Stay on ${current.name} (nothing cheaper meets your quality bar) and add ${joinList(levers)}.`;
    } else {
      reason = `${current.name} is already the lowest-cost option that meets your requirement, so no saving is claimed.`;
    }
  }

  return {
    lineId: line.id,
    name: line.name,
    task: line.task,
    currentModelId: current.id,
    currentMonthly: baseline,
    recommendedModelId: target.id,
    routedModelId: routed?.id ?? null,
    routedShare,
    steps,
    leverSavings,
    optimizedMonthly: afterCommitted,
    savingsMonthly: clean(baseline - afterCommitted),
    options,
    reason,
    warnings,
  };
}

export function analyzeWorkload(workload: Workload, opts: AnalyzeOptions): Report {
  const lines = workload.lines.map((l) =>
    analyzeLine(l, { ...opts, allowedProviders: opts.allowedProviders ?? workload.allowedProviders }),
  );
  const sum = (f: (l: LineResult) => number) => clean(lines.reduce((s, l) => s + f(l), 0));

  const currentMonthly = sum((l) => l.currentMonthly);
  const optimizedMonthly = sum((l) => l.optimizedMonthly);
  const optimizedBeforeCommitted = sum(
    (l) => l.steps.find((s) => s.lever === "batch")?.costAfter ?? l.currentMonthly,
  );
  const leverTotals = emptyLeverMap();
  for (const l of lines) for (const k of LEVER_ORDER) leverTotals[k] = clean(leverTotals[k] + l.leverSavings[k]);

  const savingsMonthly = clean(currentMonthly - optimizedMonthly);
  const savingsWithoutCommitted = clean(currentMonthly - optimizedBeforeCommitted);
  const { highMonthlySavings, lowMonthlySavings, alreadyEfficientShare } = ASSUMPTIONS.thresholds;

  return {
    asOf: opts.asOf,
    lines,
    currentMonthly,
    optimizedBeforeCommitted,
    optimizedMonthly,
    savingsMonthly,
    savingsAnnual: clean(savingsMonthly * 12),
    savingsWithoutCommitted,
    leverTotals,
    band:
      savingsMonthly >= highMonthlySavings
        ? "high"
        : savingsWithoutCommitted < lowMonthlySavings
          ? "low"
          : "medium",
    alreadyEfficient:
      currentMonthly <= 0 || savingsWithoutCommitted / currentMonthly < alreadyEfficientShare,
    assumptions: {
      cacheHitRate: opts.hitRate ?? ASSUMPTIONS.cacheHitRate,
      committedDiscount: opts.committedDiscount ?? ASSUMPTIONS.committedDiscount,
    },
  };
}
