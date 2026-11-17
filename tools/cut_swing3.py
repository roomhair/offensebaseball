# ユーザー提供の打者3コマ（構え・タメ・振り抜き）から、タメと振り抜きの打者を切り抜いて src/batter_img.js を作る
# 構えは既存の assets/batter_stance.png（同じイラストから切り抜いたもの）を使う。
# 位置合わせ：
#   構えの画像(1_stance.png)上で batter_stance.png は 2倍・左上(162,955) に一致（テンプレート照合で計測）。
#   タメ・振り抜きはヘルメットの上から足の裏までの高さで縮尺を合わせ、地面に着いている足の裏を構えの同じ足に重ねる。
#   ゲーム内の座標：構えの絵を (-49,-182) に 96x190 で描く ⇒ 1_stance.png の座標 p → -49 + (p-162)/6
import numpy as np, cv2, json, base64, io
from PIL import Image, ImageFilter
D = 'assets/ref/swing3/'
FR = {
  # 名前: (ファイル, 縮尺, 元画像の足の位置, 1_stance.png 上の対応する足の位置, 胸の穴を埋める)
  'load':  ('2_load.jpg',   870 / 637 * 1.06, (320, 885), (470, 2050), True),
  'swing': ('3_follow_v2.png', 1.06 * 886 / 960, (705, 1060), (565, 1865), False),
}
def cut(fn, fill_upper):
    im = Image.open(D + fn).convert('RGB'); a = np.asarray(im).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > r + 10) & (g > b + 15)
    orange = (r > 120) & (r - g > 45) & (g - b > 35)
    shadow = (r > 60) & (r - g > 30) & (g - b > 20) & (r < 200)
    white = (r > 215) & (g > 215) & (b > 205) & (np.abs(r - b) < 22)
    fg = (~(green | orange | shadow | white)).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); m = (lab == k).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    bb0 = cv2.boundingRect(m)
    inv = (255 - m).astype(np.uint8); n2, l2, s2, c2 = cv2.connectedComponentsWithStats(inv)
    for j in range(1, n2):
        x, y, w, h, ar = s2[j]
        inner = x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0]
        upper = c2[j][1] < bb0[1] + bb0[3] * 0.45
        if inner and (ar < 6000 or (fill_upper and upper and ar < 40000)): m[l2 == j] = 255
    alpha = Image.fromarray(m).filter(ImageFilter.GaussianBlur(0.8))
    o = im.convert('RGBA'); o.putalpha(alpha); bb = o.getbbox(); return o.crop(bb), bb
def g(p): return [-49 + (p[0] - 162) / 6, -182 + (p[1] - 955) / 6]
meta = {}; src = {}
for name, (fn, s, foot, foot1, fill) in FR.items():
    o, bb = cut(fn, fill)
    p0 = (foot1[0] + (bb[0] - foot[0]) * s, foot1[1] + (bb[1] - foot[1]) * s)
    x0, y0 = g(p0); w = o.width * s / 6; h = o.height * s / 6
    meta[name] = dict(x=round(x0, 2), y=round(y0, 2), w=round(w, 2), h=round(h, 2))
    o = o.resize((max(1, round(w * 3)), max(1, round(h * 3))), Image.LANCZOS)  # 構えの絵と同じ 3px/単位
    o.save('assets/batter_%s.png' % name, optimize=True)
def b64(p):
    return 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
for k in ['stance', 'nobat', 'load', 'swing']: src[k] = b64('assets/batter_%s.png' % k)
js = '/* 打者の画像（ユーザー提供のイラストから切り出し。tools/cut_batter.py・tools/cut_swing3.py で生成） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps(src) + ';\n'
js += '  BB.BATTER_GEN = ' + json.dumps(meta) + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print(meta)
