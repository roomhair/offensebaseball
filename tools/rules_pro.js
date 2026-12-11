// プロ入り後の能力の変化（野球チームメーカーの衰えの仕組みを参考）   node tools/rules_pro.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const KEYS = BB.STAT_KEYS;
function career(startAbility, pot, years, opt) {
  const S = { year: 2030, pros: [], usedNames: {}, players: [], history: [], season: {} };
  const pro = { id: 'x' + Math.random(), name: 'T', pos: '左', bats: '右', throws: 'R', school: 'A', gradYear: 2030, draftYear: 2030, draftRank: 1, team: 'T', teamHistory: [], ability: JSON.parse(JSON.stringify(startAbility)), potential: pot, birthYear: 2030 - 18, status: '現役', seasons: [], zeroYears: 0, genius: null };
  S.pros.push(pro); const traj = [];
  if (opt && opt.keep) for (let j = 0; j < BB.PRO_MIN - 1; j++) S.pros.push(Object.assign(JSON.parse(JSON.stringify(pro)), { id: 'f' + j + Math.random(), name: 'F' + j }));   // 成績を見るときは9人そろえる（9人未満は試合がない）
  for (let y = 1; y <= years; y++) { const before = mean(KEYS.map(k => pro.ability[k])); BB.simulateProSeason(S, 2030 + y); traj.push({ age: 18 + y, avg: mean(KEYS.map(k => pro.ability[k])), status: pro.status, pro }); if (pro.status === '引退' && !(opt && opt.keep)) { pro.status = '現役'; pro.retireYear = null; } }
  return traj;
}
const start = { meet: 60, power: 58, speed: 55, arm: 55, field: 52, catch: 50, traj: 2 };
const N = 600, years = 22, byAge = {};
const decl = { early: 0, n: 0 }; const first5drop = [];
for (let i = 0; i < N; i++) {
  const pot = BB.gauss();
  const t = career(start, pot, years);
  t.forEach(r => { (byAge[r.age] = byAge[r.age] || []).push(r.avg); });
  first5drop.push(t[4].avg - mean(KEYS.map(k => start[k])));
  if (t[3].avg < mean(KEYS.map(k => start[k])) - 6) decl.early++; decl.n++;
}
console.log('年齢ごとの能力平均（6能力の平均、プロ入り時=' + mean(KEYS.map(k => start[k])).toFixed(1) + '）');
console.log('  ' + [19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39].map(a => a + '歳:' + mean(byAge[a]).toFixed(1)).join('  '));
const m0 = mean(KEYS.map(k => start[k]));
as(mean(byAge[22]) > m0 + 1, '若い時期に成長する（22歳の平均 ' + mean(byAge[22]).toFixed(1) + ' > ' + m0.toFixed(1) + '）');
as(mean(first5drop) > 0, 'プロ入り5年目までに平均で下がらない（' + mean(first5drop).toFixed(1) + '）');
as(decl.early / decl.n < 0.03, 'プロ入り後4年で能力が大きく（6以上）下がる選手が3%未満（' + (100 * decl.early / decl.n).toFixed(1) + '%）');
const peakAge = Object.keys(byAge).map(Number).sort((a, b) => a - b).reduce((b, a) => mean(byAge[a]) > mean(byAge[b]) ? a : b);
as(peakAge >= 26 && peakAge <= 31, '成熟期（ピーク）は26〜31歳（' + peakAge + '歳）');
as(Math.abs(mean(byAge[31]) - mean(byAge[27])) < 3 && mean(byAge[27]) > mean(byAge[39]) + 3 && mean(byAge[33]) > mean(byAge[39]), '成熟期（27〜33歳）は能力が維持され、そのあと徐々に衰退する（27歳 ' + mean(byAge[27]).toFixed(1) + '、31歳 ' + mean(byAge[31]).toFixed(1) + '、33歳 ' + mean(byAge[33]).toFixed(1) + '、37歳 ' + mean(byAge[37]).toFixed(1) + '）');
as(mean(byAge[37]) < mean(byAge[31]) && mean(byAge[39]) < mean(byAge[37]), '年齢を重ねるほど徐々に衰退する');
as(mean(byAge[39]) > m0 - 12, '40歳手前でも極端に低い水準にはならない（39歳 ' + mean(byAge[39]).toFixed(1) + '）');
// 個人差：衰えの開始時期
const decStart = []; for (let i = 0; i < 400; i++) { const t = career(start, 0, 22); let peak = 0, pa = 19; t.forEach(r => { if (r.avg > peak) { peak = r.avg; pa = r.age; } }); decStart.push(pa); }
const sd = Math.sqrt(mean(decStart.map(x => (x - mean(decStart)) ** 2)));
const late = decStart.filter(a => a >= 32).length / decStart.length, earlyP = decStart.filter(a => a <= 25).length / decStart.length;
console.log('  ピーク年齢の分布 平均' + mean(decStart).toFixed(1) + ' 標準偏差' + sd.toFixed(1) + ' 25歳以下で頭打ち' + (100 * earlyP).toFixed(0) + '% 32歳以降まで伸びた' + (100 * late).toFixed(0) + '%');
as(sd >= 2.0 && late > 0 && earlyP > 0, '衰え始め（ピーク）の年齢に個人差がある');
// 年齢と年数の計算（高卒）
{ const S = { year: 2030, pros: [], usedNames: {}, players: [], history: [], season: {} }; const pro = { id: 'a', name: 'T', pos: '左', bats: '右', throws: 'R', school: 'A', gradYear: 2030, draftYear: 2030, draftRank: 1, team: 'T', teamHistory: [], ability: JSON.parse(JSON.stringify(start)), potential: 0, birthYear: 2012, status: '現役', seasons: [], zeroYears: 0 }; S.pros.push(pro); for (let j = 0; j < BB.PRO_MIN - 1; j++) S.pros.push(Object.assign(JSON.parse(JSON.stringify(pro)), { id: 'f' + j, name: 'F' + j }));   /* 9人そろわないと試合（成績の記録）がないので、仲間を足す */ for (let y = 2031; y <= 2034; y++) BB.simulateProSeason(S, y);
  as(pro.seasons[0].age === 19 && pro.seasons[0].n === 1 && pro.seasons[3].age === 22 && pro.seasons[3].n === 4, '高卒年齢：1年目=19歳、4年目=22歳（' + pro.seasons.map(x => x.age).join(',') + '）'); }
