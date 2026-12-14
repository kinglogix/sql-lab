# Seasons: how to wire it in

`src/seasons.js` defines `window.Seasons`. It needs nothing else and never changes `sky.js`.

## 1. Build
Inline `src/seasons.js` after `src/sky.js` in `src/build.py`, the same way `sky.js` is inlined. It is about 59 KB unminified.

## 2. Settings keys (stored with the app's `store`)
| key | default | value |
|---|---|---|
| `seasonMode` | `'auto'` | `'auto'`, `'off'` or a season id (`christmas newyear winter valentine spring summer autumn halloween thanksgiving`) |
| `specialDays` | `[]` | `[{md:'MM-DD', name:'Sky', type:'birthday'|'anniversary'|'other'}]`. These repeat every year. A Feb 29 entry is celebrated on Feb 28 in non-leap years. |

```js
const seasonSettings = () => ({ seasonMode: store.get('seasonMode', 'auto'), specialDays: store.get('specialDays', []) });
```
Special days still celebrate when `seasonMode` is `'off'`. Only the seasonal art is turned off.

## 3. Slots (another agent adds them; any slot that is missing is skipped)
Each slot is an empty, absolutely positioned `<div data-slot="…">` with `pointer-events:none`.
Decorations fill the slot (`width/height:100%`, SVG "meet"), so the boxes below matter.

**Home band**: these go inside `.hroom .stage` and use stage coordinates (1120×170, the hero art's units). Insert them **before `.spot`** so Sky stays in front.
| slot | left, top, width, height | what goes there |
|---|---|---|
| `band-shelf`  | 200, 0, 152, 100 | things hanging from the string lights (stockings, bunting, bats) + one item on the shelf's right end (shelf top y=100) |
| `band-window` | 472, 32, 176, 92 | exactly the window glass, needs `overflow:hidden`: snow, leaves, petals, confetti or fireflies, plus the wreath, hearts or bats |
| `band-corner` | 700, 20, 62, 150 | the floor spot between the right curtain and the poster: Christmas tree, balloons, fan, blanket basket |
| `band-floor`  | 940, 120, 130, 50 | the floor under the side table: gifts, pumpkins, a basket |

If the other agent hasn't added these yet, `Seasons.ensureBandSlots(stageEl)` creates any missing band slots with exactly these boxes.

**Editor strip `#roomStrip`**: suggested CSS px sizes. Wall slots are top-anchored, ledge slots are bottom-anchored (bottom = desk top).
`wall-left`, `wall-right`: about 60×34, hung near the top, under the lights. `ledge-left`, `ledge-right`: about 52×36, standing on the desk.
Keep them clear of the toolbar buttons and Sky's bubble. The art is small and decorative (`aria-hidden`).

## 4. Calls
```js
let seasonCleanup = null;
function seasonsSync() {                       // call on boot, on theme/day-night change, on settings change, at midnight
  if (seasonCleanup) seasonCleanup();
  const skies = [skyS.home, skyS.inst, roam && roam.inst].filter(Boolean);   // every Sky instance (objects with .el, or elements)
  seasonCleanup = Seasons.apply(document, { date: new Date(), settings: seasonSettings(), night: SQLTheme.isNight(), skies });
}
```
- `apply(root, opts)` fills every `[data-slot]` under `root`, dresses each Sky, and returns `cleanup()`, which removes everything it added. It is safe to call again, and it clears its own earlier output.
- Call `seasonsSync()` again **after you create a Sky** (`createSky`) because the accessory lives inside that Sky's DOM. Or call `Seasons.dressSky(sky.el, Seasons.current(new Date(), seasonSettings()).id)` for just that one; it returns `undo()`.
- `night` follows the room art (`:root.lofi-night` / `.theme-dark`), so call it from `skyThemeChanged()` too.
- To roll over at midnight: `setTimeout(seasonsSync, msUntilMidnight + 1000)`.
- Classic theme (no room art): you can skip the room slots and just call `Seasons.dressSky` for the nook Sky, or decorate nothing.

**Sky's accessory**: a Santa hat, beanie, gold crown, heart headband, flower crown, sun hat, pumpkin cap or autumn leaves, or a party hat on special days. It is drawn *inside* her head groups (`.p-sit .head`, `.p-side .head > g`, `.p-curl .chead`), so it tilts, walks and sleeps with her and flips with `.sky-flip`. If you'd rather use an overlay, `Seasons.skyAccessory(id)` returns `{svg, anchors}`. The anchors are in each pose's viewBox units (sit 100×100, side 146×90, curl 120×80) × Sky's `k = size/100`.

**Greeting** (once per day, gentle):
```js
const g = Seasons.greeting(new Date(), seasonSettings());
const today = new Date().toDateString();
if (g && skyTalk() && store.get('seasonGreeted') !== today) { store.set('seasonGreeted', today); setTimeout(() => skyBubble(g), 2500); }
```

## 5. Settings sheet
Inside the "Look & Sky" section:
```js
const box = el('div', {class: 'setseason'}); ap.append(box);
Seasons.renderSettings(box, seasonSettings(), s => { store.set('seasonMode', s.seasonMode); store.set('specialDays', s.specialDays); seasonsSync(); });
```
This renders a `<select id="ssnMode">` (Auto by date / Off / each season with its dates), a "Today: …" line, the special-days list with Remove buttons, and an add row (date, name, type, Add). It reuses `.setsub` for the help text. Its own CSS is scoped under `.ssn-set` and inherits colours.

## 6. Motion and performance
- The art is static SVG. Only these animate: window particles (one transform per layer), slow twinkle, candle flicker, steam, and the fan.
- `prefers-reduced-motion: reduce`, `html.sky-rm` (sky.js's reduced-motion class) or `html.ssn-static` make everything still. The art stays visible.
- When the tab is hidden, `html.ssn-paused` pauses all animation.
- Everything uses `pointer-events:none` and `aria-hidden`, so it never covers text or buttons as long as the slots don't.

## 7. Date rules (northern hemisphere)
Christmas Dec 1–26 · New Year Dec 31–Jan 1 · Winter Dec 27–30, Jan 2–Feb 9, Feb 15–end of Feb · Valentine's Feb 10–14 ·
Spring Mar–May · Summer Jun–Aug · Halloween Oct 20–31 · Thanksgiving: the 4th Thursday of November ±3 days (Mon–Sun) ·
Autumn: the rest of Sep–Nov. A special day overrides its date and keeps the season's falling-snow or leaves window and the Christmas tree.
