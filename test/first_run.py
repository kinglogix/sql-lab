"""First run opens on a "first query" screen, before the name and level screen (test/first_query.py covers it).
Suites that are walking to that screen call this to Skip past it. Name and level share one screen:
fill #welcomeName (optional), then tap a level or "Just look around", which saves the name."""

LEVELS = '#homeLevel .hlv'
FIRST_STEP = '#firstQuery, ' + LEVELS

async def past_first_query(pg):
    await pg.wait_for_selector(FIRST_STEP)
    if await pg.locator('#fqSkip').count():
        await pg.locator('#fqSkip').click()
        await pg.wait_for_selector(LEVELS)

def past_first_query_sync(pg):   # pg: a sync page or frame locator
    pg.locator(FIRST_STEP).first.wait_for()
    if pg.locator('#fqSkip').count():
        pg.locator('#fqSkip').click()
        pg.locator(LEVELS).first.wait_for()
