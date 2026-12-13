---
version: 1
slug: "hearthnet-index-html"
primary_target: "hearthnet/index.html"
related_targets: ["hearthnet/build.html","hearthnet/work.html","hearthnet/studio.html","hearthnet/prices.html","hearthnet/guestbook.html"]
---

# Hearthnet — surface brief

Scope: the whole `hearthnet/` site, rebuilt from one landing page into six numbered pages (100 Start, 200 What we build, 300 Communities, 400 Studio, 500 Prices, 600 Guestbook). Mode: Persuade (a studio's marketing site), judged as a portfolio piece.

Audience in the fiction: clubs, choirs and associations in Sweden who want their own small online place. Real audience: employers and clients judging Zakharii's craft. Job: understand the offer (small, slow, hand-built social networks), believe it through working demos, then start a community (quote builder on 500) or sign the guestbook (600).

Constraints: English copy, fictional and labelled, "Made by zakharii" + All projects on every page, no backend (localStorage only, labelled demo), WCAG 2.1 AA, reduced motion, phones.

Assumptions taken unattended (user said to proceed while busy): keep all existing facts (Norrköping studio, Mossboard case, prices €900 / €2,400 / let's talk, FAQ, guestbook); new fictional cases and demos added, all labelled.

## Direction contract

THESIS: Hearthnet is a teletext service. Every page is a numbered Text-TV page, the way Swedish homes read news on a black screen before feeds existed: chronological, slow, page by page. It refuses the category's soft SaaS landing (blobs, pill badges, photo hero, card grid).

OWN-WORLD: true black ground; only the eight teletext colours at full strength (white, yellow, cyan, green, magenta, red, blue as a background band only), never a grey, tint or gradient. Bedstead (SAA5050 public-domain revival) for every glyph on a 40-column grid in `ch`; double-height headings; mosaic (2x3 sextant) graphics rendered on canvas for the logo, page titles and pictures; colour bands as section rules; pixel-crisp, no glow.

STORY: the visitor sees a working service, flips pages by number, tries the products (webring hop, homepage decorator, forum, chat room), prices a community and signs the guestbook.

FIRST VIEWPORT: header row `P100 HEARTHNET  Sun 13 Dec 21:04:33` with a page-number input; a full-width mosaic HEARTHNET logo over a blue band; one line offer in double height; left: index of pages with numbers (Text-TV 100 style); right: a mosaic beige computer whose screen shows a guestbook; primary action "Start a community 500" as the red Fastext key; Fastext bar (red/green/yellow/cyan) fixed at the bottom.

FORM: Swedish Text-TV, position 3 of my ordered list (1 shareware CD-ROM/floppy culture, 2 community-hall noticeboard, 3 Text-TV, 4 Geocities homepage, 5 föreningsliv membership booklet, 6 photocopied zine, 7 Windows 95 desktop). seed:5e94fdfd1eaa8ba2. Signature interaction: typing a page number anywhere rolls the header counter through pages while "searching", then the page builds row by row; Reveal key opens the FAQ answers; Hold pauses rotating subpages.
Raise (from ikeda-datamatics, declined): absolute palette discipline, eight colours only and pixel-crisp mosaics generated from data, no in-between tones.
Raise (from wayfinding-cartography-signage-midnight-transit-diagram, declined): the webring and process are drawn as disciplined diagrams on the character grid, 90-degree only.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