// 二重適用なし：1年に1回だけ能力が動く（1年の変化の大きさ）
{ const d = []; for (let i = 0; i < 2000; i++) { const S = { year: 2030, pros: [], usedNames: {}, players: [], history: [], season: {} }; const pro = { id: 'b', name: 'T', pos: '左', bats: '右', throws: 'R', school: 'A', gradYear: 2030, draftYear: 2030, draftRank: 1, team: 'T', teamHistory: [], ability: JSON.parse(JSON.stringify(start)), potential: 0, birthYear: 2012 + 8, status: '現役', seasons: [], zeroYears: 0 }; S.pros.push(pro); const b = mean(KEYS.map(k => pro.ability[k])); BB.simulateProSeason(S, 2031); d.push(Math.abs(mean(KEYS.map(k => pro.ability[k])) - b)); }
  as(mean(d) < 4 && Math.max(...d) < 15, '1年の変化は穏やか（平均 ' + mean(d).toFixed(1) + '、最大 ' + Math.max(...d).toFixed(1) + '）'); }
// 成績・記録の不具合なし
{ const t = career(start, 0.5, 12, { keep: true }); const p = t[0].pro; as(p.seasons.length >= 3 && p.seasons.every(x => Number.isFinite(x.G) && x.G >= 0 && x.G <= 143), 'プロ入り後の年度別成績が正常に作られる（' + p.seasons.length + '年）'); }
// 古いセーブ（個人差の値が無い）でも動く
{ const S = { year: 2030, pros: [], usedNames: {}, players: [], history: [], season: {} }; const pro = { id: 'c', name: 'T', pos: '左', bats: '右', throws: 'R', school: 'A', gradYear: 2030, draftYear: 2030, draftRank: 1, team: 'T', teamHistory: [], ability: JSON.parse(JSON.stringify(start)), potential: 0, birthYear: 2012, status: '現役', seasons: [], zeroYears: 0 }; S.pros.push(pro); BB.simulateProSeason(S, 2031); as(pro.agePace != null && pro.agingDecl != null, '古いセーブの選手にも個人差の値が後から付く'); }
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
