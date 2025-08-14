import Link from "next/link";

export default function Home() {
  return (
    <main className="p-10 space-y-6">
      <h1 className="text-3xl font-semibold">AI Ingest Demo</h1>
      <p className="text-muted-foreground">Explore the seven phases of ingestion → normalization → facts → chunk & embed → retrieve → plan & tools → final answer.</p>
      <div className="flex gap-4">
        <Link className="px-4 py-2 rounded bg-black text-white" href="/lab">Open Lab</Link>
        <Link className="px-4 py-2 rounded border" href="/runs">Runs</Link>
        <Link className="px-4 py-2 rounded border" href="/about">About</Link>
      </div>
    </main>
  );
}
