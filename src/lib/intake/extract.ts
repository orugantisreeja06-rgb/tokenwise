
import type { LlmClient } from "./client";
import {
  buildSystemPrompt,
  buildUserMessage,
  MAX_OUTPUT_TOKENS,
} from "./prompt";
import {
  llmLineSchema,
  llmOutputSchema,
  sanitizeModelId,
  type IntakeLine,
} from "./schema";

export type IntakeFailureCode =
  | "upstream_error"
  | "timeout"
  | "invalid_output"
  | "no_workload";

export type ExtractResult =
  | { ok: true; lines: IntakeLine[]; dropped: number }
  | { ok: false; code: IntakeFailureCode; message: string };

export const FAILURE_MESSAGES: Record<IntakeFailureCode, string> = {
  upstream_error:
    "The AI service had a problem. Use the form below instead.",
  timeout:
    "The AI took too long to answer. Use the form below instead.",
  invalid_output:
    "The AI returned something we could not use. Use the form below instead.",
  no_workload:
    "We could not find an LLM workload in that text. Add more detail, or use the form below.",
};

const fail = (code: IntakeFailureCode): ExtractResult => ({
  ok: false,
  code,
  message: FAILURE_MESSAGES[code],
});

/** Extracts the JSON object from a reply that may be wrapped in fences or prose. */
export function parseModelJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("no JSON object");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

/**
 * Turns the model's reply into validated intake lines.
 * Lines that fail validation are dropped, not repaired.
 */
export function validateModelReply(raw: string): ExtractResult {
  let json: unknown;

  try {
    json = parseModelJson(raw);
  } catch {
    return fail("invalid_output");
  }

  const outer = llmOutputSchema.safeParse(json);
  if (!outer.success) return fail("invalid_output");

  const lines: IntakeLine[] = [];
  let dropped = 0;

  for (const candidate of outer.data.lines) {
    const parsed = llmLineSchema.safeParse(candidate);

    if (parsed.success) {
      lines.push(sanitizeModelId(parsed.data));
    } else {
      dropped += 1;
    }
  }

  if (lines.length === 0) {
    return outer.data.lines.length === 0
      ? fail("no_workload")
      : fail("invalid_output");
  }

  return { ok: true, lines, dropped };
}

export interface ExtractOptions {
  timeoutMs?: number;
}

export async function extractIntake(
  text: string,
  client: LlmClient,
  { timeoutMs = 55_000 }: ExtractOptions = {},
): Promise<ExtractResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const reply = await client.complete({
      system: buildSystemPrompt(),
      user: buildUserMessage(text),
      maxTokens: MAX_OUTPUT_TOKENS,
      signal: controller.signal,
    });

    return validateModelReply(reply);
  } catch (error) {
    console.error(
      "[TokenWise] Intake request failed:",
      error instanceof Error ? error.message : String(error),
    );

    return fail(
      controller.signal.aborted ? "timeout" : "upstream_error",
    );
  } finally {
    clearTimeout(timer);
  }
}
