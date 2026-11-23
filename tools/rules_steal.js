// 盗塁：二盗と三盗の成功率（三盗は二盗の約6割）  node tools/rules_steal.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
function rate(speed, bases, n) {
  let su = 0, tot = 0;
  for (let i = 0; i < n; i++) {
    BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.outs = 0;
    const ps = S.players.filter(x => x.id !== BB.currentBatter(m).id);
    m.bases = [0, 1, 2].map(k => bases[k] ? { pid: ps[k].id, name: 'R' + k, speed } : null);
    const e = BB.userAction(m, 'steal'); if (e && e.type === 'steal') { tot++; if (e.success) su++; }
    S.match = null;
  }
  return su / Math.max(1, tot) * 100;
}
for (const sp of [50, 70, 90]) {
  const r2 = rate(sp, [1, 0, 0], 8000), r3 = rate(sp, [0, 1, 0], 8000);
  console.log(`  走力${sp}：二盗 ${r2.toFixed(1)}%　三盗 ${r3.toFixed(1)}%　三盗/二盗 ${(r3 / r2).toFixed(2)}`);
  as(Math.abs(r3 / r2 - 0.6) < 0.05, `走力${sp}：三盗は二盗の約6割`);
}
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
