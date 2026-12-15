# Mobile-friendly editor (Dec 14) — plan and status
Rule: help with typing, never with deciding. Lofi style (hand-drawn outlines via #lofi-wob, app fonts/tokens).

Module: src/editorkit.js (inlined by build.py at /*EDKIT*/), attached in setupEditor(): EditorKit.attach(cm, opts)
1. [x] SQL key bar (#keybar): fixed order, never context-filtered; cursor pad (drag = trackpad, tap halves = ‹ ›);
       symbols ( ) , . * = ' < > _ ; keywords; Format. Shown while editing on touch (setting keyBar auto|on|off).
       Positioned above the keyboard via visualViewport (--kbd var); runset also uses --kbd.
2. [x] Typing helpers (setting typeHelp, default on): auto-close ( [ ' with overtype + paired backspace; uppercase
       keywords after a space/punct (not in strings/comments/after . [ or AS).
3. [x] Format button: conservative formatter (EditorKit.format). Test: every solution query gives same result
       before/after formatting, and format is idempotent (test/editorkit_fmt.js, node + engine).
4. [x] Editor help setting edHelp: strict (no suggestions) | names (tables/columns only, default) | full.
5. [x] Bracket outline (setting scopeOutline, default on): cursor next to ( or ), or on a CTE name -> hand-drawn
       outline around the group, depth tints, label ("subquery in WHERE", "CTE x", "inside COUNT", "window OVER").
6. [x] Fold-aware: touch + >760px keeps two-pane layout; chalkboard hidden on touch; key bar on.
7. [x] Tests: test/editorkit.py (phone 390, Fold open 840x760, desktop), all old suites; publish; screenshots.
Next ideas offered (not approved yet): run selection, alias tracking, kinder errors, result diff, lint notes,
step-through, attempt history, table peek.

Status Dec 14: all built, tests pass (test/editorkit.py, test/editorkit_fmt.js + all suites). Published.
Notes: strip Format button hidden on touch/≤760px (key bar has Format). Full mode offers keywords after 'FROM t'.

## Round 2 (Dec 14 pm): smarter suggestions + flick
1. [x] Scope-aware suggestions: queryBlocks(text, ci) -> own text of each query level around the cursor (innermost
       first; nested subquery bodies blanked). Local level's tables/CTEs/derived tables first, outer levels next
       (labelled "outer"), fallback to all columns when the level has no FROM yet. Dot lookups use the chain too.
2. [x] Phone: suggestions shown as chips on a top row of the key bar (no CodeMirror popup while the bar is up).
3. [x] Flick: drag a key or chip upward and let go -> it flies into the editor at the cursor (reduced motion: plain insert).
4. [x] Tests: test/suggest_scope.py (cases), editorkit.py additions; all suites; publish.

## Round 3 (Dec 14 eve): snap to keyboard
When the page can see the keyboard (own page / home-screen app: visualViewport shrinks), the editor card becomes a
fixed panel exactly filling the visible area: room strip, code (flex), two-row bar sitting on the keyboard; a Run key
appears. Inside the Claude app frame the keyboard is invisible to the page -> today's layout stays. Test by shrinking
the viewport while focused (test/kbsnap.py).

## Round 4 (Dec 14 eve): three editor upgrades
1. [x] Run selection: Run runs only the highlighted text (button says "Run selection"); bracket outline tag gets
       "▶ run this part" for subqueries/CTE bodies; correlated parts explain why they can't run alone.
2. [x] Alias tracking: cursor on an alias -> its definition and every use marked, pill "o = Orders".
3. [x] What's different on a failed Check: your rows vs expected, column count, a few missing/extra rows
       (expected output is already visible in its tab, so no answer leak; never the solution query).
4. [x] Tests (test/editor3.py) + all suites + app build; publish; roadmap.
