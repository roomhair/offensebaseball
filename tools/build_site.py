#!/usr/bin/env python3
"""ブラウザ版（roomhaird.com の「部屋」に置くサイト）を site/utsudake/ に組み立てる。

  python3 tools/build_site.py          … dist/index.html を作り直してから、site/utsudake/ を作る

・ゲーム本体（src/・dist/）は書き換えない。変換は、site/utsudake/ のコピーにだけ行う。
・強奪高校野球（roomhair/highbaseball-game の highschool/）と同じ作り：
    - URL はすべて https://roomhaird.com/utsudake/（canonical・og:url・og:image・構造化データ）
    - <head> に AdSense のタグを直書き（審査用。ads.js だけでは審査コードが存在しないため）
    - 広告は部屋の共通ファイル ../js/ads.js（楽天アフィリエイト）。枠は ad-footer の1つだけ
    - 広告が出たときだけ「アフィリエイト広告を利用しています」の一文を出す（ads.js が出し分ける）
    - フッターに部屋トップ・プライバシーポリシー・お問い合わせへのリンク
・試合中など、打つ・選ぶ操作が続く画面では広告の枠を隠す（誤タップは規約違反になるため）。
  広告を出すのは AD_SCREENS の画面だけで、どれも枠はページのいちばん下（ボタンから離れた場所）。
・BGM（24MB）は git に二重に入れないよう、site/utsudake/bgm/ は .gitignore してある。
  本番に置くときは dist/bgm/ を utsudake/bgm/ にコピーする（site/README.md の手順・同期ワークフロー参照）。
どの差し込みも、探している箇所が見つからなければ止まる（ゲームの構造が変わったとき気づけるように）。
"""
import json, pathlib, shutil, subprocess, sys

SLUG = 'utsudake'                                   # 本番での置き場所 https://roomhaird.com/utsudake/
BASE = 'https://roomhaird.com/' + SLUG + '/'
ADSENSE_CLIENT = 'ca-pub-1646091398696967'          # 部屋の AdSense（強奪高校野球と同じ）
AD_SCREENS = ['title', 'home', 'result', 'tourneyEnd', 'seasonEnd', 'records', 'bracket', 'tourneyStats']

TITLE = '打つだけ高校野球｜タイミングよく打つだけの高校野球育成ゲーム【無料・ブラウザで遊べる】'
DESC = ('打つだけ高校野球は、投手の球にタイミングを合わせて「打つ」だけで遊べる高校野球の育成シミュレーションゲーム。'
        '部員を育てて夏の地方大会と全国大会を勝ち抜き、卒業生はプロ野球選手に。スマホ・PCのブラウザで、無料・登録なしで遊べます。')
OG_TITLE = '打つだけ高校野球｜高校野球の育成ゲーム'
OG_DESC = 'タイミングよく打って、部員を育てて、全国の頂点へ。無料・登録なし、ブラウザで遊べます。'

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'site' / SLUG
assets = root / 'site' / 'assets'


def die(msg):
    print('build_site: ' + msg, file=sys.stderr)
    sys.exit(1)


def swap(text, a, b, what):
    if text.count(a) != 1:
        die(what + ' の差し込み位置が見つかりません（' + str(text.count(a)) + '件）')
    return text.replace(a, b)


subprocess.run([sys.executable, str(root / 'tools' / 'build.py')], check=True, stdout=subprocess.DEVNULL)
dist = (root / 'dist' / 'index.html').read_text(encoding='utf-8')
for f in ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'ogp.png']:
    if not (assets / f).exists():
        die('site/assets/' + f + ' がありません（tools/make_site_icons.py・tools/make_site_ogp.cjs で作る）')

SPLIT = '<div id="app"></div>'
if SPLIT not in dist:
    die('<div id="app"> が見つかりません')
