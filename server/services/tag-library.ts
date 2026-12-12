/**
 * Closed tag vocabulary for the recipe library.
 *
 * A tag earns a place only if it encodes a decision the recipe text cannot
 * answer by search:
 *   - ingredients, dish names, cuisines, tools -> search already handles them
 *   - prep/cook time -> already a field; the UI filters on it
 *   - vegan/vegetarian -> every recipe is vegan; universal tags are useless
 *
 * Tags describe effort, format, storage, character, role, or personal
 * favorites. Keep this file as the single source of truth: server validation,
 * the AI labeler prompt, and the form picker all read from it.
 */

export type TagFacet =
  | "effort"
  | "format"
  | "planning"
  | "character"
  | "role"
  | "personal";

export type TagDefinition = {
  /** Lowercase, display-ready string. Stored verbatim in recipes.tags. */
  slug: string;
  facet: TagFacet;
  /** What the tag means, in one sentence. */
  description: string;
  /** When the tag is true. */
  applyWhen: string;
  /** When a tempting-but-wrong application should be rejected. */
  avoidWhen?: string;
};

export const TAG_FACETS: readonly { id: TagFacet; label: string }[] = [
  { id: "effort", label: "Effort" },
  { id: "format", label: "Format & cleanup" },
  { id: "planning", label: "Planning & storage" },
  { id: "character", label: "Character" },
  { id: "role", label: "Role on the table" },
  { id: "personal", label: "Personal favorites" },
];

export const TAG_LIBRARY: readonly TagDefinition[] = [
  // Effort ------------------------------------------------------------------
  {
    slug: "easy",
    facet: "effort",
    description: "Low-effort, forgiving, few steps — not a synonym for fast.",
    applyWhen:
      "About six steps or fewer, no special technique, and hard to overcook.",
    avoidWhen:
      "A long bake or multi-component dish even if each step is simple; use project.",
  },
  {
    slug: "project",
    facet: "effort",
    description: "Worth planning: multi-stage or long hands-on work.",
    applyWhen:
      "Roughly 90+ minutes of active work, several components, or a technique that needs attention.",
    avoidWhen: "Long passive oven time with very little hands-on work.",
  },

  // Format & cleanup --------------------------------------------------------
  {
    slug: "one pot",
    facet: "format",
    description: "One vessel for the main cook; minimal cleanup.",
    applyWhen:
      "The main dish cooks in a single pot or pan (pasta cooked in its sauce counts).",
    avoidWhen: "A separate pasta pot, blender, or several pans.",
  },
  {
    slug: "sheet pan",
    facet: "format",
    description: "The oven tray does most of the work.",
    applyWhen: "Most ingredients roast together on one tray with little stovetop work.",
  },
  {
    slug: "no cook",
    facet: "format",
    description: "Assembly only; no heat at all.",
    applyWhen: "The recipe is assembled, mixed, or chilled without cooking.",
    avoidWhen: "Toasting, boiling, or frying any component.",
  },

  // Planning & storage ------------------------------------------------------
  {
    slug: "meal prep",
    facet: "planning",
    description: "Portionable and holds for several days.",
    applyWhen: "Designed to prep ahead and eat across the week.",
  },
  {
    slug: "freezer friendly",
    facet: "planning",
    description: "Freezes and reheats without losing texture.",
    applyWhen: "Soup, chili, burritos, baked goods, patties, and similar.",
    avoidWhen: "Salads, fresh herbs, or crisp fried things.",
  },
  {
    slug: "leftovers",
    facet: "planning",
    description: "Better or just as good the next day.",
    applyWhen: "The recipe says leftovers reheat well, or it is a stew, soup, or braise.",
    avoidWhen: "Anything that must be served immediately.",
  },

  // Character ---------------------------------------------------------------
  {
    slug: "comfort",
    facet: "character",
    description: "Rich, familiar, soothing.",
    applyWhen: "Creamy, carb-heavy, umami, or nostalgic.",
  },
  {
    slug: "spicy",
    facet: "character",
    description: "Noticeable heat.",
    applyWhen: "Chili, cayenne, gochujang, or similar — more than a pinch of black pepper.",
  },
  {
    slug: "fresh",
    facet: "character",
    description: "Bright, herbal, acidic, light.",
    applyWhen: "Lemon, herbs, raw vegetables, or vinegar-forward flavors lead.",
  },
  {
    slug: "smoky",
    facet: "character",
    description: "Smoked, charred, or grilled flavor.",
    applyWhen: "Smoked paprika, char, grill, or chipotle is a defining note.",
  },

  // Role on the table -------------------------------------------------------
  {
    slug: "breakfast",
    facet: "role",
    description: "Meant for breakfast.",
    applyWhen: "The recipe is designed as a breakfast dish.",
  },
  {
    slug: "lunch",
    facet: "role",
    description: "The midday meal; portable or quick to eat.",
    applyWhen: "Built for a lunchbox, desk lunch, or a light midday meal.",
    avoidWhen: "A dinner main that merely happens to reheat well.",
  },
  {
    slug: "main",
    facet: "role",
    description: "The center of the plate.",
    applyWhen: "It is a complete dish intended to be the meal.",
  },
  {
    slug: "side dish",
    facet: "role",
    description: "Accompanies a main.",
    applyWhen: "It is designed to sit beside the main dish.",
  },
  {
    slug: "dessert",
    facet: "role",
    description: "Sweet end to a meal.",
    applyWhen: "The recipe is a sweet dessert.",
  },
  {
    slug: "snack",
    facet: "role",
    description: "Small, between meals.",
    applyWhen: "It is a small bite rather than a meal component.",
  },
  {
    slug: "condiment",
    facet: "role",
    description: "Sauce, spice blend, or topping — not a standalone dish.",
    applyWhen: "It is meant to be added to other food.",
  },

  // Personal ----------------------------------------------------------------
  {
    slug: "favorite",
    facet: "personal",
    description: "A repeat household favorite.",
    applyWhen: "Someone in the house asks for it again; this is human judgment.",
  },
  {
    slug: "b-favorite",
    facet: "personal",
    description: "Brandon's repeat favorite.",
    applyWhen: "Brandon asks for it again; human-only.",
  },
  {
    slug: "t-favorite",
    facet: "personal",
    description: "T's repeat favorite.",
    applyWhen: "T asks for it again; human-only.",
  },
  {
    slug: "e-favorite",
    facet: "personal",
    description: "E's repeat favorite.",
    applyWhen: "E asks for it again; human-only.",
  },
];

