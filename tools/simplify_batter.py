# 打者の絵を本家のような素朴な表現にする：細かい陰影・シワ・グラデーションを落とし、少ない色数で塗り分ける
#   1) 平滑化（輪郭は残し、細かな描き込みを消す） 2) 全コマ共通の少ない色数に減色 3) 輪郭線は太めの暗色で残す
# 入力：assets/batter_{stance,nobat,load,swing}.png（切り抜き済み）→ 出力：src/batter_img.js
import numpy as np, cv2, json, base64, io, re
from PIL import Image
KEYS = ['stance', 'nobat', 'load', 'swing']
ims = {k: np.asarray(Image.open('assets/batter_%s.png' % k).convert('RGBA')) for k in KEYS}
# 共通パレット（k-means、10色）
px = np.concatenate([im[im[..., 3] > 200][:, :3] for im in ims.values()]).astype(np.float32)
px = px[np.random.RandomState(1).choice(len(px), min(60000, len(px)), replace=False)]
crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.5)
_, _, pal = cv2.kmeans(px, 10, None, crit, 4, cv2.KMEANS_PP_CENTERS)
pal = pal.astype(np.float32)
out = {}
for k, im in ims.items():
    rgb = im[..., :3].copy(); a = im[..., 3]
    sm = rgb
    for _ in range(2): sm = cv2.bilateralFilter(sm, 9, 40, 9)       # 細かい描き込み・シワを消す（輪郭は保つ）
    sm = cv2.medianBlur(sm, 5)
    d = ((sm.reshape(-1, 1, 3).astype(np.float32) - pal[None]) ** 2).sum(-1)
    q = pal[d.argmin(1)].reshape(sm.shape).astype(np.uint8)          # 少ない色数で塗り分け
    q = cv2.medianBlur(cv2.medianBlur(q, 7), 5)                      # 塗り分けの境界の小さな点を消す
    # 輪郭線：元の絵の暗い線のうち太いものだけ残す
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    ln = (g < 70).astype(np.uint8)
    ln = cv2.morphologyEx(ln, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    q[ln > 0] = (q[ln > 0] * 0.25 + np.array([28, 30, 40]) * 0.75).astype(np.uint8)
    # 外側の輪郭をはっきりさせる
    edge = cv2.morphologyEx((a > 128).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8))
    q[edge > 0] = (30, 32, 42)
    o = np.dstack([q, a]); out[k] = Image.fromarray(o)
    out[k].save('assets/batter_%s_simple.png' % k, optimize=True)
old = open('src/batter_img.js').read()
gen = re.search(r'BB\.BATTER_GEN = (\{.*?\});', old).group(1)
def b64(img):
    bio = io.BytesIO(); img.save(bio, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode()
js = '/* 打者の画像（ユーザー提供のイラストから切り出し、tools/simplify_batter.py で素朴な塗りに簡略化） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps({k: b64(v) for k, v in out.items()}) + ';\n'
js += '  BB.BATTER_GEN = ' + gen + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print('ok', {k: v.size for k, v in out.items()})
