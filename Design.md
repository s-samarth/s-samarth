# Design

How samarthsaraswat.com was designed, why it looks the way it does, and how to
reproduce the approach. Written for a human or an AI agent picking this up cold.

Deep dives (read in this order once you have read this file):

1. [docs/design/notebook-kit.md](docs/design/notebook-kit.md) — the notebook primitives: paper, margin, highlighter, tape, prints, stamps.
2. [docs/design/scene-cookbook.md](docs/design/scene-cookbook.md) — how the project animations were built, with recipes.
3. [docs/design/voice-and-copy.md](docs/design/voice-and-copy.md) — keeping the owner's voice, not polishing it away.
4. [docs/design/verification.md](docs/design/verification.md) — how to check the result, and the traps.

## 1. What this design is

A personal site for an AI engineer who does stand-up comedy, built as **a
working notebook**: graph paper, a red margin rule, page numbers in the margin,
a highlighter over the words that matter, taped-in prints of the projects, blue
biro asides, two sticky notes for the day job, and a support ticket to get in touch.

The page has one job: by the bottom, a reader should feel they have met Samarth
and seen what Samarth builds for fun, not skimmed a CV. So the fun parts come first.

| Page | Section id | Job |
| --- | --- | --- |
| p.01 | `top` | Name and "AI builder"; the owner's intro, then "What can I do for you?" and the rest of it, verbatim; on the right the cut-out photo, two day-job sticky notes and a shove to LinkedIn |
| p.02 | `who` | "The fine print": facts card and skills card |
| p.03 | `built` | Three open-source projects as experiments, each with its looping animation |
| p.04 | `writes` | Substack articles as index cards with the cover taped on |
| p.05 | `ticket` | Contact links and the "raise a ticket" form (EmailJS) |

Page data lives in `src/content/pages.ts`; the order is set in `src/pages/Index.tsx`.

**`/desi-dictation`** is the product page for the Mac app, in the same
notebook but with its own header (`ProductNav`: the product's sections, a
Download stamp, and "by Samarth Saraswat" back home). Ten pages: hero, the
launch film, languages, features, review (when it checks with you, the
underline colours, keys, and the Conservative / Moderate / Liberal levels),
the guide (the optional context checker and every switch with when to flip
it), privacy and speed, comparison, pricing, FAQ. The pitch is "dictation
you can trust": it asks only when it's unsure and never swaps a word on a guess.
**`/desi-dictation/install`** holds the install steps (including the
Gatekeeper workaround and its `xattr` command, and an optional sixth step for
Review) and troubleshooting.

- Copy: `src/data/desiDictation.ts` (release, commands, install),
  `src/data/ddProduct.ts` (features, FAQ), `src/data/ddTrust.ts` (review
  modes, strictness levels with their measured numbers, the context checker,
  every switch), `src/data/ddCompare.ts` (the comparison; add a row or a
  product there, the table follows).
- The launch film is `public/desi-dictation/launch.mp4` with its poster; it
  is rendered in the app repo (`launch-video/`, Remotion) and copied here.
- Downloads use the app repo's stable `releases/latest/download/DesiDictation.dmg`
  and its one-line `install.sh`, so a new release needs no site change except
  the `version` and `size` labels in desiDictation.ts.
- Prerendered routes, each with its own title, description, JSON-LD and
  preview card, are listed in `src/seo/routes.ts`; `scripts/prerender.mjs`
  writes one HTML file per route and `vercel.json` rewrites each path to it.
  See [docs/engineering/seo.md](docs/engineering/seo.md).

**`/gojo`** explains Gojo, the voice agent docked at the bottom right of
`/` and `/gojo`: the dare, the house rules, a call step by step, a sample
summary email, the limits and how a turn travels. The dock floats over
the page and changes nothing under it. Copy: `src/data/gojo.ts`. How it
works: [docs/engineering/gojo.md](docs/engineering/gojo.md).

**`/survive-ai`** and **`/survive-ai/install`** follow the same shape for the
Android app. Eight pages: hero, why offline (the book vs the answer), the 18
situations as a contents page, how it works, privacy and measured numbers
(including the ones that fail), a comparison against a printed guide, offline
apps and cloud chatbots, price and non-goals, FAQ. The install page covers
getting the APK by download, USB, Bluetooth or local network, and checking it.

- Copy: `src/data/surviveAi.ts` (release, nav, install, fixes),
  `src/data/saProduct.ts` (examples, features, numbers, FAQ),
  `src/data/saCompare.ts` (the comparison).
