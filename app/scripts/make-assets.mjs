#!/usr/bin/env node
/**
 * アプリアイコン（1024px・透過なし）とスプラッシュ画像を作る。assets/icon.html を描いて保存する。
 * ゲームの色（球場の緑と土のオレンジ）で作った、アプリ用の仮のデザイン。
 * 元の高解像度のアイコンの画像があれば、assets/icon-1024.png をそれに置き換えて、
 * ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png にコピーすれば、そちらが使われる。
 *   assets/icon-source.png（ユーザーが選んだアイコンの絵）があれば、それを 1024px・透過なしにしてアイコンにする（icon.html は使わない）。
 *   node scripts/make-assets.mjs
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let playwright;
/* ブラウザが入っている Playwright を使う（この環境では、共通の場所に入っているもの。無ければ、npm で入れたもの） */
try { playwright = require('/opt/node22/lib/node_modules/playwright'); } catch (e) { playwright = require('playwright'); }
const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..');
const out = path.join(appDir, 'ios/App/App/Assets.xcassets');

const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
const srcIcon = path.join(appDir, 'assets/icon-source.png');
let icon;
if (fs.existsSync(srcIcon)) {   // 選んだ絵を、1024px の正方形（透過なし）に縮めて使う
  await page.setContent('<body style="margin:0;background:#000"><img id="icon" style="display:block;width:1024px;height:1024px;object-fit:cover" src="data:image/png;base64,' + fs.readFileSync(srcIcon).toString('base64') + '"></body>');
  await page.waitForTimeout(300);
  icon = await page.locator('#icon').screenshot({ type: 'png', omitBackground: false });
} else {
  await page.goto(pathToFileURL(path.join(appDir, 'assets/icon.html')).href);
  await page.waitForTimeout(500);
  icon = await page.locator('#icon').screenshot({ type: 'png' });
}
fs.writeFileSync(path.join(appDir, 'assets/icon-1024.png'), icon);
fs.writeFileSync(path.join(out, 'AppIcon.appiconset/AppIcon-512@2x.png'), icon);

// スプラッシュ：アイコンの深い赤に合わせた無地の中央にアイコン（Capacitor の既定は 2732x2732 の正方形1枚を3つの名前で使う）
const sp = await browser.newPage({ viewport: { width: 2732, height: 2732 }, deviceScaleFactor: 1 });
await sp.setContent('<body style="margin:0;background:#5a0f1a;display:flex;align-items:center;justify-content:center;height:100vh"><img style="width:560px;border-radius:124px;box-shadow:0 20px 60px rgba(0,0,0,.5)" src="data:image/png;base64,' + icon.toString('base64') + '"></body>');
const splash = await sp.screenshot({ type: 'png' });
['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'].forEach((f) => fs.writeFileSync(path.join(out, 'Splash.imageset', f), splash));
await browser.close();
console.log('アイコンとスプラッシュを作りました');
