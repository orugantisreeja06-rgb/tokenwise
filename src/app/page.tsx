import { FormLoader } from "@/components/FormLoader";

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="text-sm font-semibold tracking-wide text-accent">TokenWise</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
          See what your LLM bill could be
        </h1>
        <p className="mt-3 max-w-2xl text-muted">
          Describe your workload, review what we understood, and get a cost breakdown from
          published prices. No login. Your email is never required to see results.
        </p>
      </header>
      <FormLoader />
    </main>
  );
}
