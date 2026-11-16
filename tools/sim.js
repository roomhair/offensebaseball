// ヘッドレス検証：node tools/sim.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
require('../src/data.js'); require('../src/engine.js'); require('../src/season.js');
const BB = globalThis.BB;
function teamMatch(strUs, strThem, n) {
  const agg = BB.emptyStats(); let runsUs = 0, runsThem = 0, wins = 0, innings = 0, E = 0;
  for (let i = 0; i < n; i++) {
    const A = BB.genTeam('A', 'x', strUs), B = BB.genTeam('B', 'x', strThem);
    const m = BB.createMatch({ kind: 'test', year: 2026, us: { name: 'A', players: A.players, lineup: A.lineup }, them: { name: 'B', players: B.players, lineup: B.lineup } });
    BB.simWhole(m, 'smart');
    for (const k in m.box) BB.addStats(agg, m.box[k]);
    runsUs += m.R.us; runsThem += m.R.them; if (m.winner === 'us') wins++; innings += m.inning; E += m.E.them;
  }
  const c = BB.calc(agg);
  console.log(`us${strUs} vs ${strThem}: R/G ${(runsUs/n).toFixed(2)}-${(runsThem/n).toFixed(2)} win ${(wins/n*100).toFixed(0)}% AVG ${BB.fmt3(c.avg)} OBP ${BB.fmt3(c.obp)} SLG ${BB.fmt3(c.slg)} K% ${(agg.SO/agg.PA*100).toFixed(1)} BB% ${((agg.BB+agg.HBP)/agg.PA*100).toFixed(1)} HR/G ${(agg.HR/n).toFixed(2)} 2B/G ${(agg.D/n).toFixed(2)} 3B/G ${(agg.T/n).toFixed(2)} SB ${(agg.SB/n).toFixed(2)} CS ${(agg.CS/n).toFixed(2)} SH ${(agg.SH/n).toFixed(2)} SF ${(agg.SF/n).toFixed(2)} E/G ${(E/n).toFixed(2)} inn ${(innings/n).toFixed(2)}`);
}
const mode = process.argv[2] || 'match';
if (mode === 'match') {
  for (const [a, b] of [[50, 50], [40, 40], [60, 60], [50, 40], [50, 60], [70, 50], [30, 50]]) teamMatch(a, b, 400);
}
if (mode === 'career') {
  let S = BB.newGame('テスト高校', '神奈川');
  const years = +process.argv[3] || 10; const summary = [];
  for (let y = 0; y < years; y++) {
    BB.startMatch(S, 'practice'); BB.simWhole(S.match, 'smart'); BB.finishMatch(S);
    BB.enterTournament(S);
    let g = 0;
    while (S.phase === 'pref' || S.phase === 'nat') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) throw 'loop'; }
    const res = BB.retireSeniors(S);
    summary.push(`${S.year} ${res.result}  drafted: ${res.retirees.filter(r=>r.rank).map(r=>r.name+'('+r.label+','+r.ev.total+')').join(' ')} | seniors max eval ${Math.max(...res.retirees.map(r=>r.ev.total))}`);
    BB.newYear(S);
  }
  console.log(summary.join('\n'));
  // 追加でプロ年数を進める
  for (let y = 0; y < 12; y++) { S.year++; BB.simulateProSeason(S, S.year - 1 + 1 - 1 + 0 || S.year); }
  for (const p of S.pros.slice(0, 6)) {
    console.log(`\n${p.name} ${p.draftLabel} ${p.draftTeam} pot ${p.potential.toFixed(2)} status ${p.status} retire ${p.retireYear}`);
    for (const s of p.seasons) { const c = BB.calc(s); console.log(`  ${s.year}(${s.n}) ${s.age}歳 ${s.team} G${s.G} PA${s.PA} ${BB.fmt3(c.avg)} HR${s.HR} RBI${s.RBI} SB${s.SB} OPS${BB.fmt3(c.ops)}`); }
    const t = BB.proTotals(p), c = BB.calc(t); console.log(`  通算 G${t.G} ${BB.fmt3(c.avg)} H${t.H} HR${t.HR} RBI${t.RBI} OPS${BB.fmt3(c.ops)}`);
  }
  console.log('serialized KB', (BB.serialize(S).length / 1024).toFixed(0));
}
if (mode === 'pro') {
  // 多数の架空ドラフト選手でプロ成績分布を検証
  const S = { pros: [], year: 2026 };
  for (let i = 0; i < 300; i++) {
    const rank = 1 + (i % 7);
    const base = [0, 66, 63, 61, 59, 57, 56, 54][rank];
    const p = BB.genPlayer({ grade: 3, pos: BB.pick(BB.POSITIONS), base, spread: 6, year: 2026 });
    const ab = { traj: p.traj }; BB.STAT_KEYS.forEach(k => ab[k] = p[k]);
    S.pros.push({ id: p.id, name: p.name, draftYear: 2026, draftRank: rank, team: 'X', teamHistory: [], ability: ab, potential: p.potential, birthYear: 2008, status: rank === 7 ? '育成' : '現役', seasons: [], zeroYears: 0 });
  }
  for (let y = 2027; y < 2050; y++) BB.simulateProSeason(S, y);
  const byRank = {};
  let regs = BB.emptyStats(), maxHR = 0, maxAvg = 0;
  for (const p of S.pros) {
    const t = BB.proTotals(p);
    (byRank[p.draftRank] = byRank[p.draftRank] || []).push(t);
    for (const s of p.seasons) if (s.PA >= 443) { BB.addStats(regs, s); maxHR = Math.max(maxHR, s.HR); maxAvg = Math.max(maxAvg, BB.calc(s).avg); }
  }
  for (const r in byRank) {
    const a = byRank[r]; const g = a.map(t => t.G).sort((x, y) => x - y);
    console.log(`rank${r}: median G ${g[a.length >> 1]} ≥1000G ${a.filter(t => t.G >= 1000).length}/${a.length} 0G ${a.filter(t => t.G === 0).length} maxHRcareer ${Math.max(...a.map(t => t.HR))}`);
  }
  const c = BB.calc(regs);
  console.log(`regular seasons: n=${(regs.PA/550).toFixed(0)} AVG ${BB.fmt3(c.avg)} OPS ${BB.fmt3(c.ops)} HR/550PA ${(regs.HR/regs.PA*550).toFixed(1)} maxHR ${maxHR} maxAVG ${BB.fmt3(maxAvg)} SB/550 ${(regs.SB/regs.PA*550).toFixed(1)}`);
}
if (mode === 'human') {
  // 人間のプレイを模したタイミング打撃（err ~ N(0, sd)）
  const sd = +process.argv[3] || 55;
  function humanPlay(m) {
    let g = 0;
    while (!m.finished && g++ < 5000) {
      if (BB.battingSide(m) !== 'us') { BB.autoPA(m); continue; }
      const p = BB.genPitch(m);
      const dist = Math.max(Math.abs(p.zx), Math.abs(p.zy));
      let swing = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (dist < 1.3 ? 0.35 : 0.1);
      BB.userPitch(m, p, swing ? { act: 'swing', err: BB.gauss() * sd } : { act: 'take' });
    }
  }
  for (const [a, b] of [[50, 50], [40, 40], [60, 60], [50, 60]]) {
    const agg = BB.emptyStats(); let ru = 0, rt = 0, w = 0; const n = 300;
    for (let i = 0; i < n; i++) {
      const A = BB.genTeam('A', 'x', a), B = BB.genTeam('B', 'x', b);
      const m = BB.createMatch({ kind: 'test', year: 2026, us: { name: 'A', players: A.players, lineup: A.lineup }, them: { name: 'B', players: B.players, lineup: B.lineup } });
      humanPlay(m); for (const k in m.box) BB.addStats(agg, m.box[k]); ru += m.R.us; rt += m.R.them; if (m.winner === 'us') w++;
    }
    const c = BB.calc(agg);
    console.log(`human sd${sd} us${a} vs ${b}: R ${(ru/n).toFixed(2)}-${(rt/n).toFixed(2)} win ${(w/n*100).toFixed(0)}% AVG ${BB.fmt3(c.avg)} OBP ${BB.fmt3(c.obp)} SLG ${BB.fmt3(c.slg)} K% ${(agg.SO/agg.PA*100).toFixed(1)} BB% ${((agg.BB+agg.HBP)/agg.PA*100).toFixed(1)} HR/G ${(agg.HR/n).toFixed(2)} pitches/PA ${'-'}`);
  }
}
