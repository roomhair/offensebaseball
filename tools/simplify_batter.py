# 打者の絵（構え・タメ・振り抜き）を、元の体型・シルエットを保ったまま描き込みだけを整理する。
#   全コマに同じ処理をかけ、同じ選手に見えるようにする：
#   1) 平滑化でシワ・筋肉・細かな陰影を消す（形は保つ）
#   2) 全コマ共通のパレット（12色）で塗る：陰影は「明・暗」の2段まで
#   3) 線は元の絵の線を細線化してから、全コマ同じ太さ（2px）で引き直す。外側の輪郭も全コマ同じ太さ（3px）
#   4) 切り抜きのふちに残った芝の緑などは消す
#   5) タメのコマだけ頭がわずかに大きかったので、足元を基準に5%縮めて頭・体の大きさをそろえる
import numpy as np, cv2, json, base64, io, re
from PIL import Image
KEYS = ['stance', 'nobat', 'load', 'swing']
ims = {}
for k in KEYS:
    im = np.asarray(Image.open('assets/batter_%s.png' % k).convert('RGBA')).copy()
    r, g, b = [im[..., i].astype(int) for i in range(3)]
    fringe = (g > r + 10) & (g > b + 10)                      # 切り抜きのふちの芝の緑
    im[fringe, 3] = 0
    ims[k] = im
px = np.concatenate([im[im[..., 3] > 200][:, :3] for im in ims.values()]).astype(np.float32)
px = px[np.random.RandomState(1).choice(len(px), min(80000, len(px)), replace=False)]
crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.5)
_, _, pal = cv2.kmeans(px, 12, None, crit, 5, cv2.KMEANS_PP_CENTERS)
pal = pal.astype(np.float32)
LINE = np.array([34, 36, 48], np.uint8)
out = {}
for k, im in ims.items():
    rgb = im[..., :3].copy(); a = im[..., 3]
    sm = rgb
    for _ in range(3): sm = cv2.bilateralFilter(sm, 9, 45, 9)
    sm = cv2.medianBlur(sm, 5)
    d = ((sm.reshape(-1, 1, 3).astype(np.float32) - pal[None]) ** 2).sum(-1)
    q = pal[d.argmin(1)].reshape(sm.shape).astype(np.uint8)
    q = cv2.medianBlur(cv2.medianBlur(q, 7), 5)
    m = (a > 128).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # 内側の線：元の線を細線化してから同じ太さで引き直す（コマごとの線の太さの違いをなくす）
    g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    ln = ((g < 75) & (m > 0)).astype(np.uint8) * 255
    ln = cv2.morphologyEx(ln, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(ln)
    for j in range(1, n):
        if st[j, 4] < 40: ln[lab == j] = 0                    # 短い線（細かな描き込み）は消す
    sk = cv2.ximgproc.thinning(ln) if hasattr(cv2, 'ximgproc') else cv2.erode(ln, np.ones((3, 3), np.uint8))
    ln2 = cv2.dilate(sk, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    q[(ln2 > 0) & (m > 0)] = LINE
    # 外側の輪郭：全コマ同じ太さ
    edge = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4, 4)))
    q[edge > 0] = LINE
    alpha = np.where((m > 0) | (edge > 0), 255, 0).astype(np.uint8)
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    out[k] = Image.fromarray(np.dstack([q, alpha]))
    out[k].save('assets/batter_%s_simple.png' % k, optimize=True)
old = open('src/batter_img.js').read()
meta = json.loads(re.search(r'BB\.BATTER_GEN = (\{.*?\});', old).group(1))
if not meta.get('load', {}).get('fixed'):
    L = meta['load']; s = 0.95
    L['x'] = round(L['x'] + L['w'] * (1 - s) / 2, 2); L['y'] = round(L['y'] + L['h'] * (1 - s), 2)
    L['w'] = round(L['w'] * s, 2); L['h'] = round(L['h'] * s, 2); L['fixed'] = 1
def b64(img):
    bio = io.BytesIO(); img.save(bio, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode()
js = '/* 打者の画像（ユーザー提供のイラストから切り出し、tools/simplify_batter.py で描き込みを整理） */\n(function (BB) {\n'
js += '  BB.BATTER_SRC = ' + json.dumps({k: b64(v) for k, v in out.items()}) + ';\n'
js += '  BB.BATTER_GEN = ' + json.dumps(meta) + ';\n'
js += "  BB.BATTER_IMG = {};\n  if (typeof Image !== 'undefined') for (var k in BB.BATTER_SRC) { var im = new Image(); im.src = BB.BATTER_SRC[k]; BB.BATTER_IMG[k] = im; }\n})(globalThis.BB = globalThis.BB || {});\n"
open('src/batter_img.js', 'w').write(js)
print('ok', meta['load'], hasattr(cv2, 'ximgproc'))
