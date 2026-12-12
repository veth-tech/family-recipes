import { createRoute, type OpenAPIHono, z } from "@hono/zod-openapi";
import { getSessionUser, requireAuth, type AppEnv } from "../middleware";
import * as recipesService from "../services/recipes";
import { PERSONAL_TAGS, TAG_LIBRARY } from "../services/tag-library";
import { greenPtConfigured } from "../services/greenpt";
import { suggestTags } from "../services/tagging";
import { searchRecipes } from "../services/search";
import {
  idParams,
  recipeDetailSchema,
  recipeInputSchema,
  recipeResponseContent,
  recipeResponseSchema,
  searchQuery,
} from "./schemas";

// ---------------------------------------------------------------------------
// Routes — registered on the main app so /doc picks them all up.
// NOTE: /recipes/tags must be registered before /recipes/{id}.
// Reads are public; writes require auth (login is "just for publishing").
// ---------------------------------------------------------------------------

/** Public responses never expose the source URL (no crawler backlinks). */
function withoutSourceUrl<T extends { sourceUrl: string | null }>(recipe: T): T {
  return { ...recipe, sourceUrl: null };
}

export function registerRecipeRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/recipes",
      tags: ["Recipes"],
      responses: {
        200: {
          content: {
            "application/json": {
              schema: z.object({ recipes: z.array(recipeResponseSchema) }),
            },
          },
          description:
            "All recipes (the library fits in memory — the client filters). " +
            "sourceUrl is null for unauthenticated requests.",
        },
      },
    }),
    async (c) => {
      const viewer = await getSessionUser(c.req.raw.headers);
      const recipes = await recipesService.listRecipes();
      return c.json({
        recipes: viewer ? recipes : recipes.map(withoutSourceUrl),
      });
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/recipes/tags",
      tags: ["Recipes"],
      responses: {
        200: {
          content: {
            "application/json": { schema: z.object({ tags: z.array(z.string()) }) },
          },
          description: "Distinct tags across all recipes",
        },
      },
    }),
    async (c) => c.json({ tags: await recipesService.distinctTags() }),
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/tags",
      tags: ["Recipes"],
      responses: {
        200: {
          content: {
            "application/json": {
              schema: z.object({
                tags: z.array(
                  z.object({
                    slug: z.string(),
                    facet: z.string(),
                    description: z.string(),
                  }),
                ),
              }),
            },
          },
          description: "Closed tag library (slug, facet, description)",
        },
      },
    }),
    async (c) =>
      c.json({
        tags: TAG_LIBRARY.map(({ slug, facet, description }) => ({
          slug,
          facet,
          description,
        })),
      }),
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/api/recipes",
      tags: ["Recipes"],
      middleware: [requireAuth],
      request: {
        body: {
          content: { "application/json": { schema: recipeInputSchema } },
          required: true,
        },
      },
      responses: { 201: { content: recipeResponseContent, description: "Created recipe" } },
    }),
    async (c) => {
      const input = c.req.valid("json");
      const recipe = await recipesService.createRecipe(input, c.get("user").id);
      return c.json(recipe, 201);
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/recipes/{id}",
      tags: ["Recipes"],
      request: { params: idParams },
      responses: {
        200: {
          content: { "application/json": { schema: recipeDetailSchema } },
          description:
            "Recipe with notes; sourceUrl is null for unauthenticated requests",
        },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { id } = c.req.valid("param");
      const viewer = await getSessionUser(c.req.raw.headers);
      const recipe = await recipesService.getRecipe(id);
      if (!recipe) return c.json({ error: "Recipe not found" }, 404);
      return c.json(viewer ? recipe : withoutSourceUrl(recipe));
    },
  );

  app.openapi(
    createRoute({
      method: "patch",
      path: "/api/recipes/{id}",
      tags: ["Recipes"],
      middleware: [requireAuth],
      request: {
        params: idParams,
        body: {
          content: { "application/json": { schema: recipeInputSchema.partial() } },
          required: true,
        },
      },
      responses: {
        200: { content: recipeResponseContent, description: "Updated recipe" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { id } = c.req.valid("param");
      const input = c.req.valid("json");
      const recipe = await recipesService.updateRecipe(id, input);
      if (!recipe) return c.json({ error: "Recipe not found" }, 404);
      return c.json(recipe);
    },
  );

  // Re-label one recipe through the closed library. Requires a session (or an
  // agent token added later); the labeler runs server-side, so this works in
  // the production image without shipping the retag script.
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/recipes/{id}/retag",
      tags: ["Recipes"],
      middleware: [requireAuth],
      request: { params: idParams },
      responses: {
        200: {
          content: {
            "application/json": {
              schema: z.object({ id: z.string(), tags: z.array(z.string()) }),
            },
          },
          description: "Recipe re-tagged from the closed library",
        },
        400: { description: "Tagging not configured or model failed" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      if (!greenPtConfigured()) {
        return c.json(
          {
            error:
              "Tagging isn't configured — set GREENPT_API_KEY, GREENPT_BASE_URL and GREENPT_MODEL",
          },
          400,
        );
      }

      const { id } = c.req.valid("param");
      const recipe = await recipesService.getRecipe(id);
      if (!recipe) return c.json({ error: "Recipe not found" }, 404);

      try {
        const suggested = await suggestTags(recipe);
        // Personal favorites are human-only; the labeler never assigns them,
        // so carry over whatever the household already marked.
        const personal = recipe.tags.filter((tag) => PERSONAL_TAGS.has(tag));
        const tags = [...new Set([...suggested, ...personal])];
        const updated = await recipesService.updateRecipe(id, { tags });
        return c.json({ id, tags: updated?.tags ?? tags });
      } catch {
        return c.json({ error: "Couldn't tag that recipe — try again" }, 400);
      }
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/api/recipes/{id}",
      tags: ["Recipes"],
      middleware: [requireAuth],
      request: { params: idParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { id } = c.req.valid("param");
      const deleted = await recipesService.deleteRecipe(id);
      if (!deleted) return c.json({ error: "Recipe not found" }, 404);
      return c.body(null, 204);
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/search",
      tags: ["Search"],
      request: { query: searchQuery },
      responses: {
        200: {
          content: {
            "application/json": {
              schema: z.object({
                results: z.array(
                  z.object({ id: z.string(), title: z.string(), score: z.number() }),
                ),
              }),
            },
          },
          description:
            "Fuzzy full-text search over title, ingredients, instructions, tags",
        },
      },
    }),
    async (c) => {
      const { q } = c.req.valid("query");
      return c.json({ results: searchRecipes(q ?? "") });
    },
  );
}
