#!/usr/bin/env python3
"""Builds site/datasets/games/questions.json for Starfall Arena.
Run from repo root:  python3 concepts/worlds/games/build_questions.py
Then verify:         node concepts/worlds/games/verify.js
Each new question: (lesson, short, prompt, hint, note, tags, tsql[, difficulty]); 'check' is filled in by verify.js
(row counts and first row from the real engine). Old hand-written questions are kept in KEEP below (text unchanged).
"""
import json, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
QP = os.path.join(ROOT, 'site', 'datasets', 'games', 'questions.json')
SRC = json.load(open(QP))

LESSONS = [
 ('G1', 'g_first', 'First queries', "**Starting out.** `SELECT` picks columns, `FROM` names the table, `ORDER BY` sorts and `TOP n` keeps the first few rows. The tables: `Players`, `Characters`, `Seasons`, `Matches`, `MatchPlayers` (one row per player in a match, six per match), `Items`, `Purchases`, `Friendships`.\n- IDs start in different ranges on purpose: PlayerID 1001+, MatchID 5001+, ItemID 301+, PurchaseID 9001+.\n- Dates are text like `'2026-03-08'`; `PlayedAt` also has a time.\n```sql\nSELECT Name, Role\nFROM dbo.Characters\nORDER BY Name;\n```"),
 ('G2', 'g_first', 'Filtering the arena', "**WHERE keeps the rows that pass.** Combine tests with AND / OR (brackets say which goes first), use IN for a short list, LIKE with `%` for patterns, BETWEEN for ranges, and `IS NULL` for empty values.\n- Text goes in single quotes and must be spelled exactly: `'Ranked'`, `'Glasswater Docks'`.\n- Some columns are empty on purpose: Country, Tier, RefundedAt, and CharacterID on items that belong to everyone.\n```sql\nSELECT Handle\nFROM dbo.Players\nWHERE Country = 'US' AND Tier = 'Gold';\n```"),
 ('G3', 'g_basics', 'Making new columns', "**Change what you see without changing the table.** Maths in the SELECT list builds a new column; `ISNULL` and `NULLIF` handle empty values and zeros; `YEAR`, `MONTH` and `DATEDIFF` work on dates; `LEN`, `UPPER` and `SUBSTRING` work on text.\n- Whole numbers divide as whole numbers: `7 / 2` is 3. Multiply by `1.0` to keep decimals.\n```sql\nSELECT Name, PriceGems * 0.5 AS half_price\nFROM dbo.Items;\n```"),
 ('G4', 'g_basics', 'Summing up the season', "**Aggregates squash many rows into one number.** `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`; `GROUP BY` gives one result per group; `HAVING` filters the groups afterwards (WHERE filters rows before).\n- `COUNT(*)` counts rows; `COUNT(Col)` skips NULLs; `COUNT(DISTINCT Col)` counts different values.\n- `AVG` of a whole-number column can round down: use `AVG(1.0 * Col)`.\n```sql\nSELECT Mode, COUNT(*) AS matches\nFROM dbo.Matches\nGROUP BY Mode;\n```"),
 ('G5', 'g_joins', 'Joining the roster and shop', "**Keys to know.** `Items.CharacterID` points at `Characters`; `MatchPlayers` links `Matches` and `Players` (a many-to-many); `Purchases` links `Players` and `Items`; `Friendships.PlayerID` and `FriendID` both point at `Players`, each pair stored once with the smaller ID first.\n- INNER JOIN keeps only matching rows; LEFT JOIN keeps every row from the left table.\n- Anti-join: LEFT JOIN, then `WHERE right.key IS NULL`.\n- To use one table twice, give it two aliases.\n- A match has six player rows, so joins that go through `MatchPlayers` multiply rows. Count `DISTINCT` when you want matches or players."),
 ('G6', 'g_analysis', 'Sorting things into groups', "**CASE turns a rule into a column.** The first WHEN that is true wins; ELSE catches the rest. Use it in SELECT for labels, in ORDER BY for a custom order, and inside SUM or COUNT to tally by condition.\n```sql\nSELECT\n    SUM(CASE WHEN Mode = 'Ranked' THEN 1 ELSE 0 END) AS ranked\nFROM dbo.Matches;\n```"),
 ('G7', 'g_analysis', 'Questions inside questions', "**A subquery is a query in brackets.** It can give a list (`IN`), one value (compare it or show it beside every row), a small table (in `FROM`, needs an alias), or a yes/no (`EXISTS`, `NOT EXISTS`).\n- A scalar subquery must return exactly one value.\n- `NOT IN` goes quiet if the list contains a NULL; `NOT EXISTS` doesn't."),
 ('G8', 'g_analysis', 'Comparing with your own group', "**Correlated subqueries** look back at the outer row. The inner query runs once per outer row, using that row's value (give both tables aliases so you can tell them apart).\n- \"Above the average for their own group\" and \"the latest row for each group\" are the two classic uses."),
 ('G9', 'g_analysis', 'Naming your steps', "**A CTE (`WITH name AS (...)`) names a step** so the main query reads top to bottom. Chain several by separating them with commas; later ones can use earlier ones.\n```sql\nWITH per_mode AS (\n    SELECT Mode, COUNT(*) AS matches\n    FROM dbo.Matches\n    GROUP BY Mode\n)\nSELECT * FROM per_mode;\n```"),
 ('G10', 'g_windows', 'Windows on the leaderboard', "**Window functions keep every row** and add a calculation beside it. `OVER (PARTITION BY ... ORDER BY ...)` says which rows to look at.\n- `ROW_NUMBER` numbers rows; `RANK` and `DENSE_RANK` share a number on ties.\n- `SUM(...) OVER (ORDER BY ... ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)` is a running total.\n- `LAG` / `LEAD` read the previous / next row.\n- To filter on a window result (like \"top 2 per group\"), compute it in a CTE first."),
 ('G11', 'g_windows', 'Arena challenges', "**Mix and match.** These use several skills at once: join, group, CTE, window. Break each one into steps and name them."),
]

def O(i):  # old question by index
    return SRC['exercises'][i]

# (lesson, short, prompt, hint, note, [tags], tsql, difficulty)
N = []
def Q(lesson, short, prompt, hint, note, tags, tsql, diff=1):
    N.append(dict(lesson=lesson, short=short, prompt=prompt, hint=hint, note=note, tags=tags, tsql=tsql.strip(), diff=diff))

# ---------------- G1 first-query ----------------
Q('G1','Names and roles',
  "Show every character's name and role. Return: Name, Role.",
  "List the two column names after SELECT, separated by a comma.",
  "SELECT picks the columns; FROM says which table. Anything you leave out of the list stays out of the result.",
  ['select-columns'],
  "SELECT Name, Role\nFROM dbo.Characters;")
Q('G1','The seasons table',
  "Take a look at everything in dbo.Seasons. Return: every column, every row.",
  "A star * means all columns.",
  "SELECT * is great for a first look at a table. Once you know what you need, list the columns by name instead.",
  ['select-columns'],
  "SELECT *\nFROM dbo.Seasons;")
Q('G1','Friendlier column names',
  "List the Rare items with friendlier column names. Return: item (the Name), price_gems (the PriceGems), rarity (the Rarity), for every Rare item.",
  "AS gives a column a new name in the result.",
  "AS renames a column only in the result; the table is untouched. Aliases make results easier to read.",
  ['aliases'],
  "SELECT\n    Name      AS item,\n    PriceGems AS price_gems,\n    Rarity    AS rarity\nFROM dbo.Items\nWHERE Rarity = 'Rare';")
Q('G1','Roster with new names',
  "Show the roster with new column names. Return: hero (Name), class (Role), launched (ReleasedOn), all characters.",
  "Three columns, three AS names.",
  "Aliases can be anything that is clear to you. If you want a space in one, put it in [square brackets].",
  ['aliases'],
  "SELECT\n    Name       AS hero,\n    Role       AS class,\n    ReleasedOn AS launched\nFROM dbo.Characters;")
Q('G1','Maps in play',
  "Which maps have matches been played on? Return: Map, each map once, sorted A to Z.",
  "DISTINCT goes right after SELECT.",
  "DISTINCT removes repeated rows from the result. Here that turns 700 matches into a short list of maps.",
  ['distinct','order-by'],
  "SELECT DISTINCT Map\nFROM dbo.Matches\nORDER BY Map;")
Q('G1','Mode and map pairs',
  "Which combinations of Mode and Map have been played? Return: Mode, Map, each pair once, sorted by Mode then Map.",
  "DISTINCT looks at the whole row, so a pair counts once however often it happened.",
  "DISTINCT works on the full set of columns you select, not on just the first one.",
  ['distinct','order-by'],
  "SELECT DISTINCT Mode, Map\nFROM dbo.Matches\nORDER BY Mode, Map;")
