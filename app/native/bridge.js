/* ==================================================
   打つだけ高校野球 iOSアプリ  bridge.js  ── ゲーム本体と、アプリ（ネイティブ）の橋渡し

   ・アプリ用の www/ にだけ入る。ブラウザ版には読み込まれない。
   ・ゲーム本体は、広告の中身を知らない。知っているのは window.HSNative.adBreak(区切りの種類, 続き) だけ
     （ブラウザ版では HSNative が無いので、何も起きず、そのまま続きへ進む）。
   ・広告やネイティブの機能が失敗しても、ゲームは止まらない（どこも try/catch で、続きへ進む）。
   ・やること
       1. スプラッシュを閉じる・ステータスバー
       2. 同意（UMP）→ 追跡の確認（ATT）→ AdMob の初期化
       3. バナー広告：安全な画面だけに出す。ダイアログが開いているあいだ・試合中は消す
       4. インタースティシャル：adBreak で、頻度を守って出す
       5. 外のリンクは、アプリ内ブラウザで開く
       6. アプリが裏に回る・閉じるとき、ゲームに保存させる
   ================================================== */
(function () {
  'use strict';

  var Cap = window.Capacitor;
  var isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
  var CFG = window.HS_ADS_CONFIG || {};
  var log = function () { try { console.log.apply(console, ['[HSNative]'].concat([].slice.call(arguments))); } catch (e) { /* 何もしない */ } };

  /* ネイティブのプラグインを取り出す（Capacitor.Plugins に無ければ registerPlugin で） */
  var cache = {};
  function plugin(name) {
    if (cache[name]) return cache[name];
    var p = null;
    try {
      p = (Cap.Plugins && Cap.Plugins[name]) || (typeof Cap.registerPlugin === 'function' ? Cap.registerPlugin(name) : null);
    } catch (e) { p = null; }
    cache[name] = p;
    return p;
  }

  /* ---------- 広告ユニットID（テスト／本番） ---------- */
  function adIds() {
    var useTest = CFG.useTestAds !== false;       // 設定が無い・壊れているときは、安全なテスト側
    var set = (CFG.ids && (useTest ? CFG.ids.test : CFG.ids.prod)) || {};
    return { test: useTest, banner: set.banner || '', interstitial: set.interstitial || '' };
  }

  /* ---------- 状態 ---------- */
  var S = {
    started: Date.now(),
    ready: false,            // 同意が取れて、AdMob を初期化できた
    bannerShown: false,
    bannerWanted: false,
    interstitialReady: false,
    preparing: false,
    shownCount: 0,
    lastShownAt: 0,
    weight: 0,
    showing: false,
  };

  function setAdHeight(h) {
    try { document.documentElement.style.setProperty('--ad-h', (h > 0 ? h : 0) + 'px'); } catch (e) { /* 何もしない */ }
  }

  /* ---------- 設定画面の下に足すもの：広告の同意を、あとから変える入口（EU など）と、ライセンス ---------- */
  var privacyRequired = false;
  function modalRoot() { return document.getElementById('modal-root'); }
  function addSettingsExtras() {
    var root = modalRoot();
    if (!root) return;
    var h = root.querySelector('.mhead h2');
    if (!h || h.textContent.trim() !== '設定') return;
    if (root.querySelector('#app-extras')) return;
    var box = root.querySelector('.modal');
    if (!box) return;
    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.id = 'app-extras';
    panel.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    var title = document.createElement('h3');
    title.textContent = '広告・ライセンス・プライバシー';
    panel.appendChild(title);
    if (privacyRequired) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small';
      b.id = 'btn-ad-privacy';
      b.textContent = '広告のプライバシー設定（同意の変更）';
      b.addEventListener('click', function () {
        var AdMob = plugin('AdMob');
        if (AdMob) Promise.resolve(AdMob.showPrivacyOptionsForm()).catch(function (e) { log('プライバシー設定を開けませんでした', e && e.message); });
      });
      panel.appendChild(b);
    }
    var l = document.createElement('button');
    l.type = 'button';
    l.className = 'btn small';
    l.id = 'app-licenses';
    l.textContent = 'ライセンス';
    panel.appendChild(l);
    // プライバシーポリシー・お問い合わせ（App Store の審査で、アプリの中から見られることが求められる）。アプリ内ブラウザで開く
    [['プライバシーポリシー', 'https://roomhaird.com/privacy.html'], ['お問い合わせ', 'https://roomhaird.com/contact.html']].forEach(function (x) {
      var a = document.createElement('a');
      a.className = 'btn small';
      a.href = x[1];
      a.textContent = x[0];
      a.style.textAlign = 'center';
      panel.appendChild(a);
    });
    box.appendChild(panel);
  }

  /* ---------- 同意 → 追跡の確認 → 初期化 ---------- */
  function startAds() {
    var AdMob = plugin('AdMob');
    if (!AdMob) { log('AdMob プラグインがありません'); return Promise.resolve(false); }
    var ids = adIds();
    if (!ids.test && !(ids.banner || ids.interstitial)) { log('本番の広告ユニットIDが未設定のため、広告は出しません'); return Promise.resolve(false); }

    return Promise.resolve()
      .then(function () { return AdMob.requestConsentInfo(); })
      .then(function (info) {
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') return AdMob.showConsentForm();
        return info;
      })
      .then(function (info) {
        /* EU など、あとから同意を変えられる入口が要る地域なら、設定画面にボタンを出す（addSettingsExtras） */
        if (info && info.privacyOptionsRequirementStatus === 'REQUIRED') { privacyRequired = true; addSettingsExtras(); }
        /* 同意の確認ができていなければ（canRequestAds が真でなければ）、広告は出さない */
        if (!info || info.canRequestAds !== true) { log('同意が得られていないため、広告は出しません'); return false; }
        return askTracking(AdMob).then(function () {
          return AdMob.initialize({});
        }).then(function () { S.ready = true; return true; });
      })
      .catch(function (e) { log('広告の準備に失敗（ゲームは続けられます）', e && e.message); return false; });
  }

  function askTracking(AdMob) {
    if (CFG.askTracking === false) return Promise.resolve();
    return Promise.resolve()
      .then(function () { return AdMob.trackingAuthorizationStatus(); })
      .then(function (t) {
        if (t && t.status === 'notDetermined') return AdMob.requestTrackingAuthorization();
        return null;
      })
      .catch(function () { /* 確認できなくても、広告は（個人向けでない形で）続けられる */ });
  }

  /* ---------- バナー ---------- */
  function currentScreen() {
    try { return (window.BB && BB.UI && BB.UI.screen) || ''; } catch (e) { return ''; }
  }
  function modalOpen() {
    /* ダイアログ（設定・セーブ・選手の詳細など）が開いているあいだは出さない（広告の誤タップ防止） */
    var m = modalRoot();
    return !!(m && m.firstChild);
  }
  function bannerAllowedNow() {
    var B = CFG.banner || {};
    if (B.enabled === false) return false;
    if (modalOpen()) return false;
    if (S.showing) return false;
    return (B.screens || []).indexOf(currentScreen()) >= 0;
  }

  function updateBanner() {
    if (!S.ready) return;
    var AdMob = plugin('AdMob'), want = bannerAllowedNow();
    if (want === S.bannerWanted) return;
    S.bannerWanted = want;
    try {
      if (want) {
        if (S.bannerShown) {
          Promise.resolve(AdMob.resumeBanner()).catch(function () {});
        } else {
          var ids = adIds();
          if (!ids.banner) return;
          S.bannerShown = true;
          Promise.resolve(AdMob.showBanner({
            adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: ids.test,
          })).catch(function (e) { S.bannerShown = false; setAdHeight(0); log('バナーを出せませんでした', e && e.message); });
        }
      } else {
        setAdHeight(0);
        if (S.bannerShown) Promise.resolve(AdMob.hideBanner()).catch(function () {});
      }
    } catch (e) { log('バナーの操作に失敗', e && e.message); }
  }

  function watchScreens() {
    /* 画面の切り替え（#app の中身の入れ替え）とダイアログの出入りを見る。変化が続くあいだは、まとめて1回だけ判定する */
    var timer = null;
    var kick = function () { if (timer) return; timer = setTimeout(function () { timer = null; updateBanner(); addSettingsExtras(); }, 60); };
    try {
      var app = document.getElementById('app'), modal = modalRoot();
      if (app) new MutationObserver(kick).observe(app, { childList: true });
      if (modal) new MutationObserver(kick).observe(modal, { childList: true, subtree: true });
    } catch (e) { /* 監視できなければ、バナーは出さないだけ */ }
  }

  /* ---------- インタースティシャル ---------- */
  function prepareInterstitial() {
    if (!S.ready || S.preparing || S.interstitialReady) return;
    var ids = adIds(), I = CFG.interstitial || {};
    if (I.enabled === false || !ids.interstitial) return;
    S.preparing = true;
    Promise.resolve(plugin('AdMob').prepareInterstitial({ adId: ids.interstitial, isTesting: ids.test }))
      .then(function () { S.interstitialReady = true; })
      .catch(function (e) { log('全画面広告を読み込めませんでした', e && e.message); })
      .then(function () { S.preparing = false; });
  }

  function canShowInterstitial(kind) {
    var I = CFG.interstitial || {};
    if (I.enabled === false || !S.ready || !S.interstitialReady || S.showing) return false;
    if (document.visibilityState && document.visibilityState !== 'visible') return false;
    var now = Date.now();
    if ((now - S.started) / 1000 < (I.minSessionSeconds || 0)) return false;
    if (S.lastShownAt && (now - S.lastShownAt) / 1000 < (I.minIntervalSeconds || 0)) return false;
    if (S.shownCount >= (I.maxPerSession || 0)) return false;
    return true;
  }

  /**
   * ゲームから呼ばれる「区切り」。kind は 'game'（試合の結果で「次へ」）か 'season'（大会・年の終わり）。
   * 広告を出すときは、広告が閉じてから cont を呼ぶ。出さないときは、すぐ cont を呼ぶ。
   * cont は、必ず1回だけ呼ばれる。
   */
  function adBreak(kind, cont) {
    /* 全画面広告を開いている途中に、同じ「次へ」がもう一度押されたら無視する
       （広告が閉じたときに、最初の1回ぶんの続きが進む。二重に進めない） */
    if (S.showing) { log('広告の表示中なので、重ねて押された区切りは無視します'); return; }
    var called = false, timer = null;
    function done() {
      if (called) return;
      called = true;
      clearTimeout(timer);
      S.showing = false;
      /* 広告のあと、ゲームの音（WebAudio）が止まっていることがあるので、戻させる（field.js が focus を聞いている） */
      try { window.dispatchEvent(new Event('focus')); } catch (e) { /* 何もしない */ }
      try { cont(); } finally { setTimeout(function () { updateBanner(); prepareInterstitial(); }, 400); }
    }
    try {
      var I = CFG.interstitial || {};
      var w = (I.weights && I.weights[kind]) || 1;
      S.weight += w;
      if (S.weight < (I.threshold || 1) || !canShowInterstitial(kind)) { done(); return; }

      var AdMob = plugin('AdMob');
      S.showing = true;
      S.interstitialReady = false;
      S.weight = 0;
      S.lastShownAt = Date.now();
      S.shownCount++;
      setAdHeight(0);
      var handles = [];
      var off = function () { handles.forEach(function (h) { try { h.remove(); } catch (e) { /* 何もしない */ } }); };
      var finish = function () { off(); done(); };
      timer = setTimeout(finish, (I.watchdogSeconds || 120) * 1000);   // 万一、閉じた知らせが来なくても、ゲームを止めない
      Promise.all([
        AdMob.addListener('interstitialAdDismissed', finish),
        AdMob.addListener('interstitialAdFailedToShow', finish),
      ]).then(function (hs) { handles = hs; })
        .then(function () { return AdMob.showInterstitial(); })
        .catch(function (e) { log('全画面広告を出せませんでした', e && e.message); finish(); });
    } catch (e) { log('adBreak で例外（続けます）', e && e.message); done(); }
  }

  /* ---------- 外のリンクはアプリ内ブラウザで ---------- */
  function openExternal(url) {
    var B = plugin('Browser');
    if (B) { try { return Promise.resolve(B.open({ url: url })).catch(function () { window.open(url, '_blank'); }); } catch (e) { /* 下へ */ } }
    window.open(url, '_blank');
  }
  function interceptLinks() {
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) { ev.preventDefault(); openExternal(href); }
    }, true);
    var orig = window.open;
    window.open = function (url) {
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) { openExternal(url); return null; }
      return orig ? orig.apply(window, arguments) : null;
    };
  }

  /* ---------- ライセンス（設定の下の「ライセンス」） ---------- */
  function licenses() {
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('#app-licenses') : null;
      if (!a) return;
      ev.preventDefault();
      var t = String(window.HS_LICENSES || '').replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; });
      try {
        BB.openModal(function () { return { title: 'ライセンス', body: '<pre class="app-licenses">' + t + '</pre>' }; });
      } catch (e) { log('ライセンスを出せませんでした', e && e.message); }
    });
  }

  /* ---------- アプリの中断・復帰 ---------- */
  function lifecycle() {
    var A = plugin('App');
    if (!A) return;
    try {
      A.addListener('appStateChange', function (st) {
        if (st && st.isActive === false) {
          /* 裏に回る。ゲームに、いまの進行を保存させる（store.js が pagehide を聞いている） */
          try { window.dispatchEvent(new Event('pagehide')); } catch (e) { /* 何もしない */ }
        } else {
          setTimeout(updateBanner, 200);
          try { window.dispatchEvent(new Event('focus')); } catch (e) { /* 音を戻させる */ }
        }
      });
    } catch (e) { /* 何もしない */ }
  }

  /* ---------- 起動 ---------- */
  function boot() {
    if (!isNative) return;
    try { document.documentElement.classList.add('is-native'); } catch (e) { /* 何もしない */ }
    interceptLinks();
    licenses();
    lifecycle();
    watchScreens();
    /* スプラッシュ：描画が落ち着いてから閉じる */
    var Splash = plugin('SplashScreen');
    setTimeout(function () { if (Splash) { try { Splash.hide({ fadeOutDuration: 250 }); } catch (e) { /* 何もしない */ } } }, 350);
    var Bar = plugin('StatusBar');
    if (Bar) { try { Bar.setStyle({ style: 'DARK' }); } catch (e) { /* 何もしない */ } }
    /* 広告は、ゲームが見えてから準備する（起動を遅らせない） */
    var AdMob = plugin('AdMob');
    if (AdMob) {
      try {
        AdMob.addListener('bannerAdSizeChanged', function (size) { setAdHeight(size && size.height); });
        AdMob.addListener('bannerAdFailedToLoad', function () { setAdHeight(0); });
      } catch (e) { /* 何もしない */ }
    }
    setTimeout(function () {
      startAds().then(function (ok) { if (ok) { prepareInterstitial(); updateBanner(); } });
    }, 1200);
  }

  window.HSNative = {
    isNative: isNative,
    adBreak: adBreak,
    /* テスト用（実機では使わない） */
    __state: S,
    __internals: { updateBanner: updateBanner, canShowInterstitial: canShowInterstitial, startAds: startAds, prepareInterstitial: prepareInterstitial, adIds: adIds },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
