// Generates PRICING_SOURCES.md from the catalog so docs can never drift from code.
// Run: node --experimental-strip-types scripts/gen-pricing-sources.mjs
import { writeFileSync } from "node:fs";
import { MODEL_CATALOG } from "../src/lib/pricing/catalog.ts";

const LABELS = {
  openai: "OpenAI", anthropic: "Anthropic", google: "Google (Gemini)",
  mistral: "Mistral", deepseek: "DeepSeek", groq: "Groq (open-weight hosting)",
};
const STATUS = {
  "official-page": "verified on the official page",
  "official-excerpt": "official domain, read from a search excerpt (page not opened in full)",
  "official-page-older-snapshot": "official page, but the retrieved copy is OLDER than the check date — re-verify",
  "secondary-only": "NOT confirmed at the source — price comes from third-party trackers; excluded from recommendations",
};
const f = (n) => (n === null ? "n/a" : `$${n}`);

let out = `# PRICING_SOURCES.md

Generated from \`src/lib/pricing/catalog.ts\` by \`scripts/gen-pricing-sources.mjs\`. Do not edit by hand.

All prices are USD per 1M tokens, Standard tier, short-context rates. Where a model has a
scheduled price change, every price point is listed with its effective date; the engine
resolves the price for the report date.

**Verification levels** (also shown next to prices in the app):
- ${Object.values(STATUS).join("\n- ")}

`;
const byProvider = Map.groupBy(MODEL_CATALOG, (m) => m.provider);
for (const [provider, models] of byProvider) {
  out += `## ${LABELS[provider]}\n\n`;
  for (const m of models) {
    for (const p of m.schedule) {
      const from = p.effectiveFrom.startsWith("2000") ? "" : ` (from ${p.effectiveFrom})`;
      out += `- ${m.name}${from}: input ${f(p.inputPerM)} / output ${f(p.outputPerM)} per 1M tokens — ${m.sourceUrl} — checked ${m.checkedOn}\n`;
      out += `  - Prompt caching: write ${f(p.cacheWritePerM)} / read ${f(p.cacheReadPerM)} per 1M tokens (write n/a = misses billed at normal input)\n`;
      out += `  - Batch: ${p.batch ? `input ${f(p.batch.inputPerM)} / output ${f(p.batch.outputPerM)}; cached read in batch ${f(p.batch.cacheReadPerM)}` : "no verified batch price — none assumed"}\n`;
    }
    out += `  - Status: ${STATUS[m.verification]}\n`;
    for (const n of m.notes) out += `  - Note: ${n}\n`;
  }
  out += "\n";
}
out += `## Known gaps (read before trusting a number)

- **Groq**: groq.com/pricing now redirects to the homepage and console.groq.com/docs/models could not be opened in the session that built this catalog. The Dec 2026 gpt-oss prices come from several trackers that report reading Groq's page on Dec 4, 7 and 16. Until someone confirms them at the source, Groq models are selectable as a *current* model but are never recommended.
- **Gemini**: the retrieved copy of the official page is dated 2026-10-19. It announces the Dec 1 2026 (Argon) and Jan 1 2027 (3.8 Flash) increases in advance, but anything published after Oct 19 is not reflected.
- **Mistral**: only the Standard tab was read. Batch rates exist on the page but were not captured, so no Mistral batch discount is assumed. A few Mistral models (Mistral 5 Nano/Flash) appear on the page with non-round prices that may include a modifier, so they were left out.
- **DeepSeek**: peak-hour prices are used as list price; off-peak is half.
- **Tokenizers**: Claude 4.7+ models produce ~30% more tokens for the same text than older tokenizers (per Anthropic). Token counts the user enters for one provider are not exactly transferable to another; the engine does not adjust for this.
- **Legacy models** (e.g. GPT-4-class) are not in the catalog because no current official price was verified for them.
`;
writeFileSync("PRICING_SOURCES.md", out);
console.log("wrote PRICING_SOURCES.md", out.length, "chars");
