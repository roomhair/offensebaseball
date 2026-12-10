# ユーザー提供の打者イラスト（スマホのスクリーンショット：構え・タメ・振り抜き・バント、すべて右打者）から、src/batter_img.js を作る
#   スクリーンショットなので、ほかの絵が写っている部分（上下）を切り落としてから、黒い輪郭の外側（土・芝・白線・ベース・影）を抜く。
#   ホームベースが写っていない絵があるため、大きさと位置は、ひとつ前の打者の絵（assets/ref/batter3_out：ベースの横幅でそろえたもの）に合わせる：
#     ・大きさ：ヘルメットの上〜足の裏の高さを、前の絵の同じコマと同じにする
#     ・横位置：足元（いちばん下の足）の位置を、前の絵の同じコマと同じにする。足の裏は地面（y=8）
import numpy as np, cv2, json, base64
from PIL import Image, ImageFilter
D = 'assets/ref/batter4/'; R = 'assets/ref/batter3_out/'
PARAM = {'swing': (95, 5, 'color')}   # 輪郭が細い絵は、しきい値を上げ、切れ目を大きめにふさぐ
CROP = {'stance': (0, 2556), 'load': (0, 1878), 'swing': (620, 2556), 'bunt': (390, 2556)}   # 縦の範囲（px）

def keep_parts(fg):
    # 打者は、輪郭で区切られたいくつかの塊（腕・バットなど）に分かれることがある：いちばん大きい塊の近くにある、ある程度の大きさの塊は残す。
    #   画面の上端にある小さな塊（スクリーンショットの切り抜きボタン）は捨てる
    n, l, st, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), connectivity=4)
    if n <= 1: return fg
    k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); X, Y, W, H, A = st[k]
    out = np.zeros(fg.shape, bool)
    for j in range(1, n):
        x, y, w, h, ar = st[j]
        if j != k:
            if ar < A * 0.004 or y + h < 170: continue
            if x > X + W + 60 or x + w < X - 400 or y > Y + H or y + h < Y - 400: continue
        out |= (l == j)
    return out

def cutout(a, thr=95, ck=5, mode=''):
    lum = a.mean(axis=2); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    brown = (r - b > 35) & (r >= g) & (lum < 175)   # 土・影（肌は明るいので含めない）
    dark = ((lum < thr) & ~brown).astype(np.uint8) * 255
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((ck, ck), np.uint8))
    free = (dark == 0)
    if mode == 'color':   # 肌など輪郭のない部分があるとき：背景の色（土・芝・白線・影）の画素だけを、端からたどる
        dirt = (r - b > 70) & (r > 140) & (g > 80) & (g < 165)
        grass = (g > r + 15) & (g > b + 30)
        line = (a.min(axis=2) > 232) | ((lum > 205) & (r - b < 110) & (b > 140))   # 白線とその縁（土とまざった色）
        free = free & (dirt | grass | line | brown)
    free = free.astype(np.uint8)
    n, lab = cv2.connectedComponents(free, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~(np.isin(lab, list(border)) & (free > 0))
    fg = keep_parts(fg)
    if mode == 'color':   # 白線（細い）を取り除く：細いものだけ消える「オープニング」をかけ、残った太い部分につながる所だけ戻す
        op = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
        fg = fg & (cv2.dilate(op, np.ones((5, 5), np.uint8)) > 0)
        fg = keep_parts(fg)
    ys = np.where(fg.any(axis=1))[0]; y0 = int(ys.min() + (ys.max() - ys.min()) * 0.7)
    low = np.zeros_like(fg); low[y0:] = True
    fg = fg & ~(low & brown)
    fg = cv2.morphologyEx(fg.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    fg = keep_parts(fg > 0).astype(np.uint8) * 255
    soil = (r - b > 70) & (lum < 175) & (g < 165)   # 輪郭と白線のすき間に残った土（バットは銀色なので含まれない）
    fg = keep_parts((fg > 0) & ~soil).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    fg = cv2.erode(fg, np.ones((3, 3), np.uint8))
    al = Image.fromarray(fg).filter(ImageFilter.GaussianBlur(0.8))
    o = Image.fromarray(a.astype(np.uint8), 'RGB').convert('RGBA'); o.putalpha(al)
    return o.crop(o.getbbox())

def measure(o):
    """ヘルメットの上端（青い部分のいちばん上）・足の裏・足元の横位置（px）"""
    a = np.asarray(o).astype(int); al = a[..., 3] > 128
    blue = al & (a[..., 2] > a[..., 0] + 60) & (a[..., 2] > 110)
    ys = np.where(blue.any(axis=1))[0]; top = ys.min()
    yb = np.where(al.any(axis=1))[0]; bot = yb.max(); y0 = bot - max(3, int(len(yb) * 0.04))
    xs = np.where(al[y0:bot + 1].any(axis=0))[0]
    return top, bot, xs.mean()

old = json.load(open(R + 'meta.json'))
meta, src = {}, {}
for k in ['stance', 'load', 'swing', 'bunt']:
    # 前の絵（6px/単位）：ヘルメット上端〜足の裏の高さと、足元の位置（単位）
    oo = Image.open(R + k + '.png').convert('RGBA'); t0, b0, f0 = measure(oo); M = old[k]
    hU = (b0 - t0) / 6.0 * (M['h'] * 6 / oo.height); footU = M['x'] + f0 / oo.width * M['w']
    a = np.asarray(Image.open(D + k + '.png').convert('RGB')).astype(np.int32)
    y0, y1 = CROP[k]; a = a[y0:y1]
    o = cutout(a, *PARAM.get(k, (95, 5, ''))); t, b, f = measure(o)
    s = hU / (b - t)
    w, h = o.width * s, o.height * s
    x0 = footU - f * s; yy = 8 - h
    meta[k] = dict(x=round(x0, 2), y=round(yy, 2), w=round(w, 2), h=round(h, 2))
    o2 = o.resize((max(1, round(w * 6)), max(1, round(h * 6))), Image.LANCZOS)
    o2 = o2.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    o2.save('assets/batter_%s.png' % k, optimize=True)
    src[k] = 'data:image/png;base64,' + base64.b64encode(open('assets/batter_%s.png' % k, 'rb').read()).decode()
js = '/* 打者の画像（ユーザー提供のイラストから切り出し。tools/cut_batter4.py で生成） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps(src) + ';\n  BB.BATTER_GEN = ' + json.dumps(meta) + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print(meta)
