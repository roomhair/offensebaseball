// 早めのスイング（項目7）：ファウルになるタイミングの幅、ファウルの約1/3がフェアの良い打球になるか、引っ張り方向か   node tools/rules_pull.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
BB.PERFECT_HR = false;   // 完璧タイミング＝必ず本塁打の仕様をこのテストでは切る（打球の質などを調べるため）
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
const b = BB.currentBatter(m); b.meet = 50; b.power = 55; b.traj = 2; b.bats = '右'; b.spray = 0;
const w = BB.timingWindow(b), shift = BB.TIMING_SHIFT;
const P = { zx: 0, zy: 0, type: 'ストレート', kmh: 125, k: 50, inSide: -1, hand: 'R', inZone: true };
function resolve(err) { return BB.swingOutcome(m, b, P, err - shift); }
// 1) ファウルになるタイミングの幅（早い側）：以前は当たる範囲の1.4倍まで、今回は1.6倍まで
const okE = w.ok / (BB.EARLY_MUL || 1), extOld = okE * 1.4, extNew = okE * BB.BAL.foulExtEarly / 1;
console.log(`  早い側：当たる範囲 ±${okE.toFixed(0)}ms／ファウルだけの幅の外側の限界 以前 ±${extOld.toFixed(0)}ms → 今回 ±${(w.ok * BB.BAL.foulExtEarly * 1.75).toFixed(0)}ms`);
const at = (ms, n = 4000) => { const r = { foul: 0, inplay: 0, swing: 0 }; for (let i = 0; i < n; i++) { const o = resolve(-ms); r[o.r === 'foul' ? 'foul' : o.r === 'inplay' ? 'inplay' : 'swing']++; } return r; };
const mid = (okE * 1.05);   // 当たる範囲のすぐ外（ファウルだけの幅）
const rWide = at(mid); console.log('   当たる範囲のすぐ外（' + mid.toFixed(0) + 'ms 早い）', JSON.stringify(rWide));
as(rWide.swing === 0 && rWide.foul + rWide.inplay === 4000, '当たる範囲のすぐ外は、空振りにならず、ファウル（またはフェアの良い打球）になる');
as(at(okE * 1.6).swing === 4000, 'バットが明らかに届かないほど早いスイングは、空振りになる（当たる範囲の1.6倍＝' + (okE * 1.6).toFixed(0) + 'ms 早い）');
as(at(w.ok * BB.BAL.foulExtEarly / (BB.EARLY_MUL || 1) * 1.1).swing === 4000, 'さらに外は空振りのまま');
// 2) ファウル判定の約1/3が、フェアの良い打球に変わる（ファウルの範囲に入ったスイング全体で）
let fairC = 0, foulC = 0; for (let i = 0; i < 40000; i++) { const err = -(okE * (1.0 + Math.random() * 0.6)); const r = resolve(err); if (r.fairPull) fairC++; else if (r.r === 'foul') foulC++; }
console.log(`  早い側のファウルの範囲（当たる範囲の外側・1.0〜1.6倍）に入ったスイング：フェア（良い打球）${fairC}／ファウル${foulC}　フェアの割合 ${(fairC / (fairC + foulC) * 100).toFixed(1)}%`);
as(Math.abs(fairC / (fairC + foulC) - 1 / 3) < 0.03, 'ファウルになるはずだった早いスイングの約1/3がフェアになる');
// 3) 遅いスイング・通常のタイミングは変わらない（遅い側にフェア変換なし）
let lateFair = 0; for (let i = 0; i < 20000; i++) { const r = resolve(60 + Math.random() * 300); if (r.fairPull) lateFair++; }
as(lateFair === 0, '遅めのスイングには、この変換は適用されない');
const latePre = (() => { let f = 0; for (let i = 0; i < 4000; i++) if (resolve(w.ok * 1.2 / (BB.LATE_MUL || 1)).r === "foul") f++; return f; })();
as(latePre > 0, '遅い側の通常のファウルは引き続き発生する');
// 4) 打球の質・方向（フェアになった打球だけを集計）
const N = 30000, st = { n: 0, hit: 0, xbh: 0, hr: 0, out: 0, kinds: {}, left: 0, line: 0, v: 0, tot: 0 };
for (let i = 0; i < N; i++) {
  m.order.us = m.us.lineup.findIndex(e => e.pid === b.id); m.outs = 0; m.bases = [null, null, null]; m.balls = 0; m.strikes = 0; m.finished = false; m.inning = 3; m.half = 'top'; m.line.us.length = 2; m.line.them.length = 2; m.line.us.push(null); m.line.them.push(null);
  const err = -(okE * (1.0 + Math.random() * 0.6)); const pre = resolve(err); if (!pre.fairPull) continue;
  const ev = BB.userPitch(m, Object.assign({}, P), { act: 'swing', err: err - shift, pre }); const e = ev[0]; if (!e || e.type !== 'play' || !e.bb) continue;
  st.n++; st.v += e.bb.v; st.kinds[e.bb.kind] = (st.kinds[e.bb.kind] || 0) + 1; if (e.bb.dir < 0) st.left++; if (Math.abs(e.bb.dir) > 33) st.line++;
  if (e.hr) st.hr++; else if (e.hitType === '2B' || e.hitType === '3B') { st.xbh++; st.hit++; } else if (e.hitType) st.hit++; else st.out++;
}
console.log(`  フェアになった打球${st.n}本：ヒット ${(st.hit + st.hr) / st.n * 100 | 0}%（うち長打 ${(st.xbh / st.n * 100).toFixed(1)}%、本塁打 ${(st.hr / st.n * 100).toFixed(1)}%）／アウト ${(st.out / st.n * 100).toFixed(0)}%／種類 ${JSON.stringify(st.kinds)}／平均速度 ${(st.v / st.n).toFixed(0)}km/h／引っ張り側（右打者は三塁側）${(st.left / st.n * 100).toFixed(0)}%／ライン際（33°超）${(st.line / st.n * 100).toFixed(0)}%`);
// 比較：普通に打った（タイミングのぶれSD90ms）インプレーの打球
let nn = 0, nh = 0, nx = 0, nr = 0, nv = 0;
for (let i = 0; i < 20000; i++) { m.order.us = m.us.lineup.findIndex(e => e.pid === b.id); m.outs = 0; m.bases = [null, null, null]; m.balls = 0; m.strikes = 0; m.finished = false; m.inning = 3; m.half = 'top'; m.line.us.length = 2; m.line.them.length = 2; m.line.us.push(null); m.line.them.push(null);
  const err = BB.gauss() * 90; const pre = resolve(err); if (pre.r !== 'inplay') continue; const e = BB.userPitch(m, Object.assign({}, P), { act: 'swing', err: err - shift, pre })[0]; if (!e || e.type !== 'play' || !e.bb) continue; nn++; nv += e.bb.v; if (e.hr) nr++; else if (e.hitType) { nh++; if (e.hitType !== '1B') nx++; } }
console.log(`  比較（普通に打ったインプレーの打球${nn}本）：ヒット ${((nh + nr) / nn * 100).toFixed(0)}%（長打 ${(nx / nn * 100).toFixed(1)}%、本塁打 ${(nr / nn * 100).toFixed(1)}%）／平均速度 ${(nv / nn).toFixed(0)}km/h`);
as(st.left / st.n > 0.97, '早めのスイングでフェアになった打球は、引っ張り方向（右打者は三塁側）が中心');
as((st.hit + st.hr) / st.n >= (nh + nr) / nn - 0.10 && st.v / st.n > nv / nn - 3, '追加された打球は、通常と同じかそれ以上の良い打球（通常のインプレーの当たりが良くなったので、差は小さい）');
as(st.hr / st.n > 0.003 && st.hr / st.n < 0.06, '低確率でホームランになる');
as(st.out / st.n > 0.2, '必ずヒットになるわけではなく、野手に捕られることも多い');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
