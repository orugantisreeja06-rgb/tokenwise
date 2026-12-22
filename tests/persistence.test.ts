import { describe, expect, it } from "vitest";
import { newLineDraft } from "@/lib/form/draft";
import {
  STORAGE_KEY,
  clearFormState,
  loadFormState,
  saveFormState,
  type FormState,
  type StorageLike,
} from "@/lib/form/persistence";

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const sample = (): FormState => ({
  lines: [
    {
      ...newLineDraft("one"),
      name: "support bot",
      currentModelId: "openai/gpt-6.3-astra",
      requestsPerMonth: "40k",
      inferred: ["inputTokens"],
    },
  ],
  intakeText: "we run a support bot",
  allowedProviders: ["openai", "anthropic"],
});

describe("form persistence", () => {
  it("restores exactly what was saved, including inferred flags (a 'reload')", () => {
    const store = memoryStorage();
    expect(saveFormState(store, sample())).toBe(true);
    expect(loadFormState(store)).toEqual(sample());
  });

  it("starts clean when nothing is saved or storage is unavailable", () => {
    expect(loadFormState(memoryStorage())).toBeNull();
    expect(loadFormState(null)).toBeNull();
    expect(saveFormState(null, sample())).toBe(false);
  });

  it("ignores corrupt JSON, other versions and tampered values", () => {
    const bad = [
      "{not json",
      JSON.stringify({ version: 99, lines: sample().lines }),
      JSON.stringify({ version: 1, lines: [{ ...sample().lines[0], task: "poetry" }] }),
      JSON.stringify({ version: 1, lines: [] }),
      JSON.stringify({ version: 1, lines: sample().lines, allowedProviders: ["evilcorp"] }),
    ];
    for (const raw of bad) {
      expect(loadFormState(memoryStorage({ [STORAGE_KEY]: raw }))).toBeNull();
    }
  });

  it("never throws when storage is full or blocked", () => {
    const full: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(saveFormState(full, sample())).toBe(false);
    expect(loadFormState(full)).toBeNull();
    expect(() => clearFormState(full)).not.toThrow();
  });

  it("clears saved state", () => {
    const store = memoryStorage();
    saveFormState(store, sample());
    clearFormState(store);
    expect(loadFormState(store)).toBeNull();
  });
});
