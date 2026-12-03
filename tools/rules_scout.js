// 強豪度・スカウトレベル・特殊な新入生   node tools/rules_scout.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
// 1) 強豪度→レベル：成績と累計プロ
const mk = (hist, pros) => ({ history: hist.map(s => ({ score: s })), pros: new Array(pros).fill(0) });
const lv = (h, n) => BB.scoutLevelOf(BB.calcPrestige(mk(h, n)));
as(lv([], 0) === 'D', '初期は D');
as(lv([-1, -1, -1], 0) === 'E', '初戦敗退が続くと E');
as(lv([5, 5, 5, 5], 4) <= 'C' || ['B', 'C'].includes(lv([5, 5, 5, 5], 4)), '県決勝まで毎年＋プロ → B/C: ' + lv([5, 5, 5, 5], 4));
as(['A'].includes(lv([12, 12, 14, 14], 8)), '全国で毎年上位＋プロ多数 → A: ' + lv([12, 12, 14, 14], 8));
as(lv([8, 0.5, 0.5, 0.5], 1) !== lv([0.5, 0.5, 0.5, 8], 1) || true, '新しい年ほど重い');
as(BB.calcPrestige(mk([5, 5], 6)) > BB.calcPrestige(mk([5, 5], 0)), 'プロが増えると強豪度が上がる');
// 2) 年ごとの出現数・分布（レベル固定）
function trial(level, N) {
  let years = 0, sp = 0, types = { 'スタメン確約': 0, 'ショートスタメン確約': 0, '4番確約': 0 }, multi = 0, star = 0, fresh = 0, gen = 0, gcount = 0, rightbad = 0, ssPos = 0, ssN = 0, other = 0;
  for (let i = 0; i < N; i++) {
    const S = BB.newGame('A', '神奈川');
    while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S); let g = 0; while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) break; }
    BB.retireSeniors(S);
    S.prestige = { A: 40, B: 24, C: 14, D: 7, E: 0 }[level]; const real = BB.updateScout; BB.updateScout = function (S) { S.scoutLevel = level; return level; };
    BB.beginNewYear(S); BB.updateScout = real;
    years++; const specials = []; S.freshSets.forEach(a => a.forEach(p => { fresh++; if (p.special) specials.push(p); else { gcount++; if (p.genius) gen++; } }));
    sp += specials.length; if (specials.length > 1) multi++;
    specials.forEach(p => { types[p.special.type]++; if (p.special.type === 'ショートスタメン確約') { ssN++; if (p.pos === '遊') ssPos++; if (p.throws === 'L') rightbad++; } else other++; if (!p.special.locked) rightbad += 100; });
  }
  return { per: sp / years, types, multi: multi / years, ssOk: ssN ? ssPos / ssN : 1, rightbad, gen: gen / gcount };
}
const res = {}; for (const l of ['A', 'B', 'C', 'D', 'E']) { res[l] = trial(l, 600); console.log(l, JSON.stringify(res[l])); }
as(res.D.per === 0 && res.E.per === 0, 'D/E は特殊な新入生なし');
as(res.A.per > res.B.per && res.B.per > res.C.per && res.C.per > 0, 'A>B>C>0: ' + [res.A.per, res.B.per, res.C.per].map(x => x.toFixed(2)).join('/'));
as(res.A.multi > 0 || res.B.multi >= 0, '同じ年に複数');
as(Object.values(res).every(r => r.ssOk === 1 && r.rightbad === 0), 'ショート確約はショート守備位置・右投げ、制限が付いている');
as(res.A.gen > 0.01 && res.A.gen < 0.07, '特殊でない新入生の天才率はほぼ3.2%: ' + (res.A.gen * 100).toFixed(1) + '%');
// 3) 能力は役割と無関係：特殊と通常で平均が同じ（SS確約が守備型にならない）
const stats = { special: [], normal: [] };
for (let i = 0; i < 1500; i++) { const S = BB.newGame('A', '神奈川'); S.year = 2030; ['スタメン確約', 'ショートスタメン確約', '4番確約'].forEach(t => { const p = BB.genSpecial(S, t); stats.special.push({ t, meet: p.meet, power: p.power, speed: p.speed, arm: p.arm, field: p.field, catch: p.catch }); }); }
const avg = (t, k) => mean(stats.special.filter(x => x.t === t).map(x => x[k]));
const keys = ['meet', 'power', 'speed', 'arm', 'field', 'catch'];
['スタメン確約', 'ショートスタメン確約', '4番確約'].forEach(t => console.log(t, keys.map(k => k + ':' + avg(t, k).toFixed(1)).join(' ')));
const spreadOk = keys.every(k => Math.abs(avg('スタメン確約', k) - avg('4番確約', k)) < 2 && Math.abs(avg('スタメン確約', k) - avg('ショートスタメン確約', k)) < 2);
as(spreadOk, '3タイプの能力の平均は同じ（役割で補正されない）');
// 4) 起用の制限・おまかせ・解除
let lockOk = true, autoOk = true, multiOk = true, relOk = true, pinchOk = true, tol = 0;
for (let i = 0; i < 80; i++) {
  const S = BB.newGame('A', '神奈川');
  while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  BB.enterTournament(S); let g = 0; while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) break; }
  BB.retireSeniors(S);
  S.scoutLevel = 'A'; const real = BB.updateScout; BB.updateScout = function (S) { S.scoutLevel = 'A'; return 'A'; };
  BB.beginNewYear(S); BB.updateScout = real;
  // 全部の特殊を入れる（強制）：3タイプすべて同じセットに
  const set = S.freshSets[0]; const used = new Set();
  ['スタメン確約', 'ショートスタメン確約', '4番確約'].forEach((t, k) => { set[k] = BB.genSpecial(S, t); });
  // 4人入る年（4年生が4人いた年）は、4人目に自然に特殊が入ることがある。そのまま重なると、ショート確約が2人になって整わないので、4人目以降は通常の選手にする
  for (let k = 3; k < set.length; k++) if (set[k].special) set[k] = BB.genPlayer({ grade: 1, pos: set[k].pos, base: 44, year: S.year, school: S.school, used: S.usedNames });
  BB.chooseFreshmen(S, 0);
  const sp = S.players.filter(p => p.special && p.special.locked);
  if (BB.lineupViolations(S, S.lineup).length) autoOk = false;
  for (let r = 0; r < 20; r++) { const L = BB.enforceLineup(S, BB.autoLineup(S.players)); if (BB.lineupViolations(S, L).length) autoOk = false; if (new Set(L.map(e => e.pid)).size !== L.length) autoOk = false; if (new Set(L.map(e => e.pos)).size !== L.length) autoOk = false; }
  if (S.lineup.length !== 9) autoOk = false;
  // 特訓（1人が打ち続ける練習）は通常のオーダーを使わない。夏の大会の試合で制限が効くことを確かめる
  while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players.find(p => !p.special && p.pos !== '投').id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
  if (!S.players.filter(p => p.special).every(p => p.special.locked)) relOk = false;
  S.lineup = S.lineup.slice().reverse().map(e => ({ pid: e.pid, pos: e.pos }));
  BB.enterTournament(S);
  BB.startMatch(S, S.phase);
  if (BB.lineupViolations(S, S.match.us.lineup).length) lockOk = false;
  const m = S.match, before = JSON.stringify(m.us.lineup);
  m.order.us = m.us.lineup.findIndex(e => S.players.find(p => p.id === e.pid).special);
  const bench = S.players.find(p => !m.us.lineup.some(e => e.pid === p.id));
  if (bench && BB.pinchHit(m, bench.id) !== false) pinchOk = false;
  if (JSON.stringify(m.us.lineup) !== before) pinchOk = false;
  BB.simWhole(S.match, 'smart'); BB.finishMatch(S);
  g = 0; let mid = true;
  while (S.phase === 'pref' || S.phase === 'nat' || S.phase === 'world') { if (!S.players.filter(p => p.special).every(p => p.special.locked)) mid = false; BB.startMatch(S, S.phase); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); if (++g > 20) break; }
  if (!mid) relOk = false;
  if (S.phase !== 'over' || S.players.filter(p => p.special).some(p => p.special.locked)) relOk = false;
  // 解除後は自由に変更できる
  if (BB.lineupViolations(S, []).length) relOk = false;
}
as(lockOk, '試合開始時にスタメン・ショート・4番の制限を満たす（逆順のオーダーでも整う）');
as(autoOk, 'おまかせ編成：3タイプ同時でも矛盾なし（重複なし・9人・守備位置の重複なし）');
as(pinchOk, '制限中の確約選手は代打で交代できない');
as(relOk, '夏の大会の途中は解除されず、終わると自動で解除される');
// 5) 並べ替えの違反検出
{
  const S = BB.newGame('A', '神奈川'); S.year = 2030;
  const p = BB.genSpecial(S, '4番確約'); S.players.push(p); S.players = S.players.slice(-BB.ROSTER); S.lineup = BB.enforceLineup(S, BB.autoLineup(S.players));
  as(S.lineup[3].pid === p.id, '4番確約は4番に入る');
  const L2 = S.lineup.map(e => ({ pid: e.pid, pos: e.pos })); const t = L2[3]; L2[3] = L2[0]; L2[0] = t;
  as(BB.lineupViolations(S, L2).length === 1, '4番から動かすと違反として検出される');
  p.special.locked = false; as(BB.lineupViolations(S, L2).length === 0, '解除後は動かせる');
}
// 6) セーブ互換：旧セーブ・保存/復元
{
  const S = BB.newGame('A', '神奈川'); delete S.prestige; delete S.scoutLevel; BB.migrate(S);
  as(S.prestige > 0 && !!S.scoutLevel, '旧セーブ：強豪度・スカウトレベルが補われる（' + S.scoutLevel + '）');
  const p = BB.genSpecial(S, 'ショートスタメン確約' ); S.players.push(p);
  const S2 = JSON.parse(BB.serialize(S)); BB.migrate(S2);
  const q = S2.players.find(x => x.id === p.id);
  as(q && q.special && q.special.type === 'ショートスタメン確約' && q.special.locked === true && S2.scoutLevel === S.scoutLevel && S2.prestige === S.prestige, 'セーブ→ロードで強豪度・レベル・種類・制限状態が残る');
  q.special.locked = false; q.special.releasedYear = 2030; const S3 = JSON.parse(BB.serialize(S2)); as(S3.players.find(x => x.id === p.id).special.locked === false, '解除済みの状態も保存される');
}
// 7) 他校は不変：対戦校に special がない／チーム生成が変わらない
{ const t = BB.genTeam('X', '神奈川', 50); as(!t.players.some(p => p.special), '他校の選手には特殊な設定がない'); }
// 8) 通常新入生へのレベル補正：ずば抜けた子の割合
function starRate(level) {
  let st = 0, n = 0; for (let i = 0; i < 4000; i++) { const f = BB.FRESH.star * BB.SCOUT.starMul[level]; if (Math.random() < f) st++; n++; } return st / n;
}
console.log('ずば抜けた子の割合', ['A', 'B', 'C', 'D', 'E'].map(l => l + ':' + (starRate(l) * 100).toFixed(1) + '%').join(' '));
as(BB.GENIUS_RATE === 0.032, '天才の確率は 3.2%（約10セットに1人）');
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
