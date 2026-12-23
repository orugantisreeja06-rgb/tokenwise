import { describe, expect, it } from "vitest";
import { createGeminiClient, type LlmClient } from "@/lib/intake/client";
import {
  ABSOLUTE_DAILY_CEILING_USD,
  createGuard,
  resolveDailyBudget,
  worstCaseCallCostUsd,
} from "@/lib/intake/guards";
import { handleIntake } from "@/lib/intake/handler";
import { MAX_INTAKE_CHARS } from "@/lib/intake/prompt";

const GOOD = JSON.stringify({
  lines: [{ name: "bot", requestsPerMonth: 1000, inferred: [] }],
});

function fakeClient(replyText = GOOD) {
  const calls: string[] = [];
  const client: LlmClient = {
    complete: async ({ user }) => {
      calls.push(user);
      return replyText;
    },
  };
  return { client, calls };
}

function guard(over: Partial<Parameters<typeof createGuard>[0]> = {}) {
  return createGuard({
    maxPerWindow: 3,
    windowMs: 60_000,
    dailyBudgetUsd: 1,
    costPerCallUsd: 0.001,
    now: () => 1_000_000,
    ...over,
  });
}

const post = (text: unknown, ip = "1.2.3.4") =>
  new Request("http://x/api/intake", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ text }),
  });
const body = async (r: Response) => (await r.json()) as Record<string, unknown>;
const OK_TEXT = "about 1000 chats a month on a flagship model";

describe("intake endpoint", () => {
  it("says AI is unavailable (no fake answer) when no key is configured", async () => {
    const res = await handleIntake(post(OK_TEXT), { client: null, guard: guard() });
    expect(res.status).toBe(503);
    expect(await body(res)).toMatchObject({ ok: false, code: "ai_not_configured" });
  });

  it("rejects over-long and too-short input before calling the model", async () => {
    const { client, calls } = fakeClient();
    const long = await handleIntake(post("x".repeat(MAX_INTAKE_CHARS + 1)), { client, guard: guard() });
    const short = await handleIntake(post("hi"), { client, guard: guard() });
    expect(long.status).toBe(400);
    expect(short.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("returns validated lines on success", async () => {
    const { client } = fakeClient();
    const res = await handleIntake(post(OK_TEXT), { client, guard: guard() });
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ ok: true, source: "llm" });
  });

  it("rate limits per IP and sets Retry-After, without calling the model again", async () => {
    const { client, calls } = fakeClient();
    const g = guard();
    for (let i = 0; i < 3; i++) await handleIntake(post(OK_TEXT, "9.9.9.9"), { client, guard: g });
    const blocked = await handleIntake(post(OK_TEXT, "9.9.9.9"), { client, guard: g });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(calls).toHaveLength(3);
    const other = await handleIntake(post(OK_TEXT, "8.8.8.8"), { client, guard: g });
    expect(other.status).toBe(200);
  });

  it("stops at the daily spend cap and tells the user the form still works", async () => {
    const { client, calls } = fakeClient();
    const g = guard({ dailyBudgetUsd: 0.0025, maxPerWindow: 100 });
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      statuses.push((await handleIntake(post(OK_TEXT, `ip${i}`), { client, guard: g })).status);
    }
    expect(statuses).toEqual([200, 200, 503, 503, 503]);
    expect(calls).toHaveLength(2);
    const last = await body(await handleIntake(post(OK_TEXT, "z"), { client, guard: g }));
    expect(last).toMatchObject({ code: "daily_cap" });
    expect(String(last.message)).toMatch(/form below/i);
  });

  it("resets the daily cap on a new UTC day", async () => {
    let now = Date.UTC(2026, 11, 21, 23, 59);
    const g = guard({ dailyBudgetUsd: 0.001, now: () => now });
    expect(g.check("a").ok).toBe(true);
    expect(g.check("b").ok).toBe(false);
    now = Date.UTC(2026, 11, 22, 0, 1);
    expect(g.check("c").ok).toBe(true);
  });

  it("answers an invalid model reply with an error that points to the manual form", async () => {
    const { client } = fakeClient("sorry, no JSON today");
    const res = await handleIntake(post(OK_TEXT), { client, guard: guard() });
    expect(res.status).toBe(502);
    const b = await body(res);
    expect(b.code).toBe("invalid_output");
    expect(String(b.message)).toMatch(/form below/i);
  });
});

describe("cost safety", () => {
  it("derives a tiny worst-case cost per call from the catalog price", () => {
    const c = worstCaseCallCostUsd("2026-12-21");
    expect(c).toBeGreaterThan(0);
    expect(c).toBeLessThan(0.01);
  });

  it("can never be configured above the $5/day ceiling", () => {
    expect(resolveDailyBudget("500")).toBe(ABSOLUTE_DAILY_CEILING_USD);
    expect(resolveDailyBudget("-1")).toBe(2);
    expect(resolveDailyBudget("abc")).toBe(2);
    expect(resolveDailyBudget(undefined)).toBe(2);
  });

  it("total estimated spend at the cap stays within budget", () => {
    const cost = worstCaseCallCostUsd("2026-12-21");
    // windowMs 0 keeps per-IP history empty so only the spend cap can stop us.
    const g = createGuard({
      maxPerWindow: 1, windowMs: 0, dailyBudgetUsd: 5, costPerCallUsd: cost, now: () => 5,
    });
    const LOOP_BOUND = 50_000; // a broken cap fails the assertion instead of hanging CI
    let allowed = 0;
    while (allowed < LOOP_BOUND && g.check("ip").ok) allowed++;
    expect(allowed).toBeLessThan(LOOP_BOUND);
    expect(allowed * cost).toBeLessThanOrEqual(5);
  });
});


describe("Gemini client (stubbed fetch, no network)", () => {
  it("sends the key in a header, not the body, and returns the text", async () => {
    let seen: { url: string; init: RequestInit } | undefined;

    const stub = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: "hello" }] } },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const out = await createGeminiClient("test-key", stub).complete({
      system: "s",
      user: "u",
      maxTokens: 10,
      signal: new AbortController().signal,
    });

    expect(out).toBe("hello");
    expect(seen?.url).toContain(
  "/v1beta/models/gemini-helium:generateContent",
);
    expect(
      (seen?.init.headers as Record<string, string>)["x-goog-api-key"],
    ).toBe("test-key");
    expect(String(seen?.init.body)).not.toContain("test-key");
  });

  it("throws on a non-OK upstream response", async () => {
    const stub = (async () =>
      new Response("nope", { status: 529 })) as unknown as typeof fetch;

    await expect(
      createGeminiClient("test-key", stub).complete({
        system: "s",
        user: "u",
        maxTokens: 1,
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow(/529/);
  });
});
