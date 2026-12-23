import { z } from "zod";
import { isValidReportId } from "@/lib/report/id";
import { LEAD_INTENTS } from "@/lib/store/types";

export const SPEND_BANDS = ["under_1k", "1k_10k", "10k_50k", "over_50k", "not_sure"] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];
export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_1k: "Under $1,000 / month",
  "1k_10k": "$1,000 – $10,000 / month",
  "10k_50k": "$10,000 – $50,000 / month",
  over_50k: "Over $50,000 / month",
  not_sure: "Not sure",
};

/** Strip control characters (blocks header/log injection), collapse to null if empty. */
const cleanText = (max: number) =>
  z
    .string()
    .max(max * 2) // generous pre-limit so a huge string is rejected before processing
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max, `Keep this under ${max} characters`))
    .transform((s) => (s === "" ? null : s))
    .nullish()
    .transform((v) => v ?? null);

export const leadBodySchema = z.object({
  reportId: z.string().refine(isValidReportId, "Unknown report"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email is too long")
    .pipe(z.email({ message: "Enter a valid email address" })),
  company: cleanText(100),
  role: cleanText(80),
  spendBand: z.enum(SPEND_BANDS).nullish().transform((v) => v ?? null),
  intent: z.enum(LEAD_INTENTS),
  /** Honeypot: hidden from people, filled by naive bots. */
  website: z.string().max(500).optional(),
});
export type LeadBody = z.infer<typeof leadBodySchema>;
