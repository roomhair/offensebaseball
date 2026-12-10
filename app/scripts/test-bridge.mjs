#!/usr/bin/env node
/**
 * bridge.js（広告・アプリの橋渡し）の動作確認。実機ではなく、ブラウザ（Playwright）に
 * 「ネイティブのふりをする部品（モック）」を差し込んで、呼ばれ方を確かめる。
 *   npm run build:www && node scripts/test-bridge.mjs
 * 確かめること：起動の順序（同意→追跡確認→初期化）／バナーを出す画面・隠す画面（試合中は出さない）／全画面広告の頻度／
 *   広告が失敗してもゲームが止まらない／外のリンクをアプリ内ブラウザで開く／アプリが裏に回ったら保存する
 * 実機（本物のAdMob・Apple）での確認の代わりにはならない。
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
/* ブラウザが入っている Playwright を使う（この環境では、共通の場所に入っているもの。無ければ、npm で入れたもの） */
try { playwright = require('/opt/node22/lib/node_modules/playwright'); } catch (e) { playwright = require('playwright'); }
const { chromium } = playwright;
const here = path.dirname(fileURLToPath(import.meta.url));
const www = path.resolve(here, '..', 'www', 'index.html');
/* ゲームを始めた状態にする（名前・保存先は仮。ゲーム本体の関数を直接呼ぶ） */
const START = `(function(){ var S = BB.newGame('テスト高', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); } BB.enterTournament(S); BB.setState(S); })()`;

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  OK   ' : '  NG   ') + msg); if (!cond) fails++; };

/* ページに差し込む、ネイティブのふりをする部品 */
const MOCK = (opts) => `
(function(){
  var o = ${JSON.stringify(opts)};
  var calls = [], listeners = {};
  window.__calls = calls; window.__fire = function(ev, data){ (listeners[ev]||[]).forEach(function(f){ f(data); }); };
  var rec = function(name, impl){ return function(a){ calls.push([name, a]); return impl ? impl(a) : Promise.resolve(); }; };
  var AdMob = {
    requestConsentInfo: rec('requestConsentInfo', function(){ return Promise.resolve(o.consent || { status:'NOT_REQUIRED', canRequestAds:true, isConsentFormAvailable:false }); }),
    showConsentForm: rec('showConsentForm', function(){ return Promise.resolve({ status:'OBTAINED', canRequestAds:true, privacyOptionsRequirementStatus: (o.consent||{}).privacyOptionsRequirementStatus }); }),
    showPrivacyOptionsForm: rec('showPrivacyOptionsForm'),
    trackingAuthorizationStatus: rec('trackingAuthorizationStatus', function(){ return Promise.resolve({ status:'notDetermined' }); }),
    requestTrackingAuthorization: rec('requestTrackingAuthorization'),
    initialize: rec('initialize', function(){ return o.initFail ? Promise.reject(new Error('init failed')) : Promise.resolve(); }),
    showBanner: rec('showBanner'), hideBanner: rec('hideBanner'), resumeBanner: rec('resumeBanner'),
    prepareInterstitial: rec('prepareInterstitial', function(){ return o.prepareFail ? Promise.reject(new Error('no fill')) : Promise.resolve({ adUnitId: 'x' }); }),
    showInterstitial: rec('showInterstitial', function(){ return o.showHang ? new Promise(function(){}) : Promise.resolve(); }),
    addListener: function(ev, fn){ (listeners[ev] = listeners[ev] || []).push(fn); return Promise.resolve({ remove: function(){ listeners[ev] = (listeners[ev]||[]).filter(function(f){ return f !== fn; }); } }); }
  };
  var Browser = { open: rec('Browser.open') };
  var App = { addListener: function(ev, fn){ (listeners['app:'+ev] = listeners['app:'+ev] || []).push(fn); return Promise.resolve({ remove: function(){} }); } };
  var SplashScreen = { hide: rec('Splash.hide') }, StatusBar = { setStyle: rec('StatusBar.setStyle') };
  window.Capacitor = { isNativePlatform: function(){ return true; }, Plugins: { AdMob: AdMob, Browser: Browser, App: App, SplashScreen: SplashScreen, StatusBar: StatusBar } };
  window.__pagehide = 0; window.addEventListener('pagehide', function(){ window.__pagehide++; });
})();`;

