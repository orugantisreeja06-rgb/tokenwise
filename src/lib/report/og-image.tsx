import { ImageResponse } from "next/og";
import { loadPublicReport } from "./load";
import { ogCopy } from "./summary";
import { getContext } from "@/lib/server/context";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Renders the share card. Shows only what the public page already shows
 * (savings and monthly totals); never email, company or names.
 */
export async function renderOgImage(id: string): Promise<ImageResponse> {
  const report = await loadPublicReport(getContext().stores, id);
  const og = report ? ogCopy(report.summary) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", padding: 64, color: "#f1f5f9",
          background: "linear-gradient(135deg, #0b0f1a 0%, #1e1b4b 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#a5b4fc" }}>TokenWise</div>
        {og ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 38, color: "#cbd5e1" }}>
              {og.efficient ? "This LLM workload is" : og.prefix === "Up to" ? "LLM savings of up to" : "Estimated LLM savings of about"}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 8 }}>
              <div style={{ display: "flex", fontSize: og.efficient ? 96 : 150, fontWeight: 800, color: "#ffffff" }}>
                {og.amount}
              </div>
              {og.unit && <div style={{ display: "flex", fontSize: 44, marginLeft: 20, color: "#cbd5e1" }}>{og.unit}</div>}
            </div>
            <div style={{ display: "flex", fontSize: 38, marginTop: 20, color: "#e2e8f0" }}>{og.detail}</div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800 }}>What could your LLM bill be?</div>
        )}
        <div style={{ display: "flex", flexDirection: "column", fontSize: 26, color: "#94a3b8" }}>
          <div style={{ display: "flex" }}>{og ? og.note : "Free check from published prices"}</div>
          <div style={{ display: "flex", marginTop: 6, color: "#a5b4fc" }}>Check your own workload, free</div>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
