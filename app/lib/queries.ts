import { queryOptions } from "@tanstack/react-query";

import { api } from "./api";

export const recipeKeys = {
  list: ["recipes"] as const,
  tags: ["tags"] as const,
  detail: (id: string) => ["recipe", id] as const,
};

export const recipesQuery = queryOptions({
  queryKey: recipeKeys.list,
  queryFn: api.listRecipes,
});

export const recipeQuery = (id: string | undefined) =>
  queryOptions({
    queryKey: recipeKeys.detail(id ?? ""),
    queryFn: () => api.getRecipe(id!),
    enabled: Boolean(id),
  });

export const tagsQuery = queryOptions({
  queryKey: recipeKeys.tags,
  queryFn: api.tags,
});
