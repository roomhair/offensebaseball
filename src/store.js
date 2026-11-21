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
  var CHUNK = 200000;
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { } }
  var Store = BB.Store = {
    keys: function (ks) { KEYS = ks; ks.forEach(function (k) { var v = lsGet(k); if (v != null) mem[k] = { at: +(lsGet(k + '__at') || 1), v: v }; }); },
    get: function (k) { if (!mem[k]) { var v = lsGet(k); if (v != null) mem[k] = { at: +(lsGet(k + '__at') || 1), v: v }; } return mem[k] ? mem[k].v : null; },
    set: function (k, v) {
      var at = Date.now();
      mem[k] = { at: at, v: v };
      var ok = lsSet(k, v); lsSet(k + '__at', String(at));
      pending[k] = true; schedule();
      return ok || !!cloud;
    },
    del: function (k) { delete mem[k]; lsDel(k); lsDel(k + '__at'); pending[k] = 'del'; schedule(); },
    cloudReady: function () { return !!cloud; },
    onChange: function (fn) { listeners.push(fn); },
    flush: function () { if (timer) { clearTimeout(timer); timer = null; } return pushCloud(); }
  };
  function schedule() { if (!cloud) return; if (timer) clearTimeout(timer); timer = setTimeout(function () { timer = null; pushCloud(); }, 4000); }
  function base() { return 'data/users/' + uid; }
  function pushCloud() {
    if (!cloud) return Promise.resolve();
    var ks = Object.keys(pending); pending = {};
    return ks.reduce(function (pr, k) {
      return pr.then(function () {
        if (!mem[k]) return cloud.doc(base() + '/kv/' + k).delete().catch(function () { });
        var s = mem[k].v, n = Math.max(1, Math.ceil(s.length / CHUNK)), at = mem[k].at, chain = Promise.resolve();
        for (var i = 0; i < n; i++) (function (i) { chain = chain.then(function () { return cloud.doc(base() + '/kvc/' + k + '_' + i).set({ s: s.slice(i * CHUNK, (i + 1) * CHUNK), at: at }); }); })(i);
        return chain.then(function () { return cloud.doc(base() + '/kv/' + k).set({ at: at, n: n }); });
      }).catch(function () { pending[k] = true; });
    }, Promise.resolve());
  }
  function pullCloud() {
    var changed = [];
    return KEYS.reduce(function (pr, k) {
      return pr.then(function () {
        return cloud.doc(base() + '/kv/' + k).get().then(function (snap) {
          var h = snap && snap.exists ? snap.data() : null;
          if (!h || !h.n) { if (mem[k]) pending[k] = true; return; }      // クラウドにまだ無い → 手元のものを上げる
          if (mem[k] && mem[k].at >= h.at) { if (mem[k].at > h.at) pending[k] = true; return; }
          var parts = [], chain = Promise.resolve();
          for (var i = 0; i < h.n; i++) (function (i) { chain = chain.then(function () { return cloud.doc(base() + '/kvc/' + k + '_' + i).get().then(function (c) { parts[i] = c && c.exists ? (c.data() || {}).s || '' : ''; }); }); })(i);
          return chain.then(function () { var v = parts.join(''); mem[k] = { at: h.at, v: v }; lsSet(k, v); lsSet(k + '__at', String(h.at)); changed.push(k); });
        }).catch(function () { });
      });
    }, Promise.resolve()).then(function () { schedule(); if (changed.length) listeners.forEach(function (fn) { try { fn(changed); } catch (e) { } }); });
  }
  // claude.ai の閲覧者ごとの保存領域につなぐ（使えないときは何もしない）
  Store.connect = function () {
    if (typeof window === 'undefined' || !window.claude || !window.claude.use) return;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db || !user) return;
      return user.id().then(function (id) { if (!id) return; cloud = db; uid = id; return pullCloud(); });
    }).catch(function () { });
  };
  // 画面を閉じる・隠すときは、待たずにすぐ書き出す
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', function () { Store.flush(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) Store.flush(); });
  }
})(globalThis.BB = globalThis.BB || {});
