import Link from "next/link";
import { FormLoader } from "@/components/FormLoader";

export default function Home() {
  return (
    <main className="app-shell pb-16">
      <nav className="topbar" aria-label="Main navigation">
        <Link href="/" className="brand-lockup" aria-label="TokenWise home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <path d="M5 7.5 12 4l7 3.5v9L12 20l-7-3.5v-9Z" stroke="currentColor" strokeWidth="1.7" />
              <path d="m8.5 10 3.5-1.8 3.5 1.8-3.5 1.8L8.5 10Z" fill="currentColor" />
              <path d="M12 12v4" stroke="currentColor" strokeWidth="1.7" />
            </svg>
          </span>
          <span className="text-base font-bold tracking-tight">TokenWise</span>
        </Link>
        <span className="hidden text-sm text-muted sm:block">LLM spend intelligence</span>
        <Link href="#workspace" className="nav-cta">
          Start an analysis
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4">
            <path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </nav>

      <header className="hero-panel my-8 sm:my-10">
        <div className="hero-grid relative z-10">
          <div className="hero-content">
            <p className="eyebrow">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
              AI cost optimization
            </p>
            <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-[1.04] tracking-[-0.05em] sm:text-5xl lg:text-6xl">
              Make every token
              <span className="block text-accent">work smarter.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg">
              Understand your AI spend. Find practical ways to optimize it.
              Clear recommendations, grounded in published prices.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-xs font-medium text-muted sm:text-sm">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Published provider prices
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                Transparent recommendations
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                No account required
              </span>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="visual-stage">
              <div className="visual-ring" />
              <div className="visual-ring visual-ring-inner" />
              <svg className="visual-links" viewBox="0 0 400 310" fill="none">
                <path d="M76 78 196 150l128-57M196 150l9 102" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 7" className="text-accent/45" />
                <circle cx="76" cy="78" r="4" fill="#8175ff" />
                <circle cx="324" cy="93" r="4" fill="#42a5f5" />
                <circle cx="205" cy="252" r="4" fill="#35bc93" />
              </svg>
              <div className="visual-core">
                <span className="brand-mark">
                  <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <path d="M5 7.5 12 4l7 3.5v9L12 20l-7-3.5v-9Z" stroke="currentColor" strokeWidth="1.7" />
                    <path d="m8.5 10 3.5-1.8 3.5 1.8-3.5 1.8L8.5 10Z" fill="currentColor" />
                    <path d="M12 12v4" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                </span>
                TokenWise
              </div>
              <span className="visual-node visual-node-model">Model choice</span>
              <span className="visual-node visual-node-cache">Prompt cache</span>
              <span className="visual-node visual-node-batch">Batch pricing</span>
            </div>
          </div>
        </div>
      </header>

      <div id="workspace" className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">01 / Define your workload</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">Start with your AI usage</h2>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted">
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 text-accent">
            <path d="M8 2.5 3.5 4v3.7c0 2.7 1.8 4.7 4.5 5.8 2.7-1.1 4.5-3.1 4.5-5.8V4L8 2.5Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
            <path d="m6 7.8 1.3 1.3L10.3 6" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Saved in this browser
        </span>
      </div>
      <FormLoader />
    </main>
  );
}
