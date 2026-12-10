# ユーザー提供の打者イラスト（グラウンドの背景つき：構え・タメ・振り抜き・バント、すべて右打者）から、src/batter_img.js を作る
#   背景（土・芝・白線・ホームベース・影）は、黒い輪郭の外側を端から塗りつぶして抜く。
#   向き：4枚とも右打者の向き（そのまま保存。左打者は描画時に左右反転される）。
#   大きさ：絵ごとにカメラの寄り方が違うので、ホームベースの横幅で縮尺をそろえる。構えの絵の高さは、これまでの構えと同じにする。
#   位置：ホームベースの中心を基準に横位置をそろえ、足の裏を地面（y=8）に置く。
import numpy as np, cv2, json, base64
from PIL import Image, ImageFilter
D = 'assets/ref/batter3/'

def load(name):
    a = np.asarray(Image.open(D + name + '.png').convert('RGB')).astype(np.int32)
    return a

def plate(a):
    """ホームベース（白い五角形）の横幅と中心x（px）"""
    wht = (a.min(axis=2) > 235).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(wht, connectivity=4)
    best = None
    for j in range(1, n):
        x, y, w, h, ar = st[j]
        if ar < 20000: continue
        fill = ar / float(w * h)
        if x + w / 2 < a.shape[1] * 0.5: continue           # ベースは右側
        if fill < 0.6: continue                              # 白線（細長い）や打者は除く
        if best is None or ar > best[4]: best = (x, y, w, h, ar)
    x, y, w, h, ar = best
    return w, x + w / 2.0, y

def cutout(a):
    lum = a.mean(axis=2)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    brown = (r - b > 35) & (r >= g)                          # 土・足元の影（茶色）。バットも茶色なので、足元の高さだけで使う
    dark = (lum < 95) & ~brown
    dark = dark.astype(np.uint8) * 255                       # 黒い輪郭
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))   # 輪郭の小さな切れ目をふさぐ
    free = (dark == 0).astype(np.uint8)
    n, lab = cv2.connectedComponents(free, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border)) & (free > 0)
    fg = (~bg).astype(np.uint8)
    n2, l2, s2, _ = cv2.connectedComponentsWithStats(fg, connectivity=4)
    k = 1 + int(np.argmax(s2[1:, cv2.CC_STAT_AREA]))         # いちばん大きい塊＝打者
    fg = (l2 == k)
    ys = np.where(fg.any(axis=1))[0]; y0 = int(ys.min() + (ys.max() - ys.min()) * 0.8)
    low = np.zeros_like(fg); low[y0:] = True
    fg = fg & ~(low & brown)                                  # 足元の影を抜く
    fg = cv2.morphologyEx(fg.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n3, l3, s3, _ = cv2.connectedComponentsWithStats(fg, connectivity=4)
    k = 1 + int(np.argmax(s3[1:, cv2.CC_STAT_AREA])); fg = (l3 == k).astype(np.uint8) * 255
    # 輪郭の外側の、背景とのにじみ（茶色っぽい縁）を1px削る
    fg = cv2.erode(fg, np.ones((3, 3), np.uint8))
    al = Image.fromarray(fg).filter(ImageFilter.GaussianBlur(0.8))
    o = Image.fromarray(a.astype(np.uint8), 'RGB').convert('RGBA'); o.putalpha(al)
    bb = o.getbbox()
    return o.crop(bb), bb

# 構えの高さ（バットの先〜足の裏）を、これまでの構えの絵と同じ 171 単位にする
STANCE_H = 171.0
REF_X = 2.1667        # これまでの構えの軸足の位置（単位）。構えの絵の軸足をここに置き、ほかのコマはベースの位置でそろえる

data = {}
for k in ['stance', 'load', 'swing', 'bunt']:
    a = load(k); pw, pcx, py = plate(a); o, bb = cutout(a)
    data[k] = dict(o=o, bb=bb, pw=pw, pcx=pcx)
    print(k, 'plate w', pw, 'cx', pcx, 'bbox', bb)

st = data['stance']; S0 = STANCE_H / st['o'].height        # 構え：px→単位
U = S0 * st['pw']                                           # ベースの横幅（単位）
def foot_x(o):
    al = np.asarray(o.split()[3]); ys = np.where(al.max(axis=1) > 128)[0]; y1 = ys.max(); y0 = y1 - max(3, int(len(ys) * 0.04))
    xs = np.where(al[y0:y1 + 1].max(axis=0) > 128)[0]; return xs.mean()
# 構えの軸足を REF_X に置いたときの、ベース中心の位置（単位）
plateU = REF_X + (st['pcx'] - (st['bb'][0] + foot_x(st['o']))) * S0

meta, src = {}, {}
for k, d in data.items():
    s = U / d['pw']; o = d['o']
    w, h = o.width * s, o.height * s
    x0 = plateU - (d['pcx'] - d['bb'][0]) * s               # ベースの中心がそろう位置
    y0 = 8 - h
    meta[k] = dict(x=round(x0, 2), y=round(y0, 2), w=round(w, 2), h=round(h, 2))
    o2 = o.resize((max(1, round(w * 6)), max(1, round(h * 6))), Image.LANCZOS)
    o2 = o2.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)   # 色数を絞って軽くする（ベタ塗りの絵なので見た目はほぼ変わらない）
    o2.save('assets/batter_%s.png' % k, optimize=True)
    src[k] = 'data:image/png;base64,' + base64.b64encode(open('assets/batter_%s.png' % k, 'rb').read()).decode()
js = '/* 打者の画像（ユーザー提供のイラストから切り出し。tools/cut_batter3.py で生成） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps(src) + ';\n  BB.BATTER_GEN = ' + json.dumps(meta) + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print(meta, 'plateU', plateU, 'U', U)
