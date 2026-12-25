# Practice place, sandbox, and a Reference you can play with

Decided 2026-12-24 (Kennis's ideas). Practice stands apart from the Path: pick anything, nothing locked, and it never moves the Path.

- [x] **Practice front page** (`#drill`, `src/practice.js`): carry on, Surprise me (only topics already learned or practised), Sandbox, topics.
  Every question belongs to exactly one topic. A harder topic says what it builds on and links to the lessons.
  A solved question counts everywhere, because lessons and Practice share questions.
- [x] **Sandbox** (`#sandbox`): blank editor, Run, no checking. Tables with five sample rows, kept queries, ideas to try. The data is read-only.
- [x] **Look it up** (Reference, `src/lookup.js`): 24 words found by plain or spreadsheet names (sort, pivot, vlookup). Tap a line to see what it does,
  play its picture, open it in the sandbox. Every example runs in the test.
- [x] **Bracket label anywhere inside** a subquery, named step or OVER ( ), drawn quietly; tap the label to open its entry. It describes what is already written, never what to write.
- [x] Both worlds.

The Practice tab goes to the front page, unless a warm-up or a lesson's own practice is under way. Test: `test/practice_place.py`.
