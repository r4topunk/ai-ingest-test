import { createOpenAI } from "@ai-sdk/openai";
import { embed, embedMany, streamText, type CoreMessage } from "ai";

const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });

export function getModel(modelId?: string) {
  // Defaults to gpt-4o-mini; callers can pass another id
  return openai(modelId ?? "gpt-4o-mini");
}

export async function generateText(opts: { messages: CoreMessage[]; model?: string }) {
  const model = getModel(opts.model);
  const result = await streamText({ model, messages: opts.messages });
  return result;
}

export async function generateEmbedding(text: string, model?: string) {
  const result = await embed({ model: openai.embedding(model ?? "text-embedding-3-large"), value: text });
  return result.embedding;
}

export async function generateEmbeddings(texts: string[], model?: string) {
  const result = await embedMany({ model: openai.embedding(model ?? "text-embedding-3-large"), values: texts });
  return result.embeddings;
}


