# Design

This repository holds four portfolio sites, each with its own visual world. Tsuki Yatai (`tsuki-yatai/`) and Hearthnet (`hearthnet/`) keep the tokens at the top of their own `css/style.css`. This file records the two newest worlds: Valvskolan (`skolan/`), built from its direction contract in `.impeccable/surfaces/skolan-index-html.md`, and Hui Ji (`tea/`), recorded from the shipped `tea/` code. Each world's tokens live in its own `css/style.css` `:root`; nothing is shared between worlds.

## Valvskolan — a school under the rock

Every page is a Stockholm metro station: whitewashed bedrock, a vault painted by an artist, and signage for everything practical.

### Colour
Restrained ground, committed paint per page.

| Token | Value | Role |
|---|---|---|
| `--rock` | `#eef0ed` | Page ground, under a generated rock-relief texture (SVG feTurbulence + feDiffuseLighting at 34% strength) |
| `--rock-2` / `--rock-edge` | `#e2e6e2` / `#c7cdc9` | Quiet panels, hairlines cut into the rock |
| `--ink` / `--ink-2` / `--ink-3` | `#1b2023` / `#4b5459` / `#626b70` | Graphite text, all ≥5:1 on rock |
| `--plate` | `#163563` | Station name plates and primary buttons |
| `--board` / `--amber` | `#0f1418` / `#ffb547` | Departure boards and their figures |
| `--line-low` / `--line-mid` / `--line-high` | `#287a3a` / `#d23b2e` / `#1f6ec4` | Year groups drawn as metro lines: F–3 green, 4–6 red, 7–9 blue |
| `--paint`, `--paint-2`, `--paint-ink` | per page | The station's painting: cobalt (home), spruce (timetable), night (calendar), sky (news), clay (about) |

Text never sits on paint without a solid plate or the rock behind it.

### Type
- **Familjen Grotesk** (Stockholm foundry Familjen) for everything: 700 for plates and headings, 400–600 for text. Scale steps `--step--1` to `--step-5` (display max 6rem).
- **Azeret Mono** only for times and dates on boards and lists, with tabular figures.

### Signature components
- **Vault** (`js/paint.js`): a seeded, rough-rimmed superellipse vault drawn in SVG, fitted to each element's shape, with a generative painting (vines, forest, stars, arcs, waves). It brushes itself on once at load; reduced motion shows it finished.
- **Station plate** (`.plate`): navy with a white inner keyline; the logo and every page title.
- **Departure board** (`.board`): dark panel, amber times, a "Now" tag, rows that flap in when the class changes.
- **Line navigation** (`.line-nav`): pages as stations on a rail; the current page is the filled stop.
- **Line bullets** (`.bullet`): year-group discs reused in filters, lists and the calendar.
- **Platform edge**: the footer opens with the yellow platform stripe.

### Shape and depth
Signs are rectangles with 8–14px radii, never pills (chips are the only round controls). Shadows are offset and soft, tinted navy or graphite.

### Motion
One authored moment per page (the painting brushing on), plus responsive motion only: board rows flapping on class change, the toast sliding up. Everything is visible before animation and respects `prefers-reduced-motion`.

### Layout
Max width 1240px, gutter `clamp(16px, 4vw, 48px)` plus safe-area insets. Lists are ruled (3px graphite rule on top, hairlines between rows) instead of cards; panels appear only where a tool needs a surface (details, allergens, booking).

## Hui Ji 汇记 — a tea shop's own paper, gathered

Hui Ji means "gathered", so every page is a Merz assemblage pasted onto kraft board: puer wrappers, kraft packets, counter receipts, tram tickets and seal-stamped tags, each torn, tilted and slightly overlapping its neighbour. Recorded from `tea/css/style.css` (`:root` at the top), `tea/js/stage.js`, `tea/js/shop.js` and the four pages in `tea/`.

### Overview

**Creative North Star: "The Counter Scrapbook"**

The board is the page; nothing floats on white. Every surface is a scrap of a named paper stock with its own tilt (between about -3.4deg and +3.4deg), a torn edge and a soft lift off the board. Controls are scraps too: they lift when pointed at and paste back down when pressed. The 3D objects (teapot, sachet, gift box, brewing table) are live cut-outs with a paper rim and a cast shadow, pasted among the scraps rather than shown in a viewer.

