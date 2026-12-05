// スタミナ：疲れ（球速・制球・変化球の低下、スタミナが低いほど早く・速く）、投手交代、世代No.1（総合No.1・県予選では当たらず全国で必ず当たる）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const mk = () => { const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; m.tokkun = false; m.usHome = true; m.half = 'top'; return { S, m }; };
// 1) 疲れ：スタミナが低いほど早く・速く落ちる
{ const { m } = mk(); const pl = BB.playerById(m, 'them', m.them.pitcher), pit = BB.pitOf(pl); pit.sp = []; pit.c = 70; pit.v = 140; pit.ps = [{ t: 'スライダー', r: 0.88, k: 80, note: '' }];
  const avg = (sta, pc) => { pit.sta = sta; m.oppPC = {}; m.oppPC[pl.id] = pc; let kmh = 0, k = 0, ns = 0, nb = 0, edge = 0, n = 4000; for (let i = 0; i < n; i++) { m.balls = 0; m.strikes = 0; const p = BB.genPitchFull(m, pl, {}); if (p.type === 'ストレート') { kmh += p.kmh; ns++; } else { k += p.k; nb++; } if (p.inZone && Math.max(Math.abs(p.zx), Math.abs(p.zy)) >= 0.78) edge++; } return { kmh: kmh / ns, k: k / nb, edge: edge / n }; };
  const fresh = avg(50, 30), lo = avg(20, Math.round(90 / BB.STA_DRAIN)), mid = avg(50, Math.round(90 / BB.STA_DRAIN)), hi = avg(80, Math.round(90 / BB.STA_DRAIN));
  console.log(`  疲れなし 球速${fresh.kmh.toFixed(1)} キレ${fresh.k.toFixed(0)}　${Math.round(90 / BB.STA_DRAIN)}球（以前の90球ぶん）：スタミナ20 球速${lo.kmh.toFixed(1)} キレ${lo.k.toFixed(0)}／50 球速${mid.kmh.toFixed(1)} キレ${mid.k.toFixed(0)}／80 球速${hi.kmh.toFixed(1)} キレ${hi.k.toFixed(0)}`);
  as(lo.kmh < mid.kmh - 1 && mid.kmh < hi.kmh + 0.5 && hi.kmh > fresh.kmh - 1.2, '球速：疲れ始めはスタミナが低いほど早く、落ち方も大きい');
  as(lo.k < mid.k - 3 && mid.k < fresh.k - 1 && hi.k > fresh.k - 2, '変化球のキレ・変化量も、疲れると落ちる（スタミナが低いほど大きく）');
  // 制球：疲れた制球の低い投手は、際どいストライクが減る
  pit.c = 80; const e0 = avg(50, 30).edge, e1 = avg(20, 110).edge; as(e1 < e0 - 0.03, `制球も、疲れると落ちる（際どいストライクの割合 ${(100 * e0).toFixed(1)}% → ${(100 * e1).toFixed(1)}%）`); }
// 2) 投手交代：スタミナが低いほど早めに替えられる
{ const rate = (sta) => { let n = 0, N = 600; for (let i = 0; i < N; i++) { const { m } = mk(); m.inning = 6; m.half = 'bottom'; m.usHome = false; m.R = { us: 0, them: 3 }; const T = m.them, pl = BB.playerById(m, 'them', T.pitcher); BB.pitOf(pl).sta = sta; m.oppStarter = T.pitcher; m.oppUsed = {}; m.oppUsed[T.pitcher] = 1; m.oppLimit = 100; m.oppPC = {}; m.oppPC[T.pitcher] = 88; if (BB.battingSide(m) !== 'us') m.half = 'top'; if (BB.oppChange(m, false)) n++; } return n / N; };
  const lo = rate(20), hi = rate(85); console.log(`  88球で6回に交代する割合：スタミナ20 ${(100 * lo).toFixed(0)}%／85 ${(100 * hi).toFixed(0)}%`);
  as(lo > hi + 0.15, 'スタミナが低いほど、投手交代が早めに起きやすい'); }
// 3) 世代No.1：総合でトップ・県予選では当たらず、全国大会で必ず当たる
{ let okTop = 0, okPref = 0, okNat = 0, n = 25, ourAce = 0;
  for (let i = 0; i < n; i++) {
    const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    const aces = S.season.aces; ['R', 'L'].forEach(h => { const a = aces[h]; if (a.ours) { ourAce++; return; } const pt = a.pit; const bk = pt.ps.filter(x => x.t !== 'ナックル'); if (pt.c >= 70 && pt.sta >= 70 && bk.length >= 3 && bk.some(x => BB.breakLevel(x.k) >= 5)) okTop++; });
    BB.enterTournament(S); const P = S.season.pref; if (!P.teams.some(t => t.aceKey)) okPref++;
    // 県予選を全勝して全国へ → 全国大会を全勝して、当たった世代No.1を数える
    const faced = {}; let g = 0;
    while ((S.phase === 'pref' || S.phase === 'nat') && g++ < 12) { const ph = S.phase; BB.startMatch(S, ph); const m = S.match; if (S.season[ph].stage === 'nat') { const t = BB.currentOpponent(S.season.nat); if (t.aceKey) faced[t.aceKey] = (faced[t.aceKey] || 0) + 1; } BB.simWhole(m, 'smart'); m.R.us = 3; m.R.them = 1; m.winner = 'us'; BB.finishMatch(S); }
    const expect = ['R', 'L'].filter(h => !aces[h].ours); if (expect.every(h => faced[h] === 1)) okNat++; }
  const nonOurs = 2 * n - ourAce;
  as(okTop === nonOurs, `世代No.1は、球速だけでなく制球70以上・スタミナ70以上・変化球3種類以上（レベル5以上が1つ以上）（${okTop}／${nonOurs}人。自校の投手が選ばれたのは${ourAce}人）`);
  as(okPref === n, `県予選のトーナメントに、世代No.1の学校は入らない（${okPref}／${n}回）`);
  as(okNat === n, `全国大会を勝ち進むと、右腕・左腕の世代No.1と、それぞれ必ず1回ずつ当たる（${okNat}／${n}回）`); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
