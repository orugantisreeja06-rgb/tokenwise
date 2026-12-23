import { createPgClient } from "@/lib/db/pg";
import { createResendSender, type EmailSender } from "@/lib/email/sender";
import { createAnthropicClient, type LlmClient } from "@/lib/intake/client";
import {
  createGuard,
  type GuardResult,
  resolveDailyBudget,
  worstCaseCallCostUsd,
} from "@/lib/intake/guards";
import { createDurableGuard, createLimiter, type Limiter } from "@/lib/limits/limiter";
import { createMemoryStores } from "@/lib/store/memory";
import { createPgStores } from "@/lib/store/postgres";
import type { Stores } from "@/lib/store/types";

export interface AppContext {
  /** null when no database is configured and ephemeral storage was not opted into. */
  stores: Stores | null;
  email: EmailSender | null;
  llm: LlmClient | null;
  intakeGuard: { check(ip: string): GuardResult | Promise<GuardResult> };
  reportLimiter: Limiter | null;
  leadLimiter: Limiter | null;
  /** Public base URL used in emails and absolute links. */
  appUrl: string;
}

function build(): AppContext {
  const env = process.env;
  const now = Date.now;
  const salt = env.RATE_LIMIT_SALT ?? "tokenwise";

  let stores: Stores | null = null;
  if (env.DATABASE_URL) {
    stores = createPgStores(createPgClient(env.DATABASE_URL));
  } else if (env.NODE_ENV !== "production" || env.ALLOW_MEMORY_STORE === "1") {
    // Development/demo only: not durable and not shared between instances.
    stores = createMemoryStores();
  }

  const costPerCallUsd = worstCaseCallCostUsd(new Date().toISOString().slice(0, 10));
  const dailyBudgetUsd = resolveDailyBudget(env.INTAKE_DAILY_BUDGET_USD);
  const intakeGuard =
    stores?.durable
      ? createDurableGuard(stores.limits, {
          maxPerWindow: 6, windowMs: 10 * 60_000, dailyBudgetUsd, costPerCallUsd, salt, now,
        })
      : createGuard({
          maxPerWindow: 6, windowMs: 10 * 60_000, dailyBudgetUsd, costPerCallUsd, now,
        });

  return {
    stores,
    email:
      env.RESEND_API_KEY && env.EMAIL_FROM
        ? createResendSender(env.RESEND_API_KEY, env.EMAIL_FROM)
        : null,
    llm: env.ANTHROPIC_API_KEY ? createAnthropicClient(env.ANTHROPIC_API_KEY) : null,
    intakeGuard,
    reportLimiter: stores
      ? createLimiter(stores.limits, { scope: "report", maxPerWindow: 20, windowMs: 60 * 60_000, salt, now })
      : null,
    leadLimiter: stores
      ? createLimiter(stores.limits, { scope: "lead", maxPerWindow: 5, windowMs: 60 * 60_000, salt, now })
      : null,
    appUrl: (env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  };
}

const g = globalThis as unknown as { __tokenwiseCtx?: AppContext };

/** One context per server process; survives dev hot reloads so memory stores keep data. */
export function getContext(): AppContext {
  return (g.__tokenwiseCtx ??= build());
}
