# Biscuit & Bracket

**Study with Sky.** A family of calm practice apps, starting with **SQL Lab by Biscuit & Bracket**. Later products: **Python Lab** and **R Lab**. Each one is a cosy study room with a red-and-white corgi named Sky, where you write real code from scratch and mistakes feel safe.

This book is the brand. It records how the SQL Lab app already looks and talks, so every new screen and every new product matches it.

## The feeling

A cosy study room you'd happily sit in for five minutes or an hour. It has warm paper, soft lamp light, string lights, a plant, and a corgi napping on her bed. Think of a lofi hip-hop study stream: hand-drawn, never corporate. Learning feels calm and a little playful, and mistakes feel safe.

**The test for every screen:** would this feel at home on a lofi study poster? Flat blue, white glare, generic icons, loud gradients and confetti are all wrong.

## Principles

1. **Write from scratch.** Tools help with *typing*, never with *deciding*. There is no fill-in-the-blank, no word tiles and no answer hints. Suggestions show the names that are in scope, never "the right" one. Strict mode turns suggestions off.
2. **Calm over clever.** Warm paper, soft contrast, and nothing near-white or blinding. Motion is small, physical and quick (150–500 ms), and none of it plays under reduced motion.
3. **Phones are first-class.** A 5–10 minute session in a waiting room is the core use case. Controls sit within thumb reach, and nothing hides behind the keyboard.
4. **Sky is never tacky.** She is cute and gentle. She celebrates small wins and gives a soft pout on a miss, never sadness or guilt.
5. **No pressure.** There are no streak threats, no exclamation spam and no guilt.

## Colour

There are two themes, both in `tokens.json`. Always use tokens, never literal colours.

- **Day, warm paper.** Ground `bg` #f4ead8, cards `card` #fbf3e4, text `fg` #3f2c26, brand `sky` terracotta #ad4f37, keyword `kw` teal #2b6670, ink outlines #4a2f2a.
- **Night, indigo dusk with lamp-amber.** Ground #1c1a33, cards #26223f, text #f0e4cf, brand `sky` amber #e2a65a, keyword `kw` #8fd0c4.
- **Accents.** Pink #d98a78 for cheeks and soft alerts, moss `ok` #3f6b45 for success, plum `num` #76508a for numbers in code.
- **Rules.**
  - No pure white or black surfaces.
  - Text meets 4.5:1 contrast.
  - A wrong answer uses the soft `badbg` peach, never a red alarm.

### Product accents

Every product shares every token and changes only its **product accent** and its room props.

| Product | Accent token | Day | Night | Room prop |
|---|---|---|---|---|
| SQL Lab | `product-sql` | #ad4f37 terracotta | #e2a65a amber | chalkboard of shortcuts |
| Python Lab (proposed) | `product-python` | #4e7a3c moss | #a8d49a | the plant, a terrarium |
| R Lab (proposed) | `product-r` | #76508a plum | #dcaee0 | a chart pinned to the wall |

## Line and shape

- **Hand-drawn outlines.** Decorative borders are ink strokes about 2.4px wide (`ink-width`), passed through the `#lofi-wob` SVG filter so they wobble like pen on paper. Use them on card borders, outlines, icons and small pops; never on text, data grids or code.

  ```html
  <filter id="lofi-wob"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="3"/>
    <feDisplacementMap in="SourceGraphic" scale="1.8"/><feGaussianBlur stdDeviation=".25"/></filter>
  ```
- **Corners** are soft, 10–16px (`radius-md`, `radius-lg`). Chips and tags are pills.
- **Dashed borders** mean "suggested" or "optional".
- **Shadows.** Cards get only a 1px paper lift. The deeper `shadow-lift` is reserved for a key mid-flick.

## Type

- **Fredoka** (500/600) is for friendly headings, the greeting and the wordmark.
- **Hanken Grotesk** is for UI and reading.
- **JetBrains Mono** is for code, keys, and table and column names.
- SQL keywords are written in UPPERCASE and shown in teal (`kw`).

All three are Google Fonts. The installable app bundles them, so it works offline.

## The room

- **Editor toolbar.** It is a strip of the room: string lights, a shelf, Sky's bed, bowls and a plant. On desktop it also has a chalkboard of shortcuts.
- **Home page.** It has a wider room band.
- **Decoration slots.** Decorations sit in named slots and never cover buttons or text.
- **Seasons.** Seasons dress the room. At Christmas that means stockings, a wreath, a tree, snow at the window and Sky's Santa hat. Seasons can be turned off.
- **Special days.** Special days give Sky a party hat.

## Sky

Sky is a red-and-white corgi drawn in clean cel-anime style. The model sheets are in **Assets → Sky**.

- **At rest.** She naps, then wanders between her bed, the plant and her bowls.
- **While you work.** She perks up when you type.
- **On a right answer.** She catches a treat tossed to her.
- **On a miss.** She gives a small, soft pout. She is never sad and never guilt-tripping.
- **Out of the way.** She never covers buttons or text, and her motion stops under reduced motion.
- **The logo** is `[Sky]`: Sky curled between two hand-drawn terracotta SQL brackets. The brackets carry over to every product, because brackets belong to every language.

## Voice

Biscuit & Bracket speaks like a kind study buddy who knows SQL Server. Lines are short, warm and in plain words. They encourage without being pushy, and they avoid overdoing the cute.

| Moment | Say | Not |
|---|---|---|
| Right answer | "Nice query!" | "AMAZING!!! 🎉🎉" |
| Error | "Errors are just clues. Peek at the message?" | "Wrong. Try again." |
| Missing rows | "Every row you return is right; some are missing. Is a filter or a JOIN too strict?" | "Incorrect result set." |
| First run | "What should Sky call you?" | "Create your profile" |
| Empty suggestions | "Table and column names show up here as you type" | "No results" |
| Coming back | "Picked up where you left off" | "Don't break your streak!" |

Explain SQL using SQL Server habits. For an analyst audience, use Tableau analogies when they genuinely help.

## Naming

- **Full names.** Use "SQL Lab by Biscuit & Bracket", or just "SQL Lab" inside the app. Later names are "Python Lab" and "R Lab".
- **Tagline.** "Study with Sky".
- **Spelling.** Always write Biscuit & Bracket, with the "&" and capital B's. Use "biscuitandbracket" only where "&" isn't allowed (web addresses, app ids).
- **What it means.** The biscuit is Sky's treat; the bracket is the code, and the `[Sky]` logo. Sky stays the mascot of every product.
- **Before public launch.** Run a formal trademark search and secure a domain.

## Files

- `tokens.json` holds the colours, type, spacing, radius, shadows and stroke.
- **Components** are previews of the pieces every product shares: button, key, chip, card, the update note and the status line.
- **Assets** hold the logo marks and lockups (day and night), the Sky model sheets, and app screenshots.
