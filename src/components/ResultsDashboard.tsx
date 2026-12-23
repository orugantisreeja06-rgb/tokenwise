import Link from "next/link";
import { getModel } from "@/lib/pricing/catalog";
import { PROVIDER_LABELS } from "@/lib/pricing/types";
import { ASSUMPTIONS, LEVER_LABELS, LEVER_ORDER } from "@/lib/engine";
import { pct, usd } from "@/lib/format";
import {
  leverChartData,
  lineChartData,
  lineLabel,
  pricingDisclosures,
  type ReportSummary,
} from "@/lib/report/summary";
import type { Workload } from "@/lib/schemas/workload";
import { QUALITY_LABELS, TASK_LABELS, TIER_LABELS } from "@/lib/tiers/tiers";
import { LeadCapture } from "./LeadCapture";
import { ResultCharts } from "./ResultCharts";
import { ShareBar } from "./ShareBar";

interface Props {
  workload: Workload;
  summary: ReportSummary;
  asOf: string;
  /** null when the report could not be saved (no storage): results still show. */
  reportId: string | null;
  notice?: string;
}

function UpperBoundBadge() {
  return (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
      Upper bound
    </span>
  );
}

export function ResultsDashboard({ workload, summary, asOf, reportId, notice }: Props) {
  const { full, keepModels, upperBound } = summary;
  const efficient = full.band === "low" || full.alreadyEfficient;
  const independentAnnual = full.savingsWithoutCommitted * 12;
  const meterlineAnnual = full.leverTotals.committed * 12;
  const disclosures = pricingDisclosures(full);

  return (
    <article id="report" aria-labelledby="report-title" className="space-y-8 animate-[rise-in_420ms_ease-out_both]">
      <header className="report-header flex flex-wrap items-start justify-between gap-5 rounded-2xl border p-5 sm:p-7">
        <div>
          <p className="eyebrow">TokenWise report</p>
          <h1 id="report-title" className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Your LLM cost breakdown
          </h1>
          <p className="report-subtitle mt-3 max-w-2xl text-sm leading-6 text-muted">
            Prices as of {asOf}. Every number comes from deterministic code using published list
            prices; no AI is involved in the calculation.
          </p>
        </div>
        {reportId && <ShareBar path={`/r/${reportId}`} annual={full.savingsAnnual} upperBound={upperBound} />}
      </header>

      {notice && (
        <p role="status" className="rounded-xl border border-line bg-surface p-3 text-sm text-muted">
          {notice}
        </p>
      )}

      {/* ---------- headline numbers */}
      <section aria-label="Headline numbers">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="metric-card">
            <dt className="text-sm text-muted">Current monthly spend</dt>
            <dd className="metric-value mt-3">{usd(full.currentMonthly)}</dd>
            <p className="metric-caption mt-2">Current estimated usage at published pricing</p>
          </div>
          <div className="metric-card">
            <dt className="text-sm text-muted">Optimised monthly spend</dt>
            <dd className="mt-1">
              <span className="metric-value mt-2 block">{usd(full.optimizedMonthly)}</span>
              <span className="metric-caption mt-2 block">Includes Meterline’s assumed 20% discount</span>
            </dd>
          </div>
          <div className="metric-card metric-card-primary sm:col-span-2 lg:col-span-1">
            <dt className="flex items-center gap-2 text-sm text-muted">
              {efficient ? "Potential annual savings" : upperBound ? "Annual savings, up to" : "Annual savings"}
              {upperBound && !efficient && <UpperBoundBadge />}
            </dt>
            <dd className="metric-value mt-3">{usd(full.savingsAnnual)}</dd>
            <p className="metric-caption mt-2">Estimated savings over 12 months</p>
          </div>
        </dl>

        <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <li className="panel p-4 leading-6">
            <strong>{usd(keepModels.savingsAnnual)}/yr</strong> if you keep every model you use now
            (only caching, batch and Meterline’s discount).
          </li>
          <li className="panel p-4 leading-6">
            <strong>{usd(independentAnnual)}/yr</strong> from levers you can pull yourself, with no
            Meterline discount.
          </li>
          <li className="panel p-4 leading-6">
            <strong>{usd(meterlineAnnual)}/yr</strong> more from Meterline’s committed capacity
            (flat 20% off list price, an assumption from the brief).
          </li>
        </ul>

        {upperBound && !efficient && (
          <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
            <strong>Treat the headline as an upper bound.</strong> It assumes the cheaper models are
            good enough for your tasks. Our quality tiers are documented judgment, not benchmarks
            of your data, so we have not shown that quality is equivalent. Test any change on your
            own examples first. The “keep every model” figure above does not carry that risk.
          </p>
        )}
      </section>

      {/* ---------- honest bands */}
      {efficient ? (
        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Your setup already looks efficient</h2>
          <p className="mt-1 text-sm text-muted">
            Without Meterline’s discount we found {usd(full.savingsWithoutCommitted)} a month
            {full.savingsWithoutCommitted < ASSUMPTIONS.thresholds.lowMonthlySavings
              ? ", under the point where chasing it is worth the engineering time."
              : ", under 5% of your spend."}{" "}
            We are not going to invent more. Prices change often, so you can ask to be told when they
            move for the models in this report.
          </p>
        </section>
      ) : full.band === "high" ? (
        <section className="panel border-accent/40 bg-gradient-to-br from-accent/10 via-surface to-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold">This is big enough to talk about capacity</h2>
          <p className="mt-1 text-sm text-muted">
            At {usd(full.savingsMonthly)} a month, committed-use capacity and a routing gateway
            are how Meterline helps teams capture more of it. The 20% figure here is a flat
            assumption, not a quote.
          </p>
        </section>
      ) : null}

      {/* ---------- charts */}
      <ResultCharts levers={leverChartData(full)} lines={lineChartData(workload, full)} />

      {/* ---------- workload */}
      <section aria-labelledby="workload-h" className="space-y-4">
        <div>
          <p className="eyebrow">Your inputs</p>
          <h2 id="workload-h" className="mt-1 text-2xl font-bold tracking-tight">Your workload</h2>
        </div>
        <div className="table-wrap">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Workload lines you entered</caption>
            <thead className="text-xs font-semibold text-muted">
              <tr>
                {["Workload", "Baseline model", "Requests / mo", "Input / output tokens", "Task", "Quality bar", "Prefix", "Batchable"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {workload.lines.map((l, i) => (
                <tr key={l.id} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 font-medium">{lineLabel(workload, i)}</th>
                  <td className="px-3 py-2">{getModel(l.currentModelId).name}</td>
                  <td className="px-3 py-2">{l.requestsPerMonth.toLocaleString("en-US")}</td>
                  <td className="px-3 py-2">{l.inputTokens.toLocaleString("en-US")} / {l.outputTokens.toLocaleString("en-US")}</td>
                  <td className="px-3 py-2">{TASK_LABELS[l.task]}</td>
                  <td className="px-3 py-2">{QUALITY_LABELS[l.quality]}</td>
                  <td className="px-3 py-2">{pct(l.repeatedPrefixShare)}{l.cachingEnabledToday ? " (cached today)" : ""}</td>
                  <td className="px-3 py-2">{pct(l.batchableShare)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- per line */}
      <section aria-labelledby="lines-h" className="space-y-4">
        <div>
          <p className="eyebrow">Optimization plan</p>
          <h2 id="lines-h" className="mt-1 text-2xl font-bold tracking-tight">Recommendations, line by line</h2>
        </div>
        {full.lines.map((l, i) => {
          const changes = l.recommendedModelId !== l.currentModelId || l.routedModelId !== null;
          return (
            <section key={l.lineId} aria-label={lineLabel(workload, i)} className="panel recommendation-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">{lineLabel(workload, i)}</h3>
                {changes && <UpperBoundBadge />}
              </div>
              <p className="mt-3 rounded-xl bg-bg p-4 text-sm leading-6">
                <span className="text-muted">{getModel(l.currentModelId).name}</span>{" "}
                <strong>{usd(l.currentMonthly)}/mo</strong> <span className="px-1 text-muted">→</span>{" "}
                <strong className="text-accent">{getModel(l.recommendedModelId).name}</strong>
                {l.routedModelId && ` with ${pct(l.routedShare)} of requests routed to ${getModel(l.routedModelId).name}`}{" "}
                <strong>{usd(l.optimizedMonthly)}/mo</strong>{" "}
                <span className="text-muted">(saves {usd(l.savingsMonthly)}/mo, {usd(l.savingsMonthly * 12)}/yr)</span>
              </p>
              <p className="mt-1 text-sm text-muted">{l.reason}</p>
              {l.warnings.map((w) => (
                <p key={w} className="mt-1 text-xs text-amber-800 dark:text-amber-300">{w}</p>
              ))}

              <h4 className="mt-5 text-sm font-semibold">Levers, in the order applied</h4>
              <ol className="mt-2 grid gap-2 text-xs sm:grid-cols-5">
                {LEVER_ORDER.map((lever, n) => {
                  const s = l.steps.find((x) => x.lever === lever);
                  return (
                    <li key={lever} className="rounded-xl border border-line bg-bg p-3">
                      <span className="block text-muted">{n + 1}. {LEVER_LABELS[lever]}</span>
                      <span className="font-semibold">−{usd(s?.savings ?? 0)}/mo</span>
                      <span className="mt-1 block text-muted">{s?.detail}</span>
                    </li>
                  );
                })}
              </ol>

              <h4 className="mt-4 text-sm font-semibold">Top three options for this workload</h4>
              <div className="table-wrap mt-2">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <caption className="sr-only">Top three qualifying models for {lineLabel(workload, i)}</caption>
                  <thead className="text-xs text-muted">
                    <tr>
                      {["Model", "Quality tier", "Monthly (optimised)", "Saves vs today", "Trade-off"].map((h) => (
                        <th key={h} scope="col" className="py-1 pr-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {l.options.map((o) => (
                      <tr key={o.modelId} className="border-t border-line align-top">
                        <th scope="row" className="py-2 pr-3 font-medium">
                          {o.name}
                          <span className="block text-xs font-normal text-muted">{o.provider}</span>
                        </th>
                        <td className="py-2 pr-3">{TIER_LABELS[o.tier]}</td>
                        <td className="py-2 pr-3">{usd(o.optimizedMonthly)}</td>
                        <td className="py-2 pr-3">{usd(o.savingsVsCurrent)}/mo</td>
                        <td className="py-2 text-xs text-muted">{o.tradeoff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </section>

      {/* ---------- methodology and disclaimers */}
      <section aria-labelledby="method-h" className="form-panel space-y-5 p-5 sm:p-7">
        <div>
          <p className="eyebrow">Methodology</p>
          <h2 id="method-h" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">How this was calculated, and what to doubt</h2>
        </div>
        <div>
          <h3 className="font-semibold">Order of levers, and why</h3>
          <p className="mt-1 text-sm text-muted">
            1) Model downgrade, 2) routing, 3) prompt caching, 4) batch pricing, 5) Meterline’s
            discount. Caching and batch prices differ by model, so they are calculated on the model
            you would actually use, never on one you are replacing. Each lever’s saving is measured
            on what the previous lever left, so the parts add up exactly and nothing is counted twice.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Assumptions you can challenge</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Caching: {pct(ASSUMPTIONS.cacheHitRate)} of the repeated prefix is served from cache; the rest pays the write or normal input price.</li>
            <li>Batch: only providers with a verified batch price get a discount; others get none.</li>
            <li>Routing (only when quality is “good enough is fine”): share of easy requests sent to a smaller model — chat {pct(ASSUMPTIONS.routedShare.chat)}, RAG {pct(ASSUMPTIONS.routedShare.rag)}, summarisation {pct(ASSUMPTIONS.routedShare.summarization)}, code {pct(ASSUMPTIONS.routedShare.code)}, agentic {pct(ASSUMPTIONS.routedShare.agentic)}, classification {pct(ASSUMPTIONS.routedShare.classification)}. These are judgment values, not measurements.</li>
            <li>Meterline: a flat {pct(ASSUMPTIONS.committedDiscount)} off list price on whatever remains. It is an assumption for this exercise, not a quote.</li>
            <li>Token counts are used as entered. Different providers’ tokenizers count differently (Anthropic notes ~30% more tokens on its newest models), so moving providers can shift real usage.</li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">Quality</h3>
          <p className="mt-1 text-sm text-muted">
            Tiers (Frontier / Strong / Efficient) per task type are documented in MODEL_TIERS.md.
            Each rests on the provider’s own description of the model plus our judgment; we have not
            linked independent benchmarks yet. “Meets your requirement” means “placed in an
            acceptable tier”, not “proven equivalent on your data”.
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Pricing sources for the models in this report</h3>
          <ul className="mt-1 space-y-2 text-sm">
            {disclosures.map((d) => (
              <li key={d.modelId} className={d.caution ? "rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100" : "rounded-lg border border-line bg-bg p-3"}>
                <strong>{d.name}</strong> ({PROVIDER_LABELS[getModel(d.modelId).provider]}) — {d.verificationLabel}, checked {d.checkedOn}.{" "}
                <a className="underline" href={d.sourceUrl} rel="noopener noreferrer" target="_blank">Source</a>
                {d.caution && d.notes.length > 0 && <span className="mt-1 block text-xs">{d.notes[0]}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Prices change; the date above is the price date used for this report.</p>
        </div>
      </section>

      {reportId ? (
        <LeadCapture reportId={reportId} band={efficient ? "low" : full.band} />
      ) : (
        <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
          Saving and sharing are not available right now, so there is no link or email option for this result.
        </p>
      )}

      <p className="text-center text-sm">
        <Link href="/" className="font-semibold text-accent underline">Run your own analysis</Link>
        <span className="text-muted"> — free, no login.</span>
      </p>
    </article>
  );
}
