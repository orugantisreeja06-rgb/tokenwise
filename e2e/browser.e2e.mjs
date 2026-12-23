// Real-browser end-to-end checks (NOT run in CI: needs a running server, a database and Chromium).
// One-off setup:  npm i --no-save playwright-core axe-core
// Run (see README "Browser e2e"):
//   node e2e/browser.e2e.mjs ui              http://localhost:3111   (DB-backed server)
//   node e2e/browser.e2e.mjs after-restart   http://localhost:3111   (restart the app server in between)
//   node e2e/browser.e2e.mjs no-db           http://localhost:3112   (server with no DATABASE_URL)
// Env: CHROMIUM_PATH=/path/to/chromium
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const RID = join(tmpdir(), "tokenwise-e2e-rid");
const exe = process.env.CHROMIUM_PATH; // path to a Chromium / chrome-headless-shell binary
if (!exe) throw new Error("Set CHROMIUM_PATH");
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const phase = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3111";
const log = (k, v) => console.log(k.padEnd(52), v);
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" && !/503|Failed to load resource/.test(m.text())) errors.push("console: " + m.text()); });

async function axe(label) {
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((v) => `${v.id}(${v.nodes.length}): ${v.help}`));
  log(`a11y violations [${label}]`, r.length ? JSON.stringify(r) : "none");
}
async function fillForm() {
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForSelector("form[aria-label='Workload details']");
  await page.selectOption("select[id$='-currentModelId']", "openai/gpt-6.3-astra");
  await page.fill("input[id$='-requestsPerMonth']", "40k");
  await page.fill("input[id$='-inputTokens']", "3,000");
  await page.fill("input[id$='-outputTokens']", "400");
  await page.fill("input[id$='-repeatedPrefixPct']", "70");
  await page.fill("input[id$='-name']", "Acme secret bot");
}

