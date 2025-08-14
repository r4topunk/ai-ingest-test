import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">About</h1>
        <nav className="text-sm text-muted-foreground space-x-4">
          <Link href="/lab">Lab</Link>
          <Link href="/runs">Runs</Link>
        </nav>
      </div>
      <div className="prose prose-sm max-w-none">
        <p>
          This lab demonstrates a complete in-memory pipeline: events → facts → semantic chunks → retrieval → tools → answer.
          It uses Next.js App Router, Tailwind v4 tokens, and Vercel AI SDK v5 for embeddings and streaming.
        </p>
      </div>
    </div>
  );
}


