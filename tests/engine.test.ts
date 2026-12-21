import { describe, expect, it } from "vitest";
import { getModel } from "@/lib/pricing/catalog";
import { resolvePrice } from "@/lib/pricing/resolve";
import { segmentCost } from "@/lib/engine/cost";
import { analyzeLine, analyzeWorkload } from "@/lib/engine/optimize";
import { meetsRequirement } from "@/lib/tiers/tiers";
import { AS_OF, line } from "./helpers";

const usage = (i: number, o: number, p = 0) => ({
  inputTokens: i,
  outputTokens: o,
  repeatedPrefixShare: p,
});

function cost(
  modelId: string,
  requests: number,
  u: ReturnType<typeof usage>,
  cacheOn = false,
  batchShare = 0,
  asOf = AS_OF,
) {
  return segmentCost({
    price: resolvePrice(getModel(modelId), asOf),
    requests,
    usage: u,
    cacheOn,
    batchShare,
    hitRate: 0.9,
  });
}

describe("cost engine: base formula", () => {
  it("computes input + output cost from per-million prices", () => {
    // gpt-6.2-sol: $2 in / $10 out. 1,000 req x 1,000 in = 1M in -> $2.
    // 1,000 req x 500 out = 0.5M out -> $5. Total $7.
    expect(cost("openai/gpt-6.2-sol", 1000, usage(1000, 500))).toBeCloseTo(7, 6);
  });

  it("returns zero (not NaN) for zero requests or zero tokens", () => {
    expect(cost("openai/gpt-6.2-sol", 0, usage(1000, 500))).toBe(0);
    expect(cost("openai/gpt-6.2-sol", 1000, usage(0, 0))).toBe(0);
  });
});

describe("cost engine: pricing levers", () => {
  it("prices a cached prefix with the provider's read and write rates", () => {
    // Sonnet 5.5: input $2, cache read $0.10, 5m write $2.50. Hit rate 90%.
    // Per request: fresh 200 x 2 = 400; prefix 800 x (0.9x0.1 + 0.1x2.5) = 272
    // -> 672 per 1M tokens-price-units -> 1,000 requests = $0.672.
    expect(
      cost("anthropic/claude-sonnet-5.5", 1000, usage(1000, 0, 0.8), true),
    ).toBeCloseTo(0.672, 6);
  });

  it("applies the batch price to only the batchable share", () => {
    // Standard $7; batch is exactly half ($3.50). 50% batched -> $5.25.
    expect(
      cost("openai/gpt-6.2-sol", 1000, usage(1000, 500), false, 0.5),
    ).toBeCloseTo(5.25, 6);
  });

  it("assumes no batch discount when none is verified for the model", () => {
    const std = cost("mistral/mistral-large-4", 1000, usage(1000, 500));
    const batched = cost("mistral/mistral-large-4", 1000, usage(1000, 500), false, 1);
    expect(batched).toBe(std);
  });

  it("resolves scheduled price changes by report date", () => {
    const flash = getModel("google/gemini-3.8-flash");
    expect(resolvePrice(flash, "2026-12-21").inputPerM).toBe(0.75);
    expect(resolvePrice(flash, "2027-01-01").inputPerM).toBe(1.5);
    const argon = getModel("google/gemini-4-argon");
    expect(resolvePrice(argon, "2026-11-30").inputPerM).toBe(2);
    expect(resolvePrice(argon, "2026-12-01").inputPerM).toBe(4);
  });
});

