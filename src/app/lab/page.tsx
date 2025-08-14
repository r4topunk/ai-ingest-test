"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDocument, addEvent, getStore, pipelineChunkAndEmbed, pipelineComputeFacts, pipelineRetrieve } from "@/lib/ui-bridge";

export default function LabPage() {
  const store = useMemo(() => getStore(), []);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">AI Ingest Lab</h1>
        <nav className="text-sm text-muted-foreground space-x-4">
          <Link href="/runs">Runs</Link>
          <Link href="/about">About</Link>
        </nav>
      </div>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-lg font-medium">1) Ingest</h2>
          <textarea className="w-full h-32 p-3 rounded border" placeholder="Paste a note..." value={note} onChange={(e) => setNote(e.target.value)} />
          <button
            className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
            disabled={busy || note.trim().length === 0}
            onClick={async () => {
              setBusy(true);
              try {
                const doc = addDocument({ title: "Note", mime: "text/plain", uriOrBlobRef: "inline", sha256: "-", docType: "note", tags: [] });
                addEvent({ occurredAt: new Date().toISOString(), actor: "user", type: "note_captured", payload: { length: note.length } });
                await pipelineChunkAndEmbed(doc, note);
              } finally {
                setBusy(false);
              }
            }}
          >
            Add to Event Log
          </button>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-medium">2) Normalize → 3) Facts</h2>
          <button
            className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await pipelineComputeFacts(getStore().normalized.measurements, getStore().normalized.profile.goals, getStore().normalized.profile.constraints);
              } finally {
                setBusy(false);
              }
            }}
          >
            Compute Daily Aggregates
          </button>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-48">{JSON.stringify(store.facts.snapshot, null, 2)}</pre>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-lg font-medium">4) Chunk & Embed</h2>
          <p className="text-sm text-muted-foreground">Automatic during ingest for now.</p>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-medium">5) Retrieve</h2>
          <input className="w-full p-2 rounded border" placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <button
            className="inline-flex items-center px-4 py-2 rounded bg-black text-white disabled:opacity-50"
            disabled={busy || query.trim().length === 0}
            onClick={async () => {
              setBusy(true);
              try {
                await pipelineRetrieve(query, 6);
              } finally {
                setBusy(false);
              }
            }}
          >
            Run Retrieval
          </button>
          <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-48">{JSON.stringify(store.semantic.retrieval.lastQuery, null, 2)}</pre>
        </div>
      </section>
    </div>
  );
}


