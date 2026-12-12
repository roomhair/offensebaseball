// 自校の打者のドット絵（右打者4コマ）を作り、data URL を JSON で書き出す。ふつうは tools/gen_batter_pix.py から呼ぶ
//   node tools/gen_batter_pix.js <出力のJSON>
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<!doctype html><body></body>');
  for (const f of ['src/sprites.js', 'src/batter_img.js', 'tools/pixelize.js']) await p.addScriptTag({ path: path.resolve(__dirname, '..', f) });
  await p.waitForFunction(() => { const IM = BB.BATTER_IMG; return IM && ['stance', 'load', 'swing', 'bunt'].every(k => IM[k] && IM[k].complete && IM[k].naturalWidth); });
  const out = await p.evaluate(() => {
    const o = { R: {} };
    // 振り抜き（3コマ目）は、輪郭が細い絵なので、同じドットの大きさだと少し粗く見える。このコマだけ、ドットを少し細かくする
    const MUL = { swing: 1.2 };
    ['stance', 'stride', 'swing', 'bunt'].forEach(k => { o.R[k] = BB.PIXEL_BUILD('pixel3', 'batter', 'us', k, MUL[k]).url; });
    const B = BB.PIXEL_BOX('pixel3', 'batter'); o.box = { x0: B.x0, y0: B.y0, dpu: B.dpu, mul: MUL };
    return o;
  });
  fs.writeFileSync(process.argv[2], JSON.stringify(out));
  console.log('4 コマ');
  await b.close();
})();