describe("optimizer: levers are not double-counted", () => {
  const heavy = line({
    currentModelId: "anthropic/claude-fable-5.2",
    task: "classification",
    quality: "cheapest",
    requestsPerMonth: 100_000,
    inputTokens: 2000,
    outputTokens: 100,
    repeatedPrefixShare: 0.8,
    batchableShare: 0.5,
  });

  it("lever savings sum exactly to current minus final", () => {
    const r = analyzeLine(heavy, { asOf: AS_OF });
    const sum = Object.values(r.leverSavings).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(r.currentMonthly - r.optimizedMonthly, 5);
    for (const v of Object.values(r.leverSavings)) expect(v).toBeGreaterThanOrEqual(0);
  });

  it("credits caching on the recommended model, not the one being replaced", () => {
    const r = analyzeLine(heavy, { asOf: AS_OF });
    expect(r.recommendedModelId).not.toBe(heavy.currentModelId);

    const u = usage(heavy.inputTokens, heavy.outputTokens, heavy.repeatedPrefixShare);
    const n = heavy.requestsPerMonth;
    // What caching would save if (wrongly) measured on the old model:
    const naive =
      cost(heavy.currentModelId, n, u, false) - cost(heavy.currentModelId, n, u, true);
    // What the engine credits (caching measured on the new model):
    const onTarget =
      cost(r.recommendedModelId, n, u, false) - cost(r.recommendedModelId, n, u, true);

    expect(r.leverSavings.caching).toBeCloseTo(onTarget, 4);
    expect(r.leverSavings.caching).toBeLessThan(naive);
    // The four non-Meterline levers add up to exactly the pre-committed saving.
    const { downgrade, routing, caching, batch } = r.leverSavings;
    const preCommitted = r.steps.find((s) => s.lever === "batch")!.costAfter;
    expect(downgrade + routing + caching + batch).toBeCloseTo(r.currentMonthly - preCommitted, 5);
  });

  it("does not claim caching savings the user already has", () => {
    const r = analyzeLine({ ...heavy, cachingEnabledToday: true }, { asOf: AS_OF });
    expect(r.leverSavings.caching).toBe(0);
  });
});

describe("optimizer: recommendations are defensible", () => {
  it("never recommends a model whose price is unconfirmed at the source", () => {
    const l = line({
      currentModelId: "openai/gpt-6.3-astra",
      task: "chat",
      quality: "good-enough",
      requestsPerMonth: 1_000_000,
    });
    const r = analyzeLine(l, { asOf: AS_OF });
    for (const id of [r.recommendedModelId, r.routedModelId ?? "", ...r.options.map((o) => o.modelId)]) {
      if (id) expect(getModel(id).verification).not.toBe("secondary-only");
    }
  });

  it("still analyses a user who is currently on an unconfirmed-price model", () => {
    const r = analyzeLine(line({ currentModelId: "groq/gpt-oss-120b" }), { asOf: AS_OF });
    expect(r.currentMonthly).toBeGreaterThan(0);
  });

  it("never recommends below the stated quality requirement", () => {
    const l = line({
      currentModelId: "openai/gpt-6.3-astra",
      quality: "frontier",
      task: "code",
      requestsPerMonth: 500_000,
    });
    const r = analyzeLine(l, { asOf: AS_OF });
    expect(meetsRequirement(getModel(r.recommendedModelId), "code", "frontier")).toBe(true);
    expect(r.routedModelId).toBeNull();
    expect(r.options.every((o) => o.tier === 1)).toBe(true);
  });

  it("respects a provider allow-list", () => {
    const l = line({
      currentModelId: "openai/gpt-6.3-astra",
      quality: "good-enough",
      task: "chat",
      requestsPerMonth: 1_000_000,
    });
    const r = analyzeLine(l, { asOf: AS_OF, allowedProviders: ["openai"] });
    expect(r.recommendedModelId.startsWith("openai/")).toBe(true);
    expect((r.routedModelId ?? "openai/").startsWith("openai/")).toBe(true);
  });

  it("reports an already-efficient, low-volume setup honestly", () => {
    const report = analyzeWorkload(
      {
        lines: [
          line({
            currentModelId: "openai/gpt-6-luna",
            task: "classification",
            quality: "cheapest",
            requestsPerMonth: 5000,
            inputTokens: 400,
            outputTokens: 20,
          }),
        ],
      },
      { asOf: AS_OF },
    );
    expect(report.band).toBe("low");
    expect(report.savingsWithoutCommitted).toBeLessThan(50);
  });

  it("surfaces the high-savings band for a large frontier-heavy workload", () => {
    const report = analyzeWorkload(
      {
        lines: [
          line({
            currentModelId: "openai/gpt-6.3-astra",
            task: "chat",
            quality: "good-enough",
            requestsPerMonth: 2_000_000,
            inputTokens: 3000,
            outputTokens: 400,
            repeatedPrefixShare: 0.7,
            batchableShare: 0.2,
          }),
        ],
      },
      { asOf: AS_OF },
    );
    expect(report.band).toBe("high");
    expect(report.savingsAnnual).toBeCloseTo(report.savingsMonthly * 12, 4);
  });

  it("handles zero volume without NaN", () => {
    const r = analyzeLine(line({ requestsPerMonth: 0 }), { asOf: AS_OF });
    expect(r.currentMonthly).toBe(0);
    expect(r.savingsMonthly).toBe(0);
    expect(Number.isNaN(r.optimizedMonthly)).toBe(false);
  });
});
