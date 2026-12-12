#!/usr/bin/env python3
"""src/ を1つのHTML（dist/index.html）にまとめる"""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'
order = ['store.js', 'data.js', 'engine.js', 'batball.js', 'pitching.js', 'body.js', 'season.js', 'scout.js', 'bgm_home.js', 'field.js', 'batview.js', 'sprites.js', 'batter_pix.js', 'view3d.js', 'vendor/gsap.min.js', 'champion.js', 'ui.js']
scripts = '\n'.join('<script>\n' + (src / f).read_text(encoding='utf-8') + '\n</script>' for f in order)
scripts += "\n<script>BB.boot();</script>"
html = (src / 'index.html').read_text(encoding='utf-8').replace('<!--SCRIPTS-->', scripts)
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print('built', out, len(html) // 1024, 'KB')
# BGMのmp3は別ファイルとして dist/bgm/ に置く（ページ本体に埋め込まない）
import shutil
shutil.copytree(src / 'bgm', root / 'dist' / 'bgm', dirs_exist_ok=True)

# テスト版：世界大会／宇宙大会からスタートできる（同じゲームに、タイトルの「○○から始める」ボタンを足したもの）
for kind in ('hub',):
    t = html.replace('<!--SCRIPTS-->', '', 1) if False else html.replace('<script>\n' + (src / 'store.js').read_text(encoding='utf-8'), "<script>window.BB_TEST_START='" + kind + "';</script>\n<script>\n" + (src / 'store.js').read_text(encoding='utf-8'), 1)
    t = t.replace('<title>打つだけ高校野球</title>', '<title>' + {'world': '世界大会テスト版', 'space': '宇宙大会テスト版', 'hub': 'テスト専用画面'}[kind] + '</title>', 1)
    o = root / 'dist' / ('test.html')
    o.write_text(t, encoding='utf-8')
    print('built', o, len(t) // 1024, 'KB')