Q('G1','Newest characters first',
  "List the characters, newest release first. Return: Name, Role, ReleasedOn, sorted by ReleasedOn with the newest at the top (break ties by Name).",
  "ORDER BY ... DESC puts the biggest (latest) first.",
  "Dates stored like 2026-01-20 sort correctly as text, so a plain ORDER BY puts them in time order.",
  ['order-by'],
  "SELECT Name, Role, ReleasedOn\nFROM dbo.Characters\nORDER BY ReleasedOn DESC, Name;")
Q('G1','Shop in rarity order',
  "List the shop items that cost 1,000 gems or more, sorted by Rarity A to Z, then the priciest first inside each rarity (break ties by Name). Return: Name, Rarity, PriceGems.",
  "ORDER BY takes several columns, each with its own ASC or DESC.",
  "The second column in ORDER BY only matters where the first column is tied.",
  ['order-by'],
  "SELECT Name, Rarity, PriceGems\nFROM dbo.Items\nWHERE PriceGems >= 1000\nORDER BY Rarity, PriceGems DESC, Name;")
Q('G1','Five priciest items',
  "Which 5 items cost the most? Return: Name, PriceGems, the priciest first (break ties by Name).",
  "TOP 5 goes right after SELECT; the ORDER BY decides which five.",
  "TOP without ORDER BY gives you an arbitrary few rows. Sorting first is what makes it meaningful.",
  ['top','order-by'],
  "SELECT TOP 5 Name, PriceGems\nFROM dbo.Items\nORDER BY PriceGems DESC, Name;")

# ---------------- G2 filtering ----------------
Q('G2','Strikers',
  "Which characters are Strikers? Return: Name, ReleasedOn, sorted by Name.",
  "Text goes in single quotes.",
  "Role = 'Striker' keeps only the rows where the test is true. Spelling and capitals need to match what is in the table.",
  ['where-compare'],
  "SELECT Name, ReleasedOn\nFROM dbo.Characters\nWHERE Role = 'Striker'\nORDER BY Name;")
Q('G2','Quick Ranked games',
  "Find Ranked matches on the map 'Glasswater Docks' that lasted under 400 seconds. Return: MatchID, PlayedAt, DurationSec, sorted by MatchID.",
  "Two tests, both must be true.",
  "AND keeps a row only when both tests pass. Each test needs its own column name: WHERE Mode = 'Ranked' AND Map = ... .",
  ['where-and-or'],
  "SELECT MatchID, PlayedAt, DurationSec\nFROM dbo.Matches\nWHERE Mode = 'Ranked'\n  AND Map = 'Glasswater Docks'\n  AND DurationSec < 400\nORDER BY MatchID;")
Q('G2','Affordable Rare and Epic',
  "Find Rare or Epic items that cost less than 700 gems. Return: Name, Rarity, PriceGems, cheapest first (break ties by Name).",
  "The OR needs brackets so the price test applies to both rarities.",
  "AND is applied before OR, so without brackets 'Rare OR Epic AND under 700' would mean something else. Brackets make it clear.",
  ['where-and-or'],
  "SELECT Name, Rarity, PriceGems\nFROM dbo.Items\nWHERE (Rarity = 'Rare' OR Rarity = 'Epic')\n  AND PriceGems < 700\nORDER BY PriceGems, Name;")
Q('G2','Three home countries',
  "List players from Korea, the Philippines or Turkey (country codes 'KR', 'PH', 'TR'). Return: Handle, Country, sorted by Country then Handle.",
  "IN takes a list in brackets.",
  "Country IN ('JP', 'KR', 'PH') is the tidy version of three ORs.",
  ['where-in'],
  "SELECT Handle, Country\nFROM dbo.Players\nWHERE Country IN ('KR', 'PH', 'TR')\nORDER BY Country, Handle;")
Q('G2','Support and Sniper roster',
  "List characters whose Role is Support or Sniper. Return: Name, Role, sorted by Role then Name.",
  "Two values, one IN list.",
  "IN is easier to read than OR once you have a few values, and it is easy to add another later.",
  ['where-in'],
  "SELECT Name, Role\nFROM dbo.Characters\nWHERE Role IN ('Support', 'Sniper')\nORDER BY Role, Name;")
Q('G2','Silver handles',
  "Find players whose Handle starts with 'Silver'. Return: Handle, Tier, sorted by Handle.",
  "% stands for any run of characters.",
  "'Silver%' means starts with Silver. '%Silver%' would mean contains it anywhere.",
  ['where-like'],
  "SELECT Handle, Tier\nFROM dbo.Players\nWHERE Handle LIKE 'Silver%'\nORDER BY Handle;")
Q('G2','Lantern items',
  "Find items with the word Lantern anywhere in the Name. Return: ItemID, Name, sorted by ItemID.",
  "Put a % on both sides of the word.",
  "A % on both sides finds the text anywhere in the name, even in the middle.",
  ['where-like'],
  "SELECT ItemID, Name\nFROM dbo.Items\nWHERE Name LIKE '%Lantern%'\nORDER BY ItemID;")
Q('G2','Mid-priced items',
  "Find items that cost between 400 and 600 gems, both ends included. Return: Name, PriceGems, cheapest first (break ties by Name).",
  "BETWEEN includes both ends.",
  "BETWEEN 400 AND 600 is the same as >= 400 AND <= 600.",
  ['where-range'],
  "SELECT Name, PriceGems\nFROM dbo.Items\nWHERE PriceGems BETWEEN 400 AND 600\nORDER BY PriceGems, Name;")
Q('G2','Ranked in March',
  "Find the Ranked matches on the map 'Mistral Steps' played in March 2026. Return: MatchID, PlayedAt, sorted by PlayedAt.",
  "PlayedAt has a time on it, so 'on or before 31 March' misses most of that day. Use a start date and an end date that is the first day of April.",
  "For dates with times, 'from the start of March up to, but not including, the start of April' never loses the last day.",
  ['where-range'],
  "SELECT MatchID, PlayedAt\nFROM dbo.Matches\nWHERE Mode = 'Ranked'\n  AND Map = 'Mistral Steps'\n  AND PlayedAt >= '2026-03-01'\n  AND PlayedAt <  '2026-04-01'\nORDER BY PlayedAt;")
Q('G2','Players with no tier',
  "Which players have no Tier? Return: PlayerID, Handle, sorted by PlayerID.",
  "NULL is not a value, so = NULL never matches. There is a special test for it.",
  "Use IS NULL, never = NULL. A NULL Tier means the player was never ranked.",
  ['is-null'],
  "SELECT PlayerID, Handle\nFROM dbo.Players\nWHERE Tier IS NULL\nORDER BY PlayerID;")
Q('G2','Big refunds',
  "Find refunded purchases (RefundedAt has a date) where the player paid 1,400 gems or more. Return: PurchaseID, PlayerID, ItemID, Gems, sorted by PurchaseID.",
  "IS NOT NULL keeps rows that have a value.",
  "A purchase that was kept has NULL in RefundedAt, so IS NOT NULL picks out the refunded ones.",
  ['is-null','where-and-or'],
  "SELECT PurchaseID, PlayerID, ItemID, Gems\nFROM dbo.Purchases\nWHERE RefundedAt IS NOT NULL\n  AND Gems >= 1400\nORDER BY PurchaseID;")

# ---------------- G3 transforming ----------------
Q('G3','Match length in minutes',
  "For the first 10 Casual matches (lowest MatchID first), return: MatchID, DurationSec, minutes (DurationSec divided by 60.0, rounded to 1 decimal).",
  "Divide by 60.0, not 60, so you keep the decimals.",
  "In SQL Server, whole number divided by whole number is a whole number (7 / 2 = 3). Using 60.0 keeps the decimal part.",
  ['calculated-columns','top'],
  "SELECT TOP 10\n    MatchID,\n    DurationSec,\n    ROUND(DurationSec / 60.0, 1) AS minutes\nFROM dbo.Matches\nWHERE Mode = 'Casual'\nORDER BY MatchID;")
Q('G3','Winter sale prices',
  "Show what each Epic item would cost at 30% off. Return: Name, PriceGems, sale_gems (PriceGems * 0.7, no rounding needed), sorted by Name.",
  "You can do maths straight in the SELECT list.",
  "A calculated column only exists in the result. The table still holds the full price.",
  ['calculated-columns'],
  "SELECT Name, PriceGems, PriceGems * 0.7 AS sale_gems\nFROM dbo.Items\nWHERE Rarity = 'Epic'\nORDER BY Name;")
Q('G3','Who owns the item',
  "For items 301 to 312, return: ItemID, Name, owner_id (the CharacterID, or 0 when the item belongs to everyone), sorted by ItemID.",
  "ISNULL(column, replacement) swaps a NULL for something else.",
  "ISNULL(CharacterID, 0) shows 0 wherever CharacterID is empty. The universal items are the ones with no owner.",
  ['null-functions'],
  "SELECT ItemID, Name, ISNULL(CharacterID, 0) AS owner_id\nFROM dbo.Items\nWHERE ItemID BETWEEN 301 AND 312\nORDER BY ItemID;")
