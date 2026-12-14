# SQL Lab: Learn IA (concept)

## Words (used the same way everywhere)
- **Path**: the course map. The recommended order of **topics** (Filtering … Window functions … Challenges). Replaces the word "Lessons" in the nav.
- **Topic**: one stop on the Path. **Lesson**: one of the roughly 6 parts of a topic. **Step**: one of five stages of a lesson. A topic without learn content yet is a "Practice" stop.
- **Steps:** Understand → See it → Try it → Practice → Remember. They are always in this order and always use these labels, on Today, in the rail, in the stepper and on the Path panel.
- **Practice**: the existing editor workspace for write-from-scratch questions. **Warm-up**: a Remember item that comes due.
Why: one noun per level means nobody has to guess.

## Top-level nav
- Desktop header: adds a quiet **Home · Path · Practice** text nav next to the brand. Notes, Tables and Tutor stay as tools on the right.
- Phone bottom bar: Home, **Path** (was Lessons), Practice, Reference, Tutor.

The views are Home, Path, the lesson reader (which sits under Path) and Practice. The reader marks **Path** as active: you get to it from the Path, and "← Path" always takes you back. Practice is still where any question is written. From a lesson, Practice opens filtered to its questions with a "← Back to lesson" crumb.

## How Learn and Practice relate
Learn wraps Practice; it does not replace it. Each lesson's **Practice** step is 2–3 of the existing questions, opened in the normal workspace. The finished questions then join the warm-up queue (**Remember**). Topics with no learn content still show on the Path as "Practice" stops and open the existing question list. Why: the 69 questions, solutions and warm-ups keep working; Learn is a layer, not a second app.

## Today card: one next step, always
Only one primary button. The order of priority:
1. **First visit**: "Where should I start?" with **2-minute check** as the primary button. "Start at the beginning" and "Browse the Path" are secondary links.
2. **Warm-ups due** (more than 0): "2 warm-ups · ~3 min", then a line "Then: PARTITION BY · See it". Remember comes before new material.
3. **Mid-lesson** (mocked): step kicker, lesson title, step chips, **Continue: See it →**, "Open the Path" link, footer line for upcoming warm-ups.
4. **Lesson finished**: Sky stretches in the room band; **Start lesson 3 →**.
5. **Topic finished**: Sky walks to the next stop on the mini path; **Start CTEs →** with a quieter "Test out instead".
6. **Back after 14+ days**: "Welcome back. A 3-minute refresher of what you learned", then the step you stopped at.
Why: one place answers "what now?", and the button names the step.

## Home
Greeting and room band stay. **Today** stays. The long **Lessons** list is removed and replaced by a **Your path** card: a mini trail with the last 3 finished stops, the current stop and the next one, Sky at the current stop, and "See the whole Path →". Datasets and Study tools stay. Why: one action plus one sense of place, instead of a 53-row list.

## Path (course map)
- Desktop, left: a hand-inked **winding trail** in two rows, like a board game. Done stops are sage with a check; the current stop has a terracotta ring, lesson progress (2/6) and Sky beside it; not-started stops are hollow, "soon" stops dashed. The trail ends at a small **house** whose window is lit by lamp light at night. That is the seed of "Sky's journey home", told with no words.
- Right: the **topic panel** for the selected stop (current by default). Lessons with 4 step pips each, the primary "Continue lesson 2 →" button, **"Already know this? Test out"** (3 mixed questions, which mark the topic done) and "Practice questions".
- Phone: a vertical list. Finished topics collapse into "5 topics done · Show"; the current topic is expanded inline so Continue is visible without scrolling.
- Nothing is locked; the trail alone shows the recommended order.

## Lesson reader
- **Desktop.** The existing rail slot shows the **topic outline**: "← Path", lessons 1–6, the current one expanded into steps, and a "Test out" note. The centre is a reading column (780px max) with a breadcrumb (Path / Topic / Lesson n of 6), a **5-part stepper** (Remember is drawn dashed and labelled "in 2 days"), then one card per step. The **footer is sticky** ("← previous" … "Next: See it →"), so the next action never scrolls away.
- **Understand** (~2 min): a 2–3 sentence explainer, an **animated visual** (rows slide into partitions, with Replay; static under reduced motion), the key line highlighted, and an **"If you know Tableau" callout**.
- **See it**: the worked example in the real editor look with Run/Reset, a result grid banded by partition, and one annotation with a suggestion ("delete the PARTITION BY line and run again"). It is not graded.
- **Try it**: 3 short items that mix **predict-the-output** (type rn values) and **fill-a-clause**. Hints fade: 2 hints on item 1, 1 on item 2, none on item 3. Check works the same way as the existing Check answer feedback.
- **Practice** hands off to the workspace (see above). **Remember** happens on its own through warm-ups. Nothing to click.
- **Completion**: a step is done on Next (Understand, See it) or when checked (Try it); a lesson when its practice questions are solved. Done steps turn sage.
- Open navigation: any stepper segment or rail item is clickable.

## Sky
She appears only at moments: in the room band (as now), as the **marker on the Path** and the Home mini trail, in a short **lesson-done** beat (a stretch or hop, about 1s, with no speech bubble), walking to the next stop when a topic is done, and in empty states ("No warm-ups due", shown with her napping). She never explains SQL and appears at most once per screen; she stays out of the reader (her editor nook remains in Practice).

## Phone and Fold
- Phone (≤760px): the rail is hidden. The reader top shows "← Window functions · Lesson 2 of 6" and a compact stepper that labels only the current step. A **sticky action bar** above the bottom nav holds "Next: …" (on See it it adds Run; on Try it it becomes Check). It sits where Practice's Run/Check does, so the thumb habit carries over. The visual switches to portrait.
- Fold unfolded (~700–880px): desktop layout, rail collapsed behind ☰. Folded behaves like the phone.

## First visit (beginners)
1. Today offers the 2-minute check: 5 quick predict-the-output items, no editor.
2. Result: "Start at Joins". Sky trots to that stop; earlier stops stay hollow, not locked.
3. The first lesson opens at Understand with a one-time coach line under the stepper: "Five small steps. Skip any."
Kennis never sees this: existing progress marks stops done on migration.

## Removed or merged
- The Home **Lessons** list becomes the Path card plus the Path page.
- The phone tab **"Lessons"** is renamed **"Path"**.
- The header progress bar ("0 of 69 solved") shows only in Practice. Topic progress lives on the Path.
- No separate "Learn" tab. The practice rail keeps its list and gains a "Lesson 2 →" link where a lesson exists.
