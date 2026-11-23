// 野手の動く速さ：アウトにする野手が、打球によって極端に速く動いていないか   node tools/rules_fspeed.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
const sp = []; let n = 0;
for (let i = 0; i < 40000; i++) {
  m.outs = 0; m.bases = [null, null, null]; m.balls = 0; m.strikes = 0; m.finished = false; m.inning = 3; m.half = 'top'; m.line.us.length = 2; m.line.them.length = 2; m.line.us.push(null); m.line.them.push(null);
  const p = BB.genPitch(m); const d = Math.max(Math.abs(p.zx), Math.abs(p.zy));
  const sw = p.inZone ? Math.random() < 0.9 : Math.random() < 0.3;
  BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }).forEach(e => {
    if (e.type !== 'play' || !e.ball || !e.bb || e.hitType || e.error || e.bunt) return;
    if (!'三遊二一'.includes(e.fielder) || e.ball.kind === 'fly' || e.ball.kind === 'pop') return;
    const s0 = BB.SPOT[e.fielder], dist = Math.hypot(e.ball.to[0] - s0[0], e.ball.to[1] - s0[1]);
    const dur = Math.max(650, e.ball.hang || 1500) * 1.3 / 1000; // 画面の打球の飛ぶ時間（秒）
    sp.push(dist / dur); n++;
  });
}
sp.sort((a, b) => a - b); const q = x => sp[Math.floor(sp.length * x)];
console.log(`  内野手がゴロ・ライナーをアウトにした ${n}回：必要な動きの速さ（単位/秒。1単位≒0.3m）中央${q(0.5).toFixed(1)} 90%${q(0.9).toFixed(1)} 99%${q(0.99).toFixed(1)} 最大${sp[sp.length - 1].toFixed(1)}`);
as(sp[sp.length - 1] < 45, '野手の動く速さが極端に速くならない（最大45単位/秒＝約13m/秒未満）');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
