# ユーザー提供の打者イラスト（構え・タメ・振り抜きの3コマ＋バント）から、src/batter_img.js を作る
#   assets/ref/batter2/frames3.jpg（3コマ）・bunt.jpg（バント）の白い背景を抜いて切り抜く。
#   左右：3コマの絵は「左打者」の向き（そのまま）。右打者はゲーム側で反転せずに描くので、3コマは左右を反転して保存する（左打者は描画時に反転されて元の向きに戻る）。
#         バントの絵は「右打者」の向き（そのまま保存。左打者は描画時に反転される）。
#   大きさ：3コマは同じ縮尺（構えの絵の高さ＝190単位）。足の位置は、これまでの構えの絵の軸足に合わせる。バントは頭〜足の高さを3コマの体の高さに合わせる。
import numpy as np, cv2, json, base64, io, re
from PIL import Image, ImageFilter
D = 'assets/ref/batter2/'

def cut(path):
    im = Image.open(path).convert('RGB'); a = np.asarray(im).astype(int)
    bgc = (a.min(axis=2) > 228).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(bgc, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    fg = (~bg).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return im, fg

def split_frames(fg, k):
    cols = (fg > 0).any(axis=0); runs = []; s = None
    for x, v in enumerate(cols):
        if v and s is None: s = x
        if not v and s is not None:
            runs.append([s, x]); s = None
    if s is not None: runs.append([s, len(cols)])
    runs = [r for r in runs if r[1] - r[0] > 25]
    while len(runs) > k:   # 近い2つを結合
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]; i = int(np.argmin(gaps)); runs[i][1] = runs[i + 1][1]; del runs[i + 1]
    return runs

def crop(im, fg, x0, x1):
    m = fg[:, x0:x1].copy(); rgb = im.crop((x0, 0, x1, im.height))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros_like(m)
    for j in range(1, n):
        if st[j, cv2.CC_STAT_AREA] > 60: keep[lab == j] = 255
    inv = (255 - keep); n2, l2, s2, _ = cv2.connectedComponentsWithStats(inv)
    for j in range(1, n2):   # 絵の内側の小さな穴は埋める
        x, y, w, h, ar = s2[j]
        if x > 0 and y > 0 and x + w < keep.shape[1] and y + h < keep.shape[0] and ar < 1500: keep[l2 == j] = 255
    alpha = Image.fromarray(keep).filter(ImageFilter.GaussianBlur(0.7))
    o = rgb.convert('RGBA'); o.putalpha(alpha); bb = o.getbbox()
    return o.crop(bb)

def foot_x(o):
    al = np.asarray(o.split()[3]); ys = np.where(al.max(axis=1) > 128)[0]; y1 = ys.max(); y0 = y1 - max(3, int(len(ys) * 0.04))
    xs = np.where(al[y0:y1 + 1].max(axis=0) > 128)[0]; return xs.mean()

def zs_thin(img):
    """Zhang-Suen 細線化：太さがバラバラな手描きの線を、中心線（1px）にする"""
    im = (img > 0).astype(np.uint8); H, W = im.shape
    def nb(a):
        p = np.pad(a, 1); return [p[0:H, 1:W+1], p[0:H, 2:W+2], p[1:H+1, 2:W+2], p[2:H+2, 2:W+2], p[2:H+2, 1:W+1], p[2:H+2, 0:W], p[1:H+1, 0:W], p[0:H, 0:W]]
    for _ in range(60):
        ch = False
        for step in (0, 1):
            P2, P3, P4, P5, P6, P7, P8, P9 = nb(im)
            B = P2 + P3 + P4 + P5 + P6 + P7 + P8 + P9
            seq = [P2, P3, P4, P5, P6, P7, P8, P9, P2]
            A = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.uint8) for i in range(8))
            if step == 0: c = (P2 * P4 * P6 == 0) & (P4 * P6 * P8 == 0)
            else: c = (P2 * P4 * P8 == 0) & (P2 * P6 * P8 == 0)
            rm = (im == 1) & (B >= 2) & (B <= 6) & (A == 1) & c
            if rm.any(): im[rm] = 0; ch = True
        if not ch: break
    return im


