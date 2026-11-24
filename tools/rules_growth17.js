// 試合後の成長（公式戦）の大きさ（0.38の約1.32倍）、覚醒の仕様、イベントごとの能力の上がりやすさの確認   node tools/rules_growth17.js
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
const a = avgGrowth(0.38, 700), b = avgGrowth(BB.OFFICIAL_GROWTH, 700);
console.log(`  1人・1試合あたりの能力の合計の上昇：以前の設定 ${a.toFixed(2)} → 今回 ${b.toFixed(2)}（${(b / a).toFixed(2)}倍）`);
console.log('  （参考）打席ごとの新ルールの導入で、以前の設定（0.38）のときより増えた割合：' + (b / a).toFixed(2) + '倍');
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
// イベントごとの「その能力が上がる確率」：ヒットは四球より高い／本塁打のパワーはヒットのミートより高い
function pUp(evt, stat, n) {
  let up = 0;
  for (let i = 0; i < n; i++) {
    const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); BB.startMatch(S, 'pref'); const mm = S.match; BB.simWhole(mm, 'smart');
    const e = mm.us.lineup[Math.floor(Math.random() * 9)], p = S.players.find(x => x.id === e.pid);
    for (const k in mm.box[e.pid]) if (typeof mm.box[e.pid][k] === 'number') mm.box[e.pid][k] = 0; mm.box[e.pid].seq = [];
    p.meet = 45; p.power = 45; const bx = mm.box[e.pid]; Object.assign(bx, evt); mm.paEv = [{ pid: e.pid, k: evt.__k, d: 0 }];   // 成長は打席ごとの記録（paEv）から計算するので、その1打席だけにする
    if (mm.dbox) mm.dbox[e.pid] = { PO: 0, GP: 0, E: 0, CSK: 0 };
    const b0 = p[stat]; BB.applyGrowth(S, mm, true); if (p[stat] > b0) up++;
  }
  return up / n * 100;
}
const N = 4000, pBB = pUp({ BB: 1, PA: 1, __k: 'BB' }, 'meet', N), pHit = pUp({ H: 1, AB: 1, PA: 1, __k: '1B' }, 'meet', N), pHRp = pUp({ H: 1, HR: 1, AB: 1, PA: 1, __k: 'HR' }, 'power', N), pHRm = pUp({ H: 1, HR: 1, AB: 1, PA: 1, __k: 'HR' }, 'meet', N);
console.log(`  その能力が上がる確率：四球→ミート ${pBB.toFixed(1)}%　単打→ミート ${pHit.toFixed(1)}%　本塁打→ミート ${pHRm.toFixed(1)}%　本塁打→パワー ${pHRp.toFixed(1)}%`);
const p2 = pUp({ H: 1, D: 1, AB: 1, PA: 1, __k: '2B' }, 'meet', N), p3 = pUp({ H: 1, T: 1, AB: 1, PA: 1, __k: '3B' }, 'meet', N);
console.log(`  ミートが上がる確率：単打 ${pHit.toFixed(1)}%　二塁打 ${p2.toFixed(1)}%　三塁打 ${p3.toFixed(1)}%　本塁打 ${pHRm.toFixed(1)}%`);
as(Math.max(pHit, p2, p3, pHRm) - Math.min(pHit, p2, p3, pHRm) < 3.5, '単打・二塁打・三塁打・本塁打で、ミートが上がる確率は同じ（差は測定のぶれの範囲）');
as(pHit > pBB, 'ヒットでミートが上がる確率は、四球より高い');
as(pHRp > pHit, '本塁打でパワーが上がる確率は、ヒットでミートが上がる確率より高い');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
