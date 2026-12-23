"use client";

import { useState } from "react";
import type { IntakeResponse } from "@/lib/intake/handler";
import type { IntakeLine } from "@/lib/intake/schema";

const MAX_CHARS = 1500;
const CLIENT_TIMEOUT_MS = 70_000;
const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; count: number; dropped: number }
  | { kind: "error"; message: string };

interface Props {
  text: string;
  onTextChange: (text: string) => void;
  onExtracted: (lines: IntakeLine[]) => void;
}

export function PlainEnglishIntake({ text, onTextChange, onExtracted }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const loading = status.kind === "loading";

  async function run() {
    setStatus({ kind: "loading" });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      const data = (await res.json()) as IntakeResponse;
      if (data.ok) {
        onExtracted(data.lines);
        setStatus({ kind: "success", count: data.lines.length, dropped: data.dropped });
      } else {
        setStatus({ kind: "error", message: data.message });
      }
    } catch {
      setStatus({
        kind: "error",
        message: "We could not reach the AI service. Fill in the form below instead.",
      });
    } finally {
      clearTimeout(timer);
    }
  }

  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6"
    >
      <h2 id="intake-heading" className="text-lg font-semibold">
        Describe it in your own words
      </h2>
      <p className="mt-1 text-sm text-muted">
        Optional. An AI model turns your description into the fields below. Nothing is
        calculated until you have reviewed them. You can always fill the form in by hand.
      </p>

      <label htmlFor="intake-text" className="mt-4 block text-sm font-medium">
        Your workload
      </label>
      <textarea
        id="intake-text"
        value={text}
        maxLength={MAX_CHARS}
        rows={4}
        onChange={(e) => onTextChange(e.target.value)}
        aria-describedby="intake-count"
        placeholder={EXAMPLE}
        className="mt-1 w-full rounded-lg border border-line bg-bg p-3 text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span id="intake-count" className="text-xs text-muted">
          {text.length}/{MAX_CHARS} characters
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onTextChange(EXAMPLE)}
            className="rounded-lg border border-line px-3 py-2 text-sm hover:bg-bg"
          >
            Use an example
          </button>
          <button
            type="button"
            onClick={run}
            disabled={loading || text.trim().length < 15}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink disabled:opacity-50"
          >
            {loading ? "Reading…" : "Fill the form for me"}
          </button>
        </div>
      </div>

      <div aria-live="polite" className="mt-3 text-sm">
        {status.kind === "loading" && <p className="text-muted">Reading your description…</p>}
        {status.kind === "success" && (
          <p className="rounded-lg bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
            Added {status.count} line{status.count === 1 ? "" : "s"} below. Values marked
            “inferred” are AI guesses: check and edit them before calculating.
            {status.dropped > 0 &&
              ` ${status.dropped} line${status.dropped === 1 ? " was" : "s were"} discarded because the AI returned invalid values.`}
          </p>
        )}
        {status.kind === "error" && (
          <p
            role="alert"
            className="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
          >
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}