Q('G3','Kills per death, safely',
  "For the player rows in matches 5166 and 5167, return: MatchID, PlayerID, Kills, Deaths, kills_per_death (Kills divided by Deaths, as a decimal, rounded to 2; show NULL when Deaths is 0), sorted by MatchID then PlayerID.",
  "NULLIF(Deaths, 0) turns a zero into NULL, and dividing by NULL gives NULL instead of an error.",
  "NULLIF(x, 0) returns NULL when x is 0. That is the safe-division habit: never divide by a bare column that could be zero.",
  ['null-functions','calculated-columns'],
  "SELECT\n    MatchID,\n    PlayerID,\n    Kills,\n    Deaths,\n    ROUND(1.0 * Kills / NULLIF(Deaths, 0), 2) AS kills_per_death\nFROM dbo.MatchPlayers\nWHERE MatchID IN (5166, 5167)\nORDER BY MatchID, PlayerID;")
Q('G3','Diamond joiners of 2026',
  "Find Diamond players who joined in 2026. Return: Handle, JoinedOn, join_month (the month number of JoinedOn), sorted by JoinedOn then Handle.",
  "YEAR(...) and MONTH(...) pull a part out of a date.",
  "YEAR() and MONTH() return whole numbers, handy for filtering or grouping by period.",
  ['date-functions'],
  "SELECT Handle, JoinedOn, MONTH(JoinedOn) AS join_month\nFROM dbo.Players\nWHERE Tier = 'Diamond'\n  AND YEAR(JoinedOn) = 2026\nORDER BY JoinedOn, Handle;")
Q('G3','Days until the refund',
  "For refunded purchases of 1,500 gems or more, return: PurchaseID, PurchasedAt, RefundedAt, days_to_refund (days from PurchasedAt to RefundedAt, using DATEDIFF with day), sorted by PurchaseID.",
  "DATEDIFF(day, start, end).",
  "DATEDIFF(day, a, b) counts the midnights between a and b. The start comes first, then the end.",
  ['date-functions'],
  "SELECT\n    PurchaseID,\n    PurchasedAt,\n    RefundedAt,\n    DATEDIFF(day, PurchasedAt, RefundedAt) AS days_to_refund\nFROM dbo.Purchases\nWHERE RefundedAt IS NOT NULL\n  AND Gems >= 1500\nORDER BY PurchaseID;")
Q('G3','Long handles',
  "Find players whose Handle is longer than 14 characters. Return: Handle, handle_length (the number of characters), longest first (break ties by Handle).",
  "LEN() counts characters.",
  "LEN(text) gives the number of characters. It is a quick way to spot odd-looking values.",
  ['string-functions'],
  "SELECT Handle, LEN(Handle) AS handle_length\nFROM dbo.Players\nWHERE LEN(Handle) > 14\nORDER BY handle_length DESC, Handle;")
Q('G3','Shouting Diamonds',
  "For Diamond players, return: Handle, shout (the Handle in capital letters), tag (the first 3 letters of the Handle), sorted by Handle.",
  "UPPER() for capitals; SUBSTRING(text, start, length) for a slice, with the first character at position 1.",
  "SUBSTRING counts from 1, not 0. SUBSTRING(Handle, 1, 3) is the first three letters.",
  ['string-functions'],
  "SELECT\n    Handle,\n    UPPER(Handle)           AS shout,\n    SUBSTRING(Handle, 1, 3) AS tag\nFROM dbo.Players\nWHERE Tier = 'Diamond'\nORDER BY Handle;")

# ---------------- G4 summarising ----------------
Q('G4','Players with a country',
  "Count the players, and count how many of them have a Country filled in. Return one row: total_players, with_country.",
  "COUNT(*) counts rows; COUNT(Column) counts rows where that column is not NULL.",
  "COUNT(Country) skips the NULLs. The gap between the two numbers is exactly the number of empty Countries.",
  ['count-rows'],
  "SELECT\n    COUNT(*)       AS total_players,\n    COUNT(Country) AS with_country\nFROM dbo.Players;")
Q('G4','Refund count',
  "How many purchases were refunded? Return one number: refunded_purchases.",
  "Filter first, then count.",
  "WHERE trims the rows before COUNT sees them. COUNT(*) then counts only the refunded ones.",
  ['count-rows','is-null'],
  "SELECT COUNT(*) AS refunded_purchases\nFROM dbo.Purchases\nWHERE RefundedAt IS NOT NULL;")
Q('G4','Gem totals',
  "Summarise Gems across all purchases. Return one row: total_gems (sum), avg_gems (average, rounded to 1 decimal), min_gems, max_gems.",
  "Multiply by 1.0 inside AVG so you keep the decimals.",
  "SUM, AVG, MIN and MAX all squash many rows into one value. Several can sit in the same SELECT.",
  ['sum-avg-min-max'],
  "SELECT\n    SUM(Gems)                  AS total_gems,\n    ROUND(AVG(1.0 * Gems), 1)  AS avg_gems,\n    MIN(Gems)                  AS min_gems,\n    MAX(Gems)                  AS max_gems\nFROM dbo.Purchases;")
Q('G4','Casual match lengths',
  "Summarise the Casual matches. Return one row: shortest_sec, longest_sec, avg_sec (average DurationSec, rounded to 1 decimal).",
  "Filter to Casual, then MIN, MAX and AVG.",
  "MIN and MAX work on text and dates too, not just numbers.",
  ['sum-avg-min-max'],
  "SELECT\n    MIN(DurationSec)                  AS shortest_sec,\n    MAX(DurationSec)                  AS longest_sec,\n    ROUND(AVG(1.0 * DurationSec), 1)  AS avg_sec\nFROM dbo.Matches\nWHERE Mode = 'Casual';")
Q('G4','Distinct buyers',
  "How many different players have made at least one purchase? Return one number: distinct_buyers.",
  "COUNT(DISTINCT ...) counts different values once each.",
  "COUNT(*) would give 1,485, one per purchase. DISTINCT PlayerID counts each buyer once.",
  ['count-distinct'],
  "SELECT COUNT(DISTINCT PlayerID) AS distinct_buyers\nFROM dbo.Purchases;")
Q('G4','Who is picked, who plays',
  "From dbo.MatchPlayers, return one row: characters_picked (different CharacterIDs), players_played (different PlayerIDs).",
  "Two COUNT(DISTINCT ...) in one SELECT.",
  "One row of MatchPlayers is one player's turn in one match, so the same character and player appear many times. DISTINCT collapses that.",
  ['count-distinct'],
  "SELECT\n    COUNT(DISTINCT CharacterID) AS characters_picked,\n    COUNT(DISTINCT PlayerID)    AS players_played\nFROM dbo.MatchPlayers;")
Q('G4','Items per rarity',
  "For each Rarity in dbo.Items, return: Rarity, items (the count), avg_price (average PriceGems, rounded to 1 decimal), most items first (break ties by Rarity).",
  "Every column that is not an aggregate goes in GROUP BY.",
  "GROUP BY makes one row per Rarity; the aggregates are worked out inside each group.",
  ['group-by','sum-avg-min-max'],
  "SELECT\n    Rarity,\n    COUNT(*)                     AS items,\n    ROUND(AVG(1.0 * PriceGems), 1) AS avg_price\nFROM dbo.Items\nGROUP BY Rarity\nORDER BY items DESC, Rarity;")
Q('G4','Matches by season and mode',
  "Count matches for each SeasonID and Mode together. Return: SeasonID, Mode, matches, sorted by SeasonID then Mode.",
  "GROUP BY can take two columns.",
  "Each different pair of (SeasonID, Mode) gets its own row. Brawl does not exist in season 1, so that pair is simply absent.",
  ['group-by-many'],
  "SELECT SeasonID, Mode, COUNT(*) AS matches\nFROM dbo.Matches\nGROUP BY SeasonID, Mode\nORDER BY SeasonID, Mode;")
Q('G4','Tiers in three countries',
  "For players from Brazil, Canada and the US (codes 'BR', 'CA', 'US') who have a Tier, count players by Country and Tier. Return: Country, Tier, players, sorted by Country then Tier.",
  "Filter the rows first, then group by both columns.",
  "WHERE removes rows before grouping, so the NULL-tier players never form a group.",
  ['group-by-many','where-in'],
  "SELECT Country, Tier, COUNT(*) AS players\nFROM dbo.Players\nWHERE Country IN ('BR', 'CA', 'US')\n  AND Tier IS NOT NULL\nGROUP BY Country, Tier\nORDER BY Country, Tier;")
Q('G4','Maps with over 120 matches',
  "Which maps have more than 120 matches? Return: Map, matches, most matches first (break ties by Map).",
  "You cannot use WHERE on a count. HAVING filters groups.",
  "WHERE filters rows before grouping; HAVING filters the groups after. A count only exists after grouping, so it goes in HAVING.",
  ['having','group-by'],
  "SELECT Map, COUNT(*) AS matches\nFROM dbo.Matches\nGROUP BY Map\nHAVING COUNT(*) > 120\nORDER BY matches DESC, Map;")

