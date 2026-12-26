"""The one contact address is CONTACT in src/about.js. This puts it on the privacy page (a static file) at build time."""
import html, pathlib, re

def read(about_js=pathlib.Path(__file__).with_name('about.js')):
    m = re.search(r"var CONTACT = '([^'\\]*)';", about_js.read_text())
    assert m, 'CONTACT not found in src/about.js'
    return m.group(1)

def privacy(page, contact):
    assert page.count('<!--CONTACT-->\n') == 1
    block = '' if not contact else (
        '<p>Or write to <span id="ctaddr" style="user-select:all;-webkit-user-select:all;overflow-wrap:anywhere">%s</span> '
        '<button type="button" id="ctcopy" style="font:inherit;min-height:44px;padding:4px 14px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--text)">Copy</button>%s</p>\n'
        "<script>document.getElementById('ctcopy').onclick=function(){var b=this,t=document.getElementById('ctaddr');"
        "function hand(){var r=document.createRange();r.selectNodeContents(t);getSelection().removeAllRanges();getSelection().addRange(r)}"
        "try{navigator.clipboard.writeText(t.textContent).then(function(){b.textContent='Copied'},hand)}catch(e){hand()}}</script>\n") % (html.escape(contact), '<br><small>Placeholder: this address isn\u2019t working yet.</small>' if contact.endswith('.example') else '')
    return page.replace('<!--CONTACT-->\n', block)
