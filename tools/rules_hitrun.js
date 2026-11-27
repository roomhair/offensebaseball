// エンドラン：スタートを切っていた走者は、ゴロ（アウト）のとき必ず次の塁に進む（併殺・封殺にならない）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; m.tokkun = false;
const b = { speed: 50, power: 50 }, f = { field: 50, arm: 50 };
function run(bases, hitRun, pos, weak) {
  const R = { adv: 0, same: 0, dp: 0, fc: 0, n: 3000 };
  for (let i = 0; i < R.n; i++) {
    m.outs = i % 2; m.hitRun = hitRun; m.bases = bases.map((x, k) => x ? { pid: 'r' + k, speed: 40, name: 'r' } : null);
    const r = BB._groundOut(m, b, pos, f, weak);
    const nb = r.newBases, ok1 = !bases[0] || nb[1] && nb[1].pid === 'r0' || (nb[0] && nb[0].pid === 'r0') === false && false;
    let advanced = true;
    if (bases[0]) { if (!(nb[1] && nb[1].pid === 'r0') && !(nb[2] && nb[2].pid === 'r0')) advanced = false; }
    if (bases[1]) { if (!(nb[2] && nb[2].pid === 'r1') && !r.scored.some(x => x.pid === 'r1')) advanced = false; }
    if (r.outsAdd > 1) R.dp++; if (r.outRunners && r.outRunners.length) R.fc++;
    if (advanced) R.adv++; else R.same++;
  }
  return R;
}
const pos = ['遊', '三', '二', '一', '投'];
for (const [name, bases] of [['一塁走者', [1, 0, 0]], ['二塁走者', [0, 1, 0]], ['一・二塁', [1, 1, 0]]]) {
  let all = true, dp = 0; pos.forEach(p => [false, true].forEach(w => { const R = run(bases, true, p, w); if (R.same > 0) all = false; dp += R.dp + R.fc; }));
  as(all && dp === 0, `エンドラン・${name}：ゴロのアウトで、走者は必ず次の塁へ（併殺・封殺なし）`);
}
// エンドランでなければ、これまでどおり（二塁走者が進めないこともある・併殺もある）
{ const R = run([0, 1, 0], false, '遊', false); as(R.same > R.n * 0.5, `エンドランでない二塁走者は、遊ゴロでは多くが進めない（進めなかった割合 ${(R.same / R.n * 100).toFixed(0)}%）`); const D = run([1, 0, 0], false, '遊', false); as(D.dp > 0, '通常は併殺がある'); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