if (phase === "ui") {
  // Phase 4 behaviours still work
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForSelector("form[aria-label='Workload details']");
  await page.click("text=Calculate my savings");
  log("P4 validation errors shown", (await page.locator("[id$='-error']").count()) >= 3);
  await fillForm();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("form[aria-label='Workload details']");
  log("P4 persistence after reload", await page.inputValue("input[id$='-requestsPerMonth']"));
  await page.click("text=Use an example"); await page.click("text=Fill the form for me");
  await page.waitForSelector("[role=alert]:has-text('not switched on')");
  log("P4 AI-unavailable fallback", true);
  await page.click("button:has-text('Clear form')");

  // Phase 5 flow
  await fillForm();
  await Promise.all([page.waitForURL(/\/r\/[A-Za-z0-9_-]+$/), page.click("text=Calculate my savings")]);
  await page.waitForSelector("#report");
  const url = page.url(); const id = url.split("/r/")[1];
  log("navigated to shareable URL", url);
  writeFileSync(RID, id);
  log("headline cards", JSON.stringify(await page.locator("#report dl dd").allInnerTexts()));
  log("upper-bound badge + label", (await page.locator("#report dl dt").nth(2).innerText()).replace(/\n/g, " "));
  log("keep-models / independent / Meterline lines", JSON.stringify(await page.locator("#report ul.grid li").allInnerTexts()));
  log("upper-bound warning shown", (await page.locator("text=Treat the headline as an upper bound").count()) === 1);
  log("charts rendered (recharts svgs)", await page.locator(".recharts-surface").count());
  log("top-three rows for the line", await page.locator("section[aria-label^='Workload 1'] tbody tr").count());
  log("lever steps listed", await page.locator("ol.grid li").count());
  log("workload table shows baseline model", await page.locator("table:has-text('GPT-6.3 Astra')").count() > 0);
  log("pricing disclosures shown", (await page.locator("#method-h ~ div li").count()) + " items");
  log("private name 'Acme' in page", (await page.content()).includes("Acme"));

  await page.click("text=Copy share link");
  await page.waitForSelector("text=Link copied");
  log("clipboard == page URL", (await page.evaluate(() => navigator.clipboard.readText())) === url);

  // lead capture
  await page.fill("#lead-email", "not-an-email"); await page.click("button:has-text('Email me this report')");
  await page.waitForSelector("[role=alert]:has-text('valid email')"); log("bad email rejected by server", true);
  await page.fill("#lead-email", "Secret.Person@bigcorp.example");
  await page.fill("#lead-company", "BigCorp"); await page.selectOption("#lead-band", "10k_50k");
  await page.click("button:has-text('Email me this report')");
  await page.waitForSelector("[role=status]:has-text('Saved')");
  log("lead saved, honest about no email", (await page.locator("#lead-h ~ p[role=status]").innerText()).slice(0, 70));
  log("email/company in rendered page", /secret\.person|bigcorp/i.test(await page.content()));
  await axe("results page");
  await page.screenshot({ path: "results-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.reload({ waitUntil: "networkidle" });
  log("mobile: horizontal overflow", await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1));
  await page.screenshot({ path: "results-mobile.png", fullPage: false });
}

if (phase === "after-restart") {
  const id = readFileSync(RID, "utf8").trim();
  const res = await page.goto(`${base}/r/${id}`, { waitUntil: "networkidle" });
  log("report survives server restart (status)", res.status());
  log("same headline numbers", JSON.stringify(await page.locator("#report dl dd").allInnerTexts()));
  await page.fill("#lead-email", "Secret.Person@bigcorp.example"); await page.click("button:has-text('Email me this report')");
  await page.waitForSelector("[role=status]:has-text('already signed up')");
  log("duplicate lead recognised after restart (durable)", true);
  const nf = await page.goto(`${base}/r/nonexistent12`);
  log("unknown report -> 404 page", `${nf.status()} ${await page.locator("h1").innerText()}`);

  // low-savings report -> honest message + price-alert signup
  const r = await fetch(`${base}/api/reports`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workload: { lines: [{ id: "z", name: "", currentModelId: "openai/gpt-6-luna", requestsPerMonth: 3000, inputTokens: 300, outputTokens: 20, task: "classification", quality: "cheapest", repeatedPrefixShare: 0, batchableShare: 0, cachingEnabledToday: false }] } }) });
  const low = (await r.json()).id;
  await page.goto(`${base}/r/${low}`, { waitUntil: "networkidle" });
  log("low band: honest 'already efficient' message", await page.locator("text=Your setup already looks efficient").count() === 1);
  log("low band: price-alert form", await page.locator("h2:has-text('Tell me when prices drop for my stack')").count() === 1);
  log("low band: no 'Up to' hype / Meterline pitch", (await page.locator("text=big enough to talk about capacity").count()) === 0);
  await page.fill("#lead-email", "tiny@startup.example"); await page.click("button:has-text('Notify me')");
  await page.waitForSelector("[role=status]:has-text('Saved')"); log("price-alert signup accepted", true);
  await page.screenshot({ path: "low-band.png", fullPage: true });

  // high band shows Meterline prominently
  const r2 = await fetch(`${base}/api/reports`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workload: { lines: [{ id: "h", name: "", currentModelId: "openai/gpt-6.3-astra", requestsPerMonth: 2000000, inputTokens: 3000, outputTokens: 400, task: "chat", quality: "good-enough", repeatedPrefixShare: 0.7, batchableShare: 0.2, cachingEnabledToday: false }] } }) });
  await page.goto(`${base}/r/${(await r2.json()).id}`, { waitUntil: "networkidle" });
  log("high band: Meterline panel", await page.locator("text=big enough to talk about capacity").count() === 1);
  log("high band: call opt-in checkbox", await page.locator("text=Also have Meterline contact me").count() === 1);
}

if (phase === "no-db") {
  await fillForm();
  await page.click("text=Calculate my savings");
  await page.waitForSelector("#report");
  log("no DB: still on home page (local results)", new URL(page.url()).pathname === "/");
  log("no DB: notice shown", (await page.locator("#report [role=status]").first().innerText()).slice(0, 90));
  log("no DB: headline numbers", JSON.stringify(await page.locator("#report dl dd").allInnerTexts()));
  log("no DB: no share/lead UI", (await page.locator("text=Copy share link").count()) === 0 && (await page.locator("#lead-email").count()) === 0);
}
log("browser errors", JSON.stringify(errors));
await browser.close();
