// 盗塁の成功率：平均的な捕手・球速で、走力50＝45%、走力80＝70%。走力1あたり均等に上がる。下限1%・上限99%。三盗は二盗の約6割   node tools/rules_steal.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
function setup(speed, base) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.outs = 0;
  m.them.players.forEach(p => { p.arm = 50; p.field = 50; p.catch = 50; p.throws = 'R'; p.apt = {}; BB.FIELD_POS.forEach(pos => { p.apt[pos] = 'A'; }); });   // 守備適性の減点をなくして、平均的な守備側にする
  const pt = m.them.players.find(x => x.id === m.them.pitcher); if (pt) BB.pitOf(pt).v = 131;   // 投球速度（球速）125km/h＝平均（pitOf.v−6）
  const ps = S.players.filter(x => x.id !== BB.currentBatter(m).id);
  m.bases = [0, 1, 2].map(k => base === k ? { pid: ps[k].id, name: 'R' + k, speed } : null);
  m._def = null; return m;
}
const pr = (speed, base) => { const m = setup(speed, base); const v = BB.stealProb(m, 125); S.match = null; return v * 100; };
console.log('  二盗（平均的な捕手・球速125km/h）：', [1, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 140].map(sp => `走力${sp}=${pr(sp, 0).toFixed(1)}%`).join(' '));
as(Math.abs(pr(50, 0) - 45) < 1.2, '走力50＝45%（守備の適性による減点のぶれを含む）');
as(Math.abs(pr(80, 0) - 70) < 1.2, '走力80＝70%（同上）');
let step = [], mono = true; for (let sp = 20; sp < 110; sp++) { const d = pr(sp + 1, 0) - pr(sp, 0); step.push(d); if (d <= 0) mono = false; }
as(mono && Math.max(...step) - Math.min(...step) < 0.01, `走力が1上がるごとに、成功率は均等に上がる（1あたり${Math.min(...step).toFixed(3)}〜${Math.max(...step).toFixed(3)}ポイント）`);
as(pr(1, 0) >= 1 && pr(1, 0) <= 99 && pr(300, 0) <= 99 && pr(-200, 0) >= 1 && pr(-200, 0) < 1.0001 && pr(300, 0) > 98.9, '下限1%・上限99%');
as(Math.abs(pr(70, 1) / pr(70, 0) - 0.6) < 0.01 && Math.abs(pr(50, 1) / pr(50, 0) - 0.6) < 0.01, '三盗は二盗の約6割');
// 実際に盗塁して、成功率が式どおりか
function sim(speed, n) { let su = 0, t = 0; for (let i = 0; i < n; i++) { const m = setup(speed, 0); m.them.pitcher; const e = BB.userAction(m, 'steal'); if (e && e.type === 'steal') { t++; if (e.success) su++; } S.match = null; } return su / t * 100; }
for (const sp of [50, 80]) { const r = sim(sp, 6000), want = pr(sp, 0); as(Math.abs(r - want) < 3, `走力${sp}：実測 ${r.toFixed(1)}%（式 ${want.toFixed(1)}%。投手の球速により前後）`); }
// 守備側の影響度の重み：球速40%・捕手の肩40%・捕手の守備力15%・二遊間の捕球5%（各要素を「能力10ポイント分」だけ良くしたときの成功率の下がり方の比）
function dp(modify) { const m = setup(60, 0); modify(m); m._def = null; const v = BB.stealProb(m, 125) * 100; S.match = null; return v; }
const base0 = dp(() => {});
const dArm = base0 - dp(m => { const c = m.them.players.find(x => x.id === m.them.lineup.find(e => e.pos === '捕').pid); c.arm += 10; });
const dField = base0 - dp(m => { const c = m.them.players.find(x => x.id === m.them.lineup.find(e => e.pos === '捕').pid); c.field += 10; });
const dMid = base0 - dp(m => { ['二', '遊'].forEach(pos => { const c = m.them.players.find(x => x.id === m.them.lineup.find(e => e.pos === pos).pid); c.catch += 10; }); });
const base1 = (() => { const m = setup(60, 0); const v = BB.stealProb(m, 125) * 100; S.match = null; return v; })();
const dKmh = base1 - (() => { const m = setup(60, 0); const v = BB.stealProb(m, 125 + 10 / BB.STEAL_KMH_PTS) * 100; S.match = null; return v; })();
const tot = dKmh + dArm + dField + dMid;
console.log(`  能力10ポイント分の改善で下がる成功率：球速 ${dKmh.toFixed(2)}pt（${(dKmh / tot * 100).toFixed(0)}%）／捕手の肩 ${dArm.toFixed(2)}pt（${(dArm / tot * 100).toFixed(0)}%）／捕手の守備力 ${dField.toFixed(2)}pt（${(dField / tot * 100).toFixed(0)}%）／二遊間の捕球 ${dMid.toFixed(2)}pt（${(dMid / tot * 100).toFixed(0)}%）`);
as(Math.abs(dKmh / tot - 0.40) < 0.02 && Math.abs(dArm / tot - 0.40) < 0.02 && Math.abs(dField / tot - 0.15) < 0.02 && Math.abs(dMid / tot - 0.05) < 0.02, '守備側の影響度が 球速40%・捕手の肩40%・捕手の守備力15%・二遊間の捕球5% になっている');
// 攻撃側は走力だけ：走力以外（打撃能力など）を変えても成功率は変わらない
{ const m = setup(60, 0); const a = BB.stealProb(m, 125); const b0 = BB.currentBatter(m); const r = m.bases[0]; S.players.forEach(p => { p.meet = 99; p.power = 99; p.arm = 99; p.field = 99; p.catch = 99; }); m._def = null; const b = BB.stealProb(m, 125); S.match = null; as(Math.abs(a - b) < 1e-9, '攻撃側は走力だけが影響する（ほかの能力を変えても成功率は同じ）'); }
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
