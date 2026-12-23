"""First run opens on a "first query" screen, before the name and level questions (test/first_query.py covers it).
Suites that are walking to those questions call this to Skip past it."""

FIRST_STEP = '#firstQuery, #nameAsk, #homeLevel .hlv'

async def past_first_query(pg):
    await pg.wait_for_selector(FIRST_STEP)
    if await pg.locator('#fqSkip').count():
        await pg.locator('#fqSkip').click()
        await pg.wait_for_selector('#nameAsk, #homeLevel .hlv')

def past_first_query_sync(pg):   # pg: a sync page or frame locator
    pg.locator(FIRST_STEP).first.wait_for()
    if pg.locator('#fqSkip').count():
        pg.locator('#fqSkip').click()
        pg.locator('#nameAsk, #homeLevel .hlv').first.wait_for()
