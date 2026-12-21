import { z } from "zod";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";

/** Upper bounds keep absurd inputs from producing meaningless or overflowing math. */
export const LIMITS = {
  maxRequestsPerMonth: 10_000_000_000,
  maxTokensPerRequest: 2_000_000,
  maxLines: 12,
  maxNameLength: 80,
} as const;

const modelIds = MODEL_CATALOG.map((m) => m.id) as [string, ...string[]];

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  name: z
    .string()
    .trim()
    .max(LIMITS.maxNameLength, `Keep the name under ${LIMITS.maxNameLength} characters`)
    .default(""),
  currentModelId: z.enum(modelIds, { message: "Pick a model from the list" }),
  requestsPerMonth: z
    .number({ message: "Enter a number of requests" })
    .int("Requests must be a whole number")
    .min(0, "Requests cannot be negative")
    .max(LIMITS.maxRequestsPerMonth, "That is more requests than we can estimate"),
  inputTokens: z
    .number({ message: "Enter average input tokens" })
    .int("Tokens must be a whole number")
    .min(0, "Tokens cannot be negative")
    .max(LIMITS.maxTokensPerRequest),
  outputTokens: z
    .number({ message: "Enter average output tokens" })
    .int("Tokens must be a whole number")
    .min(0, "Tokens cannot be negative")
    .max(LIMITS.maxTokensPerRequest),
  task: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  /** Share (0-1) of input that is a repeated prefix. */
  repeatedPrefixShare: z.number().min(0, "Must be 0-100%").max(1, "Must be 0-100%"),
  /** Share (0-1) of requests that can wait up to 24 hours. */
  batchableShare: z.number().min(0, "Must be 0-100%").max(1, "Must be 0-100%"),
  /** True if the user already benefits from prompt caching today. */
  cachingEnabledToday: z.boolean().default(false),
});
export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadSchema = z.object({
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line")
    .max(LIMITS.maxLines, `At most ${LIMITS.maxLines} lines`),
  /** Optional provider allow-list for recommendations ("preferred providers"). */
  allowedProviders: z
    .array(z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]))
    .optional(),
});
export type Workload = z.infer<typeof workloadSchema>;
