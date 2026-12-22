/** Minimal LLM abstraction so extraction is testable without a network. */
export interface LlmClient {
  complete(args: {
    system: string;
    user: string;
    maxTokens: number;
    signal: AbortSignal;
  }): Promise<string>;
}

export class LlmError extends Error {
  constructor(
    public readonly kind: "upstream_error" | "empty_response",
    message: string,
  ) {
    super(message);
  }
}

/** Model id for the Anthropic API. Cost estimates assume anthropic/claude-haiku-5.5. */
export const INTAKE_API_MODEL = "claude-haiku-5-5";
export const INTAKE_CATALOG_MODEL_ID = "anthropic/claude-haiku-5.5";

/**
 * Real Anthropic Messages API client. Runs on the server only; the key comes
 * from process.env and is never sent to the browser.
 */
export function createAnthropicClient(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): LlmClient {
  return {
    async complete({ system, user, maxTokens, signal }) {
      const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: INTAKE_API_MODEL,
          max_tokens: maxTokens,
          system,
          messages: [{ role: "user", content: user }],
        }),
        signal,
      });
      if (!res.ok) {
        throw new LlmError("upstream_error", `Anthropic API returned ${res.status}`);
      }
      const data = (await res.json()) as {
        content?: { type: string; text?: string }[];
      };
      const text = (data.content ?? [])
        .filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text)
        .join("");
      if (!text.trim()) throw new LlmError("empty_response", "Empty model response");
      return text;
    },
  };
}