# ---------------- G5 joins ----------------
Q('G5','Support characters and their items',
  "List the items that belong to Support characters. Return: character_name (Characters.Name), item (Items.Name), PriceGems, sorted by character_name then item.",
  "Items.CharacterID matches Characters.CharacterID.",
  "INNER JOIN keeps only the pairs that match, so Support characters with no items (and universal items) do not appear.",
  ['inner-join'],
  "SELECT c.Name AS character_name, i.Name AS item, i.PriceGems\nFROM dbo.Characters AS c\nINNER JOIN dbo.Items AS i\n    ON i.CharacterID = c.CharacterID\nWHERE c.Role = 'Support'\nORDER BY c.Name, i.Name;")
Q('G5','Guardians and their items',
  "List every Guardian character with their items, keeping Guardians that have no items (their item shows as NULL). Return: character_name (Characters.Name), item (Items.Name), sorted by character_name then item.",
  "LEFT JOIN from Characters keeps every character.",
  "LEFT JOIN keeps every row from the left table and fills NULLs where the right side has nothing. Filter on the left table in WHERE.",
  ['left-join'],
  "SELECT c.Name AS character_name, i.Name AS item\nFROM dbo.Characters AS c\nLEFT JOIN dbo.Items AS i\n    ON i.CharacterID = c.CharacterID\nWHERE c.Role = 'Guardian'\nORDER BY c.Name, i.Name;")
Q('G5','Brawl by season',
  "Count Brawl matches in every season, including seasons with none. Return: season (Seasons.Name), brawl_matches, in SeasonID order.",
  "Put the Brawl test in the ON, not in WHERE, so seasons without Brawl stay in the result. Count a column from the Matches side.",
  "A WHERE on the right-hand table would throw away the unmatched rows and turn the LEFT JOIN back into an INNER JOIN. In ON, it only decides what counts as a match. COUNT(m.MatchID) skips the NULLs; COUNT(*) would count 1 for an empty season.",
  ['left-join','group-by'],
  "SELECT s.Name AS season, COUNT(m.MatchID) AS brawl_matches\nFROM dbo.Seasons AS s\nLEFT JOIN dbo.Matches AS m\n    ON m.SeasonID = s.SeasonID\n   AND m.Mode = 'Brawl'\nGROUP BY s.SeasonID, s.Name\nORDER BY s.SeasonID;", 2)
Q('G5','Players who never bought',
  "Which US players ('US') have never made a purchase? Return: PlayerID, Handle, sorted by PlayerID.",
  "LEFT JOIN Purchases, then keep the rows where the Purchases key is NULL.",
  "Anti-join pattern: LEFT JOIN, then WHERE right.key IS NULL. Test PurchaseID (it is never empty on a real purchase).",
  ['anti-join','left-join'],
  "SELECT p.PlayerID, p.Handle\nFROM dbo.Players AS p\nLEFT JOIN dbo.Purchases AS pu\n    ON pu.PlayerID = p.PlayerID\nWHERE p.Country = 'US'\n  AND pu.PurchaseID IS NULL\nORDER BY p.PlayerID;")
Q('G5','Handle, character and buy',
  "List non-refunded purchases of Legendary items where the player paid 3,000 gems or more. Return: PurchaseID, Handle (the player), item (Items.Name), Gems (what was paid), sorted by Gems high to low then PurchaseID.",
  "Purchases links to Players and to Items: two joins.",
  "Chain joins one after another; each ON ties the new table to one already in the query.",
  ['multi-join'],
  "SELECT pu.PurchaseID, p.Handle, i.Name AS item, pu.Gems\nFROM dbo.Purchases AS pu\nINNER JOIN dbo.Players AS p ON p.PlayerID = pu.PlayerID\nINNER JOIN dbo.Items   AS i ON i.ItemID   = pu.ItemID\nWHERE i.Rarity = 'Legendary'\n  AND pu.RefundedAt IS NULL\n  AND pu.Gems >= 3000\nORDER BY pu.Gems DESC, pu.PurchaseID;")
Q('G5','Big assist games',
  "Find player turns with 18 or more Assists. Return: MatchID, Handle, character (Characters.Name), Mode (from Matches), Assists, sorted by Assists high to low, then MatchID, then Handle.",
  "MatchPlayers sits in the middle: it joins to Matches, Players and Characters.",
  "MatchPlayers is the link table. Start there and join outwards to the three tables it points at.",
  ['multi-join'],
  "SELECT mp.MatchID, p.Handle, c.Name AS character, m.Mode, mp.Assists\nFROM dbo.MatchPlayers AS mp\nINNER JOIN dbo.Players    AS p ON p.PlayerID    = mp.PlayerID\nINNER JOIN dbo.Characters AS c ON c.CharacterID = mp.CharacterID\nINNER JOIN dbo.Matches    AS m ON m.MatchID     = mp.MatchID\nWHERE mp.Assists >= 18\nORDER BY mp.Assists DESC, mp.MatchID, p.Handle;", 2)
Q('G5','Support pairs',
  "List every pair of different Support characters once. Return: first_name, second_name, where first_name has the smaller CharacterID, sorted by first_name then second_name.",
  "Join Characters to itself with two aliases; use a < on the IDs so each pair appears once.",
  "Joining a table to itself needs two aliases. a.CharacterID < b.CharacterID stops a character pairing with themselves and stops each pair showing up twice.",
  ['self-join'],
  "SELECT a.Name AS first_name, b.Name AS second_name\nFROM dbo.Characters AS a\nINNER JOIN dbo.Characters AS b\n    ON  b.Role = a.Role\n    AND a.CharacterID < b.CharacterID\nWHERE a.Role = 'Support'\nORDER BY a.Name, b.Name;", 2)
Q('G5','Items per character',
  "For each character that has items, return: character_name (Characters.Name), items (the count), avg_price (average PriceGems, rounded to 1 decimal), most items first (break ties by character_name).",
  "Join, then GROUP BY the character.",
  "Join first to line the rows up, then group and aggregate. Characters with no items drop out of an INNER JOIN.",
  ['join-aggregate'],
  "SELECT\n    c.Name AS character_name,\n    COUNT(*) AS items,\n    ROUND(AVG(1.0 * i.PriceGems), 1) AS avg_price\nFROM dbo.Characters AS c\nINNER JOIN dbo.Items AS i\n    ON i.CharacterID = c.CharacterID\nGROUP BY c.CharacterID, c.Name\nORDER BY items DESC, character_name;")
Q('G5','Matches that feature each role',
  "For each character Role, count in how many different matches at least one character of that Role played. Return: Role, matches, most matches first (break ties by Role).",
  "Each match has six rows in MatchPlayers, so count different MatchIDs.",
  "After joining through MatchPlayers, a match shows up once per player. COUNT(DISTINCT MatchID) counts the match only once per Role.",
  ['fan-out','join-aggregate'],
  "SELECT c.Role, COUNT(DISTINCT mp.MatchID) AS matches\nFROM dbo.MatchPlayers AS mp\nINNER JOIN dbo.Characters AS c ON c.CharacterID = mp.CharacterID\nGROUP BY c.Role\nORDER BY matches DESC, c.Role;", 2)
Q('G5','Plays and purchases together',
  "For players 1060 to 1064, return: PlayerID, matches_played (different matches in MatchPlayers), purchases (different PurchaseIDs), sorted by PlayerID. Join both tables to Players in one query.",
  "Joining both tables multiplies the rows, so count DISTINCT ids.",
  "Each player's match rows get repeated once per purchase (and the other way round), so plain COUNT(*) would be wildly too big. DISTINCT counts each real row once.",
  ['fan-out','multi-join'],
  "SELECT\n    p.PlayerID,\n    COUNT(DISTINCT mp.MatchID)    AS matches_played,\n    COUNT(DISTINCT pu.PurchaseID) AS purchases\nFROM dbo.Players AS p\nINNER JOIN dbo.MatchPlayers AS mp ON mp.PlayerID = p.PlayerID\nINNER JOIN dbo.Purchases    AS pu ON pu.PlayerID = p.PlayerID\nWHERE p.PlayerID BETWEEN 1060 AND 1064\nGROUP BY p.PlayerID\nORDER BY p.PlayerID;", 3)

# ---------------- G6 case ----------------
Q('G6','Match length labels',
  "Label the first 12 Ranked matches (lowest MatchID first): under 400 seconds is 'Short', 400 to 699 is 'Medium', 700 or more is 'Long'. Return: MatchID, DurationSec, length_label.",
  "CASE WHEN ... THEN ... ELSE ... END, the first true WHEN wins.",
  "Order your WHENs from most specific to least. Once one matches, the rest are skipped.",
  ['case-searched','top'],
  "SELECT TOP 12\n    MatchID,\n    DurationSec,\n    CASE\n        WHEN DurationSec < 400 THEN 'Short'\n        WHEN DurationSec < 700 THEN 'Medium'\n        ELSE 'Long'\n    END AS length_label\nFROM dbo.Matches\nWHERE Mode = 'Ranked'\nORDER BY MatchID;")
