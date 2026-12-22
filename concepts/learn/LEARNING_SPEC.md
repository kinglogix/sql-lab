# SQL Lab: how learning works

Practice already works: a blank editor, an auto-checker and a daily warm-up. This spec adds the part that comes
before practice: building the idea, then handing it over to the learner a little at a time. Every topic is **one
path of five steps**. Content lives in lesson files (`LESSON_FORMAT.md`). The pilot is window functions (`window_functions_outline.md`).

## Teaching a new idea

Use this sequence across the curriculum. These are teaching moves that can share a screen. Give each one as much space as the idea needs.

**Let learners experience the problem before introducing the solution.** Give them a familiar task and let them see where their first approach breaks down. Change one thing at a time. Keep the same records in view, show what stayed the same and name the concept after they can see it. If practice changes are temporary, explain when the original data returns.

For example, let a learner update one of two copied phone numbers and see the missed copy. Then show the two orders pointing to one shared contact. For filtering, start with the difficulty of finding a single customer in a long list. For grouping, let learners total a few orders by hand before asking how they would repeat that for every customer.

1. **Orient.** Start with a question the learner can picture. Who needs the answer? What will they do with it?
2. **Explain.** Name the idea in everyday words at the point of need. For example, two orders can share a carrier. If its phone number changes, how many copies must we fix?
3. **Demonstrate.** Work through one example. Point to the relevant values and describe what changes and what stays the same.
4. **Participate.** Invite one small action on familiar data. Show its effect and explain why it happened. Keep a reminder or worked example close enough to consult without losing progress.
5. **Practice independently.** Gradually remove prompts. Change one detail, then ask for a fresh solution. Reserve unaided recall for a learner who has already succeeded with guidance.

Carry the same question and data through the first demonstration and guided attempt. Bring the explanation back when a new step depends on it. For example, when introducing a nested query, run the inner query alone, inspect its result, then wrap it in the outer query and trace how that result is used. Let learners try the two pieces together before asking them to write both from scratch.

When reviewing a lesson, pause at each task. Could a first-time learner explain what they are trying to find, see a relevant example and recover from a mistake without restarting? If the task introduces a second unfamiliar idea, teach that part first.

## 1. Principles → features

| Principle | What it means here | Feature |
|---|---|---|
| **Worked examples first** | Novices learn faster by studying a solved query than by solving one. | Step 2 *See it*: runnable, editable examples with "try changing…" tweaks. |
| **Fading guidance** | Remove support one piece at a time. | Step 3 *Try it*: predict → fill a word → fill a clause → blank editor. Blank size grows (`word → phrase → clause → line`). |
| **Prediction before running** | Committing to a guess makes the real result stick, and a wrong guess shows the misconception. | `predict` blocks; each wrong choice has a `why` that names the misconception. |
| **Retrieval practice** | Recalling beats rereading. | Step 5 enrols 2–4 items in the existing spaced warm-up (intervals 2/5/12/30/60 days). |
| **Interleaving** | Mixing old and new topics teaches you *which* tool to reach for. | `practice-ref.interleave` pulls in earlier questions (e.g. redo 5.2 with OVER ()). The warm-up already mixes topics. |
| **Desirable difficulty** | Effortful, not frustrating. | Practice uses a blank editor with hints on request. Solutions stay locked until 2 attempts or a deliberate "show me". |
| **One familiar dataset** | Cognitive load goes on the concept, not the schema. | Each lesson is bound to one dataset (Northwind). Credit Portfolio appears only as an optional *At work* bridge. |
| **Mastery is shown, not assumed** | Finishing a lesson ≠ knowing it. | Per-concept skill levels driven by first-try success and spaced recall (§5). |
| **Misconceptions named** | Each lesson targets one or two common wrong ideas. | `mistake` callouts with runnable failing queries, and wrong-choice explanations. |

## 2. The five step types

### 1 Understand (2–4 min)
- **Definition:** a short explanation (≤ 2 text blocks of ~100 words) plus one or two animated visuals on 4–6 row tables.
- **Purpose:** a correct mental model before any syntax.
- **UI:** a reading column; the visual has Replay and Step ▸ controls; optional Tableau callout.
- **Check:** none. Marked seen when the learner scrolls to the end or presses Continue.

### 2 See it (3–5 min)
- **Definition:** 1–3 worked examples on the lesson dataset, in teaching order (often "the old way, then the new way").
- **UI:** the existing editor in a compact mode: Run, Reset, highlighted key phrase, result grid, "Try changing…" chips. Mistake and At-work callouts sit between examples; At work is collapsed by default.
- **Check:** none. Marked seen after at least one example has been run.

