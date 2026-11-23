// 盗塁の成功率：平均的な捕手・球速で、走力50＝45%、走力80＝70%。走力1あたり均等に上がる。下限1%・上限99%。三盗は二盗の約6割   node tools/rules_steal.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
function setup(speed, base) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.outs = 0;
  m.them.players.forEach(p => { p.arm = 50; p.field = 50; p.catch = 50; });
  const ps = S.players.filter(x => x.id !== BB.currentBatter(m).id);
  m.bases = [0, 1, 2].map(k => base === k ? { pid: ps[k].id, name: 'R' + k, speed } : null);
  m._def = null; return m;
}
const pr = (speed, base) => { const m = setup(speed, base); const v = BB.stealProb(m, 125); S.match = null; return v * 100; };
console.log('  二盗（平均的な捕手・球速125km/h）：', [1, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 140].map(sp => `走力${sp}=${pr(sp, 0).toFixed(1)}%`).join(' '));
as(Math.abs(pr(50, 0) - 45) < 0.5, '走力50＝45%');
as(Math.abs(pr(80, 0) - 70) < 0.5, '走力80＝70%');
let step = [], mono = true; for (let sp = 20; sp < 110; sp++) { const d = pr(sp + 1, 0) - pr(sp, 0); step.push(d); if (d <= 0) mono = false; }
as(mono && Math.max(...step) - Math.min(...step) < 0.01, `走力が1上がるごとに、成功率は均等に上がる（1あたり${Math.min(...step).toFixed(3)}〜${Math.max(...step).toFixed(3)}ポイント）`);
as(pr(1, 0) >= 1 && pr(1, 0) <= 99 && pr(300, 0) <= 99 && pr(-200, 0) >= 1 && pr(-200, 0) < 1.0001 && pr(300, 0) > 98.9, '下限1%・上限99%');
as(Math.abs(pr(70, 1) / pr(70, 0) - 0.6) < 0.01 && Math.abs(pr(50, 1) / pr(50, 0) - 0.6) < 0.01, '三盗は二盗の約6割');
// 実際に盗塁して、成功率が式どおりか
function sim(speed, n) { let su = 0, t = 0; for (let i = 0; i < n; i++) { const m = setup(speed, 0); m.them.pitcher; const e = BB.userAction(m, 'steal'); if (e && e.type === 'steal') { t++; if (e.success) su++; } S.match = null; } return su / t * 100; }
for (const sp of [50, 80]) { const r = sim(sp, 6000), want = pr(sp, 0); as(Math.abs(r - want) < 3, `走力${sp}：実測 ${r.toFixed(1)}%（式 ${want.toFixed(1)}%。投手の球速により前後）`); }
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
