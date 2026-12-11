// 選手のドット絵（設定の「選手の絵」：ドット弱・中・強）を前もって画像にする。
//   使い方： python3 tools/build.py && node tools/gen_pixel.js <出力のJSON>   （ふつうは tools/gen_pixel.py から呼ぶ）
//   ゲームの中の作り方（src/pixel.js の build）で全部のコマを作り、data URL の一覧を JSON で書き出す
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html'));
  await p.waitForFunction(() => { const IM = BB.BATTER_IMG; return IM && ['stance', 'load', 'swing', 'bunt'].every(k => IM[k] && IM[k].complete && IM[k].naturalWidth); });
  const out = await p.evaluate(() => {
    const o = {};
    ['pixel3', 'pixel2', 'pixel'].forEach(lv => BB.PIXEL_JOBS().forEach(j => { const r = BB.PIXEL_BUILD(lv, j[0], j[1], j[2]); o[r.key] = r.url; }));
    return o;
  });
  fs.writeFileSync(process.argv[2], JSON.stringify(out));
  console.log(Object.keys(out).length + ' 枚');
  await b.close();
})();
