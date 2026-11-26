// 能力の天才の重複（ミート・パワー・走力を独立に抽選）   node tools/rules_genius.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const N = 600000, q = BB.GENIUS_RATE_EACH, c = { any: 0, multi: 0, three: 0 }, each = { meet: 0, power: 0, speed: 0 }, combo = {};
let mg = 0, mgp = 0, nmg = 0, nmgp = 0;
for (let i = 0; i < N; i++) {
  const p = { meet: 50, power: 50, speed: 50, traj: 2 }; BB.rollGenius(p); const ks = BB.geniusKinds(p);
  if (ks.length) { c.any++; ks.forEach(k => each[k]++); if (ks.length > 1) c.multi++; if (ks.length === 3) c.three++; const key = ks.slice().sort().join('+'); combo[key] = (combo[key] || 0) + 1; }
  if (BB.isG(p, 'meet')) { mg++; if (BB.isG(p, 'power')) mgp++; } else { nmg++; if (BB.isG(p, 'power')) nmgp++; }
}
console.log('各能力の天才の確率', (100 * q).toFixed(3) + '%　どれかが天才 ' + (100 * c.any / N).toFixed(2) + '%（従来の ' + (100 * BB.GENIUS_RATE).toFixed(1) + '%）　2つ以上 ' + (100 * c.multi / N).toFixed(3) + '%　組み合わせ ' + JSON.stringify(combo));
as(['meet', 'power', 'speed'].every(k => Math.abs(each[k] / N - q) < 0.0012), '各能力が独立して、同じ確率（約' + (100 * q).toFixed(2) + '%）で天才になる');
as(Math.abs(c.any / N - BB.GENIUS_RATE) < 0.002, '「どれかが天才」の確率は、従来の天才発生率（' + (100 * BB.GENIUS_RATE).toFixed(1) + '%）のまま（' + (100 * c.any / N).toFixed(2) + '%）');
as(c.multi > 0 && Object.keys(combo).some(k => k.includes('+')), '複数の能力が天才になる選手が生成される（' + c.multi + '人／' + N + '人）');
as(Math.abs(mgp / mg - nmgp / nmg) < 0.004, 'ミートが天才でも、パワーが天才になる確率は変わらない（' + (100 * mgp / mg).toFixed(2) + '% / ' + (100 * nmgp / nmg).toFixed(2) + '%）');
const expect2 = 3 * q * q * (1 - q) + q * q * q;
as(c.multi / N < expect2 * 1.6 && c.multi / N > expect2 * 0.5 && c.multi / c.any < 0.03, '2つ以上が重なる確率は、各確率の積に応じて希少（理論 ' + (100 * expect2).toFixed(3) + '%、実際 ' + (100 * c.multi / N).toFixed(3) + '%）');
as(c.three <= c.multi / 10, '3つ重なるのは、2つ重なるよりさらに希少（' + c.three + '人）');
// 上限・成長：複数の天才の能力は上限なし、それ以外は100まで。成長倍率はそれぞれの天才能力に掛かる
{ const p = BB.genPlayer({ grade: 1, pos: '左', base: 50, spread: 8, year: 2030, school: 'x', used: {} }); BB.makeGenius(p, 'meet'); BB.makeGenius(p, 'power');
  as(BB.capOf(p, 'meet') === BB.GENIUS_CAP && BB.capOf(p, 'power') === BB.GENIUS_CAP && BB.capOf(p, 'speed') === 100, '天才の能力（ミート・パワー）は上限なし、天才でない能力（走力）は100まで');
  // 同じ選手・同じ能力で、天才かどうかだけを切り替えて比べる（体格・個体差の影響を除く）
  const ratio = k => { const q1 = JSON.parse(JSON.stringify(p)), q0 = JSON.parse(JSON.stringify(p)); q1.ind[k] = 0; q0.ind[k] = 0; q0.genius = null; q0.geniusX = []; if (k === 'meet') { q1.genius = 'meet'; q1.geniusX = ['power']; } else { q1.genius = 'meet'; q1.geniusX = ['power']; } return BB.ease(q1, k) / BB.ease(q0, k); };
  as(Math.abs(ratio('meet') - BB.GENIUS_MULT) < 0.01 && Math.abs(ratio('power') - BB.GENIUS_MULT) < 0.01, '天才の能力の成長倍率（×' + BB.GENIUS_MULT + '）が、それぞれの能力に掛かる（ミート ×' + ratio('meet').toFixed(2) + '、パワー ×' + ratio('power').toFixed(2) + '）'); }
// 新入生生成：天才を含む新入生が正常に生成され、複数でも壊れない
{ let bad = 0, multi = 0; for (let t = 0; t < 60; t++) { const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); let g = 0; while (S.phase === 'pref' || S.phase === 'nat') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) break; } BB.retireSeniors(S); BB.beginNewYear(S);
    S.freshSets.forEach(set => set.forEach(p => { if (BB.geniusKinds(p).length > 1) multi++; BB.STAT_KEYS.forEach(k => { if (!Number.isFinite(p[k])) bad++; }); if (BB.geniusKinds(p).some(k => !BB.GENIUS_KINDS.includes(k))) bad++; })); BB.chooseFreshmen(S, 0); }
  as(bad === 0, '新入生の生成に不具合なし'); }
// 表示：複数の天才能力が分かる表示
{ const p = { genius: 'meet', geniusX: ['power', 'speed'] }; as(BB.geniusText(p) === 'ミート・パワー・走力', '複数の天才能力の表示：' + BB.geniusText(p)); }
// 古いセーブ（天才が1つの文字列だけ）との互換
{ const p = { genius: 'power' }; as(BB.isG(p, 'power') && !BB.isG(p, 'meet') && BB.geniusKinds(p).length === 1 && BB.geniusText(p) === 'パワー', '古い形式（天才が1つ）の選手も、そのまま動く'); }
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
