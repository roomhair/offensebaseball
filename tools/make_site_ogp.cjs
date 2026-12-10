// ブラウザ版のOGP画像（SNSで共有されたときの画像。1200x630）を作る → site/assets/ogp.png
// 実行：cd /tmp && NODE_PATH=$(npm root -g) node /path/to/tools/make_site_ogp.cjs
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const icon = fs.readFileSync(path.join(root, 'site', 'assets', 'icon-512.png')).toString('base64');
const font = (f) => fs.readFileSync(path.join(root, 'app', 'native', 'fonts', f)).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Z;src:url(data:font/woff2;base64,${font('zen900.woff2')}) format("woff2");font-weight:900}
@font-face{font-family:Z;src:url(data:font/woff2;base64,${font('zen700.woff2')}) format("woff2");font-weight:700}
@font-face{font-family:D;src:url(data:font/woff2;base64,${font('delagothic.woff2')}) format("woff2")}
html,body{margin:0}body{width:1200px;height:630px;overflow:hidden;display:flex;align-items:center;gap:56px;padding:0 70px;box-sizing:border-box;
background:radial-gradient(circle at 25% 40%,#8a1a26,#5a0f1a 55%,#3a0910);font-family:Z,sans-serif;color:#fff}
img{width:440px;height:440px;border-radius:72px;box-shadow:0 18px 40px rgba(0,0,0,.45);flex:none}
.t{font-family:D,Z;font-size:84px;line-height:1.12;letter-spacing:.02em;color:#ffd34d;text-shadow:0 5px 0 #2a060b}
.s{margin-top:26px;font-weight:700;font-size:34px;line-height:1.5;color:#ffe9c2}
.f{margin-top:22px;display:inline-block;font-weight:900;font-size:26px;padding:8px 22px;border-radius:99px;background:#ffd34d;color:#5a0f1a}
</style><img src="data:image/png;base64,${icon}"><div><div class="t">打つだけ<br>高校野球</div>
<div class="s">タイミングよく打って、<br>部員を育てて、全国の頂点へ。</div><div class="f">無料・ブラウザで遊べる</div></div>`;
(async () => {
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.setContent(html); await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: path.join(root, 'site', 'assets', 'ogp.png') });
await b.close(); console.log('ogp.png を作りました');
})();
