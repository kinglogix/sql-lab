# One picture style everywhere

*Kennis, 2026-12-26: the plant and coffee pictures are "the types of things that separate [us] from other apps, and make concepts easier to learn." Apply them across the app and its lessons.*
Rules in `PICTURES.md` still hold (seven questions, one world, shape of a picture). All drawings are our own.

## What makes a picture teach
1. **Take it apart.** One small change per step; the learner can say what changed.
2. **Keep before and after on screen.** The old thing stays, dimmed, while the answer forms.
3. **Follow the work, not the wording.** Show things in the order SQL Server does them.
4. **Things, then numbers, then SQL.** The object first, its value next, the line of SQL that does it last, lit while it works.
5. **Show the trap.** Each picture has the one case people get wrong (a tie, a NULL, a first row).
6. **True.** Every query shown runs, and returns exactly what is drawn (tests check it).

## Shared facts
`Stock`: Coffee 3, Tea 4, Honey 1, Cocoa 2 (10 in all). `Plants` (Name, Room, Flowers, Size, Height): Orchid Office 2 Big 60, Aloe Kitchen 0 Small 30,
Ficus Office 0 Big 50, Violet Hall 3 Small 24.

## New pictures
| Lesson | Id | What it shows | The trap |
|---|---|---|---|
| fq-01 | `plant-table` | four plants on a sill; each steps onto its own row; its tag becomes the columns. Row = one plant, column = one fact about every plant | a cell is one fact about one plant |
| fq-02 | `plant-tags` | each plant's tag has Room, Flowers, Height; SELECT Name, Height folds the others away; order follows the SELECT | the tag still has everything: nothing is deleted |
| sum-03 | `two-labels` | tray items from two shops; piles by item AND shop; then biggest pile first | one item can make two piles |
| wf-01 | `keep-your-place` | average height: GROUP BY-style leaves one number, the plants are gone; OVER () draws the line at 41 behind all four, and every plant stays | detail kept |
| wf-01 | `query-walk` | "How a query runs": the delivery tray goes through FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, each a station that changes the items | SELECT is written first and works fifth |
| wf-02 | `two-lines` | PARTITION BY Size: a line at 55 for the big plants, 27 for the small; plants keep their places | the line starts again for each group |
| wf-03 | `queue-numbers` | plants in order of Flowers, fewest first (0, 0, 2, 3); ROW_NUMBER 1 2 3 4, RANK 1 1 3 4, DENSE_RANK 1 1 2 3 on tags | the tie, and the skipped 2 |
| wf-04 | `coffee-jar` | deliveries Mon 2, Tue 1, Wed 3, Thu 2 poured into a glass jar; the level is marked 2, 3, 6, 8. Then "last two days": 2, 3, 4, 5 | the window grows, or slides |
| wf-05 | `growth-marks` | the Aloe measured each month (18, 21, 25, 30); last month's outline stands behind it; LAG gives 18, 21, 25; growth 3, 4, 5 | the first month has nothing before it: NULL |
| wf-06 | `share-of-shelf` | the shelf of 10 as one bar: Tea 40%, Coffee 30%, Cocoa 20%, Honey 10%. Then the tallest plant in each room | the total is counted over all rows, the rank restarts per room |
| corr-04 | `one-look` | the measuring walk from corr-01 (once per plant) beside OVER (PARTITION BY Size), one look for all | same answer, less walking |
| cte-04 | `count-rank-keep` | three bins in a row: counted, ranked, top 2 kept (Tea 4, Coffee 3) | you cannot filter on a rank in the step that makes it |

`rank-ties`, `frame-slide`, `lag-shift` and the others on real data stay as the second picture where they add something, in the same look.

## The same look for the older visuals
Rows of real data become shelf tables (wooden frame, sign with the table's name, warm rows, hand-drawn outline). No grey chips.
SQL sits in the dashed code box with plain words beside it, and the working line is lit.

## The rest of the app
- **Topic art:** one small drawing per topic (Path, Practice topics, Quick cards, lesson finish), from the same world:
  first query = stock shelf; filtering = plants chosen for the window; calculations = receipt; totals = the counted shelf; joins = shop tag on a tin; CASE = parcels in slots;
  subqueries = envelope; correlated = ruler and plants; CTEs = labeled bin; windows = plants with a line behind.
- **Reference:** every entry has the everyday picture that fits it; "The order SQL works in" uses `query-walk`.
- Never decoration that pushes the work down on a phone: SQL first, then phone use, then comfort.
