# Shelf first: show the thing, then the table, then the question

*Decided with Kennis, 2026-12-24. Try-out: https://claude.ai/artifact/HfaDGnHZFLNWEgP6bsNTdg (source in `concepts/opening/treat-shelf/`).*

## The idea
Someone new to data does not have a SQL problem yet. They do not know what a table is or why anyone would ask one a question.
So we start with things they can see and count (Sky's treats on a shelf), let those things **become** the table in front of them,
and only then show the two lines that ask it something.

1. **Things.** Sky's shelf: 3 carrots, 4 biscuits, 1 apple, 2 cheeses.
2. **Table.** Each shelf turns into a row, in the same place. Nothing is swapped out for a diagram.
3. **Question.** In plain words, from Sky: "Which treats do I have?"
4. **SQL.** One line at a time, with what it says beside it: `SELECT *` "show me everything", `FROM Treats` "in the Treats table".
5. **Answer.** The rows light up.
6. **For real.** The same lines on real data, and this time the learner writes them.

## Rules
- **The movement is the meaning.** What the treats do must be exactly what SQL does. If you have to explain the picture, it is the wrong picture.
- **Transform, do not replace.** The learner should be able to follow one carrot from start to finish.
- **Small and countable.** Always the same four rows (`src/shelf.js`): 4 kinds, 10 treats. No more than about ten things on screen.
- **A question only looks.** `SELECT` never changes Sky's shelf. Rows that do not match step back; they are not thrown away. A sorted answer is
  a new list; the shelf stays as it was. Sky never eats a treat because of a query.
- **Honest SQL.** Every line shown runs in SQL Server as written.
- **Nothing to get wrong.** It is a demonstration: tap to go on. Writing comes straight after, from scratch, on real data (our rule stands).
- **Quick.** About 15 seconds, always steppable, complete without motion (reduced motion shows the end state), with a spoken caption.
- **Cosy, not babyish.** Sky wonders; she does not quiz, cheer or baby-talk. Adults at work are the audience. Experienced people can always skip.
- **One per lesson, in Understand, replacing a picture or words.** A lesson must not get longer because of it.

## Where it fits (Foundations)
| Lesson | Picture | What moves |
|---|---|---|
| Opening | shelf to table, then the first query | shelves become rows |
| fq-03 Sorting and the top few | `shelf-sort` | rows slide into order by HowMany; `TOP 2` keeps the first two |
| fq-04 DISTINCT | `shelf-distinct` | what Sky was given this week, repeats fold into one of each |
| flt-01 WHERE | `shelf-filter` | each row takes the test `HowMany > 2`; those that fail step back |
| flt-04 NULL | `shelf-null` | a jar nobody can see into: unknown, next to an empty shelf, which is 0 |
| sum-01 One number | `shelf-count` | `COUNT(*)` counts rows (4), `SUM(HowMany)` adds treats (10) |
| sum-02 GROUP BY | `shelf-group` | a mixed basket sorted onto shelves by kind, then counted: the opening in reverse |
| jn-01 Keys | `shelf-match` | each treat has a tag; the tag number finds the shop it came from |

## Where it does not
- Choosing columns, AND/OR, patterns, dates, calculated columns: real columns explain these better than treats.
- jn-02 onward, subqueries, CTEs, windows: their pictures already use the learner's real data, and by then the learner is past needing the shelf.
  A treat version would be decoration.
- Practice, checks, reports. The shelf introduces an idea; it never tests one.
- Candidates if learners ask for more: jn-02 (an apple from the garden has no tag: INNER loses it, LEFT keeps it), sum-04 (WHERE before the basket
  is sorted, HAVING after).

## For other Biscuit & Bracket products
Same shelf, same four rows. Python Lab: the shelf becomes a list, then a DataFrame. R Lab: a data frame, then `ggplot` bars standing on the shelves.
