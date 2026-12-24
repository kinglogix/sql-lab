"""An installed app must switch releases even when HTTP cache entries are fresh."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class CachedSite(SimpleHTTPRequestHandler):
    def end_headers(self):
        policy = 'no-store' if self.path.endswith('/sw.js') else 'public, max-age=3600'
        self.send_header('Cache-Control', policy)
        super().end_headers()

    def log_message(self, *args):
        pass


def check_release(page, app, url):
    page.goto(url)   # someone who already uses the app: for a new visitor Sky's shelf stands in front of the note
    page.evaluate("Object.entries({level: 'new', firstQuery: 'done', homeStarted: true, askedName: true}).forEach(([k, v]) => localStorage.setItem('nwlab.' + k, JSON.stringify(v)))")
    page.reload()
    page.wait_for_function('window.__swReg && navigator.serviceWorker.controller')
    lesson = app / 'learn' / 'fq-01-what-is-a-table.json'
    def current_lesson():
        return page.evaluate("path => fetch(path).then(r => r.text())", 'learn/' + lesson.name)
    original = current_lesson()
    lesson.write_text(original + '\n')
    shell = app / 'index.html'
    worker = app / 'sw.js'
    shell.write_text(shell.read_text() + '\n<script>window.newRelease = true</script>\n')
    worker.write_text(worker.read_text().replace("const CACHE = 'sqllab-", "const CACHE = 'sqllab-next-", 1))
    page.evaluate('window.__swReg.update()')
    refresh = page.locator('.updgo')
    expect(refresh).to_be_visible(timeout=15000)
    for _ in range(2):
        page.reload()
        expect(refresh).to_be_visible()
        assert not page.evaluate('!!window.newRelease'), 'New shell appeared before approval'
        assert current_lesson() == original, 'Lesson changed before the app did'
    with page.expect_navigation(timeout=15000):
        refresh.tap()
    assert page.evaluate('!!window.newRelease'), 'Refresh still serves the old shell'
    assert current_lesson() == lesson.read_text(), 'New shell loaded old lesson content'
    page.context.set_offline(True)
    page.reload()
    assert page.evaluate('!!window.newRelease'), 'New shell unavailable offline'
    assert current_lesson() == lesson.read_text(), 'Updated lesson unavailable offline'
    page.wait_for_function('window.__swReg && navigator.serviceWorker.controller')
    expect(refresh).to_have_count(0)
    print('PASS waiting update, approved switch, offline reload with a warm HTTP cache')


def main():
    with TemporaryDirectory() as folder, sync_playwright() as playwright:
        app = copytree(Path(__file__).resolve().parents[1] / 'dist/app', Path(folder) / 'sql-lab')
        handler = partial(CachedSite, directory=folder)
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True)
                check_release(page, app, f'http://127.0.0.1:{server.server_port}/sql-lab/')
            finally:
                browser.close()
                server.shutdown()


if __name__ == '__main__':
    main()
