import { z } from "zod";
import { LIMITS } from "@/lib/schemas/workload";
import { lineDraftSchema, type LineDraft } from "./draft";
import type { ProviderId } from "@/lib/pricing/types";

export const STORAGE_KEY = "tokenwise:form:v1";
const VERSION = 1;

/** The subset of the Storage API we use, so tests can pass a fake. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface FormState {
  lines: LineDraft[];
  intakeText: string;
  allowedProviders: ProviderId[];
}

const providerSchema = z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]);

const savedSchema = z.object({
  version: z.literal(VERSION),
  lines: z.array(lineDraftSchema).min(1).max(LIMITS.maxLines),
  intakeText: z.string().max(5000).default(""),
  allowedProviders: z.array(providerSchema).default([]),
});

/**
 * Loads saved form state. Anything wrong (no storage, corrupt JSON, old
 * version, tampered values) yields null so the form starts clean instead of
 * crashing or loading garbage into the engine.
 */
export function loadFormState(storage: StorageLike | null): FormState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = savedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const { lines, intakeText, allowedProviders } = parsed.data;
    return { lines, intakeText, allowedProviders };
  } catch {
    return null;
  }
}

/** Returns false (never throws) if storage is full, blocked or unavailable. */
export function saveFormState(storage: StorageLike | null, state: FormState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...state }));
    return true;
  } catch {
    return false;
  }
}

export function clearFormState(storage: StorageLike | null): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}
