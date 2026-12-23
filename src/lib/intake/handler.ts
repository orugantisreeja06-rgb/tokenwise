import { z } from "zod";
import type { LlmClient } from "./client";
import { extractIntake, type IntakeFailureCode } from "./extract";
import type { GuardResult } from "./guards";
import { MAX_INTAKE_CHARS } from "./prompt";
import type { IntakeLine } from "./schema";

export const MIN_INTAKE_CHARS = 15;

export type IntakeErrorCode =
  | IntakeFailureCode
  | "ai_not_configured"
  | "rate_limited"
  | "daily_cap"
  | "input_invalid";

export type IntakeResponse =
  | { ok: true; source: "llm"; lines: IntakeLine[]; dropped: number }
  | { ok: false; code: IntakeErrorCode; message: string };

export interface IntakeDeps {
  /** null when no API key is configured: the endpoint then says so honestly. */
  client: LlmClient | null;
  /** In-memory (dev) or durable database-backed guard; both may be async. */
  guard: { check(ip: string): GuardResult | Promise<GuardResult> };
  timeoutMs?: number;
}

const bodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(MIN_INTAKE_CHARS, `Describe your workload in at least ${MIN_INTAKE_CHARS} characters`)
    .max(MAX_INTAKE_CHARS, `Keep the description under ${MAX_INTAKE_CHARS} characters`),
});

const STATUS: Record<IntakeErrorCode, number> = {
  ai_not_configured: 503,
  rate_limited: 429,
  daily_cap: 503,
  input_invalid: 400,
  upstream_error: 502,
  timeout: 504,
  invalid_output: 502,
  no_workload: 422,
};

function json(body: IntakeResponse, headers: Record<string, string> = {}): Response {
  const status = body.ok ? 200 : STATUS[body.code];
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}
const err = (code: IntakeErrorCode, message: string, headers?: Record<string, string>) =>
  json({ ok: false, code, message }, headers);

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/**
 * Order matters for cost: cheap checks (shape, length) first, then config,
 * then the guard, and only then the LLM. Nothing reaches the model unless it
 * passed validation, the rate limit and the daily spend cap.
 */
export async function handleIntake(req: Request, deps: IntakeDeps): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return err("input_invalid", "Send a JSON body with a text field.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return err("input_invalid", parsed.error.issues[0]?.message ?? "Invalid input.");
  }

  if (!deps.client) {
    return err(
      "ai_not_configured",
      "AI intake is not switched on for this deployment. Use the form below.",
    );
  }

  const gate = await deps.guard.check(clientIp(req));
  if (!gate.ok) {
    if (gate.code === "rate_limited") {
      return err(
        "rate_limited",
        "Too many requests. Wait a few minutes, or use the form below.",
        gate.retryAfterSec ? { "retry-after": String(gate.retryAfterSec) } : undefined,
      );
    }
    return err(
      "daily_cap",
      "AI intake has reached today's usage limit. The form below still works.",
    );
  }

  const result = await extractIntake(parsed.data.text, deps.client, {
    timeoutMs: deps.timeoutMs,
  });
  if (!result.ok) return err(result.code, result.message);
  return json({ ok: true, source: "llm", lines: result.lines, dropped: result.dropped });
}
