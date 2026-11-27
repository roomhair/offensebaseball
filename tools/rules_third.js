// 三塁に走者がいる一死以下のゴロ：前進守備・中間守備・ゲッツー体制ごとの結果
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; m.tokkun = false; m.hitRun = false; m.inning = 5; m.R = { us: 2, them: 2 };
const b = { speed: 50, power: 50 }, f = { field: 50, arm: 50 };
function run(outs, withR1, n = 6000) { const out = []; for (let i = 0; i < n; i++) { m.outs = outs; m.inning = i % 2 ? 8 : 4; m.bases = [withR1 ? { pid: 'r1', speed: 50 } : null, null, { pid: 'r3', speed: 50 }]; const r = BB._groundOut(m, b, ['遊', '二', '三', '一'][i % 4], f, false); const tag = /前進守備/.test(r.text) ? '前進' : /ゲッツー体制/.test(r.text) ? 'ゲッツー' : '中間'; out.push({ r, tag }); } return out; }
const O = run(1, true);
// 一死一三塁
{ const mid = O.filter(x => x.tag !== '前進'), inn = O.filter(x => x.tag === '前進'); console.log(`  一死一三塁：前進 ${inn.length} 中間 ${O.filter(x => x.tag === '中間').length} ゲッツー ${O.filter(x => x.tag === 'ゲッツー').length}`);
  as(inn.every(x => x.r.outsAdd <= 1), '前進守備：併殺は取れない（二塁は間に合わない）');
  const hold = inn.filter(x => /自重/.test(x.r.text)); as(hold.length > 0 && hold.every(x => x.r.outsAdd === 1 && !x.r.scored.length && x.r.newBases[1] && x.r.newBases[1].pid === 'r1' && x.r.newBases[2] && x.r.newBases[2].pid === 'r3' && !x.r.newBases[0]), '前進守備で三塁走者が自重：一塁へ送球して打者アウト → 二死二三塁（一塁走者は二塁へ）');
  const home = inn.filter(x => /タッチアウト/.test(x.r.text)); as(home.length > 0 && home.every(x => x.r.outRunners[0] === 'r3' && x.r.outsAdd === 1 && !x.r.scored.length && x.r.newBases[0] && x.r.newBases[1] && x.r.newBases[1].pid === 'r1'), '前進守備でホームへ送球：間に合えば三塁走者アウト（打者は一塁セーフ・一塁走者は二塁へ）');
  const safe = inn.filter(x => /生還/.test(x.r.text)); as(safe.length > 0 && safe.every(x => x.r.scored.length === 1 && x.r.outsAdd === 0), '前進守備でホームへの送球が間に合わなければ、三塁走者が生還（アウト増えず）');
  const dpOK = mid.filter(x => x.r.outsAdd === 2); as(dpOK.length > 0 && dpOK.every(x => !x.r.scored.length), '一死一三塁で併殺が取れたら、3つ目のアウトで得点なし');
  const dpFail = mid.filter(x => x.r.outsAdd === 1 && x.r.outRunners.length); as(dpFail.length > 0 && dpFail.every(x => x.r.scored.length === 1 && x.r.newBases[0] && !x.r.newBases[1] && !x.r.newBases[2]), '併殺を取りきれなかった（一塁セーフ）ら、三塁走者が生還して二死一塁');
  as(!O.some(x => x.r.outsAdd === 1 && !x.r.scored.length && x.r.newBases[0] && x.r.newBases[2]), '「得点が入らずに二死一三塁」にはならない'); }
// 無死一三塁：併殺なら三塁走者は生還（二死）
{ const Z = run(0, true), dp = Z.filter(x => x.tag !== '前進' && x.r.outsAdd === 2); as(dp.length > 0 && dp.filter(x => x.r.scored.length).length > dp.length * 0.8, '無死一三塁で併殺：三塁走者は多くが生還（二死）'); }
// 三塁だけ：中間守備では高い確率で生還、前進守備では自重もある
{ const T = run(1, false), mid = T.filter(x => x.tag === '中間'), inn = T.filter(x => x.tag === '前進'); const sc = mid.filter(x => x.r.scored.length).length / mid.length;
  console.log(`  一死三塁：中間守備で生還 ${(100 * sc).toFixed(0)}%　前進 ${inn.length}／${T.length}`); as(sc > 0.8 && inn.length > 0 && inn.some(x => /自重/.test(x.r.text)), '三塁走者だけ：中間守備では高確率で生還、前進守備では自重して動けないこともある'); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