### 3 Try it, guided (5–7 min)
Two to five tasks, ordered from most to least support:
- **predict**: shows the query, not the result.
  - `choice`: pick one of 2–5 options.
  - `rowcount`: enter a number.
  - `value`: enter one cell (numbers ±0.01, text case-insensitive and trimmed).
  - After answering, the query runs and the real result is shown with the explanation. One attempt; correctness is recorded.
- **fill**: a locked scaffold with inline blanks (inputs sized by `size`). The app substitutes the blanks, runs the SQL and compares the result with the solution using the existing `compare()`, plus `mustInclude` patterns, so a subquery can't stand in for a window. Unlimited tries; hint after the first miss; reveal after the second.
- **write**: a blank editor (or a one-line `starter`), checked exactly like practice questions.
- **Completion:** every task attempted. Correctness feeds skill tracking but never blocks progress.

### 4 Practice (5–10 min)
- **Definition:** existing or new questions in `questions.json` format, listed by `practice-ref`.
- **UI:** the existing practice screen, opened in "path mode" with a back link and a "2 of 3 solved" counter.
- **Check:** existing checker.
- **Completion:** `required` questions solved (default 2). At least one must be solved before revealing the solution; revealed answers count as *seen*, not *solved*.

### 5 Remember (1–2 min)
- **Definition:** a recap (2–5 points), a cheatsheet saved to *My notes*, one retrieval item, and the next-lesson suggestion. Sky appears here.
- **Check:** the retrieval item as in `predict`.
- **Completion:** reaching the end. Items flagged `warmup: true` (from any step) plus the solved practice questions are enrolled in the warm-up.

## 3. Completing a topic

- A **lesson** is *complete* when its five steps are complete (above). Order is recommended, not enforced: any step can be opened from the path rail, but completion needs all five.
- A **topic** is *complete* when all its lessons are complete. It is **mastered** (§5) when its concept tags reach *solid*.
- The path rail shows each step as ○ not started, ◐ in progress, ● done, or ↷ skipped as known.

## 4. Links to practice and warm-ups

- Lesson files may define **new exercises** (`exercises[]`). The build merges them into the dataset's questions file under the topic's module (e.g. `W1.1` in lesson `W1`, module `window`). They are ordinary questions, still reachable from the practice list, the "similar question" button and the AI tutor.
- Warm-up items from lessons are stored as review entries keyed `lessonId:blockId` (e.g. `wf-01-what-is-a-window:p-where`) in the same `review` store. The warm-up renders them with the same predict/fill widgets. The existing intervals, due list and backfill logic are reused unchanged, and lesson items count as concept items for ordering.
- The **Today card** shows one suggestion, chosen in this order: (1) warm-up due → (2) the lesson step in progress → (3) the next recommended step of the current topic → (4) the first lesson of the next topic.

## 5. Skills per concept tag

Each lesson, step, task and exercise carries concept tags (`window`, `partition-by`, `rank`, …). For each tag, per dataset:

- **evidence**: first-try results on predict/fill/write/practice, and warm-up recalls (with date).
- **level**:
  - *new*: no evidence.
  - *learning*: some attempts.
  - *practised*: ≥ 2 first-try successes in practice or write.
  - *solid*: practised, plus ≥ 2 successful warm-up recalls on different days, at least 5 days apart.
  - *rusty*: solid, but the last recall failed, or nothing in 60 days.
- **Use:** shown as a small skills strip on the topic page ("PARTITION BY: practised"). The warm-up prefers rusty tags, and the tutor gets the levels as context. Levels are never shown as scores or percentages.

## 6. Beginners vs experienced users

- **First run:** one question, "How comfortable are you with SQL?" (New / Some / Comfortable). *New* starts at the first topic with the Today card in path mode. *Some* and *Comfortable* see the topic map and may start anywhere. Kennis's existing progress (`default_done`) sets the starting point automatically.
- **"I know this" (per lesson):** a button on the lesson header opens the `quickCheck`: 2–4 auto-checked items covering the objectives, at least one of them a `write`.
  - **Pass (all correct on the first try):** steps 1–3 are marked ↷ *skipped as known*, the learner goes straight to Practice, and the quick-check items count as first-try evidence.
  - **Fail:** a friendly "Let's take the scenic route": the learner starts at step 1 with the missed items highlighted. No penalty.
- **Topic placement:** "I know this topic" runs the quick checks of all its lessons in a row and skips the lessons that pass.

## 7. Accessibility

