// ルール判定の確認： node tools/rules_test.js
globalThis.localStorage = { getItem() { return null; }, setItem() {} };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true;
const fail = (m) => { ok = false; console.log('NG', m); };
const fair = (p) => Math.abs(p[0]) <= p[1];
// 1) フェアの打球は必ずフェア地域、ファウルは必ずファウル地域
let nFair = 0, nFoul = 0;
for (let i = 0; i < 3000; i++) {
  const A = BB.genTeam('A', 'x', 50), B = BB.genTeam('B', 'x', 50);
  const m = BB.createMatch({ kind: 't', year: 2026, usHome: false, us: { name: 'A', players: A.players, lineup: A.lineup }, them: { name: 'B', players: B.players, lineup: B.lineup } });
  m.bases = [i % 3 ? { pid: 'x', name: 'r', speed: 50 } : null, null, null];
  const p = BB.genPitch(m);
  const evs = BB.userPitch(m, p, i % 2 ? { act: 'bunt' } : { act: 'swing', err: 0 });
  for (const e of evs) {
    if (e.ball && e.ball.to) {
      if (e.ball.kind === 'foul') { nFoul++; if (fair(e.ball.to)) fail('foul in fair ' + JSON.stringify(e.ball.to)); }
      else if (e.type === 'play') { nFair++; if (!fair(e.ball.to)) fail('fair in foul ' + e.text + ' ' + JSON.stringify(e.ball.to)); }
    }
  }
}
console.log('batted balls checked: fair', nFair, 'foul', nFoul);
// 2) カウントのルール
function fresh() { const A = BB.genTeam('A', 'x', 50), B = BB.genTeam('B', 'x', 50); return BB.createMatch({ kind: 't', year: 2026, usHome: false, us: { name: 'A', players: A.players, lineup: A.lineup }, them: { name: 'B', players: B.players, lineup: B.lineup } }); }
let m = fresh(); const pitch = BB.genPitch(m);
const take = (zx, zy) => BB.takeOutcome(Object.assign({}, pitch, { zx, zy, inZone: Math.abs(zx) <= 1 + BB.BALL_R_X && Math.abs(zy) <= 1 + BB.BALL_R_Y })).r;
if (take(1.1, 0) !== 'called') fail('ゾーンをかすめた球はストライク');
if (take(0, -1.08) !== 'called') fail('低めをかすめた球はストライク');
if (['ball', 'hbp'].indexOf(take(1.3, 0)) < 0) fail('ゾーン外はボール');
// 2ストライクからのファウルはカウントそのまま（ファウルチップ以外）
let kept = 0, tipK = 0;
for (let i = 0; i < 2000; i++) { m = fresh(); m.strikes = 2; const pp = BB.genPitch(m); const st = BB.swingOutcome; BB.swingOutcome = () => ({ r: 'foul' }); const e = BB.userPitch(m, pp, { act: 'swing', err: 0 })[0]; BB.swingOutcome = st; if (e.type === 'pitch' && e.pitch === 'foul' && m.strikes === 2) kept++; else if (e.type === 'play' && e.kind === 'k') tipK++; else fail('2ストライク後のファウル ' + e.text); }
console.log('2ストライク後のファウル：カウントそのまま', kept, '／ファウルチップで三振', tipK);
// 2ストライクからのバントのファウルは三振
let bk = 0, bn = 0;
for (let i = 0; i < 3000; i++) { m = fresh(); m.strikes = 2; const pp = BB.genPitch(m); pp.inZone = true; const e = BB.userPitch(m, pp, { act: 'bunt' })[0]; if (/スリーバント/.test(e.text || '')) bk++; if (e.type === 'pitch' && e.pitch === 'foul') bn++; }
if (bn) fail('2ストライク後のバントファウルがカウントそのままになった'); console.log('スリーバント失敗（三振）', bk);
// 4ボールで四球、3ストライクで三振
m = fresh(); m.balls = 3; let e = BB.userPitch(m, Object.assign({}, BB.genPitch(m), { zx: 2, zy: 0, inZone: false }), { act: 'take' })[0];
if (!(e.type === 'play' && (e.short === '四球' || e.short === '死球'))) fail('4ボール');
m = fresh(); m.strikes = 2; e = BB.userPitch(m, Object.assign({}, BB.genPitch(m), { zx: 0, zy: 0, inZone: true }), { act: 'take' })[0];
if (!(e.type === 'play' && e.kind === 'k')) fail('見逃し三振');
console.log(ok ? 'ALL OK' : 'FAILED');
