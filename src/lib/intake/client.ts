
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
export const INTAKE_FALLBACK_MODEL = "gemini-3.1-flash-lite";
export const INTAKE_CATALOG_MODEL_ID = "google/gemini-helium";

const MODELS = [INTAKE_API_MODEL, INTAKE_FALLBACK_MODEL];

const MAX_ATTEMPTS = 2;
const ATTEMPT_TIMEOUT_MS = 12_000;
const RETRY_DELAYS = [750];

const RETRYABLE_STATUS_CODES = new Set([
  408, 429, 500, 502, 503, 504, 529,
]);

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Request aborted"));
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Server-side Gemini API client with bounded retries and model fallback. */
export function createGeminiClient(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): LlmClient {
  return {
    async complete({ system, user, maxTokens, signal }) {
      let lastError: LlmError = new LlmError(
        "upstream_error",
        "Gemini request failed",
      );

      for (const model of MODELS) {
        console.info(`[TokenWise] Trying intake model: ${model}`);

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          if (signal.aborted) {
            throw new LlmError("upstream_error", "Request aborted");
          }

          const attemptController = new AbortController();

          const abortFromParent = () => attemptController.abort();

          signal.addEventListener("abort", abortFromParent, {
            once: true,
          });

          const timer = setTimeout(
            () => attemptController.abort(),
            ATTEMPT_TIMEOUT_MS,
          );

          try {
            const response = await fetchImpl(
              `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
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
                signal: attemptController.signal,
              },
            );

            if (!response.ok) {
              const errorDetails = await response.text();

              console.error(
                `[TokenWise] ${model} API error (${response.status}), attempt ${attempt}/${MAX_ATTEMPTS}:`,
                errorDetails.slice(0, 500),
              );

              lastError = new LlmError(
                "upstream_error",
                `Gemini API returned ${response.status}`,
              );

              if (
                response.status === 401 ||
                response.status === 403
              ) {
                throw lastError;
              }

              if (
                RETRYABLE_STATUS_CODES.has(response.status) &&
                attempt < MAX_ATTEMPTS
              ) {
                await wait(RETRY_DELAYS[attempt - 1] ?? 750, signal);
                continue;
              }

              break;
            }

            const data = await response.json() as {
              candidates?: {
                finishReason?: string;
                content?: {
                  parts?: { text?: string }[];
                };
              }[];
              promptFeedback?: {
                blockReason?: string;
              };
            };

            const candidate = data.candidates?.[0];
            const finishReason = candidate?.finishReason ?? "unknown";

            const responseText = (
              candidate?.content?.parts ?? []
            )
              .map((part) => part.text ?? "")
              .join("");

            console.info(
              `[TokenWise Debug] ${model}: finishReason=${finishReason}, responseLength=${responseText.length}`,
            );

            if (!responseText.trim()) {
              console.warn(
                `[TokenWise] ${model} returned no usable text.`,
                {
                  finishReason,
                  blockReason: data.promptFeedback?.blockReason ?? "none",
                },
              );

              lastError = new LlmError(
                "empty_response",
                "Empty model response",
              );

              break;
            }

            if (finishReason === "MAX_TOKENS") {
              console.warn(
                `[TokenWise] ${model} reached MAX_TOKENS. Trying fallback if available.`,
              );

              lastError = new LlmError(
                "empty_response",
                "Gemini response reached the output token limit",
              );

              break;
            }

            if (
              candidate?.finishReason &&
              finishReason !== "STOP"
            ) {
              console.warn(
                `[TokenWise] ${model} did not complete normally: ${finishReason}`,
              );

              lastError = new LlmError(
                "empty_response",
                `Gemini response was incomplete: ${finishReason}`,
              );

              break;
            }

            console.info(
              `[TokenWise] ${model} returned a completed response.`,
            );

            return responseText;
          } catch (error) {
            if (signal.aborted) {
              throw new LlmError(
                "upstream_error",
                "Request aborted",
              );
            }

            if (error instanceof LlmError) {
              throw error;
            }

            const attemptTimedOut = attemptController.signal.aborted;

            lastError = new LlmError(
              "upstream_error",
              attemptTimedOut
                ? "Gemini attempt timed out"
                : "Could not connect to Gemini API",
            );

            console.error(
              `[TokenWise] ${model} ${
                attemptTimedOut ? "timed out" : "request failed"
              } (attempt ${attempt}/${MAX_ATTEMPTS}):`,
              error instanceof Error ? error.message : String(error),
            );

            if (attempt < MAX_ATTEMPTS) {
              await wait(RETRY_DELAYS[attempt - 1] ?? 750, signal);
              continue;
            }

            break;
          } finally {
            clearTimeout(timer);
            signal.removeEventListener("abort", abortFromParent);
          }
        }

        console.warn(
          `[TokenWise] ${model} failed. ${
            model === INTAKE_API_MODEL
              ? "Trying fallback model."
              : "No more fallback models available."
          }`,
        );
      }

      throw lastError;
    },
  };
}
