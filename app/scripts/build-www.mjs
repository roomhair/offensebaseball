#!/usr/bin/env node
/**
 * ブラウザ版（../dist/index.html。src/ から tools/build.py で作る1ファイル）を、iOSアプリに同梱する www/ に組み立てる。
 *
 * ・ブラウザ版（src/・dist/）は一切書き換えない（読むだけ）。変換は、www/ のコピーにだけ行う。
 * ・アプリ版で変えるもの
 *     - 1ファイルの断片（<head>・<body> なし）を、完全な HTML の文書にする（viewport・文字コード・lang）
 *     - Google Fonts の読み込みを外し、数字用の Archivo だけ同梱（日本語は端末の標準フォント）
 *     - claude.ai 専用の <meta> を外す
 *     - 「ブラウザに保存」など、ブラウザ前提の文言を、アプリ用に直す
 *     - 結果画面の「次へ」・大会終了の「次へ」に、広告の区切り（adBreak）を足す
 * ・アプリ版で足すもの：native/bridge.js（広告・同意・外部リンク・中断復帰）、native/app.css、使用許諾文
 * どの変換も、探している箇所が見つからなければ、黙って進まずにエラーで止まる（ブラウザ版が変わったとき、気づけるように）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..');
const repo = path.resolve(appDir, '..');
const out = path.join(appDir, 'www');

const must = (cond, msg) => { if (!cond) { console.error('build-www: ' + msg); process.exit(1); } };
const swap = (text, from, to, what) => { must(text.includes(from), what + ' の差し込み位置が見つかりません'); return text.replace(from, to); };
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };

/* --- ブラウザ版の1ファイルを作り直す（src/ が最新かどうかを、いつも確かめる） --- */
const distPath = path.join(repo, 'dist', 'index.html');
const before = fs.existsSync(distPath) ? fs.readFileSync(distPath, 'utf8') : '';
execFileSync('python3', [path.join(repo, 'tools', 'build.py')], { cwd: repo, stdio: 'ignore' });
const dist = fs.readFileSync(distPath, 'utf8');
if (before && before !== dist) console.warn('build-www: 注意：dist/index.html が src/ と食い違っていたので、作り直しました（コミットし直してください）');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

/* --- 使用許諾文（設定の「ライセンス」から読める） --- */
{
  const nm = path.join(appDir, 'node_modules');
  const parts = [
    ['Capacitor (iOS)', path.join(nm, '@capacitor', 'ios', 'LICENSE')],
    ['@capacitor/app', path.join(nm, '@capacitor', 'app', 'LICENSE')],
    ['@capacitor/browser', path.join(nm, '@capacitor', 'browser', 'LICENSE')],
    ['@capacitor/splash-screen', path.join(nm, '@capacitor', 'splash-screen', 'LICENSE')],
    ['@capacitor/status-bar', path.join(nm, '@capacitor', 'status-bar', 'LICENSE')],
    ['@capacitor-community/admob', path.join(nm, '@capacitor-community', 'admob', 'LICENSE')],
    ['webview-native-ui/engine', path.join(appDir, 'native', 'licenses', 'webview-native-ui-engine-LICENSE.txt')],
    ['Archivo (font)', path.join(appDir, 'native', 'licenses', 'Archivo-OFL.txt')],
    ['Dela Gothic One (font)', path.join(appDir, 'native', 'licenses', 'DelaGothicOne-OFL.txt')],
    ['Zen Kaku Gothic New (font)', path.join(appDir, 'native', 'licenses', 'ZenKakuGothicNew-OFL.txt')],
  ];
  const text = parts.map(([name, f]) => { must(fs.existsSync(f), 'ライセンス文が見つかりません: ' + f); return '■ ' + name + '\n\n' + fs.readFileSync(f, 'utf8').trim(); }).join('\n\n\n')
    + '\n\n\n■ Google Mobile Ads SDK / User Messaging Platform\n\nGoogle の利用規約に基づいて使用しています。https://developers.google.com/terms';
  fs.mkdirSync(path.join(out, 'native'), { recursive: true });
  fs.writeFileSync(path.join(out, 'native', 'licenses.js'), 'window.HS_LICENSES = ' + JSON.stringify(text) + ';\n');
}
copy(path.join(appDir, 'native', 'fonts', 'archivo-var.woff2'), path.join(out, 'fonts', 'archivo-var.woff2'));
copy(path.join(appDir, 'native', 'licenses', 'Archivo-OFL.txt'), path.join(out, 'fonts', 'Archivo-OFL.txt'));
for (const f of ['delagothic.woff2', 'zen700.woff2', 'zen900.woff2']) copy(path.join(appDir, 'native', 'fonts', f), path.join(out, 'fonts', f));   // 見出しの日本語フォント（ゲームで使う文字だけに絞ったもの）
copy(path.join(appDir, 'native', 'bridge.js'), path.join(out, 'native', 'bridge.js'));
copy(path.join(appDir, 'native', 'ads-config.js'), path.join(out, 'native', 'ads-config.js'));
copy(path.join(appDir, 'native', 'app.css'), path.join(out, 'native', 'app.css'));

