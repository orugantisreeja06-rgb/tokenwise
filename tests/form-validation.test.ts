import { describe, expect, it } from "vitest";
import {
  draftFromIntake,
  isPristine,
  newLineDraft,
  parseCount,
  validateDraft,
  validateDrafts,
  type LineDraft,
} from "@/lib/form/draft";
import { llmLineSchema } from "@/lib/intake/schema";

function filled(over: Partial<LineDraft> = {}): LineDraft {
  return {
    ...newLineDraft("a"),
    currentModelId: "openai/gpt-6.2-sol",
    requestsPerMonth: "40000",
    inputTokens: "3000",
    outputTokens: "400",
    ...over,
  };
}

describe("form number parsing", () => {
  it("understands commas, k and m suffixes, and empty or invalid input", () => {
    expect(parseCount("40,000")).toBe(40000);
    expect(parseCount("40k")).toBe(40000);
    expect(parseCount(" 1.5M ")).toBe(1_500_000);
    expect(parseCount("")).toBeUndefined();
    expect(parseCount("lots")).toBeNaN();
    expect(parseCount("-5")).toBeNaN();
  });
});

describe("form validation", () => {
  it("passes a complete line and converts percentages to fractions", () => {
    const v = validateDraft(filled({ repeatedPrefixPct: "70", batchablePct: "25" }));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.line.repeatedPrefixShare).toBeCloseTo(0.7);
    expect(v.line.batchableShare).toBeCloseTo(0.25);
    expect(v.line.requestsPerMonth).toBe(40000);
  });

  it("gives a clear message per missing or bad field", () => {
    const v = validateDraft(
      newLineDraft("a"), // everything blank
    );
    expect(v.ok).toBe(false);
    if (v.ok) return;
    expect(v.errors.currentModelId).toBe("Pick a model from the list");
    expect(v.errors.requestsPerMonth).toBe("Enter a number of requests");
    expect(v.errors.inputTokens).toBe("Enter average input tokens");
    expect(v.errors.outputTokens).toBe("Enter average output tokens");
  });

  it("flags percentages outside 0-100 and fractional token counts", () => {
    const v = validateDraft(filled({ repeatedPrefixPct: "140", inputTokens: "10.5" }));
    expect(v.ok).toBe(false);
    if (v.ok) return;
    expect(v.errors.repeatedPrefixShare).toBe("Must be 0-100%");
    expect(v.errors.inputTokens).toBe("Tokens must be a whole number");
  });

  it("validates every line and reports errors against the right line id", () => {
    const v = validateDrafts([filled({ id: "good" }), filled({ id: "bad", requestsPerMonth: "x" })]);
    expect(v.ok).toBe(false);
    if (v.ok) return;
    expect(Object.keys(v.errors)).toEqual(["bad"]);
  });

  it("detects an untouched blank form", () => {
    expect(isPristine([newLineDraft("a")])).toBe(true);
    expect(isPristine([filled()])).toBe(false);
    expect(isPristine([newLineDraft("a"), newLineDraft("b")])).toBe(false);
  });
});

describe("AI intake -> form draft", () => {
  it("fills stated values, leaves unknown numbers blank and flags assumed defaults", () => {
    const line = llmLineSchema.parse({
      name: "support bot",
      currentModelId: "openai/gpt-6.3-astra",
      requestsPerMonth: 40000,
      inputTokens: 3000,
      repeatedPrefixShare: 0.7,
      inferred: ["inputTokens", "repeatedPrefixShare"],
    });
    const d = draftFromIntake(line, "x");
    expect(d.requestsPerMonth).toBe("40000");
    expect(d.outputTokens).toBe(""); // not stated, not guessed: user must fill it
    expect(d.repeatedPrefixPct).toBe("70");
    expect(d.inferred).toEqual(expect.arrayContaining(["inputTokens", "repeatedPrefixShare"]));
    // task / quality / batch were null: defaults applied AND flagged
    expect(d.inferred).toEqual(expect.arrayContaining(["task", "quality", "batchableShare"]));
    expect(d.inferred).not.toContain("requestsPerMonth");
    // an AI draft with a blank field cannot be calculated until the user fixes it
    const v = validateDraft(d);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors.outputTokens).toBeTruthy();
  });
});
