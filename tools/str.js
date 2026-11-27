globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
require('../src/data.js'); require('../src/engine.js'); require('../src/pitching.js'); require('../src/body.js'); require('../src/season.js'); require('../src/scout.js');
const BB = globalThis.BB;
let S = BB.newGame('テスト高校', '神奈川');
const avg = (S) => { const by = BB.byId(S); let t = 0; for (const e of S.lineup) { const p = by[e.pid]; t += (p.meet + p.power + p.speed + p.arm + p.field + p.catch) / 6; } return (t / 9).toFixed(1); };
let reach = 0, champ = 0, N = +process.argv[2] || 20;
for (let y = 0; y < N; y++) {
  const a0 = avg(S);
  while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[Math.floor(Math.random() * S.players.length)].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  const a1 = avg(S);
  BB.enterTournament(S);
  while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  if (S.season.nat) reach++; if (S.season.result === 'champion') champ++;
  const r = BB.retireSeniors(S); console.log(S.year, 'lineupAvg', a0, '->', a1, r.result, 'drafted', r.retirees.filter(x=>x.rank).length + '/' + r.retirees.length, r.retirees.map(x=>x.ev.total).join(','));
  BB.newYear(S);
}
console.log('nat', reach, 'champ', champ);
