# The Observatory

The Observatory is the homepage at / and is also available at /observatoire/. The original interactive map lives at /atlas/. The language routes and permanent article URLs remain available. No account is necessary.

## Run locally

Use Node 24 for the checks. The committed website can be served directly.

```sh
python -m http.server 8349 --bind 127.0.0.1 --directory docs
```

Open http://127.0.0.1:8349/?lang=fr or try /observatoire/?lang=en#wow-e.

## Data and build

The repository's normal build-directions.mjs build also refreshes the 3D catalogue. To refresh the homepage and catalogue from docs/observatoire/index.html, an already built docs/atlas/index.html and labo-data.json, use the commands below.

```sh
node build-observatory.mjs
node check-observatory.mjs
```

The build imports the Atlas data and adapts a copy of the interactive map for an iframe. It fails on missing integration hooks. Keep these inputs trusted. Check the original map and embedded map after template changes. The test checks both locales, record identifiers, section text, reference URL structure, room membership, topic counts and investigation data. It does not check the current status of references or verify claims.

For a portable single file with scripts, fonts, MP3 effects and Three.js bundled, install esbuild locally and run the optional packager.

```sh
npm install --no-save --no-package-lock esbuild@0.28.2
node standalone.mjs Unknownpedia-3D.html
```

Use HTTP for stable local storage and iframe behavior. External sources and online services need connectivity.

## Navigation and smoke tests

- Click inside the room to capture the mouse. Move the mouse to look around. Aim at an object and left-click or press E. Escape releases the pointer. Turn several full circles in each direction and look around during a guided move. If raw motion is unavailable, the browser should retry ordinary pointer lock. If the browser denies both modes, drag with the left button to turn, release to reposition and click to interact with the target at the centre. Leaving the viewport exits this mode.
- Walk with ZQSD, WASD or arrows. Shift-click the floor for an explicit guided move. Touch users can tap, walk with the left thumb at lower left and look around with the other thumb at the same time. Test right-click during a move, alt-tab, key release outside the window, switching rooms and opening a panel while walking. Movement must stop each time.
- Use F for the lamp, L for search, M for the atlas and C for the notebook. The sound button mutes everything. The visitor guide also has a separate music switch. Effects come from Kenney under CC0, with sources listed in [the audio credits](docs/observatoire/audio/CREDITS.md).
- On first mobile launch or via Menu → Replay guide, check Safari’s Share → View More → Add to Home Screen (+) steps, Samsung Internet’s three-line menu and Chrome’s three-dot menu. Check the native install prompt when available. Skip installation and verify that standalone launches omit this step.
- Select Landscape in the guide or Menu → Settings. Check native fullscreen and orientation lock where supported. When locking fails, the screen stays upright until the OS rotates. Verify that turning the device dismisses the prompt and that staying in portrait remains possible. Search with the system keyboard, open the notebook, test two-thumb movement, book swipes and atlas sectors in both orientations. Exit fullscreen or choose Automatic rotation to release a native lock.
- Select the Wow! signal on the left lectern. Watch the hands lift the volume and open the cover against the same room. Drag a corner halfway and retreat, then turn the sheet in both directions. Check shadows and page numbers. Escape returns the volume. When entered from mouse look, closing the reader restores it.
- Select a sector on the atlas, then a field and a subfield. Try the year slider, open questions, a room visit and Detailed terrain. The dial groups topics by discipline and uses dot size for publication counts. The table uses height for the same measure. The dial positions are illustrative. The detailed atlas retains its original layout.
- In Text mode star a paragraph. Return to Notes and follow the excerpt to the relevant spread. Try a narrow viewport and reduced motion.
- Search for dark matter in French. Try a guided visit and return from the embedded map. Visit each room and inspect its central object. In Cases pin three exhibits and check the verdict.
- On devices without WebGL2 use the catalogue and text reader. Test persistence under the same origin. Personal data stays in browser storage under obs: keys.

## Scope of the preview

Architecture, objects and gloves are procedural Three.js geometry. A transparent second renderer handles the book and gloves. The room remains visible and pauses while reading. The sky follows the camera while the mountain meshes stay fixed in world coordinates. Pages use canvas textures, paired surfaces and a bent mesh with a fixed binding. Page motion approximates paper. Only adjacent pages are prefetched, while the bilingual catalogue is loaded as a single data file. This is a staged rollout with shared architectural modules, thematic room tools and one fully scripted case. The telescope filters categories. The folklore index uses approximate coordinates where available.

The catalogue includes short notices, advances and longer dossiers. OpenAlex topics are map entries. Drafts are marked and need editorial review. French summaries adapted from English Wikipedia entries link to the corresponding source. Preserve existing licences and attributions, including CC BY-SA for Wikipedia material, OFL for fonts and MIT for Three.js.