Q('G6','Front line, back line',
  "Sort every character into a line: Striker and Guardian are 'Front line', Support and Sniper are 'Back line', Trickster is 'Wild card'. Return: Name, Role, line, sorted by Name.",
  "CASE Role WHEN 'Striker' THEN ... compares one column to several values.",
  "The simple form CASE column WHEN value THEN ... is neat when you are testing one column for equality. Each value gets its own WHEN.",
  ['case-simple'],
  "SELECT\n    Name,\n    Role,\n    CASE Role\n        WHEN 'Striker'   THEN 'Front line'\n        WHEN 'Guardian'  THEN 'Front line'\n        WHEN 'Support'   THEN 'Back line'\n        WHEN 'Sniper'    THEN 'Back line'\n        ELSE 'Wild card'\n    END AS line\nFROM dbo.Characters\nORDER BY Name;")
Q('G6','Tier points',
  "Give new players tier points: Bronze 1, Silver 2, Gold 3, Platinum 4, Diamond 5, and 0 for no Tier. Return: Handle, Tier, tier_points for players who joined on or after 2026-08-15, sorted by Handle.",
  "ELSE catches both NULL and anything unlisted.",
  "A NULL Tier matches none of the WHENs, so it falls through to ELSE.",
  ['case-simple'],
  "SELECT\n    Handle,\n    Tier,\n    CASE Tier\n        WHEN 'Bronze'   THEN 1\n        WHEN 'Silver'   THEN 2\n        WHEN 'Gold'     THEN 3\n        WHEN 'Platinum' THEN 4\n        WHEN 'Diamond'  THEN 5\n        ELSE 0\n    END AS tier_points\nFROM dbo.Players\nWHERE JoinedOn >= '2026-08-15'\nORDER BY Handle;")
Q('G6','Items in rank order',
  "List the items that belong to everyone (CharacterID is NULL), sorted by rarity in this order: Common, Rare, Epic, Legendary, then by Name. Return: Name, Rarity, PriceGems.",
  "CASE can go inside ORDER BY and give each rarity a sort number.",
  "A plain sort would put Epic before Rare (alphabetical). A CASE in ORDER BY gives each word the position you want.",
  ['case-order-by','is-null'],
  "SELECT Name, Rarity, PriceGems\nFROM dbo.Items\nWHERE CharacterID IS NULL\nORDER BY\n    CASE Rarity\n        WHEN 'Common'    THEN 1\n        WHEN 'Rare'      THEN 2\n        WHEN 'Epic'      THEN 3\n        WHEN 'Legendary' THEN 4\n    END,\n    Name;")
Q('G6','Korea by tier',
  "List players from Korea (code 'KR') ordered by Tier from the top: Diamond, Platinum, Gold, Silver, Bronze, with players who have no Tier last; break ties by Handle. Return: Handle, Tier.",
  "Give no-Tier a high sort number in the CASE.",
  "NULL needs its own WHEN Tier IS NULL (or an ELSE) in the CASE, because a NULL never equals anything.",
  ['case-order-by'],
  "SELECT Handle, Tier\nFROM dbo.Players\nWHERE Country = 'KR'\nORDER BY\n    CASE\n        WHEN Tier = 'Diamond'  THEN 1\n        WHEN Tier = 'Platinum' THEN 2\n        WHEN Tier = 'Gold'     THEN 3\n        WHEN Tier = 'Silver'   THEN 4\n        WHEN Tier = 'Bronze'   THEN 5\n        ELSE 6\n    END,\n    Handle;")
Q('G6','Long matches per mode',
  "For each Mode, return: Mode, matches (all matches), long_matches (matches over 600 seconds), sorted by Mode.",
  "SUM(CASE WHEN ... THEN 1 ELSE 0 END) counts only the rows that pass.",
  "A CASE inside SUM or COUNT lets you tally several conditions in one pass over the table.",
  ['case-in-aggregate','group-by'],
  "SELECT\n    Mode,\n    COUNT(*) AS matches,\n    SUM(CASE WHEN DurationSec > 600 THEN 1 ELSE 0 END) AS long_matches\nFROM dbo.Matches\nGROUP BY Mode\nORDER BY Mode;")
Q('G6','Kept and refunded gems',
  "For each item Rarity, return: Rarity, kept_gems (sum of Gems on purchases that were not refunded), refunded_gems (sum of Gems on refunded purchases), sorted by Rarity. If a rarity has none of a kind, use 0.",
  "Two SUM(CASE ...) columns in one query; ELSE 0.",
  "Putting ELSE 0 means every row adds something to the SUM, so you never get NULL for an empty kind.",
  ['case-in-aggregate','join-aggregate'],
  "SELECT\n    i.Rarity,\n    SUM(CASE WHEN pu.RefundedAt IS NULL     THEN pu.Gems ELSE 0 END) AS kept_gems,\n    SUM(CASE WHEN pu.RefundedAt IS NOT NULL THEN pu.Gems ELSE 0 END) AS refunded_gems\nFROM dbo.Purchases AS pu\nINNER JOIN dbo.Items AS i ON i.ItemID = pu.ItemID\nGROUP BY i.Rarity\nORDER BY i.Rarity;", 2)

# ---------------- G7 subqueries ----------------
Q('G7','Legendary buyers',
  "Which US players ('US') have bought a Legendary item (refunded or not)? Return: PlayerID, Handle, sorted by PlayerID. Each player once.",
  "WHERE PlayerID IN (SELECT ...). The inner query can use a join, or another IN.",
  "IN with a subquery asks 'is this value in the list the inner query produces?'. Because it is a list test, each player shows up only once however many they bought.",
  ['subquery-in'],
  "SELECT PlayerID, Handle\nFROM dbo.Players\nWHERE Country = 'US'\n  AND PlayerID IN (\n    SELECT pu.PlayerID\n    FROM dbo.Purchases AS pu\n    INNER JOIN dbo.Items AS i ON i.ItemID = pu.ItemID\n    WHERE i.Rarity = 'Legendary'\n)\nORDER BY PlayerID;", 2)
Q('G7','Characters with a Legendary',
  "Which characters have a Legendary item of their own? Return: CharacterID, Name, Role, sorted by Name.",
  "The inner query returns CharacterIDs from Items.",
  "The inner query produces a list of IDs; the outer query keeps characters whose ID is on it.",
  ['subquery-in'],
  "SELECT CharacterID, Name, Role\nFROM dbo.Characters\nWHERE CharacterID IN (\n    SELECT CharacterID\n    FROM dbo.Items\n    WHERE Rarity = 'Legendary'\n)\nORDER BY Name;")
Q('G7','Newer than Vexra',
  "Which characters were released after Vexra? Return: Name, ReleasedOn, sorted by ReleasedOn then Name. Do not type Vexra's date; look it up in the query.",
  "Fetch Vexra's ReleasedOn with a subquery.",
  "If the date ever changed, the query would still be right, because it looks the date up rather than copying it.",
  ['scalar-subquery-compare'],
  "SELECT Name, ReleasedOn\nFROM dbo.Characters\nWHERE ReleasedOn > (\n    SELECT ReleasedOn FROM dbo.Characters WHERE Name = 'Vexra'\n)\nORDER BY ReleasedOn, Name;")
Q('G7','Average player spend',
  "First total the Gems of non-refunded purchases per player, then summarise those totals. Return one row: buyers (how many players have a total), avg_spend (the average of the totals, rounded to 1 decimal).",
  "The inner query in FROM needs an alias.",
  "A subquery in FROM acts like a temporary table. Here it has one row per player, and the outer query averages those rows.",
  ['derived-table','group-by'],
  "SELECT\n    COUNT(*)                   AS buyers,\n    ROUND(AVG(1.0 * t.spent), 1) AS avg_spend\nFROM (\n    SELECT PlayerID, SUM(Gems) AS spent\n    FROM dbo.Purchases\n    WHERE RefundedAt IS NULL\n    GROUP BY PlayerID\n) AS t;", 2)
Q('G7','Matches per player',
  "Count each player's matches (rows in MatchPlayers), then summarise. Return one row: players_played (players with at least one match), avg_matches (the average matches per player, rounded to 1 decimal).",
  "Group first in a subquery, average second.",
  "You cannot AVG(COUNT(*)) in one step. Count in the inner query, average in the outer one.",
  ['derived-table'],
  "SELECT\n    COUNT(*)                     AS players_played,\n    ROUND(AVG(1.0 * t.matches), 1) AS avg_matches\nFROM (\n    SELECT PlayerID, COUNT(*) AS matches\n    FROM dbo.MatchPlayers\n    GROUP BY PlayerID\n) AS t;", 2)
