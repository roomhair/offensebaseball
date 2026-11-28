// ワイルドピッチ：走者がいるときだけ起き、制球・捕球が低いほど多い。全走者が1つ進み、三塁走者は生還   node tools/rules_wp.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.started = true;
const pp = BB.playerById(m, 'them', m.them.pitcher), pit = BB.pitOf(pp);
const run = (n) => ({ pid: 'r' + n, name: 'R' + n, speed: 50 });
function trial(ctl, ct, bases, N) {
  pit.c = ctl; const cat = m.them.lineup.filter(e => e.pos === '捕')[0]; BB.playerById(m, 'them', cat.pid).catch = ct;
  let wp = 0, tot = 0, runs = 0, adv = true; m._def = null; console.log('   p(ball)=' + BB.wildPitchProb(m, 'ball').toFixed(4));
  for (let i = 0; i < N; i++) {
    m.outs = 0; m.balls = 0; m.strikes = 0; m.bases = bases.map(x => x ? run(1) : null); m.R.us = 0; m._def = null;
    const pitch = BB.genPitch(m), evs = BB.userPitch(m, pitch, { act: 'take' });
    if (evs[0].type === 'pitch' && evs[0].pitch !== 'called') { tot++; const w = evs.filter(e => e.type === 'wp')[0]; if (w) { wp++; runs += w.runs; const a = w.basesAfter, b0 = bases; if (!(b0[2] ? m.R.us === 1 : true) || !(b0[1] ? a[2] : true) || !(b0[0] ? a[1] : true) || a[0]) adv = false; } }
  }
  return { rate: wp / tot, runs, adv };
}
const bad = trial(20, 20, [1, 0, 0], 6000), mid = trial(50, 50, [1, 0, 0], 6000), good = trial(90, 90, [1, 0, 0], 6000);
console.log('  制球・捕球 20/50/90 のWP率', bad.rate.toFixed(4), mid.rate.toFixed(4), good.rate.toFixed(4));
as(bad.rate > mid.rate && mid.rate > good.rate, '制球・捕球が低いほどワイルドピッチが多い');
as(mid.rate > 0.005 && mid.rate < 0.04, '中くらいの能力では、ボール球・空振りの1〜3%程度');
as(bad.adv && mid.adv, '全走者が1つ進む（三塁走者は生還して得点が入る）');
const none = trial(20, 20, [0, 0, 0], 3000); as(none.rate === 0, '走者がいないときは起きない');
const third = trial(20, 20, [0, 0, 1], 6000); as(third.runs > 0, '三塁走者がいると得点になる');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
