// ゴロの内野安打：走力ごとの内野安打率を大量のゴロで検証する  node tools/rules_inf.js [ゴロ数=20000] （環境変数 TEAM で相手を固定）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); const N = +process.argv[2] || 100000;
const S = process.env.TEAM && fs.existsSync(process.env.TEAM) ? BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8'))) : (() => { const x = BB.newGame('A', '神奈川'); while (x.phase === 'preseason') { BB.startMatch(x, 'practice', x.players[0].id); BB.simWhole(x.match, 'smart'); BB.finishMatch(x); } BB.enterTournament(x); BB.startMatch(x, 'pref'); x.match = null; return x; })();
let ok = true; const as = (c, msg) => { console.log(c ? 'ok  ' : 'NG  ', msg); if (!c) ok = false; };
// 式
const tbl = { 30: 0, 35: 1, 40: 2, 41: 2.3, 42: 2.6, 45: 3.5, 50: 5, 55: 7.5, 60: 10, 65: 15, 70: 20, 75: 22.5, 79: 24.5, 80: 25, 81: 25.5, 85: 27.5, 90: 30, 95: 32.5, 100: 35, 110: 40, 120: 45, 20: 0, 0: 0 };   // 足の遅い選手の内野安打を減らした表（走力80以上は従来どおり）
let f = true; for (const k in tbl) if (Math.abs(BB.infieldBase(+k) * 100 - tbl[k]) > 1e-9) { f = false; console.log('  不一致', k, BB.infieldBase(+k) * 100, tbl[k]); }
as(f, '基本確率の式が表と一致（走力30以下は0%、80以上は従来どおり）');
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
      BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }).forEach(e => { if (e.type === 'play' && e.kind === 'ground' && !e.bunt) { g++; if (e.hitType) hit++; if (e.infield) inf++; } });
    }
    S.match = null;
  }
  return { g, inf, hit, r: inf / g * 100 };
}
const res = {};
for (const sp of [40, 41, 42, 50, 60, 70, 75, 79, 80, 81, 90, 100]) { res[sp] = run(sp, N); const r = res[sp]; console.log(`走力${sp}: ゴロ${r.g} 内野安打${r.inf} 内野安打率 ${r.r.toFixed(2)}%（基本 ${(BB.infieldBase(sp) * 100).toFixed(1)}%） ゴロ全体の安打率 ${(r.hit / r.g * 100).toFixed(1)}%`); }
const se = (a) => Math.sqrt(0.2 * 0.8 / a.g) * 100;
// 守備位置ごとの係数（遊0.6・二0.65・一投0.8・三1.0）が掛かるので、実測は基本確率の約0.85倍（0.75〜1.0倍の範囲（走力70以上は従来どおりで1.0倍））になる
for (const sp of [40, 50, 60, 70, 80, 90, 100]) { const base = BB.infieldBase(sp) * 100, r = res[sp].r; as(sp >= 70 ? Math.abs(r - base) < Math.max(0.8, 3 * se(res[sp])) : (r > base * 0.75 - 0.3 && r < base * 1.0 + 0.3), `走力${sp}：実測 ${r.toFixed(2)}% が基本 ${base.toFixed(1)}% の0.75〜1.0倍の範囲（走力70以上は従来どおりで1.0倍）`); }
for (const [a, b] of [[40, 41], [79, 80], [80, 81], [41, 42]]) { if (!res[a] || !res[b]) continue; console.log(`  差 走力${a}→${b}: ${(res[b].r - res[a].r).toFixed(2)}ポイント（期待 +0.5）`); }
as(res[41].r + 0.0 > res[40].r - 1 && res[100].r > res[80].r && res[80].r > res[60].r && res[60].r > res[40].r, '走力が高いほど内野安打率が高い（単調）');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
