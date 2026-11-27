// 世界大会：全国大会の決勝で5点差以上をつけて優勝すると世界大会へ。8チーム（日本代表＋7か国）のトーナメント
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
function toNatFinal(margin) {
  const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); let last;
  while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { const ph = S.phase; BB.startMatch(S, ph); const m = S.match; BB.simWhole(m, 'smart'); const T = S.season[ph], fin = ph === 'nat' && T.round === BB.lastRound(T);
    m.R.us = fin ? margin + 1 : 5; m.R.them = fin ? 1 : 1; m.winner = 'us'; last = BB.finishMatch(S); if (!last) throw new Error('finish'); if (fin) break; }
  return { S, last };
}
// 5点差以上 → 世界大会へ
{ const { S, last } = toNatFinal(5);
  as(S.phase === 'world' && last.advance === 'world' && !last.over, '全国大会の決勝で5点差以上で優勝 → 世界大会へ進む（phase=world）');
  const W = S.season.world;
  as(W && W.teams.length === 8 && W.teams.filter(t => t.us).length === 1 && W.teams.find(t => t.us).name === '日本代表', '世界大会は8チーム（日本代表＋7チーム）');
  const names = W.teams.filter(t => !t.us).map(t => t.name);
  as(new Set(names).size === 7 && ['アメリカ', 'ドミニカ共和国', 'プエルトリコ'].every(n => names.includes(n)), '7チームは現実のWBC強豪国（' + names.join('・') + '）');
  as(W.teams.filter(t => !t.us).every(t => t.str >= 64), '7チームの強さは全国大会の強豪（57〜63）より一段上（64以上）');
  // 3連勝で世界一 → over → 引退へ
  let g = 0, lastW; while (S.phase === 'world' && g++ < 5) { BB.startMatch(S, 'world'); const m = S.match; if (g === 1) { as(m.us.name === '日本代表' && m.label.indexOf('世界大会') === 0 && m.noCold, '試合は日本代表で、世界大会の表示・コールドなし（' + m.label + '）'); const nm = BB.playerById(m, 'them', m.them.pitcher).name; as(/・/.test(nm), '相手選手は外国名（' + nm + '）'); const v = BB.pitOf(BB.playerById(m, 'them', m.them.pitcher)).v; console.log('  相手先発の最速', v); }
    BB.simWhole(m, 'smart'); m.R.us = 4; m.R.them = 3; m.winner = 'us'; lastW = BB.finishMatch(S); }
  as(g === 3 && S.phase === 'over' && S.season.worldResult === 'champion' && lastW.over, '3連勝で世界一 → 大会終了（phase=over）、worldResult=champion');
  as(BB.seasonResultText(S) === '世界大会 優勝（世界一）', '結果の文言：' + BB.seasonResultText(S));
  BB.retireSeniors(S); as(S.phase === 'retire' && S.history[S.history.length - 1].result === '世界一', '引退・ドラフトに進み、履歴は「世界一」');
}
// 世界大会の初戦で敗退 → 通常どおり終了
{ const { S } = toNatFinal(6); BB.startMatch(S, 'world'); const m = S.match; BB.simWhole(m, 'smart'); m.R.us = 1; m.R.them = 5; m.winner = 'them'; const r = BB.finishMatch(S);
  as(S.phase === 'over' && r.over && S.season.worldResult === 'lost' && S.season.result === 'champion', '世界大会で敗退 → 大会終了（全国優勝は残る）：' + BB.seasonResultText(S)); }
// 4点差以下 → 世界大会には進まない
{ const { S, last } = toNatFinal(4); as(S.phase === 'over' && !S.season.world && last.over, '全国大会の決勝が4点差以下なら、世界大会には進まない（そのまま終了）'); }
// 相手の強さ補正：世界大会 > 全国大会
as(BB.oppStrF(67, 'world') > BB.oppStrF(60, 'nat'), '世界大会の相手は、全国大会の決勝の相手より打たれやすい補正が大きい');
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
