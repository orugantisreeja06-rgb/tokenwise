import type { Workload } from "@/lib/schemas/workload";
import type { Stores } from "@/lib/store/types";
import { isValidReportId } from "./id";
import { buildSummary, type ReportSummary } from "./summary";

/**
 * Everything a public page may show. Built only from the stored inputs, which
 * by construction hold no email, company or free-text names, so there is
 * nothing private to strip at render time.
 */
export interface PublicReport {
  id: string;
  asOf: string;
  createdAt: number;
  workload: Workload;
  summary: ReportSummary;
}

export async function loadPublicReport(
  stores: Stores | null,
  id: string,
): Promise<PublicReport | null> {
  if (!stores || !isValidReportId(id)) return null;
  const stored = await stores.reports.get(id);
  if (!stored) return null;
  return {
    id: stored.id,
    asOf: stored.asOf,
    createdAt: stored.createdAt,
    workload: stored.workload,
    summary: buildSummary(stored.workload, stored.asOf),
  };
}
