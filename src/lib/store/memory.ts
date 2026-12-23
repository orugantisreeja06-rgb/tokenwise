import { workloadSchema } from "@/lib/schemas/workload";
import type { LeadRecord, Stores, StoredReport } from "./types";

/**
 * In-memory stores for local development and tests ONLY. Not durable, not
 * shared between serverless instances. `durable: false` lets the app say so.
 */
export function createMemoryStores(): Stores {
  const reports = new Map<string, StoredReport>();
  const leads = new Map<string, LeadRecord>();
  const hits = new Map<string, { count: number; expires: number }>();
  const spend = new Map<string, number>();

  return {
    durable: false,
    reports: {
      async create(r) {
        if (reports.has(r.id)) throw new Error("duplicate report id");
        reports.set(r.id, structuredClone(r));
      },
      async get(id) {
        const r = reports.get(id);
        if (!r) return null;
        const parsed = workloadSchema.safeParse(r.workload);
        return parsed.success ? { ...structuredClone(r), workload: parsed.data } : null;
      },
    },
    leads: {
      async add(l) {
        const k = `${l.reportId}|${l.email}|${l.intent}`;
        if (leads.has(k)) return "duplicate";
        leads.set(k, { ...l });
        return "created";
      },
    },
    limits: {
      async hit(key, windowMs, now) {
        const idx = Math.floor(now / windowMs);
        const k = `${key}:${idx}`;
        const cur = hits.get(k);
        const next = { count: (cur?.count ?? 0) + 1, expires: (idx + 2) * windowMs };
        hits.set(k, next);
        for (const [hk, v] of hits) if (v.expires < now) hits.delete(hk);
        return next.count;
      },
      async reserveSpend(day, usd, capUsd) {
        const total = (spend.get(day) ?? 0) + usd;
        if (usd > capUsd || total > capUsd) return false;
        spend.set(day, total);
        return true;
      },
    },
  };
}
