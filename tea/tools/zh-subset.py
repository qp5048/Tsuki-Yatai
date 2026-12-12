"""Collect every Chinese character used by the Hui Ji pages and write it
into the Noto Serif SC link, so Google Fonts serves only those glyphs.
Run from the repo root:  python tea/tools/zh-subset.py
"""
import pathlib
import re
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
chars = set()
for f in list(ROOT.glob('*.html')) + list(ROOT.glob('js/*.js')):
    chars.update(c for c in f.read_text(encoding='utf-8') if '㐀' <= c <= '鿿')
text = urllib.parse.quote(''.join(sorted(chars)))
href = f'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@900&display=swap&text={text}'
pattern = re.compile(r'<link data-zh href="[^"]*"')
for page in ROOT.glob('*.html'):
    src = page.read_text(encoding='utf-8')
    new = pattern.sub(f'<link data-zh href="{href}"', src)
    if new != src:
        page.write_text(new, encoding='utf-8', newline='\n')
        print('updated', page.name)
print(len(chars), 'characters')
