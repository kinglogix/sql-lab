# Today at the shop

One small story a day from the Northwind data (`site/nw.json`), the same for everyone. The learner answers it at
their own level, then gets one true, surprising fact. About 2 minutes. It is the reason to come back tomorrow.

## Where it shows

- Its card is on Home every day, right under Up next. Nothing else takes that place: a waiting case finding or this week's question is one
  quiet line under it.
- It opens once the opening chapter is done (choosing columns is all the `first` level needs), so day two has a story. Until Lesson 1, the
  task says what `dbo.` is.
- Tomorrow's `teaser` is also on "Chapter done", on the lesson's finish and on the goodbye screen ("Done for today"), so it must work on its
  own: true, a little curious, no spoiler, no pressure.

## Format (`days.json`)

`{"days": [ day, ... ]}`. Each day:

| Field | Rule |
|---|---|
| `id` | kebab-case, unique, never renamed once shipped |
| `title` | a question or a small mystery, max 42 characters |
| `story` | one sentence, max 120 characters: who wants to know, and why |
| `list` | `{name, about, sql}`: the small table for this day's `first` level (below) |
| `levels` | `first`, `basic`, `groups`, `deep` (below) |
| `fact` | one or two sentences shown after a right answer, at any level |
| `factCheck` | `[{sql, expect}]`: queries that prove every number in the fact |
| `teaser` | max 60 characters, shown the day before ("Tomorrow: ...") and in a reminder |

Each level has `ask` (context, then a `Return:` line), `solution` (T-SQL, `dbo.` names), `needs` (skill ids from
`concepts/worlds/skills.json`, primary first), `hint` (one line, never the query) and `minutes` (1 to 3).

- `first`: only `SELECT` 2 or 3 columns (or `*`) from the day's list. No WHERE, ORDER BY, TOP or AS. It answers
  the day's own question by reading. The ask names `dbo.<name>` and says what to look for.
- `basic`: WHERE, ORDER BY, TOP, DISTINCT, aliases, simple math.
- `groups`: GROUP BY, HAVING, totals and counts, INNER and LEFT JOIN.
- `deep`: CASE, subqueries, CTEs, window functions.

## The day's list

The app offers `list.sql`'s result as the extra table `dbo.<name>`, for that day's `first` level only.

- `name`: plain PascalCase, not an existing table or another day's list.
- 4 to 12 rows, 3 to 5 clearly named columns, at least one the task does not ask for. No empty cells.
- Built from the real data, with rows that let a learner see the answer to the title. Dates as `YYYY-MM-DD`.
- `about` says what is in it. The check must not depend on row order; no ties at a TOP cut.

## Every level answers the title

A right answer should show (or clearly prove) what the title asks. When the real tables can't do that at a level,
give the level its own `list` (`levels.basic.list`, or another level): same shape as the day's list, 8 to 60 rows,
joined or totaled so that WHERE, ORDER BY, TOP, DISTINCT or GROUP BY finishes the job. The solution reads only that
table. It may be the day's list again (same name and query) if that has 8 rows or more. The app offers
`dbo.<name>` for that level. Prefer the real tables when they work.

## Adding a day

- Start from something odd you actually found in the data, then write the title.
- Check it isn't already a question in `site/questions.json` or `concepts/learn/`, or in another day.
- Say whether it is the whole list or a filtered one. State order only when it matters. State rounding.
- TOP must not have a tie at the cut-off.
- Be honest about NULLs, ties and part years (May 1998 ends on the 6th; 1996 starts in July). Never suggest a cause
  the data can't show.
- Write numbers in the fact as digits, with a `factCheck` for each.
- Warm, plain words and American spelling. No jargon in title or story, no guilt, no streak talk.
- Run `node test/daily_check.js`. It proves the numbers, not the words: read the fact against the queries yourself
  ("most", "only" and "every" need a query that shows it).
