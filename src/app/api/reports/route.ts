import { getContext } from "@/lib/server/context";
import { handleCreateReport } from "@/lib/server/reports";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  const ctx = getContext();
  return handleCreateReport(req, { stores: ctx.stores, limiter: ctx.reportLimiter, now: Date.now });
}
