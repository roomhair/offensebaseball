/* セーブデータの保存先。
 *   ・ブラウザの保存領域（localStorage）にすぐ書く（使えない環境では書けなくても止まらない）
 *   ・claude.ai の公開ページでは、閲覧者ごとの非公開の保存領域（db：data/users/<id>/…）にも書く。
 *     ブラウザの保存領域が消されたり使えなかったりしても、ここから続きが読める
 *   値は時刻つきで持ち、両方にあるときは新しいほうを使う。
 *   1つの保存データは大きくなるので、20万文字ずつに分けて保存する（1件の上限が256KiBのため） */
(function (BB) {
  'use strict';
  var mem = {};            // key -> { at, v }
  var KEYS = [];           // このゲームが使うキー（起動時に読み込む）
  var cloud = null, uid = null, pending = {}, timer = null, listeners = [];
  var CHUNK = 60000;   // 日本語は1文字が最大3バイトなので、1件の上限（256KiB）に収まるよう小さく分ける
  var st = { ready: false, lastPush: 0, lastErr: '' };
  var alt = {};            // クラウドの新しい保存で置き換えられた、手元の保存（あとから読み込み直せるように残す）
  var conflict = null;     // 別の画面（別のタブ・古い画面）が、より新しい保存を書いていたとき
  var own = {};           // ゲームが読み込んで使っている保存の「元」：{ seen: 最後に読み書きした時刻, origin: クラウドと一致していると分かっている時刻 }。
                           //   古い保存を読み込んだ画面が、新しい時刻で書き込んで、本当の最新を上書きしないための目印
  var forcePush = {};
  var syncing = false;   // 起動直後、クラウドの保存を確かめ終わるまで true（そのあいだに、手元の古いデータで「続きから」を始めて上書きしてしまわないため）
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  // その保存が「どのクラウドの保存から続いているか」（時刻）。端末を閉じても残す
  function getOrg(k) { return +(lsGet(k + '__org') || 0); }
  function setOrg(k, a) { lsSet(k + '__org', String(a)); }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { } }
  function lsDelAll(k) { lsDel(k); lsDel(k + '__at'); lsDel(k + '__len'); }
  // 手元の保存を読む。値と一緒に「文字数」を覚えておき、一致しなければ使わない（容量不足などで、値は古いまま時刻だけ新しくなった保存を、新しいものと取り違えないため）
  function lsRead(k) {
    var v = lsGet(k); if (v == null) return null;
    var len = lsGet(k + '__len');
    if (len != null && +len !== v.length) { st.lsBad = (st.lsBad || 0) + 1; return null; }
    return { at: len == null ? 1 : +(lsGet(k + '__at') || 1), v: v };   // 文字数の記録がない古い形式は、中身が確かでないので時刻を最も古く扱う（クラウドにあればクラウドを使う）
  }
  // 手元に書く。書けなかったら、他の手元のコピー（履歴・スロット）を減らして再挑戦し、それでも書けなければ古い中身を消す（古い中身が残って、あとで最新と取り違えられないため）
  function lsWrite(k, v, at) {
    var ok = lsSet(k, v);
    if (!ok) { for (var i = 0; i < KEYS.length && !ok; i++) { var o = KEYS[i]; if (o !== k && /bak_|slot_/.test(o) && lsGet(o) != null) { lsDelAll(o); ok = lsSet(k, v); } } }
    if (ok) { lsSet(k + '__len', String(v.length)); lsSet(k + '__at', String(at)); }
    else { st.lsFail = (st.lsFail || 0) + 1; st.lsFailAt = Date.now(); }   // 書けなかったときは、手元に残っている前の保存（中身と時刻と文字数が一致したまま）は消さない
    return ok;
  }
  var Store = BB.Store = {
    keys: function (ks) {
      KEYS = ks; ks.forEach(function (k) { var r = lsRead(k); if (r) mem[k] = r; });
      try { JSON.parse(lsGet('__pending') || '[]').forEach(function (k) { if (ks.indexOf(k) >= 0) pending[k] = true; }); } catch (e) { }   // 前回、クラウドへ書ききれなかったものは、今回あらためて送る
    },
    at: function (k) { return mem[k] ? mem[k].at : 0; },
    get: function (k) { if (!mem[k]) { var r = lsRead(k); if (r) mem[k] = r; } return mem[k] ? mem[k].v : null; },
    // ゲームがこの保存を読み込んで使い始めた（以後、より新しい保存が別の所で書かれていたら、上書きせずに知らせる）
    claim: function (k) { var a = mem[k] ? mem[k].at : 0; own[k] = { seen: a, origin: getOrg(k) || a }; },
    // 新しく始めた・スロットから読み込んだなど、この内容で上書きしてよいとき
    release: function (k) { own[k] = { fresh: true }; },
    set: function (k, v) {
      var cur = Math.max(+(lsGet(k + '__at') || 0), mem[k] ? mem[k].at : 0), o = own[k];
      // 別の画面が新しい保存を書いていても、確認の窓は出さず、そのまま上書きする（最後に保存した内容が残る）
      var at = Math.max(Date.now(), mem[k] ? mem[k].at + 1 : 0, cur + 1);
      if (o) { if (o.fresh || Store.forceWrite) { own[k] = { seen: at, origin: at }; forcePush[k] = true; } else o.seen = at; setOrg(k, own[k].origin); }
      else if (Store.forceWrite) forcePush[k] = true;
      mem[k] = { at: at, v: v };
      var ok = lsWrite(k, v, at);
      pending[k] = true; schedule();
      return ok || !!cloud;
    },
    del: function (k) { delete mem[k]; delete own[k]; lsDelAll(k); lsDel(k + '__org'); pending[k] = 'del'; schedule(); },
    cloudReady: function () { return !!cloud; },
    conflict: function () { return conflict; },
    // 別の画面が書いた最新の保存を、この画面にも取り込む
    refresh: function (k) { var r = lsRead(k); if (r) mem[k] = r; conflict = null; delete own[k]; },
    alt: function (k) { return alt[k] || null; },
    useAlt: function (k) { if (!alt[k]) return false; var a = alt[k], prev = mem[k]; delete own[k]; Store.forceWrite = true; try { Store.set(k, a.v); } finally { Store.forceWrite = false; } setOrg(k, mem[k].at); alt[k] = prev ? { at: prev.at, v: prev.v } : null; if (!alt[k]) delete alt[k]; return true; },
    forceSet: function (k, v) { Store.forceWrite = true; try { return Store.set(k, v); } finally { Store.forceWrite = false; conflict = null; } },
    syncing: function () { return syncing; },
    onChange: function (fn) { listeners.push(fn); },
    status: function () { return { ready: !!cloud, pulled: st.pulled, tried: st.tried, lastPush: st.lastPush, lastErr: st.lastErr }; },
    flush: function () { if (timer) { clearTimeout(timer); timer = null; } return pushCloud(); }
  };
  function savePending() { try { var ks = Object.keys(pending).filter(function (k) { return pending[k]; }); if (ks.length) lsSet('__pending', JSON.stringify(ks)); else window.localStorage.removeItem('__pending'); } catch (e) { } }   // クラウドへまだ送っていないものを、ブラウザにも覚えておく（途中で閉じられても、次回送り直せる）
  function schedule() { savePending(); if (!cloud) return; if (timer) clearTimeout(timer); timer = setTimeout(function () { timer = null; pushCloud(); }, 1500); }
  // ドキュメントのパスは偶数個の区切りが必要（data/users/<id> はコレクション）。1人ぶんの保存は data/users/<id>/<ドキュメント名>
  function base() { return 'data/users/' + uid; }
  function metaPath(k) { return base() + '/kv_' + k; }
  function chunkPath(k, i) { return base() + '/kvc_' + k + '_' + i; }   // 古い形式（版を区別しない）
  function chunkPath2(k, at, i) { return base() + '/kvc_' + k + '_' + at + '_' + i; }   // 新しい形式：版（時刻）ごとに別のドキュメント。次の版を書いている途中で切れても、いまの版は壊れない
  function errText(e) { return (e && (e.code || e.message)) ? String((e.code ? e.code + ' ' : '') + (e.message || '')) : String(e); }
  // クラウドに、この画面が知らない新しい保存があった：そちらを採用し、この画面の内容は「別のセーブ」として残す
  function adoptCloud(k, h) {
    return fetchParts(k, h).then(function (v) {
      if (v == null) return;
      if (mem[k]) alt[k] = { at: mem[k].at, v: mem[k].v };
      mem[k] = { at: h.at, v: v }; lsWrite(k, v, h.at); setOrg(k, h.at);
      if (own[k]) { own[k].stale = true; conflict = { k: k, at: h.at }; listeners.forEach(function (fn) { try { fn(['conflict']); } catch (e) { } }); }
      return true;
    });
  }
  function fetchParts(k, h) {
    var parts = [], chain = Promise.resolve(), bad = false;   // 分割した各部分の時刻が、見出しと同じでなければ、書き込みの途中で切れたデータとして使わない
    var path = function (i) { return h.v === 2 ? chunkPath2(k, h.at, i) : chunkPath(k, i); };
    for (var i = 0; i < h.n; i++) (function (i) { chain = chain.then(function () { return cloud.doc(path(i)).get().then(function (c) { var cd = c && c.exists ? (c.data() || {}) : null; if (!cd || cd.at !== h.at) bad = true; parts[i] = cd ? cd.s || '' : ''; }); }); })(i);
    return chain.then(function () {
      if (!bad) return parts.join('');
      if (h.v === 2) { st.lastErr = 'クラウドの保存が書き込みの途中でした（手元のデータを使います）'; return null; }
      return recoverOld(k, h);   // 古い形式で、見出しと部分の時刻が食い違った：部分がすべてそろっていれば、そのまま使う
    });
  }
  // 古い形式の保存で、見出し（時刻・個数）だけが古い／新しい、などの食い違い：部分を最後まで読み、すべて同じ時刻で、全体が正しいデータとして読めれば、それを使う
  function recoverOld(k, h) {
    var parts = [], ats = {}, i = 0;
    function next() {
      if (i >= 400) return Promise.resolve();
      return cloud.doc(chunkPath(k, i)).get().then(function (c) {
        var cd = c && c.exists ? (c.data() || {}) : null; if (!cd) return;
        parts[i] = cd.s || ''; ats[cd.at] = 1; i++; return next();
      });
    }
    return next().then(function () {
      var keys = Object.keys(ats), txt = parts.join('');
      if (keys.length !== 1 || !txt) { st.lastErr = 'クラウドの保存が書き込みの途中でした（手元のデータを使います）'; return null; }
      try { JSON.parse(txt); } catch (e) { st.lastErr = 'クラウドの保存が書き込みの途中でした（手元のデータを使います）'; return null; }
      h.at = +keys[0]; h.n = parts.length; h.v = undefined; st.recovered = (st.recovered || 0) + 1;
      return txt;
    });
  }
  function pushCloud() {
    if (!cloud) return Promise.resolve();
    var ks = Object.keys(pending); pending = {};
    var done = {}; ks.forEach(function (k) { done[k] = 1; });
    return ks.reduce(function (pr, k) {
      return pr.then(function () {
        if (!mem[k]) return cloud.doc(metaPath(k)).delete().catch(function () { });
        var check = Promise.resolve(null);   // 別の画面・端末の新しい保存の確認はしない（そのまま上書きする）
        return check.then(function (newer) {
          if (newer) return adoptCloud(k, newer);   // 別の端末・画面が、より新しい保存を上げていた：上書きしない
          return pushOne(k);
        });
      }).catch(function (e) { pending[k] = true; st.lastErr = errText(e); });
    }, Promise.resolve()).then(savePending);
  }
  var cloudAt = {}, cloudN = {};   // クラウドに今ある版の時刻（次の版が書けたあとに、古い版の部分を消すため）
  function pushOne(k) {
        if (!mem[k]) return Promise.resolve();
        var s = mem[k].v, n = Math.max(1, Math.ceil(s.length / CHUNK)), at = mem[k].at, chain = Promise.resolve(), prevAt = cloudAt[k], prevN = cloudN[k] || 0, prevV2 = cloudAt[k + '_v2'];
        for (var i = 0; i < n; i++) (function (i) { chain = chain.then(function () { return cloud.doc(chunkPath2(k, at, i)).set({ s: s.slice(i * CHUNK, (i + 1) * CHUNK), at: at }); }); })(i);
        // 全部の部分が書けてから、見出しを切り替える（見出しが指す版は、いつも全部そろっている）
        return chain.then(function () { return cloud.doc(metaPath(k)).set({ at: at, n: n, v: 2 }); }).then(function () {
          st.lastPush = Date.now(); st.lastErr = ''; delete forcePush[k]; if (own[k] && !own[k].fresh) own[k].origin = at; setOrg(k, at); cloudAt[k] = at; cloudN[k] = n; cloudAt[k + '_v2'] = true;
          if (prevAt && prevAt !== at && prevV2) { for (var j = 0; j < prevN; j++) cloud.doc(chunkPath2(k, prevAt, j)).delete().catch(function () { }); }   // 古い版の部分を片付ける（失敗しても困らない）
        });
  }
  var diagInfo = null;
  function sumOf(v) { try { return BB.summaryOf ? BB.summaryOf(v) : null; } catch (e) { return null; } }
  function pullCloud() {
    var changed = [];
    return KEYS.reduce(function (pr, k) {
      return pr.then(function () {
        var before = mem[k] ? { at: mem[k].at, sum: sumOf(mem[k].v) } : null;   // 確認用の記録（原因の調査用）：起動時に手元にあった保存と、クラウドの保存の比較
        return cloud.doc(metaPath(k)).get().then(function (snap) {
          var h = snap && snap.exists ? snap.data() : null;
          if (k === KEYS[0]) diagInfo = { t: Date.now(), localBefore: before, cloudAt: h ? h.at : null, lsFail: st.lsFail || 0, lsBad: st.lsBad || 0 };
          if (h) { cloudAt[k] = h.at; cloudN[k] = h.n; cloudAt[k + '_v2'] = h.v === 2; }
          if (!h || !h.n) { if (mem[k]) pending[k] = true; return; }      // クラウドにまだ無い → 手元のものを上げる
          var o = own[k], org = o ? (o.fresh ? 0 : o.origin) : getOrg(k);
          // 手元の保存は、クラウドの今の保存より前の保存から続いたもの（古いデータで遊んで時刻だけ新しくなった）：手元の時刻が新しくても、クラウドを採用する（手元は「別のセーブ」として残す）
          if (org && h.at > org && mem[k] && mem[k].at > h.at) return adoptCloud(k, h).then(function (ok) { if (ok) changed.push(k); });
          if (mem[k] && mem[k].at >= h.at) { if (mem[k].at > h.at) pending[k] = true; else setOrg(k, h.at); if (o && !o.fresh) { o.origin = Math.max(o.origin, h.at); setOrg(k, o.origin); } return; }
          return adoptCloud(k, h).then(function (ok) { if (ok) changed.push(k); });
        }).catch(function (e) { st.lastErr = errText(e); });
      });
    }, Promise.resolve()).then(function () { st.pulled = !st.lastErr; if (diagInfo) { diagInfo.localAfter = mem[KEYS[0]] ? { at: mem[KEYS[0]].at, sum: sumOf(mem[KEYS[0]].v) } : null; diagInfo.err = st.lastErr || ''; try { cloud.doc(base() + '/diag_boot').set(diagInfo); } catch (e) { } } }).catch(function (e) { st.lastErr = errText(e); }).then(function () { schedule(); if (changed.length) listeners.forEach(function (fn) { try { fn(changed); } catch (e) { } }); });
  }
  // claude.ai の閲覧者ごとの保存領域につなぐ（使えないときは何もしない）
  Store.connect = function () {
    if (typeof window === 'undefined' || !window.claude || !window.claude.use) return;
    syncing = true; st.tried = true; st.lastErr = '';
    var finished = false, finish = function () { if (finished) return; finished = true; syncing = false; listeners.forEach(function (fn) { try { fn([]); } catch (e) { } }); };
    setTimeout(finish, 12000);   // クラウドの返事が来ないときも、いつまでも待たせない
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db || !user) return;
      return user.id().then(function (id) { if (!id) { st.lastErr = 'ログインしていないため使えません'; return; } cloud = db; uid = id; return pullCloud(); });
    }).catch(function (e) { st.lastErr = errText(e); }).then(finish);
  };
  // 画面を閉じる・隠すときは、待たずにすぐ書き出す
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', function () { Store.flush(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) Store.flush(); });
  }
})(globalThis.BB = globalThis.BB || {});
