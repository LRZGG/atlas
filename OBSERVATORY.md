# The Observatory

The preview lives at /observatoire/ under the existing docs root. The current public homepage, language routes and permanent article URLs remain available. No account is necessary.

## Run locally

Use Node 24 for the checks. The committed website can be served directly.

```sh
python -m http.server 8349 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8349/observatoire/?lang=fr or try /observatoire/?lang=en#wow-e.

## Data and build

The repository's normal build-directions.mjs build also refreshes the 3D catalogue. To refresh just the preview from an already built docs/index.html and labo-data.json, use the commands below.

```sh
node build-observatory.mjs
node check-observatory.mjs
```

The build imports the Atlas data and adapts a copy of the interactive map for an iframe. It fails on missing integration hooks. Keep these inputs trusted. Check the original map and embedded map after template changes. The test checks both locales, record identifiers, section text, reference URL structure, room membership, topic counts and investigation data. It does not check the current status of references or verify claims.

For a portable single file with scripts, fonts and Three.js bundled, install esbuild locally and run the optional packager.

```sh
npm install --no-save --no-package-lock esbuild@0.28.2
node standalone.mjs Unknownpedia-3D.html
```

Use HTTP for stable local storage and iframe behavior. External sources and online services need connectivity.

## Navigation and smoke tests

- Drag to look, click the floor to move, use ZQSD, WASD or arrows. On touch screens drag near the bottom left to walk. Use F for the lamp, L for search, M for map and C for notebook.
- Select the Wow! signal on the left lectern. Let the cover open. H lifts the volume or sets it down. Drag a corner halfway and retreat, then turn the sheet in both directions. Check shadows and page numbers. Escape returns the volume.
- In Text mode star a paragraph. Return to Notes and follow the excerpt to the relevant spread. Try a narrow viewport and reduced motion.
- Search for dark matter in French. Try a guided visit and return from the embedded map. Visit each room and inspect its central object. In Cases pin three exhibits and check the verdict.
- On devices without WebGL2 use the catalogue and text reader. Test persistence under the same origin. Personal data stays in browser storage under obs: keys.

## Scope of the preview

Architecture, objects and gloves are procedural Three.js geometry. The library and desk have separate renderers. The hall pauses while reading. Pages use canvas textures, paired surfaces and a bent mesh with a fixed binding. Page motion approximates paper. Only adjacent pages are prefetched, while the bilingual catalogue is loaded as a single data file. This is a staged rollout with shared architectural modules, thematic room tools and one fully scripted case. The telescope filters categories. The folklore index uses approximate coordinates where available.

The catalogue includes short notices, advances and longer dossiers. OpenAlex topics are map entries. Drafts are marked and need editorial review. French summaries adapted from English Wikipedia entries link to the corresponding source. Preserve existing licences and attributions, including CC BY-SA for Wikipedia material, OFL for fonts and MIT for Three.js.