Density is high and layered: scraps overlap with negative margins and z-order, so the composition reads as an assemblage, not a grid of cards. Real paper texture comes from CC0 scans turned into darkening-only plates laid over the flat paper colours, so the palette in the tokens is exactly what the eye gets.

**Key Characteristics:**
- Kraft board ground with a scanned board plate; scraps in six paper stocks.
- Torn edges with a pale fibre fringe, drawn by SVG filters on the paper layer only.
- Wood-type condensed caps pressed with an uneven ink mask; typewriter for every number a customer acts on.
- Seal vermilion as the single red.
- Stepped, paste-and-lift motion; 3D cut-outs rendered on demand.

### Colors

Aged paper on kraft, brown inks, one vermilion.

| Token | Value | Role |
|---|---|---|
| `--board` | `#ba8f62` | Page ground, under the board plate (`board.webp`, CC0 ambientCG Paper006) at 520px |
| `--board-dark` | `#9c7347` | Scrollbar track; the darker board edge |
| `--puer` | `#ede3cd` | Default scrap: cotton puer wrapper (cotton plate). Lede, text sheets, chips, punches, the bag receipt |
| `--ticket` | `#dcc193` | Ticket stock: masthead, counter ticket, default stub, result and sum slips |
| `--news` | `#d3cdbf` | Newsprint: clippings, the brewing guide, credits (faint print + news plates) |
| `--stain` | `#c99a63` | Tea-stained stock (stain plate) |
| `--kraft` | `#b88a5a` | Kraft packet stock (kraft plate) |
| `--roast` / `--roast-2` | `#3d2618` / `#563623` | Roasted dark stock: bag stub, toast, selected chips and punches, gift and brewing tables, room info; `--roast-2` for unselected punches on roast |
| `--ink` / `--ink-2` / `--ink-3` | `#1f150e` / `#4a3626` / `#5d4532` | Graphite-brown text, secondary text, placeholders and table labels |
| `--on-roast` / `--on-roast-2` | `#f1e5cc` / `#d9c4a0` | Text and secondary text on roast |
| `--seal` / `--seal-deep` | `#a6321f` / `#872415` | Seal vermilion; `--seal-deep` for error text and the booking stamp text |
| `--on-seal` | `#f8ecd8` | Text on vermilion, and Chinese characters on roast |

Fixed literals the build reuses but does not tokenise: porcelain `#f7f2e6` (cup rims), fibre fringe `#f5eedf` (torn-edge filters), 3D paper rim `#f4ead6`, gummed tape `rgb(150 108 62 / .78)`, and per-tea liquor colours supplied by `tea/js/data.js` as `--liq`.

**The Only Red Rule.** Seal vermilion is the only red in the world. It carries seals, the current nav ticket, focus outlines, selection, caret, `accent-color`, ticket numbers, step and year numerals, range thumbs and Chinese characters on light paper. No second red, no red-orange accent.

**The Exact Palette Rule.** Paper texture is a darkening-only plate (max alpha about 0.24) layered over a flat token colour, never a photo that recolours the stock. Each scrap varies only by plate position and a brightness "age" of 0.965 to 1.025. Every shipping raster in `tea/assets/paper/` carries a `*.webp.json` provenance sidecar.

### Typography

**Display Font:** League Gothic (with Arial Narrow), uppercase wood type
**Numeral Font:** Alfa Slab One (with Georgia)
**Body Font:** Old Standard TT (with Georgia, Times New Roman)
**Label/Data Font:** Courier Prime (with Courier New)
**Seal Font:** Noto Serif SC 900 (with Songti SC, SimSun), subset to the characters the pages use

**Character:** A printer's case: condensed poster caps and a fat slab for numbers over a nineteenth-century newsprint serif, with a typewriter for the counter's paperwork and brush-weight Chinese for the seals.

Scale: `--step--1` to `--step-5`, fluid clamps from about 0.84rem to 6rem.