export const TAG_SLUGS: ReadonlySet<string> = new Set(
  TAG_LIBRARY.map((tag) => tag.slug),
);

export const TAG_BY_SLUG: ReadonlyMap<string, TagDefinition> = new Map(
  TAG_LIBRARY.map((tag) => [tag.slug, tag] as const),
);

/** Human-only favorites: the labeler must never assign these. */
export const PERSONAL_TAGS: ReadonlySet<string> = new Set(
  TAG_LIBRARY.filter((tag) => tag.facet === "personal").map((tag) => tag.slug),
);

/** Ceiling for the AI labeler; personal favorites are added by people later. */
export const MAX_AI_TAGS = 5;

/** Storage/UI ceiling: five descriptive tags plus up to four favorites. */
export const MAX_TAGS_PER_RECIPE = 9;

/** At most this many tags from each facet. Keeps chips meaningful. */
export const FACET_LIMITS: Record<TagFacet, number> = {
  effort: 1,
  format: 1,
  planning: 2,
  character: 1,
  role: 2,
  personal: 4,
};

/**
 * Diet tags are universal here (every recipe is vegan), and ingredient/dish
 * tags are searchable. The labeler is told not to use these; the sanitizer
 * drops anything that is not in TAG_LIBRARY anyway.
 */
export const BANNED_TAGS: readonly string[] = [
  "vegan",
  "vegetarian",
  "plant based",
  "plant-based",
  "dairy free",
  "dairy-free",
  "egg free",
  "egg-free",
  "meatless",
];

/**
 * Legacy tags from the old AI/freeform scheme. Map the salvageable ones;
 * everything else falls through and gets dropped because it is not in
 * TAG_LIBRARY.
 */
export const LEGACY_TAG_ALIASES: Record<string, string> = {
  "comfort food": "comfort",
  "one pot": "one pot",
  "one-pot": "one pot",
  "side dish": "side dish",
  "side-dish": "side dish",
  "b-favorite": "b-favorite",
  "b favorite": "b-favorite",
  "t-favorite": "t-favorite",
  "t favorite": "t-favorite",
  "e-favorite": "e-favorite",
  "e favorite": "e-favorite",
  "freezer-friendly": "freezer friendly",
  "meal-prep": "meal prep",
  "sheet-pan": "sheet pan",
  "no-cook": "no cook",
  dinner: "main",
  bowl: "main",
  burrito: "main",
  wrap: "main",
  casserole: "main",
};

/**
 * Normalize arbitrary tag input to the closed library.
 * - lowercases and collapses whitespace/hyphens
 * - applies legacy aliases
 * - drops anything not in the library (ingredients, diet tags, time words)
 * - dedupes and enforces facet limits + the overall cap
 */
export function sanitizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];

  const accepted: string[] = [];
  for (const raw of input) {
    if (typeof raw !== "string") continue;

    const rawKey = raw.trim().toLowerCase();
    if (!rawKey) continue;

    const normalized = rawKey.replace(/[-_]+/g, " ").replace(/\s+/g, " ");
    const slug =
      LEGACY_TAG_ALIASES[rawKey] ??
      LEGACY_TAG_ALIASES[normalized] ??
      normalized;

    if (!TAG_SLUGS.has(slug) || accepted.includes(slug)) continue;
    accepted.push(slug);
  }

  const counts = new Map<TagFacet, number>();
  const result: string[] = [];
  for (const slug of accepted) {
    const definition = TAG_BY_SLUG.get(slug);
    if (!definition) continue;

    const used = counts.get(definition.facet) ?? 0;
    if (used >= FACET_LIMITS[definition.facet]) continue;

    counts.set(definition.facet, used + 1);
    result.push(slug);
    if (result.length >= MAX_TAGS_PER_RECIPE) break;
  }

  return result;
}

/** One line per tag for the labeler prompt. */
export function tagListForPrompt(): string {
  return TAG_FACETS.filter((facet) => facet.id !== "personal").flatMap((facet) =>
    TAG_LIBRARY.filter((tag) => tag.facet === facet.id).map((tag) => {
      const avoid = tag.avoidWhen ? ` Avoid when: ${tag.avoidWhen}` : "";
      return `- ${tag.slug} [${facet.label}] — ${tag.description} Apply when: ${tag.applyWhen}${avoid}`;
    }),
  ).join("\n");
}