/* --- 本番広告への切り替え（CI の本番ビルドだけ。リポジトリの設定は、いつもテスト広告のまま） ---
   HS_ADS_MODE=prod HS_BANNER_ID=ca-app-pub-…/… HS_INTERSTITIAL_ID=ca-app-pub-…/… node scripts/build-www.mjs */
if (process.env.HS_ADS_MODE === 'prod') {
  const idRe = /^ca-app-pub-\d{16}\/\d{10}$/;
  const b = process.env.HS_BANNER_ID || '', i = process.env.HS_INTERSTITIAL_ID || '';
  if (!idRe.test(b) || !idRe.test(i)) { console.error('build-www: 本番広告には、HS_BANNER_ID と HS_INTERSTITIAL_ID（ca-app-pub-…/…）が必要です'); process.exit(1); }
  const cfg = path.join(out, 'native', 'ads-config.js');
  let t = fs.readFileSync(cfg, 'utf8');
  t = t.replace(/^(\s*)useTestAds: true,/m, '$1useTestAds: false,')
    .replace(/(prod: \{\s*banner: )''(,\s*interstitial: )''/, "$1'" + b + "'$2'" + i + "'");
  must(t.includes(b) && /^\s*useTestAds: false,/m.test(t), '本番広告の設定を書き込めませんでした');
  fs.writeFileSync(cfg, t);
  console.log('build-www: 本番広告のビルドです');
} else {
  console.log('build-www: テスト広告のビルドです');
}

/* --- BGM（外部ファイル。dist/bgm/*.mp3 を、そのまま同梱。ページからは相対パスで読む） --- */
{
  const bg = path.join(repo, 'dist', 'bgm');
  must(fs.existsSync(bg), 'dist/bgm がありません');
  const files = fs.readdirSync(bg).filter((f) => f.endsWith('.mp3'));
  must(files.length >= 11, 'BGM が足りません（' + files.length + '件）');
  for (const f of files) copy(path.join(bg, f), path.join(out, 'bgm', f));
  console.log('build-www: BGM ' + files.length + '曲を同梱しました');
}

/* --- index.html --- */
const SPLIT = '<div id="app"></div>';
must(dist.includes(SPLIT), '<div id="app"> が見つかりません（ブラウザ版の構造が変わった？）');
let head = dist.slice(0, dist.indexOf(SPLIT));
let body = dist.slice(dist.indexOf(SPLIT));

// claude.ai 専用の <meta>
head = swap(head, '<meta name="claude:viewport-fit-sides" content="cover">\n', '', 'claude.ai 用の meta');
// Google Fonts（通信しない）。数字用の Archivo だけ同梱し、日本語は端末の標準フォント（ヒラギノ）にする
head = head.replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n?/, '');
{
  const re = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/;
  must(re.test(head), 'Google Fonts の読み込みが見つかりません');
  head = head.replace(re, '<style>@font-face { font-family: "Archivo"; src: url("fonts/archivo-var.woff2") format("woff2"); font-weight: 380 900; font-stretch: 62% 100%; font-style: normal; font-display: swap; }\n@font-face { font-family: "Dela Gothic One"; src: url("fonts/delagothic.woff2") format("woff2"); font-weight: 400; font-display: swap; }\n@font-face { font-family: "Zen Kaku Gothic New"; src: url("fonts/zen700.woff2") format("woff2"); font-weight: 700; font-display: swap; }\n@font-face { font-family: "Zen Kaku Gothic New"; src: url("fonts/zen900.woff2") format("woff2"); font-weight: 900; font-display: swap; }</style>\n<link rel="stylesheet" href="native/app.css">\n');
}
// アプリ内の文言：ブラウザ前提の言い回しを、アプリ用に直す
const wording = [
  ['進行状況は自動でこのブラウザに保存されます', '進行状況は自動でこの端末に保存されます'],
  ['ブラウザの仕様上、音は画面を一度クリックした後に鳴ります', '音が出ないときは、画面を一度タップしてください'],
  ['別のブラウザや端末に引き継ぐと', '別の端末に引き継ぐと'],
  ['セーブできませんでした（ブラウザの保存領域を確認してください）', 'セーブできませんでした（端末の空き容量を確認してください）'],
];
// 広告の区切り（プレイヤーが操作を終えたところだけ）
const breaks = [
  ["case 'go-growth': go('growth'); break;", "case 'go-growth': adBreak('game', function () { go('growth'); }); break;", '試合結果の「次へ」（成長へ）'],
  ["case 'go-tourney-end': go('tourneyEnd'); break;", "case 'go-tourney-end': adBreak('season', function () { go('tourneyEnd'); }); break;", '大会の終わりの「次へ」'],
];
for (const [a, b] of wording) body = body.split(a).join(b);   // 文言は、ゲーム側で言い回しが変わっていれば、何もしない（必須ではない）
for (const [a, b, w] of breaks) body = swap(body, a, b, w);
// adBreak の入口（アプリ版だけ。ブラウザ版には HSNative が無いので、何もせず続きへ進む）
body = swap(body, '<script>BB.boot();</script>', `<script>
/* iOSアプリ版だけ：プレイヤーが操作を終えた区切りで広告を挟む。広告の中身・頻度は native/bridge.js と ads-config.js が決める */
function adBreak(kind, cont) {
  var n = window.HSNative;
  if (n && typeof n.adBreak === 'function') { try { n.adBreak(kind, cont); return; } catch (e) { /* 広告で失敗しても、ゲームは続ける */ } }
  cont();
}
BB.boot();
</script>`, '起動の呼び出し');
// 'adBreak' は ui.js の IIFE の中から呼ぶので、グローバルに出しておく
body = swap(body, "function adBreak(kind, cont) {", "window.adBreak = function adBreak(kind, cont) {", 'adBreak の公開');

