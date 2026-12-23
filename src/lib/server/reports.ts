import { z } from "zod";
import type { Limiter } from "@/lib/limits/limiter";
import { generateReportId } from "@/lib/report/id";
import { workloadSchema } from "@/lib/schemas/workload";
import type { Stores } from "@/lib/store/types";
import { clientIp, jsonResponse, readJson } from "./http";

export interface ReportDeps {
  /** null = no storage configured for this deployment. */
  stores: Stores | null;
  limiter: Limiter | null;
  now: () => number;
}

const MAX_BODY_CHARS = 40_000;
const bodySchema = z.object({ workload: workloadSchema });

const fail = (status: number, code: string, message: string, extra: object = {}, headers?: Record<string, string>) =>
  jsonResponse({ ok: false, code, message, ...extra }, status, headers);

/**
 * Creates a shareable report. The input is re-validated on the server (never
 * trust the client), free-text line names are dropped so nothing private can
 * leak into a public URL, and only the inputs are stored: the numbers are
 * recomputed by the engine whenever the report is viewed.
 */
export async function handleCreateReport(req: Request, deps: ReportDeps): Promise<Response> {
  if (!deps.stores || !deps.limiter) {
    return fail(503, "storage_not_configured", "Saving and sharing is not set up on this deployment. Your results can still be viewed here.");
  }
  const gate = await deps.limiter.check(clientIp(req));
  if (!gate.ok) {
    return fail(429, "rate_limited", "Too many reports from this connection. Please wait a while and try again.", {}, gate.retryAfterSec ? { "retry-after": String(gate.retryAfterSec) } : undefined);
  }
  const body = await readJson(req, MAX_BODY_CHARS);
  if (!body.ok) return fail(body.tooLarge ? 413 : 400, "input_invalid", body.tooLarge ? "That request is too large." : "Send a JSON body.");

  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(400, "input_invalid", parsed.error.issues[0]?.message ?? "Invalid workload.");
  }

  const workload = {
    ...parsed.data.workload,
    lines: parsed.data.workload.lines.map((l) => ({ ...l, name: "" })),
  };
  const id = generateReportId();
  const now = deps.now();
  await deps.stores.reports.create({
    id,
    workload,
    asOf: new Date(now).toISOString().slice(0, 10),
    createdAt: now,
  });
  return jsonResponse({ ok: true, id }, 201);
}
