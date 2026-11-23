// 試合後の成長（公式戦）の大きさ、覚醒の仕様の確認   node tools/rules_growth17.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
function avgGrowth(prob, n) {
  const save = BB.OFFICIAL_GROWTH; BB.OFFICIAL_GROWTH = prob; let sum = 0, cnt = 0;
  for (let i = 0; i < n; i++) {
    const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart');
    const by = BB.byId(S), before = {}; m.us.lineup.forEach(e => { before[e.pid] = BB.STAT_KEYS.reduce((a, k) => a + by[e.pid][k], 0); });
    BB.applyGrowth(S, m, true); m.us.lineup.forEach(e => { sum += BB.STAT_KEYS.reduce((a, k) => a + by[e.pid][k], 0) - before[e.pid]; cnt++; });
  }
  BB.OFFICIAL_GROWTH = save; return sum / cnt;
}
const a = avgGrowth(0.38, 700), b = avgGrowth(0.646, 700);
console.log(`  1人・1試合あたりの能力の合計の上昇：以前の設定 ${a.toFixed(2)} → 今回 ${b.toFixed(2)}（${(b / a).toFixed(2)}倍）`);
as(b / a > 1.55 && b / a < 1.85, '試合後の成長が約1.7倍');
// 覚醒
let n = 0, trajUp = 0, bad = 0, ranges = { meet: [99, 0], power: [99, 0], speed: [99, 0] };
for (let i = 0; i < 4000; i++) {
  const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; BB.simWhole(m, 'smart');
  const p = S.players.find(x => x.id === m.us.lineup[0].pid); ['meet', 'power', 'speed'].forEach(k => { p[k] = 40; }); p.traj = 2;
  const save = BB.AWAKEN_PER_GAME; BB.AWAKEN_PER_GAME = 9; const list = BB.rollAwakening(S, m); BB.AWAKEN_PER_GAME = save;
  const mine = list.find(x => x.pid === p.id); if (!mine) continue; n++;
  ['meet', 'power', 'speed'].forEach(k => { const u = mine.ups.find(z => z.k === k); if (!u) { bad++; return; } const d = u.after - u.before; if (d < 5 || d > 10) bad++; ranges[k][0] = Math.min(ranges[k][0], d); ranges[k][1] = Math.max(ranges[k][1], d); });
  if (mine.ups.some(z => z.k === 'traj')) trajUp++; if (mine.ups.some(z => !['meet', 'power', 'speed', 'traj'].includes(z.k))) bad++;
}
console.log(`  覚醒${n}人：弾道が上がった割合 ${(trajUp / n * 100).toFixed(1)}%　上がり幅 ミート${ranges.meet} パワー${ranges.power} 走力${ranges.speed}`);
as(bad === 0, 'ミート・パワー・走力は必ず（100%）それぞれ5〜10上がる。ほかの能力は上がらない');
as(Math.abs(trajUp / n - 0.5) < 0.04, '弾道は約50%で上がる');
as(ranges.meet[0] === 5 && ranges.meet[1] === 10, '上がり幅は5〜10の全体にばらつく');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
