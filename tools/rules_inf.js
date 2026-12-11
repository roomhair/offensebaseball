// ゴロの内野安打：走力ごとの内野安打率を大量のゴロで検証する  node tools/rules_inf.js [ゴロ数=20000] （環境変数 TEAM で相手を固定）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); const N = +process.argv[2] || 100000;
const S = process.env.TEAM && fs.existsSync(process.env.TEAM) ? BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8'))) : (() => { const x = BB.newGame('A', '神奈川'); while (x.phase === 'preseason') { BB.startMatch(x, 'practice', x.players[0].id); BB.simWhole(x.match, 'smart'); BB.finishMatch(x); } BB.enterTournament(x); BB.startMatch(x, 'pref'); x.match = null; return x; })();
let ok = true; const as = (c, msg) => { console.log(c ? 'ok  ' : 'NG  ', msg); if (!c) ok = false; };
// 式
const tbl = { 30: 0.0, 35: 1.4285714285714284, 40: 2.8571428571428568, 45: 5.0, 50: 7.142857142857142, 55: 9.285714285714285, 60: 11.428571428571427, 65: 13.571428571428571, 70: 15.714285714285714, 75: 17.857142857142858, 80: 20.0, 85: 21.785714285714285, 90: 23.57142857142857, 95: 25.357142857142854, 100: 27.142857142857142, 110: 30.71428571428571, 120: 34.285714285714285, 20: 0.0, 0: 0.0 };   // ゴロ全体のうち内野安打になる割合（内野安打はヒットに上乗せ）
let f = true; for (const k in tbl) if (Math.abs(BB.infieldBase(+k) * 100 - tbl[k]) > 1e-9) { f = false; console.log('  不一致', k, BB.infieldBase(+k) * 100, tbl[k]); }
as(f, '基本確率の式が表と一致（走力30以下は0%、走力80で20%、100超は1につき約0.36%）');
function run(speed, n) {
  // 実際の試合を何試合も回す：自校の全員の走力をspeedにして、打つ（見送り・スイングの割合も実際の試合と同じ）
  S.players.forEach(p => { p.speed = speed; });
  let g = 0, inf = 0, hit = 0, guard = 0;
  while (g < n && guard++ < 400000) {
    BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; let k = 0;
    // 相手の守備側：ゲームで当たる相手の強さの平均的な分布（強さ46±8）で毎試合つくる（走力ごとの平均内野安打率は、この平均的な守備側で基本確率になる）
    { const str = Math.max(30, Math.min(62, Math.round(46 + BB.gauss() * 8))), o = BB.genTeam('相手', S.pref, str); m.them = { name: o.name, pref: o.pref, players: o.players, lineup: o.lineup, pitcher: BB.normalizeTeam(o).pitcher, str: o.str }; m._def = null; }
    while (!m.finished && BB.battingSide(m) === 'us' && k++ < 200 && g < n) {
      const p = BB.genPitch(m); const dd = Math.max(Math.abs(p.zx), Math.abs(p.zy));
      const sw = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (dd < 1.5 ? 0.3 : 0.08);
      const empty = !m.bases[0] && !m.bases[1] && !m.bases[2];   // 内野安打の基本確率は、走者なし（一塁へ投げる場面）で決める
      BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }).forEach(e => { if (e.type === 'play' && e.kind === 'ground' && !e.bunt && empty) { g++; if (e.hitType) hit++; if (e.infield) inf++; } });
    }
    S.match = null;
  }
  return { g, inf, hit, r: inf / Math.max(1, g - (hit - inf)) * 100 };   // 内野手が捕ったゴロ（内野を抜けたヒットを除く）のうち、内野安打になった割合
}
const res = {};
for (const sp of [40, 41, 42, 50, 60, 70, 75, 79, 80, 81, 90, 100]) { res[sp] = run(sp, N); const r = res[sp]; console.log(`走力${sp}: ゴロ${r.g} 内野安打${r.inf} 内野安打率 ${r.r.toFixed(2)}%（基本 ${(BB.infieldBase(sp) * 100).toFixed(1)}%） ゴロ全体の安打率 ${(r.hit / r.g * 100).toFixed(1)}%`); }
const se = (a) => Math.sqrt(0.2 * 0.8 / a.g) * 100;
// 内野手が捕ったゴロのうち内野安打になる割合（走者なし）が、基本確率になる（打球の弱さ〈ボテボテ〉でも内野安打の出やすさが変わるので、打者のチームによって±15%ほどぶれる）
for (const sp of [40, 50, 60, 70, 80, 90, 100]) { const base = BB.infieldBase(sp) * 100, r = res[sp].r; as(Math.abs(r - base) < Math.max(0.8, 0.18 * base), `走力${sp}：実測 ${r.toFixed(2)}% が基本 ${base.toFixed(1)}% の近く（±18%以内）`); }
// 内野を抜けるヒットは打球だけで決まり、走力で変わらない。内野安打はそこに上乗せされる
{ const th = sp => (res[sp].hit - res[sp].inf) / res[sp].g * 100, tot = sp => res[sp].hit / res[sp].g * 100;
  console.log('  内野を抜けるヒット：' + [40, 60, 80, 100].map(sp => '走力' + sp + ' ' + th(sp).toFixed(1) + '%').join('　') + '／ゴロのヒット合計：' + [40, 60, 80, 100].map(sp => '走力' + sp + ' ' + tot(sp).toFixed(1) + '%').join('　'));
  as(Math.abs(th(40) - th(100)) < 1.2 && Math.abs(th(60) - th(80)) < 1.2, '内野を抜けるヒットの割合は走力で変わらない');
  as(tot(100) > tot(80) && tot(80) > tot(60) && tot(60) > tot(40) && Math.abs((tot(100) - tot(40)) - (res[100].inf - res[40].inf) / res[40].g * 100) < 1.5, '内野安打のぶんだけ、ゴロのヒットの合計が増える（上乗せ）'); }
for (const [a, b] of [[40, 41], [79, 80], [80, 81], [41, 42]]) { if (!res[a] || !res[b]) continue; console.log(`  差 走力${a}→${b}: ${(res[b].r - res[a].r).toFixed(2)}ポイント（期待 +0.5）`); }
as(res[41].r + 0.0 > res[40].r - 1 && res[100].r > res[80].r && res[80].r > res[60].r && res[60].r > res[40].r, '走力が高いほど内野安打率が高い（単調）');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
