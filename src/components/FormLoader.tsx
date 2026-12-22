"use client";

import dynamic from "next/dynamic";

/**
 * The form reads localStorage on first render, so it must not be server
 * rendered (the server has no storage, which would cause a hydration mismatch).
 */
const WorkloadForm = dynamic(() => import("./WorkloadForm"), {
  ssr: false,
  loading: () => (
    <p role="status" className="rounded-xl border border-line bg-surface p-6 text-muted">
      Loading your form…
    </p>
  ),
});

export function FormLoader() {
  return <WorkloadForm />;
}
