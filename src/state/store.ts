import { generateId } from "@/lib/id";
import type {
  ChunkItem,
  DocumentItem,
  EvidenceChunkBlurb,
  EventItem,
  FactsDaily,
  FactsSnapshot,
  MeasurementItem,
  RetrievalLastQuery,
  StoreState,
  UUID,
} from "@/types/models";

// In-memory singleton store. This is reset on server restart.
let store: StoreState = {
  raw: { events: [], documents: [] },
  normalized: { measurements: [], profile: { goals: [], constraints: [], preferences: {} } },
  facts: { userDaily: [], snapshot: undefined },
  semantic: { chunks: [], retrieval: {} },
  llm: { runs: [] },
};

export function getStore(): StoreState {
  return store;
}

export function resetStore(): void {
  store = {
    raw: { events: [], documents: [] },
    normalized: { measurements: [], profile: { goals: [], constraints: [], preferences: {} } },
    facts: { userDaily: [], snapshot: undefined },
    semantic: { chunks: [], retrieval: {} },
    llm: { runs: [] },
  };
}

export function addEvent(event: Omit<EventItem, "id"> & Partial<Pick<EventItem, "id">>): EventItem {
  const withId: EventItem = { id: event.id ?? generateId(), ...event } as EventItem;
  store.raw.events = [...store.raw.events, withId];
  return withId;
}

export function addDocument(doc: Omit<DocumentItem, "id"> & Partial<Pick<DocumentItem, "id">>): DocumentItem {
  const withId: DocumentItem = { id: doc.id ?? generateId(), ...doc } as DocumentItem;
  store.raw.documents = [...store.raw.documents, withId];
  return withId;
}

export function addMeasurements(items: MeasurementItem[]): void {
  store.normalized.measurements = [...store.normalized.measurements, ...items];
}

export function updateProfile(partial: Partial<StoreState["normalized"]["profile"]>): void {
  store.normalized.profile = { ...store.normalized.profile, ...partial };
}

export function setFactsDaily(rows: FactsDaily[]): void {
  store.facts.userDaily = rows;
}

export function setSnapshot(snapshot: FactsSnapshot): void {
  store.facts.snapshot = snapshot;
}

export function setChunks(chunks: ChunkItem[]): void {
  store.semantic.chunks = chunks;
}

export function updateChunkEmbedding(chunkId: UUID, embedding: number[]): void {
  store.semantic.chunks = store.semantic.chunks.map((c) => (c.id === chunkId ? { ...c, embedding } : c));
}

export function setRetrievalResult(query: RetrievalLastQuery): void {
  store.semantic.retrieval.lastQuery = query;
}

export function addLlmRun(run: StoreState["llm"]["runs"][number]): void {
  store.llm.runs = [...store.llm.runs, run];
}

export function getEvidencePackFromMatches(matches: UUID[]): EvidenceChunkBlurb[] {
  const now = Date.now();
  return matches
    .map((id) => store.semantic.chunks.find((c) => c.id === id))
    .filter((c): c is ChunkItem => Boolean(c))
    .map((c) => ({
      chunkId: c.id,
      blurb: c.content.slice(0, 140),
      citation: { documentId: c.documentId, page: c.metadata.page },
      freshnessDays: c.metadata.date ? Math.floor((now - new Date(c.metadata.date).getTime()) / 86_400_000) : undefined,
    }));
}

export function getTopKChunksBySimilarity(queryEmbedding: number[], k: number, filter?: (c: ChunkItem) => boolean): Array<{ chunk: ChunkItem; score: number }> {
  const pool = store.semantic.chunks.filter((c) => (filter ? filter(c) : true)).filter((c) => Array.isArray(c.embedding));
  const scored = pool.map((c) => ({ chunk: c, score: cosineSimilarity(queryEmbedding, c.embedding as number[]) }));
  return scored.sort((a, b) => b.score - a.score).slice(0, Math.max(0, k));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const minLen = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < minLen; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}


