import { NextResponse } from "next/server";
import { z } from "zod";
import { addDocument, addEvent, addMeasurements, updateProfile } from "@/state/store";
import { pipelineChunkAndEmbed, parseToMeasurementsAndProfile } from "@/lib/pipeline";

const InputSchema = z.object({
  title: z.string().default("Note"),
  text: z.string().min(1),
  docType: z.string().default("note"),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = InputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { title, text, docType } = parsed.data;

  const doc = addDocument({ title, mime: "text/plain", uriOrBlobRef: "inline", sha256: "-", docType, tags: [] });
  addEvent({ occurredAt: new Date().toISOString(), actor: "user", type: "note_captured", payload: { length: text.length, docId: doc.id } });

  const { measurements, profileUpdates } = parseToMeasurementsAndProfile(text);
  if (measurements.length > 0) addMeasurements(measurements);
  if (Object.keys(profileUpdates).length > 0) updateProfile(profileUpdates);

  const chunks = await pipelineChunkAndEmbed(doc, text);

  return NextResponse.json({
    document: { id: doc.id, title: doc.title, docType: doc.docType },
    derived: { measurements, profileUpdates },
    chunkCount: chunks.length,
  });
}


