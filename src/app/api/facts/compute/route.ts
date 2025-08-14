import { NextResponse } from "next/server";
import { getStore } from "@/state/store";
import { pipelineComputeFacts } from "@/lib/pipeline";

export async function POST() {
  const store = getStore();
  await pipelineComputeFacts(store.normalized.measurements, store.normalized.profile.goals, store.normalized.profile.constraints);
  return NextResponse.json({ snapshot: store.facts.snapshot, userDaily: store.facts.userDaily });
}


