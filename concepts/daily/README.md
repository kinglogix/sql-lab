# Today at the shop

One small story a day from the Northwind data (`site/nw.json`), the same for everyone. The learner answers it at
their own level, then gets one true, surprising fact. About 2 minutes. It is the reason to come back tomorrow.

## Format (`days.json`)

`{"days": [ day, ... ]}`. Each day:

| Field | Rule |
|---|---|
| `id` | kebab-case, unique, never renamed once shipped |
| `title` | a question or a small mystery, max 42 characters |
| `story` | one sentence, max 120 characters: who wants to know, and why |
| `levels` | `first`, `basic`, `groups`, `deep` (below) |
| `fact` | one or two sentences shown after a right answer, at any level |
| `factCheck` | `[{sql, expect}]`: queries that prove every number in the fact |
| `teaser` | max 60 characters, shown the day before ("Tomorrow: ...") and in a reminder |

Each level has `ask` (context, then a `Return:` line), `solution` (T-SQL, `dbo.` names), `needs` (skill ids from
`concepts/worlds/skills.json`, primary first), `hint` (one line, never the query) and `minutes` (1 to 3).

- `first`: only `SELECT` columns (or `*`) from one table. No WHERE, ORDER BY, TOP or AS. Short list, found by eye
  (Shippers, Categories, Employees, Suppliers).
- `basic`: WHERE, ORDER BY, TOP, DISTINCT, aliases, simple math.
- `groups`: GROUP BY, HAVING, totals and counts, INNER and LEFT JOIN.
- `deep`: CASE, subqueries, CTEs, window functions.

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
