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
 * Resend (https://resend.com) transactional email. Server-only. A failure
 * throws; callers decide what to tell the user (the lead is already stored).
 */
export function createResendSender(
  apiKey: string,
  from: string,
  fetchImpl: typeof fetch = fetch,
): EmailSender {
  return {
    async send(m) {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Resend returned ${res.status}`);
    },
  };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const COPY: Record<LeadIntent, { subject: string; lead: string }> = {
  save_report: {
    subject: "Your TokenWise LLM cost report",
    lead: "Here is the link to your LLM cost report.",
  },
  book_call: {
    subject: "Your TokenWise report and your call request",
    lead: "Thanks for asking to talk to Meterline about your report. Here is the link to it. Someone from Meterline will follow up.",
  },
  price_alerts: {
    subject: "You are on the TokenWise price-drop list",
    lead: "You asked to hear when prices change for the models in your report. Here is the link to it.",
  },
};

/**
 * No user-supplied text goes into the message except the recipient address,
 * so there is nothing to inject. The URL is built from our own base URL and a
 * validated report id.
 */
export function buildLeadEmail(intent: LeadIntent, to: string, reportUrl: string): EmailMessage {
  const c = COPY[intent];
  const text = `${c.lead}\n\n${reportUrl}\n\nSavings figures are estimates from published list prices and assume the cheaper model is good enough for your task. Test any change on your own data first.\n\nYou received this because this address was entered on TokenWise. If that was not you, ignore this email.`;
  const html = `<p>${escapeHtml(c.lead)}</p><p><a href="${escapeHtml(reportUrl)}">View your report</a></p><p style="color:#555;font-size:13px">Savings figures are estimates from published list prices and assume the cheaper model is good enough for your task. Test any change on your own data first.</p><p style="color:#555;font-size:13px">You received this because this address was entered on TokenWise. If that was not you, ignore this email.</p>`;
  return { to, subject: c.subject, text, html };
}