#### Hierarchy
- **Display** (League Gothic 400, `--step-5`, line-height .84, uppercase): hero lines and page titles, often split across scraps at mixed sizes.
- **Headline** (League Gothic 400, `--step-4` to `--step-3`, .84–.86): section cuts, the ticket name, gift and visit headings, the result word.
- **Title** (League Gothic 400, `--step-2`, .9): colour, packet, step and chart names.
- **Numerals** (Alfa Slab One 400, `--step-4` to `--step-2`, tabular): big prices, the brew timer, range outputs, step counters, years, garden numbers.
- **Body** (Old Standard TT 400, `--step-0`, 1.5–1.65; `--step-1` for the lede; italic for tasting notes and captions): running text, max about 62ch.
- **Label** (Courier Prime 700, `--step--1` or .72–.78rem, letter-spacing .04–.16em, uppercase): field and legend labels, receipts, prices and weights, data tables, ticket numbers.
- **Seal** (Noto Serif SC 900, vertical-rl in seals and packets): Chinese tea and garden characters, always vermilion on light paper and `--on-seal` on roast.

**The Pressed Ink Rule.** Every wood-type heading is masked with the ink-impression raster (`ink.webp`, generated, 300px tile) so it prints unevenly; set wood type without the mask only at nav and button sizes.

**The Receipt Rule.** Courier Prime is only for receipts, prices, weights, labels and data. Running text is never typewriter, and display numerals go to the slab, not the typewriter.

**The Subset Rule.** Noto Serif SC loads with a `text=` subset. Any page or script that adds a Chinese character must rerun `python tea/tools/zh-subset.py` to regenerate the font link.

### Layout

One wrap of max 1320px with gutter `clamp(16px, 4vw, 56px)` and safe-area insets on header, toast and footer. The home hero is a two-column grid (1.12fr / .88fr) with the 3D stage spanning both rows; sections open with large top margins (`clamp(80px, 10vw, 150px)`).

Scraps overlap by design: the six colours sit in an uneven 6-column row with -16px margins and z-order, and the shop catalogue is a 12-column dense grid of 3/4/5-column packets with -11px side and -16px bottom margins; hovered or focused items rise to the top. A packet pulled open spans the full row.

Responsive changes repack the scraps rather than shrink them: at 1100px colours go to 3 columns and packets to half width; at 860px the header wraps with the nav strip on its own row, and all two-column compositions stack; at 560px colours go to 2 columns, packets to full width, and the guide and garden tables reflow to stacked entries where every value keeps its label (`data-label`).

### Elevation & Depth

Depth is paper lifting off board: soft, brown-tinted `drop-shadow()` filters on the paper layer, offset down and slightly right, in three states. No `box-shadow` elevation on surfaces and no hard offset shadows.

#### Shadow Vocabulary
- **Rest** (`--lift-0`: `drop-shadow(0 1px 0 rgb(40 22 10 / .18)) drop-shadow(1px 4px 5px rgb(40 22 10 / .32))`): every scrap, stub and chip at rest.
- **Lifted** (`--lift-1`: `drop-shadow(0 1px 0 rgb(40 22 10 / .14)) drop-shadow(3px 12px 12px rgb(40 22 10 / .38))`): stub hover, counter ticket, toast.
- **Pressed** (`--lift-press`: `drop-shadow(0 1px 0 rgb(40 22 10 / .25)) drop-shadow(0 1px 2px rgb(40 22 10 / .3))`): stub active and disabled.
- **Cut-out cast** (`drop-shadow(5px 12px 9px rgb(40 20 8 / .45))`, darker on roast tables): the 3D canvases.
- **Receipt** (`drop-shadow(-6px 0 18px rgb(31 21 14 / .35))`): the bag sliding in from the right.

**The Paper Behind Rule.** Paper, plate, torn edge and lift all sit in `::before` (z-index -1, `isolation: isolate`), so filters never distort the text above them.

### Shapes

Rectangles with no radius, made irregular by three seeded torn-edge filters (`#tear-a`, `#tear-b`, `#tear-c`: turbulence displacement plus a dilated fibre fringe in `#f5eedf`) and by tilt. Tickets get a semicircular punch cut by a radial mask (7px on the masthead, 9px on the counter ticket). Circles appear only where paper or porcelain is round: cups, the puer wrapper disc, punched holes, infusion dots. Dashed and dotted rules mark perforations and receipt lines.

### Components

