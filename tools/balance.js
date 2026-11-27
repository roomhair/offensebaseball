// バランス確認：人間のタイミング打撃を模して、複数年の通し（特訓→県予選→全国→引退→新年度）を何本も回す
// node tools/balance.js [本数=40] [年数=6] [タイミングのぶれms=90]
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB;
const RUNS = +process.argv[2] || 40, YEARS = +process.argv[3] || 6, SD = +process.argv[4] || 90;
function humanPlay(m) {
  let g = 0;
  while (!m.finished && g++ < 20000) {
    if (BB.battingSide(m) !== 'us') { BB.autoPA(m); continue; }
    const p = BB.genPitch(m);
    const dist = Math.max(Math.abs(p.zx), Math.abs(p.zy));
    const swing = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (dist < 1.5 ? 0.3 : 0.08);
    BB.userPitch(m, p, swing ? { act: 'swing', err: BB.gauss() * SD } : { act: 'take' });
  }
}
const KEYS = ['meet', 'power', 'speed', 'arm', 'field', 'catch'];
const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const res = { prefW: 0, prefG: 0, natW: 0, natG: 0, prefChamp: 0, natChamp: 0, seasons: 0, R: 0, RA: 0, G: 0, agg: BB.emptyStats(), lowAgg: BB.emptyStats(), highAgg: BB.emptyStats(), drafted: 0 };
const byYear = {}, seniorsAt = [];
const meanStats = (ps) => avg(ps.map((p) => avg(KEYS.map((k) => p[k]))));
for (let r = 0; r < RUNS; r++) {
  const S = BB.newGame('テスト高校', '神奈川');
  for (let y = 0; y < YEARS; y++) {
    (byYear[y] = byYear[y] || []).push(meanStats(S.players));
    while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[Math.floor(Math.random() * S.players.length)].id); humanPlay(S.match); BB.finishMatch(S); }
    BB.enterTournament(S);
    let g = 0;
    while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') {
      const kind = S.phase; BB.startMatch(S, kind); const m = S.match;
      // 打者の能力帯ごとの成績（試合開始時のミート＋パワーの平均で、低い＝55未満／高い＝70以上）
      const band = {}; m.us.lineup.forEach((e) => { const p = BB.playerById(m, 'us', e.pid); const v = (p.meet + p.power) / 2; band[e.pid] = v < 55 ? 'low' : v >= 70 ? 'high' : 'mid'; });
      humanPlay(m);
      for (const k in m.box) { BB.addStats(res.agg, m.box[k]); if (band[k] === 'low') BB.addStats(res.lowAgg, m.box[k]); if (band[k] === 'high') BB.addStats(res.highAgg, m.box[k]); }
      res.R += m.R.us; res.RA += m.R.them; res.G++; res[kind+'R'] = (res[kind+'R']||0) + m.R.us; res[kind+'RA'] = (res[kind+'RA']||0) + m.R.them;
      if (kind === 'pref') { res.prefG++; if (m.winner === 'us') res.prefW++; } else { res.natG++; if (m.winner === 'us') res.natW++; }
      BB.finishMatch(S); if (++g > 20) throw 'loop';
    }
    if (S.season.pref && S.season.pref.champion) res.prefChamp++;
    if (S.season.result === 'champion') res.natChamp++;
    res.seasons++;
    S.players.filter((p) => p.grade === 3).forEach((p) => seniorsAt.push(avg(KEYS.map((k) => p[k]))));
    const out = BB.retireSeniors(S); res.drafted += out.retirees.filter((x) => x.rank).length;
    BB.newYear(S);
  }
}
const c = BB.calc(res.agg), lo = BB.calc(res.lowAgg), hi = BB.calc(res.highAgg);
const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(1) + '%';
seniorsAt.sort((a, b) => a - b);
console.log(`県予選 勝率${pct(res.prefW, res.prefG)} 優勝${pct(res.prefChamp, res.seasons)} | 全国 勝率${pct(res.natW, res.natG)} 優勝${pct(res.natChamp, res.seasons)}`);
console.log(`得点/試合 ${(res.R / res.G).toFixed(2)} 失点/試合 ${(res.RA / res.G).toFixed(2)} | 打率${BB.fmt3(c.avg)} 出塁率${BB.fmt3(c.obp)} 長打率${BB.fmt3(c.slg)} 本塁打/試合${(res.agg.HR / res.G).toFixed(2)} 三振率${pct(res.agg.SO, res.agg.PA)}`);
console.log(`能力低い打者(ミパ<55) 打率${BB.fmt3(lo.avg)} OPS${BB.fmt3(lo.ops)} PA${res.lowAgg.PA} | 高い打者(>=70) 打率${BB.fmt3(hi.avg)} OPS${BB.fmt3(hi.ops)} PA${res.highAgg.PA}`);
console.log('部員の能力平均（年度の初め）: ' + Object.keys(byYear).map((y) => (+y + 1) + '年目 ' + avg(byYear[y]).toFixed(1)).join(' / '));
console.log(`引退時の3年生の能力平均: 10%点${seniorsAt[Math.floor(seniorsAt.length * 0.1)].toFixed(1)} 中央${seniorsAt[Math.floor(seniorsAt.length / 2)].toFixed(1)} 90%点${seniorsAt[Math.floor(seniorsAt.length * 0.9)].toFixed(1)} | ドラフト${(res.drafted / res.seasons).toFixed(2)}人/年`);
console.log(`県予選 得点${(res.prefR/res.prefG).toFixed(2)} 失点${(res.prefRA/res.prefG).toFixed(2)} | 全国 得点${(res.natR/Math.max(1,res.natG)).toFixed(2)} 失点${(res.natRA/Math.max(1,res.natG)).toFixed(2)} 試合${res.natG}`);
