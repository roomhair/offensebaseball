// バントの確認：走力に応じた一塁セーフの確率、セーフの打球（三塁線ぎりぎり）、アウトの打球（投手前・一塁線）、走者の進塁、記録
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true;
const as = (c, msg) => { console.log(c ? 'ok  ' : 'NG  ', msg); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川');
while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
const P = { inZone: true, zx: 0, zy: 0, type: 'ストレート', kmh: 130, dur: 500, hand: 'R', mv: { dx: 0, dy: 0 } };
function setup(speed, bases, outs) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.outs = outs || 0;
  const b = BB.currentBatter(m); b.speed = speed; const ps = S.players.filter(x => x.id !== b.id); // 走者は打者と別の選手（同一人物だと塁の重複に見えてしまう）
  m.bases = [0, 1, 2].map(i => bases[i] ? { pid: ps[3 + i].id, name: 'R' + (i + 1), speed: 50 } : null);
  return { m, b };
}
// バントの構えの早さ：遅い構え（届く直前）ほどセーフティバント（オールセーフ）が成功しやすく、早い構えほど成功しにくい。直前すぎると空振りしやすい
const N = 6000;
function rate(sp, lead, bases) {
  let safe = 0, whiff = 0;
  for (let t = 0; t < N; t++) { const { m } = setup(sp, bases || []); const e = BB.userPitch(m, P, { act: 'bunt', lead })[0]; if (e.safeBunt) safe++; if (e.text && /空振り/.test(e.text)) whiff++; S.match = null; }
  return { safe: safe / N, whiff: whiff / N };
}
const base = rate(60, undefined), late = rate(60, 90), mid = rate(60, 500), early = rate(60, 1200), tooLate = rate(60, 10);
console.log('走力60 補正なし/90ms/500ms/1200ms/10ms:', base.safe.toFixed(3), late.safe.toFixed(3), mid.safe.toFixed(3), early.safe.toFixed(3), tooLate.safe.toFixed(3), '空振り', late.whiff.toFixed(3), tooLate.whiff.toFixed(3));
as(late.safe > base.safe && base.safe > early.safe, '遅い構えほどセーフティバント成功（遅い＞補正なし＞早い）');
as(late.safe > mid.safe && mid.safe > early.safe, '90ms＞500ms＞1200ms の順');
as(Math.abs(late.safe - 0.35 * BB.buntFactor(90)) < 0.03, '90ms前で、走力60の35%×' + BB.buntFactor(90).toFixed(2) + '倍');
as(early.safe < 0.08, '早すぎる構え（1200ms前）はほとんど成功しない');
as(tooLate.whiff > late.whiff + 0.5 && tooLate.safe < late.safe * 0.5, '届く直前（10ms前）は空振りしやすい');
const ra = rate(60, 90, [1]), re = rate(60, 1200, [1]);
as(ra.safe > re.safe, '走者ありのオールセーフも、遅い構えほど成功しやすい');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