Q('G7','Legendaries against the average',
  "For each Legendary item, return: Name, PriceGems, avg_price (the average PriceGems of all items in the shop, rounded to 1 decimal), sorted by Name.",
  "A scalar subquery can sit in the SELECT list, and it repeats on every row.",
  "The same single value appears beside every row, so you can compare each item with the whole shop at a glance.",
  ['scalar-subquery-select'],
  "SELECT\n    Name,\n    PriceGems,\n    (SELECT ROUND(AVG(1.0 * PriceGems), 1) FROM dbo.Items) AS avg_price\nFROM dbo.Items\nWHERE Rarity = 'Legendary'\nORDER BY Name;")
Q('G7','Mode counts beside the total',
  "For each Mode, return: Mode, matches, all_matches (the number of matches across every mode, the same on each row), sorted by Mode.",
  "Group as usual; add a subquery column for the grand total.",
  "The grand total needs its own subquery, because inside GROUP BY a plain COUNT(*) only sees the group.",
  ['scalar-subquery-select','group-by'],
  "SELECT\n    Mode,\n    COUNT(*) AS matches,\n    (SELECT COUNT(*) FROM dbo.Matches) AS all_matches\nFROM dbo.Matches\nGROUP BY Mode\nORDER BY Mode;")
Q('G7','US players with a refund',
  "Which US players ('US') have at least one refunded purchase? Return: PlayerID, Handle, sorted by PlayerID. Use EXISTS.",
  "WHERE EXISTS (SELECT 1 FROM Purchases ... ) with the inner query tied to the outer player.",
  "EXISTS only asks 'is there at least one row?'. It stops looking after the first one, and each player appears once.",
  ['exists'],
  "SELECT p.PlayerID, p.Handle\nFROM dbo.Players AS p\nWHERE p.Country = 'US'\n  AND EXISTS (\n      SELECT 1\n      FROM dbo.Purchases AS pu\n      WHERE pu.PlayerID = p.PlayerID\n        AND pu.RefundedAt IS NOT NULL\n  )\nORDER BY p.PlayerID;", 2)
Q('G7','Characters with items',
  "Which characters have at least one item for sale? Return: Name, Role, sorted by Name. Use EXISTS.",
  "The inner query matches Items.CharacterID to the outer Characters row.",
  "Unlike a join, EXISTS never repeats a character, however many items they own.",
  ['exists'],
  "SELECT c.Name, c.Role\nFROM dbo.Characters AS c\nWHERE EXISTS (\n    SELECT 1\n    FROM dbo.Items AS i\n    WHERE i.CharacterID = c.CharacterID\n)\nORDER BY c.Name;")
Q('G7','Items never refunded',
  "Which items have never had a refunded purchase? Return: ItemID, Name, Rarity, sorted by ItemID. Use NOT EXISTS.",
  "The inner query looks for a refunded purchase of that item (RefundedAt has a date); keep the items where it finds none.",
  "NOT EXISTS is a clean anti-join, and it is safe even when NULLs are around (NOT IN is not).",
  ['not-exists'],
  "SELECT i.ItemID, i.Name, i.Rarity\nFROM dbo.Items AS i\nWHERE NOT EXISTS (\n    SELECT 1\n    FROM dbo.Purchases AS pu\n    WHERE pu.ItemID = i.ItemID\n      AND pu.RefundedAt IS NOT NULL\n)\nORDER BY i.ItemID;")
Q('G7','Players who never played',
  "Which players have never appeared in a match? Return: PlayerID, Handle, sorted by PlayerID. Use NOT EXISTS.",
  "Look for rows in MatchPlayers for that player.",
  "Same pattern as before: for each player, ask whether any MatchPlayers row exists; keep the player if none does.",
  ['not-exists'],
  "SELECT p.PlayerID, p.Handle\nFROM dbo.Players AS p\nWHERE NOT EXISTS (\n    SELECT 1\n    FROM dbo.MatchPlayers AS mp\n    WHERE mp.PlayerID = p.PlayerID\n)\nORDER BY p.PlayerID;")

# ---------------- G8 correlated ----------------
Q('G8','Pricey for their rarity',
  "Find items that cost more than the average price of items with the same Rarity. Return: Name, Rarity, PriceGems, sorted by Rarity, then PriceGems high to low, then Name.",
  "The inner query averages PriceGems for the same Rarity as the outer row. Give the two Items copies different aliases.",
  "The inner query runs once per outer row, using that row's Rarity. That is what 'correlated' means.",
  ['correlated-compare'],
  "SELECT i.Name, i.Rarity, i.PriceGems\nFROM dbo.Items AS i\nWHERE i.PriceGems > (\n    SELECT AVG(1.0 * i2.PriceGems)\n    FROM dbo.Items AS i2\n    WHERE i2.Rarity = i.Rarity\n)\nORDER BY i.Rarity, i.PriceGems DESC, i.Name;", 2)
Q('G8','Long for their map',
  "Find Ranked matches that lasted 850 seconds or more AND longer than the average of all matches (any mode) on the same Map. Return: MatchID, Map, DurationSec, sorted by Map then MatchID.",
  "Compare each row with the average for its own Map.",
  "The Map of the outer row flows into the inner query, so each Ranked match is held up against its own map's average.",
  ['correlated-compare'],
  "SELECT m.MatchID, m.Map, m.DurationSec\nFROM dbo.Matches AS m\nWHERE m.Mode = 'Ranked'\n  AND m.DurationSec >= 850\n  AND m.DurationSec > (\n      SELECT AVG(1.0 * m2.DurationSec)\n      FROM dbo.Matches AS m2\n      WHERE m2.Map = m.Map\n  )\nORDER BY m.Map, m.MatchID;", 2)
Q('G8','Latest purchase per player',
  "For players 1060 to 1069, return each player's most recent purchase (refunded or not). Return: PlayerID, PurchaseID, PurchasedAt, Gems, sorted by PlayerID.",
  "Match PurchasedAt to the MAX(PurchasedAt) of the same player.",
  "The inner query finds the latest date for the outer row's player; the outer query keeps the row that has it.",
  ['latest-per-group','correlated-compare'],
  "SELECT p.PlayerID, p.PurchaseID, p.PurchasedAt, p.Gems\nFROM dbo.Purchases AS p\nWHERE p.PlayerID BETWEEN 1060 AND 1069\n  AND p.PurchasedAt = (\n      SELECT MAX(p2.PurchasedAt)\n      FROM dbo.Purchases AS p2\n      WHERE p2.PlayerID = p.PlayerID\n  )\nORDER BY p.PlayerID;", 2)
Q('G8','Latest match per mode',
  "For each Mode, return its most recently played match. Return: Mode, MatchID, PlayedAt, Map, sorted by Mode.",
  "The same pattern as the latest purchase, grouped by Mode.",
  "Latest-per-group is one of the most useful correlated patterns. Later you will meet a window-function version too.",
  ['latest-per-group'],
  "SELECT m.Mode, m.MatchID, m.PlayedAt, m.Map\nFROM dbo.Matches AS m\nWHERE m.PlayedAt = (\n    SELECT MAX(m2.PlayedAt)\n    FROM dbo.Matches AS m2\n    WHERE m2.Mode = m.Mode\n)\nORDER BY m.Mode;")

# ---------------- G9 ctes ----------------
Q('G9','Regular players',
  "Count each player's matches in a CTE, then show players with 50 or more matches. Return: Handle, matches, most matches first (break ties by Handle).",
  "WITH name AS (...) first; then SELECT from it and join Players.",
  "The CTE gives the first step a name, so the final SELECT reads like a sentence.",
  ['cte','join-aggregate'],
  "WITH player_matches AS (\n    SELECT PlayerID, COUNT(*) AS matches\n    FROM dbo.MatchPlayers\n    GROUP BY PlayerID\n)\nSELECT p.Handle, pm.matches\nFROM player_matches AS pm\nINNER JOIN dbo.Players AS p ON p.PlayerID = pm.PlayerID\nWHERE pm.matches >= 50\nORDER BY pm.matches DESC, p.Handle;")
Q('G9','Rough patches',
  "Use two CTEs. First: games and wins per player (SUM of Won). Second: add win_pct (percent won, rounded to 1 decimal) for players with at least 30 games. Then return: Handle, games, win_pct for those with win_pct under 40, lowest first (break ties by Handle).",
  "The second CTE reads from the first; separate CTEs with a comma, not a second WITH.",
  "Chained CTEs build the answer in small, named steps. Each one only needs to do one thing.",
  ['cte-chain','join-aggregate'],
  "WITH per_player AS (\n    SELECT PlayerID, COUNT(*) AS games, SUM(Won) AS wins\n    FROM dbo.MatchPlayers\n    GROUP BY PlayerID\n),\nrated AS (\n    SELECT PlayerID, games, ROUND(100.0 * wins / games, 1) AS win_pct\n    FROM per_player\n    WHERE games >= 30\n)\nSELECT p.Handle, r.games, r.win_pct\nFROM rated AS r\nINNER JOIN dbo.Players AS p ON p.PlayerID = r.PlayerID\nWHERE r.win_pct < 40\nORDER BY r.win_pct, p.Handle;", 3)
