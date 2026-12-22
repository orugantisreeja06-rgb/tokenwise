"use client";

import { getModel } from "@/lib/pricing/catalog";
import { LEVER_LABELS, LEVER_ORDER, type Report } from "@/lib/engine";
import { pct, usd } from "@/lib/format";

/**
 * Phase 4 report: proves the submitted workload flows through the engine.
 * The shareable results page, charts and lead capture arrive in Phase 5/6.
 */
export function ReportPreview({ report }: { report: Report }) {
  return (
    <section
      id="report"
      aria-labelledby="report-heading"
      className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6"
    >
      <h2 id="report-heading" className="text-lg font-semibold">
        Your cost breakdown <span className="text-sm font-normal text-muted">(preview)</span>
      </h2>
      <p className="mt-1 text-xs text-muted">
        Prices as of {report.asOf}. Calculated by deterministic code from the published
        prices in PRICING_SOURCES.md. No AI is involved in these numbers.
      </p>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ["Current monthly spend", usd(report.currentMonthly)],
          ["Optimised monthly spend", usd(report.optimizedMonthly)],
          ["Potential annual savings", usd(report.savingsAnnual)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-bg p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {report.band === "low" || report.alreadyEfficient ? (
        <p className="mt-4 rounded-lg bg-bg p-3 text-sm">
          Your setup looks efficient: without Meterline’s discount we found{" "}
          {usd(report.savingsWithoutCommitted)}/month of savings
          {report.savingsWithoutCommitted < 50
            ? ", which is probably not worth the engineering time."
            : ", under 5% of your spend."}{" "}
          We are not going to invent more.
        </p>
      ) : null}

      <p className="mt-4 rounded-lg border border-amber-500/60 bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950 dark:text-amber-100">
        Savings assume the cheaper model is good enough for your task. Quality tiers are
        documented judgment (see MODEL_TIERS.md), not a guarantee. Test any change on your
        own data first.
      </p>

      <div className="mt-6 space-y-4">
        {report.lines.map((l) => (
          <article key={l.lineId} className="rounded-xl border border-line p-4">
            <h3 className="font-semibold">{l.name || "Unnamed workload"}</h3>
            <p className="mt-1 text-sm">
              {getModel(l.currentModelId).name} ({usd(l.currentMonthly)}/mo) →{" "}
              <strong>{getModel(l.recommendedModelId).name}</strong>
              {l.routedModelId && ` + ${pct(l.routedShare)} routed to ${getModel(l.routedModelId).name}`}{" "}
              ({usd(l.optimizedMonthly)}/mo)
            </p>
            <p className="mt-1 text-sm text-muted">{l.reason}</p>
            {l.warnings.map((w) => (
              <p key={w} className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                {w}
              </p>
            ))}
            <ol className="mt-3 grid gap-1 text-xs sm:grid-cols-5">
              {LEVER_ORDER.map((lever, i) => {
                const s = l.steps.find((x) => x.lever === lever);
                return (
                  <li key={lever} className="rounded-md bg-bg p-2">
                    <span className="block text-muted">
                      {i + 1}. {LEVER_LABELS[lever]}
                    </span>
                    <span className="font-semibold">−{usd(s?.savings ?? 0)}</span>
                  </li>
                );
              })}
            </ol>
          </article>
        ))}
      </div>
    </section>
  );
}
