# Folds and turned phones

Asked for by Kennis, 2026-12-24. Checked on twelve shapes in `test/screen_shapes.py`.

- **Side by side** (`setDuo` in `src/app.html`, class `.duo`): touch screens 761 to 1100 px wide that are about square or wider (width / height at least .85).
  Question left, code and results right. While typing: question left with Check under it, code right, keys along the bottom.
  The sandbox puts the query left, results and tables right.
- It follows the phone when it is turned, and never the keyboard.
- **Little height while typing** (`.kbshort`, `.kbtiny` in `src/editorkit.js`): the room steps aside and the two key rows share a line.
- **Lessons** on short, wide screens: Next sits at the end of the step, so it never covers a picture's Step button.
- Held tall, everything stays stacked as before.
