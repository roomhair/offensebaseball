// 試合後の成長：1人・1試合あたりの能力ごとの平均上昇量   node tools/growstats.js [試合数=600]
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; const N = +process.argv[2] || 600; const keys = BB.STAT_KEYS;
const sum = {}, n = { v: 0 }; keys.forEach(k => { sum[k] = 0; }); sum.traj = 0;
for (let i = 0; i < N; i++) {
  const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart');
  const by = BB.byId(S), bef = {}; m.us.lineup.forEach(e => { bef[e.pid] = Object.assign({ traj: by[e.pid].traj }, ...keys.map(k => ({ [k]: by[e.pid][k] }))); });
  BB.applyGrowth(S, m, true);
  m.us.lineup.forEach(e => { n.v++; keys.concat(['traj']).forEach(k => { sum[k] += by[e.pid][k] - bef[e.pid][k]; }); });
}
const per = {}; keys.concat(['traj']).forEach(k => { per[k] = sum[k] / n.v; });
console.log('1人・1試合あたりの平均上昇：' + keys.concat(['traj']).map(k => `${BB.STAT_LABEL[k] || '弾道'} ${per[k].toFixed(3)}`).join('　'));
const off = (per.meet + per.power + per.speed) / 3, def = (per.field + per.arm + per.catch) / 3;
console.log(`  ミート・パワー・走力の平均 ${off.toFixed(3)}　守備・肩力・捕球の平均 ${def.toFixed(3)}　比 ${(def / off).toFixed(2)}`);