- Every visual has `alt` text describing the whole animation, plus a Step ▸ mode. With `prefers-reduced-motion`, visuals show their end state with numbered annotations.
- Predict choices and fill blanks are native inputs, reachable by keyboard (Tab between blanks, Enter to check). Results are announced in an `aria-live` region ("Correct: 3 rows").
- Result grids are real tables with header cells. Never rely on colour alone: partitions in visuals use colour **and** a label or pattern.
- Contrast ≥ 4.5:1 in both lofi themes. Text is resizable to 200% without breaking the editor.
- No time limits. Sky's movements pause on focus, typing and while a check runs (existing rule). Sky never carries information.

## 8. Voice and tone for writers

- **Warm and concise.** Talk to one person ("you"). One idea per paragraph. Prefer 60–100 words per text block.
- **Plain English first, term second:** "the set of rows a row can see, called the *window*". Define every term the first time it appears.
- **Show, then name.** Show the result before the rule where you can.
- **Tableau bridges only when they're accurate.** Say where the analogy breaks (e.g. FIXED LODs ignore dimension filters, windows don't).
- **Mistakes are normal.** Write "A common slip is…", never "Don't be silly". Wrong-answer feedback explains the thinking behind the wrong answer.
- **At work boxes are optional and short.** Use the Credit Portfolio, describe a real reporting task (concentration, migration, month-end), and never need domain knowledge to finish the lesson.
- **Original content only.** Write fresh examples on our datasets. Don't adapt course exercises, wording or datasets from other platforms.
- **Sky:** at most one line at the end of a lesson, on the path marker and in empty states. Playful, never explains SQL, never praises in a way that judges ("You're so smart"). Example: "Sky saved you a spot on the path."
- **Formatting:** T-SQL uppercase keywords, `dbo.` prefix, one clause per line, aliases with `AS`, explicit `ROUND` for displayed decimals, a deterministic ORDER BY whenever order matters.

## 9. Authoring workflow

1. Draft a lesson JSON from the outline (writer or agent).
2. Run `node concepts/learn/validate.js <file>`; it must pass with no errors.
3. A reviewer checks the objectives against the tasks, the misconception coverage, the tone and originality, then sets `review.status`.
4. The build merges `exercises[]` and publishes the lesson to `site/lessons/<topic>/`.

## Curriculum review and teaching priorities

Design for someone opening a database for the first time, whether they are a
high school student or an adult returning to study. A learner should be able
to pause for a day, return on a phone and understand the next action without
going back to the first screen.

- Begin with a human question. Let the learner inspect a few records, make a
  prediction and see why a table, relationship or new operation helps.
  Introduce the language for that idea after the learner has seen it.
- Change one thing at a time. With a nested query, run the inner question,
  inspect the result, then use that result in the outer question.
- Keep table and column names discoverable. Choosing a source is a skill.
  Remembering how Northwind spells a name is incidental.
- Repeat the important idea when it becomes useful. Move from a worked
  example to a guided change and then to writing from scratch. Keep help
  optional and nearby. Preserve independent Practice and Test out.
- Distinguish running a query, checking it and earning credit. A wrong answer
  should leave the work intact with a specific next action. Accept equivalent
  SQL unless the task explicitly requires a particular technique or layout.
- Check each transition with a plausible mistake, a valid alternative and a
  retry. On folded and unfolded phones check the keyboard, visible feedback,
  button spacing and where the next task starts. Include a return visit.

### Order of work from the curriculum audit

1. Restore trust in grading and retries. Start with the first query and
   Practice FQ1.3, FQ1.7, 8.4, CO4.2 and Games G1.7. Check other prompts
   for explicit constraints before expanding strict grading.
2. Repair prerequisites. Filtering 6.5 and 8.4 use COUNT before Summarising.
   Check corr-04-window-rewrite and cte-04-rank-and-filter against the timing
   of window instruction. Teach the dependency or move the task.
3. Extend guided practice where learners have to recall a new idea unaided.
   At review time, 11 of the first 20 tasks had inline coaching or examples
   and none of the next 178 did. Existing hints and previews still matter.
   Prioritize jumps in difficulty over adding the same panel everywhere.
4. Check transfer. Give learners a new business question with discoverable
   data, then ask what the result means. Track independent success separately
   from attempts and review mobile recovery across the full path.

### Learning continuity and cumulative writing

Phase 5 (#39) protects the path through a first example, an interrupted attempt
and an independent report. Verify that a phone learner can find Run and Continue,
resume an unfinished write after a retry, and distinguish exact thresholds and
ties using a second set of rows. Keep previous credit and normal previews intact.

For the next pilot, give the learner a reason to rebuild a familiar query.
Start with the same table and ask for one meaningful change. Run it, inspect
which rows or columns changed, then write a variation on another table without
starter SQL. For a nested calculation, get the inner answer working first,
then wrap it in the outer question. Keep optional examples close by and let
learners use typing aids. Measure independent reconstruction and explanation on
a later visit, including a changed question, before extending the pilot.
