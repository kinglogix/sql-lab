"""Navigation and feedback in the standalone build.

Run after building dist/app with python3 test/navigation.py.
Set SHOTS to a directory to capture the four Practice layouts.
"""
import re
import asyncio
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.async_api import async_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
SHOTS = os.environ.get("SHOTS")
LAYOUTS = [
    ("phone_day", 390, 844, True, "day"),
    ("phone_night", 390, 844, True, "night"),
    ("unfolded_day", 884, 1000, True, "day"),
    ("desktop_day", 1440, 900, False, "day"),
]
LONG_QUERY = "SELECT OrderID, ShipCountry\nFROM dbo.Orders\nORDER BY OrderID;"
CORRECT_QUERY = "SELECT CompanyName, City\nFROM dbo.Suppliers\nORDER BY SupplierID;"
EDITOR = "#main .CodeMirror"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


async def show(page, target, scroller, occluders=()):
    """Wait for the full target to be inside the unobscured scrollport."""
    await page.wait_for_function(
        """([target, scroller, occluders]) => {
            const el = document.querySelector(target);
            if (!el || !el.getClientRects().length) return false;
            const rect = el.getBoundingClientRect();
            const port = document.querySelector(scroller).getBoundingClientRect();
            const bottom = Math.min(innerHeight, port.bottom, ...occluders.flatMap(selector => {
                const bar = document.querySelector(selector);
                return bar && bar.getClientRects().length && getComputedStyle(bar).position === 'fixed'
                    ? [bar.getBoundingClientRect().top] : [];
            }));
            return rect.top >= Math.max(0, port.top) - 1 && rect.bottom <= bottom + 1;
        }""",
        arg=[target, scroller, list(occluders)],
        timeout=3500,
    )


async def edit(page, sql):
    await page.locator(EDITOR).evaluate(
        """(node, sql) => {
            node.CodeMirror.setValue(sql);
            node.CodeMirror.setCursor({line: 1, ch: 4});
        }""",
        sql,
    )


async def unchanged_editor(page, sql):
    state = await page.locator(EDITOR).evaluate(
        """(node) => {
            const {line, ch} = node.CodeMirror.getCursor();
            return {sql: node.CodeMirror.getValue(), cursor: {line, ch}};
        }""",
    )
    assert state == {"sql": sql, "cursor": {"line": 1, "ch": 4}}, state


async def scroll_down(page, selector, may_fit=False):
    if may_fit and await page.locator(selector).evaluate("node => node.scrollHeight - node.clientHeight <= 35"):
        return   # side by side on an open fold, the question, query and result all fit: nothing to scroll
    scroll = await page.locator(selector).evaluate(
        "node => { node.scrollTop = node.scrollHeight; return node.scrollTop; }",
    )
    assert scroll > 35, f"{selector} could not scroll far enough to exercise navigation"


async def screenshot(page, name):
    if SHOTS:
        folder = Path(SHOTS)
        folder.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=folder / f"{name}.png", animations="disabled")


