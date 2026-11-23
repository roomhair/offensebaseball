// 内野手が追う動き（ball.near）：外野へ飛ぶ打球・頭を越える打球では内野手は動かない   node tools/rules_near.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
let air = 0, airNear = 0, gr = 0, grNear = 0, deepLine = 0, deepLineNear = 0;
for (let i = 0; i < 60000; i++) {
  m.outs = 0; m.bases = [null, null, null]; m.balls = 0; m.strikes = 0; m.finished = false; m.inning = 3; m.half = 'top'; m.line.us.length = 2; m.line.them.length = 2; m.line.us.push(null); m.line.them.push(null);
  const p = BB.genPitch(m); const sw = p.inZone ? Math.random() < 0.9 : Math.random() < 0.3;
  BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }).forEach(e => {
    if (e.type !== 'play' || !e.hitType || !e.ball || !e.bb || e.hr) return;
    const D = e.bb.D, near = !!e.ball.near;
    if (e.ball.kind === 'fly') { air++; if (near) airNear++; }
    else if (e.ball.kind === 'line' && D >= 185) { deepLine++; if (near) deepLineNear++; }
    else if (e.ball.kind === 'ground') { gr++; if (near) grNear++; }
  });
}
console.log(`  ヒット：フライ${air}本のうち内野手が動く ${airNear}　外野へ飛ぶライナー（落下距離185以上）${deepLine}本のうち ${deepLineNear}　ゴロ${gr}本のうち ${grNear}（${(grNear / gr * 100).toFixed(0)}%）`);
as(airNear === 0, 'フライのヒットで、内野手は動かない');
as(deepLineNear === 0, '外野へ飛ぶライナー・頭を越える打球で、内野手は動かない');
as(grNear / gr > 0.2, '内野の間を抜けるゴロでは、近くの内野手が追う');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
