"""SQL Lab launcher: serves the app on this computer and opens it in its own window.
Double-click "Start SQL Lab" (Windows) or "Start SQL Lab.command" (Mac). Close this window to stop SQL Lab.
Needs Python 3 (free from python.org). Nothing is sent anywhere: the app and your progress stay on this computer."""
import http.server, os, shutil, socketserver, subprocess, sys, threading, webbrowser
from pathlib import Path

APP = Path(__file__).resolve().parent / 'app'
PORT = int(os.environ.get('SQLLAB_PORT', '8642'))   # keep it the same: your progress is saved per address
URL = f'http://localhost:{PORT}/'

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2'}
    def __init__(self, *a, **k): super().__init__(*a, directory=str(APP), **k)
    def log_message(self, *a): pass

def open_app():
    # Chrome or Edge "app mode" gives SQL Lab its own window; otherwise the normal browser.
    cands = ['chrome', 'google-chrome', 'msedge', 'microsoft-edge', 'chromium']
    paths = [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
             r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
             '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
    for c in [shutil.which(x) for x in cands] + paths:
        if c and Path(c).exists():
            try: subprocess.Popen([c, f'--app={URL}']); return
            except OSError: pass
    webbrowser.open(URL)

if __name__ == '__main__':
    try:
        srv = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), Handler)
    except OSError:
        print(f'SQL Lab already seems to be running. Opening {URL}'); open_app(); sys.exit(0)
    print(f'SQL Lab is running at {URL}\nKeep this window open while you use it; close it to stop.')
    threading.Timer(0.6, open_app).start()
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
