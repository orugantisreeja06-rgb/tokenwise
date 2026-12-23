import { describe, expect, it } from "vitest";
import { buildLeadEmail, createResendSender, type EmailMessage, type EmailSender } from "@/lib/email/sender";
import { leadBodySchema } from "@/lib/leads/schema";
import { createLimiter } from "@/lib/limits/limiter";
import { handleLead } from "@/lib/server/leads";
import { createMemoryStores } from "@/lib/store/memory";
import { line } from "./helpers";

const NOW = 5_000_000_000;
async function setup(opts: { email?: EmailSender | null; max?: number } = {}) {
  const stores = createMemoryStores();
  await stores.reports.create({ id: "report12345", workload: { lines: [line({ name: "" })] }, asOf: "2026-12-21", createdAt: 1 });
  const limiter = createLimiter(stores.limits, { scope: "lead", maxPerWindow: opts.max ?? 5, windowMs: 3_600_000, salt: "s", now: () => NOW });
  const sent: EmailMessage[] = [];
  const email: EmailSender | null = opts.email === undefined ? { send: async (m) => void sent.push(m) } : opts.email;
  return { stores, sent, deps: { stores, limiter, email, appUrl: "https://tw.example", now: () => NOW } };
}
const body = (over: Record<string, unknown> = {}) => ({ reportId: "report12345", email: "Jane@Example.com", intent: "save_report", ...over });
const post = (b: unknown, ip = "2.2.2.2") =>
  new Request("http://x/api/leads", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(b) });
const json = async (r: Response) => (await r.json()) as Record<string, unknown>;

describe("lead validation", () => {
  it("normalises email and optional fields, and strips control characters", () => {
    const r = leadBodySchema.parse(body({ company: "  Acme\r\nBcc: evil@x.com ", role: "", spendBand: "1k_10k" }));
    expect(r.email).toBe("jane@example.com");
    expect(r.company).toBe("Acme Bcc: evil@x.com");
    expect(r.role).toBeNull();
    expect(r.spendBand).toBe("1k_10k");
  });

  it("rejects malformed emails, header-injection attempts, long fields and bad enums", () => {
    for (const email of ["", "nope", "a@b", "a@b.com\nBcc: x@y.com", "x".repeat(260) + "@e.com", "a b@e.com"]) {
      expect(leadBodySchema.safeParse(body({ email })).success, email).toBe(false);
    }
    expect(leadBodySchema.safeParse(body({ company: "x".repeat(101) })).success).toBe(false);
    expect(leadBodySchema.safeParse(body({ spendBand: "lots" })).success).toBe(false);
    expect(leadBodySchema.safeParse(body({ intent: "spam_me" })).success).toBe(false);
    expect(leadBodySchema.safeParse(body({ reportId: "../x" })).success).toBe(false);
  });
});

describe("lead handler", () => {
  it("stores the lead, emails a link built from our own URL, and reports emailed: true", async () => {
    const { deps, sent } = await setup();
    const res = await handleLead(post(body()), deps);
    expect(await json(res)).toEqual({ ok: true, emailed: true, duplicate: false });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("jane@example.com");
    expect(sent[0]!.text).toContain("https://tw.example/r/report12345");
  });

  it("never echoes the email back in any response", async () => {
    const { deps } = await setup();
    const ok = await (await handleLead(post(body()), deps)).text();
    const dup = await (await handleLead(post(body()), deps)).text();
    const bad = await (await handleLead(post(body({ company: "x".repeat(300) })), deps)).text();
    for (const t of [ok, dup, bad]) expect(t.toLowerCase()).not.toContain("jane@example.com");
  });

  it("is idempotent: a repeat submission is a duplicate and sends no second email", async () => {
    const { deps, sent } = await setup();
    await handleLead(post(body()), deps);
    const again = await json(await handleLead(post(body()), deps));
    expect(again).toMatchObject({ ok: true, duplicate: true, emailed: false });
    expect(sent).toHaveLength(1);
  });

  it("keeps the lead and says emailed: false when email is not configured", async () => {
    const { deps } = await setup({ email: null });
    expect(await json(await handleLead(post(body()), deps))).toEqual({ ok: true, emailed: false, duplicate: false });
  });

  it("keeps the lead and says emailed: false when the provider fails", async () => {
    const { deps, stores } = await setup({ email: { send: async () => { throw new Error("503"); } } });
    expect(await json(await handleLead(post(body()), deps))).toMatchObject({ ok: true, emailed: false });
    expect(await stores.leads.add({ reportId: "report12345", email: "jane@example.com", company: null, role: null, spendBand: null, intent: "save_report", createdAt: 1 })).toBe("duplicate");
  });

  it("silently drops honeypot submissions: success shape, nothing stored, nothing sent", async () => {
    const { deps, sent, stores } = await setup();
    const res = await handleLead(post(body({ website: "http://spam.example" })), deps);
    expect(await json(res)).toMatchObject({ ok: true });
    expect(sent).toHaveLength(0);
    expect(await stores.leads.add({ reportId: "report12345", email: "jane@example.com", company: null, role: null, spendBand: null, intent: "save_report", createdAt: 1 })).toBe("created");
  });

  it("rejects an unknown report, non-JSON content and oversized bodies", async () => {
    const { deps } = await setup();
    expect((await handleLead(post(body({ reportId: "doesnotexist1" })), deps)).status).toBe(404);
    const form = new Request("http://x", { method: "POST", headers: { "content-type": "text/plain" }, body: "email=a@b.com" });
    expect((await handleLead(form, deps)).status).toBe(415);
    expect((await handleLead(post(body({ company: "x".repeat(6000) })), deps)).status).toBe(413);
  });

  it("rate limits per IP", async () => {
    const { deps } = await setup({ max: 2 });
    await handleLead(post(body({ email: "a@example.com" }), "3.3.3.3"), deps);
    await handleLead(post(body({ email: "b@example.com" }), "3.3.3.3"), deps);
    const blocked = await handleLead(post(body({ email: "c@example.com" }), "3.3.3.3"), deps);
    expect(blocked.status).toBe(429);
    expect((await handleLead(post(body({ email: "c@example.com" }), "4.4.4.4"), deps)).status).toBe(200);
  });

  it("refuses to save when storage is not configured", async () => {
    const { deps } = await setup();
    expect((await handleLead(post(body()), { ...deps, stores: null })).status).toBe(503);
  });
});

describe("transactional email", () => {
  it("builds a message with a link and the estimate caveat, with all HTML escaped", () => {
    const m = buildLeadEmail("book_call", "a@example.com", 'https://tw.example/r/abc"><script>');
    expect(m.html).not.toContain("<script>");
    expect(m.text).toMatch(/estimates/i);
    expect(m.subject).toMatch(/call request/i);
  });

  it("Resend client sends a bearer token in a header, never in the body (stubbed fetch)", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const stub = (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    await createResendSender("re_secret", "TokenWise <r@x.example>", stub).send(buildLeadEmail("save_report", "a@example.com", "https://tw.example/r/abc"));
    expect(seen?.url).toBe("https://api.resend.com/emails");
    expect((seen?.init.headers as Record<string, string>).authorization).toBe("Bearer re_secret");
    expect(String(seen?.init.body)).not.toContain("re_secret");
  });

  it("surfaces a provider error so the caller can report emailed: false", async () => {
    const stub = (async () => new Response("no", { status: 422 })) as unknown as typeof fetch;
    await expect(createResendSender("k", "f", stub).send(buildLeadEmail("save_report", "a@example.com", "https://x"))).rejects.toThrow(/422/);
  });
});
