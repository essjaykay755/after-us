# After Us

*Nature reclaims everything.*

An interactive, painterly 3D diorama. A small countryside railway station sits on a floating island. Drag the timeline from Year 0 to Year 100 to watch it go quiet, get overgrown, fall apart and end up as woodland.

Everything is procedural. There are no imported models, downloaded textures or images. Geometry is generated in code, textures are painted at load time with Canvas 2D, and the look comes from custom GLSL on top of Three.js.

## Running it

`index.html` is the whole experience in one file. It loads Three.js from a CDN, so it needs an internet connection. Opening the file directly usually works. If your browser refuses to run it from `file://`, serve the folder locally:

```sh
python -m http.server 8765
```

Then open <http://localhost:8765>.

## The timeline

| Year | Chapter |
|-----:|---------|
| 0 | The Departure |
| 10 | The Silence |
| 25 | The Invasion |
| 50 | The Collapse |
| 75 | The Reclamation |
| 100 | After Us |

The timeline is deterministic and reversible: scrubbing to any year always gives the same scene, forwards or backwards. Playback runs the full century in about 40 seconds. The plants, the collapse and the wildlife move in stepped, stop-motion style at about 12 fps, while the camera and interface stay smooth.

## Controls

| Input | Action |
|-------|--------|
| Drag the scene | Orbit (scroll or pinch to zoom) |
| Drag the timeline | Scrub through the years (double-click to jump to the nearest chapter) |
| `Space` | Play / pause |
| `←` `→` | Step one year (hold `Shift` to step ten) |
| `1` `2` `3` | Overview / Platform / Woodland views |
| `R` | Reset the view |
| `C` | Cinematic mode (hides the interface and orbits slowly while playing) |
| `F` | Fullscreen |
| `Esc` | Leave cinematic mode |

## Project layout

`index.html` is a **generated file**. Do not edit it by hand: edit the parts in `src/` and rebuild.

```sh
sh build.sh
```

`og-image.jpg` is the 1200×630 social preview (Year 0 and Year 100 split down the middle), rendered from the scene itself. The Open Graph tags in `src/00-head.html` point at it; set them to an absolute URL once the page is hosted, because most link-preview crawlers ignore relative paths.

`build.sh` joins `src/00-head.html`, every `src/*.js` file in name order, and `src/99-tail.html` into one self-contained `index.html`. All the JS parts share a single module scope, so a part can use anything defined in an earlier one.

| File | Contents |
|------|----------|
| `00-head.html` | Markup, CSS, interface, import map |
| `01-core.js` | Seeded random numbers, noise, world constants, island shape and terrain height, renderer, camera, lights |
| `02-textures.js` | Canvas "painter" and every painted texture (brick, tile, wood, bark, foliage atlas, sky) |
| `03-materials.js` | Painterly material: banded lighting, brush texture, moss and ageing, wind sway, growth |
| `04-geometry.js` | Geometry helpers, growing tubes, instanced part and plant systems, choreographed collapse |
| `05-terrain.js` | Ground maps for Year 0 and Year 100, the island top, soil and roots |
| `06-railway.js` | Tracks, sleepers, ballast, signal, telegraph poles, fences |
| `07-station.js` | Brick-by-brick walls, windows, doors, chimney, tiled roof and its collapse |
| `08-platform.js` | Platform, canopy, benches, clock, lamps, shed |
| `09-trees.js` | Tree species, branching growth and the landmark oak |
| `10-vegetation.js` | Grasses, wildflowers, ferns, bushes, moss, ivy and vines |
| `11-ambient.js` | Butterflies, pollen, falling leaves, birds |
| `12-app.js` | Startup, timeline, playback, camera views, interface, render loop |
| `99-tail.html` | Closes the document |

## Tech

- [Three.js](https://threejs.org/) r170 with OrbitControls, loaded through an import map from jsDelivr
- Vanilla JavaScript, HTML and CSS; no framework and no build step beyond joining the files
- Canvas 2D for every texture, and custom GLSL added through `onBeforeCompile`
- Instanced meshes, seeded random numbers (the same scene on every load) and resolution that adjusts to keep the frame rate up

Open the browser console and `window.__AFTER_US__` exposes `setYear`, `goView`, the scene, the camera and the renderer for debugging.
