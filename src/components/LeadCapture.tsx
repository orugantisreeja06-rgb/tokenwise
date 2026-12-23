"use client";

import { useState } from "react";
import { SPEND_BANDS, SPEND_BAND_LABELS } from "@/lib/leads/schema";

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

const inputClass = "form-control mt-1";

export function LeadCapture({ reportId, band }: { reportId: string; band: "high" | "medium" | "low" }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [wantsCall, setWantsCall] = useState(false);
  const alerts = band === "low";
  const intent = alerts ? "price_alerts" : band === "high" && wantsCall ? "book_call" : "save_report";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (k: string) => String(form.get(k) ?? "");
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reportId,
          email: text("email"),
          company: text("company"),
          role: text("role"),
          spendBand: text("spendBand") || undefined,
          intent,
          website: text("website"),
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string; emailed?: boolean; duplicate?: boolean };
      if (!data.ok) {
        setStatus({ kind: "error", message: data.message ?? "Something went wrong. Please try again." });
      } else if (data.emailed) {
        setStatus({ kind: "done", message: "Done. We have emailed you the link to this report." });
      } else if (data.duplicate) {
        setStatus({ kind: "done", message: "You are already signed up with that email for this report." });
      } else {
        setStatus({ kind: "done", message: "Saved. We could not send an email from here, so copy the link at the top of this page to keep the report." });
      }
    } catch {
      setStatus({ kind: "error", message: "We could not reach the server. Please try again." });
    }
  }

  const heading = alerts ? "Tell me when prices drop for my stack" : band === "high" ? "Save this report, or talk to Meterline" : "Save this report";
  const blurb = alerts
    ? "Optional. Enter your email and we will note which models are in this report so we can tell you when their prices change."
    : "Enter your email to get the link to this report. You have already seen your results; this is optional.";

  return (
    <section aria-labelledby="lead-h" className="form-panel p-5 sm:p-7">
      <p className="eyebrow">Keep your analysis</p>
      <h2 id="lead-h" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">{heading}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{blurb}</p>

      {status.kind === "done" ? (
        <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{status.message}</p>
      ) : (
        <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label htmlFor="lead-email" className="text-sm font-medium">Email</label>
            <input id="lead-email" name="email" type="email" autoComplete="email" required maxLength={254} className={inputClass} />
          </div>
          <div>
            <label htmlFor="lead-company" className="text-sm font-medium">Company (optional)</label>
            <input id="lead-company" name="company" autoComplete="organization" maxLength={100} className={inputClass} />
          </div>
          <div>
            <label htmlFor="lead-role" className="text-sm font-medium">Role (optional)</label>
            <input id="lead-role" name="role" autoComplete="organization-title" maxLength={80} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="lead-band" className="text-sm font-medium">Monthly LLM spend (optional)</label>
            <select id="lead-band" name="spendBand" defaultValue="" className={inputClass}>
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((b) => <option key={b} value={b}>{SPEND_BAND_LABELS[b]}</option>)}
            </select>
          </div>

          {band === "high" && (
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={wantsCall} onChange={(e) => setWantsCall(e.target.checked)} className="mt-1" />
              <span>Also have Meterline contact me about capturing these savings (committed capacity and routing).</span>
            </label>
          )}

          {/* Honeypot: invisible to people, tempting to bots. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
            <label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>

          <div className="sm:col-span-2" aria-live="polite">
            {status.kind === "error" && (
              <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">{status.message}</p>
            )}
            <button type="submit" disabled={status.kind === "sending"} className="action-primary px-6 py-3 text-sm font-semibold disabled:opacity-60">
              {status.kind === "sending" ? "Saving…" : alerts ? "Notify me" : wantsCall ? "Save and contact me" : "Email me this report"}
            </button>
            <p className="mt-2 text-xs text-muted">
              We store your email and these optional answers with this report’s id. They are never shown on the shared page.
              {intent === "book_call" && " Because you ticked the box, Meterline may contact you about this report."}
            </p>
          </div>
        </form>
      )}
    </section>
  );
}
