# Shelf first: show the thing, then the table, then the question

*Decided with Kennis, 2026-12-24. Try-out: https://claude.ai/artifact/HfaDGnHZFLNWEgP6bsNTdg (source in `concepts/opening/treat-shelf/`).*

## The idea
Someone new to data does not have a SQL problem yet. They do not know what a table is or why anyone would ask one a question.
So we start with things they can see and count (a café's stock on a shelf), let those things **become** the table in front of them,
and only then show the two lines that ask it something.

1. **Things.** A café's stock shelf: 3 coffees, 4 teas, 1 honey, 2 cocoas.
2. **Table.** Each shelf turns into a row, in the same place. Nothing is swapped out for a diagram.
3. **Question.** In plain words: "What's in stock?"
4. **SQL.** One line at a time, with what it says beside it: `SELECT *` "show me everything", `FROM Stock` "from the Stock table".
5. **Answer.** The rows light up.
6. **For real.** The same lines on real data, and this time the learner writes them.

## Rules
- **The movement is the meaning.** What the items do must be exactly what SQL does. If you have to explain the picture, it is the wrong picture.
- **Transform, do not replace.** The learner should be able to follow one bag of coffee from start to finish.
- **Small and countable.** Always the same four rows (`src/shelf.js`): 4 items, 10 in all. No more than about ten things on screen.
- **A question only looks.** `SELECT` never changes the shelf. Rows that do not match step back; they are not thrown away. A sorted answer is
  a new list; the shelf stays as it was. Nothing is used up because of a query.
- **Honest SQL.** Every line shown runs in SQL Server as written.
- **Nothing to get wrong.** It is a demonstration: tap to go on. Writing comes straight after, from scratch, on real data (our rule stands).
- **Quick.** About 15 seconds, always steppable, complete without motion (reduced motion shows the end state), with a spoken caption.
- **Made for adults.** Each picture opens with a plain question. Sky does not speak, quiz or ask for help; she may be asleep or looking on. Adults at work are the audience. Experienced people can always skip.
- **One per lesson, in Understand, replacing a picture or words.** A lesson must not get longer because of it.

## Where it fits (Foundations)
| Lesson | Picture | What moves |
|---|---|---|
| Opening | shelf to table, then the first query | shelves become rows |
| fq-03 Sorting and the top few | `shelf-sort` | rows slide into order by HowMany; `TOP 2` keeps the first two |
| fq-04 DISTINCT | `shelf-distinct` | what came in this week, repeats fold into one of each |
| flt-01 WHERE | `shelf-filter` | each row takes the test `HowMany > 2`; those that fail step back |
| flt-04 NULL | `shelf-null` | a sealed tin of tea nobody has opened: unknown, next to an empty shelf, which is 0 |
| sum-01 One number | `shelf-count` | `COUNT(*)` counts rows (4), `SUM(HowMany)` adds what is in stock (10) |
| sum-02 GROUP BY | `shelf-group` | a mixed delivery tray sorted onto shelves by kind, then counted: the opening in reverse |
| jn-01 Keys | `shelf-match` | each item has a tag; the tag number finds the shop it came from |

## Where it does not
- Choosing columns, AND/OR, patterns, dates, calculated columns: real columns explain these better than the shelf.
- jn-02 onward, subqueries, CTEs, windows: their pictures already use the learner's real data, and by then the learner is past needing the shelf.
  A shelf version would be decoration.
- Practice, checks, reports. The shelf introduces an idea; it never tests one.
- Candidates if learners ask for more: jn-02 (a sample without a shop tag: INNER loses it, LEFT keeps it), sum-04 (WHERE before the tray
  is sorted, HAVING after).

## For other Biscuit & Bracket products
Same shelf, same four rows. Python Lab: the shelf becomes a list, then a DataFrame. R Lab: a data frame, then `ggplot` bars standing on the shelves.
