import { createHash } from "node:crypto";
import type { GuardResult } from "@/lib/intake/guards";
import type { LimitStore } from "@/lib/store/types";

export interface Limiter {
  check(ip: string): Promise<GuardResult>;
}

/** Hash the IP so raw addresses are never written to the database. */
export function hashIp(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}|${ip}`).digest("hex").slice(0, 32);
}

export interface LimiterConfig {
  scope: string;
  maxPerWindow: number;
  windowMs: number;
  salt: string;
  now: () => number;
}

/**
 * Durable fixed-window limiter: the counter lives in the shared database, so
 * every serverless instance sees the same count. Fixed windows allow a burst of
 * up to 2x at a window boundary; that is acceptable here and far cheaper than
 * a sliding log.
 */
export function createLimiter(store: LimitStore, c: LimiterConfig): Limiter {
  return {
    async check(ip) {
      const now = c.now();
      const count = await store.hit(`${c.scope}:${hashIp(ip, c.salt)}`, c.windowMs, now);
      if (count > c.maxPerWindow) {
        const windowEnd = (Math.floor(now / c.windowMs) + 1) * c.windowMs;
        return { ok: false, code: "rate_limited", retryAfterSec: Math.max(1, Math.ceil((windowEnd - now) / 1000)) };
      }
      return { ok: true };
    },
  };
}

export interface DurableGuardConfig extends Omit<LimiterConfig, "scope"> {
  dailyBudgetUsd: number;
  costPerCallUsd: number;
}

/**
 * Intake guard backed by the shared store: per-IP rate limit, then an atomic
 * daily spend reservation. Same result shape as the Phase 4 in-memory guard.
 * Spend is only reserved for requests that passed the rate limit.
 */
export function createDurableGuard(store: LimitStore, c: DurableGuardConfig): Limiter {
  const limiter = createLimiter(store, { ...c, scope: "intake" });
  return {
    async check(ip) {
      const gate = await limiter.check(ip);
      if (!gate.ok) return gate;
      const day = new Date(c.now()).toISOString().slice(0, 10);
      const ok = await store.reserveSpend(day, c.costPerCallUsd, c.dailyBudgetUsd);
      return ok ? { ok: true } : { ok: false, code: "daily_cap" };
    },
  };
}
