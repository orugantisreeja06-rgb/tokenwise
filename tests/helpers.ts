import type { WorkloadLine } from "@/lib/schemas/workload";

export const AS_OF = "2026-12-21";

export function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "l1",
    name: "test line",
    currentModelId: "openai/gpt-6.2-sol",
    requestsPerMonth: 1000,
    inputTokens: 1000,
    outputTokens: 500,
    task: "chat",
    quality: "good-enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    cachingEnabledToday: false,
    ...overrides,
  };
}