def clean(o, K=12):
    """手描き感を消す：色を「白・青・茶」だけに分け、領域の形を滑らかにし、輪郭は領域の境目から“均一な太さ”で引き直す。
    手描き感の原因＝①線の太さのムラ ②縁のガタつき・かすれ ③色のにじみ・ざらつき ④色数の多さ。元の線は使わず、描き直す"""
    a = np.asarray(o).copy(); rgb = a[..., :3]; al = a[..., 3]
    rgb = cv2.bilateralFilter(np.ascontiguousarray(rgb), 9, 55, 7)
    m = al > 128
    m = cv2.erode(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) > 0   # 縁の白っぽいにじみ（元の背景の名残）を削る
    px = rgb[m].astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _, lab, cen = cv2.kmeans(px, K, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    WHITE, BLUE, BROWN, OL, BG = 0, 1, 2, 3, 4
    cat = []
    for c in cen:
        r, g, b = c; lum = 0.299 * r + 0.587 * g + 0.114 * b
        hs = cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2HSV)[0, 0]
        if lum < 55 or (hs[1] < 70 and lum < 100): cat.append(OL)
        elif hs[1] < 70: cat.append(WHITE)   # 影の灰色は白に
        elif 90 <= hs[0] <= 135 and b >= 170: cat.append(BLUE)
        elif 90 <= hs[0] <= 135: cat.append(OL)       # 線と青のあいだのにじみ色は線として扱う
        else: cat.append(BROWN)
    cat = np.array(cat, np.uint8)
    L = np.full(al.shape, BG, np.uint8); L[m] = cat[lab.flatten()]
    ol0 = cv2.dilate((L == OL).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    ol0 &= (L != BG)
    # 元の線は捨て、線の下にあった色（まわりの色）で塗りつぶす
    known = ((L != OL) & (L != BG)).astype(np.uint8)
    _, lb = cv2.distanceTransformWithLabels(1 - known, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(known); order = {}
    ids = lb[ys, xs]; tab = np.zeros(lb.max() + 1, np.uint8); tab[ids] = L[ys, xs]
    fillv = tab[lb]
    R = np.where(ol0, fillv, L).astype(np.uint8); R[~m] = BG
    # 領域の形をなめらかに（各色をぼかして多数決）
    P = np.zeros((5,) + R.shape, np.float32)
    for k in range(5): P[k] = cv2.GaussianBlur((R == k).astype(np.float32), (0, 0), 2.6)
    R = P.argmax(0).astype(np.uint8)
    body = (R != BG).astype(np.uint8)
    # 輪郭：外周は内側へ均一幅、色の境目（元に線があった所だけ）はその幅で
    T = 4                                    # 外周の線の太さ（px。6px=1単位）
    er = cv2.erode(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * T + 1, 2 * T + 1)))
    edge_out = (body > 0) & (er == 0)
    # 内側の線：元の線を滑らかにして中心線に細くし、一定の太さで引き直す（外周の近くは外周の線があるので除く）
    om = cv2.GaussianBlur(((L == OL) & m).astype(np.float32), (0, 0), 2.5) > 0.5
    sk = zs_thin(om).astype(np.uint8)
    far = cv2.erode(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
    inner = cv2.dilate(sk, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4, 4))) > 0
    inner &= far > 0
    line = (edge_out | inner).astype(np.uint8) * 255
    line = cv2.GaussianBlur(line, (0, 0), 1.0); line = (line > 110)
    colors = np.array([[255, 255, 255], [30, 100, 215], [166, 106, 52], [28, 28, 34], [0, 0, 0]], np.uint8)
    rgb2 = colors[R]; rgb2[line & (body > 0)] = colors[OL]
    alb = cv2.GaussianBlur(body * 255, (0, 0), 1.6)
    al2 = np.clip((alb.astype(np.float32) - 128) * 6.0, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb2, al2]), 'RGBA')


# 基準：以前の構えの絵（288x570 を (-49,-182) に 96x190 で描いていた）の軸足の位置（単位）。再実行しても動かないよう、固定値にしてある
REF = 2.1667

im3, fg3 = cut(D + 'frames3.jpg'); runs = split_frames(fg3, 3)
fr = [crop(im3, fg3, r[0], r[1]) for r in runs]            # 構え・タメ・振り抜き（左から）
S = 190.0 / fr[0].height                                    # 構えの高さ＝190単位（px→単位）
imb, fgb = cut(D + 'bunt.jpg'); runb = split_frames(fgb, 1)
bn = crop(imb, fgb, runb[0][0], runb[0][1])
# バント：頭の上〜足の裏の高さを、3コマ（構え）の「ヘルメットの上〜足の裏」に合わせる（構えのバットの分だけ上に余る：約0.115）
HEAD = 0.115
Sb = (190.0 * (1 - HEAD)) / bn.height

meta, src = {}, {}
SCALE = {'stance': 0.9, 'load': 0.9, 'swing': 1.0, 'bunt': 0.88}   # コマごとの微調整（構え・タメ・バントは少し小さく）
def place(name, o, s, mirror):
    s = s * SCALE.get(name, 1.0)
    if mirror: o = o.transpose(Image.FLIP_LEFT_RIGHT)
    w, h = o.width * s, o.height * s
    x0 = REF - foot_x(o) * s; y0 = 8 - h                     # 足の裏を地面（y=8）に
    meta[name] = dict(x=round(x0, 2), y=round(y0, 2), w=round(w, 2), h=round(h, 2))
    o2 = o.resize((max(1, round(w * 6)), max(1, round(h * 6))), Image.LANCZOS)   # 6px/単位（以前は3）：なめらかな縁のため
    o2 = clean(o2)
    o2.save('assets/batter_%s.png' % name, optimize=True)
for name, o in zip(['stance', 'load', 'swing'], fr): place(name, o, S, True)
place('bunt', bn, Sb, False)
def b64(p): return 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
for k in ['stance', 'load', 'swing', 'bunt']: src[k] = b64('assets/batter_%s.png' % k)
js = '/* 打者の画像（ユーザー提供のイラストから切り出し。tools/cut_batter2.py で生成） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps(src) + ';\n  BB.BATTER_GEN = ' + json.dumps(meta) + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print(runs, runb, meta, REF)
