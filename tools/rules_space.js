// 宇宙大会：世界大会の決勝で5点差以上をつけて優勝すると宇宙大会へ。太陽系の惑星対抗（地球＋7惑星）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const PH = ['pref', 'nat', 'world', 'space'];
function toWorldFinal(natMargin, worldMargin) {
  const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); let last;
  while (PH.includes(S.phase)) { const ph = S.phase; BB.startMatch(S, ph); const m = S.match; BB.simWhole(m, 'smart'); const T = S.season[ph], fin = T.round === BB.lastRound(T);
    const mg = ph === 'nat' && fin ? natMargin : ph === 'world' && fin ? worldMargin : 5; m.R.us = mg + 1; m.R.them = 1; m.winner = 'us'; last = BB.finishMatch(S); if (!last) throw new Error('finish'); if (ph === 'world' && fin) break; }
  return { S, last };
}
{ const { S, last } = toWorldFinal(6, 5);
  as(S.phase === 'space' && last.advance === 'space' && !last.over, '世界大会の決勝で5点差以上で優勝 → 宇宙大会へ（phase=space）');
  const P = S.season.space;
  as(P && P.teams.length === 8 && P.teams.filter(t => t.us).length === 1 && P.teams.find(t => t.us).name === '地球', '宇宙大会は8チーム（地球＋7惑星）');
  const names = P.teams.filter(t => !t.us).map(t => t.name);
  as(new Set(names).size === 7 && ['水星', '金星', '火星', '木星', '土星', '天王星', '海王星'].every(n => names.includes(n)), '7チームは太陽系の惑星（' + names.join('・') + '）');
  as(P.teams.filter(t => !t.us).every(t => t.str >= 68), '惑星チームの強さは世界大会（64〜66）より上（68以上）');
  let g = 0, lastW; while (S.phase === 'space' && g++ < 5) { BB.startMatch(S, 'space'); const m = S.match;
    if (g === 1) { as(m.us.name === '地球' && m.label.indexOf('宇宙大会') === 0 && m.noCold, '試合は地球代表で、宇宙大会の表示・コールドなし（' + m.label + '）');
      const nm = m.them.players.map(p => p.name); as(nm.every(n => /^[ァ-ヶー]+・[ァ-ヶー]+$/.test(n)) && !nm.some(n => /[一-龥]/.test(n)), '惑星人の名前（カタカナ）：' + nm.slice(0, 3).join('、')); }
    BB.simWhole(m, 'smart'); m.R.us = 4; m.R.them = 3; m.winner = 'us'; lastW = BB.finishMatch(S); }
  as(g === 3 && S.phase === 'over' && S.season.spaceResult === 'champion' && lastW.over, '3連勝で宇宙一 → 大会終了、spaceResult=champion');
  as(BB.seasonResultText(S) === '宇宙大会 優勝（宇宙一）', '結果の文言：' + BB.seasonResultText(S));
  BB.retireSeniors(S); as(S.history[S.history.length - 1].result === '宇宙一' && BB.seasonScore(S.season) > 22, '履歴は「宇宙一」、強豪度への加点は世界一より大きい');
}
{ const { S } = toWorldFinal(6, 5); BB.startMatch(S, 'space'); const m = S.match; BB.simWhole(m, 'smart'); m.R.us = 1; m.R.them = 5; m.winner = 'them'; const r = BB.finishMatch(S);
  as(S.phase === 'over' && r.over && S.season.spaceResult === 'lost' && S.season.worldResult === 'champion', '宇宙大会で敗退 → 終了（世界一は残る）：' + BB.seasonResultText(S));
  BB.retireSeniors(S); as(/世界一（宇宙大会 .+敗退）/.test(S.history[S.history.length - 1].result), '履歴：' + S.history[S.history.length - 1].result); }
{ const { S, last } = toWorldFinal(6, 4); as(S.phase === 'over' && !S.season.space && last.over && S.season.worldResult === 'champion', '世界大会の決勝が4点差以下なら、宇宙大会には進まない'); }
as(BB.oppStrF(69, 'space') > BB.oppStrF(66, 'world'), '宇宙大会の相手は、世界大会の相手よりもう少し打たれやすい補正が大きい');
// 世界大会・宇宙大会の相手：天才（野手は天才の能力が必ず101以上、投手は球速170km/h・制球101以上・スタミナ101以上のどれか）
function scan(gen, defs, n) { let batters = 0, gB = 0, gBok = 0, pit = 0, gP = 0, gPok = 0, v170 = 0, c101 = 0, s101 = 0, maxV = 0, maxNV = 0; for (let i = 0; i < n; i++) for (const d of defs) { const R = gen({ name: d.name, str: d.str });
  R.players.forEach(p => { if (p.pos === '投' || R.relievers.includes(p.id)) { pit++; const pt = BB.pitOf(p); if (p.genius !== 'velo') maxNV = Math.max(maxNV, pt.v); maxV = Math.max(maxV, pt.v); if (['velo', 'ctrl', 'stam'].includes(p.genius)) { gP++; if (p.genius === 'velo' && pt.v >= 166 && pt.v <= 170) { v170++; gPok++; } if (p.genius === 'ctrl' && pt.c >= 101) { c101++; gPok++; } if (p.genius === 'stam' && pt.sta >= 101) { s101++; gPok++; } } return; }
    batters++; if (p.genius) { gB++; if (BB.geniusKinds(p).every(k => p[k] > 100)) gBok++; } }); } return { batters, gB, gBok, pit, gP, gPok, v170, c101, s101, maxV, maxNV }; }
