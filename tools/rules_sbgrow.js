// 盗塁の成長：1試合で2〜4盗塁した選手の走力がどれだけ上がるか  node tools/rules_sbgrow.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const res = {};
for (const sb of [1, 2, 3, 4]) {
  let up = 0, zero = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart');
    const e = m.us.lineup[Math.floor(Math.random() * 9)]; const p = S.players.find(x => x.id === e.pid);
    for (const k in m.box[e.pid]) if (typeof m.box[e.pid][k] === 'number' && k !== 'seq') m.box[e.pid][k] = 0; m.box[e.pid].SB = sb;
    const sp = Math.min(p.speed, 60); p.speed = sp; const before = p.speed;
    BB.applyGrowth(S, m, true); n++; up += p.speed - before; if (p.speed === before) zero++;
  }
  res[sb] = { avg: up / n, zero: zero / n };
  console.log(`  盗塁${sb}回：走力の上昇 平均${(up / n).toFixed(2)}　上がらなかった試合 ${(zero / n * 100).toFixed(0)}%`);
}
as(res[2].avg >= 1.5 && res[3].avg >= 2.2 && res[4].avg >= 3, '2〜4盗塁した試合は、走力がはっきり上がる（2回で+1.5以上、3回で+2.2以上、4回で+3以上）');
as(res[2].zero <= 0.2 && res[4].zero <= 0.05, '上がらない試合はほとんどない');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
