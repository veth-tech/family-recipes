export const AI_GUIDE = `# Family Recipes — API guide for AI assistants

This is a small, private recipe library (two users, vegan household).
Everything below works with plain HTTP + JSON. This site is invite-only:
you cannot register; the owner gives you existing credentials to sign in with.

## 1. Authenticate

    POST /api/auth/sign-in/email
    Content-Type: application/json

    {"email": "<your email>", "password": "<your password>"}

The response sets a session cookie. Keep it (cookie jar) and send it with
every subsequent request. Check who you are with GET /api/me.

## 2. Reading

    GET  /api/recipes            → {"recipes": [...]}  (whole library; sourceUrl is null unless authenticated)
    GET  /api/recipes/{id}       → full recipe incl. notes + photos (sourceUrl is null unless authenticated)
    GET  /api/recipes/tags       → {"tags": [...]}  (tags in use)
    GET  /api/tags               → {"tags": [{slug, facet, description}]}  (closed library)
    GET  /api/search?q=lentils   → fuzzy full-text (typos welcome)

## 3. Writing (all require the session cookie)

    POST   /api/recipes            create — JSON body:
    {
      "title": "Crispy Tofu Peanut Noodles",        // required
      "description": "One line about why it slaps", // optional
      "sourceUrl": "https://…",                     // optional
      "sourceBook": "Veganomicon p. 112",           // optional
      "servings": 4, "prepMinutes": 15, "cookMinutes": 20,  // optional ints
      "ingredients": "400 g firm tofu\\n3 tbsp soy sauce",   // inline markdown
                                    // (bold/links ok), ONE
                                    // INGREDIENT PER LINE, verbatim
      "instructions": "1. Press the tofu…\\n\\n## Sauce\\n- Whisk…", // markdown ok
      "tags": ["easy", "main"]                    // closed library; no ingredients, no vegan/vegetarian
    }
    PATCH  /api/recipes/{id}         partial update (same fields, all optional)
    POST   /api/recipes/{id}/retag   re-label one recipe from the closed library
                                     (requires the session cookie; server-side
                                     AI call, applies tags directly)
    DELETE /api/recipes/{id}         delete (cascades notes + photos)
    POST   /api/recipes/{id}/notes   {"body": "Doubled the garlic"} — attributed
                                     tasting note
    DELETE /api/notes/{noteId}       delete one of your own notes
    POST   /api/import/url           {"url": "https://…"} — parses the page's
                                     schema.org Recipe data into a DRAFT.
                                     It is NOT saved. Review the draft, then
                                     create via POST /api/recipes. Some sites
                                     block bots (403) — fall back to asking
                                     the user for the details. Pages without
                                     schema.org data are fed to an AI model,
                                     which reads the recipe from the page text.
    POST   /api/import/fix          {"recipe": {...}, "prompt": "remove the
                                     prices from the ingredients"} — applies a
                                     free-text edit to an in-progress recipe
                                     and returns the full updated one as a
                                     DRAFT. Nothing is written to the library;
                                     the client reviews it first.
    POST   /api/import/text         {"text": "…"} — raw recipe text the user
                                     copied off a page (select-all + paste).
                                     The AI model reads it and returns the
                                     same DRAFT shape. Works for sites that
                                     block automated fetching.
    POST   /api/import/photo         multipart/form-data, field "file" — a photo
                                     of a recipe (cookbook page, card,
                                     screenshot). A vision model reads it and
                                     returns the same DRAFT shape. Review the
                                     draft, then create via POST /api/recipes.

## 4. Photos

    POST /api/recipes/{id}/photos            multipart/form-data, field "files"
    POST /api/recipes/{id}/photos/from-url   {"url": "<image url>"} (server downloads)
    PUT  /api/recipes/{id}/primary-photo     {"photoId": "<photo id>"} — main image
    DELETE /api/photos/{photoId}
    GET  /api/photos/{photoId}               public image bytes

## 5. Conventions

- Ingredients are inline markdown, one per line — preserve the author's wording.
- Instructions are markdown; numbered steps render as a list.
- Tags come from a closed library (effort, format, storage, character, role). Personal favorites (favorite, b-favorite, t-favorite, e-favorite) are human-only. Ingredients, cuisines, tools, time words, and vegan/vegetarian are not tags — search and the time fields already cover them.
- Source URLs are private: public reads return sourceUrl: null. Sign in to see them.
- Notes are attributed history; authors can delete their own. Photos live in /data.
- Full machine-readable spec: GET /doc (OpenAPI 3.0). Browsable UI: /docs.
- Be polite: this is a family site. Don't bulk-delete anything.
`;
