import { createAnthropicClient } from "@/lib/intake/client";
import { handleIntake } from "@/lib/intake/handler";
import {
  createGuard,
  resolveDailyBudget,
  worstCaseCallCostUsd,
} from "@/lib/intake/guards";

export const runtime = "nodejs";

const apiKey = process.env.ANTHROPIC_API_KEY;

const guard = createGuard({
  maxPerWindow: 6,
  windowMs: 10 * 60 * 1000,
  dailyBudgetUsd: resolveDailyBudget(process.env.INTAKE_DAILY_BUDGET_USD),
  costPerCallUsd: worstCaseCallCostUsd(new Date().toISOString().slice(0, 10)),
  now: Date.now,
});

const client = apiKey ? createAnthropicClient(apiKey) : null;

export async function POST(req: Request): Promise<Response> {
  return handleIntake(req, { client, guard });
}
