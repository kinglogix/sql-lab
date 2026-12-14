# Learn UI: natural-flow tests (for persona agents)

Run each test against the build at 1440x900 and 390x844, in day and night. The persona only gets the goal, never instructions about the UI. Log every hesitation over 3s, every wrong tap, and every time they say "where do I…".
Pass bar for every test: no dead ends, Back always returns to where they came from, and the primary next action is visible without scrolling.

## 1. Beginner, first visit ("I want to learn SQL, I know nothing")
- **Expected path:** Home, then Today "Where should I start?", then 2-minute check (5 items), then the result "Start at Filtering". The Path shows Sky at that stop. The persona continues into Lesson 1, Understand, then See it (presses Run), then Try it, then Practice (1 question), then sees "Lesson done".
- **Success:** they start the check within 10s of landing. They never open Practice cold from the nav. They finish one full lesson in 15 minutes or less. They can say which step comes next. The coach line appears once and then never again.
- **Fail signals:** they press "Practice" in the nav first and stall in an empty editor. They read Sky as part of the lesson content. The stepper labels confuse them ("Remember?").

## 2. Kennis, daily return mid-topic (desktop, ~20 min)
- **Setup:** Window functions, Lesson 2, Understand done, 2 warm-ups due.
- **Expected path:** Today shows warm-ups first ("Then: PARTITION BY · See it"). He does the warm-ups and the card switches to "Continue: See it". He goes See it, then Try it, then Practice (2 questions in the workspace with "← Back to lesson"). The lesson is done, and Today shows "Start lesson 3".
- **Success:** he never uses the Path or the rail to work out what's next. He gets from Home to the right step in 1 click. Moving between the reader and the workspace never loses his place. The Tableau callout is rated useful, not patronising.

## 3. Phone user with 5 minutes (390px, one thumb)
- **Expected path:** Home, then Today's primary button, which goes straight to the current step. They use only the sticky bar (Next / Run / Check) and leave mid-Try-it.
- **Success:** every action is reachable in the bottom 40% of the screen. Leaving and coming back puts them on the same item with their typed answers kept. The phone visual is readable without zoom. Nothing scrolls sideways except code.
- **Fail signals:** the sticky bar covers content they need, such as the last table row or hints. The bottom nav and the sticky bar are confused with each other.

## 4. Skipper ("I already know GROUP BY and joins, I want window functions")
- **Expected path:** Path (nav), then tap the Window functions stop, then the panel offers "Test out" or "Continue lesson 1". Alternatively, they open a lesson and jump straight to Try it or Practice using the stepper or the rail.
- **Success:** no stop or step is locked. Testing out of a topic takes 3 questions or fewer and marks it done on the Path. Skipped earlier topics show as hollow, not failed, and Today then recommends the next unfinished stop after the one they chose, not "go back to Filtering".
- **Fail signals:** any modal blocking a skip, or any "Are you sure?" nag. The Today card keeps pulling them back to the start.

## 5. Returning after 2 weeks
- **Setup:** last activity 15 days ago, mid-lesson 3, with 6 warm-ups overdue.
- **Expected path:** Today shows "Welcome back. A 3-minute refresher": at most 3 warm-ups, prioritising things learned just before the break, rather than the full overdue pile. Then "Pick up: Running totals · Try it", with a quiet option to "Re-read Understand first".
- **Success:** they feel oriented in 1 screen (they can say what topic they were on). The overdue pile is not shown as a guilt number. Sky's room is the same, with no "you were gone!" message.

## 6. Cross-checks (any persona)
- Find the Tables or Notes reference while in a lesson. Expected: header buttons on desktop, Reference tab on phone, with the lesson still open behind.
- Ask the tutor about the example. Expected: the Tutor panel opens with the example SQL as context, and the reader stays put.
- Switch the dataset to Credit Portfolio mid-lesson. Expected: the lesson keeps using Northwind, with a one-line note in the See it step. It does not break.
- Night mode at 11pm. Expected: the reader is calm, with no bright panels. The partition colours remain distinguishable.
