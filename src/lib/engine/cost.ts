import type { ResolvedPrice } from "@/lib/pricing/types";

/** Round to micro-dollars to remove floating point dust (not for display). */
export function clean(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export interface RateCard {
  inputPerM: number;
  outputPerM: number;
  cacheReadPerM: number | null;
  cacheWritePerM: number | null;
}

export interface UsageShape {
  inputTokens: number;
  outputTokens: number;
  repeatedPrefixShare: number;
}

/** Standard-tier rate card for a resolved price. */
export function standardRates(p: ResolvedPrice): RateCard {
  return {
    inputPerM: p.inputPerM,
    outputPerM: p.outputPerM,
    cacheReadPerM: p.cacheReadPerM,
    cacheWritePerM: p.cacheWritePerM,
  };
}

/**
 * Batch rate card, or null if the provider has no batch price we verified.
 * - Cache-read in batch: the stacked price if published, otherwise discounts
 *   are assumed NOT to stack and the cached prefix is billed at batch input.
 * - Cache-write in batch scales by the same ratio as the batch input discount.
 */
export function batchRates(p: ResolvedPrice): RateCard | null {
  if (!p.batch) return null;
  const ratio = p.inputPerM === 0 ? 1 : p.batch.inputPerM / p.inputPerM;
  return {
    inputPerM: p.batch.inputPerM,
    outputPerM: p.batch.outputPerM,
    cacheReadPerM: p.cacheReadPerM === null ? null : (p.batch.cacheReadPerM ?? p.batch.inputPerM),
    cacheWritePerM: p.cacheWritePerM === null ? null : p.cacheWritePerM * ratio,
  };
}

/**
 * Cost in USD of ONE request.
 *   uncached input  = input x (1 - prefix share)            at input price
 *   cached prefix   = input x prefix share, of which
 *                       hitRate     is read from cache       at cache-read price
 *                       (1-hitRate) is a miss/write          at write price, or
 *                                                            input price if none
 *   output                                                   at output price
 * If caching is off, or the provider has no cache price, all input is billed
 * at the normal input price.
 */
export function requestCost(
  rates: RateCard,
  usage: UsageShape,
  cacheOn: boolean,
  hitRate: number,
): number {
  const { inputTokens: I, outputTokens: O, repeatedPrefixShare: p } = usage;
  const outputCost = O * rates.outputPerM;

  if (!cacheOn || rates.cacheReadPerM === null || p <= 0) {
    return (I * rates.inputPerM + outputCost) / 1e6;
  }
  const prefix = I * p;
  const fresh = I - prefix;
  const missPrice = rates.cacheWritePerM ?? rates.inputPerM;
  const prefixCost =
    prefix * (hitRate * rates.cacheReadPerM + (1 - hitRate) * missPrice);
  return (fresh * rates.inputPerM + prefixCost + outputCost) / 1e6;
}

export interface SegmentSpec {
  price: ResolvedPrice;
  requests: number;
  usage: UsageShape;
  cacheOn: boolean;
  /** Share of this segment's requests sent through the batch API. */
  batchShare: number;
  hitRate: number;
}

/** Monthly USD cost of a block of requests on one model. */
export function segmentCost(s: SegmentSpec): number {
  const std = requestCost(standardRates(s.price), s.usage, s.cacheOn, s.hitRate);
  const batch = batchRates(s.price);
  // No verified batch price -> no discount assumed, whatever the user asks for.
  const effectiveBatch = batch ? s.batchShare : 0;
  const perRequest =
    (1 - effectiveBatch) * std +
    (batch ? effectiveBatch * requestCost(batch, s.usage, s.cacheOn, s.hitRate) : 0);
  return clean(s.requests * perRequest);
}
