// トーナメント：強豪との当たり方（1回戦はごく僅か、後のラウンドほど当たりやすい、どこかで必ず1度は当たる）  node tools/rules_bracket.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
for (const stage of ['pref', 'nat']) {
  const thr = stage === 'pref' ? 52 : 57, N = 4000, rounds = BB.BRACKET_SIZE === 16 ? 4 : Math.log2(BB.BRACKET_SIZE), cnt = new Array(rounds).fill(0); let any = 0, never = 0, noEarly = 0, noEarlyFinalStrong = 0, avgStr = new Array(rounds).fill(0);
  for (let i = 0; i < N; i++) {
    const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); const T = stage === 'pref' ? S.season.pref : (S.season.nat = BB.makeBracket(S, 'nat'));
    let met = false, early = false;
    for (let r = 0; r < rounds && T.alive; r++) {
      const o = BB.currentOpponent(T); avgStr[r] += o.str; if (o.str >= thr) { cnt[r]++; if (r < rounds - 1) early = true; else if (!early) noEarlyFinalStrong++; met = true; }
      if (r === rounds - 1 && !early) noEarly++;
      BB.advanceBracket(T, 5, 0);
    }
    if (met) any++; else never++;
    if (T.rounds.length) { /* 1〜3回戦で当たっていなければ決勝は100% */ }
  }
  console.log(`${stage}（強豪＝強さ${thr}以上）：`, cnt.map((c, r) => `${r + 1}回戦 ${(c / N * 100).toFixed(1)}%(平均${(avgStr[r] / N).toFixed(1)})`).join('　'), `／ どこかで当たる ${(any / N * 100).toFixed(1)}%`);
  console.log(`  1〜3回戦で強豪に当たらなかった ${noEarly}回のうち、決勝で強豪 ${noEarlyFinalStrong}回`); as(noEarly > 0 && noEarlyFinalStrong === noEarly, `${stage}：1〜3回戦で当たっていなければ決勝は100%強豪`);
  as(cnt[0] / N < (stage === 'pref' ? 0.08 : 0.4), `${stage}：1回戦で強豪に当たる確率はごく僅か`);
  as(cnt.every((c, r) => r === 0 || c >= cnt[r - 1]), `${stage}：ラウンドが進むほど強豪に当たりやすい`);
  as(any / N > 0.97, `${stage}：どこかで1度は強豪に当たる`);
}
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
