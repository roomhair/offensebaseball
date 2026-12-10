#!/usr/bin/env python3
"""ブラウザ版（roomhaird.com に置くサイト）のアイコンを、アプリと同じ絵（app/assets/icon-source.png）から作る。
出力：site/assets/ に favicon.ico・favicon-32.png・apple-touch-icon.png・icon-192.png・icon-512.png"""
import pathlib
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent
src = Image.open(root / 'app' / 'assets' / 'icon-source.png').convert('RGB')
w, h = src.size; s = min(w, h)
sq = src.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
out = root / 'site' / 'assets'; out.mkdir(parents=True, exist_ok=True)
for name, n in [('favicon-32.png', 32), ('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)]:
    sq.resize((n, n), Image.LANCZOS).save(out / name, optimize=True)
sq.resize((48, 48), Image.LANCZOS).save(out / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('icons ->', out)