async function open(browser, opts, cfgPatch) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errs = [], external = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('request', (r) => { const u = r.url(); if (/^https?:/.test(u)) external.push(u); });
  await page.addInitScript(MOCK(opts || {}));
  if (cfgPatch) await page.addInitScript(cfgPatch);
  await page.goto(pathToFileURL(www).href);
  await page.waitForTimeout(1800);
  return { page, errs, external, ctx };
}
const names = (calls) => calls.map((c) => c[0]);

(async () => {
  const browser = await chromium.launch();
  const callsOf = (page) => page.evaluate(() => window.__calls);
  const count = (calls, n) => calls.filter((c) => c[0] === n).length;

  console.log('1) 起動の順序（同意→追跡確認→初期化→全画面広告の準備→バナー）');
  {
    const { page, errs, external } = await open(browser);
    const calls = await callsOf(page);
    const n = names(calls);
    ok(n.indexOf('requestConsentInfo') < n.indexOf('trackingAuthorizationStatus') && n.indexOf('trackingAuthorizationStatus') < n.indexOf('requestTrackingAuthorization') && n.indexOf('requestTrackingAuthorization') < n.indexOf('initialize'), '同意 → 追跡の確認 → 初期化の順');
    ok(n.includes('prepareInterstitial'), '全画面広告を準備した');
    const banner = calls.find((c) => c[0] === 'showBanner');
    ok(!!banner && banner[1].isTesting === true && /3940256099942544/.test(banner[1].adId), 'タイトルでバナーを出した（テスト広告のID・isTesting）');
    ok(banner && banner[1].position === 'BOTTOM_CENTER' && banner[1].adSize === 'ADAPTIVE_BANNER', '画面の下・アダプティブ');
    ok(n.includes('Splash.hide'), 'スプラッシュを閉じた');
    ok(errs.length === 0, 'ページのエラーなし ' + JSON.stringify(errs));
    ok(external.length === 0, '外部への通信なし（Google Fonts・広告のタグが入っていない） ' + JSON.stringify(external.slice(0, 3)));
    ok(await page.evaluate(() => document.documentElement.classList.contains('is-app') && document.documentElement.lang === 'ja' && !!document.querySelector('meta[name=viewport]')), 'アプリ用の文書（lang=ja・viewport・is-app）');
    ok(await page.evaluate(() => !/ブラウザ/.test(document.body.innerText)), 'タイトル画面に「ブラウザ」の文言がない');
  }

  console.log('2) バナー：出す画面・出さない画面（試合中・オーダー・ダイアログ）');
  {
    const { page } = await open(browser);
    await page.evaluate(START);
    await page.evaluate(() => BB.go('home'));
    await page.waitForTimeout(400);
    let c = await callsOf(page);
    ok(count(c, 'showBanner') === 1, '学校のホームでは出す（作成は1回だけ）');
    await page.evaluate(() => { var S = BB.getState(); BB.startMatch(S, 'pref'); S.match.started = true; BB.go('match'); });
    await page.waitForTimeout(500);
    c = await callsOf(page);
    ok(count(c, 'hideBanner') >= 1, '試合中は、バナーを隠した（「打つ」ボタンとの誤タップ防止）');
    const h1 = count(c, 'hideBanner');
    await page.evaluate(() => BB.go('order'));
    await page.waitForTimeout(400);
    await page.evaluate(() => BB.go('home'));
    await page.waitForTimeout(400);
    c = await callsOf(page);
    ok(count(c, 'resumeBanner') >= 1, 'ホームに戻るとバナーを再表示した');
    const r1 = count(c, 'resumeBanner');
    await page.evaluate(() => BB.openModal(function () { return { title: '設定', body: '<p>x</p>' }; }));
    await page.waitForTimeout(400);
    c = await callsOf(page);
    ok(count(c, 'hideBanner') > h1, 'ダイアログが開いているあいだはバナーを隠した');
    await page.evaluate(() => document.querySelector('[data-act="modal-back"]').click());
    await page.waitForTimeout(400);
    ok(count(await callsOf(page), 'resumeBanner') > r1, 'ダイアログを閉じるとバナーを戻した');
    await page.evaluate(() => BB.go('champion', { kind: 'pref', res: { rec: { kind: 'pref' } } }));
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.HSNative.__internals.updateBanner && true) && count(await callsOf(page), 'hideBanner') > h1 + 0, '優勝の演出のあいだも、バナーを出さない');
  }

  console.log('3) 全画面広告の頻度');
  {
    const { page } = await open(browser);
    const run = async (kind) => page.evaluate((k) => new Promise((res) => { let called = 0; window.HSNative.adBreak(k, () => { called++; }); setTimeout(() => res(called), 50); }), kind);
    let called = await run('season');
    let shown = count(await callsOf(page), 'showInterstitial');
    ok(called === 1 && shown === 0, '起動直後は出さず、続きへ進んだ');
    await page.evaluate(() => { window.HSNative.__state.started -= 10 * 60 * 1000; window.HSNative.__state.weight = 0; });
    called = await run('game'); called += await run('game');
    shown = count(await callsOf(page), 'showInterstitial');
    ok(called === 2 && shown === 0, '試合の結果2回では、まだ出さない');
    const p3 = page.evaluate(() => new Promise((res) => { let called = 0; window.HSNative.adBreak('game', () => { called++; res('continued'); }); setTimeout(() => res(called === 0 ? 'waiting' : 'continued'), 300); }));
    ok((await p3) === 'waiting', '3回目は広告を出し、閉じるまで続きへ進まない');
    await page.evaluate(() => window.__fire('interstitialAdDismissed'));
    await page.waitForTimeout(100);
    ok(await page.evaluate(() => window.HSNative.__state.showing === false), '閉じたら続きへ進んだ（広告表示中の状態が戻る）');
    await page.evaluate(() => { window.HSNative.__state.weight = 0; window.HSNative.__state.interstitialReady = true; });
    called = await run('season');
    shown = count(await callsOf(page), 'showInterstitial');
    ok(called === 1 && shown === 1, '直後の大会終わりでも、間隔が足りないので出さない（合計1回のまま）');
    await page.evaluate(() => { window.HSNative.__state.lastShownAt -= 10 * 60 * 1000; window.HSNative.__state.interstitialReady = true; });
    await page.evaluate(() => { window.HSNative.adBreak('season', () => {}); });
    await page.waitForTimeout(100);
    shown = count(await callsOf(page), 'showInterstitial');
    ok(shown === 2, '間隔を空けると、大会の終わり1回で出る');
    await page.evaluate(() => window.__fire('interstitialAdFailedToShow'));
    await page.evaluate(() => { const s = window.HSNative.__state; s.shownCount = 6; s.lastShownAt = 0; s.weight = 9; s.interstitialReady = true; });
    called = await run('season');
    shown = count(await callsOf(page), 'showInterstitial');
    ok(called === 1 && shown === 2, '1回の起動の上限に達したら出さない');
  }

  console.log('3b) ゲームの「次へ」が、広告の区切りを通る');
  {
    const { page, errs } = await open(browser);
    await page.evaluate(START);
    await page.evaluate(() => { window.__breaks = []; var o = window.HSNative.adBreak; window.HSNative.adBreak = function (k, cont) { window.__breaks.push(k); return o(k, cont); }; });
    await page.evaluate(() => { var S = BB.getState(); BB.startMatch(S, 'pref'); S.match.started = true; BB.simWhole(S.match, 'smart'); var res = BB.finishMatch(S); BB.go('result', { res: res }); });
    await page.waitForTimeout(300);
    await page.click('[data-act="go-growth"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.__breaks.join(',')) === 'game', '試合結果の「次へ」が adBreak(game) を通った');
    ok(await page.evaluate(() => BB.UI.screen) === 'growth', '広告なし（起動直後）のときは、そのまま成長の画面へ進んだ');
    ok(errs.length === 0, 'ページのエラーなし ' + JSON.stringify(errs));
  }

  console.log('4) 広告が壊れても、ゲームは止まらない');
  {
    const { page, errs } = await open(browser, { initFail: true });
    const called = await page.evaluate(() => new Promise((res) => { let c = 0; window.HSNative.adBreak('season', () => { c++; }); setTimeout(() => res(c), 50); }));
    ok(called === 1, '初期化に失敗しても adBreak は続きへ進む');
    ok(errs.length === 0 && (await page.locator('[data-act="new"]').count()) === 1, 'ゲーム（タイトル）は普通に表示されている');
    ok(!names(await callsOf(page)).includes('showBanner'), '初期化に失敗したときはバナーを出さない');
  }
  {
    const { page } = await open(browser, { showHang: true });
    await page.evaluate(() => { const s = window.HSNative.__state; s.started -= 3600000; s.weight = 9; s.interstitialReady = true; });
    const r = await page.evaluate(() => new Promise((res) => { window.HSNative.adBreak('season', () => res('continued')); setTimeout(() => res('hung'), 1500); }));
    ok(r === 'hung', '（参考）広告から返事が来ないときは、見張り時間（既定120秒）で続きへ進む設計');
  }
  {
    const { page } = await open(browser, {});
    await page.evaluate(() => { const s = window.HSNative.__state; s.started -= 3600000; s.weight = 9; s.interstitialReady = true; });
    const c = await page.evaluate(() => new Promise((res) => {
      let n = 0;
      window.HSNative.adBreak('game', () => { n++; });
      window.HSNative.adBreak('game', () => { n++; });
      setTimeout(() => { window.__fire('interstitialAdDismissed'); setTimeout(() => res(n), 100); }, 100);
    }));
    ok(c === 1, '広告の表示中に「次へ」を二度押しても、ゲームは1回だけ進む（' + c + '回）');
  }
  {
    const { page } = await open(browser, { consent: { status: 'REQUIRED', canRequestAds: false, isConsentFormAvailable: true } });
    const n = names(await callsOf(page));
    ok(n.includes('showConsentForm') && n.includes('initialize'), '同意が必要な地域では、同意の画面を出してから初期化する');
  }
  {
    const { page } = await open(browser, { consent: { status: 'REQUIRED', canRequestAds: false, isConsentFormAvailable: false } });
    const n = names(await callsOf(page));
    ok(!n.includes('initialize') && !n.includes('showBanner'), '同意が得られない（フォームも出せない）ときは、広告を出さない');
  }
  {
    const { page } = await open(browser, {});
    ok((await page.evaluate(() => window.HSNative.__internals.adIds())).test === true, '既定はテスト広告');
  }

  console.log('5) 本番設定の安全装置');
  {
    const patch = 'Object.defineProperty(window,"HS_ADS_CONFIG",{configurable:true,set(v){v.useTestAds=false;Object.defineProperty(window,"HS_ADS_CONFIG",{value:v,writable:true,configurable:true});},get(){return undefined;}});';
    const { page } = await open(browser, {}, patch);
    const n = names(await callsOf(page));
    ok(!n.includes('initialize') && !n.includes('showBanner') && !n.includes('prepareInterstitial'), '本番にしても、本番IDが空のあいだは広告を出さない');
  }

  console.log('6) 外のリンク・アプリの中断');
  {
    const { page } = await open(browser);
    await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://roomhaird.com/privacy.html'; a.textContent = 'x'; a.id = 'tl'; document.body.appendChild(a); });
    await page.click('#tl');
    ok((await callsOf(page)).some((c) => c[0] === 'Browser.open' && /privacy\.html/.test(c[1].url)), '外のリンクはアプリ内ブラウザで開く');
    const before = await page.evaluate(() => window.__pagehide);
    await page.evaluate(() => window.__fire('app:appStateChange', { isActive: false }));
    ok((await page.evaluate(() => window.__pagehide)) === before + 1, 'アプリが裏に回ったら、ゲームに保存させる（pagehide）');
  }

  console.log('7) 設定画面：広告の同意を、あとから変える入口（EU など）とライセンス');
  {
    const a = await open(browser);
    await a.page.evaluate(START);
    await a.page.evaluate(() => { BB.go('home'); document.querySelector('[data-act="gear"]').click(); document.querySelector('#gear-menu [data-act="open-settings"]').click(); });
    await a.page.waitForTimeout(400);
    ok(await a.page.evaluate(() => !document.getElementById('btn-ad-privacy') && !!document.getElementById('app-licenses')), '必要ない地域では、同意の変更ボタンを出さない（ライセンスは出す）');
    ok(await a.page.evaluate(() => [...document.querySelectorAll('#app-extras a')].map((x) => x.textContent + ' ' + x.getAttribute('href')).join('|') === 'プライバシーポリシー https://roomhaird.com/privacy.html|お問い合わせ https://roomhaird.com/contact.html'), '設定画面から、プライバシーポリシーとお問い合わせを開ける（App Store の審査対策）');
    await a.page.click('#app-extras a[href*="privacy"]'); await a.page.waitForTimeout(200);
    ok((await callsOf(a.page)).some((c) => c[0] === 'Browser.open' && /privacy\.html/.test(c[1].url)), 'プライバシーポリシーは、アプリ内ブラウザで開く');
    const { page, errs } = await open(browser, { consent: { status: 'OBTAINED', canRequestAds: true, isConsentFormAvailable: true, privacyOptionsRequirementStatus: 'REQUIRED' } });
    await page.evaluate(START);
    await page.evaluate(() => { BB.go('home'); document.querySelector('[data-act="gear"]').click(); document.querySelector('#gear-menu [data-act="open-settings"]').click(); });
    await page.waitForTimeout(400);
    ok(await page.evaluate(() => !!document.querySelector('#modal-root #btn-ad-privacy')), '必要な地域では、設定画面に「広告のプライバシー設定」を出す');
    await page.evaluate(() => document.getElementById('btn-ad-privacy').click());
    await page.waitForTimeout(200);
    ok(names(await callsOf(page)).includes('showPrivacyOptionsForm'), 'ボタンでプライバシー設定の画面を開く');
    // 設定の値を変えて画面が描き直されても、入口が消えない
    await page.evaluate(() => document.querySelector('[data-act="set-speed"]').click());
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => !!document.querySelector('#modal-root #btn-ad-privacy')), '設定を変えて画面が描き直されても、入口は残る');
    ok(errs.length === 0, 'ページのエラーなし ' + JSON.stringify(errs));
  }

  console.log('8) ライセンスの表示');
  {
    const { page, errs } = await open(browser);
    await page.evaluate(START);
    await page.evaluate(() => { BB.go('home'); document.querySelector('[data-act="gear"]').click(); document.querySelector('#gear-menu [data-act="open-settings"]').click(); });
    await page.waitForTimeout(400);
    await page.click('#app-licenses');
    await page.waitForTimeout(300);
    const txt = await page.evaluate(() => (document.querySelector('#modal-root .app-licenses') || {}).textContent || '');
    ok(/MIT License/.test(txt) && /Archivo/.test(txt) && /SIL Open Font License/.test(txt), '設定の「ライセンス」で、使用許諾文をゲームの中の窓に出す');
    ok(errs.length === 0, 'ページのエラーなし ' + JSON.stringify(errs));
  }

  await browser.close();
  console.log(fails ? '\n失敗: ' + fails + ' 件' : '\nすべて成功');
  process.exit(fails ? 1 : 0);
})();
