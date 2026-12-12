/**
 * Dedicated tag labeling — a second AI call, separate from extraction.
 *
 * Extraction is faithful transcription; tagging is judgment. Mixing them makes
 * the model copy source keywords ("pasta", "tofu", "vegetarian"). This call
 * sees the finished recipe plus the closed library and may only return slugs
 * from that library. The sanitizer is the real decision layer: it drops
 * unknown tags, diet tags, ingredient words, and over-cap facets even if the
 * model ignores the prompt.
 */

import type { ContentBlock } from "@cline/llms";
import { completeJson } from "./greenpt";
import {
  BANNED_TAGS,
  MAX_AI_TAGS,
  PERSONAL_TAGS,
  sanitizeTags,
  tagListForPrompt,
} from "./tag-library";

export type TaggingInput = {
  title: string | null;
  description: string | null;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  ingredients: string;
  instructions: string;
};

const SYSTEM_PROMPT = `You assign tags to recipes from a FIXED library. Reply with ONLY a JSON object (no markdown fences):
{"tags": ["tag", ...]}

Rules:
- Return 2-${MAX_AI_TAGS} tags; aim for 3. Never pad to fill the cap.
- Only use exact tags from the library below. Never invent a tag.
- A tag must describe something the recipe text cannot answer by search: effort, format, storage, character, role.
- Do NOT tag ingredients, dish names, cuisines, or tools. "tofu", "pasta", "beans", "bowl", "asian", "baking" are not tags — search already finds them.
- NEVER tag vegan or vegetarian. Every recipe in this library is vegan.
- NEVER assign personal tags (favorite, b-favorite, t-favorite, e-favorite); they are human-only.
- Do NOT tag "quick" or minute counts. Time is already a field; the UI filters on it.
- Only apply a tag when the recipe clearly satisfies it. If unsure, omit it.
- Respect the facet limits: at most one effort, one format, one character; up to two planning, two role.
- If nothing applies, return {"tags": []}.

LIBRARY
${tagListForPrompt()}

NEVER USE THESE (redundant or searchable): ${BANNED_TAGS.join(", ")}, and any ingredient name.`;

const MAX_INGREDIENT_CHARS = 6_000;
const MAX_INSTRUCTION_CHARS = 10_000;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}\n…` : text;
}

function recipeText(input: TaggingInput): string {
  const totalMinutes =
    (input.prepMinutes ?? 0) + (input.cookMinutes ?? 0);

  return [
    `Title: ${input.title ?? "(untitled)"}`,
    input.description ? `Description: ${input.description}` : null,
    input.servings ? `Servings: ${input.servings}` : null,
    totalMinutes > 0 ? `Total time: ${totalMinutes} minutes` : null,
    `Ingredients:\n${clip(input.ingredients, MAX_INGREDIENT_CHARS)}`,
    `Instructions:\n${clip(input.instructions, MAX_INSTRUCTION_CHARS)}`,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n\n");
}

/**
 * Ask the labeler for tags. Returns sanitized library slugs; throws only when
 * the model call/JSON parse fails (callers treat tagging as best-effort).
 */
export async function suggestTags(input: TaggingInput): Promise<string[]> {
  const content: ContentBlock[] = [
    { type: "text", text: `Recipe:\n\n${recipeText(input)}` },
  ];

  const parsed = await completeJson(SYSTEM_PROMPT, content);
  // Personal favorites are human-only. The prompt says so, but models still
  // try; drop them here so retag/import can only carry over existing favorites.
  return sanitizeTags(parsed.tags).filter((tag) => !PERSONAL_TAGS.has(tag));
}
