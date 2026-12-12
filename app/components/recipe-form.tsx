import { useState } from "react";

import { BusyLabel } from "@/components/busy-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import {
  FACET_LIMITS,
  MAX_TAGS_PER_RECIPE,
  TAG_BY_SLUG,
  TAG_FACETS,
  TAG_LIBRARY,
  sanitizeTags,
} from "../../server/services/tag-library";
import type { RecipeDraft } from "../../server/services/import";
import type { RecipeInput } from "../../server/services/recipes";

type Props = {
  initial?: Partial<RecipeInput>;
  submitLabel: string;
  onSubmit: (input: RecipeInput) => Promise<void>;
  onCancel?: () => void;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-heading">{label}</span>
      {children}
    </label>
  );
}

export function RecipeForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [sourceBook, setSourceBook] = useState(initial?.sourceBook ?? "");
  const [servings, setServings] = useState(initial?.servings?.toString() ?? "");
  const [prepMinutes, setPrepMinutes] = useState(initial?.prepMinutes?.toString() ?? "");
  const [cookMinutes, setCookMinutes] = useState(initial?.cookMinutes?.toString() ?? "");
  const [ingredients, setIngredients] = useState(initial?.ingredients ?? "");
  const [instructions, setInstructions] = useState(initial?.instructions ?? "");
  const [tags, setTags] = useState<string[]>(
    sanitizeTags(initial?.tags ?? []),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [fixPrompt, setFixPrompt] = useState("");
  const [fixing, setFixing] = useState(false);
  const [fixError, setFixError] = useState<string | null>(null);

  function toggleTag(slug: string) {
    setTags((prev) => {
      if (prev.includes(slug)) return prev.filter((tag) => tag !== slug);

      const definition = TAG_BY_SLUG.get(slug);
      if (!definition) return prev;

      const sameFacet = prev.filter(
        (tag) => TAG_BY_SLUG.get(tag)?.facet === definition.facet,
      );
      const next =
        sameFacet.length >= FACET_LIMITS[definition.facet]
          ? [...prev.filter((tag) => tag !== sameFacet[0]), slug]
          : [...prev, slug];

      const sanitized = sanitizeTags(next);
      if (sanitized.includes(slug) || prev.length < MAX_TAGS_PER_RECIPE) {
        return sanitized;
      }

      // At the overall cap: drop the oldest pick and retry so the click isn't dead.
      return sanitizeTags([...prev.slice(1), slug]);
    });
  }

  const numberOrNull = (value: string) =>
    value.trim() === "" ? null : Number(value);

  /** Write an AI-returned draft back into the form, keeping what's absent. */
  function applyDraft(draft: RecipeDraft) {
    if (draft.title) setTitle(draft.title);
    if (draft.description !== null) setDescription(draft.description);
    if (draft.servings !== null) setServings(String(draft.servings));
    if (draft.prepMinutes !== null) setPrepMinutes(String(draft.prepMinutes));
    if (draft.cookMinutes !== null) setCookMinutes(String(draft.cookMinutes));
    if (draft.ingredients) setIngredients(draft.ingredients);
    if (draft.instructions) setInstructions(draft.instructions);
    if (draft.tags.length > 0) setTags(sanitizeTags(draft.tags));
  }

  async function handleFix() {
    if (!fixPrompt.trim()) return;
    setFixing(true);
    setFixError(null);
    try {
      const fixed = await api.fixRecipe(buildInput(), fixPrompt.trim());
      applyDraft(fixed);
      setFixPrompt("");
    } catch (err) {
      setFixError(err instanceof Error ? err.message : String(err));
    } finally {
      setFixing(false);
    }
  }

  function buildInput(): RecipeInput {
    return {
      title: title.trim(),
      description: description.trim() || null,
      sourceUrl: sourceUrl.trim() || null,
      sourceBook: sourceBook.trim() || null,
      servings: numberOrNull(servings),
      prepMinutes: numberOrNull(prepMinutes),
      cookMinutes: numberOrNull(cookMinutes),
      ingredients,
      instructions,
      tags,
    };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit(buildInput());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field label="Title *">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Crispy Tofu Peanut Noodles"
          required
        />
      </Field>

      <Field label="Description">
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="One line about why this slaps"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Source URL">
          <Input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://…"
          />
        </Field>
        <Field label="Source book">
          <Input
            value={sourceBook}
            onChange={(e) => setSourceBook(e.target.value)}
            placeholder="e.g. Veganomicon p. 112"
          />
        </Field>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <Field label="Servings">
          <Input
            type="number"
            min={1}
            value={servings}
            onChange={(e) => setServings(e.target.value)}
          />
        </Field>
        <Field label="Prep (min)">
          <Input
            type="number"
            min={0}
            value={prepMinutes}
            onChange={(e) => setPrepMinutes(e.target.value)}
          />
        </Field>
        <Field label="Cook (min)">
          <Input
            type="number"
            min={0}
            value={cookMinutes}
            onChange={(e) => setCookMinutes(e.target.value)}
          />
        </Field>
      </div>

      <Field label="Ingredients (markdown welcome, one per line)">
        <Textarea
          value={ingredients}
          onChange={(e) => setIngredients(e.target.value)}
          rows={8}
          className="font-mono text-[13px]"
          placeholder={"400 g firm tofu, pressed\n3 tbsp soy sauce\n…"}
        />
      </Field>

      <Field label="Instructions (markdown welcome)">
        <Textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={12}
          placeholder={"1. Press the tofu…\n\n## Sauce\n- Whisk everything together"}
        />
      </Field>

      <Field label="Tags">
        <div className="flex flex-col gap-3">
          {TAG_FACETS.map((facet) => {
            const facetTags = TAG_LIBRARY.filter(
              (tag) => tag.facet === facet.id,
            );
            if (facetTags.length === 0) return null;

            return (
              <div key={facet.id}>
                <span className="text-xs font-heading text-foreground/60">
                  {facet.label}
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {facetTags.map((tag) => (
                    <Button
                      key={tag.slug}
                      type="button"
                      size="xs"
                      variant={tags.includes(tag.slug) ? "default" : "neutral"}
                      onClick={() => toggleTag(tag.slug)}
                      title={tag.description}
                    >
                      {tag.slug}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-foreground/60">
          Tags describe what search can&apos;t: effort, format, storage,
          character, role. Personal favorites are human-only.
        </p>
      </Field>

      {error && <p className="font-base text-[#FF4D50]">⚠️ {error}</p>}

      <div className="rounded-base border-2 border-dashed border-border p-4">
        <span className="text-sm font-heading">Fix with AI</span>
        <p className="mt-0.5 text-xs text-foreground/60">
          Tell the model to clean up the recipe above — it rewrites the form
          in place. e.g. &ldquo;remove the prices from the ingredients&rdquo;
        </p>
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <Input
            value={fixPrompt}
            onChange={(e) => setFixPrompt(e.target.value)}
            placeholder='e.g. "remove the prices from the ingredients"'
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleFix();
              }
            }}
          />
          <Button
            type="button"
            variant="neutral"
            disabled={fixing || !fixPrompt.trim()}
            onClick={handleFix}
            className="shrink-0 disabled:opacity-100"
          >
            {fixing ? <BusyLabel past="Fixing" /> : "Apply fix"}
          </Button>
        </div>
        {fixError && (
          <p className="mt-2 text-sm font-base text-[#FF4D50]">⚠️ {fixError}</p>
        )}
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={saving || !title.trim()}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="neutral" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
