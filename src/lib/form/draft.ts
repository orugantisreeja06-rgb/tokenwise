import { z } from "zod";
import type { IntakeField, IntakeLine } from "@/lib/intake/schema";
import {
  workloadLineSchema,
  workloadSchema,
  type Workload,
  type WorkloadLine,
} from "@/lib/schemas/workload";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type QualityRequirement,
  type TaskType,
} from "@/lib/tiers/tiers";
import type { ProviderId } from "@/lib/pricing/types";

/**
 * What the form edits. Numbers are strings so a field can be empty or half
 * typed; shares are percentages (0-100) because that is how people think.
 * `inferred` lists fields the AI guessed that the user has not yet touched.
 */
export interface LineDraft {
  id: string;
  name: string;
  currentModelId: string;
  requestsPerMonth: string;
  inputTokens: string;
  outputTokens: string;
  task: TaskType;
  quality: QualityRequirement;
  repeatedPrefixPct: string;
  batchablePct: string;
  cachingEnabledToday: boolean;
  inferred: IntakeField[];
}

export type FieldKey = keyof Omit<WorkloadLine, "id" | "name" | "cachingEnabledToday"> | "name";
export type LineErrors = Partial<Record<FieldKey, string>>;

export function newLineDraft(id: string): LineDraft {
  return {
    id,
    name: "",
    currentModelId: "",
    requestsPerMonth: "",
    inputTokens: "",
    outputTokens: "",
    task: "chat",
    quality: "good-enough",
    repeatedPrefixPct: "0",
    batchablePct: "0",
    cachingEnabledToday: false,
    inferred: [],
  };
}

/** Accepts "40000", "40,000", "40k", "1.5m". Returns NaN if unreadable, undefined if empty. */
export function parseCount(input: string): number | undefined {
  const s = input.trim().replace(/[,_\s]/g, "").toLowerCase();
  if (s === "") return undefined;
  const m = /^(\d+(?:\.\d+)?)([km])?$/.exec(s);
  if (!m) return Number.NaN;
  const base = Number(m[1]);
  const mult = m[2] === "k" ? 1_000 : m[2] === "m" ? 1_000_000 : 1;
  return Math.round(base * mult * 1e6) / 1e6;
}

function parsePct(input: string): number | undefined {
  const s = input.trim().replace("%", "");
  if (s === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n / 100 : Number.NaN;
}

export type LineValidation =
  | { ok: true; line: WorkloadLine }
  | { ok: false; errors: LineErrors };

/** Validates one draft against the SAME schema the engine uses. */
export function validateDraft(d: LineDraft): LineValidation {
  const candidate = {
    id: d.id,
    name: d.name,
    currentModelId: d.currentModelId,
    requestsPerMonth: parseCount(d.requestsPerMonth),
    inputTokens: parseCount(d.inputTokens),
    outputTokens: parseCount(d.outputTokens),
    task: d.task,
    quality: d.quality,
    repeatedPrefixShare: parsePct(d.repeatedPrefixPct),
    batchableShare: parsePct(d.batchablePct),
    cachingEnabledToday: d.cachingEnabledToday,
  };
  const parsed = workloadLineSchema.safeParse(candidate);
  if (parsed.success) return { ok: true, line: parsed.data };

  const errors: LineErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as FieldKey | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

export type WorkloadValidation =
  | { ok: true; workload: Workload }
  | { ok: false; errors: Record<string, LineErrors>; formError?: string };

export function validateDrafts(
  drafts: LineDraft[],
  allowedProviders?: ProviderId[],
): WorkloadValidation {
  const errors: Record<string, LineErrors> = {};
  const lines: WorkloadLine[] = [];
  for (const d of drafts) {
    const v = validateDraft(d);
    if (v.ok) lines.push(v.line);
    else errors[d.id] = v.errors;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const whole = workloadSchema.safeParse({
    lines,
    allowedProviders: allowedProviders?.length ? allowedProviders : undefined,
  });
  if (!whole.success) {
    return { ok: false, errors: {}, formError: whole.error.issues[0]?.message ?? "Invalid workload" };
  }
  return { ok: true, workload: whole.data };
}

/**
 * Maps one AI-extracted line onto a draft. Values the AI could not determine
 * stay blank (numbers) or take a default that is FLAGGED as inferred, so the
 * user always sees what was assumed on their behalf.
 */
export function draftFromIntake(line: IntakeLine, id: string): LineDraft {
  const d = newLineDraft(id);
  const inferred = new Set<IntakeField>(line.inferred);

  d.name = line.name;
  if (line.currentModelId) d.currentModelId = line.currentModelId;
  if (line.requestsPerMonth !== null) d.requestsPerMonth = String(line.requestsPerMonth);
  if (line.inputTokens !== null) d.inputTokens = String(line.inputTokens);
  if (line.outputTokens !== null) d.outputTokens = String(line.outputTokens);

  if (line.task) d.task = line.task;
  else inferred.add("task");
  if (line.quality) d.quality = line.quality;
  else inferred.add("quality");
  if (line.repeatedPrefixShare !== null) {
    d.repeatedPrefixPct = String(Math.round(line.repeatedPrefixShare * 100));
  } else inferred.add("repeatedPrefixShare");
  if (line.batchableShare !== null) {
    d.batchablePct = String(Math.round(line.batchableShare * 100));
  } else inferred.add("batchableShare");

  d.inferred = [...inferred];
  return d;
}

/** A form that is still the single untouched blank line. */
export function isPristine(drafts: LineDraft[]): boolean {
  const only = drafts[0];
  if (drafts.length !== 1 || !only) return false;
  const blank = newLineDraft(only.id);
  return JSON.stringify({ ...only, inferred: [] }) === JSON.stringify(blank);
}

/** Zod schema used to validate saved drafts coming back from localStorage. */
export const lineDraftSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(200),
  currentModelId: z.string().max(100),
  requestsPerMonth: z.string().max(40),
  inputTokens: z.string().max(40),
  outputTokens: z.string().max(40),
  task: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z.string().max(20),
  batchablePct: z.string().max(20),
  cachingEnabledToday: z.boolean(),
  inferred: z.array(z.string()).max(12).transform((a) => a as IntakeField[]),
});
