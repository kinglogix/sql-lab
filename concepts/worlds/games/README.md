# World: Starfall Arena (dataset id `games`)

Pilot "world" for SQL Lab: the same curriculum, practised on a themed dataset. Everything is invented.
Regenerate with `python3 concepts/worlds/games/generate.py` (seeded, deterministic) -> `site/datasets/games/data.json`.

## Flavour (shown when a learner picks the world)
> Starfall Arena is a cosy 3v3 arena game with a little gem shop on the side. Players pick a character, queue up,
> win some and lose some, trade friend requests and treat themselves to the odd cosmetic. Sky has the match history
> open and a mug of tea. Pick any question and see what the arena is up to.

## Tables (T-SQL names, `dbo.` prefix works)
| Table | Rows | Columns |
|---|---|---|
| Players | 200 | PlayerID (PK, 1001+), Handle, Country (NULL for a few), JoinedOn, Tier (NULL if never ranked) |
| Characters | 25 | CharacterID (PK, 1-25), Name, Role (Striker/Guardian/Support/Trickster/Sniper), ReleasedOn |
| Seasons | 4 | SeasonID (PK), Name, StartsOn, EndsOn (2025-10-01 to 2026-09-30) |
| Matches | 700 | MatchID (PK, 5001+), PlayedAt (date + time), SeasonID (FK), Mode (Ranked/Casual/Brawl), Map, DurationSec |
| MatchPlayers | 4,200 | MatchID + PlayerID (composite PK, FKs), CharacterID (FK), Team (Red/Blue), Kills, Deaths, Assists, Won (0/1). Six rows per match; many-to-many between Matches and Players |
| Items | 60 | ItemID (PK, 301+), Name, Rarity (Common/Rare/Epic/Legendary), PriceGems, CharacterID (FK, NULL = universal item) |
| Purchases | 1,485 | PurchaseID (PK, 9001+), PlayerID (FK), ItemID (FK), PurchasedAt, Gems (price paid), RefundedAt (NULL = kept) |
| Friendships | 500 | PlayerID + FriendID (both FK to Players, one row per pair, PlayerID < FriendID), Since. Self-referencing |

Dates are ISO text. Brawl mode starts in January 2026. Gems paid can differ from PriceGems (Winter Sale, 15-31 Dec 2025, 30% off).
Deliberate NULLs/gaps: some players with no Country, 12 with no Tier, 21 who never played, 40 who never bought,
5 characters with no items, 1 character (released 2026-09-22) with no matches, 8 universal items.
`data.json` is about 267 KB.

## Questions (100, all 49 skills, 2+ each)
`site/datasets/games/questions.json` is built by `python3 concepts/worlds/games/build_questions.py` (sections G1-G11 follow the Path order; the 12 original hand-written questions are kept in `old_questions.json` and re-homed). `node concepts/worlds/games/verify.js [--checks]` runs every reference query through `site/engine.js`, checks rows, determinism (reversed table order, ORDER BY ties), unique ids and 2+ primary-skill questions per skill. Skill tags live in `tags.json` -> `tag_overrides.json` (`games:` keys) -> `skill_tags.json` and `site/skills.json`.
