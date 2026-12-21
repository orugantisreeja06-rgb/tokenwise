import { describe, expect, it } from "vitest";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { PROVIDER_LABELS } from "@/lib/pricing/types";
import { TIER_PLACEMENTS } from "@/lib/tiers/tiers";

describe("price catalog integrity", () => {
  it("covers at least six providers with flagship, and small models where offered", () => {
    const providers = new Set(MODEL_CATALOG.map((m) => m.provider));
    expect(providers.size).toBeGreaterThanOrEqual(6);
    for (const p of Object.keys(PROVIDER_LABELS)) {
      const sizes = new Set(MODEL_CATALOG.filter((m) => m.provider === p).map((m) => m.size));
      expect(sizes.has("flagship")).toBe(true);
      expect(sizes.has("small")).toBe(true);
    }
  });

  it("gives every price a source URL, a check date and a tier placement", () => {
    for (const m of MODEL_CATALOG) {
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(TIER_PLACEMENTS[m.id], `placement for ${m.id}`).toBeDefined();
    }
  });

  it("keeps price schedules sorted and prices non-negative", () => {
    for (const m of MODEL_CATALOG) {
      const dates = m.schedule.map((p) => p.effectiveFrom);
      expect([...dates].sort()).toEqual(dates);
      for (const p of m.schedule) {
        expect(p.inputPerM).toBeGreaterThanOrEqual(0);
        expect(p.outputPerM).toBeGreaterThanOrEqual(0);
        if (p.cacheReadPerM !== null) expect(p.cacheReadPerM).toBeLessThanOrEqual(p.inputPerM);
      }
    }
  });
});
