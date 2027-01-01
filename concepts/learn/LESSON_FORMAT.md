# Lesson file format (`sqllab-lesson/1`)

One topic sub-lesson = one JSON file, validated by `lesson.schema.json` and `validate.js`.
Example: `samples/wf-01-what-is-a-window.json`.

```
node concepts/learn/validate.js path/to/lesson.json [more.json ...]
```

The validator checks the shape, the lesson rules below, and **runs every query** through `site/engine.js`
(Northwind or Credit Portfolio). Exit code 1 on any ERROR; WARN lines are for the reviewer.

## Why JSON (not Markdown + frontmatter)

- **Lessons are mostly structured, checkable things** (predict answers, scaffolds with blanks, expected rows,
  exercise ids). In Markdown these end up as custom fenced blocks with their own mini-syntax, which
  agents get subtly wrong and no standard tool can validate.
- **The app already speaks JSON** (`questions.json`, `datasets.json`), so a lesson loads with `fetch()`, with no parser.
- **Proposed exercises use the exact `questions.json` shape**, so they can be merged without conversion.
- **Prose stays readable:** every `md` field is Markdown, and SQL can be an **array of lines**, which keeps
  long queries readable and makes diffs clean. Keep prose blocks short (validator warns above ~120 words).

## Top level

| field | req | notes |
|---|---|---|
| `format` | yes | `"sqllab-lesson/1"` |
| `id` | yes | `wf-01-what-is-a-window`; file name = id. It is the progress key, so never rename a published id. |
| `topic`, `order` | yes / no | topic = `questions.json` course id (`window`); order = recommended position |
| `title`, `summary` | yes | title ≤ 60 chars; summary is one sentence for the path card |
| `dataset` | yes | `northwind` or `credit`; a block may override it (e.g. an `atwork` callout uses `credit`) |
| `minutes`, `difficulty` | yes | 8–14 min target (a phone session); difficulty 1–5 (same scale as exercises) |
| `concepts` | yes | tags taught (see tag list). Skills are tracked per tag. |
| `prerequisites` | no | `{lessons:[ids], concepts:[tags]}`. Used to suggest the order, never to lock anything. |
| `objectives` | yes | 1–4 observable "You will be able to…" statements |
| `quickCheck` | no* | "I know this" skip-ahead: 2–4 `predict`/`fill`/`write` blocks + `passRule` (`all-first-try` recommended). *Required for publishing. |
| `steps` | yes | exactly 5, in order: `understand`, `see`, `try`, `practice`, `remember` |
| `exercises` | no | NEW practice questions in `questions.json` format (`lesson, id, prompt, hint, check, note, short, concepts, difficulty, queries`) |
| `review` | no | `{status: draft/reviewed/published, author, notes}` |

Each step: `{kind, title, minutes?, concepts?, difficulty?, blocks:[...]}`.

`minutes` is counted as 20 s per text or callout, 40 per picture, 45 per example, 40 per predict, 90 per fill or write, 3 min per required practice question and 20 s for the recap (quick check and spreadsheet card not counted); the lesson is the sum of its steps.

`minutes` is counted as 20 s per text or callout, 40 per picture, 45 per example, 40 per predict, 90 per fill or write, 3 min per required practice question and 20 s for the recap (quick check and spreadsheet card not counted); the lesson is the sum of its steps.

## Block types

| type | purpose | key fields | how it is checked in the app |
|---|---|---|---|
| `text` | short explanation | `md` | n/a |
| `callout` | side note | `variant`: `bridge`, `tableau`, `mistake`, `atwork`, `tip`; `title`, `md` (not for `bridge`; see below); optional runnable `sql` + `expected`; `dataset`; `collapsed` | n/a (SQL runnable) |
| `sql-example` | worked example | `sql`, `runnable` (default true), `editable` (default true, with Reset), `highlight`, `expected`, `tweaks` | not graded. Viewing counts once the learner runs it. |
| `visual` | animated explainer | `id` (registered component), `params`, `caption`, **`alt` (required)** | n/a |
| `predict` | predict the output before running | `sql`, `ask`: `choice` / `rowcount` / `value`; `question`; `choices[{text, correct, why, value?}]` or `answer` (+ `cell{row,column}` for value); `explain` | answer compared with the stored answer (numbers ±0.01). Then the query runs and the real result is shown beside the `explain`. |
| `fill` | complete a locked scaffold | `scaffold` with `[[name]]` blanks; `blanks[{name, answer, placeholder, hint, size}]`; `solution`; optional `requires`, `order`, `columns`, `names` | blanks are substituted into the scaffold, then graded like a write |
| `write` | blank-editor task inside the lesson | `prompt`, optional `starter`, `hint`, `solution`, optional `requires`, `order`, `columns`, `names` | `NWEngine.grade`, the same checker as practice |
| `practice-ref` | link to practice questions | `exerciseIds`, `required`, `dataset`, `interleave` (earlier-topic ids, optional), `intro` | each id uses the existing practice checker |
| `recap` | end-of-lesson summary | `points` (2–5), `cheatsheet` SQL, `next` lesson id, `sky` (one line, optional) | n/a |