const html = '<!doctype html>\n<html lang="ja" class="is-app">\n<head>\n<meta charset="utf-8">\n'
  + '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">\n'
  + '<meta name="theme-color" content="#0f5536">\n<meta name="format-detection" content="telephone=no">\n'
  + head + '<script src="native/ads-config.js"></script>\n<script src="native/licenses.js"></script>\n<script src="native/bridge.js"></script>\n'
  + '</head>\n<body>\n' + body + '\n</body>\n</html>\n';
fs.writeFileSync(path.join(out, 'index.html'), html);
// 公開用なので、JavaScript・CSS のコメント（開発メモ）を取り除く（構文が壊れたら止まる）
execFileSync('node', [path.join(repo, 'tools', 'strip_comments.cjs'), path.join(out, 'index.html')], { stdio: ['ignore', 'ignore', 'inherit'] });   // 失敗の理由（エラー）は表示する

/* --- 最後に、外部の通信・広告が残っていないか確かめる --- */
const bad = [];
if (/googlesyndication|adsbygoogle|fonts\.googleapis|fonts\.gstatic/.test(html)) bad.push('index.html');
must(bad.length === 0, 'アプリ版に外部の通信・広告の記述が残っています: ' + bad.join(', '));
const urls = [...new Set(html.match(/https?:\/\/[^"'\s)<]+/g) || [])];
console.log('www/ を作りました（' + Math.round(fs.statSync(path.join(out, 'index.html')).size / 1024) + 'KB）。外部URL: ' + (urls.length ? urls.join(', ') : 'なし'));
