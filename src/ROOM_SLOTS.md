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

`.hroom#homeBand`. The art is `StudyArt.band` (`src/study_art.js`), drawn into `.clip > .sart` by `Study.decorate`
(`src/study.js`), which also places the one slot, `band-window`, over the drawn window so a season can show outside it,
and Sky's spot (on the rug; on the floor on the narrow strip). Settings, "Show the study room" off hides the band.
