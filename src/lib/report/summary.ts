import { getModel } from "@/lib/pricing/catalog";
import type { ModelPricing, Verification } from "@/lib/pricing/types";
import { analyzeWorkload, LEVER_LABELS, LEVER_ORDER, type LeverId, type Report } from "@/lib/engine";
import { usd } from "@/lib/format";
import type { Workload } from "@/lib/schemas/workload";
import { TASK_LABELS } from "@/lib/tiers/tiers";

export interface ReportSummary {
  /** Everything: model change, routing, caching, batch, Meterline's discount. */
  full: Report;
  /** Same workload, but models are never changed: only caching, batch and Meterline's discount. */
  keepModels: Report;
  /**
   * True when any saving depends on moving some traffic to a different model.
   * Those savings assume the cheaper model is good enough; tier placements are
   * documented judgment, not proof of equivalent quality.
   */
  upperBound: boolean;
}

export function buildSummary(
  workload: Workload,
  asOf: string,
): ReportSummary {
  const full = analyzeWorkload(workload, { asOf });
  const keepModels = analyzeWorkload(workload, { asOf, modelChanges: false });
  const upperBound = full.lines.some(
    (l) => l.recommendedModelId !== l.currentModelId || l.routedModelId !== null,
  );
  return { full, keepModels, upperBound };
}

/** Label for a workload line; free-text names are not stored for shared reports. */
export function lineLabel(workload: Workload, index: number): string {
  const l = workload.lines[index];
  if (!l) return `Workload ${index + 1}`;
  return l.name.trim() || `Workload ${index + 1} (${TASK_LABELS[l.task]})`;
}

/** Whether a lever's saving depends on switching models (so it is an upper bound). */
export function leverNeedsQualityCheck(lever: LeverId): boolean {
  return lever === "downgrade" || lever === "routing";
}

export interface LeverDatum {
  lever: LeverId;
  label: string;
  savings: number;
  needsQualityCheck: boolean;
  isMeterline: boolean;
}

/** Savings per lever in the order the engine applies them. */
export function leverChartData(report: Report): LeverDatum[] {
  return LEVER_ORDER.map((lever) => ({
    lever,
    label: LEVER_LABELS[lever],
    savings: report.leverTotals[lever],
    needsQualityCheck: leverNeedsQualityCheck(lever),
    isMeterline: lever === "committed",
  }));
}

export interface LineDatum {
  label: string;
  current: number;
  optimised: number;
}

export function lineChartData(workload: Workload, report: Report): LineDatum[] {
  return report.lines.map((l, i) => ({
    label: lineLabel(workload, i),
    current: l.currentMonthly,
    optimised: l.optimizedMonthly,
  }));
}

export const VERIFICATION_LABELS: Record<Verification, string> = {
  "official-page": "Read from the provider's official pricing page",
  "official-excerpt": "Official source, read from an excerpt (page not opened in full)",
  "official-page-older-snapshot": "Official page, but the copy we read is older than the check date",
  "secondary-only": "Not confirmed at the source (third-party trackers only)",
};

export interface PricingDisclosure {
  modelId: string;
  name: string;
  sourceUrl: string;
  checkedOn: string;
  verification: Verification;
  verificationLabel: string;
  /** True when the reader should treat this price with extra caution. */
  caution: boolean;
  notes: string[];
}

/** Every model that influenced this report, with how well its price was verified. */
export function pricingDisclosures(report: Report): PricingDisclosure[] {
  const ids = new Set<string>();
  for (const l of report.lines) {
    ids.add(l.currentModelId);
    ids.add(l.recommendedModelId);
    if (l.routedModelId) ids.add(l.routedModelId);
    for (const o of l.options) ids.add(o.modelId);
  }
  return [...ids]
    .map((id): ModelPricing => getModel(id))
    .map((m) => ({
      modelId: m.id,
      name: m.name,
      sourceUrl: m.sourceUrl,
      checkedOn: m.checkedOn,
      verification: m.verification,
      verificationLabel: VERIFICATION_LABELS[m.verification],
      caution: m.verification !== "official-page",
      notes: m.notes,
    }))
    .sort((a, b) => Number(b.caution) - Number(a.caution) || a.name.localeCompare(b.name));
}

/** Open Graph copy. Contains only figures that are already public on the report page. */
export function ogCopy(summary: ReportSummary): {
  prefix: string;
  amount: string;
  unit: string;
  detail: string;
  note: string;
  efficient: boolean;
} {
  const { full, upperBound } = summary;
  const efficient = full.band === "low" || full.alreadyEfficient;
  return {
    prefix: efficient ? "" : upperBound ? "Up to" : "About",
    amount: efficient ? "Already efficient" : usd(full.savingsAnnual),
    unit: efficient ? "" : "per year",
    detail: `${usd(full.currentMonthly)} to ${usd(full.optimizedMonthly)} per month`,
    note: upperBound && !efficient ? "Upper bound: assumes cheaper models are good enough" : "Estimate from published list prices",
    efficient,
  };
}
