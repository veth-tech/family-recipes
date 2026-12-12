import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PanelTopOpen } from "lucide-react";
import { marked } from "marked";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { recipeKeys, recipeQuery } from "@/lib/queries";

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`;
}

const ingredientProseClass =
  "[&_p]:my-1 [&_p]:leading-snug [&_ul]:my-1 [&_ul]:ml-4 [&_ul]:list-disc [&_ol]:my-1 [&_ol]:ml-4 [&_ol]:list-decimal [&_li]:my-0.5 [&_h2]:mt-3 [&_h2]:mb-1 [&_h2]:font-heading [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:font-heading [&_a]:underline first:[&_p]:mt-0";

/** Mobile-only floating ingredients reference; mounted only while scrolling instructions. */
function MobileIngredientsPanel({
  html,
  onClose,
}: {
  html: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const dragStart = useRef<{ y: number; height: number } | null>(null);
  const [panelHeight, setPanelHeight] = useState<number | null>(null);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const current = panelRef.current?.getBoundingClientRect().height;
    if (!current) return;
    dragStart.current = { y: event.clientY, height: current };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start) return;
    const next = start.height + (event.clientY - start.y);
    const max = window.innerHeight * 0.8;
    setPanelHeight(Math.max(96, Math.min(max, next)));
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <aside
      ref={panelRef}
      style={{ height: panelHeight ? `${panelHeight}px` : "33dvh" }}
      aria-label="Ingredients reference"
      className="fixed inset-x-0 top-0 z-30 overflow-hidden border-b-2 border-border bg-secondary-background md:hidden"
    >
      <div className="flex h-full flex-col">
        <Button
          size="icon-xs"
          variant="neutral"
          className="absolute right-2 top-2 z-10"
          aria-label="Close ingredients panel"
          onClick={onClose}
        >
          ✕
        </Button>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2 pr-10">
          <p className="mb-1 font-heading">Ingredients</p>
          {html ? (
            <div
              className={ingredientProseClass}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <p className="text-sm text-foreground/50">None listed yet.</p>
          )}
        </div>
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize ingredients panel"
          className="flex h-6 shrink-0 cursor-ns-resize touch-none items-center justify-center border-t-2 border-border"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <span className="h-1.5 w-10 rounded-full bg-foreground/30" />
        </div>
      </div>
    </aside>
  );
}

export default function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: recipe, error: loadError } = useQuery(recipeQuery(id));
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const instructionsRef = useRef<HTMLDivElement>(null);
  const [showIngredientsPanel, setShowIngredientsPanel] = useState(false);
  const [forceIngredientsPanel, setForceIngredientsPanel] = useState(false);
  const ingredientsPanelDismissed =
    searchParams.get("hideIngredients") === "1";

  function openIngredientsPanel() {
    setForceIngredientsPanel(true);
    if (ingredientsPanelDismissed) {
      setSearchParams(
        (params) => {
          const next = new URLSearchParams(params);
          next.delete("hideIngredients");
          return next;
        },
        { replace: true },
      );
    }
  }

  function closeIngredientsPanel() {
    setForceIngredientsPanel(false);
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.set("hideIngredients", "1");
        return next;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    const el = instructionsRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setShowIngredientsPanel(
        rect.top <= window.innerHeight / 3 && rect.bottom > 0,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [recipe?.id]);

  function reload() {
    if (!id) return;
    queryClient.invalidateQueries({ queryKey: recipeKeys.detail(id) });
  }

  async function handleDelete() {
    if (!id || !window.confirm("Delete this recipe for good?")) return;
    setDeleting(true);
    try {
      await api.deleteRecipe(id);
      queryClient.removeQueries({ queryKey: recipeKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: recipeKeys.list });
      queryClient.invalidateQueries({ queryKey: recipeKeys.tags });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setDeleting(false);
    }
  }

  async function handleAddNote(event: React.FormEvent) {
    event.preventDefault();
    if (!id || !noteText.trim()) return;
    setNoteBusy(true);
    try {
      await api.addNote(id, noteText.trim());
      setNoteText("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setNoteBusy(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!window.confirm("Delete this note?")) return;
    try {
      await api.deleteNote(noteId);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handlePhotoUpload(files: FileList | null) {
    if (!id || !files || files.length === 0) return;
    setPhotoBusy(true);
    try {
      const result = await api.uploadPhotos(id, Array.from(files));
      if (result.errors.length > 0) {
        setError(
          `Some photos failed: ${result.errors.map((e) => `${e.name} (${e.error})`).join(", ")}`,
        );
      }
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDeletePhoto(photoId: string) {
    if (!window.confirm("Remove this photo?")) return;
    try {
      await api.deletePhoto(photoId);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const errorMessage = error ?? loadError?.message ?? null;

  if (!recipe && errorMessage) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <AppHeader />
        <p className="font-base text-[#FF4D50]">⚠️ {errorMessage}</p>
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

  const prepTotal = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  const ingredientsHtml = recipe.ingredients.trim()
    ? (marked.parse(recipe.ingredients, {
        async: false,
        breaks: true,
      }) as string)
    : "";
  const instructionsHtml = recipe.instructions
    ? (marked.parse(recipe.instructions, { async: false }) as string)
    : "";

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <AppHeader />

      {ingredientsHtml &&
        (showIngredientsPanel || forceIngredientsPanel) &&
        !ingredientsPanelDismissed && (
          <MobileIngredientsPanel
            html={ingredientsHtml}
            onClose={closeIngredientsPanel}
          />
        )}

      {errorMessage && (
        <p className="mb-4 font-base text-[#FF4D50]">⚠️ {errorMessage}</p>
      )}

      {recipe.photos.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {recipe.photos.map((photo) => (
            <div key={photo.id} className="group relative">
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full rounded-base border-2 border-border object-cover"
              />
              {session && (
                <Button
                  size="icon-xs"
                  variant="neutral"
                  className="absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() => handleDeletePhoto(photo.id)}
                  title="Remove photo"
                >
                  ✕
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {session && (
        <div className="mb-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            multiple
            hidden
            onChange={(event) => handlePhotoUpload(event.target.files)}
          />
          <Button
            variant="neutral"
            size="sm"
            disabled={photoBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            {photoBusy ? "Uploading…" : "📷 Add photos"}
          </Button>
        </div>
      )}

      <div className="mb-6">
        <h1 className="text-3xl">{recipe.title}</h1>
        {recipe.description && (
          <p className="mt-1 text-foreground/70">{recipe.description}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {prepTotal > 0 && (
            <Badge variant="neutral">⏱ {formatMinutes(prepTotal)}</Badge>
          )}
          {recipe.servings && (
            <Badge variant="neutral">Serves {recipe.servings}</Badge>
          )}
          {recipe.tags.map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>
        {(recipe.sourceUrl || recipe.sourceBook) && (
          <p className="mt-3 text-sm text-foreground/60">
            Source:{" "}
            {recipe.sourceUrl ? (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {recipe.sourceUrl}
              </a>
            ) : null}
            {recipe.sourceUrl && recipe.sourceBook ? " · " : ""}
            {recipe.sourceBook}
          </p>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_1.5fr]">
        <Card className="h-fit bg-secondary-background">
          <CardHeader>
            <CardTitle>Ingredients</CardTitle>
            <CardAction>
              <Button
                size="icon-xs"
                variant="neutral"
                className="md:hidden"
                aria-label="Open ingredients panel"
                onClick={openIngredientsPanel}
              >
                <PanelTopOpen />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {ingredientsHtml ? (
              <div
                className={ingredientProseClass}
                dangerouslySetInnerHTML={{ __html: ingredientsHtml }}
              />
            ) : (
              <p className="text-sm text-foreground/50">None listed yet.</p>
            )}
          </CardContent>
        </Card>

        <Card ref={instructionsRef} className="h-fit bg-secondary-background">
          <CardHeader>
            <CardTitle>Instructions</CardTitle>
          </CardHeader>
          <CardContent>
            {instructionsHtml ? (
              <div
                className="[&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:font-heading [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:font-heading [&_li]:ml-4 [&_li]:list-disc [&_ol_>li]:ml-4 [&_ol_>li]:list-decimal [&_p]:my-2 first:[&_p]:mt-0"
                dangerouslySetInnerHTML={{ __html: instructionsHtml }}
              />
            ) : (
              <p className="text-sm text-foreground/50">None listed yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 bg-secondary-background">
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <p className="text-sm text-foreground/50">
            Tasting notes &amp; mods — you can delete notes you wrote.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {session ? (
            <form onSubmit={handleAddNote} className="flex flex-col gap-2">
              <Textarea
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                rows={3}
                placeholder="Doubled the garlic. Next time: less chili…"
              />
              <div>
                <Button type="submit" size="sm" disabled={noteBusy || !noteText.trim()}>
                  {noteBusy ? "Adding…" : "Add note"}
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-sm text-foreground/50">
              Sign in (top right) to leave a note.
            </p>
          )}

          {recipe.notes.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {recipe.notes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-base border-2 border-border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-foreground/60">
                      <span className="font-heading">{note.userName}</span> ·{" "}
                      {note.createdAt.slice(0, 10)}
                    </p>
                    {session?.user.id === note.userId && (
                      <Button
                        size="xs"
                        variant="neutral"
                        className="shrink-0"
                        onClick={() => handleDeleteNote(note.id)}
                        title="Delete note"
                        aria-label="Delete note"
                      >
                        ✕
                      </Button>
                    )}
                  </div>
                  <div
                    className="mt-1 [&_li]:ml-4 [&_li]:list-disc [&_p]:my-1 first:[&_p]:mt-0"
                    dangerouslySetInnerHTML={{
                      __html: marked.parse(note.body, { async: false }) as string,
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            !session && (
              <p className="text-sm text-foreground/50">No notes yet.</p>
            )
          )}
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-wrap items-center gap-2 border-t-2 border-border pt-5">
        {session ? (
          <>
            <Button
              variant="neutral"
              size="sm"
              render={<Link to={`/recipes/${recipe.id}/edit`} />}
            >
              ✏️ Edit recipe
            </Button>
            <Button
              variant="neutral"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "🗑 Delete recipe"}
            </Button>
          </>
        ) : (
          <p className="text-xs text-foreground/50">
            Reading is public — sign in (top right) to edit.
          </p>
        )}
      </div>
    </main>
  );
}
