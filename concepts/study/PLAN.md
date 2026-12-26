# The study

Direction agreed 2026-12-26. Replaces Sky's room and its keepsakes. Picture: `the-study-concept.png`; drawing: `room_sketch.py`.

## Grown-up lofi (applies to the whole app)
Learners are adults, 18 to 65. Lofi is a style for them: late evening, lamp light, rain on the window, a record on, work that absorbs you.
Test for anything new: **would an analyst of 45 be happy to have this open on the train, and would it still be worth opening in week six?**

| Do | Don't |
|---|---|
| Real objects from a working desk: lamp, laptop, mug, radio, notebook, files | Toys, hearts, faces on things, candy colors |
| Fine, slightly uneven ink lines (1.4 to 1.8 px in art; 1.6 px on cards), light and shade | Thick sticker outlines on everything |
| Sky as company: asleep on the rug, looks up, stretches | Sky narrating, asking for help, speaking in quotes |
| Plain, direct sentences to a capable adult | "little", "yay", "woof", baby talk, praise for small things |
| Reward = something found out or something made | Collectibles, stickers, badges, points |
| Work words: finding, case, review, file, recommendation | Clue-hunting costume, detective hats, magnifying glasses |
Warmth stays: kind about mistakes, no guilt, no streaks. Seasons stay, quieter (a string of lights, snow outside). Everything useful works with the room switched off.

## What it is
1. **Case**: a real oddity in the data, five findings and a conclusion. One finding opens a day, counted from the day the learner starts (never tied to weekdays). Findings that are open wait for ever. Adults decide: a quiet "Open the next one now" is always there.
2. **Case file**: when closed, one page: what the data shows, what it can't show, my recommendation (chosen or edited by the learner), my queries. "Copy as a summary" (plain text). It goes on the shelf.
3. **Second pair of eyes** (review): someone's query runs but is wrong. The learner FIRST writes the corrected query, THEN picks how they'd explain it. Never show the choices before the fix is right: they give it away.
4. **The room**: tall, made for a phone; one picture. Board = the case, shelf = files, laptop = reviews. Time of day and weather change; nothing decays or nags. Every place is also a normal labeled button below the picture.

## Data
`concepts/study/cases.json`: {"cases":[{id, title, about (one line), order (n), opening (2 sentences), findings:[5 x {id, title (question), board (max 14 chars, what is pinned), why (one line), levels:{first,basic,groups,deep}, finding (one sentence, true), factCheck:[{sql,expect}]}],
 conclusion:{ask, options:[{text, right, why}], shows:[3 sentences], cannot:[1-2 sentences], recommendations:[3 x {text, note}]}}]}
A level is exactly what `concepts/daily/README.md` describes (ask, solution, needs, hint, minutes, optional list). `first` always has a list whose rows answer the question and are never shown before solving.
`concepts/study/reviews.json`: {"reviews":[{id, topic (skill id), who (role, no name), wants, sql (runs, wrong), result (what they see), solution, needs:[skill ids], options:[3 x {text, right, why}], after (one line)}]}
Storage: `nwlab.study` = {case:{id:{started, open:[iso...], done:{findingId:{level,state,at,sql}}, verdict, rec, closed}}, reviews:{id:{at,state}}, off:bool}; in Backup/Restore, Start over and the key lists. `nwlab.room` stays in old backups, unread.

## Built (2026-12-26, `src/study.js`)
- [x] #study, case flow, conclusion, case file, reviews, Home card and band, room switch, storage, room retired.
- "Open the next one now" adds a finding without taking tomorrow's.
- Room off (or Classic theme): Home shows a plain "The study" link, so there is still a way in.