Q('G9','Strong months in the shop',
  "Chain two CTEs. First: the gems of non-refunded purchases per month (year and month of PurchasedAt). Second: the average of those monthly totals. Then return the months whose total is above that average. Return: yr, mo, gems, sorted by yr then mo.",
  "YEAR(PurchasedAt) and MONTH(PurchasedAt); the second CTE is one number.",
  "Joining a one-row CTE to the monthly one (or using a subquery) lets you compare every month with the typical month.",
  ['cte-chain','date-functions'],
  "WITH monthly AS (\n    SELECT YEAR(PurchasedAt) AS yr, MONTH(PurchasedAt) AS mo, SUM(Gems) AS gems\n    FROM dbo.Purchases\n    WHERE RefundedAt IS NULL\n    GROUP BY YEAR(PurchasedAt), MONTH(PurchasedAt)\n),\ntypical AS (\n    SELECT AVG(1.0 * gems) AS avg_gems FROM monthly\n)\nSELECT m.yr, m.mo, m.gems\nFROM monthly AS m\nCROSS JOIN typical AS t\nWHERE m.gems > t.avg_gems\nORDER BY m.yr, m.mo;", 3)

# ---------------- G10 windows ----------------
Q('G10','Everyone-items beside their rarity average',
  "For the items that belong to everyone (CharacterID is NULL), return: Name, Rarity, PriceGems, rarity_avg (the average PriceGems among these items of the same Rarity, rounded to 1 decimal, shown on every row), sorted by Rarity then Name.",
  "AVG(...) OVER (PARTITION BY Rarity), after you filter with WHERE.",
  "A window average keeps every row and adds the group's average beside it. WHERE runs first, so only the universal items are averaged.",
  ['window-aggregate'],
  "SELECT\n    Name,\n    Rarity,\n    PriceGems,\n    ROUND(AVG(1.0 * PriceGems) OVER (PARTITION BY Rarity), 1) AS rarity_avg\nFROM dbo.Items\nWHERE CharacterID IS NULL\nORDER BY Rarity, Name;")
Q('G10','Team kills in one match',
  "For match 5001, return each player row with: PlayerID, Team, Kills, team_kills (the total Kills of that player's Team in the match), sorted by Team then PlayerID.",
  "SUM(Kills) OVER (PARTITION BY Team).",
  "PARTITION BY is like GROUP BY for windows, except the rows stay separate.",
  ['window-aggregate'],
  "SELECT\n    PlayerID,\n    Team,\n    Kills,\n    SUM(Kills) OVER (PARTITION BY Team) AS team_kills\nFROM dbo.MatchPlayers\nWHERE MatchID = 5001\nORDER BY Team, PlayerID;")
Q('G10','Release order',
  "Number the characters from oldest release to newest (ties by Name get the next numbers in Name order). Return: release_order (1 for the oldest), Name, ReleasedOn, sorted by release_order.",
  "ROW_NUMBER() OVER (ORDER BY ...).",
  "ROW_NUMBER gives every row a different number. If your ORDER BY has ties, add another column so the numbers are stable.",
  ['row-number'],
  "SELECT\n    ROW_NUMBER() OVER (ORDER BY ReleasedOn, Name) AS release_order,\n    Name,\n    ReleasedOn\nFROM dbo.Characters\nORDER BY release_order;")
Q('G10','Release order inside each role',
  "Number the characters within each Role from oldest to newest release (break ties by Name). Return: Role, role_order, Name, ReleasedOn, sorted by Role then role_order.",
  "PARTITION BY Role restarts the numbers for each role.",
  "PARTITION BY restarts the count for each group, so every Role gets its own 1, 2, 3, and so on.",
  ['row-number'],
  "SELECT\n    Role,\n    ROW_NUMBER() OVER (PARTITION BY Role ORDER BY ReleasedOn, Name) AS role_order,\n    Name,\n    ReleasedOn\nFROM dbo.Characters\nORDER BY Role, role_order;")
Q('G10','Countries by size',
  "Rank countries by number of players, largest first, with DENSE_RANK (ties share a rank, no gaps). Leave out players with no Country. Return: Country, players, size_rank, sorted by size_rank then Country.",
  "Group first; DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) works in the same query.",
  "RANK leaves gaps after a tie (1, 1, 3); DENSE_RANK does not (1, 1, 2). Pick the one that fits the question.",
  ['rank-functions','group-by'],
  "SELECT\n    Country,\n    COUNT(*) AS players,\n    DENSE_RANK() OVER (ORDER BY COUNT(*) DESC) AS size_rank\nFROM dbo.Players\nWHERE Country IS NOT NULL\nGROUP BY Country\nORDER BY size_rank, Country;", 2)
Q('G10','Monthly shop gems, running',
  "Total the Gems of non-refunded purchases for each month, then add a running total over the months in time order. Return: yr, mo, gems, running_gems, sorted by yr then mo.",
  "Group in a CTE; then SUM(gems) OVER (ORDER BY yr, mo ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW).",
  "A running total is a SUM over a window that grows with each row. The ROWS frame makes it explicit.",
  ['running-total','cte'],
  "WITH monthly AS (\n    SELECT YEAR(PurchasedAt) AS yr, MONTH(PurchasedAt) AS mo, SUM(Gems) AS gems\n    FROM dbo.Purchases\n    WHERE RefundedAt IS NULL\n    GROUP BY YEAR(PurchasedAt), MONTH(PurchasedAt)\n)\nSELECT\n    yr,\n    mo,\n    gems,\n    SUM(gems) OVER (ORDER BY yr, mo ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_gems\nFROM monthly\nORDER BY yr, mo;", 2)
Q('G10','One player running spend',
  "For PlayerID 1056 and non-refunded purchases only, return: PurchaseID, PurchasedAt, Gems, running_gems (the total so far, in order of PurchasedAt then PurchaseID), sorted by PurchasedAt then PurchaseID.",
  "ORDER BY PurchasedAt, PurchaseID inside OVER, with ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW.",
  "Adding PurchaseID to the ORDER BY makes the order stable if two purchases share a time.",
  ['running-total'],
  "SELECT\n    PurchaseID,\n    PurchasedAt,\n    Gems,\n    SUM(Gems) OVER (\n        ORDER BY PurchasedAt, PurchaseID\n        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\n    ) AS running_gems\nFROM dbo.Purchases\nWHERE PlayerID = 1056\n  AND RefundedAt IS NULL\nORDER BY PurchasedAt, PurchaseID;")
Q('G10','Matches against last month',
  "Count matches per month. Then return: yr, mo, matches, prev_matches (the previous month's count; NULL for the first month), sorted by yr then mo.",
  "Group in a CTE, then LAG(matches) OVER (ORDER BY yr, mo).",
  "LAG looks back one row in the order you give it; the first row has nothing behind it, so you get NULL.",
  ['lag-lead','cte'],
  "WITH monthly AS (\n    SELECT YEAR(PlayedAt) AS yr, MONTH(PlayedAt) AS mo, COUNT(*) AS matches\n    FROM dbo.Matches\n    GROUP BY YEAR(PlayedAt), MONTH(PlayedAt)\n)\nSELECT\n    yr,\n    mo,\n    matches,\n    LAG(matches) OVER (ORDER BY yr, mo) AS prev_matches\nFROM monthly\nORDER BY yr, mo;", 2)
Q('G10','What comes next',
  "For each Season, return: Name, StartsOn, next_season (the Name of the following season, NULL for the last), sorted by StartsOn.",
  "LEAD(Name) OVER (ORDER BY StartsOn).",
  "LEAD is LAG's mirror: it reads the next row instead of the previous.",
  ['lag-lead'],
  "SELECT\n    Name,\n    StartsOn,\n    LEAD(Name) OVER (ORDER BY StartsOn) AS next_season\nFROM dbo.Seasons\nORDER BY StartsOn;")
Q('G10','Mode share of matches',
  "For each Mode, return: Mode, matches, share_pct (its percent of all matches, rounded to 1 decimal), biggest first (break ties by Mode).",
  "SUM(COUNT(*)) OVER () gives the grand total beside each group.",
  "A window over the grouped result can total the counts, so you can divide each count by the whole.",
  ['share-of-total','group-by'],
  "SELECT\n    Mode,\n    COUNT(*) AS matches,\n    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct\nFROM dbo.Matches\nGROUP BY Mode\nORDER BY matches DESC, Mode;", 2)
