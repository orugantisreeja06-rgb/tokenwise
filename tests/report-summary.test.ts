import { describe, expect, it } from "vitest";
import { analyzeWorkload } from "@/lib/engine";
import { getModel } from "@/lib/pricing/catalog";
import {
  buildSummary, leverChartData, lineChartData, lineLabel, ogCopy, pricingDisclosures,
} from "@/lib/report/summary";
import { AS_OF, line } from "./helpers";

const frontierBot = line({
  currentModelId: "openai/gpt-6.3-astra", task: "chat", quality: "good-enough",
  requestsPerMonth: 1_000_000, inputTokens: 3000, outputTokens: 400,
  repeatedPrefixShare: 0.7, batchableShare: 0.2,
});

describe("engine option: keep your models", () => {
  it("never changes model or routes, and saves no more than the full scenario", () => {
    const w = { lines: [frontierBot] };
    const keep = analyzeWorkload(w, { asOf: AS_OF, modelChanges: false });
    const full = analyzeWorkload(w, { asOf: AS_OF });
    const l = keep.lines[0]!;
    expect(l.recommendedModelId).toBe(frontierBot.currentModelId);
    expect(l.routedModelId).toBeNull();
    expect(l.leverSavings.downgrade).toBe(0);
    expect(l.leverSavings.routing).toBe(0);
    expect(keep.savingsMonthly).toBeGreaterThan(0); // caching + batch + Meterline still help
    expect(keep.savingsMonthly).toBeLessThan(full.savingsMonthly);
  });

  it("leaves default behaviour unchanged when the option is omitted", () => {
    const w = { lines: [frontierBot] };
    expect(analyzeWorkload(w, { asOf: AS_OF, modelChanges: true })).toEqual(analyzeWorkload(w, { asOf: AS_OF }));
  });
});

describe("upper-bound labelling", () => {
  it("is an upper bound when any saving depends on switching model", () => {
    expect(buildSummary({ lines: [frontierBot] }, AS_OF).upperBound).toBe(true);
  });

  it("is NOT an upper bound when only same-model levers apply", () => {
    // Cheapest qualifying model for a frontier-required line is the current one at the cheapest tier-1 price.
    const s = buildSummary(
      { lines: [line({ currentModelId: "openai/gpt-6-luna", task: "classification", quality: "cheapest",
        requestsPerMonth: 1_000_000, inputTokens: 2000, outputTokens: 20, repeatedPrefixShare: 0.9, batchableShare: 1 })] },
      AS_OF,
    );
    const changed = s.full.lines.some((l) => l.recommendedModelId !== l.currentModelId || l.routedModelId);
    expect(s.upperBound).toBe(changed);
  });

  it("flags the model-change levers, and only those, as needing a quality check", () => {
    const data = leverChartData(buildSummary({ lines: [frontierBot] }, AS_OF).full);
    const flagged = data.filter((d) => d.needsQualityCheck).map((d) => d.lever).sort();
    expect(flagged).toEqual(["downgrade", "routing"]);
    expect(data.find((d) => d.isMeterline)?.lever).toBe("committed");
  });
});

describe("Meterline discount in the report", () => {
  it("is exactly 20% of what remains before it, and sums with the other levers", () => {
    const { full } = buildSummary({ lines: [frontierBot] }, AS_OF);
    expect(full.assumptions.committedDiscount).toBe(0.2);
    expect(full.optimizedMonthly).toBeCloseTo(full.optimizedBeforeCommitted * 0.8, 4);
    const sum = Object.values(full.leverTotals).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(full.savingsMonthly, 4);
  });
});

describe("chart data, labels and disclosures", () => {
  it("builds per-line chart rows and never exposes free-text names in shared labels", () => {
    const w = { lines: [{ ...frontierBot, name: "" }] };
    const s = buildSummary(w, AS_OF);
    expect(lineLabel(w, 0)).toBe("Workload 1 (Chat assistant)");
    expect(lineChartData(w, s.full)[0]).toMatchObject({ label: "Workload 1 (Chat assistant)" });
  });

  it("discloses every model used, with unverified or older-snapshot prices flagged first", () => {
    const w = { lines: [line({ currentModelId: "google/gemini-4-argon", task: "chat", quality: "frontier", requestsPerMonth: 100000 })] };
    const d = pricingDisclosures(buildSummary(w, AS_OF).full);
    expect(d.some((x) => x.modelId === "google/gemini-4-argon" && x.caution)).toBe(true);
    expect(d[0]!.caution).toBe(true);
    for (const x of d) expect(getModel(x.modelId).sourceUrl).toBe(x.sourceUrl);
  });
});

describe("Open Graph copy", () => {
  it("says 'Up to' for upper-bound savings and states the caveat", () => {
    const og = ogCopy(buildSummary({ lines: [frontierBot] }, AS_OF));
    expect(og.prefix).toBe("Up to");
    expect(og.amount).toMatch(/^\$[\d,]+$/);
    expect(og.note).toMatch(/upper bound/i);
  });

  it("does not boast about savings for an already-efficient setup", () => {
    const og = ogCopy(buildSummary({ lines: [line({ currentModelId: "openai/gpt-6-luna", task: "classification",
      quality: "cheapest", requestsPerMonth: 3000, inputTokens: 300, outputTokens: 20 })] }, AS_OF));
    expect(og.efficient).toBe(true);
    expect(og.amount).toBe("Already efficient");
    expect(og.prefix).toBe("");
  });

  it("shows cents for small monthly amounts instead of '$0 to $0'", () => {
    const og = ogCopy(buildSummary({ lines: [line({ currentModelId: "openai/gpt-6-luna", task: "classification",
      quality: "cheapest", requestsPerMonth: 3000, inputTokens: 300, outputTokens: 20 })] }, AS_OF));
    expect(og.detail).not.toContain("$0 to $0");
    expect(og.detail).toMatch(/\$0\.\d\d to \$0\.\d\d per month/);
  });
});
