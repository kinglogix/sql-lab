"""A new learner's first screen is Sky's treat shelf, then one real query, then name and level (test/shelf_opening.py and first_query.py cover
them). Suites that are walking to name and level call this to skip past. Name and level share one screen:
fill #welcomeName (optional), then tap a level or "Just look around", which saves the name."""

LEVELS = '#homeLevel .hlv'
FIRST_STEP = '#shelf, #firstQuery, ' + LEVELS
SKIPS = '#sh-know, #fqSkip'

async def past_first_query(pg):
    await pg.wait_for_selector(FIRST_STEP)
    if await pg.locator(SKIPS).count():
        await pg.locator(SKIPS).first.click()
        await pg.wait_for_selector(LEVELS)

def past_first_query_sync(pg):   # pg: a sync page or frame locator
    pg.locator(FIRST_STEP).first.wait_for()
    if pg.locator(SKIPS).count():
        pg.locator(SKIPS).first.click()
        pg.locator(LEVELS).first.wait_for()
