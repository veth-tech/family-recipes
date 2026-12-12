/**
 * Backfill tags for the whole library with the dedicated labeler.
 *
 * Usage:
 *   npm run retag -- --dry-run   # show proposals without writing
 *   npm run retag                # write sanitized tags
 *
 * Requires GREENPT_API_KEY / GREENPT_BASE_URL / GREENPT_MODEL. Existing tags
 * are sanitized first, so legacy junk (tofu, pasta, vegetarian) is already
 * gone before the model sees the recipe.
 */

import { greenPtConfigured } from "../server/services/greenpt";
import { listRecipes, updateRecipe } from "../server/services/recipes";
import { PERSONAL_TAGS, sanitizeTags } from "../server/services/tag-library";
import { suggestTags } from "../server/services/tagging";

const dryRun = process.argv.includes("--dry-run");

if (!greenPtConfigured()) {
  console.error(
    "Tagging needs GREENPT_API_KEY, GREENPT_BASE_URL and GREENPT_MODEL.",
  );
  process.exit(1);
}

const recipes = await listRecipes();
console.log(`[retag] ${recipes.length} recipes${dryRun ? " (dry run)" : ""}`);

let changed = 0;
let failed = 0;

for (const recipe of recipes) {
  const before = sanitizeTags(recipe.tags);

  let after: string[];
  try {
    after = await suggestTags(recipe);
  } catch (error) {
    failed += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[retag] ${recipe.title}: ${message}`);
    continue;
  }

  // Personal favorites are human-only; the labeler never assigns them.
  const personal = before.filter((tag) => PERSONAL_TAGS.has(tag));
  if (personal.length > 0) {
    after = [...new Set([...after, ...personal])];
  }

  console.log(
    `\n${recipe.title}\n  before: ${before.join(", ") || "(none)"}\n  after:  ${after.join(", ") || "(none)"}`,
  );

  if (!dryRun && after.join("|") !== before.join("|")) {
    await updateRecipe(recipe.id, { tags: after });
    changed += 1;
  }
}

console.log(
  `\n[retag] done: ${recipes.length} checked, ${changed} updated, ${failed} failed${dryRun ? " (dry run — nothing written)" : ""}`,
);
process.exit(0);