head, body = dist[:dist.index(SPLIT)], dist[dist.index(SPLIT):]
head = swap(head, '<title>打つだけ高校野球</title>\n', '', '<title>')
head = swap(head, '<meta name="claude:viewport-fit-sides" content="cover">\n', '', 'claude.ai 用の meta')

ld = {
    '@context': 'https://schema.org', '@type': 'VideoGame', 'name': '打つだけ高校野球',
    'alternateName': 'Utsudake Koukou Yakyuu', 'url': BASE, 'image': BASE + 'ogp.png',
    'description': '投手の球にタイミングを合わせて打つだけで遊べる、高校野球の育成シミュレーションゲーム。部員を育てて全国大会を目指し、卒業生はプロ野球選手に。',
    'inLanguage': 'ja', 'genre': ['シミュレーション', 'スポーツ', '育成'], 'gamePlatform': 'Web browser',
    'applicationCategory': 'Game', 'operatingSystem': 'Any', 'playMode': 'SinglePlayer', 'isAccessibleForFree': True,
    'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'JPY'},
    'isPartOf': {'@type': 'WebSite', 'name': '部屋', 'url': 'https://roomhaird.com/'},
}

top = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>{TITLE}</title>
<meta name="description" content="{DESC}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="{BASE}">
<meta name="theme-color" content="#0f5536">
<meta name="format-detection" content="telephone=no">

<meta property="og:type" content="website">
<meta property="og:site_name" content="部屋">
<meta property="og:locale" content="ja_JP">
<meta property="og:title" content="{OG_TITLE}">
<meta property="og:description" content="{OG_DESC}">
<meta property="og:url" content="{BASE}">
<meta property="og:image" content="{BASE}ogp.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{OG_TITLE}">
<meta name="twitter:description" content="{OG_DESC}">
<meta name="twitter:image" content="{BASE}ogp.png">

<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">

<!-- 検索エンジン向けの構造化データ -->
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=2)}
</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE_CLIENT}"
     crossorigin="anonymous"></script>
