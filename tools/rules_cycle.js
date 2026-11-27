// サイクルヒット（試合でも）：1試合で単打・二塁打・三塁打・本塁打 → 検出して、試合後にボーナスの成長
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const mk = () => { const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); } BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart'); return { S, m }; };
// 検出：applyPA を直接通す（1打席ずつ結果を与える）
{ const { S, m } = mk(); const pid = m.us.lineup[0].pid; let n = 0;
  const m2 = BB.createMatch ? null : null;
  // 打席結果を作って記録する関数は内部なので、箱ひげ（box）に近い形で検証：ev.cycle は applyPA が付ける。ここでは新しい試合で、1番打者に4種類の安打を与える
  const S2 = BB.newGame('B', '神奈川'); BB.startMatch(S2, 'practice', S2.players[0].id); const mm = S2.match; mm.tokkun = false; mm.usHome = false; mm.half = 'top'; mm.us.lineup = S2.lineup.slice(); mm.box = mm.box || {};
  const b = BB.currentBatter(mm); mm.box[b.id] = BB.emptyStats(); mm.box[b.id].seq = [];
  const apply = (type) => { mm.order.us = 0; mm.outs = 0; mm.bases = [null, null, null]; return BB._applyPA(mm, { text: 't', short: type, kind: 'ground', hitType: type, newBases: [null, null, null], scored: [], outsAdd: 0, batterTo: type === '1B' ? 1 : type === '2B' ? 2 : type === '3B' ? 3 : 4, stat: {} }); };
  const evs = ['1B', '2B', '3B', 'HR'].map(apply);
  console.log(JSON.stringify(evs.map(e => e && [e.type, !!e.cycle])), JSON.stringify(mm.box[b.id]).slice(0,120), mm.cycleBy);
  as(evs.slice(0, 3).every(e => !e.cycle) && evs[3].cycle === true && mm.cycleBy[b.id] === 1, 'サイクルヒットを達成した打席で、ev.cycle が立つ（一度だけ）');
  const again = apply('HR'); as(!again.cycle, '達成後に本塁打を打っても、もう一度は出ない');
}
// 試合後の成長：サイクルを打った選手にだけ、特訓と同じボーナス（ミート・パワー・走力、弾道）
{ let gW = 0, gN = 0, trajW = 0, n = 150;
  for (let i = 0; i < n; i++) { for (const cyc of [true, false]) { const { S, m } = mk(); const e0 = m.us.lineup[0], p = S.players.find(x => x.id === e0.pid); ['meet', 'power', 'speed'].forEach(k => { p[k] = 45; }); const b0 = p.meet + p.power + p.speed, t0 = p.traj; m.box[e0.pid].H = 0; if (cyc) { m.cycleBy = {}; m.cycleBy[e0.pid] = 1; }
    const g = BB.applyGrowth(S, m, true); const x = g.find(y => y.pid === e0.pid); const d = (x.after.meet + x.after.power + x.after.speed) - (x.before.meet + x.before.power + x.before.speed); if (cyc) { gW += d; trajW += x.after.traj - x.before.traj; } else gN += d; } }
  console.log('  サイクルあり 平均 +' + (gW / n).toFixed(2) + '（ミパ走合計）  なし +' + (gN / n).toFixed(2) + '  弾道+' + (trajW / n).toFixed(2));
  as(gW / n > gN / n + 5, 'サイクルヒットを打つと、試合後の成長にボーナスが付く（ミート・パワー・走力の合計で特訓と同じ量）'); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
