#!/usr/bin/env python3
"""src/ を1つのHTML（dist/index.html）にまとめる"""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'
order = ['store.js', 'data.js', 'engine.js', 'batball.js', 'pitching.js', 'body.js', 'season.js', 'scout.js', 'bgm_home.js', 'field.js', 'batview.js', 'batter_img.js', 'sprites.js', 'view3d.js', 'ui.js']
scripts = '\n'.join('<script>\n' + (src / f).read_text(encoding='utf-8') + '\n</script>' for f in order)
scripts += "\n<script>BB.boot();</script>"
html = (src / 'index.html').read_text(encoding='utf-8').replace('<!--SCRIPTS-->', scripts)
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print('built', out, len(html) // 1024, 'KB')
