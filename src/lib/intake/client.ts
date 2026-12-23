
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
    this.name = "LlmError";
  }
}

export const INTAKE_API_MODEL = "gemini-helium";
export const INTAKE_CATALOG_MODEL_ID = "google/gemini-helium";

const MAX_ATTEMPTS = 3;
const RETRY_DELAYS = [1000, 2000];

const RETRYABLE_STATUS_CODES = new Set([
  408, 429, 500, 502, 503, 504, 529,
]);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Server-side Gemini API client with automatic retries. */
export function createGeminiClient(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): LlmClient {
  return {
    async complete({ system, user, maxTokens, signal }) {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (signal.aborted) {
          throw new LlmError("upstream_error", "Request aborted");
        }

        let response: Response;

        try {
          response = await fetchImpl(
            `https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_API_MODEL}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify({
                systemInstruction: {
                  parts: [{ text: system }],
                },
                contents: [
                  {
                    role: "user",
                    parts: [{ text: user }],
                  },
                ],
                generationConfig: {
                  maxOutputTokens: maxTokens,
                  responseMimeType: "application/json",
                },
              }),
              signal,
            },
          );
        } catch (error) {
          if (signal.aborted) {
            throw new LlmError(
              "upstream_error",
              "Request aborted",
            );
          }

          console.error(
            `[TokenWise] Gemini network error (attempt ${attempt}/${MAX_ATTEMPTS}):`,
            error instanceof Error ? error.message : String(error),
          );

          if (attempt === MAX_ATTEMPTS) {
            throw new LlmError(
              "upstream_error",
              "Could not connect to Gemini API",
            );
          }

          await wait(RETRY_DELAYS[attempt - 1] ?? 2000);
          continue;
        }

        if (!response.ok) {
          const errorDetails = await response.text();

          console.error(
            `[TokenWise] Gemini API error (${response.status}), attempt ${attempt}/${MAX_ATTEMPTS}:`,
            errorDetails.slice(0, 1000),
          );

          if (
            RETRYABLE_STATUS_CODES.has(response.status) &&
            attempt < MAX_ATTEMPTS
          ) {
            await wait(RETRY_DELAYS[attempt - 1] ?? 2000);
            continue;
          }

          throw new LlmError(
            "upstream_error",
            `Gemini API returned ${response.status}`,
          );
        }

        let data: {
          candidates?: {
            content?: {
              parts?: { text?: string }[];
            };
          }[];
        };

        try {
          data = await response.json();
        } catch (error) {
          console.error(
            "[TokenWise] Could not parse Gemini response:",
            error instanceof Error ? error.message : String(error),
          );

          throw new LlmError(
            "upstream_error",
            "Invalid Gemini API response",
          );
        }

        const responseText = (
          data.candidates?.[0]?.content?.parts ?? []
        )
          .map((part) => part.text ?? "")
          .join("");

        if (!responseText.trim()) {
          console.error(
            "[TokenWise] Gemini returned no text:",
            JSON.stringify(data).slice(0, 1000),
          );

          throw new LlmError(
            "empty_response",
            "Empty model response",
          );
        }

        return responseText;
      }

      throw new LlmError(
        "upstream_error",
        "Gemini request failed after retries",
      );
    },
  };
}