async def practice(page, url, name):
    await page.goto(url + "#practice")
    qid = page.locator("#qid")
    await expect(qid).to_have_text("FQ1.1")
    await expect(page.locator(EDITOR)).to_be_visible()
    bars = ("#runset", "#bnav")

    await edit(page, LONG_QUERY)
    await page.locator("#runBtn").click()
    await expect(page.locator("#rmeta")).to_contain_text("830 rows")
    await unchanged_editor(page, LONG_QUERY)
    await show(page, ".results .rhead", "#main", bars)
    await show(page, ".results thead", "#main", bars)
    if name.startswith("unfolded"):   # Run never pushes the query out of sight here
        await show(page, "#qprompt", "#main")
        await show(page, "#main .editor-wrap", "#main")
    await screenshot(page, name + "_run")

    # Returning to the same question keeps its scroll and cursor.
    top = await page.locator("#main").evaluate("e => e.scrollTop")
    await page.goto(url + "#home")
    await page.locator("#home").wait_for()
    await page.go_back()
    await page.locator("#main").wait_for()
    await page.wait_for_function("y => Math.abs(document.querySelector('#main').scrollTop - y) < 3", arg=top)
    await unchanged_editor(page, LONG_QUERY)

    # DOM activation preserves the deep scroll position before the app handles
    # navigation. A Playwright click would scroll the pager into view first.
    await scroll_down(page, "#main", name.startswith("unfolded"))
    await page.locator("#nextBtn").evaluate("button => button.click()")
    await expect(qid).to_have_text("FQ1.2")
    await show(page, "#qprompt", "#main", bars)
    await screenshot(page, name + "_next")

    await edit(page, LONG_QUERY)
    await page.locator("#runBtn").click()
    await expect(page.locator("#rmeta")).to_contain_text("830 rows")
    await scroll_down(page, "#main", name.startswith("unfolded"))
    await page.locator("#prevBtn").evaluate("button => button.click()")
    await expect(qid).to_have_text("FQ1.1")
    await show(page, "#qprompt", "#main", bars)
    assert await page.locator(EDITOR).evaluate("node => node.CodeMirror.getValue()") == LONG_QUERY

    await page.locator(EDITOR).evaluate("node => node.CodeMirror.setCursor({line: 1, ch: 4})")
    await page.locator("#checkBtn").click()
    await expect(page.locator("#status")).to_contain_text("Not yet")
    await unchanged_editor(page, LONG_QUERY)
    await show(page, "#status", "#main", bars)
    await edit(page, "SELECT InvalidColumn\nFROM dbo.Orders;")
    await page.locator("#runBtn").click()
    await expect(page.locator("#status")).to_contain_text("InvalidColumn")
    await show(page, "#status", "#main", bars)

    await edit(page, CORRECT_QUERY)
    await page.locator("#checkBtn").click()
    await expect(page.locator("#status")).to_contain_text(re.compile("correct", re.I))
    await unchanged_editor(page, CORRECT_QUERY)
    await show(page, "#status", "#main", bars)
    await screenshot(page, name + "_check")
    await page.wait_for_timeout(500)   # a double tap on Check must not skip past the verdict
    await page.locator("#pane .findask .lnk").click()   # the answer first ("Show me")
    await page.get_by_role("button", name="Next question →", exact=True).click()
    await expect(qid).to_have_text("FQ1.2")
    await show(page, "#qprompt", "#main", bars)
    await screenshot(page, name + "_check_next")
    # Change questions before the draft storage debounce has elapsed.
    await page.locator(EDITOR).evaluate("""node => {
        node.CodeMirror.setValue('SELECT fast');
        document.querySelector('#nextBtn').click();
        document.querySelector('#prevBtn').click();
    }""")
    assert await page.locator(EDITOR).evaluate("node => node.CodeMirror.getValue()") == "SELECT fast"
    await show(page, "#qprompt", "#main", bars)
    print("PASS", name, "Practice navigation, cursor, and feedback")


async def lesson(page, url):
    await page.goto(url + "#learn-trn-01-calculated-columns")
    current = page.locator("#lstepper [aria-current=step]")
    await expect(current).to_have_text("Understand")
    await page.locator("#mnext button").click()
    await expect(current).to_have_text("See it")
    await show(page, "#lstepper", "#learnv", ("#mnext", "#bnav"))
    await scroll_down(page, "#learnv")
    await page.locator("#mnext button").click()
    await expect(current).to_have_text("Try it")
    await show(page, "#lstepper", "#learnv", ("#mnext", "#bnav"))
    await screenshot(page, "phone_day_lesson_next")
    print("PASS phone lesson step navigation")