'''

ad_css = '''<style>
/* ===== 部屋（roomhaird.com）版：広告とフッター ===== */
/* 短い画面（試合結果・特訓の結果など）でも、広告がボタンのすぐ下に来ないよう、広告は最低でも1画面ぶん下に置く（誤タップ防止） */
#app { min-height: 100vh; min-height: 100svh; box-sizing: border-box; }
.ad-slot { display: block; max-width: 760px; margin: 28px auto 8px; padding: 0 16px; text-align: center; }
.ad-slot[hidden] { display: none; }
.ad-label { display: block; margin-bottom: 6px; font-size: 10px; font-weight: 700; letter-spacing: .16em; color: var(--ink-3); }
.ad-slot .ad-body { min-height: 100px; overflow: hidden; color: #333; }
.ad-slot .ad-body a { color: #1a5fb4; }
.ad-slot .ad-body .ad-scale { width: max-content; max-width: none; transform-origin: top left; }
.ad-slot img, .ad-slot iframe { max-width: 100%; border: 0; }
.ad-slot.is-placeholder .ad-body { border: 1px dashed var(--line); color: var(--ink-3); font-size: 12px; display: grid; place-items: center; }
.ad-disclosure { max-width: 760px; margin: 0 auto 12px; padding: 0 16px; text-align: center; font-size: 11px; line-height: 1.7; color: var(--ink-3); }
.ad-disclosure[hidden] { display: none; }
/* 広告は、操作が続く画面（試合・オーダー・特訓など）では出さない。出してよい画面は build_site.py の AD_SCREENS */
.site-ad { display: none !important; }
@@OK@@ { display: block !important; }
.site-footer { max-width: 1100px; margin: 8px auto 0; padding: 18px 16px calc(24px + env(safe-area-inset-bottom, 0px)); text-align: center; font-size: 12px; color: var(--ink-3); border-top: 1px solid var(--line); }
.site-footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 18px; margin-bottom: 8px; }
.site-footer a { color: var(--ink-2); text-decoration: none; font-weight: 700; }
.site-footer a:hover { text-decoration: underline; }
.site-footer p { margin: 0; }
</style>
'''
# 出してよい画面以外では、広告の枠と表示義務の一文を隠す（ads.js が hidden を外したものだけ出す）
ad_css = ad_css.replace('@@OK@@', ', '.join(f'html[data-screen="{s}"] .site-ad:not([hidden])' for s in AD_SCREENS))

foot = '''<aside id="ad-footer" class="ad-slot site-ad" hidden><span class="ad-label">広告</span><div class="ad-body"></div></aside>
<p id="ad-disclosure" class="ad-disclosure site-ad" hidden>当サイトはアフィリエイト広告（楽天アフィリエイト）を利用しています。</p>
<footer class="site-footer">
  <nav>
    <a href="../">← 部屋トップ</a>
    <a href="../privacy.html">プライバシーポリシー</a>
    <a href="../contact.html">お問い合わせ</a>
  </nav>
  <p><span style="display:inline-block">実在の大会・学校・選手とは</span><span style="display:inline-block">関係のない架空のシミュレーションです。</span></p>
</footer>
'''
body = swap(body, '<div id="modal-root"></div>\n', '<div id="modal-root"></div>\n' + foot, 'モーダルの置き場所')
# 部屋の共通の広告（楽天アフィリエイト）。読み込めなくても（試遊・広告ブロック）ゲームは動く
body = swap(body, '<script>BB.boot();</script>',
            '<script>BB.boot();</script>\n<script src="../js/ads.js"></script>\n'
            '<script>try { if (typeof ADS !== \'undefined\') ADS.init(); } catch (e) { }</script>', '起動の呼び出し')

# 見た目（CSS）は別ファイル style.css にする。<head> を小さく保つため
# （本番の check-adsense.sh は <head> を sed | grep -q で調べるので、<head> が大きいと途中で切れて誤検知する）
import re
css_parts = re.findall(r'<style>\n?(.*?)</style>\n?', head + ad_css, flags=re.S)
if len(css_parts) < 2:
    die('ゲームの <style> が見つかりません')
head = re.sub(r'<style>.*?</style>\n?', '', head, flags=re.S)
css = '\n'.join(c.strip('\n') for c in css_parts) + '\n'
html = top + head + '<link rel="stylesheet" href="style.css">\n</head>\n<body>\n' + body + '\n</body>\n</html>\n'
for bad in ['claude:viewport', "window.BB_TEST_START='"]:
    if bad in html:
        die('サイト版に残ってはいけない記述があります: ' + bad)

if out.exists():
    for p in out.iterdir():
        if p.name != 'bgm':
            shutil.rmtree(p) if p.is_dir() else p.unlink()
out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(html, encoding='utf-8')
(out / 'style.css').write_text(css, encoding='utf-8')
# 公開用なので、JavaScript・CSS のコメント（開発メモ）を取り除く（tools/strip_comments.cjs。構文が壊れたら止まる）
subprocess.run(['node', str(root / 'tools' / 'strip_comments.cjs'), str(out / 'index.html'), str(out / 'style.css')], check=True, stdout=subprocess.DEVNULL)
for f in ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'ogp.png']:
    shutil.copy(assets / f, out / f)
(out / 'site.webmanifest').write_text(json.dumps({
    'name': '打つだけ高校野球', 'short_name': '打つだけ高校野球', 'lang': 'ja', 'start_url': './', 'scope': './',
    'display': 'standalone', 'background_color': '#eef3ef', 'theme_color': '#0f5536',
    'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
              {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'}],
}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
# BGM（git には入れない。試遊と本番の同期のときに使う）
shutil.copytree(root / 'dist' / 'bgm', out / 'bgm', dirs_exist_ok=True)
print('built', out / 'index.html', len(html) // 1024, 'KB')
