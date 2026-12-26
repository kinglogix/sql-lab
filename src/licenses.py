"""The one list of third-party credits. The About page and THIRD_PARTY_LICENSES.txt are both made from it
(full texts: src/licenses/*.txt, copied verbatim from each project)."""
import pathlib

TEXTS = pathlib.Path(__file__).resolve().parent / 'licenses'

# name, what it is for, copyright holder, licence, text files, note
ITEMS = [
    ('Northwind sample data', 'The tables you practice on (Microsoft SQL Server Sample Code).', '© Microsoft Corporation', 'MIT', ['northwind'],
     'Converted for SQL Lab from a SQL Server script into a browser format; some columns are left out.'),
    ('sql.js', 'Runs the database inside your browser.', '© 2017 sql.js authors', 'MIT', ['sqljs', 'sqljs-authors'], 'The authors list follows the license.'),
    ('SQLite', 'The database engine inside sql.js.', 'Its authors disclaim copyright', 'Public domain', ['sqlite'], ''),
    ('Emscripten runtime', 'Support code compiled into sql.js.', '© Emscripten authors', 'MIT or University of Illinois/NCSA', ['emscripten'], ''),
    ('musl C library', 'Part of the Emscripten runtime inside sql.js.', '© Rich Felker and others', 'MIT', ['musl'], ''),
    ('CodeMirror 5', 'The SQL editor.', '© Marijn Haverbeke and others', 'MIT', ['codemirror'], ''),
    ('Fredoka', 'Headings.', '© 2016 The Fredoka Project Authors', 'SIL OFL 1.1', ['fredoka'], 'Unmodified subset files, as shipped by Fontsource.'),
    ('Hanken Grotesk', 'Reading text.', '© 2021 The Hanken Grotesk Project Authors', 'SIL OFL 1.1', ['hanken-grotesk'], 'Unmodified subset files, as shipped by Fontsource.'),
    ('JetBrains Mono', 'Code.', '© 2020 The JetBrains Mono Project Authors', 'SIL OFL 1.1', ['jetbrains-mono'], 'Unmodified subset files, as shipped by Fontsource.'),
    ('Capacitor and its plugins', 'Turns SQL Lab into the phone app.', '© Drifty Co.', 'MIT', ['capacitor'], 'Used in the Android and iPhone apps only.'),
    ('AndroidX libraries', 'Android screens, notifications and the start screen.', '© The Android Open Source Project', 'Apache 2.0', ['apache-2.0'], 'Used in the Android app only.'),
    ('UI sounds: SND01 "sine"', 'Soft taps and chimes.', 'Yasuhiro Tsuchiya; SND (snd.dev), Dentsu Inc.', "SND terms of use", ['snd'], ''),
]

def items():
    return [{'name': n, 'use': u, 'holder': h, 'licence': l, 'note': note,
             'text': '\n\n'.join((TEXTS / (f + '.txt')).read_text(encoding='utf-8').strip('\n') for f in files)}
            for n, u, h, l, files, note in ITEMS]

def notices():
    out = ['SQL Lab: third-party software, data, fonts and sounds', '',
           'SQL Lab itself: © 2026 Biscuit & Bracket. All rights reserved. Starfall Arena, Sky and the study-room art are original to SQL Lab.']
    for i in items():
        out += ['', '=' * 72, i['name'], i['use'], i['holder'], 'License: ' + i['licence']] + ([i['note']] if i['note'] else []) + ['=' * 72, '', i['text']]
    return '\n'.join(out) + '\n'
