# Tsuki Yatai Paper Menu and Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle Tsuki Yatai into a flat "night market on paper" site whose menu unfolds from a crumpled paper ball on scroll, with flash-photo dish pictures, a new GLB noodle bowl in the hero, and no bowl builder.

**Architecture:** A pure module (`js/crumple.js`) turns a flat sheet into Voronoi facets and gives vertex positions for any crumple amount 0..1; `js/paper-menu.js` draws that sheet in Three.js inside a sticky scroll stage and hands over to the real HTML menu printed on the same creased paper. The hero keeps its GSAP-pinned scene but loads the new GLB instead of the procedural bowl, which goes away with the builder. Styles are rewritten around new tokens.

**Tech Stack:** HTML/CSS/ES modules, three@0.169.0 (CDN importmap), GSAP 3.12.5 + ScrollTrigger, Lenis 1.1.13, Node 24 `node:test` for pure modules, `npx @gltf-transform/cli` for the model.

**Spec:** `docs/superpowers/specs/2026-12-12-tsuki-yatai-paper-design.md`

## Global Constraints

- Static GitHub Pages, no build step; three stays at 0.169.0 from `cdn.jsdelivr.net`.
- No local server: browser checks run on `https://qp5048.github.io/Tsuki-Yatai/tsuki-yatai/` after a push to `main` (allowed by the user for checking).
- No glows, gradients as decoration, pill badges, soft drop shadows, emoji (exception: the photo effect itself — vignette, flash, grain).
- Must not look like Hui Ji (`tea/`): no kraft collage, no League Gothic / Alfa Slab One / Courier Prime / Old Standard TT.
- `prefers-reduced-motion`: menu sheet starts flat, no scrubbing; no WebGL: flat HTML menu.
- English copy, "Made by Zakharii", link to all projects, everything marked fictional; credit "A bowl of noodle soup" by cathole_1, CC BY 4.0, and the photo sources.
- Commits: `git -c user.name="Zakharii" -c user.email="qp5048@users.noreply.github.com"`.
- Tests: `node --test "tsuki-yatai/tests/*.test.mjs"`.

## Review Focus

1. Scrolling fast past the menu (End key, header "Menu" link via Lenis `scrollTo`) must leave the HTML menu fully visible and clickable, never half-faded → Task 3 handover is driven by progress only, checked in the browser with `#menu` jumps.
2. Tabs, veg/spicy filters, quick view and "add to order" keep working on the new paper menu → Task 3 browser check runs each one.
3. Phones (390 px): the unfolded sheet fills the width, no sideways scroll → Task 3/5 checks.
4. Photos that fail to load leave a paper placeholder with the dish name, not a broken image → Task 4 adds `onerror` fallback and checks one bad id.
5. The hero GLB failing to load falls back to the existing SVG → Task 1 checks with a wrong `modelPath` once.

---

### Task 1: Drop the builder, new bowl in the hero

**Files:**
- Delete: `tsuki-yatai/js/builder.js`, `tsuki-yatai/js/bowl-model.js`
- Create: `tsuki-yatai/assets/noodle-bowl.glb` (from `~/Downloads/a_bowl_of_noodle_soup.glb`, meshopt + webp textures)
- Modify: `tsuki-yatai/index.html` (builder section, nav link, project dialog, credits), `tsuki-yatai/js/bowl3d.js` (model path, decoder, the helpers it imported), `tsuki-yatai/js/main.js` (builder boot), `tsuki-yatai/js/data.js` (`BUILDER`), `tsuki-yatai/css/style.css` (builder rules)

**Interfaces:**
- Produces: `bowl3d.js` keeps its export used by `main.js` (`BOWL_CONFIG`, the init function and `bowlState`) unchanged in shape; `createStage`, `createSteam`, `createContactShadow`, `DEVICE` move into `bowl3d.js` (only the parts the GLB path needs).

- [ ] **Step 1:** `npx @gltf-transform/cli optimize <Downloads>/a_bowl_of_noodle_soup.glb tsuki-yatai/assets/noodle-bowl.glb --compress meshopt --texture-compress webp --texture-size 1024`; expected ≤ 1.5 MB.
- [ ] **Step 2:** Remove the builder (HTML section `#builder`, nav link, `builder.js`, `BUILDER` in data.js, builder CSS) and the procedural bowl; set `modelPath: "assets/noodle-bowl.glb"`, register `MeshoptDecoder`, tune `modelSize`/`modelRotationY`/`steamStart` by eye.
- [ ] **Step 3:** `grep -rn "builder\|bowl-model\|BUILDER" tsuki-yatai` → nothing but prose; `node --check` on every module.
- [ ] **Step 4:** Push, browser check: hero bowl renders and turns with the scroll, no console errors; once with a wrong `modelPath` → SVG fallback shows.
- [ ] **Step 5:** Commit "Tsuki Yatai: new noodle bowl, no builder".

### Task 2: Crumple model

**Files:**
- Create: `tsuki-yatai/js/crumple.js`, `tsuki-yatai/js/package.json` (`{"type":"module"}`)
- Test: `tsuki-yatai/tests/crumple.test.mjs`

**Interfaces:**
- Produces: `createCrumple({ seed = 7, cells = 150, width = 1, height = 1.4, segX = 72, segY = 100 }) -> Crumple` where `Crumple = { flat: Float32Array /* (segX+1)(segY+1)*3, z = 0 */, uv: Float32Array, index: Uint32Array, positionsAt(amount: number, out: Float32Array) -> Float32Array, creases: Array<[x0, y0, x1, y1]> /* Voronoi edges in sheet units */, facetShade: Float32Array /* per cell, 0..1 */ }`.

