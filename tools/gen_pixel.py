# 選手のドット絵を前もって画像にして src/pixel_img.js に入れる（ゲーム中に作らなくてよいように）。
#   使い方： python3 tools/gen_pixel.py
#   打者のイラスト・投手と野手の絵、または src/pixel.js の作り方を変えたら、作り直す
#   画像は色の数が少ないので、パレット形式の PNG にして小さくする（色は変えない）
import base64, io, json, os, subprocess, sys, tempfile
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build.py')], check=True, stdout=subprocess.DEVNULL)
tmp = os.path.join(tempfile.mkdtemp(), 'pixel.json')
env = dict(os.environ); env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
subprocess.run(['node', os.path.join(ROOT, 'tools', 'gen_pixel.js'), tmp], check=True, env=env)
data = json.load(open(tmp))
out, total = {}, 0
for key in sorted(data):
    im = Image.open(io.BytesIO(base64.b64decode(data[key].split(',', 1)[1]))).convert('RGBA')
    cols = im.getcolors(256 * 256)
    if cols is not None and len(cols) <= 256:   # 色が256以下なら、パレット形式にしても色は変わらない
        pal = [c for _, c in cols]; idx = {c: i for i, c in enumerate(pal)}
        p = Image.new('P', im.size); raw = im.tobytes(); p.putdata([idx[tuple(raw[i:i + 4])] for i in range(0, len(raw), 4)])
        flat = []; [flat.extend(c[:3]) for c in pal]; p.putpalette(flat)
        trans = bytes(c[3] for c in pal)
        buf = io.BytesIO(); p.save(buf, 'PNG', optimize=True, transparency=trans)
    else:
        buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
    b = buf.getvalue(); total += len(b)
    out[key] = 'data:image/png;base64,' + base64.b64encode(b).decode()
js = ('// 自動生成（tools/gen_pixel.py）。選手のドット絵（設定の「選手の絵」）の画像。手で書き換えない\n'
      '(function (BB) { BB.PIXEL_IMG = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '; })(globalThis.BB = globalThis.BB || {});\n')
open(os.path.join(ROOT, 'src', 'pixel_img.js'), 'w').write(js)
print(len(out), '枚', round(total / 1024), 'KB')
