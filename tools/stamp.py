"""Cache-busting: stamps ?v=<content hash> on every script import and stylesheet link, so a deploy never mixes new
pages with old cached scripts (GitHub Pages caches for 10 minutes). Run before every commit: py tools/stamp.py"""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
files = sorted(list((root / 'js').glob('*.js')) + [root / 'css' / 'site.css'] + sorted(root.glob('*.html')))
strip = lambda s: re.sub(r'\?v=[0-9a-f]{10}', '', s)
h = hashlib.sha1()
for f in files:
    h.update(strip(f.read_text(encoding='utf-8')).encode())
v = h.hexdigest()[:10]
for f in files:
    s = strip(f.read_text(encoding='utf-8'))
    if f.suffix == '.js':
        s = re.sub(r"""(from\s+'|import\(')(\./[a-z0-9-]+\.js)'""", rf"\1\2?v={v}'", s)
    elif f.suffix == '.html':
        s = re.sub(r'((?:src|href)="(?:js/[a-z0-9-]+\.js|css/site\.css))"', rf'\1?v={v}"', s)
    f.write_text(s, encoding='utf-8', newline='\n')
print('stamped', v)