#### Scraps
The base surface. A scrap sets `--paper`, `--scan` (plate), `--tilt` and `--tear`; variants exist for puer, ticket, news, stain, kraft, roast and seal. Gummed tape strips can hold one down.

#### Buttons (stubs)
- **Shape:** a ticket stub, torn with `#tear-b`, tilted -1deg, min-height 48px (40px small), wood-type `--step-1` uppercase.
- **Primary:** ticket paper with ink text; `--seal` variant (on-seal text) for the main action, `--roast` and `--puer` variants.
- **Hover / Focus / Active:** lifts 3px with `--lift-1`, presses 1px with `--lift-press`, in `steps(2)`; focus is a 3px vermilion outline.
- **Tail:** a dashed perforation carries the arrow icon. Disabled stubs sit pressed at .55 opacity.

#### Chips
- **Filter chips:** puer scraps in wood type, alternately tilted, `aria-pressed` turns them roast with on-seal characters.
- **Punched choices:** radio chips with a dashed inner rule; the chosen one turns roast and gets a punched hole showing the board through it.

#### Ticket
The counter ticket: ticket paper, punch notch on the left, a vertical vermilion number behind a dashed perforation, wood-type name with its Chinese characters, slab price, punched weight choice and an Add stub.

#### Seal
A square vermilion stamp roughened by the `#ink` filter, tilted -4deg, with Noto Serif SC characters set vertical-rl, read right column first; size via `--seal-size`.

#### Inputs / Fields
Typewriter fields on paper: no box, a 2px ink underline on a translucent paper wash; focus and invalid turn the underline vermilion. Range inputs are an ink bar with a vermilion block thumb.

#### Navigation
The ticket masthead (top left) and a torn-ticket strip of three page tabs on puer, news and ticket stock; the current page is a vermilion tab. The bag is a roast stub with a vermilion count that bumps when something is added.

#### Bag receipt
A modal dialog: a long puer counter receipt sliding in from the right in `steps(4)`, dashed tear lines, dotted item rows, typewriter throughout, and a vermilion rubber stamp on checkout.

#### Toast
A roast slip pasted at the bottom centre, tilted -1deg, arriving in `steps(3)`.

#### 3D cut-outs
Three.js models with a paper rim from an inverted hull pushed out along view-space normals (`#f4ead6`) and a cast drop shadow. Rendering is on demand: a frame draws only when something changed and the cut-out is near the viewport, but running tweens keep ticking off-screen so state is correct on return. Without WebGL a typewriter fallback note replaces the model.

#### Gift band
The gift box band is drawn once on a 2D canvas: shown flat as a printed strip on the roast table and used as the texture wrapped around the four sides of the 3D box, so the flat proof and the wrapped band always register.

#### Brewing table
A roast table holding the 3D pot and cups, a slab-numeral timer, three tilted step cards (tea, water, steep) with ranges and a liquor-colour strip, and a ticket result slip with the cup's colour and infusion dots.

#### Motion
Interface motion is stepped (`steps(2)` to `steps(4)`, 0.12–0.5s): paste-and-lift on hover and press, the bag sliding in, the toast pasting down, the stamp landing. WebGL tweens are eased. `prefers-reduced-motion` collapses CSS animation and makes tweens jump to their end.

### Do's and Don'ts

#### Do:
- **Do** put every surface on a named paper token with a plate, a tilt and a torn edge in `::before`.
- **Do** keep vermilion `#a6321f` as the only red, and set Chinese characters in it on light paper.
- **Do** use `steps()` timing for interface motion and the three lift tokens for depth.
- **Do** overlap scraps with negative margins and z-order, and raise the hovered or focused one.
- **Do** give every new raster a provenance `*.webp.json` and rerun `zh-subset.py` after adding Chinese text.
- **Do** reflow data tables at 560px into labelled entries.

#### Don't:
- **Don't** set long running text straight on the board; the board itself carries only ink wood-type lines, short section intros and printer's-fist links, and longer text goes on a scrap.
- **Don't** add corner radii to rectangular surfaces or use pill shapes; round only what is round in the world.
- **Don't** use typewriter for running text or the newsprint serif for prices and weights.
- **Don't** add a second accent colour or recolour the paper with the plates.
