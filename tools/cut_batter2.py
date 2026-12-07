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

def clean(o, K=12):
    """手描きのにじみ・ざらつきを減らす：色をいくつかに絞り（減色）、輪郭は濃い紺に、色は少し鮮やかに、縁はくっきりさせる"""
    a = np.asarray(o).copy(); rgb = a[..., :3]; al = a[..., 3]
    rgb = cv2.bilateralFilter(np.ascontiguousarray(rgb), 9, 55, 7)
    rgb = cv2.bilateralFilter(rgb, 9, 55, 7)
    m = al > 128; px = rgb[m].astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _, lab, cen = cv2.kmeans(px, K, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    cen = cen.astype(np.float32)
    out = []
    for c in cen:
        r, g, b = c; lum = 0.299 * r + 0.587 * g + 0.114 * b
        hs = cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2HSV)[0, 0]
        if lum < 55 or (hs[1] < 70 and lum < 140): c = np.array([28, 28, 34], np.float32)   # 輪郭：黒に近い無彩色（青くしない）
        elif hs[1] < 70 and lum >= 140: c = np.array([255, 255, 255], np.float32)           # 白い部分：真っ白（ホームベースと同じ）
        else:
            hsv = cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2HSV)[0, 0].astype(np.float32)
            if hsv[1] > 40: hsv[1] = min(255, hsv[1] * 1.3); hsv[2] = min(255, hsv[2] * 1.05)   # 色は少し鮮やかに
            elif hsv[2] > 200: hsv[1] = 0; hsv[2] = 255                         # 白い部分は真っ白に
            c = cv2.cvtColor(np.uint8([[hsv]]), cv2.COLOR_HSV2RGB)[0, 0].astype(np.float32)
            if hs[1] > 70 and 90 <= hs[0] <= 135 and c[2] > 150: c = np.array([30, 100, 215], np.float32)   # 標準の青に統一
        out.append(c)
    out = np.array(out, np.float32)
    # 色の境目（特に輪郭の線）のガタつきを、多数決のフィルタでなめらかにする
    idx = np.full(al.shape, 255, np.uint8); idx[m] = lab.flatten().astype(np.uint8)
    uc, inv = np.unique(out.astype(np.uint8), axis=0, return_inverse=True); inv = inv.flatten().astype(np.uint8)
    idx = np.where(idx == 255, 255, inv[np.minimum(idx, len(inv) - 1)]).astype(np.uint8); out = uc.astype(np.float32)
    nl = len(out); P = np.zeros((nl,) + idx.shape, np.float32)
    for k in range(nl): P[k] = cv2.GaussianBlur((idx == k).astype(np.float32), (0, 0), 4.0)   # 各色の領域をぼかして多数決：線の手描きのガタつきを消す
    idx = np.where(idx == 255, 255, P.argmax(0)).astype(np.uint8)
    mm = m & (idx != 255)
    # 輪郭の線を細くする：濃い紺の領域を、まわりの色で少し食い込ませる（グラウンドの他の選手の細い線と、太さを合わせる）
    navy = [i for i, c in enumerate(out) if c[0] < 45 and c[1] < 45 and c[2] < 50]
    if navy:
        dark = np.isin(idx, navy).astype(np.uint8) * 255
        er = cv2.erode(dark, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
        thin = (dark > 0) & (er == 0)
        # 削った画素は、近い別の色の画素の値にする（紺以外の最も近いラベル）
        other = np.where(np.isin(idx, navy), 255, idx).astype(np.uint8)
        for _ in range(8):
            dil = cv2.dilate(np.where(other == 255, 0, other + 1).astype(np.uint8), np.ones((3, 3), np.uint8))
            fill = thin & (other == 255) & (dil > 0)
            other[fill] = (dil[fill] - 1).astype(np.uint8)
        idx = np.where(thin & (other != 255), other, idx)
    rgb2 = rgb.copy(); rgb2[mm] = out[idx[mm]].astype(np.uint8)
    # 内側にはみ出た未割当の画素は、近い色で埋める
    rest = m & ~mm
    if rest.any(): rgb2[rest] = out[lab.flatten()[(~mm[m])] ].astype(np.uint8)
    # 縁：半透明のにじみを減らす（しきい値で締める）
    al = cv2.erode(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))   # 外側の線も細く（縁の白っぽいにじみも消える）
    alb = cv2.GaussianBlur(al, (0, 0), 2.2)   # 縁をなめらかにしてから、しきい値で締める
    al2 = np.clip((alb.astype(np.float32) - 120) * 5.0, 0, 255).astype(np.uint8)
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
