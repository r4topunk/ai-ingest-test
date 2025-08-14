import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/state/store";

const InputSchema = z.object({ userId: z.string(), topic: z.string().optional(), k: z.number().int().min(1).max(12).default(6) });

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = InputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { topic, k } = parsed.data;
  const store = getStore();
  const matches = (store.semantic.retrieval.lastQuery?.matches ?? []).slice(0, k);
  const chunks = matches
    .map((m) => store.semantic.chunks.find((c) => c.id === m.chunkId))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .filter((c) => (topic ? c.metadata.topic === topic : true));
  const now = Date.now();
  const evidence = chunks.map((c) => ({
    chunkId: c.id,
    blurb: c.content.slice(0, 160),
    citation: { documentId: c.documentId, page: c.metadata.page },
    freshnessDays: c.metadata.date ? Math.floor((now - new Date(c.metadata.date).getTime()) / 86_400_000) : undefined,
  }));
  return NextResponse.json({ evidence }, { status: 200 });
}