Q('G10','Top 2 pricey items per rarity',
  "For each Rarity, return the 2 most expensive items (break price ties by Name). Return: Rarity, Name, PriceGems, sorted by Rarity, then PriceGems high to low, then Name.",
  "ROW_NUMBER() OVER (PARTITION BY Rarity ORDER BY PriceGems DESC, Name) in a CTE; then keep numbers 1 and 2.",
  "You cannot filter on a window function in WHERE, so compute the number in a CTE (or subquery) and filter after.",
  ['top-n-per-group','row-number','cte'],
  "WITH ranked AS (\n    SELECT\n        Rarity, Name, PriceGems,\n        ROW_NUMBER() OVER (PARTITION BY Rarity ORDER BY PriceGems DESC, Name) AS rn\n    FROM dbo.Items\n)\nSELECT Rarity, Name, PriceGems\nFROM ranked\nWHERE rn <= 2\nORDER BY Rarity, PriceGems DESC, Name;", 2)
Q('G10','Three longest matches per mode',
  "For each Mode, return its 3 longest matches (break ties by MatchID). Return: Mode, MatchID, DurationSec, sorted by Mode, then DurationSec high to low, then MatchID.",
  "ROW_NUMBER with PARTITION BY Mode in a CTE.",
  "Top-N-per-group: number the rows inside each group, then keep the first N.",
  ['top-n-per-group','row-number','cte'],
  "WITH ranked AS (\n    SELECT\n        Mode, MatchID, DurationSec,\n        ROW_NUMBER() OVER (PARTITION BY Mode ORDER BY DurationSec DESC, MatchID) AS rn\n    FROM dbo.Matches\n)\nSELECT Mode, MatchID, DurationSec\nFROM ranked\nWHERE rn <= 3\nORDER BY Mode, DurationSec DESC, MatchID;", 2)

# ---------------- G11 challenges ----------------
Q('G11','Busiest mode per season',
  "For each Season, find the Mode with the most matches (if two tie, take the one that comes first alphabetically). Return: season (Seasons.Name), Mode, matches, sorted by season's start date.",
  "Count per season and mode, then number the modes inside each season.",
  "Join, group, number, filter: four small steps, each one a skill you already have.",
  ['top-n-per-group','join-aggregate','cte'],
  "WITH per_mode AS (\n    SELECT s.SeasonID, s.Name AS season, m.Mode, COUNT(*) AS matches\n    FROM dbo.Seasons AS s\n    INNER JOIN dbo.Matches AS m ON m.SeasonID = s.SeasonID\n    GROUP BY s.SeasonID, s.Name, m.Mode\n),\nranked AS (\n    SELECT *, ROW_NUMBER() OVER (PARTITION BY SeasonID ORDER BY matches DESC, Mode) AS rn\n    FROM per_mode\n)\nSELECT season, Mode, matches\nFROM ranked\nWHERE rn = 1\nORDER BY SeasonID;", 3)
Q('G11','Countries with 5% of the gems',
  "Of all non-refunded gems spent, which countries account for 5% or more? Leave out players with no Country. Return: Country, gems, share_pct (percent of all gems spent by players with a Country, rounded to 1 decimal), biggest first.",
  "Join Purchases to Players, group by Country, divide by the grand total.",
  "Decide which total you are dividing by first: here it is all kept gems from players with a Country, so filter before you total.",
  ['share-of-total','cte','join-aggregate'],
  "WITH by_country AS (\n    SELECT p.Country, SUM(pu.Gems) AS gems\n    FROM dbo.Purchases AS pu\n    INNER JOIN dbo.Players AS p ON p.PlayerID = pu.PlayerID\n    WHERE pu.RefundedAt IS NULL\n      AND p.Country IS NOT NULL\n    GROUP BY p.Country\n),\nshared AS (\n    SELECT Country, gems, ROUND(100.0 * gems / SUM(gems) OVER (), 1) AS share_pct\n    FROM by_country\n)\nSELECT Country, gems, share_pct\nFROM shared\nWHERE share_pct >= 5\nORDER BY gems DESC, Country;", 3)
Q('G11','Favourite character per role',
  "For each Role, find the most-picked character (most rows in MatchPlayers; if tied, the one first alphabetically by Name). Return: Role, Name, games, role_share_pct (that character's percent of all the games for characters of that Role, rounded to 1 decimal), sorted by Role.",
  "Games per character first; then a window total per Role and a row number per Role.",
  "Two windows over the same grouped rows: one totals the role, one numbers the characters.",
  ['top-n-per-group','share-of-total','cte-chain'],
  "WITH per_character AS (\n    SELECT c.Role, c.Name, COUNT(*) AS games\n    FROM dbo.MatchPlayers AS mp\n    INNER JOIN dbo.Characters AS c ON c.CharacterID = mp.CharacterID\n    GROUP BY c.Role, c.Name\n),\nscored AS (\n    SELECT\n        Role, Name, games,\n        ROUND(100.0 * games / SUM(games) OVER (PARTITION BY Role), 1) AS role_share_pct,\n        ROW_NUMBER() OVER (PARTITION BY Role ORDER BY games DESC, Name) AS rn\n    FROM per_character\n)\nSELECT Role, Name, games, role_share_pct\nFROM scored\nWHERE rn = 1\nORDER BY Role;", 3)

# ------------------------------------------------------------------
# Old hand-written questions kept in place (text unchanged), re-homed by skill.
# old index -> (new lesson, position marker 'after N-th new question of that lesson' is handled by ORDER below)
OLD = {
  'G1.2': ('G1', ['top','where-and-or','order-by']),
  'G1.1': ('G2', ['where-compare','order-by']),
  'G1.3': ('G4', ['group-by','sum-avg-min-max','count-rows']),
  'G1.4': ('G4', ['having','group-by','is-null']),
  'G2.1': ('G5', ['inner-join','where-compare']),
  'G2.2': ('G5', ['anti-join','left-join']),
  'G2.3': ('G5', ['self-join','multi-join','where-and-or']),
  'G3.5': ('G5', ['join-aggregate','date-functions','count-distinct']),
  'G3.1': ('G6', ['case-searched','group-by','is-null']),
  'G3.2': ('G7', ['scalar-subquery-compare','sum-avg-min-max']),
  'G3.3': ('G9', ['cte','join-aggregate','group-by']),
  'G3.4': ('G10', ['rank-functions','cte','having']),
}
SKILLS = [s['id'] for s in json.load(open(os.path.join(ROOT,'concepts','worlds','skills.json')))['skills']]
ORDER = {s: i for i, s in enumerate(SKILLS)}

def main():
    items = []  # (lesson, sortkey(primary skill order), seq, exercise dict, tags)
    seq = 0
    for q in N:
        seq += 1
        items.append((q['lesson'], ORDER[q['tags'][0]], seq, q))
    olds = {e['id']: e for e in SRC['exercises']}
    # old ids are from the previous layout; if already rebuilt, they are re-found in the stash below
    stash = os.path.join(os.path.dirname(__file__), 'old_questions.json')
    if all(i in olds and olds[i].get('queries') for i in OLD) and not os.path.exists(stash):
        json.dump([olds[i] for i in OLD], open(stash, 'w'), indent=1)
    oldlist = {e['id']: e for e in json.load(open(stash))}
    for oid, (les, tags) in OLD.items():
        seq += 1
        items.append((les, ORDER[tags[0]], seq, dict(old=oldlist[oid], tags=tags, lesson=les)))
    lessons_order = [l[0] for l in LESSONS]
    items.sort(key=lambda t: (lessons_order.index(t[0]), t[1], t[2]))
    out, tagmap, counters = [], {}, {}
    for les, _, _, q in items:
        counters[les] = counters.get(les, 0) + 1
        qid = f'{les}.{counters[les]}'
        if 'old' in q:
            e = dict(q['old']); e['id'] = qid; e['lesson'] = les; tags = q['tags']
        else:
            e = {'lesson': les, 'id': qid, 'prompt': q['prompt'], 'hint': q['hint'], 'check': '', 'note': q['note'],
                 'queries': [{'label': '', 'tsql': q['tsql']}], 'short': q['short'],
                 'concepts': q['tags'][:3], 'difficulty': q['diff']}
            tags = q['tags']
        out.append(e); tagmap[qid] = tags
    lessons = [{'id': i, 'module': m, 'title': t, 'notes': n} for i, m, t, n in LESSONS]
    modules = [
        {'id': 'g_first', 'title': 'First queries and filters', 'course': 'intro'},
        {'id': 'g_basics', 'title': 'Starfall basics', 'course': 'intermediate'},
        {'id': 'g_joins', 'title': 'Joining the arena', 'course': 'joins'},
        {'id': 'g_analysis', 'title': 'Questions for the shop & the season', 'course': 'manip'},
        {'id': 'g_windows', 'title': 'Leaderboards and challenges', 'course': 'window'},
    ]
    doc = dict(SRC); doc['lessons'] = lessons; doc['modules'] = modules; doc['exercises'] = out
    json.dump(doc, open(QP, 'w'), indent=1, ensure_ascii=False)
    json.dump(tagmap, open(os.path.join(os.path.dirname(__file__), 'tags.json'), 'w'), indent=1)
    print(len(out), 'questions')

if __name__ == '__main__':
    main()