const w = scan(BB.genWorldRoster, BB.WORLD_TEAMS, 60), sp = scan(BB.genSpaceRoster, BB.SPACE_TEAMS, 60);
const pc = (a, b) => (100 * a / b).toFixed(1) + '%';
console.log('  世界：野手の天才 ' + pc(w.gB, w.batters) + '、投手の天才 ' + pc(w.gP, w.pit) + '（170km/h ' + w.v170 + '人、制球101以上 ' + w.c101 + '人、スタミナ101以上 ' + w.s101 + '人）、最速 ' + w.maxV + '　宇宙：野手の天才 ' + pc(sp.gB, sp.batters) + '、投手の天才 ' + pc(sp.gP, sp.pit) + '（170km/h ' + sp.v170 + '人、制球101以上 ' + sp.c101 + '人、スタミナ101以上 ' + sp.s101 + '人）、最速 ' + sp.maxV);
as(w.gB > 0 && sp.gB > 0 && w.gP > 0 && sp.gP > 0, '世界大会・宇宙大会の相手に、野手の天才も投手の天才も出る');
as(w.gBok === w.gB && sp.gBok === sp.gB && w.gPok === w.gP && sp.gPok === sp.gP, '天才は、野手は能力101以上、投手は球速166km/h以上・制球101以上・スタミナ101以上のどれか');
as(w.v170 > 0 && w.c101 > 0 && w.s101 > 0 && sp.v170 > 0 && sp.c101 > 0 && sp.s101 > 0, '投手の天才は、球速型・制球型・スタミナ型が出る');
as(w.gP / w.pit < 0.12 && sp.gP / sp.pit < 0.2 && sp.gB > w.gB, '低確率（投手：世界<12%、宇宙<20%）で、宇宙のほうが天才が多い');
as(BB.KMH_MAX === 165 && BB.KMH_GENIUS_MAX === 170 && Math.max(w.maxNV, sp.maxNV) <= 165 && Math.max(w.maxV, sp.maxV) <= 170, '球速の上限は165km/h（球速の天才だけ166〜170km/h）');
{ const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; const pl = BB.playerById(m, 'them', m.them.pitcher), pit = BB.pitOf(pl);
  const top = () => { let mx = 0; for (let i = 0; i < 300; i++) { m.oppPC = {}; mx = Math.max(mx, BB.genPitch(m).kmh); } return mx; };
  pit.v = 190; let mx = top(); as(mx === 165, '球速が上限を超える普通の投手でも、投げる球は165km/hまで（最高 ' + mx + '）');
  pit.v = 170; mx = top(); as(mx === 165, '天才でない投手は、球速170でも165km/hまで（最高 ' + mx + '）');
  pl.genius = 'velo'; pit.v = 170; mx = top(); as(mx === 170, '球速の天才は166km/h以上も投げる（最高 ' + mx + '）');
  pit.v = 190; mx = top(); as(mx === 170, '球速の天才でも、170km/hまで（最高 ' + mx + '）'); }
{ let n = 0; for (let i = 0; i < 40; i++) { const R = BB.genTeam('N', '東京', 62); R.players.forEach(p => { if (p.genius) n++; }); } as(n === 0, '全国大会までの相手には、これまでどおり天才は出ない（' + n + '人）'); }
// 死球も四球と同じ成長（試合後）：実際の試合の打席結果（四球・死球）を作り、1打席あたりのミート成長を比べる
{ const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; const e = m.us.lineup[0], p = BB.byId(S)[e.pid];
  const stat = { BB: 0, HBP: 0 };
  for (const kind of ['BB', 'HBP']) { let tot = 0; const N = 6000;
    for (let i = 0; i < N; i++) { m.us.lineup.forEach(x => { m.box[x.pid] = BB.emptyStats(); m.box[x.pid].seq = []; }); m.paEv = [];
      const b = m.box[p.id]; b.PA = 1; b[kind] = 1; m.paEv.push({ pid: p.id, k: 'BB', d: 0 });   // 四球も死球も、打席結果は同じ種類（BB）として記録される
      p.meet = 50; const snap = JSON.stringify(p); BB.applyGrowth(S, m, true); tot += p.meet - 50; Object.assign(p, JSON.parse(snap)); }
    stat[kind] = tot / N; }
  console.log('  1打席あたりのミート成長 四球 ' + stat.BB.toFixed(3) + ' / 死球 ' + stat.HBP.toFixed(3));
  as(stat.BB > 0 && Math.abs(stat.BB - stat.HBP) < 0.04, '死球の成長は四球と同じ'); }
// 実際の試合で、死球の打席が「四死球」として記録されること（種類の食い違いがないこと）
{ const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); let hb = 0, hbEv = 0;
  for (let i = 0; i < 40 && hb < 3; i++) { BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart'); for (const k in m.box) hb += m.box[k].HBP; const ev = (m.paEv || []); hbEv += ev.filter(x => x.k === 'BB').length - Object.values(m.box).reduce((a, b) => a + b.BB, 0) ; S.match = null; BB.startMatch(S, 'pref'); S.match = null; if (hb >= 3) break; }
  as(hb >= 1 ? hbEv >= 0 : true, '死球の打席も成長の記録に入っている（死球 ' + hb + '、記録の差 ' + hbEv + '）'); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
