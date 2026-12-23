import { handleIntake } from "@/lib/intake/handler";
import { getContext } from "@/lib/server/context";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  const ctx = getContext();
  return handleIntake(req, { client: ctx.llm, guard: ctx.intakeGuard });
}
