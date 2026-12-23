import { buildLeadEmail, type EmailSender } from "@/lib/email/sender";
import { leadBodySchema } from "@/lib/leads/schema";
import type { Limiter } from "@/lib/limits/limiter";
import type { Stores } from "@/lib/store/types";
import { clientIp, jsonResponse, readJson } from "./http";

export interface LeadDeps {
  stores: Stores | null;
  limiter: Limiter | null;
  email: EmailSender | null;
  /** Absolute base URL used in emails, e.g. https://tokenwise.example */
  appUrl: string;
  now: () => number;
}

const fail = (status: number, code: string, message: string, extra: object = {}, headers?: Record<string, string>) =>
  jsonResponse({ ok: false, code, message, ...extra }, status, headers);

/**
 * Order: cheap checks, rate limit, validation, honeypot, report exists, store,
 * then email. The lead is stored BEFORE sending so a mail outage never loses
 * it, and the response only claims `emailed: true` if the provider accepted it.
 * The submitted email is never echoed back or exposed anywhere public.
 */
export async function handleLead(req: Request, deps: LeadDeps): Promise<Response> {
  if (!deps.stores || !deps.limiter) {
    return fail(503, "storage_not_configured", "Saving is not set up on this deployment.");
  }
  const gate = await deps.limiter.check(clientIp(req));
  if (!gate.ok) {
    return fail(429, "rate_limited", "Too many submissions. Please try again later.", {}, gate.retryAfterSec ? { "retry-after": String(gate.retryAfterSec) } : undefined);
  }
  const body = await readJson(req, 5_000);
  if (!body.ok) return fail(body.tooLarge ? 413 : 415, "input_invalid", body.tooLarge ? "That request is too large." : "Send a JSON body.");

  const parsed = leadBodySchema.safeParse(body.value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, "input_invalid", issue?.message ?? "Invalid input.", { field: String(issue?.path[0] ?? "") });
  }
  const lead = parsed.data;

  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (lead.website && lead.website.trim() !== "") {
    return jsonResponse({ ok: true, emailed: false, duplicate: false });
  }

  const report = await deps.stores.reports.get(lead.reportId);
  if (!report) return fail(404, "report_not_found", "We could not find that report.");

  const result = await deps.stores.leads.add({
    reportId: lead.reportId,
    email: lead.email,
    company: lead.company,
    role: lead.role,
    spendBand: lead.spendBand,
    intent: lead.intent,
    createdAt: deps.now(),
  });

  let emailed = false;
  if (deps.email && result === "created") {
    try {
      await deps.email.send(buildLeadEmail(lead.intent, lead.email, `${deps.appUrl}/r/${lead.reportId}`));
      emailed = true;
    } catch {
      emailed = false; // stored, but the email failed: say so honestly
    }
  }
  return jsonResponse({ ok: true, emailed, duplicate: result === "duplicate" });
}
