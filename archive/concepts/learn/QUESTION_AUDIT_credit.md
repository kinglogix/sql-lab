# Question audit: Credit Portfolio (76 exercises)

Scope: every exercise in `site/datasets/credit/questions.json` (R1-R8 plus the CAC/SQC/COC/CTC card-deck banks).
Checker facts used: `compare()` ignores column names, column order and row order, matches numbers within a cent, and
needs the same row and column counts. So "Sort by..." lines are for learners; only row sets are graded.

Checks run: all 76 reference queries run on the engine (0 errors, multi-query agreement); 56 hand-written alternative
answers (different aliases, joins vs subqueries, unrounded numbers, date ranges vs YEAR(), window vs self-join, etc.)
across 50 questions all pass `compare()` against the reference; the four bank files pass `validate.js` (shuffled-row
determinism included). Data facts verified: snapshots are contiguous per facility; DaysPastDue only takes 0/30/60/90...;
a borrower never has two different ratings at one month-end (so R7.5 is unambiguous); no TOP-N ties at the cut-off.

## Changes (id · problem · fix)
| id | cat | problem | fix |
|---|---|---|---|
| R1.1 | 2 | "loan book" (includes revolvers and LCs) | "credit portfolio" |
| R1.7 | 2 | InterestRate units unstated | "already a percent, 7.23 means 7.23%" |
| R2.3 | 1 | IsInvestmentGrade 0/1 and sort direction unclear | "(1 = investment grade, 0 = below)", "investment grade first" |
| R2.8 | 3 | silent on facilities missing at one date | "using facilities reported at both dates"; downgrade defined |
| R3.1, R3.4, R8.4 | terminology | "criticized (B, CCC, D)" without the bank definition | added "Special Mention or worse"; matches RatingScale (B = Special Mention) |
| R3.3, R6.3 | 2 | "on the book at 2025-12-31" undefined | "they have a snapshot on that date" |
| R3.5 | terminology | non-standard bucket '1-59 DPD' | standard buckets Current, 1-29, 30-59, 60-89, 90+; answer is 4 rows (no 1-29 data); solution and check updated |
| R5.2 | 1/3 | garbled "(watch when the watch flag switches on relative to the downgrade)" | removed; check text states the flag turns on Nov 2024, two months before the Jan 2025 downgrade |
| R5.7, R6.8 | 6 | hint nearly gave the whole expression | softened, still points at the idea |
| R6.6 | terminology | loss_pct unnamed | "loss given default as a percent" |
| R7.3 | 3 | "three months later" vs "three snapshots later" | both say "three month-ends later"; wording tightened |
| R8.2 | terminology/1 | bucket ranges only implied by column names | ranges stated; check notes dpd_1_29 is 0 in this data |
| R8.10 | 3 | "under 30 (or 0)" redundant; first-month rule only in the check | rewritten; first-month rule in the prompt; check gives 21 rows |
| CAC2.1 | 3/4 | "first five ratings" read as RatingRank 1-5 (all Routine), but solution was TOP 5 after the queue sort | now "all eight ratings"; TOP 5 removed; check lists 8 rows. Also synced in `content/case_credit_exercises.json` |

## Left alone, for Kennis
- R8.9 repeats R2.8 plus one extra column (BorrowerName, balance). Keep as a "second pass" or delete one?
- `src/credit/build_questions.py` only knows R1-R7 and would overwrite questions.json (losing R8 and the bank questions).
  `questions.json` is the real source now; the script should be retired or marked stale.
- No data bug fixed here, but note: RatingScale labels D as "Doubtful" (banks usually mean Default by D; Doubtful is the
  regulatory class). Defaulted facilities 1045/1046/1099/1109 keep reporting snapshots after default.
- Grading never checks sort order or column names, so a learner can pass with rows in any order.
