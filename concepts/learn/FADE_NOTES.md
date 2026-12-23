# Writing fade notes

Each Try it step keeps its task count. One fill-in (the second, or the only one) is now a blank-editor "rebuild and change one thing" write with the same block id, `warmup: true`, placed just before the final write.

**Typed share** = characters the learner types / characters in the Try it solutions (fills and writes; predictions excluded; whitespace collapsed). A fill counts only its blanks.

**Median across 40 lessons: 46% before, 71% after. Writes per lesson: 1 before, 2 after.**

## By topic (median of its lessons)

| topic | before | after |
|---|---|---|
| case | 47% | 67% |
| corr | 41% | 62% |
| cte | 37% | 69% |
| flt | 42% | 65% |
| fq | 50% | 74% |
| jn | 42% | 73% |
| subq | 46% | 67% |
| sum | 53% | 81% |
| trn | 53% | 83% |
| wf | 46% | 76% |

## By lesson

P = predict, F = fill, W = write. Write lengths are reference solution characters, in task order.

| lesson | before | after | typed before | typed after | write lengths before | after |
|---|---|---|---|---|---|---|
| case-01-freight-bands | P P F F W | P P F W W | 40% | 67% | 204 | 187, 193 |
| case-02-custom-order | P P F F W | P P F W W | 51% | 68% | 251 | 141, 247 |
| case-03-conditional-aggregation | P P F F W | P P F W W | 48% | 66% | 253 | 182, 245 |
| case-04-missing-values | P P F F W | P P F W W | 46% | 72% | 259 | 200, 249 |
| corr-01-own-group-average | P P F F W | P P F W W | 41% | 67% | 253 | 244, 238 |
| corr-02-latest-per-entity | P P F F W | P P F W W | 41% | 62% | 282 | 102, 282 |
| corr-03-join-rewrite | P P F F W | P P F W W | 37% | 60% | 343 | 169, 331 |
| corr-04-window-rewrite | P P F F W | P P F W W | 43% | 62% | 331 | 191, 321 |
| cte-01-one-named-result | P P F F W | P P F W W | 37% | 66% | 217 | 188, 180 |
| cte-02-chain-steps | P P F F W | P P F W W | 37% | 70% | 377 | 377, 400 |
| cte-03-reuse-a-result | P P F F W | P P F W W | 33% | 69% | 276 | 321, 259 |
| cte-04-rank-and-filter | P P F F W | P P F W W | 48% | 74% | 579 | 318, 604 |
| flt-01-where-basics | P P F F W | P P F W W | 44% | 71% | 68 | 85, 68 |
| flt-02-and-or-in | P P F F F F W | P P F F F W W | 31% | 48% | 106 | 140, 106 |
| flt-03-like-and-ranges | P P F F F W | P P F F W W | 40% | 65% | 103 | 101, 131 |
| flt-04-null-and-not | P P F F F W | P P F F W W | 43% | 65% | 85 | 95, 85 |
| fq-01-what-is-a-table | P P F F W | P P F W W | 46% | 78% | 28 | 28, 28 |
| fq-02-select-columns | P P F F W | P P F W W | 55% | 73% | 61 | 53, 61 |
| fq-03-order-and-top | P P F F W | P P F W W | 36% | 70% | 74 | 78, 74 |
| fq-04-aliases-distinct | P P F F W | P P F W W | 57% | 75% | 87 | 58, 87 |
| jn-01-keys-and-why | P P F W | P P W W | 58% | 100% | 176 | 166, 179 |
| jn-02-inner-and-left | P P F F W | P P F W W | 42% | 73% | 186 | 182, 186 |
| jn-03-join-then-count | P P F F W | P P F W W | 40% | 73% | 192 | 224, 192 |
| subq-01-where-subqueries | P P F F W | P P F W W | 48% | 66% | 195 | 169, 164 |
| subq-02-derived-tables | P P F F W | P P F W W | 46% | 60% | 240 | 119, 223 |
| subq-03-scalar-select | P P F F W | P P F W W | 42% | 68% | 207 | 195, 195 |
| subq-04-exists | P F F W | P F W W | 46% | 70% | 216 | 192, 216 |
| sum-01-one-number | P P F F W | P P F W W | 48% | 83% | 109 | 102, 109 |
| sum-02-group-by | P P F F W | P P F W W | 55% | 81% | 114 | 135, 114 |
| sum-03-groups-and-sorting | P P F F W | P P F W W | 54% | 81% | 194 | 185, 194 |
| sum-04-where-vs-having | P P F F W | P P F W W | 52% | 76% | 149 | 137, 150 |
| trn-01-calculated-columns | P P F F W | P P F W W | 56% | 80% | 136 | 148, 155 |
| trn-02-nulls-in-math | P P P F F W | P P P F W W | 48% | 83% | 98 | 169, 119 |
| trn-03-dates-and-text | P P P F F W | P P P F W W | 53% | 84% | 155 | 156, 146 |
| wf-01-what-is-a-window | P P F F W | P P F W W | 51% | 77% | 125 | 190, 125 |
| wf-02-partition-by | P P F F W | P P F W W | 45% | 75% | 203 | 193, 203 |
| wf-03-row-number-rank | P P F W | P P W W | 46% | 100% | 156 | 207, 156 |
| wf-04-running-totals | P F F W | P F W W | 36% | 62% | 233 | 235, 284 |
| wf-05-lag-lead | P F F W | P F W W | 30% | 59% | 242 | 210, 242 |
| wf-06-share-and-top-n | P F F W | P F W W | 58% | 81% | 483 | 218, 483 |

## Things to know

- Warm-up enrolment in `src/learn.js` still takes only predict and fill. Until write warm-ups land, the converted items are not newly enrolled. Cards already saved keep the old fill.
- Some rebuilds need two edits, because removing an ID range or keeping the result small forced a new filter as well as the lesson change: case-02, case-03, wf-02, wf-03, cte-01, subq-02.
- Where the final write is long (corr-03, corr-04, cte-02, cte-04, wf-04, wf-06), the rebuild now builds its inner part first. The cte-02 rebuild (two chained CTEs) and cte-04 final (about 700 characters) are still the steepest.
- jn-01 and wf-03 had one fill, so their Try it now has no fill-in.
- Practice questions and fill prompts were not rewritten; some fills still use ID ranges.
