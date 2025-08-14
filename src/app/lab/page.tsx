"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { getStore } from "@/lib/ui-bridge";

interface PanelProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  explainer: React.ReactNode;
}

function Panel({ title, subtitle, children, explainer }: PanelProps) {
  return (
    <section className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden">
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold">{title}</h2>
        {subtitle ? <p className="text-sm text-muted-foreground mt-1">{subtitle}</p> : null}
      </div>
      <div className="grid md:grid-cols-2">
        <div className="p-4 space-y-3">{children}</div>
        <aside className="p-4 bg-muted/50 border-l">
          <div className="space-y-2">
            <p className="text-sm font-medium">What’s happening</p>
            <div className="text-sm text-muted-foreground">{explainer}</div>
          </div>
        </aside>
      </div>
    </section>
  );
}

export default function LabPage() {
  const store = useMemo(() => getStore(), []);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [ingestInfo, setIngestInfo] = useState<any>(null);
  const [factsInfo, setFactsInfo] = useState<any>(null);
  const [retrievalInfo, setRetrievalInfo] = useState<any>(null);

  return (
    <div className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">AI Ingest Lab</h1>
          <p className="text-sm text-muted-foreground">Ingest → Normalize → Facts → Chunk & Embed → Retrieve → Plan & Tools → Answer</p>
        </div>
        <nav className="text-sm text-muted-foreground space-x-4">
          <Link href="/runs">Runs</Link>
          <Link href="/about">About</Link>
        </nav>
      </header>

      <Panel
        title="Phase 1 — Ingest"
        subtitle="Dropzone/textarea + metadata → events & documents"
        explainer={
          <ul className="list-disc ml-5 space-y-1">
            <li>We store the truth as immutable events.</li>
            <li>Text is chunked and embedded for semantic search.</li>
          </ul>
        }
      >
        <>
          <textarea className="w-full h-36 p-3 rounded border" placeholder="Paste a note (hint: include words like 'sleep' or 'goal: walk 5k')" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button
              className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
              disabled={busy || note.trim().length === 0}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await fetch("/api/ingest/note", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: note, title: "Note" }) });
                  const data = await res.json();
                  setIngestInfo(data);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Add to Event Log
            </button>
          </div>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-48">{JSON.stringify(ingestInfo, null, 2)}</pre>
        </>
      </Panel>

      <Panel
        title="Phases 2–3 — Normalize & Facts"
        subtitle="Extract measurements/profile; compute daily aggregates and snapshot"
        explainer={
          <ul className="list-disc ml-5 space-y-1">
            <li>Typed rows and a compact snapshot keep prompts small.</li>
            <li>Facts are fast to read and easy to validate.</li>
          </ul>
        }
      >
        <>
          <div className="flex gap-2">
            <button
              className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await fetch("/api/facts/compute", { method: "POST" });
                  const data = await res.json();
                  setFactsInfo(data);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Compute Daily Aggregates
            </button>
          </div>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-60">{JSON.stringify(factsInfo ?? { snapshot: store.facts.snapshot, userDaily: store.facts.userDaily }, null, 2)}</pre>
        </>
      </Panel>

      <Panel
        title="Phase 4 — Chunk & Embed"
        subtitle="We already chunked and embedded during ingest for simplicity"
        explainer={<p className="text-sm">Embeddings turn text into numbers to enable semantic retrieval.</p>}
      >
        <>
          <div className="text-sm text-muted-foreground">Chunks in memory: {store.semantic.chunks.length}</div>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-60">{JSON.stringify(store.semantic.chunks.slice(0, 3), null, 2)}{store.semantic.chunks.length > 3 ? "\n…" : ""}</pre>
        </>
      </Panel>

      <Panel
        title="Phase 5 — Retrieve"
        subtitle="Hybrid retrieval → similarity scores and citations"
        explainer={
          <ul className="list-disc ml-5 space-y-1">
            <li>Query is embedded; we compute cosine similarity vs chunk vectors.</li>
            <li>We keep the evidence pack small with citations.</li>
          </ul>
        }
      >
        <>
          <div className="flex gap-2">
            <input className="w-full p-2 rounded border" placeholder="Search (e.g., sleep)" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button
              className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
              disabled={busy || query.trim().length === 0}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await fetch("/api/retrieval/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, k: 6 }) });
                  const data = await res.json();
                  setRetrievalInfo(data);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Run Retrieval
            </button>
          </div>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-60">{JSON.stringify(retrievalInfo ?? store.semantic.retrieval.lastQuery, null, 2)}</pre>
        </>
      </Panel>

      <Panel
        title="Phases 6–7 — Plan, Tools, Answer & Feedback"
        subtitle="Wire to AI SDK v5 streaming tools in the next step"
        explainer={<p className="text-sm">We’ll register three tools: get_user_snapshot, get_user_timeline, get_evidence_pack, and stream steps.</p>}
      >
        <>
          <div className="text-sm text-muted-foreground">Coming next: agent plan + streaming timeline of tool calls, then final answer with citations and feedback.</div>
        </>
      </Panel>
    </div>
  );
}


