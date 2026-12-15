import { useQuery } from "@tanstack/react-query";
import MiniSearch from "minisearch";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";

import { RecipeCard } from "@/components/recipe-card";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { recipesQuery } from "@/lib/queries";
import type { RecipeDTO } from "../../server/services/recipes";

export default function Home() {
  const { data: recipes, error } = useQuery(recipesQuery);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const activeTags = searchParams.getAll("tag");

  const tags = useMemo(
    () => [...new Set((recipes ?? []).flatMap((r) => r.tags))].sort(),
    [recipes],
  );

  // Client-side fuzzy index over the whole library — instant as-you-type
  const searchIndex = useMemo(() => {
    if (!recipes) return null;
    const index = new MiniSearch<RecipeDTO>({
      fields: ["title", "description", "ingredients", "instructions", "tags"],
      storeFields: ["id"],
    });
    index.addAll(recipes);
    return index;
  }, [recipes]);

  const filtered = useMemo(() => {
    if (!recipes) return [];
    let result = recipes;
    const q = query.trim();
    if (q && searchIndex) {
      const ids = new Set(
        searchIndex.search(q, { fuzzy: 0.2, prefix: true }).map((hit) => hit.id),
      );
      result = result.filter((r) => ids.has(r.id));
    }
    if (activeTags.length > 0) {
      result = result.filter((r) => activeTags.every((t) => r.tags.includes(t)));
    }
    return result;
  }, [recipes, query, activeTags, searchIndex]);

  function toggleTag(tag: string) {
    // Discrete filter changes push history, so Back can undo a filter.
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      const active = next.getAll("tag");
      next.delete("tag");
      const updated = active.includes(tag)
        ? active.filter((t) => t !== tag)
        : [...active, tag];
      for (const t of updated) next.append("tag", t);
      return next;
    });
  }

  function clearTags() {
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.delete("tag");
      return next;
    });
  }

  function updateQuery(value: string) {
    // Replace so typing doesn't spam the back history; leaving the page and
    // returning restores the search from the URL.
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        if (value) next.set("q", value);
        else next.delete("q");
        return next;
      },
      { replace: true },
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <AppHeader />

      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl">Our recipes</h1>
          {recipes && (
            <p className="text-sm text-foreground/60">
              {recipes.length} recipe{recipes.length === 1 ? "" : "s"} in the
              library
            </p>
          )}
        </div>
        <Button size="sm" render={<Link to="/recipes/new" />}>
          + Add recipe
        </Button>
      </div>

      <Input
        type="search"
        value={query}
        onChange={(event) => updateQuery(event.target.value)}
        placeholder="Search recipes, ingredients… (fuzzy, typos welcome)"
        className="h-12 text-base"
      />

      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Button
              key={tag}
              size="xs"
              variant={activeTags.includes(tag) ? "default" : "neutral"}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </Button>
          ))}
          {activeTags.length > 0 && (
            <Button size="xs" variant="noShadow" onClick={clearTags}>
              clear
            </Button>
          )}
        </div>
      )}

      {error && <p className="mt-6 font-base text-[#FF4D50]">⚠️ {error.message}</p>}

      {recipes && (
        <>
          <p className="mt-6 text-sm text-foreground/60">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
            {query.trim() && ` for “${query.trim()}”`}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {filtered.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
          {recipes.length > 0 && filtered.length === 0 && (
            <div className="mt-6 rounded-base border-2 border-border bg-secondary-background p-6 text-center">
              <p className="font-heading">Nothing matches</p>
              <p className="text-sm text-foreground/60">
                Try fewer words — the fuzzy search forgives a lot, but not
                everything.
              </p>
            </div>
          )}
          {recipes.length === 0 && !error && (
            <div className="mt-6 rounded-base border-2 border-border bg-secondary-background p-6 text-center">
              <p className="font-heading">Empty library!</p>
              <p className="text-sm text-foreground/60">
                Add your first recipe to get started.
              </p>
              <div className="mt-4">
                <Button render={<Link to="/recipes/new" />}>+ Add recipe</Button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
