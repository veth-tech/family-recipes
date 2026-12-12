import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";

import { AppHeader } from "@/components/app-header";
import { RecipeForm } from "@/components/recipe-form";
import { SignInForm } from "@/components/sign-in-form";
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
