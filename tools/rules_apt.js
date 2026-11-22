// 守備適性の向上：守っていると試合後に適性が上がることがあるか
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const L = BB.APT_LETTERS; let games = 0, ups = 0, bad = 0, byFrom = {}, atA = 0, lefty = 0;
for (let i = 0; i < 400; i++) {
  const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart');
  const before = {}; S.players.forEach(p => { before[p.id] = Object.assign({}, p.apt); });
  const lastLineup = m.us.lineup.map(e => ({ pid: e.pid, pos: e.pos }));
  const out = BB.finishMatch(S); games++;
  const g = (S.season.lastGrowth.growth || []).filter(x => x.apt);
  g.forEach(x => { ups++; const p = S.players.find(q => q.id === x.pid); const fi = L.indexOf(x.apt.from), ti = L.indexOf(x.apt.to); byFrom[x.apt.from] = (byFrom[x.apt.from] || 0) + 1; if (ti !== fi - 1 || p.apt[x.apt.pos] !== x.apt.to || before[p.id][x.apt.pos] !== x.apt.from) bad++; if (p.throws === 'L' && ['捕', '二', '三', '遊'].indexOf(x.apt.pos) >= 0) lefty++; });
  // 守っていない位置・Aの位置は変わらない
  S.players.forEach(p => { for (const pos in p.apt) if (p.apt[pos] !== before[p.id][pos]) { if (!lastLineup.some(e => e.pid === p.id && e.pos === pos)) bad++; } });
  lastLineup.forEach(e => { if (BB.aptOf(S.players.find(q => q.id === e.pid), e.pos) === 'A') atA++; });
}
console.log(`  ${games}試合：適性が上がった ${ups}回（1試合あたり ${(ups / games).toFixed(2)}人）　元の適性別 ${JSON.stringify(byFrom)}`);
as(ups > 0 && bad === 0, '守っていた位置の適性だけが、1段階ずつ上がる');
as(lefty === 0, '左投げの捕・二・三・遊は上がらない');
as(ups / games > 0.1 && ups / games < 3, '上がる頻度が極端でない');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
