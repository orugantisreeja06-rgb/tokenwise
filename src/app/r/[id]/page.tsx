import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { loadReportCached } from "@/lib/report/cached";
import { ogCopy } from "@/lib/report/summary";
import { getContext } from "@/lib/server/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const ctx = getContext();
  const report = await loadReportCached(id);
  if (!report) return { title: "Report not found | TokenWise", robots: { index: false } };

  const og = ogCopy(report.summary);
  const title = og.efficient
    ? "This LLM setup is already efficient | TokenWise"
    : `${og.prefix} ${og.amount} ${og.unit} in possible LLM savings | TokenWise`.replace(/\s+/g, " ");
  const description = `${og.detail}. ${og.note}. Check your own workload free.`;
  return {
    title,
    description,
    // Reports are shareable by link, not something search engines should index.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website", url: `${ctx.appUrl}/r/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  const ctx = getContext();
  if (!ctx.stores) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-bold">Shared reports are not available</h1>
        <p className="mt-2 text-muted">This deployment has no storage configured.</p>
        <Link href="/" className="mt-4 inline-block font-semibold text-accent underline">Run an analysis</Link>
      </main>
    );
  }
  const report = await loadReportCached(id);
  if (!report) notFound();

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <ResultsDashboard
        workload={report.workload}
        summary={report.summary}
        asOf={report.asOf}
        reportId={report.id}
      />
    </main>
  );
}
