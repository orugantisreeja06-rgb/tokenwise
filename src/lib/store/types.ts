import type { Workload } from "@/lib/schemas/workload";

export const LEAD_INTENTS = ["save_report", "book_call", "price_alerts"] as const;
export type LeadIntent = (typeof LEAD_INTENTS)[number];

/**
 * What is stored for a report: the INPUTS and the price date, nothing else.
 * No email, company or free-text line names. The numbers are recomputed from
 * these inputs by the deterministic engine each time the report is viewed.
 */
export interface StoredReport {
  id: string;
  workload: Workload;
  asOf: string;
  createdAt: number;
}

export interface LeadRecord {
  reportId: string;
  email: string;
  company: string | null;
  role: string | null;
  spendBand: string | null;
  intent: LeadIntent;
  createdAt: number;
}

export interface ReportStore {
  create(report: StoredReport): Promise<void>;
  get(id: string): Promise<StoredReport | null>;
}

export interface LeadStore {
  /** Idempotent per (report, email, intent). */
  add(lead: LeadRecord): Promise<"created" | "duplicate">;
}

export interface LimitStore {
  /** Atomically counts one hit in the window containing `now`; returns the new count. */
  hit(key: string, windowMs: number, now: number): Promise<number>;
  /** Atomically adds `usd` to the day's total only if it stays within `capUsd`. */
  reserveSpend(day: string, usd: number, capUsd: number): Promise<boolean>;
}

export interface Stores {
  reports: ReportStore;
  leads: LeadStore;
  limits: LimitStore;
  /** False for the in-memory dev store: data is lost on restart and not shared across instances. */
  durable: boolean;
}
