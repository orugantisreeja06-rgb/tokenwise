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
      className="form-panel intake-panel p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Quick start</p>
          <h2 id="intake-heading" className="mt-1 text-xl font-bold tracking-tight">
            Describe it in your own words
          </h2>
        </div>
        <span className="rounded-full border border-line bg-bg px-3 py-1 text-xs font-medium text-muted">
          Optional · AI-assisted
        </span>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
        Optional. An AI model turns your description into the fields below. Nothing is
        calculated until you have reviewed them. You can always fill the form in by hand.
      </p>

      <label htmlFor="intake-text" className="mt-5 block text-sm font-semibold">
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
        className="form-control mt-2 min-h-32 resize-y leading-6 placeholder:text-muted/75"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span id="intake-count" className="text-xs tabular-nums text-muted">
          {text.length}/{MAX_CHARS} characters
        </span>
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => onTextChange(EXAMPLE)}
            className="action-secondary px-4 py-2.5 text-sm font-medium"
          >
            Use an example
          </button>
          <button
            type="button"
            onClick={run}
            disabled={loading || text.trim().length < 15}
            className="action-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {loading && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            )}
            {loading ? "Reading…" : "Fill the form for me"}
          </button>
        </div>
      </div>

      <div aria-live="polite" className="mt-3 text-sm">
        {status.kind === "loading" && (
          <p role="status" className="rounded-xl border border-line bg-bg p-3 text-muted">
            Reading your description…
          </p>
        )}
        {status.kind === "success" && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
            Added {status.count} line{status.count === 1 ? "" : "s"} below. Values marked inferred are AI guesses: check and edit them before calculating.
            {status.dropped > 0 &&
              ` ${status.dropped} line${status.dropped === 1 ? " was" : "s were"} discarded because the AI returned invalid values.`}
          </p>
        )}
        {status.kind === "error" && (
          <p
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
          >
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}
