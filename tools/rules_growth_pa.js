// 試合後の成長（項目1・2）の検証   node tools/rules_growth_pa.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const KEYS = BB.STAT_KEYS;
function fakeMatch(S, p, evs, box) {
  const b = Object.assign(BB.emptyStats(), box || {}); b.seq = [];
  return { kind: 'pref', label: '県予選 1回戦', them: { name: '相手' }, us: { lineup: [{ pid: p.id, pos: p.pos }] }, box: { [p.id]: b }, dbox: {}, paEv: evs, tokkun: false };
}
function fresh() { const S = BB.newGame('A', '神奈川'); const p = S.players[0]; KEYS.forEach(k => { p[k] = 40; }); p.traj = 2; return { S, p }; }
// --- 1) 守備・肩力・捕球は、試合の内容に関係なく、独立したランダムで成長する
let dg = { field: 0, arm: 0, catch: 0 }, n = 0, withNoEvent = 0;
for (let i = 0; i < 6000; i++) { const { S, p } = fresh(); const before = Object.assign({}, p); BB.applyGrowth(S, fakeMatch(S, p, []), true); n++; ['field', 'arm', 'catch'].forEach(k => { dg[k] += p[k] - before[k]; if (p[k] > before[k]) withNoEvent++; }); }
console.log(`  打席も守備機会もない試合（ゼロの試合）でも、1人・1試合あたり 守備力+${(dg.field / n).toFixed(3)} 肩力+${(dg.arm / n).toFixed(3)} 捕球+${(dg.catch / n).toFixed(3)}`);
as(dg.field > 0 && dg.arm > 0 && dg.catch > 0, '守備・肩力・捕球は、試合の内容（好守備など）に関係なくランダムに成長する');
// 独立性：3つが同時に決まるのではなく、それぞれ別の判定（同時成長の割合が、独立なら期待される値に近い）
let both = 0, fU = 0, aU = 0; for (let i = 0; i < 8000; i++) { const { S, p } = fresh(); const b = Object.assign({}, p); BB.applyGrowth(S, fakeMatch(S, p, []), true); const f = p.field > b.field, a = p.arm > b.arm; if (f) fU++; if (a) aU++; if (f && a) both++; }
as(Math.abs(both / 8000 - (fU / 8000) * (aU / 8000)) < 0.02, `守備力と肩力は独立に判定される（同時 ${(both / 80).toFixed(1)}% ≒ 積 ${(fU / 8000 * aU / 8000 * 100).toFixed(1)}%）`);
// --- 2-1) 凡退でもミート・パワーが成長する。期待値は特訓の約1/3（確率も成長量も√(1/3)倍）
function outGainOfficial(trials, nOut, d) { let m = 0, pw = 0; for (let i = 0; i < trials; i++) { const { S, p } = fresh(); const ev = []; for (let j = 0; j < nOut; j++) ev.push({ pid: p.id, k: 'OUT', d }); BB.applyGrowth(S, fakeMatch(S, p, ev), true); m += p.meet - 40; pw += p.power - 40; } return { meet: m / trials / nOut, power: pw / trials / nOut }; }
function outGainTokkun(trials, nOut, d) { let m = 0, pw = 0; for (let i = 0; i < trials; i++) { const { S, p } = fresh(); const mm = fakeMatch(S, p, []); mm.tokkun = true; mm.tkOut = []; for (let j = 0; j < nOut; j++) mm.tkOut.push({ pid: p.id, d }); mm.tkHit = {}; BB.applyGrowth(S, mm, false); m += p.meet - 40; pw += p.power - 40; } return { meet: m / trials / nOut, power: pw / trials / nOut }; }
// 結果に依存する他の成長が混ざらないよう、守備・肩・捕球の成長は見ない。ミート・パワーは凡退だけで増える
const oo = outGainOfficial(6000, 3, 230), tt = outGainTokkun(6000, 3, 230);   // 打数が少ない（成長で能力が動かない）範囲で比べる
console.log(`  凡退1回あたりの平均：公式戦 ミート+${oo.meet.toFixed(3)} パワー+${oo.power.toFixed(3)}　特訓 ミート+${tt.meet.toFixed(3)} パワー+${tt.power.toFixed(3)}　比 ミート${(oo.meet / tt.meet).toFixed(2)} パワー${(oo.power / tt.power).toFixed(2)}`);
as(oo.meet > 0 && oo.power > 0, '公式戦でも、凡退でミート・パワーが成長する');
as(Math.abs(oo.meet / tt.meet - BB.OFFICIAL_ALL_SCALE * BB.OFFICIAL_STAT_SCALE.meet * BB.OFFICIAL_OUT_SCALE ** 2) < 0.07 && Math.abs(oo.power / tt.power - BB.OFFICIAL_ALL_SCALE * BB.OFFICIAL_STAT_SCALE.power * BB.OFFICIAL_OUT_SCALE ** 2) < 0.07, '凡退による成長の期待値は、特訓の約0.27倍（全体倍率・能力別倍率を掛けたもの）');
console.log(`  凡退の成長の確率・成長量の倍率：それぞれ ${BB.OFFICIAL_OUT_SCALE.toFixed(3)}（積 ${(BB.OFFICIAL_OUT_SCALE ** 2).toFixed(3)}）`);
as(BB.OFFICIAL_OUT_SCALE < Math.sqrt(1 / 3) && BB.OFFICIAL_OUT_SCALE > 0, '確率と成長量の両方を同じ割合で下げている（片方だけではない）');
// --- 2-2) 単打1本で10%パワー+1。1本ごとに独立。二塁打・三塁打・本塁打には適用しない
function pUp(k, cnt) { let up = 0, T = 12000; for (let i = 0; i < T; i++) { const { S, p } = fresh(); const ev = []; for (let j = 0; j < cnt; j++) ev.push({ pid: p.id, k, d: 0 }); const b = p.power; BB.applyGrowth(S, fakeMatch(S, p, ev), true); if (p.power > b) up++; } return up / T * 100; }
const p1 = pUp('1B', 1), p2 = pUp('1B', 2);
console.log(`  単打1本でパワーが上がる確率 ${p1.toFixed(1)}%（2本のとき ${p2.toFixed(1)}%、独立なら ${(100 * (1 - 0.9 ** 2)).toFixed(1)}%）`);
as(Math.abs(p1 - 10) < 1.5, '単打1本でパワーが1上がる確率は10%');
as(Math.abs(p2 - 19) < 2, '単打2本は、それぞれ独立に判定される（1−0.9²=19%）');
const pD = pUp('2B', 1);
console.log(`  二塁打1本でパワーが上がる確率 ${pD.toFixed(1)}%（既存の長打の成長：パワー+2ポイント。単打の10%判定は適用しない）`);
// 単打にはパワーの成長ポイントが元々ない：10%判定だけになっている
// --- 2-3) 打席ごとに小数のまま計算し、最後にだけ四捨五入する
{
  const { S, p } = fresh(); const orig = Math.random, scOrig = BB.OFFICIAL_OUT_SCALE; Math.random = () => 0; BB.OFFICIAL_OUT_SCALE = 0.2;   // 判定は全て成功。1打席ぶんの成長量が0.5未満になる設定にして確かめる
  const evs = [0, 1, 2, 3].map(() => ({ pid: p.id, k: 'OUT', d: 0 })); const mu = BB.tokkunExpect(BB.tokkunMu(p, 'meet', 1)) * BB.OFFICIAL_OUT_SCALE; // 1打席ぶんの成長量（小数）
  const before = p.meet; BB.applyGrowth(S, fakeMatch(S, p, evs), true); Math.random = orig; BB.OFFICIAL_OUT_SCALE = scOrig;
  const gotMeet = p.meet - before - 0; // 守備などの別判定も0で成功するが、ミートには関係しない
  console.log(`  1打席の成長量 ${mu.toFixed(3)} × 4打席 = ${(mu * 4).toFixed(3)} → 最終 ${gotMeet}（各打席で整数化すると ${4 * Math.round(mu)}）`);
  as(gotMeet === Math.round(mu * 4 * BB.OFFICIAL_ALL_SCALE), '各打席の小数を保ったまま合算し、最後に四捨五入している');
  as(mu < 0.5 && gotMeet > 4 * Math.round(mu), '各打席の段階で整数化していない（小さな成長が消えない）');
  // 小数の例：0.4+0.3+0.6+0.2=1.5 → 2（四捨五入）
  as(Math.round(0.4 + 0.3 + 0.6 + 0.2 + 1e-9) === 2, '例の確認：0.4+0.3+0.6+0.2=1.5 → 2');
}
// --- 2-4) 二重成長の防止：実際の試合で、記録された打席結果が、打者成績とちょうど一致する（1打席1件）
let bad = 0, games = 0, hitsEv = 0, hitsBox = 0;
for (let i = 0; i < 60; i++) {
  const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); BB.startMatch(S, 'pref'); const m = S.match; BB.simWhole(m, 'smart'); games++;
  m.us.lineup.forEach(e => { const b = m.box[e.pid], ev = (m.paEv || []).filter(x => x.pid === e.pid); const c = k => ev.filter(x => x.k === k).length;
    if (c('1B') !== b.H - b.D - b.T - b.HR || c('2B') !== b.D || c('3B') !== b.T || c('HR') !== b.HR || c('BB') !== b.BB + b.HBP) bad++; hitsEv += ev.filter(x => ['1B', '2B', '3B', 'HR'].includes(x.k)).length; hitsBox += b.H; });
  const before = JSON.stringify((m.paEv || []).length); BB.applyGrowth(S, m, true); if (JSON.stringify((m.paEv || []).length) !== before) bad++;
}
console.log(`  ${games}試合：打席ごとの記録と打者成績の不一致 ${bad}件（安打 記録${hitsEv} / 成績${hitsBox}）`);
as(bad === 0 && hitsEv === hitsBox, '打席ごとの成長の記録は、1打席に1件だけ（打者成績と一致。二重に処理されない）');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
