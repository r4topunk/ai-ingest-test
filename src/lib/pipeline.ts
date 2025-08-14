import { generateId } from "@/lib/id";
import type { ChunkItem, DocumentItem, FactsDaily, FactsSnapshot, MeasurementItem, RetrievalLastQuery } from "@/types/models";
import { addEvent, getTopKChunksBySimilarity, setChunks, setFactsDaily, setRetrievalResult, setSnapshot } from "@/state/store";
import { generateEmbedding, generateEmbeddings } from "@/lib/ai";

export function parseToMeasurementsAndProfile(payload: unknown): { measurements: MeasurementItem[]; profileUpdates: Partial<{ goals: string[]; constraints: string[]; preferences: Record<string, unknown> }>; } {
  const measurements: MeasurementItem[] = [];
  const profileUpdates: Partial<{ goals: string[]; constraints: string[]; preferences: Record<string, unknown> }> = {};
  if (typeof payload === "string") {
    const lower = payload.toLowerCase();
    if (lower.includes("sleep")) {
      measurements.push({ userId: "user-1", observedAt: new Date().toISOString(), kind: "sleep", value: 7, unit: "h", source: "note" });
    }
    if (lower.includes("goal:")) {
      const goal = payload.split("goal:")[1]?.split("\n")[0]?.trim();
      if (goal) profileUpdates.goals = [goal];
    }
  }
  return { measurements, profileUpdates };
}

export function computeDailyAggregates(measurements: MeasurementItem[]): FactsDaily[] {
  const byDay: Record<string, { sleepHours?: number; steps?: number; moodAvg?: number; moodCount?: number }> = {};
  for (const item of measurements) {
    const day = new Date(item.observedAt).toISOString().slice(0, 10);
    const acc = byDay[day] ?? (byDay[day] = {});
    if (item.kind === "sleep") {
      acc.sleepHours = (acc.sleepHours ?? 0) + item.value;
    } else if (item.kind === "steps") {
      acc.steps = (acc.steps ?? 0) + item.value;
    } else if (item.kind === "mood") {
      const count = (acc.moodCount ?? 0) + 1;
      const sum = (acc.moodAvg ?? 0) * (count - 1) + item.value;
      acc.moodCount = count;
      acc.moodAvg = sum / count;
    }
  }
  return Object.entries(byDay).map(([day, v]) => ({ day, sleepHours: v.sleepHours, steps: v.steps, moodAvg: v.moodAvg }));
}

export function buildSnapshot(dailies: FactsDaily[], goals: string[], constraints: string[]): FactsSnapshot {
  const last7 = dailies.slice(-7);
  const avg = (arr: Array<number | undefined>): number | undefined => {
    const vals = arr.filter((v): v is number => typeof v === "number");
    if (vals.length === 0) return undefined;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
  return {
    last7d: {
      sleepAvg: avg(last7.map((d) => d.sleepHours)),
      stepsAvg: avg(last7.map((d) => d.steps)),
      moodAvg: avg(last7.map((d) => d.moodAvg)),
    },
    goals,
    constraints,
    asOf: new Date().toISOString(),
  };
}

export function chunkDocument(doc: DocumentItem, content: string, size = 800, overlap = 80): ChunkItem[] {
  const words = content.split(/\s+/);
  const chunks: ChunkItem[] = [];
  let index = 0;
  for (let start = 0; start < words.length; start += size - overlap) {
    const end = Math.min(words.length, start + size);
    const text = words.slice(start, end).join(" ");
    chunks.push({
      id: generateId(),
      documentId: doc.id,
      chunkIndex: index,
      content: text,
      metadata: { page: undefined, section: undefined, date: new Date().toISOString(), topic: doc.docType },
    });
    index += 1;
  }
  return chunks;
}

export async function generateChunkEmbeddings(chunks: ChunkItem[]): Promise<ChunkItem[]> {
  const embeddings = await generateEmbeddings(chunks.map((c) => c.content));
  return chunks.map((c, i) => ({ ...c, embedding: embeddings[i] }));
}

export async function runRetrieval(query: RetrievalLastQuery["query"], topK: number): Promise<RetrievalLastQuery> {
  const queryEmbedding = await generateEmbedding(query);
  const top = getTopKChunksBySimilarity(queryEmbedding, topK);
  return {
    query,
    topK,
    matches: top.map(({ chunk, score }) => ({ chunkId: chunk.id, score })),
  };
}

export async function pipelineChunkAndEmbed(doc: DocumentItem, content: string): Promise<ChunkItem[]> {
  const chunks = chunkDocument(doc, content);
  const withEmbeddings = await generateChunkEmbeddings(chunks);
  setChunks(withEmbeddings);
  addEvent({ occurredAt: new Date().toISOString(), actor: "system", type: "chunks_generated", payload: { docId: doc.id, count: withEmbeddings.length } });
  addEvent({ occurredAt: new Date().toISOString(), actor: "system", type: "embeddings_generated", payload: { docId: doc.id } });
  return withEmbeddings;
}

export async function pipelineComputeFacts(measurements: MeasurementItem[], goals: string[], constraints: string[]): Promise<void> {
  const dailies = computeDailyAggregates(measurements);
  setFactsDaily(dailies);
  const snapshot = buildSnapshot(dailies, goals, constraints);
  setSnapshot(snapshot);
  addEvent({ occurredAt: new Date().toISOString(), actor: "system", type: "aggregates_computed", payload: {} });
}

export async function pipelineRetrieve(query: string, k: number): Promise<RetrievalLastQuery> {
  const result = await runRetrieval(query, k);
  setRetrievalResult(result);
  addEvent({ occurredAt: new Date().toISOString(), actor: "system", type: "retrieval_executed", payload: { query, k } });
  return result;
}


