import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/state/store";

const InputSchema = z.object({ userId: z.string() });

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = InputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { userId } = parsed.data;
  const store = getStore();
  const snapshot = store.facts.snapshot ?? {
    last7d: {},
    goals: store.normalized.profile.goals,
    constraints: store.normalized.profile.constraints,
    asOf: new Date().toISOString(),
  };
  return NextResponse.json({ userId, snapshot }, { status: 200 });
}


