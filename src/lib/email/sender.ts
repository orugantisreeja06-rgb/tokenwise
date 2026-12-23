
import type { LeadIntent } from "@/lib/store/types";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

/**
 * Resend transactional email sender.
 * Server-side only. Throws detailed errors when sending fails.
 */
export function createResendSender(
  apiKey: string,
  from: string,
  fetchImpl: typeof fetch = fetch,
): EmailSender {
  return {
    async send(m: EmailMessage): Promise<void> {
      if (!apiKey?.trim()) {
        throw new Error("Resend API key is not configured.");
      }

      if (!from?.trim()) {
        throw new Error("Resend sender email is not configured.");
      }

      let res: Response;

      try {
        res = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            authorization: `Bearer ${apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [m.to],
            subject: m.subject,
            text: m.text,
            html: m.html,
          }),
          signal: AbortSignal.timeout(8000),
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unknown network error";

        throw new Error(`Resend network request failed: ${message}`);
      }

      if (!res.ok) {
        let errorBody: string;

        try {
          errorBody = await res.text();
        } catch {
          errorBody = "Could not read Resend error response.";
        }

        throw new Error(
          `Resend returned HTTP ${res.status}: ${errorBody}`,
        );
      }

      console.info(
        "[TokenWise] Resend accepted the email request.",
      );
    },
  };
}

/**
 * Escape HTML special characters.
 */
const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const COPY: Record<
  LeadIntent,
  { subject: string; lead: string }
> = {
  save_report: {
    subject: "Your TokenWise LLM cost report",
    lead: "Here is the link to your LLM cost report.",
  },

  book_call: {
    subject: "Your TokenWise report and your call request",
    lead:
      "Thanks for asking to talk to Meterline about your report. Here is the link to it. Someone from Meterline will follow up.",
  },

  price_alerts: {
    subject: "You are on the TokenWise price-drop list",
    lead:
      "You asked to hear when prices change for the models in your report. Here is the link to it.",
  },
};

/**
 * Builds the transactional email for a lead.
 * The report URL comes from the server's configured app URL.
 */
export function buildLeadEmail(
  intent: LeadIntent,
  to: string,
  reportUrl: string,
): EmailMessage {
  const c = COPY[intent];

  const text = `${c.lead}

${reportUrl}

Savings figures are estimates from published list prices and assume the cheaper model is good enough for your task. Test any change on your own data first.

You received this because this address was entered on TokenWise. If that was not you, ignore this email.`;

  const html = `
    <p>${escapeHtml(c.lead)}</p>

    <p>
      <a href="${escapeHtml(reportUrl)}">
        View your report
      </a>
    </p>

    <p style="color:#555;font-size:13px">
      Savings figures are estimates from published list prices
      and assume the cheaper model is good enough for your task.
      Test any change on your own data first.
    </p>

    <p style="color:#555;font-size:13px">
      You received this because this address was entered on
      TokenWise. If that was not you, ignore this email.
    </p>
  `;

  return {
    to,
    subject: c.subject,
    text,
    html,
  };
}
