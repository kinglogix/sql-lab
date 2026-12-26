# Room decoration slots

Stable hook elements for decoration modules (e.g. `src/seasons.js`). Every slot is an **empty, absolutely positioned,
`aria-hidden`, click-through `<div data-slot="…">`**. Put your own art *inside* a slot (append children, size them with
`width/height:100%` or position them inside it). Do not restyle or move the slot itself, and do not add anything that takes
pointer events. Slots exist in the DOM in every theme but are only shown in the lofi themes (`:root.lofi`); in Classic the
strip's decoration layer is `display:none`. Check `:root.lofi-day` / `:root.lofi-night` for day/night variants, and respect
`prefers-reduced-motion` (Sky's own code adds `:root.sky-rm`).

## 1. Editor toolbar room strip: `#roomStrip`

The practice editor's toolbar (`.edbar#roomStrip`). Desktop ~72px tall, phone (≤760px) ~56px.
Left to right on desktop: chalkboard of shortcuts (`#roomChalk`, desktop only), Sky's walk zone (bed, open ledge, plant, bowls),
then the Clear / Run / Check buttons standing on the ledge. Phone: walk zone, then Clear (Run/Check live in the sticky bar).

Slots live in `#roomStrip > .roomdeco` (z-index 1: above the wall/ledge background and the chalkboard's layer, **below Sky
and below the buttons**).

| slot | where | size |
|---|---|---|
| `wall-left`  | wall, left third of Sky's walk zone | top 13px, height 26px, width set by JS |
| `window`     | wall, middle third of the walk zone (no window art by default) | top 13px, height 26px, width set by JS |
| `wall-right` | wall, right third of the walk zone (just left of the buttons on desktop) | top 13px, height 26px, width set by JS |
| `ledge-left` | front face of the wooden ledge, left half of the strip | bottom 0, height = ledge (`--fl`: 10px desktop, 8px phone) |
| `ledge-right`| front face of the ledge, right half (runs under the buttons: keep it flat, e.g. a garland edge) | same |

- The three wall slots are re-laid out by `roomLayout()` whenever the strip, a button or the chalkboard changes size; they
  never overlap a button or the chalkboard. Their width can be small on narrow screens (phone: ~90px each) — design for
  ≥ 60px or hide your art below that.
- Sky walks in front of the wall slots; her head reaches ~20px from the top on desktop. Keep wall art light, low-contrast
  and mostly in the top ~20px (bunting, garland, a small sign) so the strip stays calm.
- The string lights are part of the strip background (top 0–13px).
- Nothing may be placed over the buttons' rects; nothing may animate faster than gently (no blinking).

## 2. Home page room band: `#homeBand`

The home page's illustrated room band (`.hroom#homeBand`). The art is a background SVG (`--hero`, see
`src/lofi/scenes.py` `hero_A`); the slots sit in `.hroom > .clip > .stage`, a 1120×170 box in the **same coordinates as
the hero SVG**, scaled with it (`--hs`) and clipped to the band's rounded rect. Slots are behind the home Sky (`.spot`).

| slot | hero coordinates (x, y, w, h) | what's there |
|---|---|---|
| `band-corner` | 0, 18, 64, 116 | empty wall at the far left, below the lights |
| `band-shelf`  | 70, 56, 280, 53 | the bookshelf (books ≈ x 92–235, trailing plant ≈ x 270–330); room for one small item at x ≈ 238–266 |
| `band-window` | 472, 32, 176, 92 | the window glass (sky/hills inside); e.g. snow, leaves, a wreath on the frame |
| `band-floor`  | 0, 140, 1120, 30 | the floor strip; Sky's rug is around x 375–535 — keep that clear |

The band is hidden in Classic and on print.

**Sky's room keepsakes** (`src/room.js`) stand in their own layer (`.stage > .kps`) at the fixed `SPOTS` there, in the same hero
coordinates, clear of the window glass, Sky's rug and the season art. New season art or band features must keep those spots free
(`test/room.py` checks every season). The "Sky's room" name tag sits on the top edge of the frame, above the window.
