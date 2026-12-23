"use client";

import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/pricing/types";
import {
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_LABELS,
  TASK_TYPES,
} from "@/lib/tiers/tiers";
import type { LineDraft, LineErrors } from "@/lib/form/draft";
import type { IntakeField } from "@/lib/intake/schema";

type DraftKey = Exclude<keyof LineDraft, "id" | "inferred" | "cachingEnabledToday">;

/** Which AI-inferred flag a form field clears when the user edits it. */
const INFERRED_KEY: Record<DraftKey, IntakeField | null> = {
  name: null,
  currentModelId: "currentModelId",
  requestsPerMonth: "requestsPerMonth",
  inputTokens: "inputTokens",
  outputTokens: "outputTokens",
  task: "task",
  quality: "quality",
  repeatedPrefixPct: "repeatedPrefixShare",
  batchablePct: "batchableShare",
};

interface Props {
  draft: LineDraft;
  index: number;
  errors: LineErrors;
  canRemove: boolean;
  onChange: (next: LineDraft) => void;
  onRemove: () => void;
}

const inputClass = (invalid: boolean, inferred: boolean) =>
  `form-control mt-1 ${
    invalid ? "border-red-600" : inferred ? "border-amber-500" : "border-line"
  }`;

function groupedModels() {
  const groups = new Map<ProviderId, typeof MODEL_CATALOG[number][]>();
  for (const m of MODEL_CATALOG) groups.set(m.provider, [...(groups.get(m.provider) ?? []), m]);
  return [...groups.entries()];
}

export function LineEditor({ draft, index, errors, canRemove, onChange, onRemove }: Props) {
  const idFor = (k: string) => `${draft.id}-${k}`;

  function set<K extends DraftKey>(key: K, value: LineDraft[K]) {
    const flag = INFERRED_KEY[key];
    onChange({
      ...draft,
      [key]: value,
      inferred: flag ? draft.inferred.filter((f) => f !== flag) : draft.inferred,
    });
  }

  function field(
    key: DraftKey,
    label: string,
    hint: string,
    control: (p: { id: string; invalid: boolean; inferred: boolean; describedBy: string }) => React.ReactNode,
  ) {
    const id = idFor(key);
    const error = errors[key as keyof LineErrors];
    const flag = INFERRED_KEY[key];
    const inferred = flag !== null && draft.inferred.includes(flag);
    const describedBy = `${id}-hint${error ? ` ${id}-error` : ""}`;
    return (
      <div>
        <label htmlFor={id} className="field-label flex items-center gap-2 text-sm">
          {label}
          {inferred && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
              inferred
            </span>
          )}
        </label>
        {control({ id, invalid: Boolean(error), inferred, describedBy })}
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
        {error && (
          <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }

  type ControlProps = { id: string; invalid: boolean; inferred: boolean; describedBy: string };
  type TextKey = "requestsPerMonth" | "inputTokens" | "outputTokens" | "repeatedPrefixPct" | "batchablePct";
  const textInput = (key: TextKey, { id, invalid, inferred, describedBy }: ControlProps) => (
    <input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      value={draft[key]}
      onChange={(e) => set(key, e.target.value)}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className={inputClass(invalid, inferred)}
    />
  );

  return (
    <fieldset className="form-panel workload-card min-w-0 p-5 sm:p-7">
      <legend className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold">
        Workload line {index + 1}
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Name (optional)", "For example “support bot”.", ({ id, invalid, describedBy }) => (
          <input
            id={id}
            value={draft.name}
            maxLength={80}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={inputClass(invalid, false)}
          />
        ))}

        {field("currentModelId", "Model you use today", "Provider and model you pay for now.", ({ id, invalid, inferred, describedBy }) => (
          <select
            id={id}
            value={draft.currentModelId}
            onChange={(e) => set("currentModelId", e.target.value)}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={inputClass(invalid, inferred)}
          >
            <option value="">Select a model…</option>
            {groupedModels().map(([provider, models]) => (
              <optgroup key={provider} label={PROVIDER_LABELS[provider]}>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.verification === "secondary-only" ? " (price unconfirmed)" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        ))}

        {field("requestsPerMonth", "Requests per month", "Total API calls. “40k” and “1.5m” work.", (p) => textInput("requestsPerMonth", p))}
        {field("inputTokens", "Average input tokens per request", "Prompt plus context, in tokens (about 4 characters each).", (p) => textInput("inputTokens", p))}
        {field("outputTokens", "Average output tokens per request", "Length of the model’s reply, in tokens.", (p) => textInput("outputTokens", p))}

        {field("task", "Task type", "What this line mostly does.", ({ id, invalid, inferred, describedBy }) => (
          <select
            id={id}
            value={draft.task}
            onChange={(e) => set("task", e.target.value as LineDraft["task"])}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={inputClass(invalid, inferred)}
          >
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {TASK_LABELS[t]}
              </option>
            ))}
          </select>
        ))}

        {field("quality", "Quality requirement", "How much quality you can give up to save money.", ({ id, invalid, inferred, describedBy }) => (
          <select
            id={id}
            value={draft.quality}
            onChange={(e) => set("quality", e.target.value as LineDraft["quality"])}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={inputClass(invalid, inferred)}
          >
            {QUALITY_REQUIREMENTS.map((q) => (
              <option key={q} value={q}>
                {QUALITY_LABELS[q]}
              </option>
            ))}
          </select>
        ))}

        {field("repeatedPrefixPct", "Repeated prefix (% of input)", "Share of input that repeats every call, like a system prompt. Used for caching.", (p) => textInput("repeatedPrefixPct", p))}
        {field("batchablePct", "Can wait 24 hours (% of requests)", "Share of requests that are not interactive. Used for batch pricing.", (p) => textInput("batchablePct", p))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.cachingEnabledToday}
            onChange={(e) => onChange({ ...draft, cachingEnabledToday: e.target.checked })}
          />
          I already use prompt caching on this line
        </label>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="action-secondary px-3 py-2 text-sm"
          >
            Remove line {index + 1}
          </button>
        )}
      </div>
    </fieldset>
  );
}