async def return_positions(page, url):
    await page.goto(url + "#path")
    await page.locator(".plist").wait_for()
    await scroll_down(page, "#pathv")
    path_top = await page.locator("#pathv").evaluate("e => e.scrollTop")
    await page.goto(url + "#learn-fq-01-what-is-a-table")
    await page.locator("#lstepper button").nth(1).click()
    editor = page.locator("#learnv .CodeMirror").first
    await editor.evaluate("""node => {
        node.CodeMirror.setValue('SELECT CompanyName FROM Suppliers');
        node.CodeMirror.setCursor({line: 0, ch: 7});
    }""")
    await page.locator("#learnv .runb").first.click()
    await show(page, "#learnv .lresults th", "#learnv", ("#mnext", "#bnav"))
    await scroll_down(page, "#learnv")
    top = await page.locator("#learnv").evaluate("e => e.scrollTop")
    await page.go_back()
    await page.wait_for_function("y => Math.abs(document.querySelector('#pathv').scrollTop - y) < 3", arg=path_top)
    await page.go_forward()
    await editor.wait_for()
    await page.wait_for_function("y => Math.abs(document.querySelector('#learnv').scrollTop - y) < 3", arg=top)
    assert await editor.evaluate("e => [e.CodeMirror.getValue(), e.CodeMirror.getCursor().ch, e.CodeMirror.hasFocus()]") == [
        "SELECT CompanyName FROM Suppliers", 7, False
    ]
    await expect(page.locator("#learnv .lresults tbody tr")).to_have_count(29)
    print("PASS Back and Forward restore Path, lesson, draft and cursor")


async def quick_and_reference(page, url):
    await page.evaluate("""() => { const all = JSON.parse(localStorage.getItem('nwlab.learn') || '{}');
        for (const l of ['fq-01-what-is-a-table', 'fq-02-select-columns', 'fq-03-order-and-top']) all[l] = {steps: {}, tries: {}, startedAt: '2026-01-01', completedAt: '2026-01-01'};
        localStorage.setItem('nwlab.learn', JSON.stringify(all)); }""")   # short sessions use only what was taught
    await page.goto(url + "#home")
    await page.reload()
    await page.locator("#qsBtn").evaluate("b => b.click()")   # a phone hides it beside today's question
    await expect(page.locator("#qsPos")).to_contain_text("1 of")
    await scroll_down(page, "#main")
    await page.locator("#wuSkip").evaluate("b => b.click()")
    await expect(page.locator("#qsPos")).to_contain_text("2 of")
    await show(page, "#wustrip", "#main", ("#runset", "#bnav"))
    await show(page, "#qprompt", "#main", ("#runset", "#bnav"))
    await page.locator('#bnav [data-b="reference"]').click()
    await page.locator('.dtabs [data-d="tables"]').click()
    await scroll_down(page, "#dbody")
    await page.locator('.dtabs [data-d="notes"]').click()
    assert await page.locator("#dbody").evaluate("e => e.scrollTop") == 0
    print("PASS quick session and Reference navigation")


async def cards(page, url):
    # A short viewport allows the first card to scroll even before feedback.
    await page.set_viewport_size({"width": 390, "height": 500})
    await page.goto(url + "#cards-case-when")
    progress = page.locator(".ckdash")
    await expect(progress).to_have_attribute("aria-label", "Card 1 of 5")
    await page.get_by_role("button", name="1", exact=True).click()
    await expect(page.locator(".ckacts [aria-disabled=true]")).to_have_count(0)
    await scroll_down(page, "#cardsv")
    await page.locator(".ckacts .primary").click()
    await expect(progress).to_have_attribute("aria-label", "Card 2 of 5")
    await show(page, ".ckq", "#cardsv", (".ckfoot",))
    await screenshot(page, "phone_day_cards_next")
    print("PASS phone card navigation")


async def main(url):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        for name, width, height, touch, theme in LAYOUTS:
            context = await browser.new_context(
                viewport={"width": width, "height": height},
                has_touch=touch, is_mobile=touch, reduced_motion="reduce",
            )
            await context.add_init_script(
                f"""localStorage.setItem('nwlab.theme', JSON.stringify('{theme}'))""",
            )
            page = await context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            await practice(page, url, name)
            if name == "phone_day":
                await lesson(page, url)
                await return_positions(page, url)
                await quick_and_reference(page, url)
                await cards(page, url)
            assert not errors, errors
            await context.close()


if __name__ == "__main__":
    app = ROOT / "dist" / "app"
    assert (app / "index.html").is_file(), "Build dist/app first"
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=app)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        asyncio.run(main(f"http://127.0.0.1:{server.server_port}/"))
