"""First run shows a "first query" screen between the name and level questions (test/first_query.py covers it).
Suites that are walking to the level question call this to Skip past it."""

FIRST_STEP = '#firstQuery, #homeLevel .hlv'

async def past_first_query(pg):
    await pg.wait_for_selector(FIRST_STEP)
    if await pg.locator('#fqSkip').count(): await pg.locator('#fqSkip').click()

def past_first_query_sync(pg):   # pg: a sync page or frame locator
    pg.locator(FIRST_STEP).first.wait_for()
    if pg.locator('#fqSkip').count(): pg.locator('#fqSkip').click()
