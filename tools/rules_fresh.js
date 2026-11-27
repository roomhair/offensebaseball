// 新入部員：部員A〜Cの3セットから1つ選ぶ   node tools/rules_fresh.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
let good = true, cnts = [];
for (let t = 0; t < 40; t++) {
  const S = BB.newGame('A', '神奈川');
  while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); let g = 0; while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) break; }
  BB.retireSeniors(S); const before = S.players.length, yr = S.year;
  BB.beginNewYear(S);
  const sets = S.freshSets; cnts.push(sets.length);
  if (S.phase !== 'freshmen' || sets.length !== 3 || S.players.length !== before) good = false;
  if (!(sets[0].length === sets[1].length && sets[1].length === sets[2].length && sets[0].length > 0)) good = false;
  const ids = new Set(); sets.forEach(a => a.forEach(p => { if (ids.has(p.id)) good = false; ids.add(p.id); if (p.grade !== 1) good = false; }));
  const names = new Set(); S.players.forEach(p => names.add(p.name)); let dupName = false; sets.forEach(a => a.forEach(p => { if (names.has(p.name)) dupName = true; names.add(p.name); })); if (dupName) good = false;
  const pick = t % 3, chosen = sets[pick].map(p => p.id);
  const r = BB.chooseFreshmen(S, pick);
  if (S.phase !== 'preseason' || S.players.length !== before + chosen.length || !chosen.every(id => S.players.some(p => p.id === id)) || S.freshSets) good = false;
  const other = sets[(pick + 1) % 3].map(p => p.id); if (other.some(id => S.players.some(p => p.id === id))) good = false;
  if (S.players.length !== BB.ROSTER) good = false;
  if (!S.season.newcomers || S.season.newcomers.length !== chosen.length) good = false;
  if (S.lineup.length === 0) good = false;
}
as(good, '引退後の新年度：3セット（同じ人数・1年生・名前の重複なし）→ 選んだ1セットだけが入部し、部員は10人、新年度が始まる（40回）');
// 従来のAPI（自動で1セット目）も動く
const S2 = BB.newGame('A', '神奈川'); while (S2.phase === 'preseason') { BB.startMatch(S2, 'practice', S2.players[0].id); BB.simWhole(S2.match, 'smart'); BB.finishMatch(S2); }
BB.enterTournament(S2); let gg = 0; while (S2.phase === 'pref' || S2.phase === 'nat') { BB.startMatch(S2, S2.phase); BB.simWhole(S2.match, 'smart'); BB.finishMatch(S2); if (++gg > 20) break; }
BB.retireSeniors(S2); const r2 = BB.newYear(S2); as(r2 && S2.phase === 'preseason' && S2.players.length === BB.ROSTER, 'BB.newYear（テスト用）は、1セット目を自動で選んで新年度を始める');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
