# Worlds: plan

Idea: a **world** is a themed dataset. Lessons stay on Northwind (one set of explanations, one set of visuals). Practice, quick cards and the daily warm-up follow the learner's world. Progress follows the **skill**, not the world. Today: Northwind (food import), Credit (archiving). Pilot: Starfall Arena (`games`, branch `claude/world-games`, 12 questions).

## How a world plugs in
`site/datasets/<id>/` holds:
- `data.json`: the tables (same shape as `nw.json`).
- `questions.json`: exercises, each with `tsql` reference solution, and **`skills`**: 1-3 ids from `concepts/worlds/skills.json`, primary first. The skill tags live in the question, so a new world is self-describing.
- `cards.json` (optional): `sqllab-cards/1` cards, each with a `skills` list and a `stop` (`predict`/`bug`/`which`/`words`/`recall` on this world's tables). Dealt by skill, 5 at a time.
- an entry in `site/datasets.json` plus `title`, `tagline`, `emoji/art`, and a one-line flavour ("What are you into?" card).
A world is "ready" when every skill in the Path has at least 3 questions (see `coverage.md`). Until then it shows as "growing" and falls back to Northwind for uncovered skills.

## Progress follows the skill
- `skills.json` is the single list; each skill sits on a Path stop and has prereqs.
- A **question** counts toward a skill when it is solved (checked right) in any world. A skill is **practised** at 3 solved questions tagged with it (any position in the tag list; primary counts the same), from any worlds combined. **Fluent** at 5, or when review cards for it are "got it" twice.
- Store: `nwlab.skills` = `{ skillId: { solved: [questionKeys "world:id"], cards: n } }`, global (not per-dataset). Rebuilt from each world's existing `progress` map, so nobody loses history; no migration.
- Stops finish from skills (a stop is done when its skills are practised), replacing question-by-question ticks. The Path, Home and warm-up read "skills practised: 12 of 49".
- Warm-up and cards pick the weakest skill first, then the learner's world's items for it; if the world has none, Northwind's.

## Build steps (small, each shippable; Kennis approves the mockup first: https://claude.ai/artifact/V8cvCYaEq5mzktWFQ85sD5)
1. **Data**: add `skills` to every Northwind question and card from `skill_tags.json` (script, no hand edits); add `skills` to Starfall questions; test that every id exists and prereqs are ordered.
2. **Skill store**: compute `skills` state from progress in all worlds; unit test (3 solves in two worlds = practised).
3. **Path/Home**: show skills practised per stop; stop done = its skills practised (keep old tick as fallback).
4. **World switcher** (header chip, bottom sheet on phones): changes `dataset`; lessons keep Northwind with a "practise this in <world>" button.
5. **First run "What are you into?"**: 3-4 world cards, Northwind pre-chosen; skip allowed; stored as `world`.
6. **Settings "Your worlds"**: list, per-world skills practised, add/remove, reset a world's progress.
7. **Warm-up and cards by skill** from the chosen world (cards for the 5 foundation stops are new work, see `coverage.md`).
8. **Fill Starfall Arena** to the coverage target, then test (tester role, phone + desktop), then ship with `tag_skills.py` run in CI.

## Status (branch claude/worlds, awaiting Kennis's screenshots review; not merged)
Built: steps 4, 5 and the Path part of 3 (user-facing "world", header chip + phone sheet, first-run "What are you into?", Settings "Your worlds", lessons stay on Northwind with a gentle note, `src/skills.js`: a skill is practised at 2 solved questions with that primary skill in any world; Path stop card shows "Skills practised x of y"). Skill state is worked out from each world's progress (nothing new stored). Not done: warm-up/cards by skill (7), per-world reset in Settings (6), filling Starfall Arena (8). Tests: `test/worlds.py`. Screenshots: /tmp/worlds/.