- New app version: change `VERSION`, `size` and `sha256` in surviveAi.ts.
  The APK (`survive-ai-v<version>-arm64.apk`) is linked straight from the
  GitHub release.
- Shared by both products (`src/components/product/`): `ProductNav` (takes a
  config from each data file), `CompareTable`, `FaqSection`.

## 2. How the design was arrived at

Three passes. The first two were rejected; why they failed is the most useful
thing in this document.

**Pass one** was serif on black with tiny mono labels and one amber accent. The
owner called it "vibe coded slop" with poor readability.

**Pass two** was a cinematic dark site: scroll-driven chapters, colour that
re-lit per chapter, two pinned chapters for Tazapay and Microsoft. It was well
made, and the owner liked it at first, but it read as the standard 2025–26 AI
portfolio: dark page, warm glow, big sans headlines, rounded glass panels, pill
tags. Worse, two long chapters on the day job put the "LinkedIn part" above the
projects and writing, which are the parts the owner actually enjoys. The last commit with
that design is `76937de`; its scenes and docs can be recovered from there.

**Pass three** (this design) came from mocking four whole-site directions rooted
in the owner's own world rather than in portfolio templates: a stand-up gig
night, a personal support desk, Indian truck art, and an engineer's lab
notebook. The owner chose the notebook. Research that informed it: Awwwards portfolio
winners, an "AI slop web design" guide (tells: default Inter, one gradient
accent, identical rounded cards, purposeless fades), and a 2026 aesthetics
round-up (texture, collage, "type plus objects", scrapbook).

What the notebook fixes, point by point:

- **Default type** becomes Newsreader (a warm editorial serif) plus Caveat for
  handwriting and IBM Plex Mono for typewritten labels.
- **Dark stage with a glow** becomes paper with a printed grid.
- **Identical rounded cards** become objects with different materials: index
  cards, sticky notes, photo prints, a ticket. Each has zero or near-zero radius.
- **Decorative motion** becomes motion that mimics a hand: highlighter swipes,
  pen strokes drawing themselves, prints settling as they are taped down, a
  rubber stamp landing when a ticket is sent.
- **Structure** encodes something real: page numbers and experiment numbers in
  the margin, figure numbers under the prints.

## 3. The system

**Palette** (`tailwind.config.ts`, `src/index.css`)

| Token | Value | Use |
| --- | --- | --- |
| paper | `#F6F3EA` | page; grid lines are biro blue at 6 and 10 percent |
| paper-card | `#FFFDF7` | index cards, prints, the ticket |
| graphite | `#1D2430` | all body and headline text (ink, not black) |
| graphite-dim / soft | `#4A5263` / `#7A8292` | secondary text / labels |
| biro | `#2B5BA8` | handwriting, secondary links, focus ring |
| redpen | `#C8412B` | margin rule, page numbers, one emphasised phrase per headline |
| marker | `#F2A33A` | highlighter and the stamp-button shadow (the old brand amber) |
| scene brights | teal `#0FA37F`, coral `#E5533D`, violet `#7C4DDB`, pink `#D9468A`, sky `#0B8FC7` | project animations only, on white UI over a pastel wash |

**Type**

- Headlines: Newsreader 500, `leading 1.02`, `tracking -0.02em` (`.headline`).
  Emphasis is Newsreader italic; one phrase per headline may be red pen.
- Body: Newsreader 17 to 21 px. Ledes use `.lede` in graphite-dim.
- Labels: IBM Plex Mono 11 to 12 px uppercase, `tracking 0.14em` (`.label`).
- Handwriting: Caveat in biro (`.hand`). Asides only, never information a
  reader must have. Everything in handwriting is also true.
- Inter survives only inside the project animations, which depict app UI.

