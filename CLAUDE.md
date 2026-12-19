# Unknownpedia: context for Claude

Unknownpedia is a bilingual public library of open scientific questions. The 3D Observatory is live at https://unknownpedia.org/ and /observatoire/. The original interactive atlas remains at /atlas/, /fr/ and /en/. Permanent article links still work. Hosting is static on GitHub Pages.

The author works solo. Reply in concise French. Keep code, comments, commits and repository documentation in English. Provide both French and English for visitor-facing text.

## Product discussion

The author wants visitors to come away saying they discovered fascinating subjects while getting lost in the library. Prioritize a sense of discovery, unexpected connections and easy ways back. Investigations are optional. The author is reconsidering the structure and what belongs in the application. In a brainstorming session, challenge the current design, explain what a newcomer would actually do, and separate proposals from shipped features. The product direction is open. Do not treat a concept as an approved build plan.

Read `OBSERVATORY.md` for current behavior and `METHOD.md` for data limits. `PRODUCT.md`, `TODO.md` and parts of `README.md` describe the earlier map project. Check counts against the generated catalogue. The old map's visual rules apply to that map only.

- The intended audience is curious non-specialists. The experience should feel like a mysterious, credible scientific observatory. Keep it fluid, with minimal screen clutter. Books open in front of the reader without visible hands or arms. Preserve a direct reading path, accessible text, keyboard and touch controls.
- `docs/observatoire/catalog.js` defines the eight rooms and content. `world.js` renders the rooms in Three.js. `book.js` handles reading. `app.js` connects search, the notebook, instruments and investigations. `mobile.js` and `display.js` handle the mobile guide and native display modes. The notebook and multi-step mobile guide already exist.
- The Map (La Carte) is the entrance gallery. A holographic relief shows research publications above a walkable glass star well. Four elevated galleries surround it. The featured questions in `regions.js` are proposals pending author approval. The study reflects local reading history and saved items. The other six rooms hold the collections. The catalogue currently contains 219 entries of uneven depth. Only the Wow! signal has a scripted three-exhibit investigation. A brief, a research topic and an investigation are different editorial objects.
- The hologram shares the detailed 2D atlas layout in `carte.tpl.html`. Height represents publication density. The spiral underneath is decorative. Use `D.T` coordinates, `D.Q` marker positions and publication sums from `annees.json`. Positions include editorial choices. Never describe distances as measurements. The radial `tableStars` layout belongs only to the separate discipline dial in `atlas.js`. Separate scientific uncertainty, historical puzzles and cultural folklore. Label illustrative reconstructions and AI drafts.
- The public site runs on desktop and phones. Do not claim physical phone verification from emulation. Test in a browser before validating code changes. Preserve deep links and the original atlas.

## Commands

- Rebuild the site: `BASE=https://unknownpedia.org node build-directions.mjs` (writes `docs/`). Use Node 24 for the Observatory checks.
- After editing the 3D entry point or catalogue, run `node build-observatory.mjs` and `node check-observatory.mjs`. Edit `docs/observatoire/index.html` as the source. Both `docs/index.html` and `docs/observatoire/data.js` are generated.
- View the site: serve `docs/` (e.g. `python -m http.server -d docs 8123`). Fonts are in `/fonts/`, so they must be at the server root.
- Data: `fetch-squelette.mjs`, `fetch-liens-sujets.mjs`, `fetch-annees.mjs`, `fetch-recent.mjs`, `fetch-fiches.mjs`. The OpenAlex key comes from `OPENALEX_API_KEY` (or `OPENALEX_KEY_FILE`), **never in a file of the repository**.
- Fiche check: `node check-fiches.mjs` (writes `checks/`). Share images: `node build-partage.mjs` (needs a local server and Playwright).
- Prototypes (outside the site): `build-maquettes.mjs`, `build-proto.mjs`, `build-sciguessr.mjs` read `carte-de-l-inconnu.html` (a fragment produced by the main build); their outputs are git-ignored. `docs/labo/` holds unlisted design experiments with demo data.

## Decisions taken (do not reopen without a reason)

- **Original 2D atlas** (`carte.tpl.html`) uses contour lines and carmine question marks on a patent-style plate. Keep the context text visible on entry.
- **Honesty first**: the relief measures research effort (papers published), not knowledge. Every fiche says it is an AI-written draft until a named specialist has reviewed it (`relue: { par, date }` in the fiche in `questions.json`). Never hide the use of AI.
- **No accounts, votes or rankings at launch. Never ads.** Contribution through GitHub.
- **Licences**: OpenAlex data CC0; Wikipedia excerpts CC BY-SA (credited); fonts and images only under free licences, credited. Fonts (IM Fell DW Pica, Archivo Narrow, OFL) are self-hosted in `docs/fonts/` with their licences: never load an external resource in the visitor's browser. The licence choice for the repository (MIT / CC BY-SA 4.0) is proposed, **not yet confirmed by the author**.
- **Name**: Unknownpedia. Questions come from published lists (Science 2005, Millennium problems, Hilbert, Wikipedia lists, Smale), hand-picked; each question keeps its source.
- Never invent numbers, testimonials or references. Matching a record in OpenAlex establishes its identity. It does not validate the claim or substitute for expert review.
- Advances (`advances.json`) are shown as "!" (same style as "?"), with an "IA" tag only when a read source says an AI contributed. Default view: since 2020; the Advances filter shows all.
- Mysteries are on the map as questions of type `enigme` (a “?” inside a thin hollow circle; real questions are a plain “?”; the small square was dropped because visitors could not read it); folklore is not on the map (a legend is not a research topic).

- Claims (`ia.json` entries with a `ladder`) show a five-rung verification ladder; a rung is `yes` only with two independent publishers or one primary source (the build enforces it). Forecasts are no-money, no-account; the optional API in `api/` must be first-party (never a third-party origin in the visitor's browser).

## Known pitfalls

- `textes.json` holds the atlas interface texts. The Observatory also uses `tr()` and `loc()` in its JavaScript modules. Topic names are English (OpenAlex); the 250 subfields have French names in `sous-disciplines-fr.json`.
- The layout (cohesion, dilation of the central void) is partly editorial: read `METHOD.md` before presenting it as a measurement.
- The relief uses `annees.json` sums, not OpenAlex's `works_count` (wrong for some topics: see `OPENALEX-COUNTS.md`).
- The `build-*.mjs` templates extract `DATA` from `carte-de-l-inconnu.html`: keep the line `const DATA = ...;` followed by `const { F, S, L` in `carte.tpl.html`.
- The repository is public: no secrets, no personal address, no file of the `.claude/` folder. The OpenAlex key must live in an environment variable or a repository secret.

## Editorial backlog

The catalogue currently includes 150 questions. Of these, 29 have developed fiches, including eight mysteries. The other 121 are briefs. The collection also includes 37 advances, 12 additional records and 20 folklore entries. Enriching a small selection and seeking expert review are possible priorities. Check the current data before quoting these counts.
