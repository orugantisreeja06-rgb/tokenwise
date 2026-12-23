import { OG_SIZE, renderOgImage } from "@/lib/report/og-image";

export const runtime = "nodejs";
export const alt = "TokenWise LLM cost report";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return renderOgImage(id);
}
