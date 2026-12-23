import { describe, expect, it } from "vitest";
import { generateReportId, isValidReportId } from "@/lib/report/id";
import type { LeadRecord, StoredReport } from "@/lib/store/types";
import { line } from "./helpers";
import { storeFactories } from "./helpers-db";

const report = (id = generateReportId()): StoredReport => ({
  id,
  workload: { lines: [line({ name: "" })] },
  asOf: "2026-12-21",
  createdAt: 1_000,
});
const lead = (reportId: string, over: Partial<LeadRecord> = {}): LeadRecord => ({
  reportId, email: "a@example.com", company: null, role: null, spendBand: null,
  intent: "save_report", createdAt: 2_000, ...over,
});

describe.each(storeFactories)("store contract: %s", (_name, make) => {
  it("round-trips a report and returns null for unknown ids", async () => {
    const s = await make();
    const r = report();
    await s.reports.create(r);
    expect(await s.reports.get(r.id)).toEqual(r);
    expect(await s.reports.get("doesnotexist1")).toBeNull();
  });

  it("stores each lead once per (report, email, intent)", async () => {
    const s = await make();
    const r = report();
    await s.reports.create(r);
    expect(await s.leads.add(lead(r.id))).toBe("created");
    expect(await s.leads.add(lead(r.id))).toBe("duplicate");
    expect(await s.leads.add(lead(r.id, { intent: "book_call" }))).toBe("created");
    expect(await s.leads.add(lead(r.id, { email: "b@example.com" }))).toBe("created");
  });

  it("counts rate-limit hits per window and starts a fresh count in the next window", async () => {
    const s = await make();
    const t = 10 * 60_000;
    expect(await s.limits.hit("k", 60_000, t)).toBe(1);
    expect(await s.limits.hit("k", 60_000, t + 1000)).toBe(2);
    expect(await s.limits.hit("other", 60_000, t)).toBe(1);
    expect(await s.limits.hit("k", 60_000, t + 60_000)).toBe(1);
  });

  it("never lets concurrent spend reservations exceed the cap", async () => {
    const s = await make();
    // cap 1.00, 0.10 each, 40 simultaneous attempts -> exactly 10 may succeed
    const results = await Promise.all(
      Array.from({ length: 40 }, () => s.limits.reserveSpend("2026-12-21", 0.1, 1.0)),
    );
    expect(results.filter(Boolean).length).toBe(10);
    // a new day has its own budget
    expect(await s.limits.reserveSpend("2026-12-22", 0.1, 1.0)).toBe(true);
    // a single call larger than the cap is refused outright
    expect(await s.limits.reserveSpend("2026-12-23", 2, 1.0)).toBe(false);
  });
});

describe("postgres store specifics", () => {
  it("refuses a lead for a report that does not exist (foreign key)", async () => {
    const { pgStores } = await import("./helpers-db");
    const s = await pgStores();
    await expect(s.leads.add(lead("nope-nope-nope"))).rejects.toThrow();
  });

  it("returns null instead of corrupt data when a stored workload no longer validates", async () => {
    const { pgliteSql, pgStores } = await import("./helpers-db");
    const sql = await pgliteSql();
    const s = await pgStores(sql);
    const r = report();
    await s.reports.create(r);
    await sql.query("update reports set workload = $1::jsonb where id = $2", [
      JSON.stringify({ lines: [{ id: "x", requestsPerMonth: -5 }] }),
      r.id,
    ]);
    expect(await s.reports.get(r.id)).toBeNull();
  });
});

describe("report ids", () => {
  it("are url-safe, unique and validated before any lookup", () => {
    const ids = new Set(Array.from({ length: 2000 }, generateReportId));
    expect(ids.size).toBe(2000);
    for (const id of ids) expect(isValidReportId(id)).toBe(true);
    for (const bad of ["", "short", "has space!!!!", "../../etc/passwd", "a".repeat(40), 42, null]) {
      expect(isValidReportId(bad)).toBe(false);
    }
  });
});
