import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore } from "@/state/store";

const InputSchema = z.object({ userId: z.string(), days: z.number().int().min(1).max(60) });

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = InputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { days } = parsed.data;
  const store = getStore();
  const now = new Date();
  const since = new Date(now.getTime() - days * 86_400_000);
  const series = store.facts.userDaily.filter((d) => new Date(d.day) >= since);
  const notableEvents = store.raw.events.slice(-10);
  return NextResponse.json({ series, notableEvents }, { status: 200 });
}


