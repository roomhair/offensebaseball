# 打者の絵を本家のような素朴な表現に作り直す（細部を残さない）：
#   1) 強い平滑化で、顔・シワ・筋肉・グローブやスパイクの細部・陰影をすべて落とす
#   2) 部位ごとの固定の少ない色（ヘルメット・袖・ソックス＝青、ユニフォーム＝白っぽい水色、手袋＝赤、肌、バット、靴、黒）に塗り分ける
#   3) 内側の線は描かず、外側の輪郭だけを太めの1本線で描く
# 入力：assets/batter_{stance,nobat,load,swing}.png（切り抜き済み）→ 出力：assets/batter_*_simple.png と src/batter_img.js
import numpy as np, cv2, json, base64, io, re
from PIL import Image
KEYS = ['stance', 'nobat', 'load', 'swing']
# 塗り分けに使う色（6色＋輪郭）。陰影の色は使わない
PAL = np.array([
    [52, 98, 210],    # 青（ヘルメット・袖・ソックス）
    [214, 232, 244],  # ユニフォーム（白に近い水色）
    [196, 46, 52],    # 手袋
    [232, 186, 140],  # 肌
    [222, 190, 120],  # バット
    [44, 44, 52],     # 靴・ベルト・髪
], np.float32)
OUT = (34, 36, 46)
out = {}
for k in KEYS:
    im = np.asarray(Image.open('assets/batter_%s.png' % k).convert('RGBA'))
    rgb = im[..., :3].copy(); a = im[..., 3]
    sm = cv2.pyrMeanShiftFiltering(rgb, 8, 30)          # 似た色をひとかたまりに（細部を消す）
    sm = cv2.bilateralFilter(sm, 7, 40, 7)
    # 色の系統で部位を決める（青・赤・肌・バット・黒・それ以外はユニフォーム）
    r_, g_, b_ = [sm[..., i].astype(int) for i in range(3)]
    lab = np.full(a.shape, 1, np.uint8)                                        # ユニフォーム
    # 顔はほぼ見えないので肌色は使わない（ふちに出る肌色の切れ端も消える）
    lab[(r_ > 170) & (g_ > 160) & (r_ - b_ > 50) & (g_ - b_ > 50)] = 4          # バット
    lab[(r_ > 120) & (r_ - g_ > 60) & (r_ - b_ > 50)] = 2                       # 手袋（赤）
    lab[(b_ > 140) & (b_ - r_ > 80) & (g_ < b_ - 40)] = 0                       # 青
    lab[np.maximum(np.maximum(r_, g_), b_) < 85] = 5                            # 黒
    for _ in range(2): lab = cv2.medianBlur(lab, 9)
    # 小さな色の点（面積60px未満）は、周りでいちばん多い色で塗りつぶす
    for ci in range(len(PAL)):
        n, cc, st, _ = cv2.connectedComponentsWithStats((lab == ci).astype(np.uint8))
        for j in range(1, n):
            if st[j, 4] < (500 if ci == 2 else 60):  # 手袋の赤は大きなかたまりだけ残す
                x, y, w, h = st[j, :4]; reg = lab[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3]
                vals = np.bincount(reg[reg != ci].ravel(), minlength=len(PAL)) if (reg != ci).any() else None
                if vals is not None: lab[cc == j] = vals.argmax()
    q = PAL[lab].astype(np.uint8)
    # 外側の輪郭だけ（内側の線は描かない）
    m = (a > 128).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    edge = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    q[edge > 0] = OUT
    alpha = np.where((m > 0) | (edge > 0), 255, 0).astype(np.uint8)
    out[k] = Image.fromarray(np.dstack([q, alpha]))
    out[k].save('assets/batter_%s_simple.png' % k, optimize=True)
old = open('src/batter_img.js').read()
gen = re.search(r'BB\.BATTER_GEN = (\{.*?\});', old).group(1)
def b64(img):
    bio = io.BytesIO(); img.save(bio, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode()
js = '/* 打者の画像（ユーザー提供のイラストから切り出し、tools/simplify_batter.py で少ない色の素朴な塗りに作り直し） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps({k: b64(v) for k, v in out.items()}) + ';\n'
js += '  BB.BATTER_GEN = ' + gen + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print('ok')
