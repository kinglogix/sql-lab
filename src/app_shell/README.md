# SQL Lab: app version

This is SQL Lab as its own app: the same lessons, practice, Sky and seasonal rooms as in Claude, with everything
bundled. It runs with no internet, can be installed like an app, and on phones the key rows snap right onto the
keyboard.

What's different from the Claude version:
- **No AI tutor yet.** The tutor borrows Claude, which only works inside the Claude app. A tutor for the app version
  needs a small server with an Anthropic API key (planned).
- **Progress is saved per address.** Your progress in Claude doesn't appear here automatically. To bring it over,
  open **Settings → Backup** in the Claude version, copy the text, then paste it in **Settings → Backup → Restore** here.

---

## 1. Run it on your computer

1. Install **Python 3** if you don't have it (free: https://www.python.org/downloads/). On Windows, tick
   "Add python.exe to PATH" during setup.
2. Unzip this folder somewhere you'll keep it (e.g. Documents).
3. Double-click:
   - **Windows:** `Start SQL Lab.bat`
   - **Mac:** `Start SQL Lab.command` (the first time, right-click → Open, because it isn't from the App Store)
4. SQL Lab opens in its own window. Keep the small black window open while you use it; close it to stop.

**Make it a real app on your computer:** with SQL Lab open in Chrome or Edge, use the install icon in the address bar
(or menu → *Install SQL Lab*). It then gets a Start-menu / Dock icon. The launcher still needs to be running.

## 2. Put it on your phone (needs a web address)

Phones install apps from a web address, so the `app` folder needs a home on the internet. The free and simple way
is GitHub Pages:

1. Create a free account at https://github.com and a new repository, e.g. `sql-lab` (Public).
2. In the repository, choose **Add file → Upload files**, and drag in **everything inside the `app` folder**
   (not the folder itself: `index.html` must be at the top). Click **Commit changes**.
3. Go to **Settings → Pages**, under *Build and deployment* pick **Deploy from a branch**, branch **main**, folder
   **/ (root)**, then **Save**.
4. After a minute your app is at `https://<your-name>.github.io/sql-lab/`.
5. On your phone, open that address in **Chrome**, then menu (⋮) → **Add to Home screen / Install app**.
   It opens full-screen with the [Sky] icon, works offline, and the key rows sit right on your keyboard.
   On iPhone: open it in Safari → Share → **Add to Home Screen**.

To update later: upload the new files over the old ones; the installed app picks up the update on its next open.

## 3. Share it with a friend

- **Easiest:** once step 2 is done, just send them the address. They open it in Chrome and choose *Add to Home screen*.
  On first open Sky asks their name, and their progress is saved on their own phone, separate from yours.
- **Or** send them this zip; they follow step 1 on their own computer.

## What's inside

- `app/`: the app itself (open source parts are in `app/vendor/`)
- `start.py`, `Start SQL Lab.*`: the launcher for running it on your computer

Credits: SQL engine [sql.js](https://github.com/sql-js/sql.js) (MIT), editor [CodeMirror 5](https://codemirror.net/5/)
(MIT), fonts Fredoka, Hanken Grotesk and JetBrains Mono (SIL Open Font License, via Fontsource), Northwind sample
database (Microsoft sql-server-samples, MIT).
