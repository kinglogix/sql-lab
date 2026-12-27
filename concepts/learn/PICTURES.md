# Lesson pictures: everyday first

*Asked for by Kennis, 2026-12-24: "it doesn't always have to be a shelf... be creative, and strategic... put human perspectives first."*
Grew out of `SHELF_FIRST.md`; all of its rules hold here. This file says how a picture is chosen, who is in it, and what each lesson shows.

## The questions (ask them in this order, before drawing)
1. **What does a new person see first**, and what are they quietly thinking? ("What is this? Is it for me? What happens next?")
2. **What is the real difficulty?** Not the keyword: the idea people trip on.
3. **What everyday thing already works exactly like this?** Not "looks like": *works like*, including the awkward cases.
4. **Is the movement the meaning?** If the sound of the keyword were removed, would the picture still show what SQL does?
5. **Where does the comparison break?** If it breaks inside this lesson, choose another one.
6. **Would a 45-year-old analyst be happy to see it at work?**
7. **Is it better than what is there?** If the current picture on real data already does the job, leave it alone.

## One world
Ordinary work, the same facts every time, so a learner spends no effort on the story:
- **A café's stock** (`src/shelf.js`): Coffee 3, Tea 4, Honey 1, Cocoa 2, in a table called `Stock`. Deliveries, a tray, bins, receipts, shops.
- **Four houseplants** (`src/pictures/cast.js`): Orchid, Aloe, Ficus and Violet, in a table called `Plants` (Name, Room, Flowers, Size, Height), with a watering log (`Waterings`) and photos. Drawn like the plants in the study. Sky is the only dog in the app.
- A sales sheet (spreadsheet pictures): customers Ana, Ben, Omar and Priya.

Things from an earlier lesson come back when the next idea builds on them (the receipt, the parcel, the envelope, the bins).
Pictures never change the facts. Sky never speaks or asks for help in a lesson; she may be asleep or looking on.

## Shape of a picture
- Leads with one plain question an adult would ask ("What is there most of?"), at most about 15 words.
- 2 to 4 steps, about 15 seconds. SQL lines appear with plain words beside them when they start to matter, not before.
- Every SQL line runs as written on SQL Server, and what is drawn is exactly what it returns.
- Ends by handing over to the real data in one sentence.
- Beginner topics (Foundations): the everyday picture replaces the old one. Later topics: it comes first and the picture on real data may stay
  second, but the step must not get longer: cut words the pictures now say.

## The map
| Lesson | What people trip on | Picture | What moves |
|---|---|---|---|
| Opening, fq-03, fq-04, flt-01, flt-04, sum-01, sum-02, jn-01 | | the stock shelf | see SHELF_FIRST.md |
| flt-02 AND, OR, IN | "and" in speech often means OR | `garden-gates`: which plants go to the sunny window | each plant takes the test or tests (AND: both, OR: either, IN: on the list of rooms) and those that pass move up |
| flt-03 LIKE, BETWEEN | what % stands for; are the ends included? | `scarf-and-stick`: book spines, a scarf over the part we do not care about; then plants against a ruler | the scarf covers any number of letters, even none; someone exactly on the mark is let in |
| trn-01 Calculated columns | it happens on every row, and the table stays as it was | `receipt`: how many, price each, line total | each line works itself out; the shelf labels do not change |
| trn-02 NULL in maths, divide by zero | why one unknown spoils the answer | `smudged-receipt`: one price is smudged | the smudge spreads to that line's total only; a sticky 0 is a choice, not the truth; sharing between 0 tables has no answer |
| trn-03 Dates | what DATEDIFF counts | `paw-calendar`: a wall calendar | YEAR and MONTH tear off; a mark steps from day to day: count the steps, not the days touched |
| sum-04 WHERE or HAVING | same word "filter", two moments | `basket-or-shelf`: the delivery tray from sum-02 | WHERE takes items off the tray before sorting; HAVING turns away whole shelves after counting |
| jn-02 INNER, LEFT | why a row vanishes | `no-tag`: a sample that came without a shop tag | INNER leaves it behind; LEFT keeps it, with an empty place |
| jn-03 Fan-out | why a total comes out too big | `delivery-fee`: one delivery of three items, one fee of 5 | the fee is copied beside each item: adding gives 15 |
| case-01 Searched CASE | order of the tests matters | `coin-sorter`: parcels roll along a slope with slots | each falls through the first slot that fits; swap the slots and it goes wrong |
| case-02 Custom order | A to Z is not the order people mean | `weekday-cards`: Fri, Mon, Thu, Tue, Wed | each card gets a number on its back; sorted by the number |
| case-03 Conditional aggregation | one pass, several counts | `door-clickers`: plants are logged past three clickers | one walk; each clicker decides for itself whether to click or add |
| case-04 ISNULL and CASE | showing a fallback is not filling in the data | `sticky-note`: the sealed tin again | a note on the answer says "not counted"; the tin stays sealed |
| subq-01 IN and > | a question inside a question | `envelope`: brackets are an envelope | the inside question is asked first; its answer goes into the envelope; the outside question reads it |
| subq-02 Derived table | get to one row per thing first | `pack-first`: the parcel from jn-03 | the three items go into one box, then the fee is attached once |
| subq-03 Scalar | one value beside every row | `stamp`: one answer, made into a stamp | the same number is stamped on each row; a different row's stamp when the question looks at the row |
| subq-04 EXISTS | yes or no, not a list | `knock-knock`: the watering log, read plant by plant: "watered this week?" | stops at the first yes; NOT EXISTS keeps the plants nobody watered |
| corr-01 Own group | compared with whom? | `height-marks`: the Aloe is short beside every plant, tall for a small one | the line on the wall moves for each group |
| corr-02 Latest per person | latest for each, and ties | `photo-piles`: a pile of photos per plant | newest on top of each pile; two from the same day both stay on top |
| corr-03 Rewrite as JOIN | same answer, less walking | `pocket-note`: measuring the group again for each plant, or once, written on a note | trips counted: 4 against 2 |
| cte-01 WITH | a step with a name | `mixing-bowl`: a stock bin with a label | fill once, label it, then work from the bin |
| cte-02 Chained CTEs | a later step can use an earlier one | `two-bowls`: two bins | the second bin is filled from the first, never the other way round |
| cte-03 Used twice | one definition, two uses | `two-spoons`: two scoops | two scoops, one bin; change the definition once and both change |

Ten lessons also have a second picture, "See it in a spreadsheet": `concepts/learn/spreadsheet/README.md`.

See also `PICTURES_EVERYWHERE.md` (2026-12-26): the same style for the lessons once left alone, the older visuals, Path, Practice and Reference.

## Left alone at first
- fq-01, fq-02: the opening has just shown a table; choosing real columns is clearer with real columns.
- sum-03, corr-04, cte-04 and all six window lessons: their pictures move the learner's own rows, and the movement already is the meaning.
- Practice, tests out, reports, quick cards.
