# Tsuki Yatai — night noodle bar

A concept website for a fictional Asian night-market restaurant, designed and built by **Zakharii**.

**Live site:** https://qp5048.github.io/Tsuki-Yatai/tsuki-yatai/

Plain HTML, CSS and JavaScript (ES modules). No framework and no build step.

## Features

- **Scroll-driven 3D hero.** A noodle bowl in Three.js (model "A bowl of noodle soup" by cathole_1, CC BY 4.0) under one warm light, with steam. The hero is pinned with GSAP ScrollTrigger; the bowl turns, tilts and zooms with the scroll, then shrinks away.
- **A menu that unfolds from a crumpled sheet.** The menu arrives as a wad of paper. Scrolling smooths it out: the sheet is cut into ~150 rigid facets (Voronoi cells with straight creases) that turn back into the plane edges-first; at the end the real menu, printed on the same creased paper, takes over.
- **Flash-camera photos.** Every dish photo is a print from an old point-and-shoot: hard flash, falloff into dark corners, grain and an orange seven-segment date drawn as SVG.
- **Menu.** Category tabs (keyboard accessible), vegetarian and spicy filters, photo cards, a quick view with allergens and heat level.
- **Ordering flow.** Basket drawer saved in `localStorage`, quantities, pickup times and a demo order tracker.
- **Table booking.** Validation and time slots that follow the opening hours.
- **Live "open now" status** calculated in Stockholm time.
- **Pinned horizontal gallery** on desktop, swipeable strip on phones.
- **Performance and accessibility.** 3D renders only while visible, pixel ratio capped at 2, no real-time shadows on phones, lazy-loaded images, `prefers-reduced-motion` respected, focus states and ARIA patterns for tabs and dialogs.

## Stack

HTML · CSS · JavaScript · [Three.js](https://threejs.org) · [GSAP + ScrollTrigger](https://gsap.com) · [Lenis](https://lenis.darkroom.engineering) · GitHub Pages

## Project structure

```
index.html          all sections and dialogs
css/style.css       styles; colours and fonts are tokens at the top
js/main.js          boot, smooth scroll, hero/gallery animation, booking, status
js/stage3d.js       hero renderer, lights, steam, contact shadow
js/crumple.js       the crumpled-paper model (pure maths, tested)
js/paper-menu.js    the menu's crumpled-paper scene and the creased paper texture
js/stamp.js         camera date stamps and flash prints
js/bowl3d.js        hero 3D scene (GLB support, fallback without WebGL)
js/menu.js          menu tabs, filters, cards, quick view
js/cart.js          order basket, drawer, demo checkout
js/data.js          menu, prices, photos, opening hours
assets/             icons and fallback illustrations
```

## Run locally

ES modules need a local server (opening `index.html` directly will not work):

```bash
python -m http.server 8000      # then open http://localhost:8000
# or
npx serve .
```

An internet connection is needed for the libraries, fonts and photos (all from CDNs).

## Using your own 3D model

Put the model at `assets/noodle-bowl.glb` and set `modelPath: "assets/noodle-bowl.glb"` in `js/bowl3d.js`.
It is scaled, centred and given shadows automatically. Draco-compressed models are supported.
`modelRotationY`, `modelOffsetY` and `modelSize` fine-tune the placement; `hdriPath` takes an `.hdr` environment.

## Credits

Food and market photos from [Unsplash](https://unsplash.com) (Unsplash License).
Tsuki Yatai is fictional: the name, address, people and prices are made up.
