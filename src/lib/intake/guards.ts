import { getModel } from "@/lib/pricing/catalog";
import { resolvePrice } from "@/lib/pricing/resolve";
import { INTAKE_CATALOG_MODEL_ID } from "./client";
import {
  buildSystemPrompt,
  MAX_INTAKE_CHARS,
  MAX_OUTPUT_TOKENS,
} from "./prompt";

/** Hard ceiling from the brief: no visitor may run up more than $5/day. */
export const ABSOLUTE_DAILY_CEILING_USD = 5;
export const DEFAULT_DAILY_BUDGET_USD = 2;

/**
 * Worst-case cost of ONE intake call, from the catalog price of the model we
 * call. Input is bounded by the system prompt plus the max user text, using a
 * deliberately pessimistic 3 characters per token; output by max_tokens.
 */
export function worstCaseCallCostUsd(asOf: string): number {
  const price = resolvePrice(getModel(INTAKE_CATALOG_MODEL_ID), asOf);
  const inputTokens = Math.ceil((buildSystemPrompt().length + MAX_INTAKE_CHARS + 200) / 3);
  return (
    (inputTokens * price.inputPerM + MAX_OUTPUT_TOKENS * price.outputPerM) / 1e6
  );
}

export function resolveDailyBudget(raw: string | undefined): number {
  const n = raw === undefined || raw === "" ? DEFAULT_DAILY_BUDGET_USD : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAILY_BUDGET_USD;
  return Math.min(n, ABSOLUTE_DAILY_CEILING_USD);
}

export type GuardResult =
  | { ok: true }
  | { ok: false; code: "rate_limited" | "daily_cap"; retryAfterSec?: number };

export interface GuardConfig {
  maxPerWindow: number;
  windowMs: number;
  dailyBudgetUsd: number;
  costPerCallUsd: number;
  now: () => number;
}

/**
 * Per-IP sliding-window rate limit plus a daily estimated-spend cap.
 *
 * LIMITATION (documented in ARCHITECTURE.md later): state lives in process
 * memory. On serverless each instance has its own counters, so this is a
 * best-effort first line. The cap is still bounded per instance; a durable
 * shared counter (Redis/Postgres) is the Phase 5 hardening step.
 */
export function createGuard(config: GuardConfig) {
  const hits = new Map<string, number[]>();
  let day = "";
  let spent = 0;

  return {
    check(ip: string): GuardResult {
      const now = config.now();
      const today = new Date(now).toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        spent = 0;
      }
      if (spent + config.costPerCallUsd > config.dailyBudgetUsd) {
        return { ok: false, code: "daily_cap" };
      }
      const recent = (hits.get(ip) ?? []).filter((t) => now - t < config.windowMs);
      if (recent.length >= config.maxPerWindow) {
        const oldest = recent[0] ?? now;
        return {
          ok: false,
          code: "rate_limited",
          retryAfterSec: Math.ceil((oldest + config.windowMs - now) / 1000),
        };
      }
      recent.push(now);
      hits.set(ip, recent);
      spent += config.costPerCallUsd;
      return { ok: true };
    },
    spentToday: () => spent,
  };
}
export type Guard = ReturnType<typeof createGuard>;
