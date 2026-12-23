"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";
import { usd } from "@/lib/format";
import type { LeverDatum, LineDatum } from "@/lib/report/summary";

const tick = { fill: "var(--muted)", fontSize: 12 };
const money = (v: unknown) => usd(Number(v));

export function ResultCharts({ levers, lines }: { levers: LeverDatum[]; lines: LineDatum[] }) {
  return (
    <section aria-labelledby="charts-h" className="space-y-4">
      <div>
        <p className="eyebrow">Cost analysis</p>
        <h2 id="charts-h" className="mt-1 text-2xl font-bold tracking-tight">Where the savings come from</h2>
      </div>

      <figure className="panel min-w-0 p-4 sm:p-6">
        <figcaption className="text-sm font-semibold">
          Monthly savings by lever
          <span className="mt-1 block max-w-3xl text-xs font-normal leading-5 text-muted">
            Amber bars (model downgrade, routing) assume cheaper models are good enough: an upper bound.
            Meterline’s bar is its assumed 20% discount.
          </span>
        </figcaption>
        <div className="mt-4 h-64 min-w-0" role="img" aria-label="Bar chart of monthly savings by lever; the same numbers are in the table below.">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 256 }}>
            <BarChart data={levers} margin={{ left: 8, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={tick} interval={0} />
              <YAxis tick={tick} tickFormatter={money} width={72} />
              <Tooltip formatter={(v) => [money(v), "Saves per month"]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }} />
              <Bar dataKey="savings" name="Saves per month" radius={[6, 6, 0, 0]}>
                {levers.map((d) => (
                  <Cell key={d.lever} fill={d.isMeterline ? "#0d9488" : d.needsQualityCheck ? "#d97706" : "#6366f1"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium">View as a table</summary>
          <table className="mt-2 w-full min-w-[420px] text-left text-sm">
            <caption className="sr-only">Monthly savings by lever</caption>
            <thead className="text-xs text-muted"><tr><th scope="col">Lever</th><th scope="col">Saves / month</th><th scope="col">Needs quality check</th></tr></thead>
            <tbody>
              {levers.map((d) => (
                <tr key={d.lever} className="border-t border-line">
                  <th scope="row" className="py-1 font-medium">{d.label}</th>
                  <td>{usd(d.savings)}</td>
                  <td>{d.needsQualityCheck ? "Yes" : d.isMeterline ? "No (pricing assumption)" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </figure>

      <figure className="panel min-w-0 p-4 sm:p-6">
        <figcaption className="text-sm font-semibold">Monthly cost per workload: today vs optimised</figcaption>
        <div className="mt-4 h-64 min-w-0" role="img" aria-label="Bar chart comparing current and optimised monthly cost for each workload; the same numbers are in the table below.">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 256 }}>
            <BarChart data={lines} margin={{ left: 8, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={tick} interval={0} />
              <YAxis tick={tick} tickFormatter={money} width={72} />
              <Tooltip formatter={(v) => money(v)} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }} />
              <Legend />
              <Bar dataKey="current" name="Today" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="optimised" name="Optimised" fill="#7166f5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium">View as a table</summary>
          <table className="mt-2 w-full min-w-[420px] text-left text-sm">
            <caption className="sr-only">Current vs optimised monthly cost per workload</caption>
            <thead className="text-xs text-muted"><tr><th scope="col">Workload</th><th scope="col">Today</th><th scope="col">Optimised</th></tr></thead>
            <tbody>
              {lines.map((d) => (
                <tr key={d.label} className="border-t border-line">
                  <th scope="row" className="py-1 font-medium">{d.label}</th>
                  <td>{usd(d.current)}</td>
                  <td>{usd(d.optimised)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </figure>
    </section>
  );
}
