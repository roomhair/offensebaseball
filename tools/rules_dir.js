// 打球方向：コース×タイミングで、連続的に細分化して決まる   node tools/rules_dir.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match;
const b = S.players.find(p => p.pos !== '投'); b.bats = '右'; b.meet = 60; b.power = 60; b.spray = 0; const W = BB.timingWindow(b);
const Re = 1.5 * W.perfect / BB.EARLY_MUL, Rl = 1.5 * W.perfect / BB.LATE_MUL;   // 確実に当たる範囲（早い側・遅い側）
const bins = [['ライン際(引)', -99, -33], ['三遊間〜(引)', -33, -22], ['左中間寄り(引)', -22, -14], ['センター左', -14, 0], ['センター右', 0, 14], ['右中間寄り', 14, 22], ['右翼寄り', 22, 33], ['ライン際(逆)', 33, 99]];
function run(zx) {
  const pitch = { zx, zy: 0, type: 'ストレート', kmh: 130, k: 50, inSide: -1, hand: 'R' }, uu = -zx, th = [[], [], []], hist = bins.map(() => 0); let n = 0;
  for (let i = 0; i < 60000; i++) { const dev = -Rl + Math.random() * (Re + Rl), err = -(BB.TIMING_SHIFT + (uu > 0 ? BB.INSIDE_POINT_MS_IN : BB.INSIDE_POINT_MS) * uu) - dev; const r = BB.swingOutcome(m, b, pitch, err); if (r.r !== 'inplay') continue;
    const bb = BB.makeBall(Object.assign({ kind: 'fly', b: b, side: '右' }, r)); th[dev > Re / 3 ? 0 : (dev < -Rl / 3 ? 2 : 1)].push(bb.dir); n++; hist[bins.findIndex(([_, a, c]) => bb.dir >= a && bb.dir < c)]++; }
  return { th, hist, n };
}
const sh = (a, f) => a.filter(f).length / Math.max(1, a.length), pl = d => d < -14, ce = d => Math.abs(d) <= 14, op = d => d > 14;
const mid = run(0), inn = run(-0.9), out = run(0.9);
console.log('真ん中：早い1/3 引' + (100 * sh(mid.th[0], pl)).toFixed(0) + '%／ちょうど1/3 センター' + (100 * sh(mid.th[1], ce)).toFixed(0) + '%／遅い1/3 逆' + (100 * sh(mid.th[2], op)).toFixed(0) + '%');
as(sh(mid.th[0], pl) > 0.8 && sh(mid.th[1], ce) > 0.75 && sh(mid.th[2], op) > 0.8, '真ん中の球：タイミングが早い1/3は引っ張り、ちょうどの1/3はセンター方向、遅い1/3は逆方向');
const all = [].concat(...mid.th); console.log('  全体 引' + (100 * sh(all, pl)).toFixed(0) + '% センター' + (100 * sh(all, ce)).toFixed(0) + '% 逆' + (100 * sh(all, op)).toFixed(0) + '%　細分化：' + bins.map((b2, i) => b2[0] + (100 * mid.hist[i] / mid.n).toFixed(0) + '%').join(' '));
as([pl, ce, op].every(f => Math.abs(sh(all, f) - 1 / 3) < 0.07), '真ん中の球：ざっくり数えると、引っ張り・センター・逆方向が約33%ずつ');
as(mid.hist.every(h => h / mid.n > 0.03), '真ん中の球：ライン際・三遊間・左中間・右中間・センターなど、細分化した8つの方向すべてに打球が飛ぶ');
// インコース・アウトコース：最適なタイミングで、それぞれ引っ張り・逆方向。細分化も同様
console.log('インコース：ちょうど1/3 引' + (100 * sh(inn.th[1], pl)).toFixed(0) + '%　アウトコース：ちょうど1/3 逆' + (100 * sh(out.th[1], op)).toFixed(0) + '%');
as(sh(inn.th[1], pl) > 0.85 && sh(out.th[1], op) > 0.85, '最適なタイミングで打てたとき：インコースは引っ張り方向、アウトコースは逆方向');
as(sh(inn.th[0], pl) > sh(inn.th[2], pl) && sh(out.th[2], op) > sh(out.th[0], op), 'インコースは早いほど引っ張り、アウトコースは遅いほど逆方向');
const finer = h => h.filter(x => x > 0).length; as(finer(inn.hist) >= 5 && finer(out.hist) >= 5, 'インコース・アウトコースも、複数の方向（ライン際〜センターなど）に細分化して飛ぶ（' + finer(inn.hist) + '・' + finer(out.hist) + '方向）');
as(BB.INSIDE_POINT_MS > 0, '最適なミートポイントがコースで変わる仕様は継続（内角は前、外角は後ろ）');
// ライン際（右翼線・左翼線きわきわ）のフェアと、ぎりぎりのファウル
{ const lineStat = zx => { const pitch = { zx, zy: 0, type: 'ストレート', kmh: 130, k: 50, inSide: -1, hand: 'R' }, uu = -zx; let c = 0, fl = 0, fo = 0, left = 0, right = 0;
    for (let i = 0; i < 40000; i++) { const dev = -Rl + Math.random() * (Re + Rl), err = -(BB.TIMING_SHIFT + (uu > 0 ? BB.INSIDE_POINT_MS_IN : BB.INSIDE_POINT_MS) * uu) - dev, r = BB.swingOutcome(m, b, pitch, err); if (r.r === 'swing') continue; c++;
      if (r.r === 'inplay') { const bb = BB.makeBall(Object.assign({ kind: 'fly', b: b, side: '右' }, r)); if (Math.abs(bb.dir) >= 37) { fl++; if (bb.dir < 0) left++; else right++; } }
      else { const fb = BB.foulBall({ b: b, pull: r.pull, tn: r.tn, pit: r.pit, dir0: r.dir0, side: '右' }), a = Math.abs(Math.atan2(fb.to[0], fb.to[1]) * 57.3); if (fb.to[1] > 0 && a <= 52) fo++; } }
    return { fl: fl / c, fo: fo / c, left, right }; };
  const L = [0, -0.9, 0.9].map(lineStat); console.log('ライン際（37°以上）のフェア／ぎりぎりのファウル（真ん中・内角・外角）：' + L.map(x => (100 * x.fl).toFixed(0) + '%／' + (100 * x.fo).toFixed(0) + '%').join('　'));
  as(L.every(x => x.fl > 0.07) && L.some(x => x.fo > 0.01), 'ライン際きわきわのフェアが7%以上出る（完璧なタイミングはファウルにならないので、ファウルはタイミングがずれたときだけ少し出る）');
  as(L[0].left > 0 && L[0].right > 0, 'レフト線・ライト線の両方に、きわきわの打球が飛ぶ（真ん中：左' + L[0].left + '・右' + L[0].right + '）'); }
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
