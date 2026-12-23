import { describe, expect, it } from "vitest";
import { createLimiter } from "@/lib/limits/limiter";
import { loadPublicReport } from "@/lib/report/load";
import { handleCreateReport } from "@/lib/server/reports";
import { handleLead } from "@/lib/server/leads";
import { createMemoryStores } from "@/lib/store/memory";
import { line } from "./helpers";

const NOW = Date.UTC(2026, 11, 21, 10, 0, 0);

function setup(max = 20) {
  const stores = createMemoryStores();
  const limiter = createLimiter(stores.limits, { scope: "report", maxPerWindow: max, windowMs: 3_600_000, salt: "s", now: () => NOW });
  return { stores, limiter, deps: { stores, limiter, now: () => NOW } };
}
const post = (body: unknown, ip = "1.1.1.1", ct = "application/json") =>
  new Request("http://x/api/reports", { method: "POST", headers: { "content-type": ct, "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) });
const valid = { workload: { lines: [line({ name: "Acme Corp support bot" })] } };

describe("create report", () => {
  it("stores inputs only, drops free-text names, and returns an unguessable id", async () => {
    const { stores, deps } = setup();
    const res = await handleCreateReport(post(valid), deps);
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const stored = await stores.reports.get(id);
    expect(stored?.workload.lines[0]?.name).toBe("");
    expect(JSON.stringify(stored)).not.toContain("Acme");
    expect(stored?.asOf).toBe("2026-12-21");
  });

  it("re-validates on the server and rejects bad, oversized and non-JSON bodies", async () => {
    const { deps } = setup();
    const bad = { workload: { lines: [line({ requestsPerMonth: -1 })] } };
    expect((await handleCreateReport(post(bad), deps)).status).toBe(400);
    expect((await handleCreateReport(post({ workload: { lines: [] } }), deps)).status).toBe(400);
    expect((await handleCreateReport(post("x".repeat(50_000)), deps)).status).toBe(413);
    expect((await handleCreateReport(post("{}", "1.1.1.2", "text/plain"), deps)).status).toBe(400);
  });

  it("rate limits per IP with Retry-After", async () => {
    const { deps } = setup(2);
    for (let i = 0; i < 2; i++) expect((await handleCreateReport(post(valid, "9.9.9.9"), deps)).status).toBe(201);
    const blocked = await handleCreateReport(post(valid, "9.9.9.9"), deps);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect((await handleCreateReport(post(valid, "8.8.8.8"), deps)).status).toBe(201);
  });

  it("says storage is not configured instead of pretending to save", async () => {
    const res = await handleCreateReport(post(valid), { stores: null, limiter: null, now: () => NOW });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "storage_not_configured" });
  });
});

describe("public report privacy", () => {
  it("never contains the email, company or role of anyone who saved the report", async () => {
    const { stores, deps } = setup();
    const { id } = (await (await handleCreateReport(post(valid), deps)).json()) as { id: string };
    const leadLimiter = createLimiter(stores.limits, { scope: "lead", maxPerWindow: 5, windowMs: 3_600_000, salt: "s", now: () => NOW });
    const res = await handleLead(
      new Request("http://x/api/leads", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ reportId: id, email: "secret.person@bigcorp.example", company: "BigCorp Holdings", role: "CTO", spendBand: "over_50k", intent: "book_call" }) }),
      { stores, limiter: leadLimiter, email: null, appUrl: "http://x", now: () => NOW },
    );
    expect(res.status).toBe(200);

    const pub = await loadPublicReport(stores, id);
    const blob = JSON.stringify(pub);
    for (const secret of ["secret.person", "bigcorp", "BigCorp", "CTO", "over_50k", "@"]) {
      expect(blob).not.toContain(secret);
    }
    expect(pub?.summary.full.currentMonthly).toBeGreaterThan(0);
  });

  it("returns nothing for malformed or unknown ids without touching the store", async () => {
    const { stores } = setup();
    expect(await loadPublicReport(stores, "../../etc/passwd")).toBeNull();
    expect(await loadPublicReport(stores, "unknownid123")).toBeNull();
    expect(await loadPublicReport(null, "unknownid123")).toBeNull();
  });

  it("produces identical numbers every time a stored report is viewed (price date is frozen)", async () => {
    const { stores, deps } = setup();
    const { id } = (await (await handleCreateReport(post(valid), deps)).json()) as { id: string };
    const a = await loadPublicReport(stores, id);
    const b = await loadPublicReport(stores, id);
    expect(a?.summary.full.savingsAnnual).toBe(b?.summary.full.savingsAnnual);
  });
});
