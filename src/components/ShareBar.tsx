"use client";

import { useState } from "react";
import { usd } from "@/lib/format";

export function ShareBar({ path, annual, upperBound }: { path: string; annual: number; upperBound: boolean }) {
  const [status, setStatus] = useState("");
  const absolute = () => `${window.location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(absolute());
      setStatus("Link copied");
    } catch {
      setStatus(`Copy this link: ${absolute()}`);
    }
  }
  function shareOnX() {
    const text = `${upperBound ? "Up to " : ""}${usd(annual)}/yr: what my LLM workload could save, checked with TokenWise`;
    const href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(absolute())}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <button type="button" onClick={copy} className="action-primary px-4 py-2.5 text-sm font-semibold">
          Copy share link
        </button>
        <button type="button" onClick={shareOnX} className="action-secondary px-4 py-2.5 text-sm font-medium">
          Share on X
        </button>
      </div>
      <p className="share-description max-w-xs text-xs">
        The shared page shows models, volumes and savings. It never includes your email or company name.
      </p>
      <p role="status" aria-live="polite" className="text-xs font-medium">{status}</p>
    </div>
  );
}
