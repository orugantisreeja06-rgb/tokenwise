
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

const fail = (
  status: number,
  code: string,
  message: string,
  extra: object = {},
  headers?: Record<string, string>,
) =>
  jsonResponse({ ok: false, code, message, ...extra }, status, headers);

/**
 * Order: cheap checks, rate limit, validation, honeypot, report exists, store,
 * then email.
 *
 * The lead is stored BEFORE sending so a mail outage never loses it.
 * The response only claims emailed: true if the provider accepts it.
 * The submitted email is never echoed back or exposed publicly.
 */
export async function handleLead(
  req: Request,
  deps: LeadDeps,
): Promise<Response> {
  // Check database and rate limiter configuration.
  if (!deps.stores || !deps.limiter) {
    return fail(
      503,
      "storage_not_configured",
      "Saving is not set up on this deployment.",
    );
  }

  // Rate limiting.
  const gate = await deps.limiter.check(clientIp(req));

  if (!gate.ok) {
    return fail(
      429,
      "rate_limited",
      "Too many submissions. Please try again later.",
      {},
      gate.retryAfterSec
        ? { "retry-after": String(gate.retryAfterSec) }
        : undefined,
    );
  }

  // Read and validate request body.
  const body = await readJson(req, 5_000);

  if (!body.ok) {
    return fail(
      body.tooLarge ? 413 : 415,
      "input_invalid",
      body.tooLarge
        ? "That request is too large."
        : "Send a JSON body.",
    );
  }

  const parsed = leadBodySchema.safeParse(body.value);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return fail(
      400,
      "input_invalid",
      issue?.message ?? "Invalid input.",
      { field: String(issue?.path[0] ?? "") },
    );
  }

  const lead = parsed.data;

  // Honeypot protection.
  if (lead.website && lead.website.trim() !== "") {
    return jsonResponse({
      ok: true,
      emailed: false,
      duplicate: false,
    });
  }

  // Verify that the report exists.
  const report = await deps.stores.reports.get(lead.reportId);

  if (!report) {
    return fail(
      404,
      "report_not_found",
      "We could not find that report.",
    );
  }

  // Store the lead before attempting email delivery.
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

  // Send email only when configured and the lead is newly created.
  if (deps.email && result === "created") {
    try {
      const emailMessage = buildLeadEmail(
        lead.intent,
        lead.email,
        `${deps.appUrl}/r/${lead.reportId}`,
      );

      await deps.email.send(emailMessage);

      emailed = true;

      console.info(
        "[TokenWise] Lead email accepted by provider.",
      );
    } catch (error) {
      emailed = false;

      // Do not log the submitted email or API credentials.
      console.error(
        "[TokenWise] Lead email delivery failed:",
        error instanceof Error
          ? error.message
          : "Unknown email provider error",
      );
    }
  } else if (!deps.email) {
    console.warn(
      "[TokenWise] Email provider is not configured.",
    );
  } else if (result === "duplicate") {
    console.info(
      "[TokenWise] Duplicate lead detected. Email not resent.",
    );
  }

  // Report storage success independently of email delivery.
  return jsonResponse({
    ok: true,
    emailed,
    duplicate: result === "duplicate",
  });
}