Algorithm (not fixed by the tests): seeded points (mulberry32), cell of each vertex = nearest point; each cell gets a crumpled pose — its centre mapped onto a sphere of radius `0.22 × max(width,height)` by an area-preserving spiral, orientation = sphere tangent frame times a random tilt up to 70°, plus a random delay in 0..0.35 for when it starts to unfold. A vertex position = blend of its own cell pose and its neighbours' poses with weights `exp(-k·d²)` on the distance to the cell border (sharp, so facets stay rigid and only the strip near a crease bends). `amount` per cell is remapped through its delay, rotations slerped, translations lerped.

- [ ] **Step 1: Write failing tests**: `positionsAt(0)` equals `flat` (max abs diff < 1e-6); `positionsAt(1)` fits in a sphere of radius `0.35 × max(width,height)` around its centroid; for 20 random vertex pairs inside one cell and ≥ 0.03 from its border, distance changes < 2% at amounts 0.5 and 1 (facets do not stretch); bounding-box diagonal never grows as amount goes 0 → 1 in steps of 0.1 (non-increasing within 1%); every crease segment lies inside the sheet; same seed → identical output.
- [ ] **Step 2:** `node --test "tsuki-yatai/tests/*.test.mjs"` → FAIL (module missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Tests PASS.
- [ ] **Step 5:** Commit "Tsuki Yatai: crumple model for the paper menu".

### Task 3: The paper menu

**Files:**
- Create: `tsuki-yatai/js/paper-menu.js`
- Modify: `tsuki-yatai/index.html` (menu section: sticky stage before the sheet), `tsuki-yatai/js/menu.js` (cards as printed menu lines with photo prints), `tsuki-yatai/js/main.js` (boot), `tsuki-yatai/css/style.css` (menu)

**Interfaces:**
- Consumes: `createCrumple` (Task 2).
- Produces: `setupPaperMenu({ section: HTMLElement, sheet: HTMLElement }) -> { progress(): number }`; `paperTexture(crumple, { width, height }) -> HTMLCanvasElement` (paper fibre + crease lines + facet shading), also used as the HTML sheet background so the creases match.

- Stage: `.menu__fold` sticky 100vh inside a 180vh (desktop) / 150vh (phones) block; ScrollTrigger scrub maps progress 0→1 to amount 1→0 with the wad turning slowly; at progress ≥ 0.92 the canvas fades out and the HTML sheet (already in place under it, same width) fades in; the rest of the menu scrolls normally.
- Lighting: one hard key light from the top left (paper reads by its facets), ambient low; paper colour from the new tokens.
- Reduced motion / no WebGL: the fold block collapses, the sheet is shown flat with the crease texture.

- [ ] **Step 1:** Implement markup, module and styles.
- [ ] **Step 2:** Push, browser: wad → sheet → HTML menu, back again; End key and header link to `#menu`; tabs, filters, quick view, add to order; 390 px; reduced motion (by code reading if emulation is unavailable).
- [ ] **Step 3:** Commit "Tsuki Yatai: the menu unfolds from a crumpled sheet".

### Task 4: Flash photos

**Files:**
- Create: `tsuki-yatai/js/stamp.js`
- Test: `tsuki-yatai/tests/stamp.test.mjs`
- Modify: `tsuki-yatai/js/menu.js`, `tsuki-yatai/js/main.js` (gallery), `tsuki-yatai/js/data.js` (photo ids checked or replaced, source + author per photo), `tsuki-yatai/css/style.css`

**Interfaces:**
- Produces: `dateStamp(id: string) -> string` like `'98 11 23` (year '96–'03, valid month/day, deterministic per id); `printMarkup({ src, alt, id }) -> string` (figure with the photo, flash/grain/vignette layers, the stamp, an `onerror` paper placeholder showing `alt`).

- [ ] **Step 1: Write failing tests**: `dateStamp('pho') === dateStamp('pho')`; 200 ids all match `/^'(9[6-9]|0[0-3]) (0[1-9]|1[0-2]) (0[1-9]|[12]\d|3[01])$/`; at least 20 distinct stamps among them.
- [ ] **Step 2:** Tests FAIL; **Step 3:** implement; **Step 4:** PASS.
- [ ] **Step 5:** Review every dish photo against its dish (browser); replace mismatches with Unsplash/Pexels/Wikimedia free-licence photos; record source and author.
- [ ] **Step 6:** Commit "Tsuki Yatai: flash-camera photos".

### Task 5: The rest of the site

**Files:**
- Modify: `tsuki-yatai/css/style.css` (tokens, header, preloader, hero, gallery, about, footer, drawer, dialogs), `tsuki-yatai/index.html` (fonts link, copy where the new look needs it), `../index.html` (hub door text/visual for Tsuki Yatai), `tsuki-yatai/README.md`

- Use the impeccable skill for the visual pass. New tokens: flat dark ground, newsprint paper, one stamp red; fonts: a condensed street-sign grotesque for headings, a monospace for prices/receipts, a plain text face (none of the Hui Ji fonts).
- [ ] **Step 1:** Rewrite tokens and section styles; remove decorative gradients, glows, pills, soft shadows.
- [ ] **Step 2:** `grep -c "radial-gradient\|linear-gradient\|box-shadow\|999px\|glow" tsuki-yatai/css/style.css` → only the photo effect's own rules.
- [ ] **Step 3:** Push, browser screenshots of every section at 1536 px and 390 px; cart drawer, booking, quick view, project dialog open and close.
- [ ] **Step 4:** Update hub door and README (no builder; paper menu; credits).
- [ ] **Step 5:** Commit "Tsuki Yatai: night market on paper".
