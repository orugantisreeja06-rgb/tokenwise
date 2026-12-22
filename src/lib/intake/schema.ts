import { z } from "zod";
import { findModel } from "@/lib/pricing/catalog";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";
import { LIMITS } from "@/lib/schemas/workload";

/** Fields the model may flag as inferred (guessed rather than stated). */
export const INTAKE_FIELDS = [
  "currentModelId",
  "requestsPerMonth",
  "inputTokens",
  "outputTokens",
  "task",
  "quality",
  "repeatedPrefixShare",
  "batchableShare",
] as const;
export type IntakeField = (typeof INTAKE_FIELDS)[number];

/** Round to a whole number first: models sometimes emit 3500.0 or 3499.7. */
const count = (max: number) =>
  z
    .number()
    .finite()
    .transform((n) => Math.round(n))
    .pipe(z.number().int().min(0).max(max))
    .nullable();

const share = z.number().finite().min(0).max(1).nullable();

/**
 * One workload line as the LLM must return it. `null` means "not stated and
 * not safely inferable": the user fills it in. Unknown keys are dropped.
 */
export const llmLineSchema = z.object({
  name: z.string().trim().max(LIMITS.maxNameLength).catch("").default(""),
  currentModelId: z.string().nullable().default(null),
  requestsPerMonth: count(LIMITS.maxRequestsPerMonth).default(null),
  inputTokens: count(LIMITS.maxTokensPerRequest).default(null),
  outputTokens: count(LIMITS.maxTokensPerRequest).default(null),
  task: z.enum(TASK_TYPES).nullable().default(null),
  quality: z.enum(QUALITY_REQUIREMENTS).nullable().default(null),
  repeatedPrefixShare: share.default(null),
  batchableShare: share.default(null),
  /** Anything outside INTAKE_FIELDS is silently discarded. */
  inferred: z
    .array(z.string())
    .default([])
    .transform((a) => a.filter((f): f is IntakeField => (INTAKE_FIELDS as readonly string[]).includes(f))),
});
export type IntakeLine = z.infer<typeof llmLineSchema>;

export const llmOutputSchema = z.object({
  lines: z.array(z.unknown()).max(LIMITS.maxLines),
});

/**
 * An id the model invents (or a retired model) must never reach the engine.
 * Unknown ids become null so the user picks one; the line is kept.
 */
export function sanitizeModelId(line: IntakeLine): IntakeLine {
  if (line.currentModelId !== null && !findModel(line.currentModelId)) {
    return {
      ...line,
      currentModelId: null,
      inferred: line.inferred.filter((f) => f !== "currentModelId"),
    };
  }
  return line;
}
