/**
 * Shared greenPT / Cline SDK plumbing.
 *
 * greenPT is spoken to as a plain OpenAI-compatible endpoint. Extraction and
 * tagging use the same handler; each caller supplies its own system prompt.
 */

import { createHandler, type ApiHandler, type ContentBlock } from "@cline/llms";
import { config } from "../env";

export function greenPtConfigured(): boolean {
  return Boolean(
    config.greenPt.apiKey && config.greenPt.baseUrl && config.greenPt.modelId,
  );
}

export function greenPtHandler(): ApiHandler {
  return createHandler({
    providerId: "openai-compatible",
    clientType: "openai-compatible",
    baseUrl: config.greenPt.baseUrl,
    apiKey: config.greenPt.apiKey,
    modelId: config.greenPt.modelId,
    capabilities: ["vision", "streaming"],
  });
}

/** Tolerate models that wrap JSON in ```json fences despite instructions. */
export function stripFences(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced ? fenced[1] : text).trim();
}

/** Run one non-streamed-to-the-user completion and parse its JSON reply. */
export async function completeJson(
  systemPrompt: string,
  content: ContentBlock[],
): Promise<Record<string, unknown>> {
  const stream = greenPtHandler().createMessage(systemPrompt, [
    { role: "user", content },
  ]);

  let text = "";
  for await (const chunk of stream) {
    if (chunk.type === "text") text += chunk.text;
  }

  const parsed = JSON.parse(stripFences(text)) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("The model returned JSON that is not an object");
  }
  return parsed as Record<string, unknown>;
}
