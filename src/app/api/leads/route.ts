import { getContext } from "@/lib/server/context";
import { handleLead } from "@/lib/server/leads";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  const ctx = getContext();
  return handleLead(req, {
    stores: ctx.stores,
    limiter: ctx.leadLimiter,
    email: ctx.email,
    appUrl: ctx.appUrl,
    now: Date.now,
  });
}
