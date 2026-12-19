# The Observatory

The Observatory is the homepage at / and is also available at /observatoire/. The original interactive map lives at /atlas/. The language routes and permanent article URLs remain available. No account is necessary.

## Entrance gallery

La Carte / The Map surrounds a glass star well with a holographic relief. Height uses the same Gaussian publication grid as the detailed atlas. Each cell has the color of its dominant domain in the cumulative data. Positions include editorial choices as documented in [METHOD.md](METHOD.md). The dark spiral below the glass is decorative.

Size 2 is the default on page load. Press 1–5 in the hall or use the size controls in the mobile menu to compare hall and glass diameters in metres (32/12, 40/19.7, 50/26, 62/34, 76/44). Region recommendations take priority over the number keys while open. Switching keeps the selected year and viewing direction. The relief is rotated 9 degrees around the vertical axis so the near ridge shifts right at the entrance. The detailed atlas coordinates are unchanged.

From the gallery, the glass shows only the point cloud and decorative stars. Step onto the glass at ground level to reveal domain names, gold rings, glints and links. Picking and region captions use the same boundary. Leaving the glass dismisses recommendations. Test both directions across a gate and check the upper balconies. The crank remains usable from the rail. On touch, the guided route from the text map opens recommendations upon arrival.

The infinity mirror shares the walkable glass mesh in `relief.js`. The fragment shader intersects a virtual infinite cylinder, repeats the brass and blue rim and filters echoes at the pixel scale. A fixed population of stars projects onto the same aperture with depth-dependent parallax. No secondary camera render or reflection texture is needed. Look down at the compass, along the rim and from the balconies to check for depth artifacts. The effect is decorative and does not change the atlas or its hit tests.

The additive point cloud in `holograms.js` narrows its glow with distance. Previous and next heights from `density.js` share a texture. Picking samples the same triangles on the CPU. Test scrubbing forward and backward during a transition. Only growing areas flash. Reduced motion skips growth, pulses and flashes.

The hall in `galleries.js` has a ground level and four galleries. Walk up either staircase, follow the outer balcony back to the next flight, or activate a ladder nearby with click, E or tap. Aim at its top to descend. Test ascent, descent and cancellation. The telescope is available at the far window on the lowest and highest levels.

The name and colored underline appear directly above the reticle. Over a pin, the label shows the record's primary domain and title. At most ten gold rings appear on luminous stems. Less prominent entries remain clickable as sparkling points. The two large rings open records with interactive illustrations from `phenomena.js`. Try rotating the spiral galaxy and triggering a neural pulse with mouse, touch and keyboard. Both are also accessible through G. The markers in `relief.js` share one instanced draw at the original question coordinates. Folklore stays off the map. The proposed trios in `regions.js` need author approval and use catalogue IDs to keep titles identical in both languages. As in the atlas, a cross-disciplinary question appears under each relevant domain in the text map.

- Click a question or advance, or tap it on touch. Its record unfolds from the marker. Verify passage bookmarks, Save and Sources. Right-click or press Escape to return to the same position. Reduced motion opens the record immediately. Selecting a region opens recommendations in place. Choose with keys 1–3 or use 4 for Surprise me. Look away to dismiss the selection.
- Press G or choose Text map in the catalogue or a text book. Expand any region with Enter. Follow a question using Tab and Enter. Repeat without WebGL2.
- Hold the wooden grip and trace its circle in either direction. The camera follows mouse motion while the feet stay planted. Dragging across the axle must not turn it. Check twelve detents per turn and a mechanical click synthesized locally for each year. Use the arrow keys or wheel while aiming at the crank. P or the play button starts and stops playback. The last slider setting is the cumulative view. Reduced motion skips light transitions and automatic rotation.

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

- Click inside the room to capture the mouse. Move the mouse to look around. Aim at an object and left-click or press E. Escape pauses the visit. Click to recapture the pointer without activating a target or moving the camera. Turn several full circles in each direction and look around during a guided move. If raw motion is unavailable, the browser should retry ordinary pointer lock. If the browser denies both modes, drag with the left button to turn, release to reposition and click to interact with the target at the centre. Leaving the viewport exits this mode.
- Walk with ZQSD, WASD or arrows. Enter the glass floor through any of the four gaps in the rail. Eye height is 1.71 m above each walkable surface. Jump using Space or the touch button. Hold Shift or toggle Sprint on touch to run. Touch users can tap, walk with the left thumb at lower left and look around with the other thumb at the same time. Test right-click during a move, alt-tab, key release outside the window, switching rooms and opening a panel while walking. Movement must stop each time.
- Use F for the lamp, L for search, M for the atlas and C for the notebook. The sound button mutes everything. The visitor guide also has a separate music switch. Effects come from Kenney under CC0, with sources listed in [the audio credits](docs/observatoire/audio/CREDITS.md).
- On first mobile launch or via Menu → Replay guide, check Safari’s Share → View More → Add to Home Screen (+) steps, Samsung Internet’s three-line menu and Chrome’s three-dot menu. Check the native install prompt when available. Skip installation and verify that standalone launches omit this step.
- Select Landscape in the guide or Menu → Settings. Check native fullscreen and orientation lock where supported. When locking fails, the screen stays upright until the OS rotates. Verify that turning the device dismisses the prompt and that staying in portrait remains possible. Search with the system keyboard, open the notebook, test two-thumb movement, book swipes and atlas sectors in both orientations. Exit fullscreen or choose Automatic rotation to release a native lock.
- Take a volume from a shelf or lectern. Watch the volume rise and the cover open against the same room without visible hands or arms. Drag a corner halfway and retreat, then turn the sheet in both directions. Check shadows and page numbers. Escape returns the volume. Right-click closes it immediately, even during pickup or a page turn. When entered from mouse look, closing the reader restores it.
- Select a sector on the atlas, then a field and a subfield. Try the year slider, open questions, a room visit and Detailed terrain. The dial groups topics by discipline and uses dot size for publication counts. The dial positions are illustrative. Its radial layout is confined to that instrument.
- In Text mode star a paragraph. Return to Notes and follow the excerpt to the relevant spread. Try a narrow viewport and reduced motion.
- Search for dark matter in French. Try a guided visit and return from the embedded map. Visit each room and inspect its central object. In Cases pin three exhibits and check the verdict.
- On devices without WebGL2 use the catalogue and text reader. Test persistence under the same origin. Personal data stays in browser storage under obs: keys.

## Scope of the preview

Architecture and objects are procedural Three.js geometry. A transparent second renderer handles the book. The room remains visible and pauses while reading. The sky follows the camera while the mountain meshes stay fixed in world coordinates. Pages use canvas textures, paired surfaces and a bent mesh with a fixed binding. Page motion approximates paper. Only adjacent pages are prefetched, while the bilingual catalogue is loaded as a single data file. This is a staged rollout with shared architectural modules, thematic room tools and one fully scripted case. The telescope filters categories. The folklore index uses approximate coordinates where available.

The catalogue includes short notices, advances and longer dossiers. OpenAlex topics are map entries. Drafts are marked and need editorial review. French summaries adapted from English Wikipedia entries link to the corresponding source. Preserve existing licences and attributions, including CC BY-SA for Wikipedia material, OFL for fonts and MIT for Three.js.
