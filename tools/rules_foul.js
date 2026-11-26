// ファウル：当たる幅の外側に「ファウルだけになる幅」があるか、タイミングと向きの関係（早い＝引っ張り側、遅い＝流し側）、ファウルの種類   node tools/rules_foul.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
const b = BB.currentBatter(m); b.meet = 50; b.bats = '右';
const w = BB.timingWindow(b), shift = BB.TIMING_SHIFT;
const P = { zx: 0, zy: 0, type: 'ストレート', kmh: 125, k: 50, inSide: -1, hand: 'R', inZone: true };
// 1) 当たる幅：以前の範囲（okMul）の外側 foulExt まではファウルだけ（空振りはごく僅か）、それより外は空振り
function band(errMs, n) { const r = { foul: 0, swing: 0, inplay: 0 }; for (let i = 0; i < n; i++) { const o = BB.swingOutcome(m, b, P, errMs - shift); r[o.r === 'foul' ? 'foul' : o.r === 'inplay' ? 'inplay' : 'swing']++; } return r; }
const LM = BB.LATE_MUL || 1, oldLate = w.ok / LM, extLate = w.ok * BB.BAL.foulExt / LM;   // 遅い側は当たる範囲が 1/LATE_MUL
const mid = band((oldLate + extLate) / 2, 4000), inner = band(oldLate * 0.5, 4000), beyond = band(extLate * 1.1, 4000);
console.log(`  遅い側：当たる範囲±${oldLate.toFixed(0)}ms／ファウルだけの幅 ${oldLate.toFixed(0)}〜${extLate.toFixed(0)}ms`);
console.log('   範囲内', JSON.stringify(inner), ' ファウル帯', JSON.stringify(mid), ' それより外', JSON.stringify(beyond));
as(mid.inplay === 0 && mid.foul / 4000 >= 0.99, '増えた幅の中は、インプレーにならず、ほぼ全てファウル');
as(beyond.foul === 0 && beyond.inplay === 0, 'さらに外は空振り');
as(inner.inplay > 0, '従来の当たる範囲の内側は、従来どおりインプレーも出る');
// 早い側
const EM = BB.EARLY_MUL || 1, oldE = w.ok / EM, extE = w.ok * BB.BAL.foulExtEarly / EM;
const midE = band(-(oldE + extE) / 2, 6000);
console.log('   早い側のファウル帯', JSON.stringify(midE));
as(midE.swing === 0 && Math.abs(midE.inplay / 6000 - 1 / 3) < 0.04, '早い側も、増えた幅の中は空振りがなく、ファウルか（約1/3は）引っ張りのフェアの良い打球になる');
// 2) タイミングと向き
let viol = 0, nf = 0; const kinds = {}, dist = { edge: 0, stand: 0, inf: 0, n: 0 }; let notFoul = 0;
for (const sgnT of [-1, 1]) for (let i = 0; i < 30000; i++) {
  const bat = Math.random() < 0.5 ? '右' : '左'; b.bats = bat; P.inSide = bat === '右' ? -1 : 1;
  const e = (sgnT * (30 + Math.random() * 360)); // 早い（−）／遅い（＋）
  const o = BB.swingOutcome(m, b, P, e - shift); if (o.r !== 'foul') continue;
  const ball = BB.foulBall({ b, pull: o.pull, tn: o.tn, pit: o.pit, side: bat });
  nf++; kinds[ball.fshort || ball.sub] = (kinds[ball.fshort || ball.sub] || 0) + 1;
  const x = ball.to[0], y = ball.to[1];
  if (!ball.back && !(Math.abs(x) > 0.94 * y - 1.5)) notFoul++;
  const pullSide = bat === '右' ? -1 : 1;
  if (!ball.back && Math.abs(o.pull) >= 0.25) { const want = o.pull > 0 ? pullSide : -pullSide; if (Math.sign(x) !== want) viol++; }
  dist.n++; if (/ぎりぎり/.test(ball.fshort || '')) dist.edge++; if (/スタンド/.test(ball.fshort || '')) dist.stand++; if (/内野/.test(ball.fshort || '')) dist.inf++;
}
console.log(`  ファウル${nf}本：`, JSON.stringify(kinds));
as(viol === 0, 'タイミングが早い＝引っ張り側（右打者は三塁側）、遅い＝流し側（一塁側）のファウルになる（違反0）');
as(notFoul === 0, '全てファウルゾーンに落ちる（フェアにならない）');
as(dist.edge / dist.n > 0.05 && dist.stand / dist.n > 0.03 && dist.inf / dist.n > 0.02, `ライン際ぎりぎり(${(dist.edge / dist.n * 100).toFixed(1)}%)・ファウルスタンド(${(dist.stand / dist.n * 100).toFixed(1)}%)・内野ファウルフライ(${(dist.inf / dist.n * 100).toFixed(1)}%)が出る`);
as(Object.keys(kinds).length >= 8, `ファウルの種類が多い（${Object.keys(kinds).length}種類）`);
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
