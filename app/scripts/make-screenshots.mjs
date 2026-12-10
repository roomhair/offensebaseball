#!/usr/bin/env node
/**
 * App Store 用のスクリーンショット（iPhone 6.9インチ 1320×2868）を、アプリ用に組み立てたゲーム（www/）から作る。
 * 実機・シミュレータの画像ではない（ゲーム本体の画面を、iPhone 16 Pro Max 相当の大きさで動かして撮ったもの。加工はしない）。
 *   npm run build:www && node scripts/make-screenshots.mjs
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('/opt/node22/lib/node_modules/playwright'); } catch (e) { playwright = require('playwright'); }
const here = path.dirname(fileURLToPath(import.meta.url));
const www = path.resolve(here, '..', 'www', 'index.html');
const out = path.resolve(here, '..', '..', 'docs', 'ios', 'screenshots');
fs.mkdirSync(out, { recursive: true });

const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });   // iPhone と同じ「指で操作する端末」として撮る（キーボードの案内などが出ないように）
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(pathToFileURL(www).href);
await page.waitForTimeout(800);
const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, name + '.png') }); console.log('  ' + name); };

await shot('01-title');
await page.evaluate(() => {
  var S = BB.newGame('青葉高校', '神奈川');
  while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.setState(S); BB.go('home');
});
await shot('02-home');
await page.evaluate(() => { var S = BB.getState(); BB.enterTournament(S); BB.go('bracket'); });
await shot('03-bracket');
await page.evaluate(() => { var S = BB.getState(); BB.startMatch(S, 'pref'); S.match.usHome = false; S.match.started = true; BB.go('match'); });
await page.waitForTimeout(1200);
await shot('04-match-wait');
await page.click('#fieldbox', { force: true });
await page.waitForTimeout(900);
await shot('05-match');
await page.evaluate(() => { var S = BB.getState(); BB.startMatch(S, 'pref'); S.match.started = true; BB.simWhole(S.match, 'smart'); var res = BB.finishMatch(S); BB.go('result', { res: res }); });
await shot('06-result');
await page.evaluate(() => BB.go('growth'));
await shot('07-growth');
await browser.close();
console.log(errs.length ? 'エラー: ' + JSON.stringify(errs) : 'ページのエラーなし');
