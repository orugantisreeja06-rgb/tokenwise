import { describe, expect, it } from "vitest";
import { workloadLineSchema, workloadSchema } from "@/lib/schemas/workload";
import { line } from "./helpers";

describe("workload validation", () => {
  it("accepts a well-formed line", () => {
    expect(workloadLineSchema.safeParse(line()).success).toBe(true);
  });

  it("rejects negative, fractional and non-numeric volumes", () => {
    expect(workloadLineSchema.safeParse(line({ requestsPerMonth: -1 })).success).toBe(false);
    expect(workloadLineSchema.safeParse(line({ inputTokens: 10.5 })).success).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...line(), outputTokens: "lots" }).success,
    ).toBe(false);
  });

  it("rejects shares outside 0-1 and unknown models or task types", () => {
    expect(workloadLineSchema.safeParse(line({ repeatedPrefixShare: 1.2 })).success).toBe(false);
    expect(workloadLineSchema.safeParse(line({ batchableShare: -0.1 })).success).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...line(), currentModelId: "openai/gpt-2" }).success,
    ).toBe(false);
    expect(workloadLineSchema.safeParse({ ...line(), task: "poetry" }).success).toBe(false);
  });

  it("requires at least one and at most twelve lines", () => {
    expect(workloadSchema.safeParse({ lines: [] }).success).toBe(false);
    const many = Array.from({ length: 13 }, (_, i) => line({ id: `l${i}` }));
    expect(workloadSchema.safeParse({ lines: many }).success).toBe(false);
  });
});
