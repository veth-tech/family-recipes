/**
 * AI recipe extraction through the Cline SDK (@cline/llms) with greenPT as an
 * OpenAI-compatible provider. Two entry points:
 *   - extractRecipeFromPhoto: vision on an uploaded image
 *   - extractRecipeFromText: fallback for URL imports that have no schema.org data
 * Drafts are never saved — same review-first flow as the URL importer.
 */

import type { ContentBlock } from "@cline/llms";
import { ImportError, type RecipeDraft } from "./import";
import { completeJson, greenPtConfigured } from "./greenpt";
import { sanitizeTags } from "./tag-library";
import { suggestTags } from "./tagging";

const SYSTEM_PROMPT = `You extract recipes from photos of cookbook pages, recipe cards, screenshots, and web page text. Reply with ONLY a JSON object (no markdown fences) shaped like:
{
  "title": string,
  "description": string | null,
  "servings": number | null,
  "prepMinutes": number | null,
  "cookMinutes": number | null,
  "ingredients": string,
  "instructions": string
}
- ingredients: inline markdown is welcome (bold, italics, links), but keep ONE INGREDIENT PER LINE with no bullet markers and preserve the source's wording.
- instructions: markdown, numbered steps (use "### Section" headings if the source has them).
Use null for anything the source doesn't show. If the source does not contain a recipe, reply exactly {"error": "not a recipe"}.`;

async function runGreenPt(
  content: ContentBlock[],
  systemPrompt: string = SYSTEM_PROMPT,
): Promise<RecipeDraft> {
  let parsed: Record<string, unknown>;
  try {
    parsed = await completeJson(systemPrompt, content);
  } catch {
    throw new ImportError(
      "The model didn't return readable recipe data — try again with a clearer source",
    );
  }
  if (typeof parsed.error === "string") {
    throw new ImportError("That doesn't look like it contains a recipe");
  }
  return mapParsedToDraft(parsed);
}

/**
 * Tagging is best-effort: a failed labeler should never block the import. The
 * recipe still arrives with no tags, and the user can pick from the library.
 */
async function withSuggestedTags(draft: RecipeDraft): Promise<RecipeDraft> {
  if (!greenPtConfigured()) return draft;
  try {
    draft.tags = await suggestTags(draft);
  } catch {
    draft.tags = [];
  }
  return draft;
}

export async function extractRecipeFromPhoto(
  buffer: Buffer,
  mediaType: string,
): Promise<RecipeDraft> {
  const draft = await runGreenPt([
    { type: "image", data: buffer.toString("base64"), mediaType },
    { type: "text", text: "Extract this recipe as JSON." },
  ]);
  return withSuggestedTags(draft);
}

/**
 * Fallback for URL imports with no schema.org data: feed the page's visible
 * text to the model and let it find the recipe. Source URL is preserved since
 * we know where the text came from.
 */
export async function extractRecipeFromText(
  text: string,
  sourceUrl: string | null,
): Promise<RecipeDraft> {
  const draft = await runGreenPt([
    {
      type: "text",
      text: `Extract the recipe from this source as JSON.\n\n${htmlToText(text)}`,
    },
  ]);
  // Source URL is only set when we actually know it (URL import) — never
  // trust the model to echo it.
  draft.sourceUrl = sourceUrl;
  return withSuggestedTags(draft);
}

function mapParsedToDraft(parsed: Record<string, unknown>): RecipeDraft {
  const str = (v: unknown): string | null =>
    typeof v === "string" && v.trim() ? v.trim() : null;
  const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

  return {
    title: str(parsed.title),
    description: str(parsed.description),
    sourceUrl: str(parsed.sourceUrl),
    servings: num(parsed.servings),
    prepMinutes: num(parsed.prepMinutes),
    cookMinutes: num(parsed.cookMinutes),
    ingredients:
      typeof parsed.ingredients === "string" ? parsed.ingredients : "",
    instructions:
      typeof parsed.instructions === "string" ? parsed.instructions : "",
    // Extraction does not label. Anything the model volunteered is forced
    // through the closed library so source keywords ("tofu", "pasta") die here.
    tags: sanitizeTags(parsed.tags),
    imageUrl: str(parsed.imageUrl),
  };
}

/**
 * Apply a free-text edit instruction (e.g. "remove the prices from the
 * ingredients") to a user's already-filled recipe. Returns the full updated
 * recipe as a draft; the client decides what to overwrite.
 */
export async function fixRecipeWithPrompt(
  recipe: {
    title: string;
    description?: string | null;
    servings?: number | null;
    prepMinutes?: number | null;
    cookMinutes?: number | null;
    ingredients?: string;
    instructions?: string;
    tags?: string[];
  },
  prompt: string,
): Promise<RecipeDraft> {
  const fixed = await runGreenPt(
    [
      {
        type: "text",
        text: `Instruction: ${prompt}\n\nRecipe:\n${JSON.stringify(recipe, null, 2)}`,
      },
    ],
    `You apply an edit instruction to a recipe. Reply with ONLY a JSON object (no markdown fences) containing the FULL updated recipe, shaped like:
{
  "title": string,
  "description": string | null,
  "servings": number | null,
  "prepMinutes": number | null,
  "cookMinutes": number | null,
  "ingredients": string,
  "instructions": string,
  "tags": string[]
}
- ingredients: inline markdown is welcome (bold, italics, links), but keep ONE INGREDIENT PER LINE with no bullet markers.
- instructions: markdown, numbered steps.
- tags: copy the input tags unchanged. Never invent tags.
Keep everything the instruction doesn't mention unchanged. If the instruction can't apply to this recipe, return the recipe unchanged.`,
  );

  // A fix that forgets to echo tags must not wipe them.
  if (fixed.tags.length === 0 && recipe.tags?.length) {
    fixed.tags = sanitizeTags(recipe.tags);
  }
  return fixed;
}

/** Cheap HTML → text: drop scripts/styles/tags, decode the usual entities. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    // ponytail: 30k chars (~8k tokens) cap; truncate blindly — recipes almost
    // never sit past the intro prose. Chunk-by-section if real pages overflow.
    .slice(0, 30_000);
}