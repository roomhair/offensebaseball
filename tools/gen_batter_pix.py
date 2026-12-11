# 自校の打者のドット絵（8コマ）を作って src/batter_pix.js に入れる。
#   右打者4コマ（構え・足上げ・振り抜き・バント）を今のイラスト（src/batter_img.js）から作り、左右反転して左打者4コマにする
#   使い方： python3 tools/gen_batter_pix.py     （打者のイラストか tools/pixelize.js を変えたら作り直す）
#   色の数が少ないので、パレット形式の PNG にして小さくする（色は変えない）
import base64, io, json, os, subprocess, tempfile
from PIL import Image, ImageOps
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = os.path.join(tempfile.mkdtemp(), 'batter_pix.json')
env = dict(os.environ); env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
subprocess.run(['node', os.path.join(ROOT, 'tools', 'gen_batter_pix.js'), tmp], check=True, env=env)
data = json.load(open(tmp))
def png(im):
    cols = im.getcolors(256 * 256)
    buf = io.BytesIO()
    if cols is not None and len(cols) <= 256:   # 256色以下なら、パレット形式にしても色は変わらない
        pal = [c for _, c in cols]; idx = {c: i for i, c in enumerate(pal)}
        raw = im.tobytes(); p = Image.new('P', im.size); p.putdata([idx[tuple(raw[i:i + 4])] for i in range(0, len(raw), 4)])
        flat = []; [flat.extend(c[:3]) for c in pal]; p.putpalette(flat)
        p.save(buf, 'PNG', optimize=True, transparency=bytes(c[3] for c in pal))
    else:
        im.save(buf, 'PNG', optimize=True)
    return buf.getvalue()
out, total = {'box': data['box'], 'R': {}, 'L': {}}, 0
for k, url in data['R'].items():
    im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
    os.makedirs(os.path.join(ROOT, 'assets', 'batter_pix'), exist_ok=True)
    for side, img in (('R', im), ('L', ImageOps.mirror(im))):
        b = png(img); total += len(b)
        out[side][k] = 'data:image/png;base64,' + base64.b64encode(b).decode()
        open(os.path.join(ROOT, 'assets', 'batter_pix', side + '_' + k + '.png'), 'wb').write(b)   # 見る用にも残す
js = ('// 自動生成（tools/gen_batter_pix.py）。自校の打者のドット絵：R＝右打者、L＝左打者（右打者の左右反転）。手で書き換えない\n'
      '//   box：絵の左上の位置（単位。足もと＝原点）と、1単位あたりのドット数\n'
      '(function (BB) { BB.BATTER_PIX = ' + json.dumps(out, separators=(',', ':')) + '; })(globalThis.BB = globalThis.BB || {});\n')
open(os.path.join(ROOT, 'src', 'batter_pix.js'), 'w').write(js)
print('8 コマ', round(total / 1024), 'KB')
