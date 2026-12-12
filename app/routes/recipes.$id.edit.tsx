import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";

import { AppHeader } from "@/components/app-header";
import { RecipeForm } from "@/components/recipe-form";
import { SignInForm } from "@/components/sign-in-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { recipeKeys, recipeQuery } from "@/lib/queries";

export default function EditRecipe() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();
  const { data: recipe, error: loadError } = useQuery(recipeQuery(id));
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function handleSetPrimary(photoId: string) {
    if (!recipe) return;
    setPhotoBusyId(photoId);
    setPhotoError(null);
    try {
      await api.setPrimaryPhoto(recipe.id, photoId);
      queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
      queryClient.invalidateQueries({ queryKey: recipeKeys.list });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : String(err));
    } finally {
      setPhotoBusyId(null);
    }
  }

  if (isPending) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p>Checking session…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <AppHeader />
        <Card className="bg-secondary-background">
          <CardHeader>
            <CardTitle>Sign in to edit</CardTitle>
            <CardDescription>
              Reading is public — publishing is just for the two of us.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignInForm />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <AppHeader />
        <p className="font-base text-[#FF4D50]">⚠️ {loadError.message}</p>
      </main>
    );
  }

  if (!recipe) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p>Loading recipe…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <AppHeader />
      <h1 className="mb-6 text-3xl">Edit: {recipe.title}</h1>

      {recipe.photos.length > 1 && (
        <Card className="mb-8 bg-secondary-background">
          <CardHeader>
            <CardTitle>Main image</CardTitle>
            <CardDescription>
              Pick the photo shown on recipe cards.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {recipe.photos.map((photo) => {
                const isMain = photo.id === recipe.primaryPhotoId;
                return (
                  <div key={photo.id} className="flex flex-col gap-2">
                    <img
                      src={photo.url}
                      alt=""
                      className="aspect-[4/3] w-full rounded-base border-2 border-border object-cover"
                    />
                    {isMain ? (
                      <p className="text-center text-xs font-heading text-foreground/60">
                        Main image
                      </p>
                    ) : (
                      <Button
                        size="xs"
                        variant="neutral"
                        className="disabled:opacity-100"
                        disabled={photoBusyId === photo.id}
                        onClick={() => handleSetPrimary(photo.id)}
                      >
                        {photoBusyId === photo.id ? "Setting…" : "Set as main"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            {photoError && (
              <p className="mt-3 text-sm font-base text-[#FF4D50]">
                ⚠️ {photoError}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <RecipeForm
        initial={recipe}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          const updated = await api.updateRecipe(recipe.id, input);
          queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
          queryClient.invalidateQueries({ queryKey: recipeKeys.list });
          queryClient.invalidateQueries({ queryKey: recipeKeys.tags });
          navigate(`/recipes/${updated.id}`);
        }}
        onCancel={() => navigate(`/recipes/${recipe.id}`)}
      />
    </main>
  );
}
