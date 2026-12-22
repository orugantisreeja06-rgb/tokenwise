import { describe, expect, it } from "vitest";
import { analyzeWorkload } from "@/lib/engine";
import { draftFromIntake, newLineDraft, validateDrafts } from "@/lib/form/draft";
import { validateModelReply } from "@/lib/intake/extract";

const AS_OF = "2026-12-21";

describe("form -> engine flow", () => {
  it("passes typed form values into the cost engine unchanged", () => {
    const v = validateDrafts([
      {
        ...newLineDraft("a"),
        name: "support bot",
        currentModelId: "openai/gpt-6.2-sol", // $2 in / $10 out per 1M
        requestsPerMonth: "40k",
        inputTokens: "3,000",
        outputTokens: "400",
      },
    ]);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const report = analyzeWorkload(v.workload, { asOf: AS_OF });
    // 40,000 x 3,000 = 120M in x $2 = $240; 40,000 x 400 = 16M out x $10 = $160.
    expect(report.currentMonthly).toBeCloseTo(400, 4);
    expect(report.lines[0]?.name).toBe("support bot");
  });

  it("carries percentages, caching flag and provider preference into the result", () => {
    const base = {
      ...newLineDraft("a"),
      currentModelId: "openai/gpt-6.3-astra",
      requestsPerMonth: "1m",
      inputTokens: "4000",
      outputTokens: "300",
      repeatedPrefixPct: "70",
    };
    const v = validateDrafts([base], ["openai"]);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.workload.lines[0]?.repeatedPrefixShare).toBeCloseTo(0.7);
    const report = analyzeWorkload(v.workload, { asOf: AS_OF });
    expect(report.lines[0]?.recommendedModelId.startsWith("openai/")).toBe(true);

    const already = validateDrafts([{ ...base, cachingEnabledToday: true }]);
    if (!already.ok) throw new Error("should validate");
    expect(analyzeWorkload(already.workload, { asOf: AS_OF }).lines[0]?.leverSavings.caching).toBe(0);
  });

  it("takes an AI-extracted line, lets the user complete it, and calculates", () => {
    const reply = JSON.stringify({
      lines: [
        {
          name: "ticket tagging",
          currentModelId: "openai/gpt-6.3-astra",
          requestsPerMonth: 6000000,
          inputTokens: 600,
          outputTokens: null,
          task: "classification",
          quality: "cheapest",
          batchableShare: 1,
          inferred: ["batchableShare", "inputTokens"],
        },
      ],
    });
    const parsed = validateModelReply(reply);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const draft = draftFromIntake(parsed.lines[0]!, "t");

    // Review step: output tokens were not stated, so calculation is blocked...
    expect(validateDrafts([draft]).ok).toBe(false);
    // ...until the user supplies the number.
    const v = validateDrafts([{ ...draft, outputTokens: "20" }]);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const report = analyzeWorkload(v.workload, { asOf: AS_OF });
    expect(report.currentMonthly).toBeGreaterThan(0);
    expect(report.savingsMonthly).toBeGreaterThan(0);
  });
});
