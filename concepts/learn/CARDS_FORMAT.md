# Quick cards (`sqllab-cards/1`)

Two-minute, one-thumb, no-keyboard review decks, one per Learn topic. They train **reading and judgement**; writing in the editor is still
what finishes a topic (cards never mark lessons or topics done). Design reference: the Design canvas "SQL Lab quick cards"
(https://claude.ai/artifact/2cyn9XyVZ39sevCLZrJS8M; source copies in `concepts/cards-mockup/`).

File: `concepts/learn/content/cards/<topic-id>.json`, linked from the topic in `concepts/learn/content/index.json` as `"cards": "cards/<topic-id>.json"`.

```json
{ "format": "sqllab-cards/1", "topic": "case-when", "title": "CASE WHEN cards", "dataset": "northwind",
  "desk": { "exerciseId": "C1.1", "prompt": "Band every order's freight as Light, Medium or Heavy, then count each band." },
  "cards": [ … ] }
```

A session deals **5 cards**: cards marked fuzzy first, then never-seen, then the rest (oldest seen first). Card kinds (every card: `id` unique and stable, `kind`, `q`, `explain` shown after answering, ≤ 45 words):

| kind | fields | interaction |
|---|---|---|
| `predict` | `sql` [lines], optional `table` {`columns`, `rows` ≤ 6}, optional `caption`, `options` [2–4 short strings], `answer` (index) | tap an option |
| `bug` | `lines` [3–6 lines of SQL, one wrong], `answer` (line index), `fix` (the corrected line) | tap the wrong line |
| `match` | `pairs` [[left, right] × 3–4]; left is SQL (mono), right is plain words or Tableau | tap left then right |
| `which` | `options` [2–3 × {`sql` [lines]}], `answer` | tap the query that answers `q` |
| `words` | `sql` [lines], `options` [2–4 sentences], `answer` | tap the sentence that says what it returns |
| `recall` | `back` {`sql` [lines], `md`} | think, flip, then self-rate |

Every card ends with **Got it / Still fuzzy** (for auto-checked kinds, a wrong first tap counts as fuzzy). Fuzzy cards come back first next deck
and appear in the Home warm-up. Voice: short, warm, plain words (CLAUDE.md). SQL must be SQL Server style and must run on the engine
(except a `bug` card's broken line); `node test/cards_check.js` runs every query and checks `predict` answers where it can.

## Placement check (`placement.json`, topic `placement`)
Same card format, run in "placement mode" by `src/cards.js` (route `#cards-placement`). Extra fields: each card has `stop` (a Path stop id; cards for
stops not on the Path yet are left out, so a new stop slots in by adding its card) and the file has `regularStart` (the stop where "I write SQL
regularly" begins). Kinds: predict, which, words, bug only. Cards go in Path order, easy to hard. A first-tap right card marks its stop tested out; there is
no Got it / Still fuzzy and no score. Verified by `node test/cards_check.js` like any deck.
