export type UUID = string;

export type Actor = "user" | "device" | "system";

export interface EventItem {
  id: UUID;
  occurredAt: string; // ISO timestamp
  actor: Actor;
  type:
    | "doc_uploaded"
    | "note_captured"
    | "facts_derived"
    | "aggregates_computed"
    | "chunks_generated"
    | "embeddings_generated"
    | "retrieval_executed"
    | "llm_run";
  payload: unknown;
}

export interface DocumentItem {
  id: UUID;
  title: string;
  mime: string;
  uriOrBlobRef: string;
  sha256: string;
  docType: string;
  tags: string[];
}

export interface MeasurementItem {
  userId: UUID;
  observedAt: string; // ISO
  kind: "sleep" | "steps" | "mood" | string;
  value: number;
  unit: string;
  source: string;
}

export interface Profile {
  goals: string[];
  constraints: string[];
  preferences: Record<string, unknown>;
}

export interface FactsDaily {
  day: string; // YYYY-MM-DD
  sleepHours?: number;
  steps?: number;
  moodAvg?: number;
}

export interface FactsSnapshot {
  last7d: {
    sleepAvg?: number;
    stepsAvg?: number;
    moodAvg?: number;
  };
  goals: string[];
  constraints: string[];
  asOf: string; // ISO
}

export interface ChunkItem {
  id: UUID;
  documentId: UUID;
  chunkIndex: number;
  content: string;
  metadata: {
    page?: number;
    section?: string;
    date?: string;
    topic?: string;
  };
  embedding?: number[];
}

export interface RetrievalQuery {
  query: string;
  filters?: {
    userId?: UUID;
    docType?: string;
    startDate?: string;
    endDate?: string;
  };
  topK: number;
}

export interface RetrievalLastQuery extends RetrievalQuery {
  matches: Array<{
    chunkId: UUID;
    score: number;
  }>;
}

export interface ToolCallRecord {
  name: string;
  args: Record<string, unknown>;
  durationMs: number;
}

export interface LlmRunRecord {
  id: UUID;
  startedAt: string;
  model: string;
  plan: Array<{ tool: string; args: Record<string, unknown> }>;
  toolsCalled: ToolCallRecord[];
  retrievedChunkIds: UUID[];
  outputText: string;
  rawRequest?: unknown;
  rawResponse?: unknown;
  deltas?: string[];
  tokenUsage?: { input?: number; output?: number; total?: number };
  costUsd?: number;
  latencyMs?: number;
  feedback?: { vote: "up" | "down"; note?: string };
}

export interface StoreState {
  raw: {
    events: EventItem[];
    documents: DocumentItem[];
  };
  normalized: {
    measurements: MeasurementItem[];
    profile: Profile;
  };
  facts: {
    userDaily: FactsDaily[];
    snapshot?: FactsSnapshot;
  };
  semantic: {
    chunks: ChunkItem[];
    retrieval: {
      lastQuery?: RetrievalLastQuery;
    };
  };
  llm: {
    runs: LlmRunRecord[];
  };
}

export interface EvidenceChunkBlurb {
  chunkId: UUID;
  blurb: string;
  citation: { documentId: UUID; page?: number };
  freshnessDays?: number;
}