**Hero copy.** The owner rejected a written summary under the name ("all of
those lines are useless") in favour of their own intro. The intro's first
sentence sits under the name; a red italic "What can I do for you?" introduces
the rest. The day job is not a page: it is two sticky notes under the photo and
the line "Go to my LinkedIn if you care about my job." Edgy on purpose.

**Layout**

- `.page-x`: max width 1180 px; on `md` and up the left padding is 6 rem and a
  1 px red rule sits at 3.75 rem. Page numbers hang in that margin.
- Each section is one `.page-x` with vertical padding inside it, so the margin
  rule runs unbroken from page to page.
- Objects are tilted by hand-picked angles (-1.4 to 1.2 degrees), never random,
  so screenshots are stable and nothing looks accidental twice.

**Motion principles**

1. Every animation is something a hand does: highlight, draw, tape, stamp.
2. Each plays once, when it first scrolls into view (`once: true`).
3. The resting state is the finished state, so reduced motion loses nothing.
4. The project animations keep their own loops, and their frame never moves.
   An earlier version rotated each print while scrolling; rotating a layer that
   animates inside forces a re-raster every frame, and the owner saw it as
   choppy, blurry text. Prints now only fade in once, flat.
5. Animations are light: white app UI on a pastel wash per project, bright
   accents. The first notebook version kept them on a black stage; the owner
   found that out of place on paper.

**The photo.** The background was removed with macOS Vision subject lifting
(`VNGenerateForegroundInstanceMaskRequest`, a 20-line Swift script, no install),
then compressed with `cwebp` to 45 KB. The white die-cut border is four stacked
CSS `drop-shadow`s, which follow the alpha edge rather than the box.

**Favicon** (`public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`).
A page of the notebook in miniature: paper tile, faint biro grid, the red
margin rule, a marker stroke, and a Newsreader 500 italic "S" in graphite.
How it was made:

1. Glyph outline, not text: fetch the font with `css2?family=Newsreader:ital,opsz,wght@1,72,500&text=S`
   (the `text=S` subset guarantees the glyph is in the file; the plain CSS
   returns a non-Latin subset first), read it with opentype.js in node, and
   take `getPath("S", 0, 0, 1000).toPathData(2)`.
2. Scale to a 44-unit cap height in the 64 tile, centred on the glyph's box
   and nudged right of the margin rule.
3. Keep the grid at 9 percent and the marker thin and low (8 units at y 43),
   or both turn to mush at 16 px.
4. Render with `qlmanage -t -s 512` (WebKit, built into macOS), then `sips`
   down to 32 px. The 180 px touch icon uses a square-cornered copy because
   iOS masks corners itself.

The previous lit "S" monogram from pass two is in git history at `fad6212`.

## 4. The signature

**The highlighter.** The owner's manifesto is kept exactly as written, and
the phrases they emphasised get a marker stroke that swipes across as you read.
It ties the whole page together: the hero's "AI builder." gets the same stroke.

## 5. Reproduction checklist

1. Get the owner's raw words and keep them. Ask which sections are fun and
   which are obligation; order the page by fun.
2. Mock three or four whole-site directions from the owner's own world before
   writing code. Let them pick; build only the chosen one.
3. Set paper, ink and three typefaces first. Check a paragraph at 375 px.
4. Build the primitives (notebook-kit.md), then pages top to bottom.
5. Put each animation in a flat `.print` with a pastel wash; keep its UI light.
6. Verify at 1440 and 375 px, test the form with the network intercepted (see
   verification.md), and check that nothing scrolls sideways on a phone.

## 6. Constraints that shaped the code

- Source files stay under 200 lines. No new dependencies without asking.
- Framer Motion v12 is the only animation library; CSS keyframes run the loops.
- `MotionConfig reducedMotion="user"` and a CSS media query honour reduced motion.

## 7. Link previews

The card a chat app or social site shows when someone pastes a link
(`og:image`). There are three, each a page of the notebook at 1200 x 630:

| Card | Used by | Shows |
| --- | --- | --- |
| `src/assets/og/home.jpg` | `/` | The hero: name, highlighted "AI builder.", the owner's Heart / Brain / Greed line, the cut-out sticker and its caption |
| `src/assets/og/desi-dictation.jpg` | `/desi-dictation`, `/desi-dictation/install` | The product hero line and a print of a Notes window with the listening pill |
| `src/assets/og/survive-ai.jpg` | `/survive-ai`, `/survive-ai/install` | The product hero line and a print of the phone answering "kutte ne kaata" offline (the real answer from `saProduct.ts`) |

The sources are plain HTML in `scripts/og/` (one shared `og.css` that mirrors
the palette and type). To change one: edit the HTML, open it in Chromium at a
1200 x 630 viewport, wait for the fonts, screenshot it, then convert:

```bash
sips -s format jpeg -s formatOptions 86 card.png --out src/assets/og/home.jpg
```

Keep each under 300 KB. The filename can stay the same: the import gives it a
new hashed URL, so chat apps fetch it fresh. **Redraw the cards whenever the
design changes.** The pass-two card outlived its design by two months because
nobody did (see the build log in docs/engineering/seo.md).
