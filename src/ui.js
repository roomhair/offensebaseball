/* 画面（UI）と画面遷移 */
(function (BB) {
  'use strict';
  var S = null;
  var UI = { screen: 'title', param: null, rosterTab: 'ability', modalStack: [], fv: null, mc: null, settings: { bgm: 40, se: 70, seVer: 2, speed: 2, quality: 2, qv: 1 } };
  // 画質：0=低（半分の解像度でドット感のある表示）、1=標準、2=高（高精細画面）
  BB.renderScale = function () { var q = UI.settings.quality; return q === 2 ? Math.min(2, window.devicePixelRatio || 1) : (q === 1 ? 1 : 0.5); };
  BB.UI = UI;
  var $app, $modal;
  var SETTINGS_KEY = 'yakyubu_story_settings_v1';

  // ---------- ユーティリティ ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function geniusOf(p) {
    if (p.genius !== undefined) return p.genius;
    if (!S) return null;
    var f = BB.findAny(S, p.id); if (f) return f.p.genius || null;
    if (S.match) { var o = BB.playerById(S.match, 'them', p.id); if (o) return o.genius || null; }
    return null;
  }
  function pn(p, extra, noDia) { if (!p) return ''; var g = geniusOf(p); return '<button class="pn" data-pid="' + esc(p.id) + '"' + (extra || '') + '>' + esc(p.name) + '</button>' + (g ? '<span class="gstar" title="' + esc(BB.geniusText(p.genius !== undefined ? p : (BB.findAny(S, p.id) || { p: p }).p) || BB.GENIUS_LABEL[g]) + '">★</span>' : '') + (p.awakened && !noDia ? '<span class="gdia" title="覚醒済み">◆</span>' : ''); }
  function rk(v) { var r = BB.rank(v); return '<span class="rk rk-' + r + '">' + r + '</span><span class="rankval' + (v > 100 ? ' ss' : '') + '">' + v + '</span>'; }
  // 打球方向の得意（引っ張り○%・流し○%）
  function sprayTxt(p) { var s = p && p.spray != null ? p.spray : 0, pu = Math.round(50 + s * 40); return '引っ張り' + pu + '%・流し' + (100 - pu) + '%' + (s > 0.35 ? '（引っ張りが得意）' : s < -0.35 ? '（流し打ちが得意）' : ''); }
  function bodyTxt(p) { return p && p.ht ? Math.round(p.ht) + 'cm・' + Math.round(p.wt) + 'kg' : ''; }
  function spTag(p) { return p && p.special && p.special.locked ? '<sup class="sp-mark" title="' + esc(p.special.type) + '（入部1年目の夏まで）">※</sup>' : ''; }
  // ※の選手の注意書き（表の下に小さく）
  function spNote(list) {
    var sp = (list || []).filter(function (p) { return p && p.special && p.special.locked; });
    return sp.length ? '<div class="sp-note">' + sp.map(function (p) { return '※ ' + esc(p.name) + '：' + esc(p.special.type); }).join('　') + '（入部1年目の夏まで）</div>' : '';
  }
  function nameCell(p) { return pn(p) + spTag(p) + (p && p.ht ? '<span class="nmb">' + bodyTxt(p) + '</span>' : ''); }
  function handTxt(p) { return (p.throws === 'L' ? '左' : '右') + '投' + (p.bats === '両' ? '両' : p.bats) + '打'; }
  function brkLevel(k) { return Math.max(1, Math.min(7, 1 + Math.floor((k - 10) / 13))); }
  function brkChips(pit) { return pit.ps.map(function (x) { return '<span class="luball">' + esc(x.note && /高速|スロー/.test(x.note) ? x.note : x.t) + ' <b>' + brkLevel(x.k) + '</b></span>'; }).join(''); }
  function potTxt(v) { return v ? '<span class="pot pot-' + v + '">' + v + '</span>' : '-'; }
  function trajTxt(n) {
    var ang = { 1: 8, 2: 28, 3: 48, 4: 68 }[n] || 28;
    return '<span class="traj" title="弾道' + n + '"><svg viewBox="0 0 18 14" aria-hidden="true"><g transform="rotate(' + (-ang) + ' 2 12)"><line x1="2" y1="12" x2="14" y2="12"/><path d="M16.5 12 L12 9.6 V14.4Z"/></g></svg><b>' + n + '</b></span>';
  }
  function f3(v) { return BB.fmt3(v); }
  function save() { if (S && !UI.btest) BB.autosave(S); }   // 打撃テスト中は、セーブを上書きしない
  function toast(msg, ms) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 1800);
  }
  function loadSettings() {
    try { var t = localStorage.getItem(SETTINGS_KEY); if (t) Object.assign(UI.settings, JSON.parse(t)); } catch (e) { }
    UI.settings.seVer = 2;   // 効果音は ver.2.0 だけ（選べない）
    if (UI.settings.qv !== 1) { UI.settings.quality = 2; UI.settings.qv = 1; } // 画質の既定を元（高）に戻す
    BB.Audio.settings = UI.settings;
  }
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(UI.settings)); } catch (e) { } BB.Audio.apply(); }
  function speedMul() { return [1.5, 1.5, 1, 0.5][UI.settings.speed] || 1; }

  function phaseLabel() {
    if (!S) return '';
    // 試合中は、その試合が何の試合か（県予選 2回戦、全国大会 準決勝 など）を書く
    if (UI.screen === 'match' && S.match && S.match.label) return S.year + '年度　' + ({ pref: '7月 ', nat: '8月 ', world: '8月 ' }[S.match.kind] || '') + S.match.label;
    var m = { freshmen: S.winterSeen ? '新入部員を選ぶ' : '冬の間の成長', preseason: '春季（4〜6月）', summer: '7月 夏の大会直前', pref: '7月 夏の' + BB.prefExam(S.pref), nat: '8月 全国大会', world: '8月 世界大会', space: '8月 宇宙大会', over: '8月 大会終了', retire: '9月 引退・ドラフト' };
    return S.year + '年度　' + (m[S.phase] || '');
  }

  var RESUME_SCREENS = { result: 1, champion: 1, growth: 1, awaken: 1, awakenStatus: 1, tourneyEnd: 1, seasonEnd: 1, worldAdvance: 1, spaceAdvance: 1 };
  function go(screen, param) {
    if (S && S.phase === 'freshmen' && screen !== 'title' && screen !== 'newgame') screen = S.winterSeen ? 'newyear' : 'winter'; // 冬の成長を見て、新入部員を選ぶまで、ほかの画面へは進めない
    UI.screen = screen; UI.param = param || null;
    // 勝利画面・成長画面などで閉じても、次に開いたときにその画面から再開できるよう、セーブに残す（それ以外の画面へ進んだら消す）
    if (S) { var rs = RESUME_SCREENS[screen] ? { screen: screen, param: param || null } : null; if (rs || S.resume) { try { S.resume = rs ? JSON.parse(JSON.stringify(rs)) : null; save(); } catch (e) { S.resume = null; } } }
    if (UI.fv) { UI.fv.destroy(); UI.fv = null; }
    render();
    syncBgm();
    window.scrollTo(0, 0);
  }
  BB.go = go;
  // 決勝へ進むときの短い演出（「県予選／決勝」など）。触れると飛ばせる
  function finalIntro(sub, done) {
    var ov = document.createElement('div'), fin = false;
    ov.className = 'final-intro';
    ov.innerHTML = '<div class="fi-band"><div class="fi-sub">' + esc(sub) + '</div><div class="fi-title">決勝</div></div>';
    var end = function () { if (fin) return; fin = true; ov.classList.add('out'); done(); setTimeout(function () { ov.remove(); }, 380); };
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); end(); });
    document.body.appendChild(ov);
    try { BB.Audio.se('up'); } catch (e) { }
    setTimeout(end, 1900);
  }
  // 画面に合わせてBGMを選ぶ：タイトル／大会の試合前（県予選の決勝は別の曲）／それ以外（ホームなど）。試合中の曲は試合画面が流す
  function bgmSceneOf() {
    var sc = UI.screen;
    if (sc === 'match') return null;
    if (sc === 'title' || sc === 'newgame' || !S) return 'title';
    var m0 = S.match;
    if (sc === 'home' && m0 && m0.started && !m0.finished && !m0.btest && m0.kind !== 'practice') return 'pre';   // 試合の途中でホームに戻ったときは、試合前・トーナメント表の曲（決勝の途中でも同じ）
    if (sc === 'champion') return 'champ';   // 優勝画面の曲
    if (sc === 'tourneyEnd' || sc === 'seasonEnd' || sc === 'retire') return 'end';   // 夏の終わり・引退（ドラフト）の曲
    if (sc === 'bracket') {   // トーナメント表は、普通の試合開始前の曲
      var bst = (UI.param && UI.param.stage) || S.phase, BT = S.season && S.season[bst];
      if (BT && BT.rounds) return 'pre';   // 決勝の試合前の曲は、決勝の試合前の画面だけ（表は普通の試合前の曲）
    }
    if ((sc === 'growth' || sc === 'awaken' || sc === 'awakenStatus') && S.season && S.season.lastGrowth && S.season.lastGrowth.official && S.season.lastGrowth.win) return 'vic';   // 勝った試合の直後の成長画面も、勝利の曲のまま
    if ((sc === 'growth' || sc === 'awaken' || sc === 'awakenStatus') && S.season && S.season.lastGrowth && S.season.lastGrowth.official && S.season.lastGrowth.win === false) return 'lose';   // 負けた試合の直後の成長画面も、敗戦画面の曲のまま
    if (sc === 'result' && UI.param && UI.param.res && UI.param.res.rec && UI.param.res.rec.result !== '勝' && UI.param.res.rec.kind !== 'practice') return 'lose';   // 敗戦画面の曲
    if (sc === 'result' && UI.param && UI.param.res && UI.param.res.rec && UI.param.res.rec.result === '勝' && UI.param.res.rec.kind !== 'practice') return 'vic';   // 勝利画面の曲
    var m = S.match;
    if (m && !m.started && !m.btest && (sc === 'preview' || sc === 'order') && m.kind !== 'practice') {
      var T = S.season && S.season[m.kind];   // 地方大会・全国大会・世界大会のどれでも、決勝の試合前は決勝の曲
      return T && m.round === BB.lastRound(T) ? 'final' : 'pre';
    }
    if (sc === 'records' || (sc === 'tourneyStats' && UI.param && UI.param.fromRec)) return 'home';   // 記録の画面だけは別の曲
    return 'title';   // タイトルの曲を、ホームなどでもそのまま流し続ける
  }
  function matchBgm() { var k = S && S.match && S.match.kind; return k === 'nat' ? 'nat' : k === 'world' ? 'wld' : k === 'space' ? 'spc' : 'game'; }   // 全国大会・世界大会の試合中は、それぞれ専用の曲
  // 曲の先読み：いま流れている画面と、次に移りうる画面の曲を、先にダウンロードしておく（初めて鳴らすときの待ちをなくす）
  function planBgm() {
    try {
      var Z = S && S.season, stage = !Z ? ['game'] : Z.space ? ['spc'] : Z.world ? ['wld', 'spc'] : Z.nat ? ['nat', 'wld'] : ['game', 'nat'];
      var scr = UI.screen, next = !S ? null : scr === 'match' ? ['vic', 'lose'] : (scr === 'preview' || scr === 'order') ? [matchBgm()] : scr === 'champion' ? ['vic'] :
        (scr === 'result' || scr === 'growth' || scr === 'awaken' || scr === 'awakenStatus') ? ['pre', 'end', 'champ'] : scr === 'bracket' ? ['final'] : (scr === 'tourneyEnd' || scr === 'seasonEnd' || scr === 'retire') ? ['title'] : ['pre'];   // 次に移りうる画面の曲（すぐ流せるよう、デコードまで済ませる）
      var list = [BB.Audio.scene || 'title'].concat(next || [], ['pre', 'final', 'title'], stage, ['home', 'vic', 'lose', 'end', 'champ']).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      BB.Audio.plan(list, next);
    } catch (e) { }
  }
  function syncBgm() { var b = bgmSceneOf(); if (b) BB.Audio.playBgm(b); planBgm(); }
  UI.syncBgm = syncBgm;
  // どこを触っても（ボタン以外でも）、最初に触れたときにその画面の曲を流し始める
  document.addEventListener('pointerdown', function () { BB.Audio.init(); if (BB.Audio.ctx && !BB.Audio.track) { if (UI.screen === 'match') BB.Audio.playBgm(matchBgm()); else syncBgm(); } }, true);

  function topbar() {
    // 学校のホーム画面では「打つだけ高校野球」と書き、押すとタイトル（打つだけ高校野球のホーム）へ。ほかの画面では学校名・年度を書き、押すと学校のホームへ（試合中は確認、打撃テストは終了）
    var onHome = S && UI.screen === 'home' && !(S.match && S.match.btest);
    var act = !S ? 'go-title' : onHome ? 'go-title' : (S.match && S.match.btest ? 'bt-exit' : (UI.screen === 'match' && S.match && !S.match.finished ? 'confirm-home' : 'go-home'));
    return '<div class="topbar">' +
      '<div class="tb-l" data-act="' + act + '" style="cursor:pointer">' + (S && !onHome ? '<span class="school">' + esc(S.school) + '</span><span class="when">' + esc(phaseLabel()) + '</span>' : '<span class="school">打つだけ高校野球</span>') + '</div>' +
      '<button class="btn-gear" data-act="gear" aria-label="メニュー（セーブ・設定・info）"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>';
  }

  // 画面の説明文などの長い文章：読点・句点・スペースの区切りごとにまとめ、言葉の途中では折り返さない（表・ボタン・実況欄は対象外）
  // 長い文節を、助詞（は・が・を・に・で・と・も・へ）のあとや括弧の前でさらに区切る（狭い画面で文節の途中の変な所で改行しないように）
  function parts(w) {
    if (w.length <= 10) return [w];
    var out = [], cur = '';
    for (var i = 0; i < w.length; i++) {
      var ch = w[i], nx = w[i + 1] || '';
      if (ch === '（' || ch === '「') { if (cur.length >= 3) { out.push(cur); cur = ''; } }
      cur += ch;
      if (/[はがをにでともへ）」]/.test(ch) && /[\u3400-\u9fff々\u30a0-\u30ffA-Za-z0-9０-９（「]/.test(nx) && cur.length >= 3 && w.length - i - 1 >= 3) { out.push(cur); cur = ''; }
    }
    if (cur) out.push(cur);
    return out;
  }
  function wrapProse(root) {
    if (!root || !document.createTreeWalker) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = tw.nextNode())) if (n.nodeValue.length >= 12) list.push(n);
    list.forEach(function (t) {
      var par = t.parentNode;
      if (!par || par.closest('table,button,select,textarea,svg,canvas,script,style,.nb,.cl,.banner,.tbl-wrap,[data-nowrap]')) return;
      var d = getComputedStyle(par).display;
      if (d.indexOf('flex') >= 0 || d.indexOf('grid') >= 0 || d === 'table-cell') return;
      var f = document.createDocumentFragment();
      // 「大西 翼」のような氏名（漢字1〜3字＋半角空白＋漢字1〜3字）の間では改行しない（改行しない空白にする）
      var K = '\u3400-\u9fff々';
      var tx = String(t.nodeValue).replace(new RegExp('(^|[^' + K + '])([' + K + ']{1,3}) (?=[' + K + ']{1,3}(?![' + K + ']))', 'g'), '$1$2\u00a0');
      tx.replace(/([^、。！？： \t\r\n\u3000]+[、。！？：]?)|([ \t\r\n\u3000]+)/g, function (m, w, sp) {
        if (w) parts(w).forEach(function (x) { var e = document.createElement('span'); e.className = 'cl'; e.textContent = x; f.appendChild(e); });
        else f.appendChild(document.createTextNode(sp));
        return '';
      });
      par.replaceChild(f, t);
    });
  }

  function render() {
    var fn = SCREENS[UI.screen] || SCREENS.title;
    // 同じ画面の描き直し（選択など）では、横にスクロールした表の位置を保つ
    var sc = null;
    if (UI.lastRendered === UI.screen) sc = [].map.call($app.querySelectorAll('.tbl-wrap'), function (e) { return e.scrollLeft; });
    $app.classList.toggle('ng-enter', UI.lastRendered !== UI.screen);   // 画面が切り替わったときだけ、入ってくる動きを付ける
    $app.innerHTML = fn(UI.param);
    UI.lastRendered = UI.screen;
    document.documentElement.setAttribute('data-screen', UI.screen);   // 画面の種類（ブラウザ版のサイトでは、広告を出してよい画面かどうかに使う）
    // 世界大会に入ってからは世界大会風、宇宙大会に入ってからは宇宙大会風の背景（その年度の夏が終わるまで）
    var stg = S && S.season && S.phase !== 'title' ? (S.season.space ? 'space' : S.season.world ? 'world' : '') : '';
    if (UI.screen === 'title' || UI.screen === 'newgame') stg = '';
    if (stg) document.documentElement.setAttribute('data-stage', stg); else document.documentElement.removeAttribute('data-stage');
    if (sc) [].forEach.call($app.querySelectorAll('.tbl-wrap'), function (e, i) { if (sc[i]) e.scrollLeft = sc[i]; });
    wrapProse($app);
    if (AFTER[UI.screen]) AFTER[UI.screen](UI.param);
  }

  // ---------- モーダル（スタック式） ----------
  UI.modalScrolls = [];   // 重ねて開く前の、下の画面のスクロール位置（戻るとき元の位置に戻す）
  function openModal(fn) { var bg0 = $modal.querySelector('.modal-bg'); UI.modalScrolls.push(bg0 ? bg0.scrollTop : 0); UI.modalStack.push(fn); renderModal(); }
  function bgmRestore() { if (UI.bgmRestore) { var sc = UI.bgmRestore; UI.bgmRestore = null; BB.Audio.track = null; BB.Audio.playBgm(sc); } }   // 設定で別の場面の曲を試聴していたら、元の曲に戻す
  function closeModal() { UI.modalStack.pop(); var sy = UI.modalScrolls.pop() || 0; renderModal(); var bg1 = $modal.querySelector('.modal-bg'); if (bg1 && sy) bg1.scrollTop = sy; if (!UI.modalStack.length) bgmRestore(); }
  function closeAllModals() { UI.modalStack = []; UI.modalScrolls = []; renderModal(); bgmRestore(); }
  function renderModal() {
    if (!UI.modalStack.length) { $modal.innerHTML = ''; return; }
    var fn = UI.modalStack[UI.modalStack.length - 1];
    var r = fn();
    $modal.innerHTML = '<div class="modal-bg" data-act="modal-bg"><div class="modal" role="dialog" aria-modal="true">' +
      '<div class="mhead"><h2>' + r.title + '</h2><button class="btn small" data-act="modal-back">' + (UI.modalStack.length > 1 ? '◀ 戻る' : '× 閉じる') + '</button></div>' +
      r.body + '</div></div>';
    if (r.after) r.after();
    wrapProse($modal);
    var bg = $modal.querySelector('.modal-bg'); if (bg) bg.scrollTop = 0;
  }
  BB.openModal = openModal;

  // ---------- 能力表示 ----------
  function abilityBlock(a, cmp) {
    function dif(d) { return cmp && d ? ' <small>' + diffTxt(d) + '</small>' : ''; }
    var html = '<div class="ab"><div class="abt"><span class="abl">弾道</span><span class="abr traj">' + trajTxt(a.traj) + '</span><b class="num">' + dif(a.traj - (cmp ? cmp.traj : 0)) + '</b></div><div class="bar"><i style="width:' + (a.traj * 25) + '%"></i></div></div>';
    BB.STAT_KEYS.forEach(function (k) {
      var v = a[k], r = BB.rank(v);
      html += '<div class="ab"><div class="abt"><span class="abl">' + BB.STAT_LABEL[k] + '</span><span class="rk rk-' + r + '">' + r + '</span><b class="num">' + v + dif(cmp ? v - cmp[k] : 0) + '</b></div><div class="bar' + (v > 100 ? ' over' : '') + '"><i style="width:' + Math.min(100, v) + '%"></i></div></div>';
    });
    return '<div class="abg">' + html + '</div>';
  }
  function pitchCard(pit) {
    return '<dl class="kv"><dt>最速</dt><dd><b class="num">' + pit.v + 'km/h</b></dd><dt>制球</dt><dd>' + rk(pit.c) + '</dd><dt>スタミナ</dt><dd>' + rk(pit.sta) + '</dd>' +
      '<dt>変化球</dt><dd>' + (pit.ps.length ? pit.ps.map(function (x) { return '<span class="luball">' + esc(BB.pitchLabel(x)) + ' <b>' + brkLevel(x.k) + '</b></span>'; }).join(' ') : 'ストレートのみ') + '</dd></dl>';
  }
  function diffTxt(d) { if (!d) return ''; return d > 0 ? '<span class="up">+' + d + '</span>' : '<span class="redt">' + d + '</span>'; }

  // wRC+・UZR の表示（UZRは、捕手・指名打者・記録のない年は「－」）。合計行のUZRは、記録のある年・選手の合計
  function wrcTd(st) { var v = BB.wRCplus(st); return '<td>' + (v == null || !st.PA ? '－' : v) + '</td>'; }
  function uzrSum(list) { var t = 0, n = 0; list.forEach(function (x) { if (x != null) { t += x; n++; } }); return n ? t : null; }
  function uzrTd(v) { return '<td>' + (v == null ? '－' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1)) + '</td>'; }
  var STAT_COLS = [['G', '試合'], ['PA', '打席'], ['AB', '打数'], ['H', '安打'], ['D', '二塁打'], ['T', '三塁打'], ['HR', '本塁打'], ['RBI', '打点'], ['R', '得点'], ['BB', '四球'], ['HBP', '死球'], ['SO', '三振'], ['SH', '犠打'], ['SF', '犠飛'], ['SB', '盗塁'], ['CS', '盗塁死']];
  function statsTable(s, opts) {
    opts = opts || {};
    var c = BB.calc(s);
    var cols = opts.noSac ? STAT_COLS.filter(function (x) { return x[0] !== 'SH'; }) : STAT_COLS;
    var h = '<div class="tbl-wrap"><table class="t"><tr>' + cols.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '<th>打率</th><th>出塁率</th><th>長打率</th><th>OPS</th></tr><tr>' +
      cols.map(function (x) { return '<td>' + (s[x[0]] || 0) + '</td>'; }).join('') +
      '<td class="gold">' + f3(c.avg) + '</td><td>' + f3(c.obp) + '</td><td>' + f3(c.slg) + '</td><td class="gold">' + f3(c.ops) + '</td></tr></table></div>';
    return h;
  }

  // 選手詳細
  function showPlayer(pid) {
    var f = S ? BB.findAny(S, pid) : null;
    if (!f && !S && UI.ngRosters) UI.ngRosters.forEach(function (r) { r.players.forEach(function (p) { if (p.id === pid) f = { type: 'player', p: p }; }); });
    if (!f && S && S.freshSets) S.freshSets.forEach(function (set) { set.forEach(function (p) { if (p.id === pid) f = { type: 'player', p: p }; }); }); // 新入部員の候補
    if (!f && S && S.match) {
      var op = BB.playerById(S.match, 'them', pid);
      if (op) f = { type: 'opp', p: op };
    }
    if (!f) return;
    if (f.type === 'pro') { openModal(function () { return proDetail(f.p); }); return; }
    openModal(function () { return playerDetail(f); });
  }
  BB.showPlayer = showPlayer;
  BB.resultLabel = function (ev) { return resultLabel(ev); };   // 試験用

  function playerDetail(f) {
    var p = f.p;
    var a, stats, chips = [], spray = '';
    var hand = (p.throws === 'L' ? '左投' : '右投') + (p.bats === '両' ? '両打' : p.bats + '打');
    if (f.type === 'player') {
      a = p; stats = p.stats;
      var inLine = S ? S.lineup.filter(function (e) { return e.pid === p.id; })[0] : null;
      chips = [S ? S.school : ((document.getElementById('ng-school') || {}).value || ''), p.grade + '年', BB.POS_FULL[p.pos], hand];
      if (p.ht) chips.push(Math.round(p.ht) + 'cm・' + Math.round(p.wt) + 'kg');
      if (S) chips.push(inLine ? (S.lineup.indexOf(inLine) + 1) + '番・' + inLine.pos : '控え');
    } else if (f.type === 'alumni') {
      a = p.hsAbility; stats = p.hsStats;
      chips = [p.school, p.gradYear + '年卒業', BB.POS_FULL[p.pos], hand, '評価 ' + p.evalLabel];
    } else {
      a = p; stats = null;
      chips = [p.school, BB.POS_FULL[p.pos], hand, '対戦校の選手'];
    }
    var logHtml = '';
    if (f.type === 'player' && p.log && p.log.length) {
      logHtml = '<h3>試合ごとの打席結果</h3><div class="tbl-wrap"><table class="t"><tr><th>年度</th><th class="l">試合</th><th class="l">相手</th><th class="l">打席結果</th><th>打数</th><th>安打</th><th>本塁打</th><th>打点</th></tr>' +
        p.log.slice().reverse().map(function (g) { return '<tr><td>' + g.year + '</td><td class="l">' + esc(g.label) + '</td><td class="l">' + esc(g.opp) + '</td><td class="l">' + esc(g.seq.join(' ')) + '</td><td>' + g.AB + '</td><td>' + g.H + '</td><td>' + g.HR + '</td><td>' + g.RBI + '</td></tr>'; }).join('') + '</table></div>';
    }
    var badges = '';
    if (p.genius) badges += '<span class="badge gbadge">★ ' + BB.geniusText(p) + '</span>';
    if (p.title) badges += '<span class="badge tbadge">' + esc(p.title) + '</span>';
    if (p.awakened) badges += '<span class="badge abadge">覚醒 ×' + p.awakened + '</span>';
    var pitHtml = '';
    var pit = (f.type !== 'alumni') ? (p.pit || null) : null;
    if (pit && (p.pos === '投' || f.type === 'opp')) pitHtml = '<div class="panel"><h3>投手能力</h3>' + pitchCard(pit) + '</div>';
    // 守備適性（A〜G）と成長履歴（部員のみ）
    var aptHtml = (f.type === 'player' || f.type === 'opp') && p.apt ? '<div class="aptg"><span class="aptt">守備適性</span>' + BB.FIELD_POS.map(function (pos) { var l = p.apt[pos] || 'G'; return '<span class="apt1"><span>' + pos + '</span><b class="rk rk-' + l + '">' + l + '</b></span>'; }).join('') + '</div>' : '';
    var glog = (f.type === 'player' && S ? '<button class="btn small" data-act="growth-log" data-id="' + p.id + '">成長履歴</button> ' : '') + (f.type === 'player' ? '<button class="btn small" data-act="edit-player" data-id="' + p.id + '">名前・投打を変更</button>' : '');
    var body = '<div class="pchips">' + chips.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>' +
      (spray ? '<div class="muted" style="font-size:12.5px">打球方向　' + esc(spray) + '</div>' : '') + (badges ? '<div class="row" style="gap:6px">' + badges + '</div>' : '') +
      '<div class="panel"><div class="row fit1" style="justify-content:space-between"><h3>' + (f.type === 'alumni' ? '最終能力' : '能力') + '</h3>' + glog + '</div>' + abilityBlock(a) + aptHtml + '</div>' +
      (stats ? '<div class="panel"><h3>' + (f.type === 'alumni' ? '高校通算成績' : '通算成績') + '</h3>' + statsTable(stats) + '</div>' : '') +
      pitHtml + logHtml;
    return { title: esc(p.name) + (p.genius ? ' <span class="gstar">★</span>' : '') + (p.awakened ? ' <span class="gdia">◆</span>' : ''), body: body };
  }

  // 名前・投打の変更（部員のみ）
  function findOwn(pid) {
    var f = S ? BB.findAny(S, pid) : null;
    if (f && f.type === 'player') return f.p;
    var r = null;
    if (!S && UI.ngRosters) UI.ngRosters.forEach(function (x) { x.players.forEach(function (p) { if (p.id === pid) r = p; }); });
    if (!r && S && S.freshSets) S.freshSets.forEach(function (set) { set.forEach(function (p) { if (p.id === pid) r = p; }); });
    return r;
  }
  function editPlayerModal(pid) {
    var p = findOwn(pid); if (!p) return { title: '変更', body: '' };
    function opt(v, l, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + l + '</option>'; }
    return { title: '名前・投打を変更', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px">' +
      '<label class="row"><span style="width:5em">名前</span><input type="text" id="ep-name" maxlength="10" value="' + esc(p.name) + '"></label>' +
      '<label class="row"><span style="width:5em">投</span><select id="ep-th">' + opt('R', '右投', p.throws === 'L' ? 'L' : 'R') + opt('L', '左投', p.throws === 'L' ? 'L' : 'R') + '</select></label>' +
      '<label class="row"><span style="width:5em">打</span><select id="ep-bt">' + opt('右', '右打', p.bats) + opt('左', '左打', p.bats) + opt('両', '両打', p.bats) + '</select></label>' +
      '<div class="row"><button class="btn primary" data-act="edit-player-ok" data-id="' + esc(p.id) + '">変更する</button><button class="btn" data-act="modal-back">やめる</button></div></div>' };
  }
  // プロ選手詳細
  // プロ選手の年齢：現役は今年度の年齢、引退した選手は引退した年の年齢
  function proAge(p) { var y = p.status === '引退' && p.retireYear ? p.retireYear : (S ? S.year : p.draftYear); return y - (p.birthYear != null ? p.birthYear : p.gradYear - 18); }
  function proAgeTxt(p) { return (p.status === '引退' ? '引退時 ' : '') + proAge(p) + '歳'; }
  function proDetail(p) {
    if (!p.apt && p.pos !== '投') BB.genAptitude(p);   // 古いセーブの選手は守備適性を一度だけ作って保存
    var cur = p.ability, base = p.hsAbility;
    var f1 = function (v) { return (Math.abs(v) < 0.05 ? '0.0' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(1)); };
    var L = BB.ensureProLeague(S), isP = p.pos === '投';
    var sea = BB.proSeasonsOf(p).filter(function (x) { return isP ? !!x.pit : !x.pit; }).reverse();
    var ttl = function (x) { return x.titles ? esc(x.titles.join('・')) : ''; };
    var tbl;
    if (isP) {
      var pt = BB.proPitTotals(p), pc = BB.pitCalc(pt), pw = sea.reduce(function (a, x) { return a + BB.pitWar(x.pit); }, 0);
      var pcols = function (q) { var c = BB.pitCalc(q); return '<td>' + q.G + '</td><td>' + q.GS + '</td><td>' + q.W + '</td><td>' + q.L + '</td><td>' + q.SV + '</td><td>' + BB.ipTxt(q.outs) + '</td><td>' + q.H + '</td><td>' + q.HR + '</td><td>' + q.BB + '</td><td>' + q.SO + '</td><td>' + q.ER + '</td><td class="gold">' + c.era.toFixed(2) + '</td><td>' + c.whip.toFixed(2) + '</td>'; };
      tbl = sea.length ? '<div class="tbl-wrap"><table class="t prt"><tr><th>年</th><th>年齢</th><th>出場</th><th>登板</th><th>先発</th><th>勝</th><th>敗</th><th>S</th><th>投球回</th><th>被安打</th><th>被本塁打</th><th>与四球</th><th>奪三振</th><th>自責点</th><th>防御率</th><th>WHIP</th><th>WAR</th><th>タイトル</th></tr>' +
        sea.map(function (x) { return '<tr><td>' + x.year + '</td><td>' + x.age + '</td><td>' + esc(x.pr) + '</td>' + pcols(x.pit) + '<td>' + f1(BB.pitWar(x.pit)) + '</td><td class="l">' + ttl(x) + '</td></tr>'; }).join('') +
        '<tr class="prt-tot"><td>通算</td><td></td><td>' + (BB.proMainRole(p) || '－') + '</td>' + pcols(pt) + '<td>' + f1(pw) + '</td><td></td></tr></table></div><p class="muted" style="font-size:13px;margin:6px 0 0">毎年、秋の大会が終わると1年ぶん増えます。wRC+（リーグ平均＝100）・UZR（同じ守備位置の平均より守備で防いだ点）・WARは推定値です。表は横にスクロールできます。</p>' : '';
    } else {
      var rows = sea.map(function (x) {
        var war = BB.proWar(x, p);   // wRC+・UZR・ポジション補正から
        return { st: x, year: x.year, age: x.age, war: war };
      });
      var tot = BB.proTotals(p), wsum = rows.reduce(function (a, r) { return a + r.war; }, 0);
      var rate = function (st) { var c = BB.calc(st); return '<td class="gold">' + f3(c.avg) + '</td><td>' + f3(c.obp) + '</td><td>' + f3(c.slg) + '</td><td class="gold">' + f3(c.ops) + '</td>'; };
      var cnt = function (st) { return STAT_COLS.map(function (x) { return '<td>' + (st[x[0]] || 0) + '</td>'; }).join(''); };   // 高校通算成績と同じ項目
      tbl = rows.length ? '<div class="tbl-wrap"><table class="t prt"><tr><th>年</th><th>年齢</th><th>出場</th>' + STAT_COLS.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '<th>打率</th><th>出塁率</th><th>長打率</th><th>OPS</th><th>wRC+</th><th>UZR</th><th>WAR</th><th>タイトル</th></tr>' +
        rows.map(function (r) { return '<tr><td>' + r.year + '</td><td>' + r.age + '</td><td>' + (BB.proRoleOf(p, r.st) || '－') + '</td>' + cnt(r.st) + rate(r.st) + wrcTd(r.st) + uzrTd(r.st.uzr) + '<td>' + f1(r.war) + '</td><td class="l">' + ttl(r.st) + '</td></tr>'; }).join('') +
        '<tr class="prt-tot"><td>通算</td><td></td><td>' + (BB.proMainRole(p) || '－') + '</td>' + cnt(tot) + rate(tot) + wrcTd(tot) + uzrTd(uzrSum(rows.map(function (r) { return r.st.uzr; }))) + '<td>' + f1(wsum) + '</td><td></td></tr></table></div>' +
        '<p class="muted" style="font-size:13px;margin:6px 0 0">毎年、秋の大会が終わると1年ぶん増えます。「出場」は、その年に最も多く出た打順と守備位置です（例：7遊＝7番・遊撃、指＝指名打者、控＝控え）。wRC+（リーグ平均＝100）・UZR（同じ守備位置の平均より守備で防いだ点。捕手・指名打者は「－」）・WARは推定値です。表は横にスクロールできます。</p>' : '';
    }
    if (!tbl) tbl = '<div class="muted">' + (L.hist.length ? 'まだプロでのシーズンを戦っていません。' : 'プロチームの選手が' + BB.PRO_MIN + '人そろうまで、プロでの成績は表示されません。') + '</div>';
    var hist = esc(L.us) + '（' + BB.PRO_LEAGUES[0] + '）';
    var hl = (p.hsHL || []).map(function (g, i) {
      return '<li><div class="muted" style="font-size:13px">' + esc(g.label) + '・' + esc(g.opp) + '戦</div><div>' + g.AB + '打数' + g.H + '安打' + (g.HR ? ' ' + g.HR + '本塁打' : '') + (g.RBI ? ' ' + g.RBI + '打点' : '') + '</div></li>';
    }).join('');
    var body = '<dl class="kv">' +
      '<dt>出身高校</dt><dd>' + esc(p.school) + '（' + p.gradYear + '年卒）</dd>' +
      '<dt>守備位置</dt><dd>' + BB.POS_FULL[p.pos] + '　' + (p.throws === 'L' ? '左投' : '右投') + (p.bats === '両' ? '両打' : p.bats + '打') + '</dd>' +
      '<dt>年齢</dt><dd>' + proAgeTxt(p) + '</dd>' +
      (p.ht ? '<dt>身長・体重</dt><dd>' + bodyTxt(p).replace('・', '　') + '</dd>' : '') +
      (BB.proMainRole(p) ? '<dt>主な出場</dt><dd>' + BB.proMainRole(p) + '<span class="muted" style="font-size:12px">（通算でいちばん多く出場）</span></dd>' : '') +
      '<dt>ドラフト</dt><dd>' + p.draftYear + '年 ' + p.draftLabel + '</dd>' +
      '<dt>所属</dt><dd>' + hist + '</dd></dl>' +
      (p.pos !== '投' ? (function () { return '<div class="aptg" style="margin-top:6px"><span class="aptt">守備適性</span>' + BB.FIELD_POS.map(function (pos) { var l = p.apt[pos] || 'G'; return '<span class="apt1"><span>' + pos + '</span><b class="rk rk-' + l + '">' + l + '</b></span>'; }).join('') + '</div>'; })() : '') +
      '<div class="row" style="align-items:stretch"><div class="panel" style="flex:1 1 260px"><h3>プロ入り時の能力</h3>' + abilityBlock(base) + '</div>' +
      '<div class="panel" style="flex:1 1 260px"><h3>' + (p.status === '引退' ? '引退時の能力' : '現在の能力') + '</h3>' + abilityBlock(cur, base) + '</div></div>' +
      '<div class="prh"><b>高校通算成績</b></div>' + statsTable(p.hsStats) +
      (hl ? '<div class="prh"><b>活躍シーン</b></div><ol class="prhl">' + hl + '</ol>' : '') +
      '<div class="prh"><b>プロでの成績</b><span class="muted">' + (p.draftYear + 1) + '年が1年目</span></div>' + tbl +
      '<button class="btn" data-act="modal-back" style="width:100%;margin-top:10px">一覧に戻る</button>';
    return { title: esc(p.name) + ' <span class="muted" style="font-size:14px">' + (p.status === '引退' ? '引退' : p.status) + '</span>', body: body };
  }

  // ---------- INFO ----------
  // データの保存先の状態（ブラウザ／クラウド）。クラウドに保存されていれば、ブラウザのデータが消えても続きから遊べる
  function cloudStatusHtml() {
    var c = BB.Store.status(), t = c.lastPush ? new Date(c.lastPush) : null;
    if (!c.tried) return '';   // クラウド保存は claude.ai の公開ページだけ。アプリ版・ブラウザ版（部屋）では、この行もボタンも出さない
    var hm = t ? ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) : '';
    var line = c.ready ? (c.lastErr ? '<span class="redt">クラウド保存：失敗（' + esc(c.lastErr) + '）</span>' : (t ? 'クラウド保存：済み（' + hm + '）' : 'クラウド保存：接続済み（まだ保存していません）')) : 'クラウド保存：つながっていません' + (c.lastErr ? '（' + esc(c.lastErr) + '）' : '');
    return '<div class="muted" style="font-size:12.5px;margin-top:6px">' + line + '</div>' + (S ? '<button class="btn small" data-act="cloud-save-now" style="margin-top:6px">いま保存する</button>' : '');
  }
  // ---------- 歯車のメニュー（セーブ・設定・info）と、info（チーム情報・記録） ----------
  function toggleGearMenu(btn) {
    var old = document.getElementById('gear-menu'); if (old) { old.remove(); return; }
    var r = btn.getBoundingClientRect(), m = document.createElement('div'); m.id = 'gear-menu'; m.className = 'gear-menu';
    m.style.top = Math.round(r.bottom + 6) + 'px';
    m.innerHTML = '<button data-act="open-saveload"' + (S ? '' : ' disabled') + '>セーブ</button><button data-act="open-settings">設定</button><button data-act="open-info">info</button>';
    document.body.appendChild(m);
  }
  function infoModal() {
    var np = S ? S.pros.filter(function (p) { return p.status === '現役'; }).length : 0;
    return { title: 'info', body: '<div class="panel" style="display:flex;flex-direction:column;gap:8px"><h3>チーム情報</h3><button class="btn" data-act="open-team"' + (S ? '' : ' disabled') + '>選手一覧</button><p class="muted" style="font-size:12.5px;margin:0">部員の能力・守備適性・体格を、一覧で見られます。</p></div>' +
      '<div class="panel" style="display:flex;flex-direction:column;gap:8px"><h3>記録</h3><button class="btn" data-act="open-proteam"' + (S ? '' : ' disabled') + '>プロチーム' + (S ? '（現役' + np + '人）' : '') + '</button><p class="muted" style="font-size:12.5px;margin:0">プロ入りした卒業生で作るチームです。9人以上そろうと、2リーグ6チームずつの143試合のシーズンを戦います。年度ごとの順位・ポストシーズン・個人成績・タイトルや、選手の詳細が見られます。</p>' +
      '<button class="btn" data-act="open-past"' + (S ? '' : ' disabled') + '>過去大会</button><p class="muted" style="font-size:12.5px;margin:0">地方大会・全国大会・世界大会・宇宙大会の出場と優勝の回数と、年度ごとの大会の成績が見られます。</p></div>' +
      '<button class="btn" data-act="modal-back">閉じる</button>' };
  }
  // 大会ごとの出場・優勝の回数（県予選・全国大会・世界大会）。年度の結果の文字から数える
  function tourneyFlags(txt) {
    var t = txt || '', space = /宇宙/.test(t), spaceWin = /宇宙一|宇宙大会 優勝/.test(t), world = /世界/.test(t) || space, worldWin = /世界一|世界大会 優勝/.test(t) || space, natWin = /全国優勝|全国大会 優勝/.test(t) || world, nat = /全国|世界|宇宙/.test(t);
    return { pref: 1, prefWin: nat ? 1 : 0, nat: nat ? 1 : 0, natWin: natWin ? 1 : 0, world: world ? 1 : 0, worldWin: worldWin ? 1 : 0, space: space ? 1 : 0, spaceWin: spaceWin ? 1 : 0 };
  }
  // 過去大会：大会ごとの出場・優勝の回数と、年度ごとの大会の成績（info の「記録」から開く）
  function pastModal() {
    var seasons = S.history.map(function (h) { return { year: h.year, text: h.result, games: h.games, now: false }; }).concat([{ year: S.year, text: BB.seasonResultText(S), games: S.season.games, now: true }]);
    var tot = { pref: [0, 0], nat: [0, 0], world: [0, 0], space: [0, 0] }, nTourney = 0;
    seasons.forEach(function (x) {
      if (!x.games.some(function (g) { return g.kind === 'pref'; })) return;
      var f = tourneyFlags(x.text); x.f = f;
      tot.pref[0] += f.pref; tot.pref[1] += f.prefWin; tot.nat[0] += f.nat; tot.nat[1] += f.natWin; tot.world[0] += f.world; tot.world[1] += f.worldWin; tot.space[0] += f.space; tot.space[1] += f.spaceWin;
      nTourney += f.pref + f.nat + f.world + f.space;
    });
    var row = function (name, v) { return '<div style="font-size:14px"><b>' + name + '</b>　出場 ' + v[0] + '回　優勝 ' + v[1] + '回</div>'; };
    var hist = seasons.slice().reverse().filter(function (x) { return x.games.length; }).map(function (x) {
      return '<div class="season-block"><h4>' + x.year + '年度　' + esc(x.text) + (x.now && S.phase !== 'over' && S.phase !== 'retire' ? '（進行中）' : '') + '</h4>' + gamesList(x.games) + '</div>';
    }).join('');
    return { title: '過去大会', body: '<div class="muted" style="font-size:14px">' + esc(S.school) + '</div>' +
      '<div class="panel" style="display:flex;flex-direction:column;gap:4px">' + row('地方大会', tot.pref) + row('全国大会', tot.nat) + row('世界大会', tot.world) + row('宇宙大会', tot.space) + '</div>' +
      '<div class="panel"><h3 style="margin:0 0 6px">大会の成績（' + nTourney + '大会）</h3>' + (hist || '<div class="muted">まだ試合はありません。</div>') + '</div>' };
  }
  function teamModal() {
    var by = BB.byId(S), order = {}; S.lineup.forEach(function (e, i) { order[e.pid] = { n: i + 1, pos: e.pos }; });
    var sort = UI.teamSort || 'order', ab = function (p) { return BB.STAT_KEYS.reduce(function (a, k) { return a + p[k]; }, 0); };
    var POSO = { '捕': 1, '一': 2, '二': 3, '三': 4, '遊': 5, '左': 6, '中': 7, '右': 8, '投': 9, '指': 10 };
    var players = S.players.slice().sort(function (a, b) {
      var oa = order[a.id] ? order[a.id].n : 99, ob = order[b.id] ? order[b.id].n : 99;
      if (sort === 'grade') return b.grade - a.grade || oa - ob;
      if (sort === 'ability') return ab(b) - ab(a);
      if (sort === 'pos') return (POSO[a.pos] || 99) - (POSO[b.pos] || 99) || oa - ob;
      return oa - ob || b.grade - a.grade;
    });
    var det = false;   // 「詳細」ボタンは廃止（体格・打撃成績の列は出さない）
    var sb = function (v, l) { return '<button class="btn small' + (sort === v ? ' primary' : '') + '" data-act="team-sort" data-v="' + v + '">' + l + '</button>'; };
    var table = '<div class="tbl-wrap"><table class="t"><tr><th>年</th><th class="l">選手</th><th>役割</th><th>位置</th><th>利き</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th>肩力</th><th>守備</th><th>捕球</th>' + (det ? '<th>身長</th><th>体重</th><th>打率</th><th>本塁打</th><th>打点</th>' : '') + '</tr>' +
      players.map(function (p) {
        var o = order[p.id], st = BB.calc(p.stats);
        return '<tr><td>' + p.grade + '</td><td class="l">' + pn(p) + '</td><td>' + (o ? o.n + '番 ' + o.pos : '<span class="muted">控え</span>') + '</td><td>' + p.pos + '</td><td class="muted" style="font-size:12px">' + handTxt(p) + '</td><td>' + trajTxt(p.traj) + '</td>' +
          BB.STAT_KEYS.map(function (k) { return '<td>' + rk(p[k]) + '</td>'; }).join('') + (det ? '<td>' + (p.ht ? Math.round(p.ht) + 'cm' : '―') + '</td><td>' + (p.wt ? Math.round(p.wt) + 'kg' : '―') + '</td><td class="gold">' + f3(st.avg) + '</td><td>' + p.stats.HR + '</td><td>' + p.stats.RBI + '</td>' : '') + '</tr>';
      }).join('') + '</table></div>';
    return { title: 'チーム情報', body: '<div class="muted" style="font-size:14px">' + esc(S.school) + '　部員' + S.players.length + '人</div>' +
      '<div class="row fit1" style="align-items:center"><span class="muted" style="font-size:12px">並び替え</span>' + sb('order', '打順') + sb('grade', '学年') + sb('ability', '能力') + sb('pos', '守備位置') + '</div>' +
      table + '<p class="muted" style="font-size:12px;margin:0">選手名を押すと詳細を表示します。</p>' };
  }
  function settingsModal() {
    var st = UI.settings;
    return {
      title: '設定', body: '<div class="panel set-panel"><h3>音</h3>' +
        '<label class="set-slider"><span class="set-lb">BGM音量</span><input type="range" id="set-bgm" min="0" max="100" value="' + st.bgm + '"><span id="set-bgm-v" class="num">' + st.bgm + '</span></label>' +
        '<label class="set-slider"><span class="set-lb">効果音</span><input type="range" id="set-se" min="0" max="100" value="' + st.se + '"><span id="set-se-v" class="num">' + st.se + '</span></label>' +
        '<div class="set-test"><button class="btn small" data-act="test-sound">音のテスト</button><span class="muted">音は、画面を一度タップした後に鳴ります。</span></div></div>' +
        '<div class="panel set-panel"><h3>画面</h3>' +
        '<div class="set-row"><span class="set-lb">試合の演出速度</span><div class="seg">' + [1, 2, 3].map(function (v) { return '<button class="btn small' + (st.speed === v ? ' primary' : '') + '" data-act="set-speed" data-v="' + v + '">' + ['', 'ゆっくり', 'ふつう', 'はやい'][v] + '</button>'; }).join('') + '</div></div>' +
        '<div class="set-row"><span class="set-lb">画質</span><div class="seg">' + [[0, '低'], [1, '標準'], [2, '高']].map(function (o) { return '<button class="btn small' + ((st.quality || 0) === o[0] ? ' primary' : '') + '" data-act="set-quality" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
        '</div>' +
        (S ? '<div class="panel set-panel"><h3>学校</h3>' +
          '<label class="set-row"><span class="set-lb">学校名</span><input type="text" id="set-school" maxlength="12" value="' + esc(S.school) + '"></label>' +
          '<label class="set-row"><span class="set-lb">都道府県</span><select id="set-pref">' + (BB.PREFS.indexOf(S.prefNext || S.pref) >= 0 ? BB.PREFS : [S.prefNext || S.pref].concat(BB.PREFS)).map(function (p) { return '<option' + (p === (S.prefNext || S.pref) ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></label>' +
          '<div class="row"><button class="btn small primary" data-act="set-school">変更する</button><span id="set-school-msg" class="muted" style="font-size:12px">' + (S.prefNext ? '来年度から ' + esc(S.prefNext) + ' に変わります（今年の夏は ' + esc(S.pref) + '）' : (UI.schoolMsg ? '変更しました' : '')) + '</span></div>' +
          '<p class="muted" style="font-size:12px;margin:0">都道府県は、大会中や大会後に変えると、その夏はそのままで、次の年度（次の特訓）から変わります。</p></div>' : '') +
        (S ? '<div class="panel set-panel"><h3>タイトル・データの保存</h3><div class="row"><button class="btn small" data-act="go-title">タイトルへ</button></div>' + cloudStatusHtml() + '<p class="muted" style="font-size:12px;margin:0">進行状況は自動でこのブラウザに保存されます（再読み込みしても続きから遊べます）。</p></div>' : '') +
        (S ? '<div class="panel"><h3>データの削除</h3><p class="muted" style="font-size:12px;margin:0 0 6px">自動セーブのデータを消してタイトルに戻ります。スロットに保存したデータは残ります。</p><div class="row" id="del-area"><button class="btn small red" data-act="del-ask">自動セーブを削除</button></div></div>' : ''),
      after: function () {
        ['bgm', 'se'].forEach(function (k) {
          var el = document.getElementById('set-' + k);
          el.addEventListener('input', function () { st[k] = +el.value; document.getElementById('set-' + k + '-v').textContent = el.value; saveSettings(); });
        });
      }
    };
  }
  // タイム：控えの選手を代打に送る
  // 試合中に上のバーを押したとき：誤タップで中断しないよう、確認を出す
  function conflictModal() {
    var c = BB.Store.conflict(), t = c ? new Date(c.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    return { title: '別の画面で、より新しい保存があります', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><p style="margin:0">この画面を開いている間に、別の画面（別のタブや古い画面）が、より新しいセーブ（' + t + '）を書き込んでいます。このまま進めると、そちらを古い内容で上書きしてしまいます。</p>' +
      '<div class="row"><button class="btn primary" data-act="conflict-reload">最新のセーブを読み込む</button><button class="btn" data-act="conflict-keep">この画面のデータで上書きする</button></div></div>' };
  }
  function confirmHomeModal() {
    return { title: 'ホームに戻りますか？', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><p style="margin:0">試合は中断されます。ホームの「試合を再開する」で、続きから遊べます。</p>' +
      '<div class="row"><button class="btn primary" data-act="confirm-home-yes">ホームに戻る</button><button class="btn" data-act="modal-back">試合に戻る</button></div></div>' };
  }
  // すでにデータが入っているスロットにセーブするとき：上書きしてよいかを確かめる
  function overwriteSlotModal(n) {
    var m = BB.slotMeta(n);
    return { title: 'スロット' + n + 'に上書きセーブしますか？', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px">' +
      '<p style="margin:0">スロット' + n + 'には、すでにデータが入っています' + (m ? '（' + esc(m.school) + '　' + m.year + '年度　' + new Date(m.at).toLocaleString('ja-JP') + '）' : '') + '。<b>セーブすると、そのデータは上書きされて消えます。</b>よろしいですか？</p>' +
      '<div class="row"><button class="btn primary" data-act="slot-save-yes" data-n="' + n + '">はい（上書きする）</button><button class="btn" data-act="modal-back">いいえ</button></div></div>' };
  }
  function pinchModal() {
    var m = S.match, c = BB.pinchCandidates(m), b = BB.currentBatter(m);
    var rows = c.map(function (p) {
      return '<tr><td>' + p.grade + '年</td><td class="l">' + esc(p.name) + '</td><td>' + p.pos + '</td><td>' + p.traj + '</td><td>' + rk(p.meet) + '</td><td>' + rk(p.power) + '</td><td>' + rk(p.speed) + '</td><td><button class="btn small primary" data-act="pinch-pick" data-id="' + p.id + '">代打に送る</button></td></tr>';
    }).join('');
    return { title: 'タイム', body: '<div class="panel"><h3>代打（いまの打者：' + esc(b.name) + '）</h3>' + (rows ? '<div class="tbl-wrap"><table class="t"><tr><th>年</th><th class="l">選手</th><th>本職</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th></th></tr>' + rows + '</table></div><p class="muted" style="font-size:12px;margin:6px 0 0">代打の選手は、交代した選手の守備位置にそのまま入ります。交代した選手は、この試合にはもう出られません。</p>' : '<p class="muted">代打に送れる控えの選手がいません。</p>') + '</div>' };
  }
  // 成長履歴：試合・冬の間の成長・覚醒ごとに、身長・体重と能力の変化（何から何に）を新しい順に
  function growthLogModal(pid) {
    var p = BB.byId(S)[pid]; if (!p) return { title: '成長履歴', body: '' };
    var log = (p.growthLog || []).slice().reverse(), cur = {}, lastY = null;
    var curOf = function (k) { return cur[k] != null ? cur[k] : p[k]; };
    var rows = log.map(function (e) {
      var head = e.y !== lastY ? '<li class="glog-year">' + e.y + '年度</li>' : ''; lastY = e.y;
      var st = Object.keys(e.s || {}).map(function (k) {
        var after = curOf(k), before = after - e.s[k]; cur[k] = before;
        var fmt = function (v) { return k === 'traj' ? String(v) : BB.rank(v) + v; };
        return '<span class="glog-st">' + BB.STAT_LABEL[k] + ' ' + (e.s[k] > 0 ? '+' : '') + e.s[k] + '（' + fmt(before) + '→' + fmt(after) + '）</span>';
      }).join('');
      return head + '<li class="glog-row"><span class="glog-l">' + esc(String(e.label).replace(/^\u9032\u7d1a（/, '冬の間の成長（').replace(/（(\d)年生に）/, function (mm, n) { return '（' + (+n - 1) + '年生→' + n + '年生）'; })) + '</span><span class="glog-b">身長' + (e.ht != null ? e.ht.toFixed(1) : '-') + 'cm' + (e.dh ? '（' + (e.dh > 0 ? '+' : '') + e.dh + '）' : '') + '　体重' + (e.wt != null ? e.wt.toFixed(1) : '-') + 'kg' + (e.dw ? '（' + (e.dw > 0 ? '+' : '') + e.dw + '）' : '') + '</span>' + st + '</li>';
    }).join('');
    return { title: esc(p.name) + '　成長履歴', body: log.length ? '<ul class="glog">' + rows + '</ul>' : '<p class="muted">まだ成長の記録はありません。試合や冬の間の成長で能力が変わると、ここに残ります。</p>' };
  }
  function saveLoadModal() {
    var slots = [1, 2, 3].map(function (n) {
      var m = BB.slotMeta(n);
      // スマホでも、ボタンが画面の外に出ないように、情報の下にボタンを並べる縦並びにする
      return '<div class="slot-card"><div class="slot-h"><b>スロット' + n + '</b>' + (m ? '<span class="slot-info">' + esc(m.school) + '　' + m.year + '年度<br><span class="muted">' + new Date(m.at).toLocaleString('ja-JP') + '</span></span>' : '<span class="muted">空き</span>') + '</div>' +
        '<div class="row slot-btns"><button class="btn small" data-act="slot-save" data-n="' + n + '">セーブ</button>' +
        '<button class="btn small primary" data-act="slot-load" data-n="' + n + '"' + (m && !BB.Store.syncing() ? '' : ' disabled') + '>ロード</button></div></div>';
    }).join('');
    return {
      title: 'セーブ・ロード', body: '<div class="panel"><h3>セーブスロット</h3><div class="slot-list">' + slots + '</div>' +

        '<div class="panel"><h3>自動セーブの履歴</h3><p class="muted" style="font-size:12px;margin:0 0 6px">「続きから」のデータが古かったときのために、少し前の自動セーブを2つ残しています。</p>' + [1, 2].map(function (n) { var at = BB.bakAt(n); return '<div class="row" style="justify-content:space-between;align-items:center;margin:4px 0"><span style="font-size:13px">' + (at ? new Date(at).toLocaleString('ja-JP') : '<span class="muted">なし</span>') + '</span><button class="btn small" data-act="bak-load" data-n="' + n + '"' + (at && !BB.Store.syncing() ? '' : ' disabled') + '>ここから戻す</button></div>'; }).join('') + '</div>' +
        '<div class="panel"><h3>セーブデータの書き出し・読み込み</h3><p class="muted" style="font-size:12px;margin:0 0 6px">別のブラウザや端末に引き継ぐときは、書き出したコードをコピーして、読み込み欄に貼り付けてください。</p>' +
        '<div class="row"><button class="btn small" data-act="export">コードを書き出す</button><button class="btn small" data-act="copy-export">コピー</button></div>' +
        '<textarea id="export-area" readonly placeholder="ここに書き出されます"></textarea>' +
        '<textarea id="import-area" placeholder="ここにコードを貼り付けて「読み込む」"></textarea>' +
        '<div class="row"><button class="btn small" data-act="import">読み込む</button></div></div>'
    };
  }
  // ---------- プロチーム（info → プロチーム） ----------
  var PRO_POS_ORDER = { '捕': 1, '一': 2, '二': 3, '三': 4, '遊': 5, '左': 6, '中': 7, '右': 8, '投': 9 };
  function proTotalLine(p) {
    if (p.pos === '投') { var t = BB.proPitTotals(p), c = BB.pitCalc(t); return t.G ? t.W + '勝' + t.L + '敗　防御率 ' + c.era.toFixed(2) : '－'; }
    var tt = BB.proTotals(p); return tt.G ? '打率 ' + f3(BB.calc(tt).avg) + '　' + tt.HR + '本' : '－';
  }
  function proTeamModal() {
    var L = BB.ensureProLeague(S), pros = S.pros;
    var act = pros.filter(function (p) { return p.status === '現役'; }), ik = pros.filter(function (p) { return p.status === '育成'; }), ret = pros.filter(function (p) { return p.status === '引退'; });
    var sorter = function (a, b) { return (PRO_POS_ORDER[a.pos] || 99) - (PRO_POS_ORDER[b.pos] || 99) || a.draftYear - b.draftYear; };
    var hist = L.hist.slice().reverse();
    var titleCount = 0; L.hist.forEach(function (h) { titleCount += h.titles.length; });
    var champs = L.hist.filter(function (h) { return h.champion; }).length, pens = L.hist.filter(function (h) { return h.pennant; }).length;
    var rename = '<details class="panel" style="padding:10px 12px"><summary style="font-weight:800;cursor:pointer">✎ チーム名・リーグ名を設定する</summary>' +
      '<label class="set-row"><span class="set-lb">チーム名</span><input type="text" id="pro-us" maxlength="12" value="' + esc(L.us) + '"></label>' +
      '<label class="set-row"><span class="set-lb">自チームのリーグ</span><input type="text" id="pro-lg0" maxlength="12" value="' + esc(BB.PRO_LEAGUES[0]) + '"></label>' +
      '<label class="set-row"><span class="set-lb">もう一方のリーグ</span><input type="text" id="pro-lg1" maxlength="12" value="' + esc(BB.PRO_LEAGUES[1]) + '"></label>' +
      '<div class="row"><button class="btn small primary" data-act="pro-rename">変更する</button><span id="pro-rename-msg" class="muted" style="font-size:12.5px">' + esc(UI.proRenameMsg || '') + '</span></div></details>';
    UI.proRenameMsg = '';
    var head = rename + '<dl class="kv"><dt>チーム名</dt><dd>' + esc(L.us) + '</dd><dt>所属リーグ</dt><dd>' + BB.PRO_LEAGUES[0] + '（6チーム）</dd>' +
      '<dt>選手</dt><dd>現役 ' + act.length + '人' + (ik.length ? '／育成 ' + ik.length + '人' : '') + (ret.length ? '／引退 ' + ret.length + '人' : '') + '</dd>' +
      (hist.length ? '<dt>通算</dt><dd>' + hist.length + '年　優勝 ' + pens + '回　日本一 ' + champs + '回　タイトル ' + titleCount + '個</dd>' : '') + '</dl>';
    var note = hist.length ? '' : '<div class="panel muted" style="font-size:14px">卒業生が' + BB.PRO_MIN + '人以上プロ入りして（いま現役' + act.length + '人）チームが作れるようになると、143試合のシーズンが始まります。' + BB.PRO_MIN + '人そろうまでは、プロでの成績は表示されません。</div>';
    var tbl = hist.length ? '<div class="prh"><b>年度別成績</b></div><div class="tbl-wrap"><table class="t tap"><tr><th>年</th><th>勝</th><th>敗</th><th>勝率</th><th class="l">結果</th><th>獲得した個人タイトル</th></tr>' +
      hist.map(function (h) { var wp = h.w / (h.w + h.l); return '<tr data-act="proteam-year" data-y="' + h.year + '" style="cursor:pointer"' + (h.champion ? ' class="prt-tot"' : '') + '><td><b class="gold tapyr">' + h.year + '</b></td><td>' + h.w + '</td><td>' + h.l + '</td><td>' + f3(wp) + '</td><td class="l">' + (h.pennant ? '<span class="gold">優勝</span> ' : '<span style="color:var(--ink-3)">' + h.rank + '位</span> ') + esc(h.champion ? '日本一' : h.post.replace('クライマックスシリーズ・ファースト', 'CS1st').replace('クライマックスシリーズ・ファイナル', 'CSファイナル').replace('ステージ', '')) + '</td><td>' + (h.titles.length ? h.titles.length + '個' : '') + '</td></tr>'; }).join('') + '</table></div>' : '';
    var row = function (p) {
      var age = proAge(p);
      return '<tr><td class="l">' + pn(p) + (p.promotedYear ? ' <span class="muted" style="font-size:11px">支配下' + p.promotedYear + '</span>' : '') + '</td><td>' + p.pos + '</td><td>' + age + '</td><td class="l">' + esc(p.draftLabel.replace('ドラフト', '')) + '</td><td class="l">' + proTotalLine(p) + '</td></tr>';
    };
    var sect = function (ttl, list) { return list.length ? '<div class="prh"><b>' + ttl + '（' + list.length + '人）</b></div><div class="tbl-wrap"><table class="t"><tr><th class="l">選手名</th><th>守</th><th>年齢</th><th class="l">指名</th><th class="l">プロ通算</th></tr>' + list.sort(sorter).map(row).join('') + '</table></div>' : ''; };
    var body = head + note + tbl + sect('現役選手', act) + sect('育成選手', ik) + sect('引退した選手', ret) +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">選手名を押すと、個人の詳細を表示します。他球団の成績は、チームの強さの目安から作っています。</p>' +
      '<button class="btn" data-act="modal-back" style="width:100%;margin-top:10px">閉じる</button>';
    return { title: 'プロチーム', body: body };
  }
  function proYearModal() {
    var L = BB.ensureProLeague(S), y = UI.proYear, h = L.hist.filter(function (x) { return x.year === y; })[0];
    if (!h) return { title: 'プロチーム', body: '<div class="muted">この年のデータはありません。</div>' };
    var res = h.res;
    var stand = res.lg.map(function (r) {
      var top = r.order[0];
      return '<div class="prh"><b>' + BB.PRO_LEAGUES[r.lg] + '</b></div><div class="tbl-wrap"><table class="t"><tr><th>順位</th><th class="l">チーム</th><th>勝</th><th>敗</th><th>勝率</th><th>差</th></tr>' +
        r.order.map(function (t, i) { return '<tr' + (t.us ? ' class="prt-tot"' : '') + '><td>' + (i + 1) + '</td><td class="l">' + esc(t.name) + (t.us ? '（自校OB）' : '') + '</td><td>' + t.w + '</td><td>' + t.l + '</td><td>' + f3(t.w / (t.w + t.l)) + '</td><td>' + (i ? ((top.w - t.w + t.l - top.l) / 2).toFixed(1) : '－') + '</td></tr>'; }).join('') + '</table></div>';
    }).join('');
    var post = res.lg.map(function (r) {
      return '<li>' + BB.PRO_LEAGUES[r.lg] + '　CSファーストステージ：' + esc(r.first.hi) + '（2位）' + r.first.a + '－' + r.first.b + esc(r.first.lo) + '（3位）→ <b>' + esc(r.first.win) + '</b> が勝ち上がり<br>' +
        '<span style="margin-left:1em">CSファイナルステージ：' + esc(r.final.hi) + '（1位・1勝のアドバンテージ）' + r.final.a + '－' + r.final.b + esc(r.final.lo) + ' → <b>' + esc(r.final.win) + '</b> が日本シリーズへ</span></li>';
    }).join('') + '<li>日本シリーズ：' + esc(res.js.e) + ' ' + res.js.a + '－' + res.js.b + ' ' + esc(res.js.w) + ' → <b class="gold">' + esc(res.js.win) + '</b> が日本一</li>';
    var rowsOf = function (pit) { var o = []; S.pros.forEach(function (p) { BB.proSeasonsOf(p).forEach(function (s) { if (s.year === y && !!s.pit === pit && (pit || s.G > 0)) o.push({ p: p, s: s }); }); }); return o; };
    var f1 = function (v) { return (Math.abs(v) < 0.05 ? '0.0' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(1)); };
    var cnt = function (st) { return STAT_COLS.map(function (x) { return '<td>' + (st[x[0]] || 0) + '</td>'; }).join(''); };
    var rate = function (st) { var c = BB.calc(st); return '<td class="gold">' + f3(c.avg) + '</td><td>' + f3(c.obp) + '</td><td>' + f3(c.slg) + '</td><td class="gold">' + f3(c.ops) + '</td>'; };
    var warOf = function (p, st) { return BB.proWar(st, p); };   // wRC+・UZR・ポジション補正から
    var bt = rowsOf(false).sort(function (a, b) { return (a.s.ord ? 0 : 1) - (b.s.ord ? 0 : 1) || (a.s.ord || 0) - (b.s.ord || 0) || b.s.G - a.s.G; });
    var brow = function (r) { return '<tr><td>' + BB.proRoleOf(r.p, r.s) + '</td><td class="l">' + pn(r.p) + '</td><td>' + r.s.age + '</td>' + cnt(r.s) + rate(r.s) + wrcTd(r.s) + uzrTd(r.s.uzr) + '<td>' + f1(warOf(r.p, r.s)) + '</td><td class="l">' + (r.s.titles ? esc(r.s.titles.join('・')) : '') + '</td></tr>'; };
    var bhead = '<tr><th>出場</th><th class="l">選手名</th><th>年齢</th>' + STAT_COLS.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '<th>打率</th><th>出塁率</th><th>長打率</th><th>OPS</th><th>wRC+</th><th>UZR</th><th>WAR</th><th>タイトル</th></tr>';
    var stN = bt.filter(function (r) { return r.s.ord; }), bnN = bt.filter(function (r) { return !r.s.ord; });
    var tt = BB.emptyStats(); bt.forEach(function (r) { BB.addStats(tt, r.s); });
    var bat = bt.length ? '<div class="prh"><b>打撃成績</b><span class="muted">スタメン（出場が多かった9人）を打順に、その下に控え・代打の選手</span></div><div class="tbl-wrap"><table class="t prt stk">' + bhead +
      stN.map(brow).join('') + (bnN.length ? '<tr><td colspan="' + (STAT_COLS.length + 12) + '" class="l muted" style="font-size:12.5px;background:var(--line)"><span class="stk-lbl">控え・代打など（たまにスタメン出場、代打、守備固めの選手）</span></td></tr>' + bnN.map(brow).join('') : '') +
      '<tr class="prt-tot"><td>チーム</td><td class="l">打撃合計</td><td></td>' + cnt(tt) + rate(tt) + wrcTd(tt) + uzrTd(uzrSum(bt.map(function (r) { return r.s.uzr; }))) + '<td></td><td></td></tr></table></div><p class="muted" style="font-size:12.5px;margin:6px 0 0">「出場」は、打順＋守備位置（例：7遊＝7番・遊撃、指＝指名打者）。控えは「控」＋本職の守備位置。wRC+は打撃での得点を生む力（リーグ平均＝100、120なら平均より20%多い）。UZRは守備で同じ守備位置の平均的な野手より防いだ点（＋が良い。捕手・指名打者は「－」）。wRC+・UZR・WARは推定値（WARは、wRC+の打撃・UZRの守備・守備位置の補正から）。表は横にスクロールできます。</p>' : '';
    var pt = rowsOf(true).sort(function (a, b) { return (b.s.pit.GS - a.s.pit.GS) || (b.s.pit.SV - a.s.pit.SV) || (b.s.pit.outs - a.s.pit.outs); });
    var pcols = function (q) { var c = BB.pitCalc(q); return '<td>' + q.G + '</td><td>' + q.GS + '</td><td>' + q.W + '</td><td>' + q.L + '</td><td>' + q.SV + '</td><td>' + BB.ipTxt(q.outs) + '</td><td>' + q.H + '</td><td>' + q.HR + '</td><td>' + q.BB + '</td><td>' + q.SO + '</td><td>' + q.ER + '</td><td class="gold">' + c.era.toFixed(2) + '</td><td>' + c.whip.toFixed(2) + '</td>'; };
    var pq = { G: 0, GS: 0, W: 0, L: 0, SV: 0, outs: 0, H: 0, ER: 0, BB: 0, SO: 0, HR: 0 }; pt.forEach(function (r) { Object.keys(pq).forEach(function (k) { pq[k] += r.s.pit[k] || 0; }); });
    var pit = pt.length ? '<div class="prh"><b>投手成績</b><span class="muted">先発→救援の順</span></div><div class="tbl-wrap"><table class="t prt stk"><tr><th>出場</th><th class="l">選手名</th><th>年齢</th><th>登板</th><th>先発</th><th>勝</th><th>敗</th><th>S</th><th>投球回</th><th>被安打</th><th>被本塁打</th><th>与四球</th><th>奪三振</th><th>自責点</th><th>防御率</th><th>WHIP</th><th>WAR</th><th>タイトル</th></tr>' +
      pt.map(function (r) { return '<tr><td>' + esc(r.s.pr) + '</td><td class="l">' + pn(r.p) + '</td><td>' + r.s.age + '</td>' + pcols(r.s.pit) + '<td>' + f1(BB.pitWar(r.s.pit)) + '</td><td class="l">' + (r.s.titles ? esc(r.s.titles.join('・')) : '') + '</td></tr>'; }).join('') +
      '<tr class="prt-tot"><td>チーム</td><td class="l">投手合計</td><td></td>' + pcols(pq) + '<td></td><td></td></tr></table></div>' : '';
    var tl = h.titles.length ? '<div class="prh"><b>個人タイトル（' + BB.PRO_LEAGUES[h.lg] + '）</b></div><ul class="prhl">' + h.titles.map(function (t) { return '<li><b>' + esc(t.title) + '</b>　' + pn({ id: t.pid, name: t.name }) + (t.v ? '　' + esc(t.v) : '') + '</li>'; }).join('') + '</ul>' : '<div class="muted" style="margin-top:8px">この年は、タイトルを取った選手はいませんでした。</div>';
    var tc = BB.calc(tt), pcx = BB.pitCalc(pq);
    var sum = '<dl class="kv"><dt>順位</dt><dd>' + BB.PRO_LEAGUES[h.lg] + ' ' + h.rank + '位（' + h.w + '勝' + h.l + '敗　勝率 ' + f3(h.w / (h.w + h.l)) + '）' + (h.pennant ? '　<span class="gold">リーグ優勝</span>' : '') + '</dd><dt>ポストシーズン</dt><dd>' + esc(h.post) + '</dd>' +
      '<dt>チーム打撃</dt><dd>打率 ' + f3(tc.avg) + '　本塁打 ' + tt.HR + '　打点 ' + tt.RBI + '　盗塁 ' + tt.SB + '　OPS ' + f3(tc.ops) + '</dd>' +
      '<dt>チーム投手</dt><dd>防御率 ' + pcx.era.toFixed(2) + '　奪三振 ' + pq.SO + '　セーブ ' + pq.SV + '</dd>' +
      '<dt>選手数</dt><dd>' + h.n + '人（戦力の目安 ' + h.rating + '）</dd></dl>';
    return { title: h.year + '年　' + esc(L.us), body: sum + bat + pit + tl + '<div class="prh"><b>ポストシーズン</b></div><ul class="prhl" style="font-size:13.5px">' + post + '</ul><div class="prh"><b>順位表</b></div>' + stand + '<button class="btn" data-act="modal-back" style="width:100%;margin-top:10px">プロチームに戻る</button>' };
  }

  // ---------- 画面：タイトル ----------
  var SCREENS = {}, AFTER = {};
  SCREENS.title = function () {
    var hasSave = BB.hasAuto(), syncing = BB.Store.syncing();   // クラウドとの確認が終わるまでは、「続きから」を押せない（手元の古いデータで始めて、新しいデータを上書きしてしまわないため）
    return topbar() + '<div class="title-screen">' +
      '<div class="hero"><canvas id="title-cv" aria-label="球場のイラスト"></canvas><div class="hero__over"><div class="hero__eyebrow">HIGH SCHOOL BASEBALL</div><div class="logo">打つだけ高校野球</div><div class="logo-sub">育て、打ち、夢の<b>全国制覇</b>へ</div></div></div>' +
      '<div class="panel"><h3>流れ</h3><ol class="flow"><li>部員の確認</li><li>特訓</li><li>夏の地方大会</li><li>全国大会</li><li>引退・ドラフト</li><li>新入生</li></ol></div>' +
      (function () {
        var fmt = function (t) { return new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
        var sm = hasSave ? BB.autoSummary() : null, at = BB.Store.at(BB.SAVE_KEY);
        var info = hasSave && !syncing ? [at > 1 ? '最終セーブ ' + fmt(at) : '', sm ? esc(sm.school) + '　' + sm.year + '年度' + (sm.inMatch ? '（試合中）' : '') : ''].filter(Boolean) : [];
        var cont = '<button class="btn cont-btn" data-act="continue"' + (hasSave && !syncing ? '' : ' disabled') + '><span class="cont-main">' + (syncing ? 'データを確認中…' : '続きから') + '</span>' +
          (info.length ? '<span class="cont-info">' + info.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</span>' : '') + '</button>';
        var stt = BB.Store.status(), note = '';
        if (syncing) note = '<p class="sync-note">クラウドのセーブを確認しています…</p>';
        else if (stt.tried && stt.ready && stt.pulled) note = '<p class="sync-note ok">クラウドのセーブと同期しています（ほかの端末で遊んだ続きも、ここに反映されます）</p>';
        else if (stt.tried) note = '<div class="sync-note warn"><p>クラウドのセーブを確認できませんでした' + (stt.lastErr ? '（' + esc(stt.lastErr) + '）' : '') + '。この端末に残っているセーブを表示しています。ほかの端末で遊んだ続きは、まだ反映されていません。</p><button class="btn small" data-act="store-retry">もう一度確認する</button></div>';
        if (window.BB_TEST_START === 'hub') {   // テスト専用画面：ここから、どのテストを行うか選ぶ（テスト用のリンクは1つだけ）
          var KS = [['pref', '地方大会'], ['nat', '全国大会'], ['world', '世界大会'], ['space', '宇宙大会']];
          var grp = function (title, note, btns) { return '<div class="panel" style="border:2px solid var(--uni-red)"><h3>' + title + '</h3><p class="muted" style="margin:0 0 10px;font-size:13px;line-height:1.7">' + note + '</p>' + btns + '</div>'; };
          var bt = function (mode, k, label, primary) { return '<button class="btn' + (primary ? ' primary' : '') + '" data-act="test-start" data-mode="' + mode + '" data-k="' + k + '" style="width:100%;margin-bottom:8px">' + label + '</button>'; };
          return '<div class="panel"><h2>テスト専用画面</h2><p class="muted" style="margin:0;font-size:13px;line-height:1.7">行いたいテストを選んでください。どれも、部員を強くした新しいチーム（青葉高校・東東京）で始まります。保存データは通常版とは別です。</p></div>' +
            grp('大会の途中から始める', '前の大会を5点差以上で優勝した直後から始めます。', bt('start', 'world', '世界大会から始める', true) + bt('start', 'space', '宇宙大会から始める', true)) +
            grp('優勝の演出テスト', '優勝を決めた試合が終わった直後から始めます（「試合結果へ」を押すと優勝の演出画面になります）。', KS.map(function (a) { return bt('champ', a[0], a[1] + '：優勝を決めた試合の終了後から', true); }).join('')) +
            grp('敗戦の演出テスト', '決勝まで勝ち進み、決勝で負けた試合が終わった直後から始めます。', KS.map(function (a) { return bt('lose', a[0], a[1] + '：決勝で敗戦した試合の終了後から', false); }).join('')) +
            grp('プロ入りのデータから始める', '時間をかけず、プロ入りした卒業生がいる状態から始めます（始まるまで数秒かかることがあります）。', bt('pro', 'p9', 'プロ入り9人の高校から', true) + bt('pro', 'p15', 'プロ入り15人の高校から', true) + bt('pro', 'p40', '9人プロ入り後、40年プレイした高校から（プロ入りと引退がたくさん）', true)) +
            grp('打撃テスト', '球速・球種・能力を変えながら、打撃だけを試します。', '<button class="btn" data-act="bt-start" style="width:100%">打撃テストを始める</button>') +
            '<div class="title-actions">' + cont + '<button class="btn small" data-act="open-saveload-title">スロットからロード</button></div>' + note;
        }
        if (window.BB_TEST_START) {   // テスト版：世界大会／宇宙大会から始める
          var tk = window.BB_TEST_START === 'space' ? '宇宙大会' : '世界大会';
          return '<div class="panel" style="border:2px solid var(--uni-red)"><h3>' + tk + 'からスタートできるテスト版</h3><p class="muted" style="margin:0 0 10px;font-size:13px;line-height:1.7">部員を強くした新しいチーム（青葉高校・東東京）で、' + (tk === '世界大会' ? '全国大会を5点差以上で優勝した直後の世界大会' : '世界大会を5点差以上で優勝した直後の宇宙大会') + 'から始めます。保存データは通常版とは別です。</p><button class="btn primary" data-act="test-start" style="width:100%">' + tk + 'から始める</button></div>' +
            '<div class="title-actions">' + cont + '<button class="btn small" data-act="open-saveload-title">スロットからロード</button></div>' + note;
        }
        return '<div class="title-actions"><button class="btn primary" data-act="new"' + (syncing ? ' disabled' : '') + '>はじめる</button>' + cont +
          '<button class="btn small" data-act="open-saveload-title">スロットからロード</button></div>' + note;   // 打撃テストは、テスト専用画面からだけ
      })() +
      (function () { var a = BB.Store.alt(BB.SAVE_KEY), sm = a ? BB.summaryOf(a.v) : null; return sm ? '<div class="panel"><h3>別のセーブがあります</h3><p class="muted" style="font-size:12.5px;margin:0 0 8px">クラウドの新しい保存で置き換えられた、このブラウザの保存：<b>' + esc(sm.school) + ' ' + sm.year + '年度' + (sm.inMatch ? '（試合中）' : '') + '</b>（' + new Date(a.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '）。「続きから」のデータが違うときは、こちらを読み込めます。</p><button class="btn small" data-act="use-alt-save">こちらを「続きから」にする</button></div>' : ''; })() +
      '<div class="panel"><h3>打つだけ高校野球とは</h3><p style="margin:0;font-size:14px;line-height:1.85" class="muted">野球部の監督として部員を育て、夏の地方大会と全国大会を<wbr>勝ち抜く育成シミュレーションです。試合では投手の球に合わせて「打つ」、作戦は「バント」「盗塁」。相手の攻撃は実況で伝えられます。試合の活躍で選手が成長し、ごくまれに天才が入部したり、選手が覚醒したりします。卒業した3年生の中からプロ野球選手が生まれ、その後の成績も追いかけられます。</p></div></div>';
  };

  AFTER.title = function () {
    var cv = document.getElementById('title-cv'); if (!cv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    dpr = BB.renderScale(); cv.style.imageRendering = dpr < 1 ? 'pixelated' : '';
    cv.width = BB.VIEW_W * dpr; cv.height = BB.VIEW_H * dpr;
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    BB.drawStadium(ctx, BB.BAT_CAM.pos, BB.BAT_CAM.tgt, BB.BAT_CAM.F);
    // タイトル画面は球場だけ（打者は描かない）
  };

  // ---------- 優勝 ----------
  // kind: 'pref'＝地方大会（県予選）優勝／'nat'＝全国大会優勝／'world'＝世界大会優勝。1タップで、その試合の結果へ進む
  var CHAMP_THEME = {
    pref: { sky: ['#0a2350', '#1b57a8', '#68b7ec'], glow: '#9fd8ff', flag: '#1c4fb4', flag2: '#143c8c', trim: '#ffd34d', conf: ['#ffd34d', '#ffffff', '#6fb4e6', '#e2604c'], word: '優勝', sub: '地方大会', title: '地方大会優勝', line: '全国大会への切符をつかんだ！' },
    nat: { sky: ['#230a4a', '#7a1d52', '#f0703a'], glow: '#ffc36b', flag: '#4a1a86', flag2: '#341163', trim: '#ffd34d', conf: ['#ffd34d', '#ff8a3d', '#ffffff', '#e2604c'], word: '優勝', sub: '全国大会', title: '全国大会優勝', line: '日本一の夏になった！' },
    world: { sky: ['#03202f', '#0b6676', '#3fd0b4'], glow: '#a8f5e2', trim: '#ffd34d', conf: ['#ffd34d', '#ffffff', '#7ff0d2', '#6fb4e6'], title: '世界大会優勝', line: '世界一の夏になった！' },
    space: { sky: ['#05041a', '#2b1a7c', '#8e48d8'], glow: '#cbb0ff', trim: '#ffd34d', conf: ['#ffd34d', '#ffffff', '#c9a8ff', '#7fd0ff'], title: '宇宙大会優勝', line: '宇宙一の夏になった！' }
  };
  // kind: 'pref'＝地方大会（県予選）優勝／'nat'＝全国大会優勝／'world'＝世界大会優勝／'space'＝宇宙大会優勝。1タップで、その試合の結果へ進む
  SCREENS.champion = function (p) {
    var kd = p && CHAMP_THEME[p.kind] ? p.kind : 'pref', T = CHAMP_THEME[kd], rec = p && p.res && p.res.rec;
    var who = kd === 'space' ? '地球' : kd === 'world' ? '日本' : S.school;
    var chip = rec ? '<div class="champ-chip"><b>' + esc(rec.label || '') + '</b><span class="cs">' + rec.us + ' - ' + rec.them + '</span><span>vs ' + esc(rec.opp || '') + '</span></div>' : '';
    return topbar() + '<div class="champ champ-' + kd + '" data-act="champ-next"><canvas id="champ-cv" aria-label="優勝のお祝い"></canvas>' +
      '<div class="champ-over"><div class="champ-sub">' + S.year + '年度　' + esc(who) + '</div>' +
      '<h2 class="champ-title">' + T.title + '</h2>' +
      '<div class="champ-sub2">' + T.line + '</div></div>' +
      '<div class="champ-bar">' + chip + '<div class="push">▼ タップで試合結果へ</div></div></div>';
  };
  AFTER.champion = function (p) {
    var cv = document.getElementById('champ-cv'); if (!cv) return;
    var kd = p && CHAMP_THEME[p.kind] ? p.kind : 'pref', T = CHAMP_THEME[kd], flagKind = kd === 'pref' || kd === 'nat';
    var W = 480, H = 440, dpr = Math.min(2, window.devicePixelRatio || 1), CX = 240;
    cv.width = W * dpr; cv.height = H * dpr;
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 優勝画面は効果音なし（拍手・歓声も鳴らさない。曲だけ）
    var rnd = Math.random, t0 = performance.now();
    var reduce = false; try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
    var FONT = '"Dela Gothic One","Zen Kaku Gothic New","Noto Sans JP",sans-serif';
    // 紙吹雪（四角）と、ひらひらのテープ
    var conf = [], tapes = [], stars = [], i;
    for (i = 0; i < 110; i++) conf.push({ x: rnd() * W, y: rnd() * H, c: T.conf[i % T.conf.length], v: 0.7 + rnd() * 1.5, ph: rnd() * 6, w: 4 + rnd() * 4 });
    for (i = 0; i < 12; i++) tapes.push({ x: rnd() * W, y: rnd() * H, c: T.conf[i % T.conf.length], v: 0.9 + rnd() * 0.9, ph: rnd() * 6 });
    for (i = 0; i < 70; i++) stars.push({ x: rnd() * W, y: rnd() * 300, r: 0.6 + rnd() * 1.4, ph: rnd() * 6 });
    // 優勝旗の布（文字つきの絵を1回だけ作って、波打たせて貼る）
    var FW = 190, FH = 112, flag = null;
    function makeFlag() {
      var c = document.createElement('canvas'); c.width = FW * 2; c.height = FH * 2; var g = c.getContext('2d'); g.scale(2, 2);
      var gr = g.createLinearGradient(0, 0, FW, FH); gr.addColorStop(0, T.flag); gr.addColorStop(1, T.flag2 || T.flag); g.fillStyle = gr; g.fillRect(0, 0, FW, FH);
      g.fillStyle = T.trim; g.fillRect(0, 0, FW, 7); g.fillRect(0, FH - 7, FW, 7);
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 7, FW, 3); g.fillRect(0, FH - 10, FW, 3);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T.trim; g.font = '400 58px ' + FONT; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowOffsetY = 3; g.shadowBlur = 0;
      g.fillText(T.word, FW / 2, FH / 2 - 4); g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.font = '900 13px ' + FONT; g.fillText(T.sub, FW / 2, FH - 19);
      flag = c;
    }
    if (flagKind) makeFlag(); try { if (flagKind && document.fonts && document.fonts.ready) document.fonts.ready.then(makeFlag); } catch (e) { }
    function sparkle(x, y, r, a, col) {
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a; ctx.fillStyle = col || '#fff6c4'; ctx.beginPath();
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0); ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r); ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0); ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r); ctx.fill(); ctx.restore();
    }
    function drawFlag(k, sc) {
      var poleX = CX - 88, topY = 186, wave = k * 4.2;
      ctx.save(); ctx.translate(CX, 250); ctx.scale(sc, sc); ctx.translate(-CX, -250);
      // 旗ざお
      var pg = ctx.createLinearGradient(poleX - 4, 0, poleX + 4, 0); pg.addColorStop(0, '#a87400'); pg.addColorStop(0.5, '#ffe08a'); pg.addColorStop(1, '#a87400');
      ctx.fillStyle = pg; ctx.fillRect(poleX - 3.5, topY - 12, 7, 172);
      ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(poleX, topY - 15, 8, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(poleX - 2.5, topY - 18, 2.6, 0, 7); ctx.fill();
      // 布：細い縦切りを、ずらして貼る（根元は動かず、先ほど大きく揺れる）
      var N = 38, sw = FW / N;
      for (var n = 0; n < N; n++) {
        var u = n / N, ph = wave - u * 5.2, yo = Math.sin(ph) * 8 * u, sh = Math.cos(ph) * 0.16 * u;
        var dy = topY + yo + u * 4;
        ctx.drawImage(flag, n * sw * 2, 0, sw * 2, FH * 2, poleX + 3 + n * sw, dy, sw + 0.8, FH);
        ctx.fillStyle = sh > 0 ? 'rgba(255,255,255,' + sh + ')' : 'rgba(0,10,40,' + (-sh) + ')'; ctx.fillRect(poleX + 3 + n * sw, dy, sw + 0.8, FH);
      }
      // 先のふさ
      var ex = poleX + 3 + FW, ey = topY + Math.sin(wave - 5.2) * 8 + 4; ctx.strokeStyle = T.trim; ctx.lineWidth = 2;
      for (var f = 0; f < 14; f++) { var fy = ey + 4 + f * 7.5; ctx.beginPath(); ctx.moveTo(ex, fy); ctx.lineTo(ex + 7 + Math.sin(k * 6 + f) * 2, fy + 3); ctx.stroke(); }
      ctx.restore();
    }
    function drawTrophy(k, sc) {
      var gold = ctx.createLinearGradient(CX - 60, 0, CX + 60, 0); gold.addColorStop(0, '#9a6a00'); gold.addColorStop(0.25, '#ffe58a'); gold.addColorStop(0.5, '#fff6c4'); gold.addColorStop(0.75, '#f0b429'); gold.addColorStop(1, '#8a5a00');
      ctx.save(); ctx.translate(CX, 255); ctx.scale(sc, sc); ctx.translate(-CX, -255);
      if (kd === 'space') {   // 土星のような輪が、トロフィーのまわりをまわる
        ctx.save(); ctx.translate(CX, 245); ctx.rotate(-0.35); ctx.strokeStyle = 'rgba(203,176,255,.75)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 120, 26, 0, Math.PI, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = gold;
      // 取っ手
      ctx.strokeStyle = '#e0a41c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(CX - 52, 205); ctx.bezierCurveTo(CX - 92, 200, CX - 92, 258, CX - 40, 258); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX + 52, 205); ctx.bezierCurveTo(CX + 92, 200, CX + 92, 258, CX + 40, 258); ctx.stroke();
      // 杯
      ctx.beginPath(); ctx.moveTo(CX - 62, 196); ctx.lineTo(CX + 62, 196); ctx.bezierCurveTo(CX + 62, 262, CX + 30, 282, CX, 284); ctx.bezierCurveTo(CX - 30, 282, CX - 62, 262, CX - 62, 196); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(CX - 30, 232, 7, 28, 0.15, 0, 7); ctx.fill();
      ctx.fillStyle = '#c98f10'; ctx.beginPath(); ctx.ellipse(CX, 196, 62, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffeaa0'; ctx.beginPath(); ctx.ellipse(CX, 196, 56, 6, 0, 0, 7); ctx.fill();
      // 脚と台
      ctx.fillStyle = gold; ctx.fillRect(CX - 9, 282, 18, 26); ctx.beginPath(); ctx.ellipse(CX, 292, 20, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6b2a10'; ctx.fillRect(CX - 56, 316, 112, 26); ctx.fillStyle = gold; ctx.fillRect(CX - 62, 308, 124, 10); ctx.fillRect(CX - 44, 326, 88, 4);
      // 杯の中央の星／地球
      if (kd === 'world') {
        var gg = ctx.createRadialGradient(CX - 6, 226, 2, CX, 232, 24); gg.addColorStop(0, '#9fe3ff'); gg.addColorStop(1, '#1d6fb8'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(CX, 232, 22, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(CX, 232, 10, 22, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(CX - 22, 232); ctx.lineTo(CX + 22, 232); ctx.stroke();
      } else {
        ctx.fillStyle = '#fff'; ctx.beginPath(); for (var q = 0; q < 10; q++) { var rr = q % 2 ? 9 : 22, aa = -Math.PI / 2 + q * Math.PI / 5; ctx.lineTo(CX + Math.cos(aa) * rr, 233 + Math.sin(aa) * rr); } ctx.closePath(); ctx.fill();
      }
      if (kd === 'space') { ctx.save(); ctx.translate(CX, 245); ctx.rotate(-0.35); ctx.strokeStyle = 'rgba(203,176,255,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 120, 26, 0, 0, Math.PI); ctx.stroke(); ctx.restore(); }
      ctx.restore();
    }
    function crowd(k) {
      for (var r = 0; r < 2; r++) {
        var y0 = 372 + r * 20; ctx.fillStyle = r ? '#050f24' : '#0b2347'; ctx.strokeStyle = ctx.fillStyle;
        for (var j = -1; j < 27; j++) {
          var x = j * 19 + (r ? 9 : 0), bob = Math.abs(Math.sin(k * 4.2 + j * 1.7 + r * 2)) * (reduce ? 0 : 7);
          if ((j * 7 + r * 3) % 4 === 0) { ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 8, y0 + 12 - bob); ctx.lineTo(x - 15, y0 - 12 - bob - Math.sin(k * 7 + j) * 3); ctx.stroke(); }
          ctx.beginPath(); ctx.arc(x, y0 - bob, 8.5, 0, 7); ctx.fill();
          if ((j + r * 2) % 5 === 0) { ctx.fillStyle = T.trim; ctx.beginPath(); ctx.arc(x, y0 - bob - 1, 8.7, Math.PI, 0); ctx.fill(); ctx.fillStyle = r ? '#050f24' : '#0b2347'; }
          ctx.beginPath(); ctx.moveTo(x - 12, y0 + 46); ctx.quadraticCurveTo(x - 12, y0 + 8 - bob, x, y0 + 8 - bob); ctx.quadraticCurveTo(x + 12, y0 + 8 - bob, x + 12, y0 + 46); ctx.fill();
        }
      }
    }
    var raf = 0;
    function frame(t) {
      if (UI.screen !== 'champion' || document.getElementById('champ-cv') !== cv) return;
      var k = reduce ? 3 : (t - t0) / 1000;
      var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!flagKind || kd === 'space') stars.forEach(function (s) { sparkle(s.x, s.y, s.r * 2.2, 0.35 + 0.45 * Math.abs(Math.sin(k * 1.6 + s.ph)), '#fff'); });
      // 放射状の光とやわらかい輝き
      ctx.save(); ctx.translate(CX, 250); ctx.rotate(k * 0.16);
      for (var r = 0; r < 16; r++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = 'rgba(255,255,255,.075)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, -34); ctx.lineTo(560, 34); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      var rg = ctx.createRadialGradient(CX, 250, 8, CX, 250, 230); rg.addColorStop(0, T.glow + 'cc'); rg.addColorStop(0.5, T.glow + '33'); rg.addColorStop(1, T.glow + '00'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      var e = Math.min(1, k / 0.9), sc = 1 + 2.70158 * Math.pow(e - 1, 3) + 1.70158 * Math.pow(e - 1, 2); if (e <= 0) sc = 0.01;
      ctx.globalAlpha = Math.min(1, k / 0.35); if (flagKind) drawFlag(k, sc); else drawTrophy(k, sc); ctx.globalAlpha = 1;
      for (var s2 = 0; s2 < 7; s2++) { var an = k * 0.7 + s2 * 0.9, rd = 105 + (s2 % 3) * 22; sparkle(CX + Math.cos(an) * rd * 1.15, 250 + Math.sin(an * 1.3) * rd * 0.62, 6 + (s2 % 3) * 3, 0.5 + 0.5 * Math.sin(k * 3 + s2 * 2)); }
      crowd(k);
      // テープと紙吹雪
      tapes.forEach(function (c) { c.y += c.v * 1.5; if (c.y > H + 40) { c.y = -40; c.x = rnd() * W; } ctx.strokeStyle = c.c; ctx.lineWidth = 3; ctx.beginPath(); for (var yy = 0; yy < 34; yy += 3) { var xx = c.x + Math.sin(k * 3 + c.ph + yy * 0.22) * 9; if (yy) ctx.lineTo(xx, c.y + yy); else ctx.moveTo(xx, c.y); } ctx.stroke(); });
      conf.forEach(function (c) { c.y += c.v * 1.7; if (c.y > H) { c.y = -8; c.x = rnd() * W; } ctx.fillStyle = c.c; ctx.save(); ctx.translate(c.x + Math.sin(k * 3 + c.ph) * 9, c.y); ctx.rotate(k * 3 + c.ph); ctx.scale(1, Math.abs(Math.cos(k * 4 + c.ph)) * 0.8 + 0.2); ctx.fillRect(-c.w / 2, -2.5, c.w, 5); ctx.restore(); });
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    frame(t0);
  };

  // ---------- 新規ゲーム ----------
  function ngCards(R, pick, act) {
    R = R || UI.ngRosters; pick = R === UI.ngRosters || pick === undefined ? UI.ngPick : pick; act = act || 'ng-pick';
    var ab = { meet: 'ミ', power: 'パ', speed: '走', arm: '肩', field: '守', catch: '捕' };
    return R.map(function (r, i) {
      var rows = r.players.map(function (p) {
        return '<tr><td class="ngy">' + p.grade + '</td><td class="ngp">' + p.pos + '</td><td class="l ngn">' + pn(p) + spTag(p) + '<div class="nmb">' + bodyTxt(p) + '</div></td><td>' + p.traj + '</td>' +
          BB.STAT_KEYS.map(function (k) { return '<td class="ngs">' + rk(p[k]) + '</td>'; }).join('') + '</tr>';
      }).join('');
      return '<div class="panel ng-card' + (pick === i ? ' sel' : '') + '" data-act="' + act + '" data-v="' + i + '" style="cursor:pointer;padding:8px 6px;border:2px solid ' + (pick === i ? 'var(--lamp, #e8702a)' : 'transparent') + '">' +
        '<div class="row" style="justify-content:space-between;padding:0 4px"><h3>部員 ' + 'ABCDE'[i] + '</h3><span class="muted ng-mark" style="font-size:12px">' + (pick === i ? '選択中' : 'タップで選ぶ') + '</span></div>' +
        '<table class="t ngt"><colgroup><col style="width:7%"><col style="width:7%"><col style="width:26%"><col style="width:6%">' + BB.STAT_KEYS.map(function () { return '<col style="width:9%">'; }).join('') + '</colgroup>' +
        '<tr><th>年</th><th>位</th><th class="l">選手</th><th>弾</th>' + BB.STAT_KEYS.map(function (k) { return '<th>' + ab[k] + '</th>'; }).join('') + '</tr>' + rows + '</table>' +
        spNote(r.players) + '<div class="muted" style="font-size:10px;padding:2px 4px 0">弾=弾道　ミ=ミート　パ=パワー　走=走力　肩=肩力　守=守備力　捕=捕球</div></div>';
    }).join('');
  }
  // 「この学校で始める」を押したときの確認
  function startConfirmModal() {
    var i = UI.ngPick || 0, r = UI.ngRosters[i];
    var list = r.players.map(function (p) { return '<span class="sc-p"><span class="muted">' + p.grade + '年 ' + p.pos + '</span> ' + esc(p.name) + '</span>'; }).join('');
    return { title: '始めますか？', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px">' +
      '<dl class="kv"><dt>高校名</dt><dd><b>' + esc(UI.ngSchool) + '</b></dd><dt>都道府県</dt><dd><b>' + esc(UI.ngPref) + '</b></dd><dt>部員</dt><dd><b>部員 ' + 'ABCDE'[i] + '</b></dd></dl>' +
      '<div class="sc-list">' + list + '</div>' +
      '<div class="row"><button class="btn primary" data-act="start-yes">はい</button><button class="btn" data-act="modal-back">いいえ</button></div></div>' };
  }
  function ngNew() { UI.ngRosters = [0, 1, 2].map(function () { return BB.genStartRoster('青葉高校'); }); UI.ngPick = null; } // はじめは何も選ばない
  SCREENS.newgame = function () {
    if (!UI.ngRosters) ngNew();
    return topbar() + '<div class="panel" style="width:100%;max-width:640px;margin:0 auto;display:flex;flex-direction:column;gap:12px">' +
      '<h2>新しい野球部をつくる</h2>' +
      '<label class="row"><span style="width:6em">学校名</span><input type="text" id="ng-school" maxlength="12" value="' + esc(UI.ngSchool || '青葉高校') + '"></label>' +
      '<label class="row"><span style="width:6em">都道府県</span><select id="ng-pref">' + BB.PREFS.map(function (p) { return '<option' + (p === (UI.ngPref || '神奈川') ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></label>' +
      '<p class="muted" style="font-size:13px;margin:0">' + BB.START_YEAR + '年度の春から始まります。1年の流れ：特訓（成長）→ 夏の地方大会（4勝で突破）→ 全国大会（5勝で優勝）→ 3年生引退・ドラフト → 新年度。</p>' +
      '<h3>はじめの部員を選ぶ（3組から1つ）</h3><div id="ng-cards" style="display:flex;flex-direction:column;gap:10px">' + ngCards() + '</div>' +
      '<div class="row fit1"><button class="btn primary" data-act="start-new" id="ng-start"' + (UI.ngPick == null ? ' disabled' : '') + '>この学校で始める</button><button class="btn" data-act="ng-redo">部員を引き直す</button><button class="btn" data-act="go-title">戻る</button></div></div>';
  };

  // ---------- ホーム ----------
  // 特訓：野手の中から1人を選び、アウトになるまで打ち続ける（春に5回）
  function tokkunPickHtml() {
    var left = BB.tokkunLeft(S), ab = { meet: 'ミ', power: 'パ', speed: '走', arm: '肩', field: '守', catch: '捕' };
    if (!S.players.some(function (p) { return p.id === UI.tkSel; })) UI.tkSel = null;
    var rows = S.players.map(function (p) {
      return '<tr class="click' + (UI.tkSel === p.id ? ' sel' : '') + '" data-act="tk-pick" data-id="' + p.id + '"><td>' + p.grade + '</td><td>' + p.pos + '</td><td class="l ngn">' + pn(p) + '<div class="nmb">' + bodyTxt(p) + '</div></td><td>' + p.traj + '</td>' +
        BB.STAT_KEYS.map(function (k) { return '<td class="ngs">' + rk(p[k]) + '</td>'; }).join('') + '</tr>';
    }).join('');
    var done = (S.season.tokkunLog || []).map(function (l, i) { return '<div class="tk-row"><span class="tk-n">' + (i + 1) + '</span><span class="tk-nm">' + esc(l.name) + '</span><span class="tk-rs">' + (tkChips(l.seq) || '<span class="muted">―</span>') + '</span></div>'; }).join('');
    return '<div class="big">特訓　残り ' + left + '回</div><div class="muted" style="font-size:13px">野手の中から1人を選んで、アウトになるまで何打席でも打ち続けます。</div>' +
      '<div class="tk-pick"><table class="t ngt"><colgroup><col style="width:6%"><col style="width:7%"><col style="width:28%"><col style="width:6%">' + BB.STAT_KEYS.map(function () { return '<col style="width:8.8%">'; }).join('') + '</colgroup>' +
      '<tr><th>年</th><th>位</th><th class="l">選手</th><th>弾</th>' + BB.STAT_KEYS.map(function (k) { return '<th>' + ab[k] + '</th>'; }).join('') + '</tr>' + rows + '</table></div>' +
      '<button class="btn primary" data-act="play-practice"' + (UI.tkSel ? '' : ' disabled') + ' id="tk-start">' + (UI.tkSel ? esc((BB.byId(S)[UI.tkSel] || {}).name) + 'で特訓を始める' : '選手を選んでください') + '</button>' +
      (done ? '<h3 style="margin-top:6px;color:#fff">これまでの特訓</h3><div class="tk-pick"><div class="tk-list" style="max-height:none">' + done + '</div></div>' : '');
  }
  function nextActionHtml() {
    var ph = S.phase, html = '';
    if (S.match) {
      var started = !!S.match.started;
      html = '<div class="big">' + (started ? '試合中' : '試合前') + '</div><div class="muted">' + esc(S.match.label) + '　vs ' + esc(S.match.them.name) + '</div><button class="btn primary" data-act="resume-match">' + (started ? '試合を再開する' : '試合の準備へ（オーダー・開始）') + '</button>';
    } else if (ph === 'preseason') {
      html = tokkunPickHtml();
    } else if (ph === 'summer') {
      html = '<div class="big">夏の大会へ</div><div class="muted" style="font-size:13px">地方大会（4試合）を全勝すれば全国大会へ。1試合でも負けたらその時点で敗退です。</div><button class="btn primary" data-act="enter-tournament">地方大会の組み合わせを見る</button>';
    } else if (ph === 'pref' || ph === 'nat' || ph === 'world' || ph === 'space') {
      var T = S.season[ph], op = BB.currentOpponent(T);
      html = '<div class="big">' + (ph === 'pref' ? BB.prefExam(S.pref) : ph === 'space' ? '宇宙大会' : ph === 'world' ? '世界大会' : '全国大会') + ' ' + BB.roundName(T, T.round) + '</div><div>次の相手：<b>' + esc(op.name) + '</b>' + (ph === 'nat' ? '（' + esc(op.pref) + '）' : '') + '</div><button class="btn primary" data-act="go-bracket" data-stage="' + ph + '">トーナメント表へ</button>';
    } else if (ph === 'over') {
      html = '<div class="big">' + (S.season.result === 'champion' ? '全国制覇！' : '夏が終わりました') + '</div><div class="muted">' + esc(BB.seasonResultText(S)) + '</div><button class="btn primary" data-act="go-tourney-end">大会結果へ</button>';
    } else if (ph === 'retire') {
      html = '<div class="big">引退・ドラフト</div><button class="btn primary" data-act="go-retire">引退式・ドラフトの結果へ</button>';
    }
    return html;
  }
  function acesPanel() {
    var A = S.season && S.season.aces; if (!A) return '';
    function one(h) {
      var a = A[h]; if (!a) return '';
      var best = a.pit.ps.slice().sort(function (x, y) { return y.k - x.k; })[0];
      return '<div style="font-size:13px"><span class="badge tbadge">' + a.title + '</span> ' + (a.ours ? pn(BB.byId(S)[a.pid] || { id: a.pid, name: a.name }) : esc(a.name)) + '<br><span class="muted">' + esc(a.school) + '（' + esc(a.pref) + '）' + a.grade + '年　最速' + a.pit.v + 'km/h　制球' + a.pit.c + '　スタミナ' + a.pit.sta + (best ? '・' + esc(BB.pitchLabel(best)) : '') + '</span></div>';
    }
    return '<div class="panel"><h3>' + S.year + '年 世代No.1投手</h3><div style="display:flex;flex-direction:column;gap:6px">' + one('R') + one('L') + '</div><p class="muted" style="font-size:12px;margin:6px 0 0">地方大会では当たりません。全国大会で、勝ち進めばどこかで必ず当たります。</p></div>';
  }
  SCREENS.home = function () {
    var by = BB.byId(S);
    var order = {}; S.lineup.forEach(function (e, i) { order[e.pid] = { n: i + 1, pos: e.pos }; });
    var players = S.players.slice().sort(function (a, b) {
      var oa = order[a.id] ? order[a.id].n : 99, ob = order[b.id] ? order[b.id].n : 99;
      return oa - ob || b.grade - a.grade;
    });
    var tab = UI.rosterTab;
    var table;
    if (tab === 'ability') {
      table = '<table class="t"><tr><th>年</th><th class="l">選手</th><th>役割</th><th>位置</th><th>利き</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th>肩力</th><th>守備</th><th>捕球</th></tr>' +
        players.map(function (p) {
          var o = order[p.id];
          return '<tr><td>' + (p.grade === 3 ? '<b>3</b>' : p.grade) + '</td><td class="l">' + nameCell(p) + '</td><td>' + (o ? o.n + '番 ' + o.pos : '<span class="muted">控え</span>') + '</td><td>' + p.pos + '</td><td class="muted" style="font-size:11px">' + handTxt(p) + '</td><td>' + trajTxt(p.traj) + '</td>' +
            BB.STAT_KEYS.map(function (k) { return '<td>' + rk(p[k]) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</table>';
      var pits = S.players.filter(function (p) { return p.pos === '投'; });
      if (pits.length) table += '<h3 style="margin-top:14px">投手</h3><table class="t"><tr><th>年</th><th class="l">選手</th><th>役割</th><th>利き</th><th>球速</th><th>制球</th><th>スタミナ</th><th class="l">変化球</th></tr>' +
        pits.map(function (p) { var o = order[p.id]; var pit = BB.pitOf(p); return '<tr><td>' + p.grade + '</td><td class="l">' + nameCell(p) + (p.title ? ' <span class="badge tbadge">' + esc(p.title) + '</span>' : '') + '</td><td>' + (o && o.pos === '投' ? '先発' : '控え') + '</td><td class="muted" style="font-size:11px">' + handTxt(p) + '</td><td><b class="num">' + pit.v + '</b></td><td>' + rk(pit.c) + '</td><td>' + rk(pit.sta) + '</td><td class="l">' + brkChips(pit) + '</td></tr>'; }).join('') + '</table>';
    } else {
      table = '<table class="t"><tr><th>学年</th><th class="l">選手名</th><th>試合</th><th>打席</th><th>打数</th><th>安打</th><th>二塁打</th><th>三塁打</th><th>本塁打</th><th>打点</th><th>得点</th><th>四球</th><th>死球</th><th>三振</th><th>犠打</th><th>犠飛</th><th>盗塁</th><th>盗塁死</th><th>打率</th><th>出塁率</th><th>長打率</th><th>OPS</th></tr>' +
        players.map(function (p) {
          var s = p.stats, c = BB.calc(s);
          return '<tr><td>' + p.grade + '年</td><td class="l">' + pn(p) + '</td>' + ['G', 'PA', 'AB', 'H', 'D', 'T', 'HR', 'RBI', 'R', 'BB', 'HBP', 'SO', 'SH', 'SF', 'SB', 'CS'].map(function (k) { return '<td>' + s[k] + '</td>'; }).join('') +
            '<td class="gold">' + f3(c.avg) + '</td><td>' + f3(c.obp) + '</td><td>' + f3(c.slg) + '</td><td class="gold">' + f3(c.ops) + '</td></tr>';
        }).join('') + '</table>';
    }
    var lastGames = S.season.games.filter(function (g) { return !/^特訓/.test(g.label || ''); }).slice(-3).reverse().map(function (g) {
      return '<div class="row" style="gap:6px;font-size:13px"><span class="' + (g.result === '勝' ? 'gold' : 'muted') + '">' + g.result + '</span><span>' + esc(g.label) + '</span><span class="num">' + g.us + '-' + g.them + '</span><span class="muted">' + esc(g.opp) + '</span></div>';
    }).join('');
    return topbar() + '<div class="home-grid">' +
      '<div style="display:flex;flex-direction:column;gap:10px;min-width:0">' +
      '<div class="panel"><div class="row" style="justify-content:space-between"><h2>部員一覧</h2><span class="muted" style="font-size:12px">スカウトレベル <b>' + (S.scoutLevel || 'D') + '</b></span><div class="tabs"><button data-act="tab" data-v="ability" class="' + (tab === 'ability' ? 'on' : '') + '">能力</button><button data-act="tab" data-v="stats" class="' + (tab === 'stats' ? 'on' : '') + '">通算成績</button></div></div>' +
      '<div class="tbl-wrap">' + table + '</div><p class="muted" style="font-size:12px;margin:6px 0 0">選手名を押すと詳細を表示します。</p></div></div>' +
      '<div class="home-side" style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="panel next-card">' + nextActionHtml() + '</div>' +
      '<div class="panel menu-btns"><button class="btn" data-act="go-order"' + (S.match && S.match.started ? ' disabled' : '') + '>オーダー</button><button class="btn" data-act="go-records">記録</button>' +
      (S.season && S.season.pref ? '<button class="btn" data-act="go-bracket" data-stage="' + (S.season.space ? 'space' : S.season.world ? 'world' : S.season.nat ? 'nat' : 'pref') + '">トーナメント表</button>' : '') +
      '<button class="btn" data-act="open-proteam">プロチーム</button><button class="btn" data-act="open-saveload">セーブ</button></div>' +
      (lastGames ? '<div class="panel"><h3>今年度の試合</h3>' + lastGames + '</div>' : '') +
      (S.season.newcomers && S.phase === 'preseason' ? '<div class="panel"><h3>新入部員</h3>' + S.season.newcomers.map(function (id) { var p = by[id]; return p ? '<div style="font-size:13px">' + p.pos + '　' + pn(p) + '</div>' : ''; }).join('') + '</div>' : '') +
      '</div></div>';
  };
  AFTER.home = function () {
    var cv = document.getElementById('home-cv'); if (!cv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = 480 * dpr; cv.height = 250 * dpr;
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save(); ctx.translate(0, -100); BB.drawField(ctx);
    S.lineup.forEach(function (e, i) {
      var sp = BB.SPOT[e.pos], p = BB.toCanvas(sp[0], sp[1]);
      BB.drawSprite(ctx, p[0], p[1] + 4, BB.PAL_US, 2, null, sp[0] > 0);
      ctx.fillStyle = 'rgba(8,20,15,.8)'; ctx.fillRect(p[0] - 8, p[1] + 6, 16, 11);
      ctx.fillStyle = '#f2c14e'; ctx.font = '10px DotGothic16, monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), p[0], p[1] + 15);
    });
    ctx.restore();
    ctx.fillStyle = 'rgba(8,20,15,.85)'; ctx.fillRect(6, 6, 176, 22);
    ctx.fillStyle = '#f2efe0'; ctx.font = '13px DotGothic16, monospace'; ctx.textAlign = 'left';
    ctx.fillText(S.year + '年度スタメン（数字は打順）', 12, 22);
  };

  // ---------- オーダー ----------
  SCREENS.order = function () {
    var by = BB.byId(S);
    var mode = UI.orderMode || 'swap';
    var sel = UI.orderSel;
    var inLine = {}; S.lineup.forEach(function (e) { inLine[e.pid] = 1; });
    var bench = S.players.filter(function (p) { return !inLine[p.id]; });
    function cells(p) { return '<td>' + trajTxt(p.traj) + '</td>' + BB.STAT_KEYS.map(function (k) { return '<td>' + rk(p[k]) + '</td>'; }).join('') + '<td>' + (p.bats === '右' ? '' : p.bats) + '</td>'; }
    var rows = S.lineup.map(function (e, i) {
      var p = by[e.pid];
      var off = '';
      return '<tr class="click' + (sel === 'L' + i ? ' sel' : '') + '" data-act="order-pick" data-k="L' + i + '"><td class="gold">' + (i + 1) + '</td><td>' + e.pos + off + '</td><td class="l">' + pn(p) + spTag(p) + '</td><td>' + p.grade + '年</td><td class="muted">' + p.pos + '</td>' + cells(p) + '</tr>';
    }).join('');
    var brows = bench.map(function (p) {
      return '<tr class="click' + (sel === 'B' + p.id ? ' sel' : '') + '" data-act="order-pick" data-k="B' + p.id + '"><td>-</td><td>-</td><td class="l">' + pn(p) + spTag(p) + '</td><td>' + p.grade + '年</td><td class="muted">' + p.pos + '</td>' + cells(p) + '</tr>';
    }).join('');
    var head = '<tr><th>打順</th><th>守備</th><th class="l">選手名</th><th>年</th><th>本職</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th>肩力</th><th>守備力</th><th>捕球</th><th>打</th></tr>';
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="row" style="justify-content:space-between"><h2>オーダー編成</h2><div class="row"><button class="btn small" data-act="order-auto">おまかせ</button><button class="btn small primary" data-act="go-home">決定して戻る</button></div></div>' +
      '<div class="tabs"><button data-act="order-mode" data-v="swap" class="' + (mode === 'swap' ? 'on' : '') + '">打順・選手の入れ替え</button><button data-act="order-mode" data-v="pos" class="' + (mode === 'pos' ? 'on' : '') + '">守備位置の入れ替え</button></div>' +
      '<p class="muted" style="font-size:12px;margin:0">' + (mode === 'swap' ? '2人を順に選ぶと入れ替わります。スタメン同士なら打順を交換<wbr>（守備位置は選手についていきます）、控えを選ぶと<wbr>その打順・守備位置に入ります。' : 'スタメン2人を選ぶと<wbr>守備位置だけを交換します<wbr>（打順はそのまま）。') + '本職以外の守備位置に入ると守備力が下がります。</p>' +
      '<div class="tbl-wrap"><table class="t">' + head + rows + '</table></div>' + spNote(S.lineup.map(function (e) { return by[e.pid]; })) +
      '<h3>控え選手</h3><div class="tbl-wrap"><table class="t">' + head + (brows || '<tr><td colspan="13" class="muted">控えはいません</td></tr>') + '</table></div>' + spNote(bench) + '</div>';
  };
  function orderPick(k) {
    var mode = UI.orderMode || 'swap';
    if (!UI.orderSel) { UI.orderSel = k; render(); return; }
    var a = UI.orderSel, b = k; UI.orderSel = null;
    if (a === b) { render(); return; }
    var L = S.lineup, snap = L.map(function (e) { return { pid: e.pid, pos: e.pos }; });
    if (mode === 'pos') {
      if (a[0] === 'L' && b[0] === 'L') { var i = +a.slice(1), j = +b.slice(1); var t = L[i].pos; L[i].pos = L[j].pos; L[j].pos = t; }
      else toast('守備位置の入れ替えはスタメン同士で行います');
    } else {
      if (a[0] === 'L' && b[0] === 'L') { var x = +a.slice(1), y = +b.slice(1); var tt = L[x]; L[x] = L[y]; L[y] = tt; }
      else if (a[0] === 'B' && b[0] === 'B') toast('控え同士は入れ替えられません');
      else { var li = a[0] === 'L' ? +a.slice(1) : +b.slice(1); var bid = a[0] === 'B' ? a.slice(1) : b.slice(1); L[li].pid = bid; }
    }
    var viol = BB.lineupViolations(S, L);
    if (viol.length) { S.lineup = snap; toast(viol[0] + '（入部1年目の夏の大会が終わるまで）'); render(); return; } // 起用の制限に反する入れ替えは、元に戻す
    save(); render();
  }

  // ---------- 試合画面（打席視点・タイミング打撃） ----------
  SCREENS.match = function () {
    return topbar() + '<div class="match-grid">' +
      '<div class="mg-main">' +
      // 打者の情報は球場の外（上）に出して、打球や守備を隠さない
      '<div class="bat-strip" id="bat-strip"><div class="bs-now" id="hud-batter"></div><div class="bs-side"><div class="bs-next" id="hud-next"></div></div></div>' +
      '<div class="fieldbox" id="fieldbox"><canvas id="bat-cv" aria-label="打席"></canvas><div class="hud-pitch" id="pitchinfo"></div>' +
      '<div class="hud-br" id="hud-count"></div>' +
      '<div class="hud-cat" id="hud-cat"></div>' +
      '<div class="steal-flag pixel" id="steal-flag" hidden>盗塁スタート予定</div><div id="banner-slot"></div><div id="rtags"></div><div class="jikkyo" id="jikkyo" hidden></div></div>' +
      '<button class="btn skip-bar" data-act="m-skip" id="skip-btn" hidden>相手の攻撃を最後まで進める</button>' +
      // 操作：大きな「打つ」と、右に小さなバント・盗塁・タイム
      '<div class="actions" id="actions">' +
      '<button class="btn primary" data-act="m-swing">打つ<small>ボールが来た瞬間に<span class="kbd-hint">（Space）</span></small></button>' +
      '<div class="act-side" id="act-side">' +
      '<button class="btn" data-act="m-bunt">バント</button>' +
      '<button class="btn" data-act="m-steal">盗塁<small id="steal-p">走者なし</small></button>' +
      '<button class="btn" data-act="m-time" id="time-btn">タイム<small>代打</small></button></div></div>' +
      '<div class="bt-quick" id="bt-quick" hidden></div>' +
      '<div class="sb" id="sb"></div></div>' +
      '<div class="mg-side"><div class="panel batter-card" id="batter"></div><div class="panel" id="tk-panel" hidden></div>' +
      '<div class="panel"><h3 id="pitch-hist-h">投球履歴</h3><div class="log" id="pitch-hist"></div></div><div class="panel"><h3>実況</h3><div class="log" id="log"></div></div>' +
      '<div class="row"><button class="btn small" data-act="m-lineup">オーダー表</button></div>' +
      '<details class="howto"><summary>あそびかた</summary><p class="muted" style="font-size:12px;margin:6px 0 0">投手が投げたボールがホームベース上に届く瞬間に<span class="nb">「打つ」</span>。<span class="nb">ボールの影</span>で高さが分かります（<span class="nb">ストライクゾーンの枠</span>は<span class="nb">INFO→設定</span>で表示できます）。振らなければ見送り。<span class="nb">ミートが高いほど</span><span class="nb">タイミングの許容幅</span>が広くなります。盗塁は投球前に押すと、次の投球で走者がスタートします。</p></details></div></div>';
  };
  AFTER.match = function () {
    var m = S.match;
    if (!m) { go('home'); return; }
    var cv = document.getElementById('bat-cv');
    UI.fv = new BB.View3D(cv);
    UI.fv.showZone = false;   // ストライクゾーンは表示しない
    UI.mc = { busy: false, skip: false, state: 'idle', input: null, tArrive: 0, token: {} };
    setupView();
    updateMatchUI();
    BB.Audio.playBgm(matchBgm());
    planBgm();
    if (m.finished) { matchEnded(); return; }
    if (BB.battingSide(m) === 'them') runDefense(); else pitchLoop();
  };
  function alive(tok) { return UI.screen === 'match' && UI.mc && UI.mc.token === tok && UI.fv && S && S.match; }
  // 守備側の投手の利き手を、投球前から絵に反映する（左投手が一瞬右投手で出るのを防ぐ）
  function syncPitcherHand() {
    var m = S && S.match, v = UI.fv; if (!m || !v) return;
    var side = BB.battingSide(m) === 'us' ? 'them' : 'us', pp = BB.playerById(m, side, m[side].pitcher);
    if (pp) v.pitcherLefty = pp.throws === 'L';
  }
  UI.syncPitcherHand = syncPitcherHand;
  function setupView() {
    var m = S.match, v = UI.fv; if (!v) return;
    var mine = BB.battingSide(m) === 'us';
    v.fieldPal = mine ? BB.PAL_THEM : BB.PAL_US; v.batPal = mine ? BB.PAL_US : BB.PAL_THEM;
    v.fieldTeam = mine ? 'them' : 'us'; v.batTeam = mine ? 'us' : 'them';
    v.resetFielders(true); v.batPose = 'stance'; v.pitcherPose = 'set'; v.ball = null;
    v.hideBatter = m.finished || !mine;   // 相手の攻撃（守備）のあいだは、相手打者の絵を出さない（チェンジの表示中に一瞬映るのを防ぐ）
    syncPitcherHand();
    if (!m.finished) v.batHand = BB.currentBatter(m).bats === '左' ? '左' : (BB.currentBatter(m).bats === '両' ? (BB.battingSide(m) === 'us' ? '左' : '右') : '右');
    var fb = document.getElementById('fieldbox'); if (fb) fb.classList.toggle('lefty', v.batHand === '左' && !m.finished);
  }
  function abbr(name) { return name.charAt(0); }   // 試合中の得点板のチーム名は、頭文字1文字だけ（同じ頭文字でも2文字にしない）
  function lineScoreHtml(m) {
    var n = Math.max(9, m.line.us.length);
    var top = m.usHome ? 'them' : 'us', bot = m.usHome ? 'us' : 'them';
    function row(side) {
      var name = side === 'us' ? m.us.name : m.them.name;
      var cells = '';
      for (var i = 0; i < n; i++) {
        var v = m.line[side][i];
        var cur = !m.finished && i === m.inning - 1 && BB.battingSide(m) === side;
        cells += '<td class="' + (cur ? 'cur' : '') + '">' + (v == null ? '' : v) + '</td>';
      }
      return '<tr><td class="tn">' + esc(name) + '</td>' + cells + '<td class="tot">' + m.R[side] + '</td><td>' + m.H[side] + '</td><td>' + m.E[side] + '</td></tr>';
    }
    var head = '<tr><th></th>'; for (var i = 1; i <= n; i++) head += '<th>' + i + '</th>'; head += '<th>R</th><th>H</th><th>E</th></tr>';
    return '<table>' + head + row(top) + row(bot) + '</table>';
  }
  function lamps(n, max, cls) { var s = '<span class="lamp ' + cls + '">'; for (var i = 0; i < max; i++) s += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return s + '</span>'; }
  function diamondSvg(bases) {
    // 走者がいる塁には、走力のランクと数値を小さく添える
    function spd() { return ''; } // 塁上の走者の走力は、この小さな塁表示には書かない（投球前に各塁のあたりに大きく出す）
    function spdOld(x, y, r, anchor) { if (!r) return ''; var v = r.speed || 0, k = BB.rank(v); return '<text x="' + x + '" y="' + y + '" font-size="7" font-weight="700" text-anchor="' + anchor + '" fill="#fff">' + k + v + '</text>'; }
    function sq(x, y, on) { return '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12" rx="1.5" transform="rotate(45 ' + x + ' ' + y + ')" fill="' + (on ? '#ffd23a' : 'rgba(255,255,255,.08)') + '" stroke="' + (on ? '#ffd23a' : 'rgba(255,255,255,.6)') + '" stroke-width="1.5"/>'; }
    return '<svg width="58" height="44" viewBox="0 0 58 44" aria-label="塁状況"><path d="M29 40 L49 22 L29 4 L9 22 Z" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1"/>' + sq(47, 22, !!bases[0]) + sq(29, 7, !!bases[1]) + sq(11, 22, !!bases[2]) + '<rect x="25.5" y="35.5" width="7" height="7" transform="rotate(45 29 39)" fill="#fff"/>' + spd(56, 34, bases[0], 'end') + spd(39, 9, bases[1], 'start') + spd(2, 34, bases[2], 'start') + '</svg>';
  }
  function compactStats(b) {
    return '<div class="cstats"><span>弾道<b class="traj">' + b.traj + '</b></span>' + BB.STAT_KEYS.map(function (k) { var r = BB.rank(b[k]); return '<span>' + BB.STAT_LABEL[k].replace('守備力', '守備') + '<b class="rk rk-' + r + '">' + r + '</b><i class="num">' + b[k] + '</i></span>'; }).join('') + '</div>';
  }
  // バックスクリーンの電光掲示板に出す得点などは、画面の表示（updateMatchUI）の時点のものにする。
  //   エンジンは打った瞬間に結果（得点）を決めるので、そのまま出すと、ホームランがスタンドに届く前に得点が入ってしまう
  function snapBoard(m) {
    if (!m || !m.R) { UI.boardSnap = null; return; }
    UI.boardSnap = { ref: m, R: { us: m.R.us, them: m.R.them }, H: { us: m.H.us, them: m.H.them }, E: { us: m.E.us, them: m.E.them },
      line: { us: m.line.us.slice(), them: m.line.them.slice() }, inning: m.inning, half: m.half, balls: m.balls, strikes: m.strikes, outs: m.outs, finished: !!m.finished };
  }
  function updateMatchUI() { syncPitcherHand(); snapBoard(S && S.match);
    var m = S.match; if (!m || !document.getElementById('sb')) return;
    document.getElementById('sb').innerHTML = (m.tokkun ? '<div class="muted pixel" style="font-size:13px;padding:2px 4px">アウトになるまで打ち続けます</div>' : '<div class="muted pixel" style="font-size:12px;padding:0 4px 4px">' + esc(m.label) + '　vs ' + esc(m.them.name) + '</div>' + lineScoreHtml(m));
    var half = m.inning + (m.half === 'top' ? '表' : '裏');
    var top = m.usHome ? 'them' : 'us', bot = m.usHome ? 'us' : 'them';
    var nameOf = function (s) { return s === 'us' ? m.us.name : m.them.name; };
    var lampRow = function (lbl, n, max, cls) { var t = '<div class="lr"><b>' + lbl + '</b>'; for (var i = 0; i < max; i++) t += '<i class="' + (i < n ? cls : '') + '"></i>'; return t + '</div>'; };
    document.getElementById('hud-count').innerHTML =
      (m.tokkun ? '' : '<div class="hp-score"><div class="hp-inn">' + (m.finished ? '終了' : half) + '</div>' +
      '<div class="hp-team' + (!m.finished && BB.battingSide(m) === top ? ' now' : '') + '"><span>' + esc(abbr(nameOf(top), nameOf(bot))) + '</span><b>' + m.R[top] + '</b></div>' +
      '<div class="hp-team' + (!m.finished && BB.battingSide(m) === bot ? ' now' : '') + '"><span>' + esc(abbr(nameOf(bot), nameOf(top))) + '</span><b>' + m.R[bot] + '</b></div></div>') +
      '<div class="hp-count">' + lampRow('B', m.balls, 3, 'b') + lampRow('S', m.strikes, 2, 's') + lampRow('O', m.outs, 2, 'o') + '</div>' +
      '<div class="hp-dia">' + diamondSvg(m.bases) + '</div>';
    // 相手の捕手の肩力・守備力・捕球（こちらが攻撃のとき、得点板の上に小さく）
    var hcat = document.getElementById('hud-cat');
    if (hcat) {
      var cp = null;
      if (!m.finished && !m.btest && BB.battingSide(m) === 'us' && (m.bases[0] || m.bases[1] || m.bases[2])) { var ce = m.them.lineup.filter(function (e) { return e.pos === '捕'; })[0]; cp = ce ? BB.playerById(m, 'them', ce.pid) : null; }
      var rkc = function (v) { var k = BB.rank(v); return '<b class="rk rk-' + k + '">' + k + '</b>'; };
      hcat.innerHTML = cp ? '<span class="hc-l">捕手</span>肩' + rkc(cp.arm) + '守' + rkc(cp.field) + '捕' + rkc(cp.catch) : '';
    }
    var bc = document.getElementById('batter'), hb = document.getElementById('hud-batter');
    if (!m.finished) {
      var bs = BB.battingSide(m), b = BB.currentBatter(m), nb = BB.nextBatter(m, 1), nb2 = BB.nextBatter(m, 2);
      // 相手の攻撃中は、いま出ている最新のメッセージの打者を上に出す（次の結果を出すまで、先に進んだ打者は出さない）
      var ov = UI.mc && UI.mc.state === 'defense' && UI.mc.hudB ? UI.mc.hudB : null;
      if (ov) {
        bs = ov.side; // 3アウトで攻守が替わったあとも、メッセージを出している間は相手の打者のまま
        var lu0 = m[bs].lineup, at = function (k) { return BB.playerById(m, bs, lu0[(ov.idx + k) % lu0.length].pid); };
        b = ov.b; nb = at(1); nb2 = at(2);
      }
      var left = m.tokkun ? m[bs].lineup.length - 1 - m.order[bs] : 99; // 特訓：残りの打者の数（最後の打者のあとには次がない）
      var idx = ov ? ov.idx % m[bs].lineup.length : m.order[bs] % m[bs].lineup.length, pos = m[bs].lineup[idx].pos;
      // 打者：打順・守備・学年・名前、弾道、ミート・パワー・走力（ランクと数値）。次の打者も
      var rkv = function (v) { var k = BB.rank(v); return '<b class="rk rk-' + k + '">' + k + '</b><i class="num">' + v + '</i>'; };
      hb.innerHTML = '<div class="hb-top"><span class="hb-no">' + (idx + 1) + '</span><span class="hb-pos">' + pos + '</span>' + (b.grade ? '<span class="hb-gr">' + b.grade + '年</span>' : '') + pn(b) + (b.ht ? '<span class="hb-body">' + bodyTxt(b) + '</span>' : '') + todaySeq(bs, b) + '</div>' +
        '<div class="hb-st"><span>弾道<b class="num">' + b.traj + '</b></span><span>ミート' + rkv(b.meet) + '</span><span>パワー' + rkv(b.power) + '</span><span>走力' + rkv(b.speed) + '</span></div>';
      var rk1 = function (v) { var k = BB.rank(v); return '<b class="rk rk-' + k + '">' + k + '</b>'; };
      var hn = document.getElementById('hud-next');
      if (hn) hn.innerHTML = left < 1 ? '' : '<span class="muted">次</span> ' + esc(nb.name) + '　<span>ミート' + rk1(nb.meet) + '</span><span>パワー' + rk1(nb.power) + '</span><span>走力' + rk1(nb.speed) + '</span>';
      var today = bs === 'us' && m.box[b.id] ? m.box[b.id].seq.join(' ') : '';
      var st = bs === 'us' ? liveStats(b.id, m) : null;
      var cs = st ? BB.calc(st) : null;
      bc.innerHTML = '<div class="row" style="justify-content:space-between"><span class="muted pixel">' + (bs === 'us' ? esc(S.school) + 'の攻撃' : esc(m.them.name) + 'の攻撃') + '</span><span class="gold pixel">' + (idx + 1) + '番 ' + pos + '</span></div>' +
        '<div class="meta">' + (b.throws === 'L' ? '左投' : '右投') + (b.bats === '両' ? '両打' : b.bats + '打') + (cs ? '　通算 ' + f3(cs.avg) + ' ' + st.HR + '本 ' + st.RBI + '打点' : '') + '</div>' +
        (bs === 'us' ? '<div class="today">今日：' + (today || '―') + '</div>' : '') +
        (left < 1 ? '' : '<div class="mini-next">次打者：' + pn(nb) + (left < 2 ? '' : '　<span class="muted">次々：</span>' + pn(nb2)) + '</div>');
    } else {
      var hn0 = document.getElementById('hud-next'); if (hn0) hn0.innerHTML = '';
      hb.innerHTML = '';
      if (m.tokkun) bc.innerHTML = '<div class="bn pixel">特訓終了</div><button class="btn primary" data-act="m-result">PUSH（結果へ）</button>';
      else bc.innerHTML = '<div class="bn pixel">' + (m.winner === 'us' ? '勝利！' : '敗戦') + '</div><div class="pixel" style="font-size:20px">' + m.R.us + ' - ' + m.R.them + '</div><button class="btn primary" data-act="m-result">PUSH（試合結果へ）</button>';
    }
    var tk = document.getElementById('tk-panel'); if (tk) { tk.hidden = !m.tokkun; if (m.tokkun) tk.innerHTML = tokkunPanel(); }
    var bq = document.getElementById('bt-quick'); if (bq) { bq.hidden = !m.btest; if (m.btest) bq.innerHTML = btQuickHtml(m); }   // 打撃テスト：「打つ」のすぐ下に、球速と球種の切り替え
    var log = document.getElementById('log');
    runnerTags();
    log.innerHTML = m.log.slice(-40).reverse().map(function (l) { return '<div class="' + (l.side === 'them' ? 'them' : '') + (l.runs ? ' score' : '') + '">' + clauses(l.t) + '</div>'; }).join('');
    updateButtons();
  }
  // 投球前だけ、塁上の走者の名前と走力を各塁のあたりに大きく出す（投手が投げ始めたら消える）
  // 今日のこの打者の打席結果を全部（ヒットは黄、四死球などは青、凡退はグレー）。こちらの打者だけ
  function todaySeq(side, b) {
    var m = S.match, st = side === 'us' && m && m.box[b.id];
    if (!st || !st.seq || !st.seq.length) return '';
    return '<span class="hb-seq">' + st.seq.map(function (t, i) {
      var rbi = (st.seqR && st.seqR[i]) || (/本$/.test(t) ? 1 : 0);   // 打点付きはオレンジ、打点のないヒット（単打・二塁打・三塁打）は黄色、四死球などは青、凡退はグレー
      var c = rbi > 0 ? 'hr' : /(安|[23])$/.test(t) ? 'h' : /四球|死球|失|野選/.test(t) ? 'w' : 'o';
      return '<i class="hs-' + c + '">' + esc(t) + '</i>';
    }).join('') + '</span>';
  }
  function runnerTags() {
    var el = document.getElementById('rtags'); if (!el) return;
    var m = S && S.match, mc = UI.mc;
    // 投球前から、投手が足を上げて動き始めるまで表示する（動き始めと同時に消える）
    var pose = UI.fv && UI.fv.pitcherPoseNow ? UI.fv.pitcherPoseNow() : 'set';
    if (!m || !mc || m.finished || m.tokkun || BB.battingSide(m) !== 'us' || !(mc.state === 'idle' || mc.state === 'windup') || pose !== 'set') { el.innerHTML = ''; return; }
    var names = ['一塁', '二塁', '三塁'];
    el.innerHTML = [0, 1, 2].map(function (i) {
      var r = m.bases[i]; if (!r) return '';
      var v = r.speed || 0, k = BB.rank(v);
      return '<div class="rtag rtag' + (i + 1) + '"><span class="rt-b">' + names[i] + '</span><b class="rt-n">' + esc(r.name) + '</b><span class="rt-s">走力 <i class="rk rk-' + k + '">' + k + '</i> ' + v + '</span></div>';
    }).join('');
  }
  function updateButtons() {
    var m = S.match, mc = UI.mc; if (!m || !mc) return;
    var mine = !m.finished && BB.battingSide(m) === 'us' && mc.state !== 'defense';
    var acts = document.querySelectorAll('#actions .btn'); if (!acts.length) return;
    var st = mc.state;
    acts[0].disabled = !mine || !(st === 'windup' || st === 'flight' || st === 'idle' || st === 'wait') || !!mc.input;
    var nb = !!m.tokkun && !m.btest;   // 特訓ではバントしない（打撃テストはできる）
    acts[1].hidden = nb;
    var ac = document.getElementById('actions'); if (ac) ac.classList.toggle('tk', !!m.tokkun && !m.btest);
    var as = document.getElementById('act-side'); if (as) as.hidden = !!m.tokkun && !m.btest;
    var bunting = !!(mc.input && mc.input.act === 'bunt');
    acts[1].disabled = nb || !mine || !(st === 'idle' || st === 'windup' || st === 'flight' || st === 'wait');   // バント中も押せる（もう一度押すと取り消し）
    acts[1].innerHTML = bunting ? 'バント中<small>もう一度で取消</small>' : 'バント';
    acts[1].classList.toggle('primary', bunting);
    var canSteal = mine && BB.canSteal(m) && !m.stealDone && (st === 'idle' || st === 'windup' || st === 'wait');
    acts[2].disabled = !canSteal;
    acts[2].classList.toggle('primary', !!m.stealCall);
    var sp = document.getElementById('steal-p');
    if (mine && BB.canSteal(m)) {
      var t = BB.stealTarget(m);
      sp.textContent = m.stealDone ? 'この打席は実行済み' : (m.stealCall ? 'スタート予定（もう一度で取消）' : (t.to === 1 ? '二盗' : '三盗') + (t.double ? '（重盗）' : '') + 'を狙う');
    } else sp.textContent = mine ? '走者なし' : '守備中';
    document.getElementById('steal-flag').hidden = !m.stealCall;
    document.getElementById('skip-btn').hidden = !(st === 'defense');
    var tb = document.getElementById('time-btn');
    if (tb) { tb.disabled = !mine; tb.classList.toggle('primary', !!mc.timeCall); var ts = tb.querySelector('small'); if (ts) ts.textContent = mc.timeCall ? '投球後に停止' : '代打'; }
  }
  // 全角スペースで区切った言葉ごとに、途中で改行されないようにまとめる（改行するなら言葉の切れ目）
  function phr(t) { return String(t).split(/[　 ]+/).filter(Boolean).map(function (w) { return '<span class="nb">' + esc(w) + '</span>'; }).join('<span class="sp"> </span>'); }
  // 実況の文章：読点・句点・全角スペースの区切りごとにまとめ、文字の途中では折り返さない（長い区切りは、まとめて次の行へ送る）
  function clauses(t) { return String(t).replace(/[　]+/g, '　').match(/[^、。！？　：]+[、。！？　：]?|[、。！？　：]/g).map(function (c) { return '<span class="cl">' + esc(c) + '</span>'; }).join(''); }
  function banner(text, cls, ms) {
    var slot = document.getElementById('banner-slot'); if (!slot) return Promise.resolve();
    var el = document.createElement('div'); el.className = 'banner ' + (cls || ''); el.innerHTML = phr(text);
    slot.innerHTML = ''; slot.appendChild(el);
    return BB.swait(ms).then(function () { if (el.parentNode) el.remove(); });
  }
  // 得点が入ったとき：両校名と得点を球場の上に大きく出す
  function scorePop(sc, mul) {
    var m = S.match, slot = document.getElementById('banner-slot'); if (!m || !slot) return Promise.resolve();
    var top = m.usHome ? 'them' : 'us', bot = m.usHome ? 'us' : 'them';
    var nm = function (s) { return s === 'us' ? m.us.name : m.them.name; };
    var el = document.createElement('div'); el.className = 'score-pop';
    el.innerHTML = '<div class="sp-n"><span>' + esc(nm(top)) + '</span><span>' + esc(nm(bot)) + '</span></div><div class="sp-s"><b>' + sc[top] + '</b><i>-</i><b>' + sc[bot] + '</b></div>';
    slot.innerHTML = ''; slot.appendChild(el);
    return BB.swait(1500 * mul).then(function () { if (el.parentNode) el.remove(); });
  }
  BB._scorePop = scorePop;
  // 打席結果のチップ（安打は色付き、凡退はグレー）
  function tkChips(seq) {
    return (seq || []).map(function (t) {
      var c = /本$/.test(t) ? 'hr' : /[23]$/.test(t) ? 'xb' : /安$/.test(t) ? 'h' : /四球|死球|失|野選/.test(t) ? 'w' : 'o';
      return '<span class="tk-r tk-' + c + '">' + esc(t) + '</span>';
    }).join('');
  }
  // 打撃テスト：相手投手（テスト投手／強さ別に生成）と、球種の選択
  function btPitchPanel(m) {
    var bt = m.btest, pl = BB.playerById(m, 'them', m.them.pitcher), pit = pl ? BB.pitOf(pl) : null, sel = bt.pitch || 'ストレート';
    var names = BB.TEST_PITCH_NAMES.concat(BB.SPECIAL_NAMES);   // すべての球種（通常の球種＋特殊変化球）を、どの投手でも試せる
    var spBtn = function (n) { return BB.SPECIAL_PITCHES[n] ? ' style="border-color:#c9a227"' : ''; };
    var gens = [[28, '弱い学校'], [42, '普通'], [54, '強い学校'], [62, '強豪']];
    var info = bt.gen && pit ? '<div class="muted" style="font-size:12px;margin:6px 0"><b>' + esc(pl.name) + '</b>（' + (pl.throws === 'L' ? '左' : '右') + '）最速 ' + pit.v + 'km/h　球種：' + esc(['ストレート'].concat(pit.ps.map(function (x) { return x.t; })).join('・')) + ((pit.sp || []).length ? '　<b style="color:#c9a227">★' + esc(pit.sp.join('・')) + '</b>' : '') + '</div>'
      : '<div class="muted" style="font-size:12px;margin:6px 0">テスト投手（球速は「打つ」の下で変えられます）。特殊変化球4種を投げ分けられます。</div>';
    return '<h3 style="margin-top:10px">相手投手</h3><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn' + (bt.gen ? '' : ' primary') + '" data-act="bt-tester">テスト投手</button>' +
      gens.map(function (g) { return '<button class="btn" data-act="bt-gen" data-v="' + g[0] + '">' + g[1] + 'の投手を生成</button>'; }).join('') + '</div>' + info +
      '<h3 style="margin-top:6px">球種</h3><div class="row" style="gap:6px;flex-wrap:wrap">' + names.map(function (n) { return '<button class="btn' + (sel === n ? ' primary' : '') + '"' + spBtn(n) + ' data-act="bt-pitch" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
  }
  // 打撃テストの現在の球速（選んでいなければ、投手の最速／テスト投手の130km/h）
  function btKmh(m) { var bt = m.btest, pl = BB.playerById(m, 'them', m.them.pitcher), pit = pl ? BB.pitOf(pl) : null; return bt.kmh || (bt.gen && pit ? pit.v : 130); }
  // 打撃テスト：打者の能力（ミート・パワーは10〜200を10刻み、弾道は1〜4）
  function btBatterHtml(m) {
    var b = BB.currentBatter(m), st = function (k, l) { return '<span class="muted" style="font-size:12px">' + l + '</span><button class="btn small" data-act="bt-stat" data-k="' + k + '" data-d="-10">−10</button><b class="num" style="min-width:2.6em;text-align:center">' + b[k] + '</b><button class="btn small" data-act="bt-stat" data-k="' + k + '" data-d="10">＋10</button>'; };
    return '<div class="row" style="gap:5px;align-items:center;justify-content:center;flex-wrap:wrap;margin:2px 0 4px">' + st('meet', 'ミート') + '<span style="width:8px"></span>' + st('power', 'パワー') + '</div>' +
      '<div class="row" style="gap:5px;align-items:center;justify-content:center;flex-wrap:wrap;margin:2px 0 4px"><span class="muted" style="font-size:12px">弾道</span>' + [1, 2, 3, 4].map(function (v) { return '<button class="btn small' + (b.traj === v ? ' primary' : '') + '" data-act="bt-traj" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div>';
  }
  // 打撃テストの操作パネル（「打つ」のすぐ下）：ラベルを左にそろえた、見やすい1枚のカード。球速・球種・コース・打者・相手投手を、ここだけで切り替えられる
  function btQuickHtml(m) {
    var bt = m.btest, b = BB.currentBatter(m), pl = BB.playerById(m, 'them', m.them.pitcher), pit = pl ? BB.pitOf(pl) : null, sel = bt.pitch || 'ストレート';
    var names = BB.TEST_PITCH_NAMES.concat(BB.SPECIAL_NAMES), c = bt.course;
    var btn = function (act, v, label, on, extra) { return '<button class="btn small' + (on ? ' primary' : '') + '" data-act="' + act + '" data-v="' + v + '"' + (extra || '') + '>' + label + '</button>'; };
    var row = function (label, inner, cls) { return '<div class="btq-r"><span class="btq-l">' + label + '</span><div class="btq-c ' + (cls || '') + '">' + inner + '</div></div>'; };
    var stat = function (k, label) {
      return '<div class="btq-r"><span class="btq-l">' + label + '</span><div class="btq-c"><button class="btn small" data-act="bt-stat" data-k="' + k + '" data-d="-10">−10</button><b class="num btq-v" style="min-width:2em">' + b[k] + '</b><button class="btn small" data-act="bt-stat" data-k="' + k + '" data-d="10">＋10</button></div></div>';
    };
    var gens = [[28, '弱'], [42, '普通'], [54, '強'], [62, '強豪']];
    var info = bt.gen && pit ? '<div class="btq-note"><b>' + esc(pl.name) + '</b>（' + (pl.throws === 'L' ? '左' : '右') + '）最速 ' + pit.v + 'km/h　球種：' + esc(['ストレート'].concat(pit.ps.map(function (x) { return x.t; })).join('・')) + '　（球種・コース・球速は、この投手がランダムに投げます）</div>' : '<div class="btq-note">テスト投手（球速は上で変えられます）。特殊変化球4種を投げ分けられます。</div>';
    return '<div class="btq">' + 
      (bt.gen ? '' : row('球速', '<button class="btn small" data-act="bt-speed" data-v="-5">−5</button><button class="btn small" data-act="bt-speed" data-v="-1">−1</button><b class="num btq-v" style="min-width:5em">' + btKmh(m) + 'km/h</b><button class="btn small" data-act="bt-speed" data-v="1">＋1</button><button class="btn small" data-act="bt-speed" data-v="5">＋5</button>')) +
      (bt.gen ? '' : row('球種', names.map(function (n) { return btn('bt-pitch', esc(n), esc(n), sel === n, BB.SPECIAL_PITCHES[n] ? ' style="border-color:#c9a227"' : ''); }).join(''))) +
      (bt.gen ? '' : row('変化球', [0, 1, 2, 3, 4, 5, 6, 7].map(function (L) { return btn('bt-level', L, L ? L : '自動', (bt.level || 0) === L); }).join(''))) +
      (bt.gen ? '' : row('コース', btn('bt-course', 'in', 'イン', c === 'in') + btn('bt-course', 'mid', '真ん中', c === 'mid') + btn('bt-course', 'out', 'アウト', c === 'out') + btn('bt-course', 'inb', 'イン外', c === 'inb') + btn('bt-course', 'outb', 'アウト外', c === 'outb'), 'tight')) +
      (bt.gen ? '' : row('微調整', btn('bt-shift', '-0.1', '◀ 左', false) + '<b class="num btq-v" style="min-width:3.6em">' + ((bt.shift || 0) > 0.001 ? '右' + (bt.shift).toFixed(1) : (bt.shift || 0) < -0.001 ? '左' + (-bt.shift).toFixed(1) : '0') + '</b>' + btn('bt-shift', '0.1', '右 ▶', false) + btn('bt-shift', '0', 'リセット', false), 'tight')) +
      '<div class="btq-2">' + stat('meet', 'ミート') + stat('power', 'パワー') + '</div>' +
      row('弾道', [1, 2, 3, 4].map(function (v) { return btn('bt-traj', v, v, b.traj === v); }).join('') + '<span class="btq-sp"></span>' + btn('bt-bats', '右', '右打ち', (bt.bats || '右') === '右') + btn('bt-bats', '左', '左打ち', bt.bats === '左')) +
      row('投手', btn('bt-tester', '', 'テスト', !bt.gen) + gens.map(function (g) { return btn('bt-gen', g[0], g[1], false); }).join('')) + info + '</div>';
  }
  function tokkunPanel() {
    var m = S.match; if (!m || !m.tokkun) return '';
    if (m.btest) {   // 打撃テスト：結果の集計と終了（球速・球種・コース・打者・投手の切り替えは、「打つ」の下のパネルに集約）
      var st = m.btest.n ? '打席 ' + m.btest.n + '　安打 ' + m.btest.h + '（' + (m.btest.h / m.btest.n).toFixed(3) + '）　本塁打 ' + m.btest.hr : '―';
      return '<h3>打撃テスト</h3><div class="muted" style="font-size:12px;margin-bottom:6px">「打つ」の下のパネルで、球速・球種・コース・打者の能力・相手投手を変えながら、何度でも打てます。</div>' +
        '<div style="font-size:14px;font-weight:700;margin:6px 0">' + st + '</div><button class="btn" data-act="bt-exit">テストを終える</button>';
    }
    var by = BB.byId(S), cur = m.finished ? null : BB.currentBatter(m);
    var rows = m.us.lineup.map(function (e, i) {
      var p = by[e.pid]; if (!p) return '';
      var r = tkChips((m.box[p.id] || {}).seq);
      return '<div class="tk-row' + (cur && cur.id === p.id ? ' now' : '') + '"><span class="tk-n">' + (i + 1) + '</span><span class="tk-nm">' + esc(p.name) + '</span><span class="tk-rs">' + (r || '<span class="muted">―</span>') + '</span></div>';
    }).join('');
    return '<h3>特訓の結果</h3><div class="tk-list">' + rows + '</div>';
  }
  function seForPitch(p) { BB.Audio.se(p === 'ball' ? 'ball' : (p === 'foul' ? 'foul' : 'strike')); }

  // 自軍の攻撃：投球ループ
  function pitchLoop() {
    var mc = UI.mc, tok = mc.token, m = S.match;
    if (!alive(tok) || m.finished || BB.battingSide(m) !== 'us') return;
    if (mc.grace) endGrace();
    BB.fastSkip = false;   // 打撃テストの「結果を飛ばす」を解除
    mc.state = 'idle'; mc.input = null; if (UI.fv && UI.fv.batPose !== 'bunt') UI.fv.batPose = 'stance'; updateMatchUI();
    // 投球中に押したタイム：投球の結果が出たらすぐ（間をあけずに）止める
    if (mc.timeCall && !UI.modalStack.length) { mc.timeCall = false; updateButtons(); openModal(pinchModal); }
    // 相手投手が交代したら、知らせる（そのあと待機画面で、新しい投手の情報を見られる）
    if (m.pchange && !m.pchange.shown) {
      var pcg = m.pchange; pcg.shown = true; save(); BB.Audio.se('click');
      // まず「投手交代」を、ヒット・アウトなどと同じ場所に大きく出し、そのあと新しい投手の情報を知らせる
      (UI.fv ? UI.fv.flash('投手交代', 1100 * speedMul()) : Promise.resolve()).then(function () {
        if (!alive(tok)) return;
        return banner('投手交代　' + String(pcg.name).replace(/ /g, '\u00a0') + '（' + (pcg.throws === 'L' ? '左' : '右') + '）　最速' + pcg.v + 'km/h', '', 1800 * speedMul()).then(function () { if (alive(tok)) pitchLoop(); });
      });
      return;
    }
    // 新しい打者が打席に立つとき（前の打席が終わって次の打者、新しいイニングの先頭打者、代打で交代した打者）は、一度止めて、タップで打席を始める
    if (needWait(m, mc)) { enterWait(tok); return; }
    startReady(tok, m.btest ? 120 : 900 * speedMul());
  }
  function startReady(tok, pause0) {
    var mc = UI.mc;
    var pause = pause0;
    (function waitReady() {
      BB.swait(pause).then(function () {
        if (!alive(tok)) return;
        if (mc.timeCall && !UI.modalStack.length) { mc.timeCall = false; updateButtons(); openModal(pinchModal); }
        if (UI.modalStack.length || document.hidden) { pause = 300; return waitReady(); }
        if (needWait(S.match, mc)) { enterWait(tok); return; }   // 待ち時間のあいだに打者が代わった（代打）：その打者で、もう一度待機画面から
        doPitch(tok);
      });
    })();
  }

  // ---------- 打席に入る前の待機画面（タップ待ち） ----------
  function waitKeyOf(m) { return BB.currentBatter(m).id + ':' + m.order.us + ':' + m.inning + m.half + ':' + ((UI.mc && UI.mc.stealN) || 0) + ':' + (m.pitchChangeN || 0); }   // 打者・打順・イニング・盗塁成功の回数（盗塁で塁上が変わったときも、待機画面を出す）
  function needWait(m, mc) {
    if (!m || m.finished || BB.battingSide(m) !== 'us') return false;   // 特訓も、はじめに相手投手と自分のステータスを出して、1タップで始める
    if (m.pendingPitch && m.pendingInput) return false;   // 再読み込みで、すでに振っていた球の続き
    return mc.waitKey !== waitKeyOf(m);   // 同じ打者の打席中（投球と投球の間）は出さない。打者・打順・イニングが変わったときだけ
  }
  // 相手投手のスタミナのゲージ（待機画面）：投げた球数が増えるほど、左から減る。
  //   疲れ始める球数（BB.fatigueOf の onset）を目安に、残りが約3割になる。残り50%以下で黄、25%以下でオレンジ、10%以下で赤
  function staGaugeHtml(m, pp, pit) {
    var sta = pit.sta == null ? 50 : pit.sta, onset = 50 + 0.6 * sta, pc = (m.oppPC || {})[pp.id] || 0;
    var rem = Math.max(0, Math.min(1, 1 - pc * BB.STA_DRAIN / (onset * 1.4))), col = rem > 0.5 ? '#34d36b' : rem > 0.25 ? '#ffcf33' : rem > 0.1 ? '#ff9a2e' : '#ff4d5a';
    return '<span class="wt-gauge"><span class="wt-gl">スタミナ</span><span class="wt-bar" title="球数 ' + pc + '"><i style="width:' + Math.round(rem * 100) + '%;background:' + col + '"></i></span></span>';
  }
  function pitcherInfoHtml(m) {
    var pp = BB.playerById(m, 'them', m.them.pitcher); if (!pp) return '';
    var pit = BB.pitOf(pp), kinds = pit.ps.map(function (x) { return '<span class="wt-k">' + esc(x.note && /高速|スロー/.test(x.note) ? x.note : x.t) + (x.t === 'ストレート' ? '' : ' <b>' + brkLevel(x.k) + '</b>') + '</span>'; }).join('');
    return '<span class="wt-h"><span class="wt-lb">相手投手</span> <b>' + esc(pp.name) + '</b>（' + (pp.throws === 'L' ? '左' : '右') + '）　最速 <b class="num">' + pit.v + '</b>km/h　制球 ' + rk1(pit.c) + '　スタミナ ' + rk1(pit.sta) + '</span>　' + kinds + (pit.sp || []).map(function (n) { return '<span class="wt-k" style="border-color:#c9a227;color:#c9a227">★' + esc(n) + (BB.SPECIAL_PITCHES[n] && BB.SPECIAL_PITCHES[n].level ? ' <b>' + ((pit.spLv && pit.spLv[n]) || 5) + '</b>' : '') + '</span>'; }).join('') + staGaugeHtml(m, pp, pit);
  }
  // 試合中の通算成績：これまでの通算に、今日の試合ここまでの成績を足したもの（打席ごとに更新される）
  function liveStats(pid, m) {
    var p = S.players.filter(function (x) { return x.id === pid; })[0]; if (!p) return null;
    var st = BB.addStats(BB.addStats(BB.emptyStats(), p.stats), m && !m.finished && m.box && m.box[pid] ? (function (b) { var a = {}; for (var k in b) if (typeof b[k] === 'number' && k !== 'G') a[k] = b[k]; return a; })(m.box[pid]) : {});
    return st;
  }
  function rk1(v) { var k = BB.rank(v); return '<b class="rk rk-' + k + '">' + k + '</b>'; }
  // 待機画面：相手投手のその試合の投球成績と球数、打者の今日の打撃結果と通算成績
  function pitcherGameHtml(m) {
    var pp = BB.playerById(m, 'them', m.them.pitcher); if (!pp) return '';
    var l = (m.oppLine || {})[pp.id] || { o: 0, H: 0, BB: 0, K: 0 }, pc = (m.oppPC || {})[pp.id] || 0, pr = (m.oppPR || {})[pp.id] || 0;
    var inn = Math.floor(l.o / 3) + (l.o % 3 ? ' ' + (l.o % 3) + '/3' : '') ;
    return '<span class="wt-lb">' + esc(pp.name) + '</span>（' + (pp.throws === 'L' ? '左' : '右') + '）　<span class="wt-k">' + inn + '回</span><span class="wt-k">被安打 <b class="num">' + l.H + '</b></span><span class="wt-k">奪三振 <b class="num">' + l.K + '</b></span><span class="wt-k">与四死球 <b class="num">' + l.BB + '</b></span><span class="wt-k">失点 <b class="num">' + pr + '</b></span><span class="wt-k">球数 <b class="num">' + pc + '</b></span>';
  }
  function batterInfoHtml(m) {
    var b = BB.currentBatter(m), rkv = function (v) { var k = BB.rank(v); return '<b class="rk rk-' + k + '">' + k + '</b><i class="num">' + v + '</i>'; };
    var st = liveStats(b.id, m), cs = st && st.PA ? BB.calc(st) : null, today = m.box[b.id] ? m.box[b.id].seq.join(' ') : '';
    var idx = m.order.us % m.us.lineup.length;
    return '<div class="wt-name"><span class="hb-no">' + (idx + 1) + '</span> ' + pn(b) + '<span class="muted">　' + m.us.lineup[idx].pos + (b.grade ? '・' + b.grade + '年' : '') + '　' + (b.bats === '両' ? '両' : b.bats) + '打</span></div>' +
      '<div class="wt-st"><span>弾道<b class="num">' + b.traj + '</b></span><span>ミート' + rkv(b.meet) + '</span><span>パワー' + rkv(b.power) + '</span><span>走力' + rkv(b.speed) + '</span></div>' +
      '<div class="wt-rec">' + (cs ? '通算 <b class="num">' + f3(cs.avg) + '</b>（' + st.H + '安打 ' + st.HR + '本 ' + st.RBI + '打点）' : '通算 ―') + '　今日 ' + esc(today || '―') + '</div>';
  }
  // 相手投手の名前が長いとき：名前〜スタミナの行（.wt-h）が2行にならないよう、横幅に収まるまで文字を小さく（ギュッと）する
  function fitWaitHead(ov) {
    var top = ov && ov.querySelector('.wt-top'), h = top && top.querySelector('.wt-h'); if (!h) return;
    h.style.fontSize = '';
    var k = 1; while (h.scrollWidth > h.clientWidth + 1 && k > 0.5) { k -= 0.04; h.style.fontSize = k + 'em'; }   // 横幅に収まらない（はみ出す）間、少しずつ小さく
  }
  function renderWait() {
    var m = S.match, fb = document.getElementById('fieldbox'); if (!m || !fb) return;
    var mc0 = UI.mc, ov = document.getElementById('wait-ov');
    if (!ov) { ov = document.createElement('div'); ov.id = 'wait-ov'; ov.className = 'wait-ov'; fb.appendChild(ov); }
    ov.innerHTML = '<div class="wt-top">' + pitcherInfoHtml(m) + '</div><div class="wt-bot">' + batterInfoHtml(m) + '<div class="wt-tap">' + (mc0 && mc0.waitReason === 'steal' ? '▼ タップして再開' : '▼ タップして打席開始') + '</div></div>';
    fitWaitHead(ov);
  }
  function enterWait(tok) {
    var mc = UI.mc, m = S.match; if (!mc || !m) return;
    mc.state = 'wait'; mc.waitDone = false; mc.waitTok = tok; mc.waitKeyPending = waitKeyOf(m);
    renderWait(); updateButtons(); setupView();
  }
  function startFromWait() {
    var mc = UI.mc, m = S && S.match; if (!mc || mc.state !== 'wait' || mc.waitDone || !m) return false;
    mc.waitDone = true;   // タップ1回につき、打席開始は1回だけ（連打しても重複しない）
    mc.waitKey = waitKeyOf(m); mc.waitReason = null; mc.state = 'idle';
    var ov = document.getElementById('wait-ov'); if (ov) ov.remove();
    var tok = mc.waitTok; updateButtons();
    if (alive(tok)) startReady(tok, 250 * speedMul());
    return true;
  }
  function doPitch(tok) {
    var mc = UI.mc, m = S.match, v = UI.fv;
    // 投げた球は保存しておく。投球中に再読み込みしても、球種やコースを引き直せない（同じ球をもう一度投げる）
    var resumed = !!(m.pendingPitch && m.pendingInput); // 再読み込み前にすでに振っていた：その入力で続ける
    var pitch = m.pendingPitch || BB.genPitch(m);
    m.pendingPitch = pitch; if (!resumed) { m.pendingInput = null; save(); }
    mc.pitch = pitch;
    if (resumed) mc.input = m.pendingInput; mc.state = 'windup'; mc.input = mc.input || null; updateButtons();
    setTimeout(function () { if (alive(tok)) runnerTags(); }, 900 - 170 + 15); // 投手が足を上げた（動き始めた）ところで走者の表示を消す
    document.getElementById('pitchinfo').textContent = '';
    v.throwPitch(pitch, function (tArr) {
      mc.tArrive = tArr; mc.state = 'flight'; updateButtons();
      if (resumed && mc.input) { // 振っていた分のスイング動作を、保存した到達からのずれで再生する
        var ri = mc.input, wait = ri.err <= -9000 ? 0 : Math.max(0, tArr + ri.err - BB.TAP_SHIFT_MS - performance.now());
        if (ri.act === 'bunt') UI.fv.bunt(true);
        else setTimeout(function () { if (alive(tok)) { UI.fv.swing(); if (ri.pre && (ri.pre.r === 'inplay' || ri.pre.r === 'foul')) UI.fv.contact(); } }, wait);
      }
    }, 900).then(function () {
      if (!alive(tok)) return;
      if (mc.grace) confirmSwing();   // 猶予が残っていても、確定させてから結果を出す（二重に判定しない）
      mc.state = 'resolving'; updateButtons();
      var input = mc.input || { act: 'take' };
      if (input.act === 'bunt') { if (!resumed && input.t != null && mc.tArrive) input.lead = mc.tArrive - input.t; delete input.t; }   // バントの構えを取ってから球が届くまで（ms）：遅いほどセーフティバントが成功しやすい。再読み込み後は測れないので補正なし
      var batterId = BB.currentBatter(m).id;
      m.pendingPitch = null; m.pendingInput = null;
      BB.Audio.kmh = pitch.kmh;   // この投球の球速：捕球音・打球音が球速に合わせて少し変わる
      var evs = BB.userPitch(m, pitch, input);
      save(); // バットに当たった（結果が決まった）瞬間に保存する。再読み込みでその打席をやり直せないように
      if (input.act === 'bunt') v.bunt(false);
      var e0x = evs[0] || {};
      if (!(e0x.type === 'play' && e0x.ball) && !(e0x.type === 'pitch' && e0x.ball)) v.releaseSwing();
      // 球種・球速は投球後に確定表示
      document.getElementById('pitchinfo').textContent = pitch.type + ' ' + pitch.kmh + 'km/h';
      if (mc.histBatter !== batterId) { mc.hist = []; mc.histBatter = batterId; mc.histName = (BB.playerById(m, 'us', batterId) || {}).name || ''; }
      var e0 = evs[0] || {};
      var res = e0.type === 'pitch' ? e0.text : (e0.type === 'steal' ? (e0.swing ? '空振り・' : '') + (e0.success ? '盗塁成功' : '盗塁死') : (e0.short || e0.text || ''));
      mc.hist.push({ t: pitch.type, kmh: pitch.kmh, res: res, act: input.act, zone: pitch.inZone });
      renderPitchHist();
      return playEvents(evs, speedMul(), tok).then(function () { if (alive(tok)) afterEvents(evs, tok); });
    }).catch(function (e) { console.error(e); });
  }
  function renderPitchHist() {
    var el = document.getElementById('pitch-hist'); if (!el) return;
    var h = (UI.mc && UI.mc.hist) || [];
    var hd = document.getElementById('pitch-hist-h'); if (hd) hd.textContent = '投球履歴' + (UI.mc && UI.mc.histName ? '（' + UI.mc.histName + 'の打席）' : '');
    el.innerHTML = h.length ? h.map(function (x, i) { return '<div><span class="muted">' + (i + 1) + '球目</span> <b>' + esc(x.t) + '</b> <span class="num">' + x.kmh + 'km/h</span> <span class="muted">' + (x.zone ? 'ゾーン' : 'ボール球') + '</span> ' + esc(x.res) + '</div>'; }).join('') : '<div class="muted">この打席の投球はまだありません</div>';
  }
  function playEvents(evs, mul, tok) {
    var chain = Promise.resolve();
    evs.forEach(function (e) { chain = chain.then(function () { if (alive(tok)) return animateEvent(e, mul); }); });
    return chain;
  }
  function resultLabel(ev) {
    // バント：成功なら「バント成功」、失敗なら「バント失敗」（エラーで出塁したときは「エラー」）
    if (ev.kind === 'bunt' || ev.bunt || (ev.kind === 'k' && /バント/.test(ev.text || ''))) {
      if (ev.safety) return ev.safeBunt ? 'セーフティバント成功' : 'セーフティバント失敗';   // 走者なし・2アウトのバントは、成功・失敗だけを出す
      if (ev.safeBunt) return ev.safeAll ? 'バント成功\n（オールセーフ）' : 'セーフティバント成功'; // 一塁セーフ（走者あり＝オールセーフ、走者なし＝セーフティバント成功）
      if (/失$/.test(ev.short || '') && ev.error) return 'エラー';
      return (ev.hitType || /犠打/.test(ev.short || '')) ? 'バント成功' : 'バント失敗';
    }
    if (ev.hr) return 'ホームラン';
    var runnerOut = ev.hitType && ev.outRunners && ev.outRunners.length ? '\nランナータッチアウト' : ''; // ヒットのあとにランナーがアウトになった
    if (ev.hitType === '3B') return 'スリーベース' + runnerOut;
    if (ev.hitType === '2B') return 'ツーベース' + runnerOut;
    if (ev.hitType) return 'ヒット' + runnerOut;
    if (ev.kind === 'walk') return ev.short === '死球' ? 'デッドボール' : 'フォアボール';
    if (ev.kind === 'k') return '三振';
    if (/失/.test(ev.short || '')) return 'エラー';
    if (ev.fc || /野選/.test(ev.short || '')) return '野選\n（オールセーフ）';
    if (/犠/.test(ev.short || '')) return /飛/.test(ev.short) ? '犠牲フライ' : '送りバント';
    var oa = ev.outsAdd != null ? ev.outsAdd : ev.outsAfter - ev.outsBefore;
    // 外野フライ・ライナーで、飛び出した走者が戻れずアウトになったときは、ダブルプレーではなく「アウト」と、その下の行に「ランナーも飛び出してアウト」
    if (oa >= 2 && (ev.kind === 'fly' || ev.kind === 'line' || ev.kind === 'pop') && ev.outRunners && ev.outRunners.length) return 'アウト\nランナーも飛び出してアウト';
    // 無死・一死で三塁に走者がいて、内野ゴロでホームに送球して三塁走者がアウトになったときは、「アウト」の下の行に「本塁封殺」
    if (ev.kind === 'ground' && oa === 1 && /ホームに送球して三塁走者タッチアウト/.test(ev.text || '')) return 'アウト\n本塁封殺';
    if (oa >= 2) return 'ダブルプレー';
    if (oa > 0) return 'アウト';
    return '';
  }
  function animateEvent(ev, mul) {
    var v = UI.fv; if (!v || !ev) return Promise.resolve();
    if (ev.type === 'pitch') {
      seForPitch(ev.pitch);
      var p = ev.ball ? v.hitBall(ev.ball, null, mul * 0.6) : Promise.resolve();
      return p.then(function () { v.ball = null; updateMatchUI(); return v.flash(ev.pitch === 'ball' ? 'ボール' : (ev.pitch === 'foul' ? 'ファウル' : (ev.pitch === 'swing' ? '空振り' : 'ストライク')), (UI.mc && UI.mc.timeCall ? 220 : 700) * mul); }); // タイムを押してあるときは、結果の表示を短くしてすぐ止める
    }
    if (ev.type === 'wp') {   // ワイルドピッチ：走者が進む。盗塁成功と同じく、このあと待機画面（タップで再開）を出す
      BB.Audio.se(ev.runs ? 'score' : 'up');
      if (ev.side === 'us' && UI.mc) { UI.mc.stealN = (UI.mc.stealN || 0) + 1; UI.mc.waitReason = 'steal'; }
      updateMatchUI();
      v.flash('ワイルドピッチ', 900 * mul);
      var wpw = BB.swait(900 * mul);
      return ev.runs && ev.score && S.match && !S.match.tokkun ? wpw.then(function () { return scorePop(ev.score, mul); }) : wpw;
    }
    if (ev.type === 'steal') {
      if (ev.success) BB.Audio.seV1('up'); else BB.Audio.se('out');   // 盗塁成功の音は ver.1.0 のもの
      if (ev.success && ev.side === 'us' && UI.mc) { UI.mc.stealN = (UI.mc.stealN || 0) + 1; UI.mc.waitReason = 'steal'; }   // 盗塁成功：塁上の状況が変わったので、このあと待機画面（タップで再開）を出す
      updateMatchUI();
      v.flash(ev.success ? '盗塁成功' : '盗塁失敗', 900 * mul);
      return BB.swait(900 * mul);
    }
    if (ev.type === 'play') {
      var pre;
      if (ev.ball) { BB.Audio.se(ev.kind === 'bunt' ? 'foul' : 'hit', { v: ev.ball.v }); pre = v.hitBall(ev.ball, ev.fielder, mul, resultLabel(ev)); }
      else { if (ev.kind === 'k') BB.Audio.se('strike'); if (ev.kind === 'walk') BB.Audio.se('ball'); pre = v.flash(resultLabel(ev), 900 * mul); }
      return pre.then(function () {
        v.ball = null;
        var tkm = S.match && S.match.tokkun;
        if (tkm) { if ((ev.outsAdd != null ? ev.outsAdd : 0) > 0) BB.Audio.se('out'); }
        else if (ev.hr) BB.Audio.se('hr', { v: ev.ball && ev.ball.v });
        else if (ev.runs) BB.Audio.se(ev.side === 'us' ? 'score' : 'out');
        else if (ev.hitType && ev.side === 'us') BB.Audio.se('cheer');
        else if ((ev.outsAdd != null ? ev.outsAdd : ev.outsAfter - ev.outsBefore) > 0) BB.Audio.se('out');
        if (S.match && !S.match.finished && !S.match.btest && UI.mc && UI.mc.state !== 'defense') setupView();   // 次の打者の表示に切り替わるのと同時に、打席の絵・左右も次の打者に合わせる（前の打者の打席に人が残らないように）
        updateMatchUI();
        // 打球の説明文（帯）は出さない。結果は画面の文字（ヒット・アウトなど）と記録で分かる
        var wait = BB.swait((ev.hr ? 700 : 350) * mul);
        if (ev.cycle) return wait.then(function () { BB.Audio.se('hr'); return banner('サイクルヒット達成！', 'hr', 2300 * mul); });
        if (ev.runs && ev.score && S.match && !S.match.tokkun) return wait.then(function () { return scorePop(ev.score, mul); });
        return wait;
      });
    }
    return Promise.resolve();
  }
  function afterEvents(evs, tok) {
    var m = S.match; if (!m || !alive(tok)) return;
    if (m.btest) evs.forEach(function (e) {
      if (!e || e.early == null) return;
      m.btest.last = e.early ? '早い' : '遅い'; m.btest.lastMs = e.errMs != null ? Math.round(Math.abs(e.errMs)) : null;
      var fb = document.getElementById('fieldbox'); if (!fb) return;   // 打撃テスト：直前の振りが、ちょうどよりどれだけ早い／遅いかを、打者側の足元に小さく表示（左打者は左右逆）
      var el = document.getElementById('bt-dev'); if (!el) { el = document.createElement('div'); el.id = 'bt-dev'; el.className = 'bt-dev'; fb.appendChild(el); }
      var pp = UI.mc && UI.mc.pitch, uu = pp ? (pp.cx != null ? pp.cx : pp.zx) * (pp.inSide || (BB.currentBatter(m).bats === '左' ? 1 : -1)) : null;   // コース：内角＋／外角−（1.00がストライクゾーンの端）
      el.textContent = m.btest.last + (m.btest.lastMs != null ? ' ' + m.btest.lastMs + 'ms' : '') + (uu != null && isFinite(uu) ? '／' + (uu >= 0 ? '内' : '外') + Math.abs(uu).toFixed(2) : '');
    });   // 打撃テスト：直前の振りが、ちょうどより早いか遅いか
    if (m.btest) evs.forEach(function (e) { if (e && e.type === 'play') { m.btest.n++; if (e.hitType) m.btest.h++; if (e.hr) m.btest.hr++; } });   // 打撃テストの集計
    save();
    var v = UI.fv;
    v.resetFielders(true); v.ball = null;
    if (m.finished) { updateMatchUI(); return matchEnded(); }
    var changed = evs.some(function (e) { return e && e.change; });
    setupView(); updateMatchUI();
    if (changed) {
      var mine = BB.battingSide(m) === 'us';
      return banner('チェンジ　' + m.inning + '回' + (m.half === 'top' ? '表' : '裏') + (mine ? '　攻撃' : '　守備'), '', 1000 * speedMul()).then(function () {
        if (!alive(tok)) return;
        if (mine) pitchLoop(); else runDefense();
      });
    }
    pitchLoop();
  }
  // 入力（pointerdownで受け付けてタイミングの遅延を減らす）
  // スイング（バント）を押した時点で、そのタイミングと当たりの判定を保存する（再読み込みで打ち直せない）
  function keepInput(m, mc) { if (m.pendingPitch && mc.input) { m.pendingInput = mc.input; save(); } }
  function matchInput(act) {
    var m = S && S.match, mc = UI.mc; if (!m || !mc || m.finished || BB.battingSide(m) !== 'us') return;
    BB.Audio.init();
    var now = performance.now();
    if (mc.state === 'wait' && act === 'swing') { startFromWait(); return; }   // 待機画面では「打つ」はスイングではなく、打席開始のタップ
    if (act === 'steal') {
      if ((mc.state === 'idle' || mc.state === 'windup' || mc.state === 'wait') && BB.canSteal(m) && !m.stealDone) { m.stealCall = !m.stealCall; BB.Audio.se('click'); updateButtons(); }
      return;
    }
    // スイングのやり直し：スイングの直後は、短い猶予のあいだ画面（投球）を止める。猶予のあいだにもう一度タップすると、そのスイングを取り消す（そのあと、あらためてスイングできる）
    if (mc.grace && act === 'swing') return;   // 振り終わりの間は、次のスイングを受け付けない（球がまだ来ていなければ、このあと構えに戻る）
    if (act === 'bunt' && mc.input && mc.input.act === 'bunt') {   // バントの取り消し：普通の構えに戻り、打つ・バントがもう一度できる
      mc.input = null; m.pendingInput = null; UI.fv.bunt(false); BB.Audio.se('click'); updateButtons(); save(); return;
    }
    if (mc.input) return; // 1球につき1回
    if (act === 'bunt') {
      if (m.tokkun && !m.btest) return;
      if (mc.state === 'idle' || mc.state === 'windup' || mc.state === 'flight' || mc.state === 'wait') { mc.input = { act: 'bunt', t: now }; UI.fv.bunt(true); BB.Audio.se('click'); updateButtons(); keepInput(m, mc); }
      return;
    }
    if (act === 'swing') {
      // スイングはいつでもできる。1球につき1回で、振ったらその球が終わるまで振り終わりの形で止まる
      if (mc.state === 'flight') {
        // 振った瞬間に当たったかを決める。当たれば打者が振り抜きの形になるのと同時に、ボールはその場所から飛び出す
        var inp = { act: 'swing', err: now - mc.tArrive + BB.TAP_SHIFT_MS };   // 打者はホームベースより前に立つので、ボールが本塁に届くより前（約0.065秒前）がちょうどのタイミング
        inp.pre = BB.swingOutcome(m, BB.currentBatter(m), mc.pitch, inp.err);
        mc.input = inp; UI.fv.swing();
        if (inp.pre && (inp.pre.r === 'inplay' || inp.pre.r === 'foul')) { UI.fv.contact(); updateButtons(); keepInput(m, mc); }   // バットに当たったときは止めずに、その瞬間に打球を飛ばす
        else { beginGrace(false); updateButtons(); }   // 空振り・見送りになるスイング：画面は止めない。猶予のあいだ（球が届くまで）にもう一度タップすれば取り消せる
      }
      else if (mc.state === 'windup' || mc.state === 'idle') {
        if (performance.now() - (BB.lastSkip || -1e9) < 700) return; // 連打で待ち時間を飛ばした直後の押しっぱなしは空振りにしない
        mc.input = { act: 'swing', err: -9999 }; UI.fv.swing(); beginGrace(false); updateButtons();
      }
    }
  }
  // ---------- スイングのやり直し（誤タップの救済） ----------
  BB.TAP_SHIFT_MS = 65;   // タップの時刻を判定に使うとき、この分だけ遅れたものとして扱う（＝ちょうどのタイミングが、ボールが本塁に届く約0.065秒前になる）
  BB.SWING_RESET_GAP_MS = 300;   // 振り終わってから構えに戻るまでの間（この間に球が届けば、振ったことになる）
  BB.SWING_GRACE_MS = 400;   // 猶予時間（約0.3〜0.5秒）
  function beginGrace(freeze, ms) {
    var mc = UI.mc, m = S.match; if (!mc) return;
    mc.grace = { freeze: !!freeze, tok: mc.token, at: performance.now() };
    if (freeze && UI.fv) UI.fv.pauseStart();
    mc.grace.timer = setTimeout(function () { graceEnd(); }, ms || BB.SWING_GRACE_MS);
  }
  // 振り終わり：球がまだ届いていなければ、構えに戻って、もう一度振れる状態にする。届いていれば、このスイングを確定する
  function graceEnd() {
    var mc = UI.mc, m = S && S.match; if (!mc || !mc.grace || !m) return;
    var inp = mc.input, early = inp && !(inp.pre && (inp.pre.r === 'inplay' || inp.pre.r === 'foul')) && inp.act === 'swing' && (mc.state === 'windup' || mc.state === 'idle' || (mc.state === 'flight' && performance.now() < mc.tArrive));
    // 振り終わってから構えに戻るまで、少し間をあける。その間に球が届いたら、振ったことになる（空振りのストライク）
    if (early && !mc.grace.ext) { mc.grace.ext = true; mc.grace.timer = setTimeout(graceEnd, BB.SWING_RESET_GAP_MS); return; }
    if (early) cancelSwing(); else confirmSwing();
  }
  function endGrace() {
    var mc = UI.mc; if (!mc || !mc.grace) return 0;
    clearTimeout(mc.grace.timer);
    var d = mc.grace.freeze && UI.fv ? UI.fv.pauseEnd() : 0;   // 止めていた時間
    if (d) mc.tArrive += d;                                  // ボールの到達時刻も、止めたぶんだけ後ろへ（投球のタイミングはそのまま）
    mc.grace = null;
    var ig = document.getElementById('pitchinfo'); if (ig && ig.textContent === 'もう一度タップでやり直し') ig.textContent = '';
    return d;
  }
  // 猶予が過ぎた：スイングを確定（判定に使うのは、最終的に確定したスイングだけ）
  function confirmSwing() {
    var mc = UI.mc, m = S && S.match; if (!mc || !mc.grace || !m) return;
    var tok = mc.grace.tok; if (!alive(tok)) { mc.grace = null; return; }
    var inp = mc.input; endGrace();
    if (!inp) return;
    if (inp.pre && (inp.pre.r === 'inplay' || inp.pre.r === 'foul')) UI.fv.contact();
    updateButtons(); keepInput(m, mc);
  }
  function cancelSwing() {
    var mc = UI.mc, m = S && S.match; if (!mc || !mc.grace) return;
    endGrace(); mc.input = null; if (m) { m.pendingInput = null; }
    if (UI.fv) UI.fv.cancelSwing();
    updateButtons();
  }
  BB.matchInput = matchInput;

  // 相手の攻撃：実況のみで進行
  // 相手の攻撃：画面をタッチするごとに1局面ずつ進む
  function waitTap(tok) {
    return new Promise(function (res) {
      var box = document.getElementById('jikkyo'), fb = document.getElementById('fieldbox');
      var hint = document.getElementById('tap-hint');
      if (!hint && box) { hint = document.createElement('div'); hint.id = 'tap-hint'; hint.className = 'tap-hint'; hint.textContent = '▼ タッチで次へ'; box.appendChild(hint); }
      else if (hint && box) box.appendChild(hint);
      if (hint) hint.hidden = false;
      function done(e) {
        if (e && e.target && e.target.closest && e.target.closest('button')) return;
        if (e) e.preventDefault();
        cleanup(); res();
      }
      function key(e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cleanup(); res(); } }
      function poll() { if (!alive(tok) || UI.mc.skip) { cleanup(); res(); } }
      var iv = setInterval(poll, 100);
      function cleanup() { clearInterval(iv); if (fb) fb.removeEventListener('pointerdown', done); document.removeEventListener('keydown', key); if (hint) hint.hidden = true; }
      if (fb) fb.addEventListener('pointerdown', done);
      document.addEventListener('keydown', key);
    });
  }
  function runDefense() {
    var m = S.match, mc = UI.mc, tok = mc.token;
    if (!m || m.finished || BB.battingSide(m) !== 'them') return;
    mc.state = 'defense'; mc.skip = false; mc.timeCall = false; updateMatchUI();
    UI.fv.hideBatter = true;
    var box = document.getElementById('jikkyo');
    box.hidden = false;
    box.innerHTML = '<div class="jh pixel">' + m.inning + '回' + (m.half === 'top' ? '表' : '裏') + '　' + esc(m.them.name) + 'の攻撃</div>';
    function line(t, cls) { var d = document.createElement('div'); d.className = cls || ''; d.innerHTML = clauses(t); box.appendChild(d); while (box.children.length > 9) box.removeChild(box.children[1]); }
    function step() {
      if (!alive(tok)) return;
      if (m.finished || BB.battingSide(m) !== 'them') return finishDefense();
      var b = BB.currentBatter(m), idx = m.order.them % m.them.lineup.length;
      mc.hudB = { b: b, idx: idx, side: 'them' };
      var evs = BB.autoPA(m);
      save(); // 結果が決まった時点で保存（表示の途中で再読み込みしてもやり直せない）
      var parts = [];
      evs.forEach(function (e) {
        if (e.type === 'steal') parts.push({ t: e.text, cls: e.success ? '' : 'good' });
        if (e.type === 'play') parts.push({ t: (idx + 1) + '番 ' + b.name + '：' + e.text + (e.runs ? '（' + e.runs + '点）' : ''), cls: e.runs ? 'bad' : (e.outsAfter > e.outsBefore && !e.hitType ? 'good' : '') , runs: e.runs, hr: e.hr });
        if (e.follow && e.follow.type === 'play') parts.push({ t: (idx + 1) + '番 ' + b.name + '：' + e.follow.text, cls: '' });
      });
      var mul = mc.skip ? 0.08 : speedMul();
      var chain = Promise.resolve();
      parts.forEach(function (p) {
        chain = chain.then(function () {
          if (!alive(tok)) return;
          line(p.t, p.cls);
          if (!mc.skip) BB.Audio.se(p.hr ? 'hr' : (p.runs ? 'out' : 'click'));
          updateMatchUI();
          return mc.skip ? BB.wait(900 * mul) : waitTap(tok);
        });
      });
      return chain.then(function () { save(); return step(); });
    }
    function finishDefense() {
      if (!alive(tok)) return;
      return (mc.skip ? BB.wait(100) : waitTap(tok)).then(function () {
        if (!alive(tok)) return;
        box.hidden = true; mc.state = 'idle'; mc.hudB = null;
        setupView(); updateMatchUI();
        if (m.finished) return matchEnded();
        return pitchLoop();   // 相手の攻撃が終わったら、そのまま次の攻撃へ（「攻守交代」の表示は出さない）
      });
    }
    // 相手の攻撃の始まりも自動では進めず、タッチで1人目の結果を出す
    (mc.skip ? BB.wait(100) : waitTap(tok)).then(step);
  }

  function matchEnded() {
    var m = S.match;
    UI.mc.state = 'ended';
    var box = document.getElementById('jikkyo'); if (box) box.hidden = true;
    UI.fv.hideBatter = true;
    updateMatchUI();
    if (m.tokkun) { BB.Audio.se('up'); return banner('特訓終了', '', 1800); }
    BB.Audio.se(m.winner === 'us' ? 'win' : 'lose');
    return banner('試合終了' + (m.cold ? '（コールド）' : '') + '　' + m.R.us + '\u00a0-\u00a0' + m.R.them + '　' + (m.winner === 'us' ? S.school + 'の勝利！' : m.them.name + 'の勝利'), m.winner === 'us' ? 'hr' : '', 2200);
  }

  // ---------- 試合前：対戦相手紹介 ----------
  SCREENS.preview = function () {
    var m = S.match; if (!m) return topbar() + '<div class="panel"><button class="btn" data-act="go-home">ホーム</button></div>';
    var rep = BB.scoutReport(S, m);
    var stars = Math.max(1, Math.min(5, Math.round(((m.them.str || 40) - 25) / 9)));
    var by = {}; m.them.players.forEach(function (p) { by[p.id] = p; });
    var lu = m.them.lineup.map(function (e, i) { var p = by[e.pid]; return '<tr><td>' + (i + 1) + '</td><td>' + e.pos + '</td><td class="l">' + pn(p) + (p.title ? ' <span class="badge tbadge">' + esc(p.title) + '</span>' : '') + '</td><td>' + trajTxt(p.traj) + '</td>' + BB.STAT_KEYS.map(function (k) { return '<td>' + rk(p[k]) + '</td>'; }).join('') + '</tr>'; }).join('');
    return topbar() + '<div class="panel preview' + (rep.ace ? ' ace-match' : '') + '" style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="muted pixel">' + esc(m.label) + '</div>' +
      (rep.ace ? '<div class="ace-banner pixel">' + esc(rep.pitcher.title) + ' 登場！</div>' : '') +
      '<div class="row"><h2 style="font-size:24px">vs ' + esc(m.them.name) + '</h2><span class="muted">' + esc(m.them.pref || '') + '</span><span class="gold">' + '★★★★★'.slice(0, stars) + '<span class="muted">' + '★★★★★'.slice(stars) + '</span></span></div>' +
      '<div class="scout">' + rep.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' +
      '<div class="row" style="align-items:stretch"><div class="panel" style="flex:1 1 260px"><h3>先発投手　' + pn(rep.pitcher) + '</h3>' + pitchCard(rep.pit).replace('<dl class="kv">', '<dl class="kv"><dt>投打</dt><dd><b>' + (rep.pitcher && rep.pitcher.throws === 'L' ? '左' : '右') + '投' + (rep.pitcher && rep.pitcher.bats === '両' ? '両' : ((rep.pitcher && rep.pitcher.bats) || '右')) + '打</b></dd>') + '</div>' +
      '<div class="panel" style="flex:2 1 360px;min-width:0"><h3>スタメン</h3><div class="tbl-wrap"><table class="t"><tr><th>打順</th><th>守</th><th class="l">選手名</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th>肩力</th><th>守備力</th><th>捕球</th></tr>' + lu + '</table></div></div></div>' +
      '<div class="row fit1"><button class="btn primary" data-act="start-match">試合開始</button><button class="btn" data-act="go-order">オーダー変更</button>' + (m.kind === 'pref' || m.kind === 'nat' || m.kind === 'world' || m.kind === 'space' ? '<button class="btn" data-act="go-bracket" data-stage="' + m.kind + '">トーナメント表</button>' : '') + '</div></div>';
  };

  // ---------- 試合結果 ----------
  SCREENS.result = function (p) {
    var res = p.res, rec = res.rec;
    if (rec.kind === 'practice') {
      var byT = BB.byId(S);
      var rowsT = rec.box.map(function (b, i) { var pl = byT[b.pid] || { id: b.pid, name: b.name }; return '<div class="tk-row tk-big"><span class="tk-n">' + (i + 1) + '</span><span class="tk-nm">' + pn(pl) + '</span><span class="tk-rs">' + (tkChips(b.seq) || '<span class="muted">―</span>') + '</span></div>'; }).join('');
      return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:12px"><h2 style="font-size:26px">特訓終了</h2><h3>打席の結果</h3><div class="tk-list" style="max-height:none">' + rowsT + '</div><div class="row"><button class="btn primary" data-act="go-growth">PUSH（成長結果へ）</button></div></div>';
    }
    var win = rec.result === '勝';
    var n = Math.max(9, rec.line.us.length);
    var top = rec.usHome ? 'them' : 'us', bot = rec.usHome ? 'us' : 'them';
    function row(side) {
      var cells = ''; for (var i = 0; i < n; i++) { var v = rec.line[side][i]; cells += '<td>' + (v == null ? '' : v) + '</td>'; }
      return '<tr><td class="tn">' + esc(side === 'us' ? S.school : rec.opp) + '</td>' + cells + '<td class="tot">' + rec[side] + '</td><td>' + rec.H[side] + '</td><td>' + rec.E[side] + '</td></tr>';
    }
    var head = '<tr><th></th>'; for (var i = 1; i <= n; i++) head += '<th>' + i + '</th>'; head += '<th>R</th><th>H</th><th>E</th></tr>';
    var by = BB.byId(S);
    var box = '<table class="t"><tr><th>打順</th><th>守</th><th class="l">選手名</th><th>打席</th><th>打数</th><th>安打</th><th>打点</th><th>得点</th><th>本塁打</th><th>四死球</th><th>三振</th><th>盗塁</th><th class="l">打席結果</th></tr>' +
      rec.box.map(function (b, i) { var pl = by[b.pid] || { id: b.pid, name: b.name }; return '<tr><td class="gold">' + (i + 1) + '</td><td>' + b.pos + '</td><td class="l">' + pn(pl) + '</td><td>' + (b.PA != null ? b.PA : '-') + '</td><td>' + b.AB + '</td><td class="gold">' + b.H + '</td><td class="gold">' + b.RBI + '</td><td>' + b.R + '</td><td>' + b.HR + '</td><td>' + b.BB + '</td><td>' + b.SO + '</td><td>' + b.SB + '</td><td class="l">' + esc(b.seq.join(' ')) + '</td></tr>'; }).join('') + '</table>';
    var next;
    next = '<button class="btn primary" data-act="go-growth">PUSH（成長結果へ）</button>';
    if (false) next = '';
    else if (false && res.advance === 'nat') next = '<button class="btn primary" data-act="go-bracket" data-stage="pref">地方大会の結果を見る</button><button class="btn" data-act="go-bracket" data-stage="nat">全国大会の組み合わせへ</button>';
    else if (false && res.over) next = S.season.result === 'champion' ? '<button class="btn primary" data-act="go-champion">PUSH</button>' : '<button class="btn primary" data-act="go-tourney-end">PUSH（大会結果へ）</button>';

    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="row"><h2 style="font-size:28px" class="' + (win ? 'gold' : '') + '">' + (win ? '勝利！' : '敗戦') + '</h2><span class="pixel" style="font-size:22px">' + rec.us + ' - ' + rec.them + '</span><span class="muted">' + esc(rec.label) + '　vs ' + esc(rec.opp) + (rec.innings > 9 ? '（延長' + rec.innings + '回）' : '') + '</span></div>' +
      '<div class="sb">' + '<table>' + head + row(top) + row(bot) + '</table></div>' +
      '<h3>打撃成績</h3><div class="tbl-wrap">' + box + '</div><div class="row">' + next + '</div></div>';
  };

  // ---------- 成長結果 ----------
  function growthCards(g) {
    var by = BB.byId(S);
    // 今回覚醒した選手の「◆」は、ここでは出さない（「様子がおかしい選手がいる」のボタンの前に、覚醒がばれないように）
    var justAw = {}; ((S && S.season && S.season.lastGrowth && S.season.lastGrowth.awaken) || []).forEach(function (a) { justAw[a.pid] = true; });
    return g.map(function (x) {
      var lines = [];
      ['traj'].concat(BB.STAT_KEYS).forEach(function (k) {
        var d = x.after[k] - x.before[k];
        if (d) lines.push('<div class="gline"><span style="width:4.5em" class="pixel">' + BB.STAT_LABEL[k] + '</span><span class="num">' + x.before[k] + ' → <b class="up">' + x.after[k] + '</b>' + (k !== 'traj' ? ' <span class="rk rk-' + BB.rank(x.after[k]) + '">' + BB.rank(x.after[k]) + '</span>' : '') + '</span><span class="' + (d > 0 ? 'up' : 'down') + '">(' + (d > 0 ? '+' : '') + d + ')</span></div>');
      });
      if (x.apt) lines.push('<div class="gline"><span style="width:4.5em" class="pixel">守備適性</span><span class="num">' + x.apt.pos + '　<span class="rk rk-' + x.apt.from + '">' + x.apt.from + '</span> → <b class="up"><span class="rk rk-' + x.apt.to + '">' + x.apt.to + '</span></b></span><span class="up">(向上)</span></div>');
      var reasons = (x.reasons || []).some(function (r) { return r.label === 'サイクルヒット達成'; }) ? '<div class="gline"><span class="gold">★ サイクルヒット達成！ ボーナス成長</span></div>' : '';
      var pl = by[x.pid] || {};
      var info = [pl.grade ? pl.grade + '年' : '', pl.ht ? Math.round(pl.ht) + 'cm・' + Math.round(pl.wt) + 'kg' : '', pl.throws ? (pl.throws === 'L' ? '左' : '右') + (pl.bats === '両' ? '両' : pl.bats) : ''].filter(Boolean).join('　');
      return '<div class="growth-card' + (lines.length ? ' reveal' : '') + '"><div class="gc-head"><span class="gc-no">' + (x.no ? x.no + '番　' : '') + x.pos + '</span>' + pn(pl.id ? pl : { id: x.pid, name: x.name }, '', justAw[x.pid]) + '<span class="gc-info">' + info + '</span></div>' +
        (x.seq ? '<div style="font-size:12px">打席：' + esc(x.seq.join(' ') || '―') + (x.sb > 0 ? '<span style="margin-left:1.5em">盗塁 ' + x.sb + '</span>' : '') + '</div>' : '') +
        (lines.length ? lines.join('') + reasons : '<div class="muted" style="font-size:13px">能力の変化なし</div>') + '</div>';
    }).join('');
  }
  function nextAfterMatch() {
    if (!S) return 'title';
    if (S.phase === 'summer' || S.phase === 'preseason') return 'home';
    if (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world' || S.phase === 'space') return 'bracket:' + S.phase;
    if (S.phase === 'over') return 'tourneyEnd';
    return 'home';
  }
  // 試合前の画面（相手の紹介。まだ「試合開始」を押していない試合）でセーブされたデータは、続きから開いたときも、その画面に戻す（勝手に試合が始まらないように）
  function goNext() { var n = nextAfterMatch(); if (n === 'bracket:world' && S.season && S.season.world && !S.season.worldIntro) { go('worldAdvance'); return; } if (n === 'bracket:space' && S.season && S.season.space && !S.season.spaceIntro) { go('spaceAdvance'); return; } if (n.indexOf('bracket:') === 0) go('bracket', { stage: n.slice(8) }); else go(n); }
  // 全国優勝で世界大会に進むときの案内画面（「世界大会へ」を押すと、世界大会の組み合わせへ）
  SCREENS.worldAdvance = function () {
    var globe = '<svg class="wa-globe" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="wag" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#7fd0ff"/><stop offset=".55" stop-color="#2a7fd4"/><stop offset="1" stop-color="#103a8a"/></radialGradient></defs>' +
      '<circle cx="60" cy="60" r="52" fill="url(#wag)" stroke="#ffd34d" stroke-width="3"/>' +
      '<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4"><ellipse cx="60" cy="60" rx="52" ry="20"/><ellipse cx="60" cy="60" rx="22" ry="52"/><ellipse cx="60" cy="60" rx="40" ry="52"/><line x1="8" y1="60" x2="112" y2="60"/><line x1="60" y1="8" x2="60" y2="112"/></g>' +
      '<path d="M84 34l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#ffd34d" stroke="#fff3b8" stroke-width="1"/></svg>';
    return topbar() + '<div class="wa">' +
      '<div class="wa-rays"></div>' +
      '<div class="wa-in">' +
        '<div class="wa-eyebrow"><i></i><span>' + S.year + '年度　全国大会 優勝</span><i></i></div>' +
        globe +
        '<div class="wa-world">WORLD</div>' +
        '<h2 class="wa-title">世界大会出場決定！</h2>' +
        '<p class="wa-text"><b>' + esc(S.school) + '</b>が、<wbr>世界大会に出場することになりました。<br>日本代表として、世界の強豪に挑みます。</p>' +
        '<div class="wa-chips"><span>日本代表</span><span>8チームのトーナメント</span><span>世界一をめざせ</span></div>' +
      '</div>' +
      '<button class="wa-btn" data-act="go-world">世界大会へ<span>▶</span></button>' +
    '</div>';
  };
  // 世界大会の決勝で5点差以上をつけて優勝したときの、宇宙大会への案内画面（「宇宙大会へ」を押すと、宇宙大会の組み合わせへ）
  SCREENS.spaceAdvance = function () {
    var planet = '<svg class="wa-globe" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="wsp" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#d9b8ff"/><stop offset=".55" stop-color="#6a3fc4"/><stop offset="1" stop-color="#1c0f55"/></radialGradient></defs>' +
      '<circle cx="60" cy="60" r="40" fill="url(#wsp)" stroke="#ffd34d" stroke-width="3"/>' +
      '<ellipse cx="60" cy="62" rx="56" ry="13" fill="none" stroke="#ffd34d" stroke-width="3" transform="rotate(-18 60 62)"/>' +
      '<g fill="#fff3b8"><circle cx="14" cy="22" r="2"/><circle cx="104" cy="16" r="1.6"/><circle cx="100" cy="98" r="2"/><circle cx="18" cy="96" r="1.5"/></g></svg>';
    return topbar() + '<div class="wa wa-space">' +
      '<div class="wa-rays"></div>' +
      '<div class="wa-in">' +
        '<div class="wa-eyebrow"><i></i><span>' + S.year + '年度　世界大会 優勝</span><i></i></div>' +
        planet +
        '<div class="wa-world">SPACE</div>' +
        '<h2 class="wa-title">宇宙大会出場決定！</h2>' +
        '<p class="wa-text"><b>' + esc(S.school) + '</b>が、<wbr>宇宙大会に出場することになりました。<br>地球代表として、太陽系の惑星の強豪に挑みます。</p>' +
        '<div class="wa-chips"><span>地球代表</span><span>8チームのトーナメント</span><span>宇宙一をめざせ</span></div>' +
      '</div>' +
      '<button class="wa-btn" data-act="go-space">宇宙大会へ<span>▶</span></button>' +
    '</div>';
  };
  SCREENS.growth = function () {
    var L = S.season.lastGrowth || { label: '特訓', official: false, growth: S.season.growth || [], awaken: [] };
    var rules = BB.GROWTH_RULES.concat(BB.DEF_GROWTH_RULES).map(function (r) { return r.label + '：' + Object.keys(r.gain).map(function (k) { return BB.STAT_LABEL[k] + '+' + r.gain[k]; }).join(' '); }).join('　/　');
    var aw = L.awaken || [];
    var next = aw.length ? '<button class="btn primary awaken-btn" data-act="go-awaken">……！？ 様子がおかしい選手がいる</button>' : '<button class="btn primary" data-act="go-next">次へ</button>';
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h2>' + esc(L.label) + 'の成長結果</h2>' +
      '<div class="growth-grid">' + growthCards(L.growth || []) + '</div><div class="row">' + next + '</div></div>';
  };
  SCREENS.awaken = function () {
    var L = S.season.lastGrowth || {}; var aw = L.awaken || [];
    var cards = aw.map(function (a, i) {
      return '<div class="awaken-card" style="animation-delay:' + (i * 0.5) + 's"><div class="aw-title pixel">' + pn({ id: a.pid, name: a.name }) + ' が覚醒した！</div>' +
        a.ups.map(function (u) { return '<div class="aw-line"><span class="pixel">' + BB.STAT_LABEL[u.k] + '</span><span class="num">' + u.before + ' → <b>' + u.after + '</b>' + (u.k !== 'traj' ? ' <span class="rk rk-' + BB.rank(u.after) + '">' + BB.rank(u.after) + '</span>' : '') + '</span><span class="aw-up">+' + (u.after - u.before) + '</span></div>'; }).join('') + '</div>';
    }).join('');
    return topbar() + '<div class="awaken-screen" data-act="go-awaken-status" data-i="0" style="cursor:pointer"><canvas id="aw-cv" aria-hidden="true"></canvas><div class="aw-inner"><h2 class="aw-head pixel">覚 醒</h2>' + cards +
      '<button class="push" data-act="go-awaken-status" data-i="0">PUSH</button></div></div>';
  };
  // 覚醒の画面のあと：覚醒した選手のステータスを、1人ずつ見せる（最後の選手のあとで、次の画面へ）
  SCREENS.awakenStatus = function (p) {
    var L = S.season.lastGrowth || {}, aw = L.awaken || [], i = Math.min((p && p.i) || 0, Math.max(0, aw.length - 1)), a = aw[i];
    var f = a ? BB.findAny(S, a.pid) : null;
    if (!f) return topbar() + '<div class="panel"><button class="btn primary" data-act="go-next">次へ</button></div>';
    var d = playerDetail(f), last = i >= aw.length - 1;
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:12px"><h2>' + d.title + ' のステータス' + (aw.length > 1 ? '（' + (i + 1) + '/' + aw.length + '）' : '') + '</h2>' + d.body +
      '<div class="row">' + (last ? '<button class="btn primary" data-act="go-next">次へ</button>' : '<button class="btn primary" data-act="go-awaken-status" data-i="' + (i + 1) + '">次の覚醒した選手へ</button>') + '</div></div>';
  };
  AFTER.awaken = function () {
    BB.Audio.se('draft'); setTimeout(function () { BB.Audio.se('hr'); }, 600);
    var cv = document.getElementById('aw-cv'); if (!cv) return;
    var ctx = cv.getContext('2d'); cv.width = 480; cv.height = 360;
    var t0 = performance.now();
    (function loop(t) {
      if (UI.screen !== 'awaken') return;
      var k = (t - t0) / 1000;
      ctx.fillStyle = '#120a02'; ctx.fillRect(0, 0, 480, 360);
      for (var i = 0; i < 36; i++) {
        var a = i / 36 * Math.PI * 2 + k * 0.4;
        ctx.fillStyle = i % 2 ? 'rgba(242,193,78,.18)' : 'rgba(255,120,60,.12)';
        ctx.beginPath(); ctx.moveTo(240, 180); ctx.lineTo(240 + Math.cos(a) * 500, 180 + Math.sin(a) * 500); ctx.lineTo(240 + Math.cos(a + 0.09) * 500, 180 + Math.sin(a + 0.09) * 500); ctx.closePath(); ctx.fill();
      }
      requestAnimationFrame(loop);
    })(t0);
  };
  AFTER.growth = function () { BB.Audio.se('up'); };

  // ---------- トーナメント表 ----------
  SCREENS.bracket = function (p) {
    var stage = p && p.stage || S.phase;
    var T = S.season[stage];
    if (T && T.stage === 'world') T.teams.forEach(function (t) { if (t.us && t.name === '日本代表') t.name = '日本'; });   // 以前のセーブ：各国と同じ呼び方（日本だけ「代表」が付かないように）
    if (!T) return topbar() + '<div class="panel">組み合わせがありません。<button class="btn" data-act="go-home">戻る</button></div>';
    var cols = '';
    var LR = BB.lastRound(T);
    for (var r = 0; r <= LR; r++) {
      var rd = T.rounds[r];
      var inner = '';
      if (rd) {
        inner = rd.map(function (mt) {
          function line(idx, score) {
            var t = T.teams[idx]; var cls = [];
            if (mt.w != null) cls.push(mt.w === idx ? 'w' : 'lose');
            if (t.us) cls.push('us');
            return '<div class="' + cls.join(' ') + '"><span>' + esc(t.name) + (stage === 'nat' ? '<span class="muted">(' + esc(t.pref) + ')</span>' : '') + '</span><span class="s">' + (score == null ? '' : score) + '</span></div>';
          }
          return '<div class="bm">' + line(mt.a, mt.sa) + line(mt.b, mt.sb) + '</div>';
        }).join('');
      } else {
        var cnt = (T.teams.length / 2) >> r; for (var k = 0; k < cnt; k++) inner += '<div class="bm"><div class="muted">　</div><div class="muted">　</div></div>';
      }
      cols += '<div class="bcol"><h4>' + BB.roundName(T, r) + '</h4><div class="bin">' + inner + '</div></div>';
    }
    var champ = T.rounds[LR] && T.rounds[LR][0].w != null ? T.teams[T.rounds[LR][0].w] : null;
    var status;
    var isCurrent = S.phase === stage && T.alive;
    if (isCurrent) {
      var op = BB.currentOpponent(T);
      var stars = Math.max(1, Math.min(5, Math.round((op.str - 25) / 9)));
      status = '<div class="row"><span class="pixel gold" style="font-size:18px">' + BB.roundName(T, T.round) + '</span><span>vs <b>' + esc(op.name) + '</b>' + (stage === 'nat' ? '（' + esc(op.pref) + '代表）' : '') + '</span><span class="gold">' + '★★★★★'.slice(0, stars) + '<span class="muted">' + '★★★★★'.slice(stars) + '</span></span></div>' +
        '<div class="row row1"><button class="btn primary" data-act="play-tourney" data-stage="' + stage + '">' + BB.roundName(T, T.round) + 'へ</button><button class="btn" data-act="go-order">オーダー</button><button class="btn" data-act="go-home">ホーム</button></div>';
    } else {
      var r0 = T.champion ? '優勝！' : (T.finishedRound != null ? BB.roundName(T, T.finishedRound) + 'で敗退' : '');
      status = '<div class="row"><span class="pixel gold" style="font-size:18px">' + esc(stage === 'space' ? '地球' : stage === 'world' ? '日本' : S.school) + '：' + r0 + '</span>' + (champ ? '<span class="muted">優勝：' + esc(champ.name) + '</span>' : '') + '</div><div class="row brk-btns">' +
        (S.phase === 'nat' && stage === 'pref' ? '<button class="btn primary" data-act="go-bracket" data-stage="nat">全国大会の組み合わせへ</button>' : '') +
        (S.phase === 'world' && stage !== 'world' ? '<button class="btn primary" data-act="go-bracket" data-stage="world">世界大会の組み合わせへ</button>' : '') +
        (S.phase === 'space' && stage !== 'space' ? '<button class="btn primary" data-act="go-bracket" data-stage="space">宇宙大会の組み合わせへ</button>' : '') +
        (S.phase === 'over' ? '<button class="btn primary" data-act="go-tourney-end">大会結果へ</button>' : '') +
        (S.season.games.some(function (g) { return g.kind === stage; }) ? '<button class="btn" data-act="go-tourney-stats" data-stage="' + stage + '">大会成績</button>' : '') +
        '<button class="btn" data-act="go-home">ホーム</button></div>';
    }
    var tabs = '<div class="tabs"><button data-act="go-bracket" data-stage="pref" class="' + (stage === 'pref' ? 'on' : '') + '">' + BB.prefExam(S.pref) + '</button>' + (S.season.nat ? '<button data-act="go-bracket" data-stage="nat" class="' + (stage === 'nat' ? 'on' : '') + '">全国大会</button>' : '') + (S.season.world ? '<button data-act="go-bracket" data-stage="world" class="' + (stage === 'world' ? 'on' : '') + '">世界大会</button>' : '') + (S.season.space ? '<button data-act="go-bracket" data-stage="space" class="' + (stage === 'space' ? 'on' : '') + '">宇宙大会</button>' : '') + '</div>';
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="justify-content:space-between"><h2><span style="word-break:keep-all">' + (stage === 'pref' ? BB.prefFull(S.pref) + ' 地方大会' : stage === 'space' ? '宇宙大会' : stage === 'world' ? '世界大会' : '全国大会') + ' トーナメント表</span></h2>' + tabs + '</div>' + status +
      '<div class="tbl-wrap"><div class="bracket">' + cols + '</div></div><p class="muted" style="font-size:12px;margin:0">黄色の行が' + esc(stage === 'space' ? '地球' : stage === 'world' ? '日本' : S.school) + '。' + (stage === 'space' ? '3連勝で宇宙一。' : stage === 'world' ? '3連勝で世界一。' : (LR + 1) + '連勝で' + (stage === 'pref' ? '全国大会出場' : '全国優勝') + '。') + '</p></div>';
  };

  // ---------- 大会成績の、OPS・wRC+・WAR（推定値） ----------
  //   調べたこと：wRC+＝wOBAから出した「打席あたりの得点創出」を、リーグ平均を100にそろえた数字（平均より50%よければ150）。
  //     WAR＝（打撃・走塁・守備の、平均との差の得点＋ポジション補正＋控え選手（リプレースメントレベル）との差）÷ 1勝あたりの得点（約10点）。
  //     ポジション補正は、守備の負担が大きい捕手・遊撃手などは加点、一塁手・指名打者などは減点（FanGraphsの値＝162試合あたり：捕+12.5、遊+7.5、二・三・中+2.5、左・右−7.5、一−12.5、DH−17.5。これを143試合に換算して使う。DHは守備につかないぶん、全ポジションでいちばん大きな減点）。
  //   このゲームでの決め方（すべて推定値）：リーグ平均は、ミート・パワーが標準の打者の成績（打撃のモデル）から、wOBA＝.360、1打席あたり0.125点。
  //     守備は、守備位置ごとに重みをつけた「守備力・肩力・捕球」から。走塁は盗塁と走力から。いずれも143試合ぶんに換算し、実際の出場試合数に合わせる。
  var LG = { woba: 0.322, scale: 1.24, rpa: 0.125, rpw: 10, repl600: 20 };
  var POS_ADJ143 = { '捕': 11, '遊': 6.6, '二': 2.2, '三': 2.2, '中': 2.2, '左': -6.6, '右': -6.6, '一': -11, '指': -19.8, '投': 0 };   // 143試合あたりの、ポジション補正（得点）
  var POS_DEF_W = { '捕': { catch: 0.30, arm: 0.45, field: 0.25 }, '一': { catch: 0.60, arm: 0.10, field: 0.30 }, '二': { catch: 0.30, arm: 0.20, field: 0.50 }, '三': { catch: 0.20, arm: 0.40, field: 0.40 },
    '遊': { catch: 0.20, arm: 0.30, field: 0.50 }, '左': { catch: 0.20, arm: 0.30, field: 0.50 }, '中': { catch: 0.25, arm: 0.20, field: 0.55 }, '右': { catch: 0.20, arm: 0.45, field: 0.35 } };
  function estWar(a, p, posG) {
    // a：打撃の合計（G・PA・AB・H・D・T・HR・BB・SF・SB）　p：選手（能力）　posG：出場した守備位置ごとの試合数
    if (!a.PA || !a.G) return null;
    var s1 = a.H - a.D - a.T - a.HR, den = a.AB + a.BB + a.SF;
    var woba = den > 0 ? (0.69 * a.BB + 0.89 * s1 + 1.27 * a.D + 1.62 * a.T + 2.10 * a.HR) / den : 0;
    var wraaPA = (woba - LG.woba) / LG.scale, wrcPlus = Math.round((wraaPA + LG.rpa) / LG.rpa * 100);
    var pa143 = a.PA / a.G * 143, bat = wraaPA * pa143;
    var bsr = (a.SB * 0.2) / a.G * 143 + (((p ? p.speed : 50) - 50) * 0.03) * (pa143 / 100);   // 走塁：盗塁1つ＋0.2点。足の速さは、100打席あたり(走力−50)×0.03点
    var nG = 0, fld = 0, adj = 0;
    Object.keys(posG).forEach(function (pos) {
      var n = posG[pos], w = POS_DEF_W[pos];
      var rating = w && p ? w.field * p.field + w.arm * p.arm + w.catch * p.catch : 50;
      fld += n * (w ? Math.max(-12, Math.min(12, (rating - 50) * 0.3)) : 0); adj += n * (POS_ADJ143[pos] || 0); nG += n;   // 守備：標準（50）からの差×0.3点（143試合あたり、±12点まで。守備力が極端に低い選手が、守備につかない指名打者より大きく下がりすぎないように）
    });
    fld = nG ? fld / nG : 0; adj = nG ? adj / nG : 0;
    var repl = LG.repl600 * pa143 / 600;   // 控え選手との差：600打席あたり20点
    var war = (bat + bsr + fld + adj + repl) / LG.rpw;
    return { woba: woba, wrc: wrcPlus, war: war };
  }
  // ---------- 大会成績（県予選・全国大会・世界大会ごとの、全選手の打撃成績。打順の順に上から） ----------
  SCREENS.tourneyStats = function (p) {
    // 過去の年度（記録の「成績」から）：その年の試合で集計する
    var yr = p && p.year != null && p.year !== S.year ? p.year : null, hist = yr != null ? S.history.filter(function (h) { return h.year === yr; })[0] : null;
    var allGames = hist ? (hist.games || []) : S.season.games;
    var stages = ['pref', 'nat', 'world', 'space'].filter(function (k) { return allGames.some(function (g) { return g.kind === k; }); });
    var stage = (p && p.stage) || stages[0] || 'pref';
    var games = allGames.filter(function (g) { return g.kind === stage; });
    var by = BB.byId(S), acc = {}, order = [];
    games.forEach(function (g) {
      (g.box || []).forEach(function (b, i) {
        var a = acc[b.pid] = acc[b.pid] || { pid: b.pid, name: b.name, G: 0, PA: 0, AB: 0, H: 0, D: 0, T: 0, HR: 0, RBI: 0, R: 0, BB: 0, HBP: 0, SO: 0, SB: 0, SF: 0, SH: 0 };
        a.G++; a.PA += b.PA || 0; a.AB += b.AB || 0; a.H += b.H || 0; a.D += b.D || 0; a.T += b.T || 0; a.HR += b.HR || 0; a.RBI += b.RBI || 0; a.R += b.R || 0; a.BB += b.BB || 0; a.SO += b.SO || 0; a.SB += b.SB || 0; a.SF += b.SF || 0; a.SH += b.SH || 0;
        a.pos = b.pos; a.no = i + 1;   // 打順・守備は、最後に出た試合のもの
        (a.posG = a.posG || {})[b.pos] = ((a.posG || {})[b.pos] || 0) + 1;
      });
    });
    var last = games.length ? games[games.length - 1].box : [];
    var rows = Object.keys(acc).map(function (k) { return acc[k]; });
    rows.forEach(function (a) { a.cur = last.some(function (b) { return b.pid === a.pid; }); });
    rows.sort(function (x, y) { return (x.cur === y.cur ? 0 : x.cur ? -1 : 1) || (x.cur ? x.no - y.no : y.PA - x.PA); });   // 最後の試合の先発の打順の順に、そのあとにそれ以外の選手
    var title = (yr != null ? yr + '年度　' : '') + (stage === 'pref' ? (yr != null ? '地方大会' : BB.prefExam(S.pref)) : stage === 'space' ? '宇宙大会' : stage === 'world' ? '世界大会' : '全国大会') + '　大会成績';
    var stageTabs = p && p.fromRec && stages.length > 1 ? '<div class="tabs">' + stages.map(function (k) { return '<button data-act="rec-stats" data-year="' + (yr != null ? yr : S.year) + '" data-stage="' + k + '" class="' + (k === stage ? 'on' : '') + '">' + { pref: '地方大会', nat: '全国大会', world: '世界大会' }[k] + '</button>'; }).join('') + '</div>' : '';
    var body = rows.map(function (a) {
      var c = BB.calc(a), pl = by[a.pid], ew = estWar(a, pl, a.posG || {});
      return '<tr><td>' + (a.cur ? a.no : '－') + '</td><td>' + esc(a.pos || '') + '</td><td class="l">' + (pl ? pn(pl) : esc(a.name)) + '</td><td>' + a.G + '</td><td>' + a.PA + '</td><td>' + a.AB + '</td><td>' + a.H + '</td><td>' + a.D + '</td><td>' + a.T + '</td><td>' + a.HR + '</td><td>' + a.RBI + '</td><td>' + a.R + '</td><td>' + a.BB + '</td><td>' + a.SO + '</td><td>' + a.SB + '</td><td class="gold">' + f3(c.avg) + '</td><td>' + f3(c.obp) + '</td><td>' + f3(c.slg) + '</td><td>' + f3(c.ops) + '</td><td>' + (ew ? ew.wrc : '－') + '</td><td class="gold">' + (ew ? (Math.abs(ew.war) < 0.05 ? '0.0' : (ew.war > 0 ? '+' : '−') + Math.abs(ew.war).toFixed(1)) : '－') + '</td></tr>';
    }).join('');
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h2>' + esc(title) + '</h2>' + stageTabs +
      (rows.length ? '<div class="tbl-wrap"><table class="t tstats"><tr><th>打順</th><th>守</th><th class="l">選手名</th><th>試合</th><th>打席</th><th>打数</th><th>安打</th><th>二</th><th>三</th><th>本</th><th>打点</th><th>得点</th><th>四死球</th><th>三振</th><th>盗塁</th><th>打率</th><th>出塁率</th><th>長打率</th><th>OPS</th><th>wRC+</th><th>WAR</th></tr>' + body + '</table></div>' +
        '<p class="muted" style="font-size:12px;margin:0">この大会（' + games.length + '試合）の成績です。打順と守備は、いちばん最近の試合のもの（出ていない選手は「－」で下に）。WARは<b>143試合に換算</b>した推定値です。' + (games.some(function (g) { return (g.box || []).some(function (b) { return b.D == null; }); }) ? '二塁打・三塁打は、記録を始める前の試合では数えていません。' : '') + '</p>' : '<p class="muted">この大会の試合の記録はまだありません。</p>') +
      (p && p.fromRec ? '<div class="row"><button class="btn primary" data-act="go-records">記録へ</button><button class="btn" data-act="go-home">ホーム</button></div></div>'
        : '<div class="row"><button class="btn primary" data-act="go-bracket" data-stage="' + stage + '">トーナメント表へ</button><button class="btn" data-act="go-home">ホーム</button></div></div>');
  };

  // ---------- 大会終了 ----------
  // 全国（世界）で優勝したあと、世界（宇宙）大会で負けたとき：どの大会で負けたか（それ以外は null）
  function lostStageOf() {
    var se = S.season;
    if (se.space && se.spaceResult !== 'champion') return 'space';
    if (se.world && !se.space && se.worldResult !== 'champion') return 'world';
    return null;
  }
  SCREENS.tourneyEnd = function () {
    var champ = S.season.result === 'champion', worldChamp = S.season.worldResult === 'champion', spaceChamp = S.season.spaceResult === 'champion';
    var lost = lostStageOf();
    var games = S.season.games.filter(function (g) { return g.kind !== 'practice' && (!lost || g.kind === lost); }).map(function (g) {
      return '<tr><td class="l lb">' + esc(g.label) + '</td><td class="l"><span class="nb">' + esc(g.opp) + '</span>' + (g.kind === 'nat' ? '<span class="muted nb">（' + esc(g.oppPref) + '）</span>' : '') + '</td><td class="' + (g.result === '勝' ? 'gold' : 'redt') + '">' + g.result + '</td><td class="num">' + g.us + ' - ' + g.them + '</td></tr>';
    }).join('');
    var T = lost && S.season[lost], lostText = T ? (lost === 'space' ? '宇宙大会' : '世界大会') + ' ' + BB.roundName(T, T.finishedRound != null ? T.finishedRound : T.round) + '敗退' : '';
    var title = lost ? (lost === 'space' ? '宇宙大会敗退' : '世界大会敗退') : spaceChamp ? '宇宙一！ おめでとう！' : worldChamp ? '世界一！ おめでとう！' : champ ? '全国制覇！ おめでとう！' : '夏の終わり';
    var sub = lost ? lostText : spaceChamp ? '宇宙大会 優勝（宇宙一）' : worldChamp && !S.season.space ? '世界大会 優勝（世界一）' : champ && !S.season.world ? '全国大会 優勝' : BB.seasonResultText(S);
    var stage = lost || (S.season.space ? 'space' : S.season.world ? 'world' : S.season.nat ? 'nat' : 'pref');
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:12px;text-align:left">' +
      '<h2 style="font-size:30px" class="' + (!lost && champ ? 'gold' : '') + '"><span>' + phr(title) + '</span></h2>' +
      '<div class="pixel" style="font-size:18px">' + S.year + '年度　' + esc(sub) + '</div>' +
      '<div class="tbl-wrap"><table class="t fit"><tr><th class="l">試合</th><th class="l">相手</th><th>勝敗</th><th>スコア</th></tr>' + games + '</table></div>' +
      (lost ? '' : '<p class="muted" style="margin:0">大会が終わり、3年生はこれで引退です。</p>') +
      '<div class="row">' + (lost ? '<button class="btn primary" data-act="go-season-end">次へ</button><button class="btn" data-act="go-tourney-stats" data-stage="' + stage + '">大会成績</button>' : '<button class="btn primary" data-act="do-retire">ドラフトへ</button>') +
      '<button class="btn" data-act="go-bracket" data-stage="' + stage + '">トーナメント表</button></div></div>';
  };
  // 世界（宇宙）大会で敗退したあとの締めくくり：その年の最終結果（全国制覇／世界制覇）。このあとが引退式
  SCREENS.seasonEnd = function () {
    var lost = lostStageOf() || 'world', big = lost === 'space' ? '世界制覇' : '全国制覇';
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:16px;text-align:center;align-items:center;padding:34px 16px">' +
      '<div class="pixel" style="font-size:18px">' + esc(S.school) + 'の' + S.year + '年</div>' +
      '<h2 class="gold" style="font-size:44px;margin:0"><span>' + phr(big) + '</span></h2>' +
      '<p class="muted" style="margin:0">大会が終わり、3年生はこれで引退です。</p>' +
      '<div class="row"><button class="btn primary" data-act="do-retire">ドラフトへ</button></div></div>';
  };
  AFTER.tourneyEnd = function () { };

  // ---------- 引退・ドラフト ----------
  SCREENS.retire = function () {
    var P = S.pending;
    if (!P) return topbar() + '<div class="panel">データがありません <button class="btn" data-act="go-home">ホーム</button></div>';
    var shownSet = UI.draftSet || {}, n = P.retirees.length, revealed = P.retirees.filter(function (r) { return shownSet[r.id]; }).length;   // 名前・能力・成績は最初から見える。指名の有無と順位だけが、タップするまで隠れている
    // 表示順：上位指名が上。発表は下（指名なし）から順に、最後に1位が出る
    var list = P.retirees.slice().sort(function (a, b) { return (a.rank || 99) - (b.rank || 99) || (b.ev || 0) - (a.ev || 0); });
    var started = revealed > 0, allShown = revealed >= n;
    var cards = list.map(function (r, i) {
      var show = !!shownSet[r.id], isNew = show && UI.draftNew === r.id;
      var c = BB.calc(r.stats), person = { id: r.id, name: r.name };
      var cls = 'dr-card' + (show ? (r.rank === 1 ? ' dr-r1' : r.rank === 7 ? ' dr-ik' : r.rank ? ' dr-r' : ' dr-none') + (isNew ? ' dr-new' : '') : ' dr-hid');
      var tapAttr = show ? '' : ' data-act="draft-card" data-id="' + esc(r.id) + '"';
      var badge = !show ? '<div class="dr-badge dr-tap"' + tapAttr + '>？</div>' : r.rank ? '<div class="dr-badge">' + (r.rank === 7 ? '育成' : r.rank + '位') + '</div>' : '<div class="dr-badge dr-badge-n">—</div>';
      var team = !show ? '<span class="dr-q">タップして指名結果を見る</span>' : r.rank ? '<span class="dr-lab">' + esc(r.label) + '</span>' : '<span class="dr-lab">指名なし</span>';
      var abil = BB.STAT_KEYS.map(function (k) { return '<span class="dr-ab"><i>' + BB.STAT_LABEL[k] + '</i>' + rk(r.ability[k]) + '</span>'; }).join('');
      return '<div class="' + cls + '">' + badge + '<div class="dr-main"><div class="dr-who">' + pn(person) + '<span class="dr-pos">' + r.pos + '</span><span class="dr-eval">' + esc(r.evalLabel) + '</span></div>' +
        '<div class="dr-abil">' + abil + '</div>' +
        '<div class="dr-stat"><span class="nb">通算 ' + r.stats.G + '試合</span>　<span class="nb">打率 <b>' + f3(c.avg) + '</b></span>　<span class="nb">本塁打 <b>' + r.stats.HR + '</b></span>　<span class="nb">打点 <b>' + r.stats.RBI + '</b></span>　<span class="nb">盗塁 <b>' + r.stats.SB + '</b></span>　<span class="nb">OPS <b>' + f3(c.ops) + '</b></span></div>' +
        '<div class="dr-res' + (show ? '' : ' dr-tap') + '"' + tapAttr + '>' + team + '</div></div></div>';
    }).join('');
    var pr = P.proReport && !Array.isArray(P.proReport) ? P.proReport : null, proHtml = '';
    if (allShown && pr) {
      var ph = pr.h;
      proHtml = '<div class="panel"><h3>プロチーム「' + esc(pr.team) + '」 ' + P.year + '年</h3>' + (ph ?
        '<p style="margin:0"><b>' + BB.PRO_LEAGUES[ph.lg] + ' ' + ph.rank + '位</b>（' + ph.w + '勝' + ph.l + '敗）' + (ph.pennant ? '　<span class="gold">リーグ優勝</span>' : '') + '　' + esc(ph.post) + (ph.titles.length ? '<br>個人タイトル：' + ph.titles.map(function (t) { return esc(t.title) + ' ' + pn({ id: t.pid, name: t.name }); }).join('、') : '') + '</p><button class="btn small" data-act="proteam-year" data-y="' + ph.year + '" style="margin-top:8px">この年の詳細</button>'
        : '<p class="muted" style="margin:0">現役の選手が' + pr.n + '人です。' + BB.PRO_MIN + '人そろうとシーズンが始まります。</p>') + '</div>';
    }
    var picked = P.retirees.filter(function (r) { return r.rank; }), top1 = P.retirees.filter(function (r) { return r.rank === 1; }).length;
    var tally = allShown ? '<div class="dr-tally"><div><b>' + n + '</b><span>卒業</span></div><div class="dr-t-g"><b>' + picked.length + '</b><span>プロ入り</span></div><div><b>' + top1 + '</b><span>1位指名</span></div><div><b>' + (n - picked.length) + '</b><span>指名なし</span></div></div>' : '';
    var head = '<div class="dr-head"><div class="dr-en">DRAFT</div><h2>' + P.year + '年　ドラフト会議</h2><div class="dr-sub0">' + esc(S.school) + '　' + esc(P.result) + '　— 3年生' + n + '人の旅立ち</div>' +
      (started && !allShown ? '<div class="dr-prog"><i style="width:' + Math.round(100 * revealed / n) + '%"></i></div><div class="dr-sub0">' + revealed + ' / ' + n + ' 人 発表済み</div>' : '') + '</div>';
    var btns = allShown ? '<button class="btn primary" data-act="do-newyear">' + (P.year + 1) + '年度へ進む</button>'
      : (started ? '<button class="btn primary" data-act="draft-next">次の発表</button><button class="btn" data-act="draft-all">すべて表示</button>'
        : '<button class="btn" data-act="draft-all">すべて表示</button>');
    var hint = !started && list.length ? '<div class="muted" style="text-align:center;font-size:13px">カードの「？」をタップすると、指名結果が開きます</div>' : '';
    return topbar() + '<div class="panel dr-panel">' + head + tally + hint + (list.length ? '<div class="dr-list">' + cards + '</div>' : '<div class="muted">3年生はいませんでした。</div>') +
      '<div class="row dr-btns">' + btns + '</div></div>' + proHtml;
  };
  AFTER.retire = function () {
    var el = document.querySelector('.dr-new'); if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); } }
  };

  // ---------- 新年度 ----------
  // 新入部員の選択（ゲーム開始時と同じ：部員A〜Eの5セットから1つ選ぶ）
  function freshConfirmModal() {
    var i = UI.frPick || 0, set = (S.freshSets || [])[i] || [];
    var list = set.map(function (p) { return '<span class="sc-p"><span class="muted">' + p.grade + '年 ' + p.pos + '</span> ' + esc(p.name) + '</span>'; }).join('');
    return { title: '迎えますか？', body: '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><dl class="kv"><dt>新入部員</dt><dd><b>部員 ' + 'ABCDE'[i] + '（' + set.length + '人）</b></dd></dl><div class="sc-list">' + list + '</div>' +
      '<div class="row"><button class="btn primary" data-act="fr-yes">はい</button><button class="btn" data-act="modal-back">いいえ</button></div></div>' };
  }
  // 冬の成長（夏が終わって、新入生を迎える前に、部員が冬の間にどれだけ伸びたかを一覧にする）
  function winterEntries() {
    var by = BB.byId(S);
    return (S.springGrowthPending || []).map(function (g) {
      var p = by[g.id]; if (!p) return null;
      var before = { traj: p.traj }, after = { traj: p.traj };
      BB.STAT_KEYS.forEach(function (k) { after[k] = p[k]; before[k] = p[k] - (g.g[k] || 0); });
      return { pid: p.id, name: p.name, pos: p.pos, no: 0, seq: null, before: before, after: after };
    }).filter(Boolean);
  }
  SCREENS.winter = function () {
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h2>冬の間の成長</h2>' +
      '<p class="muted" style="margin:0;font-size:13px">夏の大会が終わり、3年生が引退しました。厳しい冬のトレーニングを経て、部員たちはこれだけ成長しました。</p>' +
      '<div class="growth-grid">' + growthCards(winterEntries()) + '</div>' +
      '<div class="row"><button class="btn primary" data-act="go-freshmen">新入生の入部へ</button></div></div>';
  };
  function freshmenScreen() {
    var sets = (S.freshSets || []).map(function (a) { return { players: a }; });
    if (UI.frPick == null && UI.frPick !== 0) UI.frPick = null;
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h2>' + S.year + '年度 新入部員を選ぶ</h2>' +
      '<div class="muted" style="font-size:12px">スカウトレベル <b>' + (S.scoutLevel || 'D') + '</b>' + ((S.freshSets || []).some(function (st) { return st.some(function (q) { return q.special; }); }) ? '　— スカウトが推す有望な新入生が、今年は来ているようだ。' : '') + '</div>' +
      '<p class="muted" style="margin:0;font-size:13px">部員A〜Eの5セットから、迎える新入部員を1セット選んでください。選んだセットだけが入部します。</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' + ngCards(sets, UI.frPick, 'fr-pick') + '</div>' +
      '<div class="row"><button class="btn primary" data-act="fr-start" id="fr-start"' + (UI.frPick == null ? ' disabled' : '') + '>このメンバーを迎える</button></div>' +
      '</div>';
  }
  SCREENS.newyear = function () { return S && S.phase === 'freshmen' ? freshmenScreen() : SCREENS.home(); }; // 新入部員を選ぶ画面（選んだあとは、そのままホームへ）

  // ---------- 記録 ----------
  SCREENS.records = function () {
    var tab = UI.recTab || 'history';
    var body = '';
    if (tab === 'history') {
      var hasOff = function (gs) { return (gs || []).some(function (g) { return g.kind === 'pref' || g.kind === 'nat' || g.kind === 'world' || g.kind === 'space'; }); };
      var statBtn = function (y, gs) { return hasOff(gs) ? '<button class="btn small rec-stat-btn" data-act="rec-stats" data-year="' + y + '">成績</button>' : ''; };
      var cur = '<div class="season-block"><h4>' + S.year + '年度（進行中）' + statBtn(S.year, S.season.games) + '</h4><div>' + esc(BB.seasonResultText(S)) + '</div>' + gamesList(S.season.games) + '</div>';
      body = cur + S.history.slice().reverse().map(function (h) {
        return '<div class="season-block"><h4>' + h.year + '年度　' + esc(h.result) + statBtn(h.year, h.games) + '</h4>' + gamesList(h.games) +
          '<div style="font-size:12px;margin-top:4px">卒業生：' + h.retirees.map(function (r) { return pn({ id: r.id, name: r.name }) + (r.rank ? '<span class="gold">（' + BB.DRAFT_LABEL[r.rank - 1] + '・' + esc(r.team) + '）</span>' : ''); }).join('、') + '</div></div>';
      }).join('');
    } else {
      var obs = S.alumni.map(function (a) { return { p: a, pro: false }; }).concat(S.pros.map(function (p) { return { p: p, pro: true }; }));
      obs.sort(function (a, b) { return b.p.gradYear - a.p.gradYear; });
      body = obs.length ? '<div class="tbl-wrap"><table class="t"><tr><th>卒業</th><th class="l">選手名</th><th>守備</th><th class="l">進路</th><th>試合</th><th>打率</th><th>本塁打</th><th>打点</th><th>盗塁</th><th>OPS</th><th class="l">評価</th></tr>' +
        obs.map(function (o) { var s = o.p.hsStats, c = BB.calc(s); return '<tr><td>' + o.p.gradYear + '</td><td class="l">' + pn(o.p) + '</td><td>' + o.p.pos + '</td><td class="l">' + (o.pro ? '<span class="gold" style="white-space:nowrap">' + esc(S.proLeague ? S.proLeague.us : o.p.draftTeam) + ' ' + o.p.draftLabel.replace('ドラフト', '') + '</span>' : '<span class="muted" style="white-space:nowrap">引退</span>') + '</td><td>' + s.G + '</td><td>' + f3(c.avg) + '</td><td>' + s.HR + '</td><td>' + s.RBI + '</td><td>' + s.SB + '</td><td>' + f3(c.ops) + '</td><td class="l">' + esc(o.p.evalLabel) + '</td></tr>'; }).join('') + '</table></div>'
        : '<div class="muted">まだ卒業生はいません。</div>';
    }
    return topbar() + '<div class="panel" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="justify-content:space-between"><h2>記録</h2><div class="row"><div class="tabs"><button data-act="rec-tab" data-v="history" class="' + (tab === 'history' ? 'on' : '') + '">年度別</button><button data-act="rec-tab" data-v="ob" class="' + (tab === 'ob' ? 'on' : '') + '">卒業生</button></div><button class="btn small" data-act="go-home">戻る</button></div></div>' + body + '</div>';
  };
  function gamesList(games) {
    games = (games || []).filter(function (g) { return !/^特訓/.test(g.label || ''); });   // 特訓は試合ではないので載せない
    if (!games || !games.length) return '<div class="muted" style="font-size:12px">試合なし</div>';
    return '<div class="tbl-wrap"><table class="t">' + games.map(function (g) { return '<tr><td class="l">' + esc(g.label) + '</td><td class="l">' + esc(g.opp) + '</td><td class="' + (g.result === '勝' ? 'gold' : 'redt') + '">' + g.result + '</td><td class="num">' + g.us + ' - ' + g.them + '</td></tr>'; }).join('') + '</table></div>';
  }

  // ---------- イベント処理 ----------
  function onClick(e) {
    var gm = document.getElementById('gear-menu');
    var pnEl = e.target.closest('.pn');
    if (pnEl) { if (gm) gm.remove(); e.preventDefault(); BB.Audio.init(); BB.Audio.se('click'); showPlayer(pnEl.getAttribute('data-pid')); return; }   // 選手名を押したときも、開いていた歯車のメニューは閉じる
    var el = e.target.closest('[data-act]');
    if (gm && !(el && el.getAttribute('data-act') === 'gear')) gm.remove();   // 歯車のメニューは、どこかを押したら閉じる（メニューの項目は、そのまま実行される）
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'modal-bg') { if (e.target === el) closeModal(); return; }
    BB.Audio.init(); if (BB.Audio.ctx && !BB.Audio.track) { if (UI.screen === 'match') BB.Audio.playBgm(matchBgm()); else syncBgm(); }   // 最初に触れたときに、その画面の曲を流し始める
    if (act !== 'm-swing' && act !== 'm-bunt' && act !== 'm-steal') BB.Audio.se('click');
    var d = el.dataset;
    switch (act) {
      case 'gear': toggleGearMenu(el); break;
      case 'open-info': openModal(infoModal); break;
      case 'open-team': openModal(teamModal); break;
      case 'open-past': openModal(pastModal); break;
      case 'team-sort': UI.teamSort = d.v; renderModal(); break;
      case 'team-detail': UI.teamDetail = !UI.teamDetail; renderModal(); break;
      case 'info': openModal(infoModal); break;
      case 'modal-back': closeModal(); break;
      case 'store-retry': BB.Store.connect(); render(); break;
      case 'use-alt-save': if (BB.Store.useAlt(BB.SAVE_KEY)) { toast('読み込み直しました。「続きから」を押してください'); render(); } break;
      case 'conflict-reload': BB.Store.refresh(BB.SAVE_KEY); closeAllModals(); S = BB.loadAuto(); if (S) { go(S.match ? (S.match.started ? 'match' : 'preview') : 'home'); toast('最新のセーブを読み込みました'); } else go('title'); break;
      case 'conflict-keep': BB.Store.forceSet(BB.SAVE_KEY, BB.serialize(S)); closeAllModals(); toast('この画面のデータで上書きしました'); break;
      case 'confirm-home': openModal(confirmHomeModal); break;
      case 'confirm-home-yes': closeAllModals(); go('home'); toast('試合は中断しました。ホームの「試合を再開する」で続きから'); break;
      case 'cloud-save-now': if (S) { save(); BB.Store.flush().then(function () { if (UI.modalStack.length) renderModal(); }); } break;
      case 'open-settings': UI.schoolMsg = false; openModal(settingsModal); break;
      case 'pro-rename': { var rm = BB.renameProLeague(S, document.getElementById('pro-us').value, document.getElementById('pro-lg0').value, document.getElementById('pro-lg1').value); UI.proRenameMsg = rm || '変更しました'; if (!rm) save(); renderModal(); var pd = $modal.querySelector('details'); if (pd) { pd.open = true; var pm = document.getElementById('pro-rename-msg'); if (pm) pm.textContent = UI.proRenameMsg; } break; }
            case 'open-proteam': openModal(proTeamModal); break;
      case 'proteam-year': UI.proYear = +d.y; openModal(proYearModal); break;
      case 'open-saveload': case 'open-saveload-title': openModal(saveLoadModal); break;
      case 'set-sever': UI.settings.seVer = +d.v; saveSettings(); renderModal(); BB.Audio.se('hit'); break;
      case 'set-speed': UI.settings.speed = +d.v; saveSettings(); renderModal(); break;
      case 'set-quality': UI.settings.quality = +d.v; saveSettings(); if (UI.fv) UI.fv.resize(); renderModal(); break;
      case 'test-sound': BB.Audio.se('hr'); break;
      case 'del-ask': document.getElementById('del-area').innerHTML = '<span class="redt">本当に削除しますか？</span><button class="btn small red" data-act="del-yes">削除する</button><button class="btn small" data-act="del-no">やめる</button>'; break;
      case 'del-no': renderModal(); break;
      case 'del-yes': BB.deleteAuto(); S = null; closeAllModals(); go('title'); toast('自動セーブを削除しました'); break;
      case 'slot-save': if (S && BB.slotMeta(d.n)) { var ovN = d.n; openModal(function () { return overwriteSlotModal(ovN); }); break; }   // データが入っているスロットは、上書きの確認を出す
        if (S && BB.saveSlot(S, d.n)) { toast('スロット' + d.n + 'にセーブしました'); renderModal(); } else toast('セーブできませんでした（ブラウザの保存領域を確認してください）'); break;
      case 'slot-save-yes': closeModal(); if (S && BB.saveSlot(S, d.n)) { toast('スロット' + d.n + 'に上書きセーブしました'); renderModal(); } else toast('セーブできませんでした（ブラウザの保存領域を確認してください）'); break;
      case 'bak-load': { var BL = BB.loadBak(d.n); if (BL) { S = BL; BB.Store.release(BB.SAVE_KEY); save(); closeAllModals(); go(S.match ? (S.match.started ? 'match' : 'preview') : 'home'); toast('自動セーブの履歴から戻しました'); } break; }
      case 'slot-load': if (BB.Store.syncing()) { toast('データを確認中です。少しお待ちください'); break; }
        var L = BB.loadSlot(d.n); if (L) { S = L; BB.Store.release(BB.SAVE_KEY); save(); closeAllModals(); go(S.match ? (S.match.started ? 'match' : 'preview') : 'home'); toast('スロット' + d.n + 'をロードしました'); } break;
      case 'export': if (S) document.getElementById('export-area').value = BB.exportCode(S); else toast('ゲームを開始してから書き出してください'); break;
      case 'copy-export':
        var ta = document.getElementById('export-area');
        if (!ta.value && S) ta.value = BB.exportCode(S);
        if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(function () { toast('コピーしました'); }, function () { ta.select(); toast('選択しました。Ctrl+Cでコピーしてください'); });
        else { ta.select(); toast('選択しました。Ctrl+Cでコピーしてください'); }
        break;
      case 'import':
        try { var NS = BB.importCode(document.getElementById('import-area').value); S = NS; BB.Store.release(BB.SAVE_KEY); save(); closeAllModals(); go(S.match ? (S.match.started ? 'match' : 'preview') : 'home'); toast('読み込みました'); }
        catch (er) { toast('コードを読み込めませんでした。全文を貼り付けてください'); }
        break;
      case 'go-title': if (S) save(); closeAllModals(); S = null; go('title'); break;
      case 'new': if (BB.Store.syncing()) { toast('データを確認中です。少しお待ちください'); break; }
        UI.ngRosters = null; UI.ngSchool = null; UI.ngPref = null; go('newgame'); break;
      case 'ng-pick':
        UI.ngPick = UI.ngPick === +d.v ? null : +d.v; var sb = document.getElementById('ng-start'); if (sb) sb.disabled = UI.ngPick == null;   // 選択中のものをもう一度押すと、選択を取り消す（決定ボタンはグレーに戻る）
        [].forEach.call(document.querySelectorAll('.ng-card'), function (el, i) { el.style.borderColor = i === UI.ngPick ? 'var(--lamp, #e8702a)' : 'transparent'; el.querySelector('.ng-mark').textContent = i === UI.ngPick ? '選択中' : 'タップで選ぶ'; });
        break;
      case 'ng-redo':
        UI.ngSchool = document.getElementById('ng-school').value; UI.ngPref = document.getElementById('ng-pref').value; ngNew(); render(); break;
      case 'continue': if (BB.Store.syncing()) { toast('データを確認中です。少しお待ちください'); break; }
        // 読み込めない・開けないときは、何も起きないままにせず、理由を出して、自動バックアップ（スロットからロード）へ案内する。保存データは消さない
        S = BB.loadAuto();
        if (S) { try { var rz = S.resume && RESUME_SCREENS[S.resume.screen] && SCREENS[S.resume.screen] ? S.resume : null; if (rz) go(rz.screen, rz.param); else go(S.match ? (S.match.started ? 'match' : 'preview') : 'home'); } catch (e) { var why = (e && e.message) || String(e); S = null; UI.screen = 'title'; UI.param = null; try { render(); } catch (e2) { } toast('セーブは消えていません。開くときにエラーが出ました（' + why + '）。「スロットからロード」で、1つ前の自動バックアップを選べます', 9000); } }
        else { toast('セーブは消えていません。読み込めませんでした' + (BB.lastLoadError ? '（' + BB.lastLoadError + '）' : '') + '。「スロットからロード」で、1つ前の自動バックアップを選べます', 9000); }
        break;
      case 'set-school':
        BB.setSchoolInfo(S, document.getElementById('set-school').value, document.getElementById('set-pref').value); UI.schoolMsg = true; save(); render(); renderModal(); break;
      case 'start-new':
        if (UI.ngPick == null) break;
        UI.ngSchool = (document.getElementById('ng-school').value || '').trim() || '青葉高校';
        UI.ngPref = document.getElementById('ng-pref').value;
        openModal(startConfirmModal); break;
      case 'start-yes':
        var nm = UI.ngSchool || '青葉高校';
        var cand = UI.ngRosters[UI.ngPick || 0];
        closeAllModals();
        S = BB.newGame(nm, UI.ngPref || '神奈川', cand); UI.ngRosters = null; BB.Store.release(BB.SAVE_KEY); save();
        go('home'); break;
      case 'go-home': if (UI.screen === 'order' && S && S.match && !S.match.started) go('preview'); else { var fromM = UI.screen === 'match' && S && S.match && !S.match.finished; go('home'); if (fromM) toast('試合は中断しました。ホームの「試合を再開する」で続きから'); } break;
      case 'tab': UI.rosterTab = d.v; render(); break;
      case 'go-order': UI.orderSel = null; go('order'); break;
      case 'order-mode': UI.orderMode = d.v; UI.orderSel = null; render(); break;
      case 'order-pick': orderPick(d.k); break;
      case 'order-auto': S.lineup = BB.enforceLineup(S, BB.autoLineup(S.players)); save(); render(); toast('おまかせで編成しました'); break;
      case 'go-records': go('records'); break;
      case 'rec-tab': UI.recTab = d.v; render(); break;
      case 'tk-pick': UI.tkSel = d.id; render(); break;
      case 'test-start': {
        var tmode = d.mode || (window.BB_TEST_START === 'space' ? 'start' : 'start'), tkind = d.k || (window.BB_TEST_START === 'space' ? 'space' : 'world');
        if (tmode === 'pro') { S = BB.testPro(tkind); BB.Store.release(BB.SAVE_KEY); save(); BB.Audio.init(); go('home'); break; }
        if (tmode === 'champ' || tmode === 'lose') { S = BB.testChamp(tkind, tmode === 'lose'); BB.Store.release(BB.SAVE_KEY); save(); BB.Audio.init(); go('match'); break; }
        S = BB.testStart(tkind); BB.Store.release(BB.SAVE_KEY); save(); BB.Audio.init();
        go(tkind === 'space' ? 'spaceAdvance' : 'worldAdvance'); break;
      }
      case 'bt-start': { if (!window.BB_TEST_START) break;   // ※打撃テストは自分用。最終的には消す予定（関連：bt-*、btest、打撃テストのボタン）   // 打撃テスト：保存データとは別の、一時的な状態で行う
        var TS = BB.newGame('テスト高校', '神奈川'); UI.btest = { prevS: S };
        S = TS; var tp0 = S.players.filter(function (q) { return q.pos !== '投'; })[0];
        tp0.meet = 60; tp0.power = 60; tp0.speed = 50; tp0.traj = 2; tp0.bats = '右'; tp0.spray = 0; tp0.throws = 'R'; tp0.genius = null;
        BB.startMatch(S, 'practice', tp0.id); S.match.btest = { course: 'mid', n: 0, h: 0, hr: 0 }; S.match.started = true;
        BB.Audio.init(); go('match'); break;
      }
      case 'bt-speed': if (S && S.match && S.match.btest) { var mb = S.match; mb.btest.kmh = Math.max(80, Math.min(BB.KMH_GENIUS_MAX, btKmh(mb) + (+d.v))); updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-stat': if (S && S.match && S.match.btest) { var tb2 = BB.currentBatter(S.match); tb2[d.k] = Math.max(10, Math.min(200, Math.round((tb2[d.k] + (+d.d)) / 10) * 10)); updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-traj': if (S && S.match && S.match.btest) { BB.currentBatter(S.match).traj = +d.v; updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-level': if (S && S.match && S.match.btest) { S.match.btest.level = +d.v || null; updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-pitch': if (S && S.match && S.match.btest) { S.match.btest.pitch = d.v; updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-tester': if (S && S.match && S.match.btest) { var mt = S.match; mt.btest.gen = false; mt.btest.kmh = null; mt.btest.level = null; mt.btest.pitch = 'ストレート'; updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-gen': if (S && S.match && S.match.btest) {   // 強さ別に対戦投手を生成（特殊変化球は、強いほど少しだけ出やすい）
        var mg = S.match, gp = BB.genTestPitcher(+d.v); mg.them.players.push(gp); mg.them.pitcher = gp.id; mg._def = null;
        mg.btest.gen = true; mg.btest.kmh = null; mg.btest.level = null; mg.btest.pitch = '投手まかせ'; updateMatchUI(); BB.Audio.se('click');
      } break;
      case 'bt-bats': if (S && S.match && S.match.btest) {   // 打席の向きをすぐ切り替える
        var tb = BB.currentBatter(S.match); tb.bats = d.v; S.match.btest.bats = d.v;
        if (UI.fv) UI.fv.batHand = d.v; var fbx = document.getElementById('fieldbox'); if (fbx) fbx.classList.toggle('lefty', d.v === '左');
        updateMatchUI(); BB.Audio.se('click');
      } break;
      case 'bt-shift': if (S && S.match && S.match.btest) { var sb = S.match.btest; sb.shift = +d.v === 0 ? 0 : Math.max(-1.6, Math.min(1.6, Math.round(((sb.shift || 0) + (+d.v)) * 10) / 10)); updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-course': if (S && S.match && S.match.btest) { S.match.btest.course = d.v; updateMatchUI(); BB.Audio.se('click'); } break;
      case 'bt-exit': { var PS = UI.btest && UI.btest.prevS; UI.btest = null; closeAllModals(); S = PS || null; BB.Audio.stopBgm(); go(S ? 'home' : 'title'); break; }
      case 'play-practice': if (S.phase === 'preseason' && !S.match && UI.tkSel) { BB.startMatch(S, 'practice', UI.tkSel); S.match.started = true; UI.tkSel = null; save(); go('match'); } break;
      case 'resume-match': go(S.match && S.match.started ? 'match' : 'preview'); break;
      case 'start-match':
        if (S.match) {
          var M = S.match;
          if (!M.started) { // オーダー変更を反映
            if (BB.lineupViolations(S, S.lineup).length) S.lineup = BB.enforceLineup(S, S.lineup); // 制限に合わないオーダーは、試合前に整える
            M.us.lineup = S.lineup.map(function (e) { return { pid: e.pid, pos: e.pos }; });
            M.us.players = S.players; M.box = {}; M.us.lineup.forEach(function (e) { M.box[e.pid] = BB.emptyStats(); M.box[e.pid].seq = []; });
            M._def = null;
          }
          M.started = true; save(); go('match');
        }
        break;
      case 'go-tourney-stats': go('tourneyStats', { stage: d.stage }); break;
      case 'rec-stats': go('tourneyStats', { year: +d.year, stage: d.stage || null, fromRec: true }); break;
      case 'go-awaken': go('awaken'); break;
      case 'go-awaken-status': go('awakenStatus', { i: +d.i || 0 }); break;
      case 'go-next': goNext(); break;
      case 'go-space': if (S.season) { S.season.spaceIntro = 1; save(); } go('bracket', { stage: 'space' }); break;
      case 'go-world': if (S.season) { S.season.worldIntro = 1; save(); } go('bracket', { stage: 'world' }); break;
      case 'enter-tournament': BB.enterTournament(S); save(); go('bracket', { stage: 'pref' }); break;
      case 'go-bracket': go('bracket', { stage: d.stage }); break;
      case 'play-tourney': if (S.phase === d.stage && !S.match) {
          var TT = S.season[d.stage], isFinal = TT && TT.round === BB.lastRound(TT);
          BB.startMatch(S, d.stage); save();
          var scr0 = UI.screen;
          if (isFinal) finalIntro({ pref: BB.prefExam(S.pref), nat: '全国大会', world: '世界大会', space: '宇宙大会' }[d.stage] || '', function () { if (UI.screen === scr0) go('preview'); }); else go('preview');
        } else if (S.phase === d.stage && S.match) go(S.match.started ? 'match' : 'preview');   // すでに試合の準備をしてある（試合前の画面から、トーナメント表を見に来た）：その画面へ戻る
        break;
      case 'm-swing': case 'm-bunt': case 'm-steal': break; // pointerdownで処理
      case 'm-skip': if (UI.mc) UI.mc.skip = true; break;
      case 'm-lineup': openModal(lineupModal); break;
      case 'edit-player': openModal(function () { return editPlayerModal(d.id); }); break;
      case 'edit-player-ok':
        var ep = findOwn(d.id);
        if (ep) {
          var nn = (document.getElementById('ep-name').value || '').trim(); if (nn) ep.name = nn;
          ep.throws = document.getElementById('ep-th').value; ep.bats = document.getElementById('ep-bt').value;
          if (S) save();
          closeModal();
          if (UI.screen === 'match') updateMatchUI();
          else { var sc = document.getElementById('ng-school'); if (sc) { UI.ngSchool = sc.value; UI.ngPref = document.getElementById('ng-pref').value; } render(); }
        }
        break;
      case 'growth-log': openModal(function () { return growthLogModal(d.id); }); break;
      case 'm-time':
        // 投球の前・プレー中はすぐ止まる。投球中（投手が動き出してから結果が出るまで）に押したときは、その投球が終わってからタイムが掛かる（もう一度押すと取消）
        if (S.match && !S.match.finished && BB.battingSide(S.match) === 'us' && UI.mc && UI.mc.state !== 'defense') {
          var tm = UI.mc;
          if (tm.state === 'windup' || tm.state === 'flight') { tm.timeCall = !tm.timeCall; updateButtons(); }
          else { tm.timeCall = false; if (!UI.modalStack.length) openModal(pinchModal); }
        }
        break;
      case 'pinch-pick': if (S.match && BB.pinchHit(S.match, d.id)) { save(); closeAllModals(); updateMatchUI(); setupView(); toast('代打を送りました'); if (UI.mc && UI.mc.state === 'wait') { UI.mc.waitKeyPending = waitKeyOf(S.match); renderWait(); } } break;
      case 'm-result':
        var res = BB.finishMatch(S); save();
        if (res) {
          // 地方大会（県予選）か全国大会で優勝したときは、まず優勝の演出画面。1タップで試合結果へ
          if (res.rec && res.rec.kind === 'pref' && res.advance === 'nat') go('champion', { kind: 'pref', res: res });
          else if (res.rec && res.rec.kind === 'nat' && res.advance === 'world') go('champion', { kind: 'nat', res: res });
          else if (res.rec && res.rec.kind === 'world' && res.advance === 'space') go('champion', { kind: 'world', res: res });
          else if (res.rec && res.rec.kind === 'space' && res.over && S.season.spaceResult === 'champion') go('champion', { kind: 'space', res: res });
          else if (res.rec && res.rec.kind === 'world' && res.over && S.season.worldResult === 'champion') go('champion', { kind: 'world', res: res });
          else if (res.over && S.season.result === 'champion' && !S.season.world && res.rec && res.rec.kind === 'nat') go('champion', { kind: 'nat', res: res });
          else go('result', { res: res });
        }
        break;
      case 'go-growth': go('growth'); break;
      case 'go-tourney-end': go('tourneyEnd'); break;
      case 'go-season-end': go('seasonEnd'); break;
      case 'go-champion': go('champion'); break;
      case 'champ-next': if (UI.param && UI.param.res) go('result', { res: UI.param.res }); else go('home'); break;
      case 'do-retire': if (S.phase === 'over') { BB.retireSeniors(S); save(); } UI.draftSet = {}; UI.draftNew = null; go('retire'); break;
      case 'go-retire': UI.draftSet = {}; if (S.pending) S.pending.retirees.forEach(function (r) { UI.draftSet[r.id] = true; }); go('retire'); break;
      case 'draft-next': revealDraft(); break;
      case 'draft-card': revealDraft(d.id); break;
      case 'draft-all': UI.draftNew = null; UI.draftSet = {}; S.pending.retirees.forEach(function (r) { UI.draftSet[r.id] = true; }); render(); break;
      case 'do-newyear': if (S.phase === 'retire') { BB.beginNewYear(S); S.winterSeen = false; UI.frPick = null; save(); go('winter'); } break;
      case 'go-freshmen': if (S.phase === 'freshmen') { S.winterSeen = true; save(); go('newyear'); } break;
      case 'fr-pick':
        UI.frPick = UI.frPick === +d.v ? null : +d.v; var fb = document.getElementById('fr-start'); if (fb) fb.disabled = UI.frPick == null;   // もう一度押すと選択を取り消す
        [].forEach.call(document.querySelectorAll('.ng-card'), function (el, i) { el.style.borderColor = i === UI.frPick ? 'var(--lamp, #e8702a)' : 'transparent'; el.querySelector('.ng-mark').textContent = i === UI.frPick ? '選択中' : 'タップで選ぶ'; });
        break;
      case 'fr-start': if (UI.frPick != null && S.phase === 'freshmen') openModal(freshConfirmModal); break;
      case 'fr-yes': if (S.phase === 'freshmen' && UI.frPick != null) { BB.chooseFreshmen(S, UI.frPick); UI.frPick = null; save(); closeAllModals(); go('home'); } break;
    }
  }
  // 指名結果を1人ぶん出す（id を渡せばその選手、なければ下位（指名なし）から順に次の1人）。1タップにつき1人
  function revealDraft(id) {
    var P = S.pending; if (!P || UI.screen !== 'retire') return;
    UI.draftSet = UI.draftSet || {};
    var order = P.retirees.slice().sort(function (a, b) { return (b.rank || 99) - (a.rank || 99) || (a.ev || 0) - (b.ev || 0); });   // 指名なし → 下位 → 1位の順
    var r = id ? order.filter(function (x) { return x.id === id; })[0] : order.filter(function (x) { return !UI.draftSet[x.id]; })[0];
    if (!r || UI.draftSet[r.id]) return;
    UI.draftSet[r.id] = true; UI.draftNew = r.id;
    if (r.rank === 1) { BB.Audio.se('hr'); setTimeout(function () { BB.Audio.se('draft'); }, 350); }
    else if (r.rank) BB.Audio.se('draft');
    else BB.Audio.se('click');
    render();
  }
  function lineupModal() {
    var m = S.match;
    function tbl(side) {
      return '<table class="t"><tr><th>打順</th><th>守</th><th class="l">選手名</th><th>弾道</th><th>ミート</th><th>パワー</th><th>走力</th><th>肩力</th><th>守備力</th><th>捕球</th></tr>' +
        m[side].lineup.map(function (e, i) { var p = BB.playerById(m, side, e.pid); return '<tr><td>' + (i + 1) + '</td><td>' + e.pos + '</td><td class="l">' + pn(p) + '</td><td>' + trajTxt(p.traj) + '</td>' + BB.STAT_KEYS.map(function (k) { return '<td>' + rk(p[k]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    }
    return { title: 'オーダー表', body: '<h3>' + esc(m.us.name) + '</h3><div class="tbl-wrap">' + tbl('us') + '</div><h3>' + esc(m.them.name) + '</h3><div class="tbl-wrap">' + tbl('them') + '</div>' };
  }

  // ---------- 起動 ----------
  BB.boot = function () {
    // セーブデータ：ブラウザの保存領域を読み、claude.ai の保存領域とも同期する（新しいほうを使う）
    BB.Store.keys(BB.STORE_KEYS);
    BB.Store.onChange(function (ch) { if (ch && ch[0] === 'conflict') return; if (UI.screen === 'title' && !UI.modalStack.length) render(); else if (UI.modalStack.length) renderModal(); });
    BB.Store.connect();
    // 放置していても消えないように、定期的に自動保存する
    setInterval(function () { if (S) save(); }, 30000);
    $app = document.getElementById('app'); $modal = document.getElementById('modal-root');
    loadSettings();
    if (BB.preloadBatterPix) BB.preloadBatterPix();   // 打者のドット絵を先に読み込んでおく
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', function (e) {
      // 打席に入る前の待機画面：画面のどこかを1回タップすると、打席が始まる（INFO・タイム・バント・盗塁・ホーム・開いている窓は、これまでどおり）
      if (UI.screen === 'match' && UI.mc && UI.mc.state === 'wait' && !UI.modalStack.length && e.target && e.target.closest && !e.target.closest('[data-act="m-bunt"],[data-act="m-steal"],[data-act="m-time"],[data-act="gear"],#gear-menu,[data-act="go-home"],[data-act="confirm-home"],[data-act="go-title"],[data-act="m-lineup"],.modal,.pn,summary')) { if (e.target.closest('[data-act="m-swing"]') || true) { e.preventDefault(); startFromWait(); } return; }
      var el = e.target.closest && e.target.closest('[data-act="m-swing"],[data-act="m-bunt"],[data-act="m-steal"]');
      // 試合中、打席の画面や押せないボタンをタッチしたら、結果表示・チェンジなどの待ち時間を飛ばす
      // 打撃テスト：バットに当たったあと（結果の表示中）に画面をタップすると、打球の行方を待たずにすぐ次の打席へ
      if (UI.btest && UI.screen === 'match' && UI.mc && UI.mc.state === 'resolving' && e.target.closest && !e.target.closest('[data-act^="bt-"],.modal,summary,[data-act="gear"],#gear-menu')) { BB.fastSkip = true; BB.skipNow(); return; }
      if (UI.screen === 'match' && UI.mc && UI.mc.state !== 'flight' && UI.mc.state !== 'windup' && (!el || el.disabled) && e.target.closest && e.target.closest('#fieldbox,#actions,.banner,#banner-slot')) BB.skipNow();
      if (!el || el.disabled) return;
      e.preventDefault();
      matchInput(el.getAttribute('data-act').slice(2));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && UI.modalStack.length) closeModal();
      if (UI.screen === 'match' && !UI.modalStack.length && !e.repeat) {
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (UI.mc && UI.mc.state === 'wait') { startFromWait(); return; } if (UI.mc && UI.mc.state !== 'flight' && UI.mc.state !== 'windup') BB.skipNow(); matchInput('swing'); }
        else if (e.key === 'b' || e.key === 'B') matchInput('bunt');
        else if (e.key === 's' || e.key === 'S') matchInput('steal');
      }
    });
    go('title');
    // 開いた直後から曲を流してみる（ブラウザが許せば、そのまま鳴る。許されないときは、最初に触れたときに鳴り始める）
    try { BB.Audio.init(); syncBgm(); } catch (e) { }
  };
  BB.getState = function () { return S; };
  BB.setState = function (s) { S = s; };
})(globalThis.BB = globalThis.BB || {});
