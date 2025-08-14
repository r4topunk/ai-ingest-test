import { NextResponse } from "next/server";
import { z } from "zod";
import { pipelineRetrieve } from "@/lib/pipeline";

const InputSchema = z.object({ query: z.string().min(1), k: z.number().int().min(1).max(12).default(6) });

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = InputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { query, k } = parsed.data;
  const result = await pipelineRetrieve(query, k);
  return NextResponse.json(result);
}


