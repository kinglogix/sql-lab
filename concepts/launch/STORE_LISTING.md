# Store listing (App Store and Google Play)

Draft for the owner to approve. Every claim must be true of the build being submitted.

## Text

**App name (limit 30):** `SQL Lab`

**Apple subtitle (30):** `Learn SQL by writing it`

**Apple promotional text (170):**
`Learn SQL by writing it. Right on your phone. Turn what you already know from Excel into SQL: sorting, filters, pivot tables and lookups.`

**Google Play short description (80):**
`Learn SQL by writing it. Right on your phone. Start from what you know in Excel.`

**Apple keywords (100):** `sql,learn sql,sql server,t-sql,database,query,joins,pivot,spreadsheet,data analyst,practice`

**What's new (first release, 500):**
`First release. Write real SQL on your phone, with 58 lessons, 333 practice questions in two worlds, spreadsheet comparisons, a sandbox and a searchable reference. Sky the corgi keeps you company.`

**Category:** Education.

### Full description (both stores, limit 4000)

Learn SQL by writing it. Right on your phone.

Already sort, filter and build pivot tables in Excel? That is a head start. SQL Lab shows the spreadsheet move you
know, then the SQL that does the same job: Sort becomes ORDER BY, a pivot table becomes GROUP BY, a lookup becomes
JOIN. It also says where the two differ. Then you write the query yourself.

WRITE REAL QUERIES
Run your SQL on a database inside the app and check your answer. A key bar puts SQL words, symbols and names one tap
away. It helps you type. It does not fill in the answer for you.

START FROM ZERO, OR FIND YOUR SPOT
New to SQL? Start with a café's stock shelf and count it. Used SQL before? A few quick cards find where to begin.

57 LESSONS
From your first query through filtering, totals, joins, dates, text, CASE, subqueries and CTEs to window functions and
checking your own numbers. Seven of them are optional extras.

333 PRACTICE QUESTIONS IN TWO WORLDS
209 about a small food-import company and 120 about a cozy arena game. There is also a sandbox for your own queries.

LOOK IT UP
Search a plain word such as "pivot", "sort" or "average" and find the SQL for it.

A CALM STUDY ROOM
Sky the corgi keeps you company. No ads and no account. Works offline.

SQL Lab teaches SQL in the style of Microsoft SQL Server (T-SQL). Queries run on SQLite inside the app, set up to
behave like SQL Server; a few things differ, and they are listed on the About page.

SQL Lab is an independent app. It is not affiliated with or endorsed by Microsoft. Microsoft, Excel and SQL Server
are trademarks of Microsoft.

## Screenshots

`python3 concepts/launch/shots.py` makes them from the built app. No personal name appears.
1. `1-write` query with the key bar. 2. `2-excel` pivot table to GROUP BY. 3. `3-correct` a correct answer with Sky.
4. `4-shelf` the opening. 5. `5-path` what you can do. 6. `6-reference` searching "pivot". 7. `7-fold` open Fold.

- `shots/`: phones 1080 x 2340 (fold 2208 x 2340).
- `shots/play/`: phones 1080 x 2160 (fold 2208 x 2260). Google Play limits the long side to twice the short side
  (per [AppTweak's guide](https://www.apptweak.com/en/aso-blog/app-screenshot-icon-video-guidelines-ios-gp?lang=en-US)),
  so use these for Play.
- **Apple:** it accepts only set sizes per device. Its page could not be opened while drafting; check the required
  iPhone size in App Store Connect and change the size in `shots.py`. iPad shots are also needed if iPad is offered.

## How the claims were checked (December 25, 2026)

| Claim | Check |
|---|---|
| 333 questions (209 + 120) | counted `exercises` in `site/questions.json` and `site/datasets/games/questions.json` |
| 58 lessons | counted the lessons listed in `site/learn/index.json` (the opening chapter is extra) |
| Two worlds | `site/datasets.json` |
| Spreadsheet comparisons (ten lessons) | counted `"type": "sheet"` blocks in `site/learn/*.json` |
| "pivot" finds GROUP BY | screenshot 6, from the built app |
| No ads, no account, nothing sent | read the source: the app fetches only its own files; no analytics code |
| Works offline | the app build has a service worker. **Re-test in airplane mode on the native package** |
| No purchase | `src/unlock.js` has `enabled:false`. Do not mention a price until it is switched on |

## Privacy forms

Based on the web app build. There is no native package in this check: re-check for plugins or SDKs added by it.

**Apple, App Privacy:** "Data Not Collected". No tracking. Name (optional nickname), level, tools used, progress and
queries stay on the device. The feedback sheet only opens the share menu or copies text; the person chooses whether
to send it. If you then receive feedback by email, you hold that email and address, so say so in the policy.

**Google Play, Data safety:** collects data: **No**. Shares data: **No** (the share menu is started by the person).
Account creation: none, so no account-deletion link. Ads: no. Encryption in transit and data-deletion questions do
not apply when nothing is collected. The privacy policy link is still required.

**Age rating:** no user-to-user content, chat, ads, purchases, violence or gambling. Answer the questionnaire for the
build submitted.

## Still needed from the owner

1. Support email address (and a support web page for Apple).
2. Public developer name (legal name or company; "Biscuit & Bracket" may need a registered business).
3. Price, or free.
4. Apple Developer and Google Play Console accounts.
5. A public privacy policy link (`src/privacy.html`, hosted). Consider adding the support email to it.
6. Trademark search for "SQL Lab" and "Biscuit & Bracket", and the domain.
