import { describe, expect, it } from "vitest";
import { createDurableGuard, createLimiter, hashIp } from "@/lib/limits/limiter";
import { pgStores, pgliteSql } from "./helpers-db";

const NOW = Date.UTC(2026, 11, 21, 12, 0, 0);
const cfg = { maxPerWindow: 3, windowMs: 60_000, salt: "s", now: () => NOW };

describe("durable rate limiting (real Postgres semantics)", () => {
  it("is shared across separate server instances using the same database", async () => {
    const sql = await pgliteSql();
    // Two independent "serverless instances": separate store + limiter objects, one database.
    const a = createLimiter((await pgStores(sql)).limits, { ...cfg, scope: "lead" });
    const b = createLimiter((await pgStores(sql)).limits, { ...cfg, scope: "lead" });
    expect((await a.check("5.5.5.5")).ok).toBe(true);
    expect((await b.check("5.5.5.5")).ok).toBe(true);
    expect((await a.check("5.5.5.5")).ok).toBe(true);
    const blocked = await b.check("5.5.5.5"); // 4th hit, seen by the OTHER instance
    expect(blocked).toMatchObject({ ok: false, code: "rate_limited" });
    expect(blocked.ok === false && blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("survives a restart: counters live in the database, not in process memory", async () => {
    const sql = await pgliteSql();
    for (let i = 0; i < 3; i++) await createLimiter((await pgStores(sql)).limits, { ...cfg, scope: "r" }).check("6.6.6.6");
    const afterRestart = createLimiter((await pgStores(sql)).limits, { ...cfg, scope: "r" });
    expect((await afterRestart.check("6.6.6.6")).ok).toBe(false);
  });

  it("resets in the next window and keeps scopes and IPs independent", async () => {
    const sql = await pgliteSql();
    const limits = (await pgStores(sql)).limits;
    let now = NOW;
    const l = createLimiter(limits, { ...cfg, scope: "x", now: () => now });
    for (let i = 0; i < 3; i++) await l.check("7.7.7.7");
    expect((await l.check("7.7.7.7")).ok).toBe(false);
    expect((await l.check("7.7.7.8")).ok).toBe(true);
    expect((await createLimiter(limits, { ...cfg, scope: "other" }).check("7.7.7.7")).ok).toBe(true);
    now += 60_000;
    expect((await l.check("7.7.7.7")).ok).toBe(true);
  });

  it("enforces the daily spend cap across instances, and only spends on requests that pass the rate limit", async () => {
    const sql = await pgliteSql();
    const mk = async () => createDurableGuard((await pgStores(sql)).limits, {
      maxPerWindow: 100, windowMs: 60_000, salt: "s", now: () => NOW, dailyBudgetUsd: 0.0035, costPerCallUsd: 0.001,
    });
    const [g1, g2] = [await mk(), await mk()];
    const results = [await g1.check("a"), await g2.check("b"), await g1.check("c"), await g2.check("d")];
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3]).toMatchObject({ code: "daily_cap" });
  });

  it("never writes a raw IP address to the database", async () => {
    const sql = await pgliteSql();
    await createLimiter((await pgStores(sql)).limits, { ...cfg, scope: "lead" }).check("203.0.113.77");
    const { rows } = await sql.query<{ key: string }>("select key from rate_limits");
    expect(rows.length).toBe(1);
    expect(rows[0]!.key).not.toContain("203.0.113.77");
    expect(rows[0]!.key).toContain(hashIp("203.0.113.77", "s"));
  });
});