**Pace (2026-12-31, decided with Kennis):** the number of new ideas sets the length, not a fixed size. A lesson that brings in several tools teaches them one at a time: in See it, an `idea` block (`title`) starts a page, followed by what the tool does, why you need it, an example to run, and one quick `predict`. Quick questions are not graded and never block the way on. Two or three new tools a lesson; more than that, cut it in two (`LESSON_SPLIT` in `src/learn.js` gives finished learners both halves). Then ease into writing: fill a gap, write something short, write the real thing. A lesson with one new idea stays as it is. First done: Text 1 and 2 (`test/one_idea.py`).
**Practice questions are easy to scan:** the reason in one line, then `Return:` with the column names, the rows and the sort, then one `•` line for each column or rule that needs explaining. No definitions inside the list of names, one rule per sentence, and no unexplained terms.
**Every task stands on its own (Kennis, 2027-01-01):** never "rebuild the query from See it with one change". On a phone that means going back and forth. Say why it is wanted, which tables, what to return and how to sort, in two to four short sentences. `seeIt` may still name an example of the same kind; it shows as an optional "Show an example".
**No calculator:** a question tests an SQL idea, never arithmetic. Ask yourself what a wrong answer would reveal: if only a slip in adding, dividing or counting, change the question. The data must make the idea matter (a lesson on NULLIF needs a 0 in it). Never ask someone to type a calculated decimal. If a number has to be worked out, make it a choice and let each choice say what it is ("23.22, which is 11.61 twice").
A `predict` may carry an optional `table: {caption?, columns, rows}` (at most 6 rows, only the columns the query needs, plus
the rows the query skips). It shows under the SQL as "The data". **Fairness rule:** every predict must be answerable from what
is on the screen (the SQL, the question and the table), or be pure reasoning about the SQL. Never ask for a value the learner
would have to remember from the dataset.

`fill` and `write` blocks accept the same optional `table`, shown above the scaffold or editor. **Fairness rule for tasks:** everything
the task needs that is not the skill being practised must be visible or stated: exact stored values with their spelling and case
(`ShipCountry` holds names like 'France'), table and column names the lesson hasn't taught the learner to look up, formats (dates
as 'YYYY-MM-DD'), and what a blank stands for. Use a short sentence or a tiny peek table, never the finished query.
Every `write` block also shows a "Tables:" row of chips (default: the tables its solution reads from; override with `tables:[...]`). Tapping a chip opens that table in the Tables drawer, the same peek as the practice editor.

Shared optional fields on checkable blocks: `id` (unique in file; required), `concepts`, `difficulty`, `expected`,
`warmup: true` (enroll in the spaced-repetition warm-up after the lesson).

`expected` = any of `rowCount`, `columns` (exact names, in order), `rows` (whole result, order-insensitive, ±0.01),
`firstRows` (first N rows in order), `error: true` (the query must fail).

`fill` sizes fade support: `word` → `phrase` → `clause` → `line`. Within a lesson, order guided tasks
predict → fill (small blanks) → fill (big blanks) → write. The validator warns if this order is reversed.

## Exercise banks (`content/<topic>_exercises.json`, `sqllab-exercises/1`)

