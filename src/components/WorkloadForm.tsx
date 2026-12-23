"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buildSummary, type ReportSummary } from "@/lib/report/summary";
import type { Workload } from "@/lib/schemas/workload";
import {
  draftFromIntake,
  isPristine,
  newLineDraft,
  validateDrafts,
  type LineDraft,
  type LineErrors,
} from "@/lib/form/draft";
import {
  clearFormState,
  loadFormState,
  saveFormState,
  type FormState,
  type StorageLike,
} from "@/lib/form/persistence";
import type { IntakeLine } from "@/lib/intake/schema";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/pricing/types";
import { LIMITS } from "@/lib/schemas/workload";
import { LineEditor } from "./LineEditor";
import { PlainEnglishIntake } from "./PlainEnglishIntake";
import { ResultsDashboard } from "./ResultsDashboard";

function getStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked by browser privacy settings
  }
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

function initialState(): FormState {
  return (
    loadFormState(getStorage()) ?? {
      lines: [newLineDraft(makeId())],
      intakeText: "",
      allowedProviders: [],
    }
  );
}

type CalcStatus =
  | { kind: "idle" }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string }
  | { kind: "saving" }
  | { kind: "local"; workload: Workload; summary: ReportSummary; asOf: string; notice: string };

export default function WorkloadForm() {
  const router = useRouter();
  const [state, setState] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<Record<string, LineErrors>>({});
  const [calc, setCalc] = useState<CalcStatus>({ kind: "idle" });
  const [restored] = useState(() => !isPristine(state.lines) || state.intakeText !== "");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist (debounced) on every change. Setting no state here.
  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveFormState(getStorage(), state), 300);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state]);

  /** Any edit invalidates the shown report so numbers never go stale. */
  function update(next: Partial<FormState>) {
    setState((s) => ({ ...s, ...next }));
    setCalc((c) => (c.kind === "local" ? { kind: "idle" } : c));
  }

  function changeLine(next: LineDraft) {
    update({ lines: state.lines.map((l) => (l.id === next.id ? next : l)) });
    setErrors((e) => ({ ...e, [next.id]: {} }));
  }

  function addIntakeLines(lines: IntakeLine[]) {
    const drafts = lines.slice(0, LIMITS.maxLines).map((l) => draftFromIntake(l, makeId()));
    const base = isPristine(state.lines) ? [] : state.lines;
    update({ lines: [...base, ...drafts].slice(0, LIMITS.maxLines) });
    setErrors({});
  }

  function toggleProvider(p: ProviderId) {
    const has = state.allowedProviders.includes(p);
    update({
      allowedProviders: has
        ? state.allowedProviders.filter((x) => x !== p)
        : [...state.allowedProviders, p],
    });
  }

  function reset() {
    clearFormState(getStorage());
    setState({ lines: [newLineDraft(makeId())], intakeText: "", allowedProviders: [] });
    setErrors({});
    setCalc({ kind: "idle" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateDrafts(state.lines, state.allowedProviders);
    if (!v.ok) {
      setErrors(v.errors);
      setCalc({
        kind: "invalid",
        message: v.formError ?? "Some fields need attention. They are marked below.",
      });
      // Move focus to the first invalid field.
      requestAnimationFrame(() => {
        const firstLine = state.lines.find((l) => v.errors[l.id]);
        const firstKey = firstLine && Object.keys(v.errors[firstLine.id] ?? {})[0];
        if (firstLine && firstKey) document.getElementById(`${firstLine.id}-${firstKey}`)?.focus();
      });
      return;
    }
    setErrors({});
    setCalc({ kind: "saving" });

    // 1) Try to create a shareable report. 2) If that is impossible, still show results locally.
    let notice = "";
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workload: v.workload }),
      });
      const data = (await res.json()) as { ok: boolean; id?: string; message?: string };
      if (data.ok && data.id) {
        router.push(`/r/${data.id}`);
        return;
      }
      notice = data.message ?? "We could not create a shareable link.";
    } catch {
      notice = "We could not reach the server to create a shareable link.";
    }
    try {
      const asOf = new Date().toISOString().slice(0, 10);
      setCalc({ kind: "local", workload: v.workload, summary: buildSummary(v.workload, asOf), asOf, notice });
      requestAnimationFrame(() =>
        document.getElementById("report")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch {
      setCalc({
        kind: "error",
        message: "Something went wrong while calculating. Your inputs are saved; please try again.",
      });
    }
  }

  return (
    <div className="space-y-7">
      {restored && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100" role="status">
          We restored your previous inputs from this browser.{" "}
          <button type="button" onClick={reset} className="font-semibold text-accent underline underline-offset-2">
            Start over
          </button>
        </p>
      )}

      <PlainEnglishIntake
        text={state.intakeText}
        onTextChange={(intakeText) => update({ intakeText })}
        onExtracted={addIntakeLines}
      />

      <form onSubmit={submit} noValidate className="space-y-5" aria-label="Workload details">
        {state.lines.map((d, i) => (
          <LineEditor
            key={d.id}
            draft={d}
            index={i}
            errors={errors[d.id] ?? {}}
            canRemove={state.lines.length > 1}
            onChange={changeLine}
            onRemove={() => update({ lines: state.lines.filter((l) => l.id !== d.id) })}
          />
        ))}

        <button
          type="button"
          disabled={state.lines.length >= LIMITS.maxLines}
          onClick={() => update({ lines: [...state.lines, newLineDraft(makeId())] })}
          className="action-secondary w-full border-dashed px-4 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto"
        >
          + Add another workload line
        </button>

        <fieldset className="form-panel p-5 sm:p-6">
          <legend className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold">
            Preferred providers (optional)
          </legend>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            Leave all unchecked to compare every provider. Otherwise we only recommend from
            the ones you tick.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(PROVIDER_LABELS) as ProviderId[]).map((p) => (
              <label key={p} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-bg px-3 py-2 text-sm transition-colors hover:border-accent/50">
                <input
                  type="checkbox"
                  checked={state.allowedProviders.includes(p)}
                  onChange={() => toggleProvider(p)}
                />
                {PROVIDER_LABELS[p]}
              </label>
            ))}
          </div>
        </fieldset>

        <div aria-live="polite">
          {calc.kind === "invalid" && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
              {calc.message}
            </p>
          )}
          {calc.kind === "error" && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
              {calc.message}
            </p>
          )}
          {calc.kind === "saving" && <p role="status" className="rounded-xl border border-line bg-surface p-3 text-sm text-muted">Calculating your report…</p>}
          {calc.kind === "local" && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
              Done. Your breakdown is below.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            disabled={calc.kind === "saving"}
            className="action-primary px-6 py-3 text-base font-semibold disabled:opacity-60"
          >
            {calc.kind === "saving" ? "Calculating…" : "Calculate my savings"}
          </button>
          <button type="button" onClick={reset} className="action-secondary px-4 py-3 text-sm font-medium">
            Clear form
          </button>
        </div>
        <p className="text-xs leading-5 text-muted">Your inputs are saved in this browser only, so a reload will not lose them.</p>
      </form>

      {calc.kind === "local" && (
        <ResultsDashboard
          workload={calc.workload}
          summary={calc.summary}
          asOf={calc.asOf}
          reportId={null}
          notice={calc.notice}
        />
      )}
    </div>
  );
}
