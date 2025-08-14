"use client";
import { generateId } from "@/lib/id";
import type { DocumentItem, EventItem } from "@/types/models";
import * as State from "@/state/store";
import * as Pipeline from "@/lib/pipeline";

export function getStore() {
  return State.getStore();
}

export function addDocument(partial: Omit<DocumentItem, "id">): DocumentItem {
  return State.addDocument({ id: generateId(), ...partial });
}

export function addEvent(partial: Omit<EventItem, "id">): EventItem {
  return State.addEvent({ id: generateId(), ...partial });
}

export const pipelineChunkAndEmbed = Pipeline.pipelineChunkAndEmbed;
export const pipelineComputeFacts = Pipeline.pipelineComputeFacts;
export const pipelineRetrieve = Pipeline.pipelineRetrieve;