A topic's new practice questions can live in one bank instead of in each lesson's `exercises`:
`{format, dataset, module:{id,title,course}, lessons:[{id,module,title,notes}], exercises:[...questions.json shape...]}`.
Lessons in the same folder may list bank ids in `practice-ref`. Run the validator on the bank file itself: it checks the
exercise shape, ids (no clash with the dataset's questions file), 1–60 rows, alternative queries, `compare(r, r)`, and
**determinism**: every query is re-run on three copies of the data loaded in shuffled row order and must return the same
rows in the same order.

## Rules the validator enforces (beyond the schema)

- 5 steps in order; `see` has ≥1 `sql-example`; `try` has ≥2 checkable tasks; `practice` has a `practice-ref`; `remember` has a `recap`.
- Ids are unique; every `[[blank]]` is declared and vice versa; `solution` == scaffold with the answers filled in.
- Every query runs without error unless `expected.error` is set; `expected` matches the real output.
- `predict` answers match the real result (`rowcount`, `value` via `cell`, `choice` via `cell` + `value`).
- `practice-ref` ids exist in the dataset's questions file or in `exercises`; new ids don't clash with existing ones.
- Alternative `queries` of a proposed exercise return the same result.
- Warnings: unknown concept tags, missing visual, fewer than 2 warm-up items, long text, step minutes ≠ lesson minutes.

## Engine caveats for authors (SQLite underneath, T-SQL on top)

- **SQLite is more permissive than SQL Server.** `SELECT ProductName, AVG(UnitPrice) FROM …` with no GROUP BY *runs*
  in SQL Lab and returns one arbitrary row; SQL Server raises error 8120. Don't build `expected.error` demos on this;
  teach it in prose instead.
- SQLite accepts frames SQL Server rejects (`RANGE BETWEEN 5 PRECEDING…`, `GROUPS`). Only use `ROWS …` and
  `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` in lessons.
- Not available: `DATEPART`, `FORMAT`, `STRING_AGG`. Available: `YEAR`, `MONTH`, CTEs, `ROW_NUMBER/RANK/DENSE_RANK/NTILE`, `LAG/LEAD` (with offset and default), `FIRST_VALUE/LAST_VALUE`, `ROWS` frames.
- Integer division truncates in both. Good for "100 vs 100.0" mistake demos.
- Always give a deterministic `ORDER BY` (add a tiebreaker like `ProductID`) when `firstRows` or a `cell` row index is checked.

## Concept tags

Existing: `select filter sort aggregate group-by having nulls case conditional-agg safe-divide join anti-join fan-out subquery correlated exists cte dates month-end data-quality window rank lag-lead running-total`

Added for dates and text: `text types`

Added for window functions: `over window-vs-groupby window-order-of-ops partition-by row-number dense-rank window-frame share-of-total top-n-per-group moving-average`

New tags need a reviewer's OK; add them here and to `KNOWN_CONCEPTS` in `validate.js`.

## Visual components (registry for the window-functions pilot)

Each visual is one small component, about 4–6 rows, driven by `params`. It animates once on scroll-in, has a Replay
button and a Step ▸ button, and is static when `prefers-reduced-motion` is set. `alt` describes the full animation.

| id | shows |
|---|---|
| `collapse-vs-window` | GROUP BY merges rows into one; OVER () keeps rows and fills a new column |
| `query-order` | clause strip FROM → WHERE → GROUP BY → HAVING → SELECT(window) → ORDER BY, with rows filtered along the way |
| `partition-split` | rows sort into coloured partitions; per-partition value drops onto each row |
| `rank-ties` | the same ordered rows numbered three ways side by side (ROW_NUMBER / RANK / DENSE_RANK) |
| `frame-slide` | a frame bracket grows (running) or slides (moving N rows) down ordered rows; the sum updates |
| `lag-shift` | a copy of the value column shifts down one row; the first row gets NULL/default |
| `share-bar` | each row's value as a segment of a 100% bar; the denominator is highlighted |
| `topn-filter` | numbered partitions; rows with rn > N fade out in the outer query |

## Bridge callouts ("If you know ...")

A bridge compares SQL to a tool the learner already knows. One callout carries one text per tool; the app shows the
one for the first of the learner's tools (their order of picking, stored in `nwlab.tools`) that the callout has.
If none match, or they picked "None of these", nothing is shown (also not in the recap).

```json
{"type":"callout","variant":"bridge","tools":{
  "tableau":{"title":"optional short heading","md":"..."},
  "excel":{"md":"..."}, "sheets":{"md":"..."}, "powerbi":{"md":"..."}, "pandas":{"md":"..."}, "r":{"md":"..."}}}
```

- Allowed tool keys: `tableau`, `excel`, `sheets`, `powerbi`, `pandas`, `r`. Each has `md` (required) and `title` (optional, max 60).
- `sheets` falls back to the `excel` text (labelled "If you know Excel or Sheets") when it is missing.
- A bridge has no top-level `md`/`title`. Cover as many tools as make sense; one is fine.
- The older `{"variant":"tableau","title","md"}` still works and means a bridge with only `tools.tableau`.
- Optional `sql`/`expected`/`dataset` stay at the callout level and apply whichever tool shows.

### Guidance within Try it

A predict, fill, or write task may include a short `coach` reminder and an optional `example`
in the same Markdown format as lesson text. Use a reminder when a learner first applies a rule.
Use a worked example with different inputs when they need to reconstruct the pattern. Examples
start collapsed and can be opened before checking. Leave the final task room for independent
practice. The guidance appears only in Try it.

## Grading (lessons, practice and reports)

Pass = the rows answer the question (column names and row order ignored) and every requirement the **prompt states**.

- Order: checked when `solution` has a final ORDER BY and the prompt asks for a sort (`NWEngine.asksOrder`; `order: true/false` overrides). Rows tied on the sort keys may come in any order.
- `columns: true` (stated column order), `names: true` (stated headings).
- `requires`: only when the point is the method and the result can't show it, and the prompt says so in plain words. `{"uses": "LEFT JOIN"}`, `{"uses": "CTE", "min": 2}`, `{"uses": "OVER"}`, `{"uses": "derived table"}`, `{"fn": "DENSE_RANK"}`, `{"without": "BETWEEN"}`; optional `name` is what the learner reads.
- Practice questions keep theirs in `concepts/learn/grading.json`.

**Sorting in the check.** `order: true` makes the sort a requirement: use it only where sorting is the skill (plus any `fill`, where the blank may be the sort word). When a prompt merely mentions a sort, a right answer passes with a "finishing touch" note. `order: false` ignores order.
