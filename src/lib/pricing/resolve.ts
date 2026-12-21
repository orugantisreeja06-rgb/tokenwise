import type { ModelPricing, ResolvedPrice } from "./types";

/** Returns the price in force for `asOf` (ISO date). Throws if none applies. */
export function resolvePrice(model: ModelPricing, asOf: string): ResolvedPrice {
  let hit: ModelPricing["schedule"][number] | undefined;
  for (const point of model.schedule) {
    if (point.effectiveFrom <= asOf) hit = point;
  }
  if (!hit) {
    throw new Error(`No price in force for ${model.id} on ${asOf}`);
  }
  return { ...hit, modelId: model.id, asOf };
}
