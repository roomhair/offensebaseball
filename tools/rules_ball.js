// 打球の多様性と、画面の打球と結果の一致を確認する
// node tools/rules_ball.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true;
const as = (c, msg) => { console.log(c ? 'ok  ' : 'NG  ', msg); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川');
while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
function setup(stats) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.bases = [null, null, null]; m.outs = 0;
  const b = BB.currentBatter(m); Object.assign(b, { meet: 50, power: 50, traj: 2, spray: 0, bats: '右', speed: 50 }, stats || {});
  return { m, b };
}
function pitchOf(o) { return Object.assign({ inZone: true, zx: 0, zy: 0, type: 'ストレート', kmh: 130, k: 30, dur: 500, hand: 'R', inSide: -1, mv: { dx: 0, dy: 0 } }, o || {}); }
// 打席を1つ行い、打球（インプレー）の情報を返す
function swing(stats, pitch, err) {
  const { m } = setup(stats); const ev = BB.userPitch(m, pitch, { act: 'swing', err })[0]; S.match = null;
  if (ev.type === 'play' && ev.bb) return ev; return null;
}
function collect(n, stats, pitch, errFn) { const r = []; for (let i = 0, g = 0; i < n * 40 && r.length < n; i++) { const e = swing(stats, pitchOf(typeof pitch === 'function' ? pitch() : pitch), errFn()); if (e) r.push(e); } return r; }
const mean = (a, f) => a.reduce((s, x) => s + f(x), 0) / Math.max(1, a.length);
const sd = (a, f) => { const m = mean(a, f); return Math.sqrt(mean(a, x => (f(x) - m) ** 2)); };
const kindShare = (a) => ['ground', 'line', 'fly', 'pop'].map(k => k.slice(0, 1) + Math.round(100 * a.filter(e => e.bb.kind === k).length / Math.max(1, a.length)) + '%').join(' ');

// 1) 同じ球種・同じコースでも、タイミングで打球が変わる
console.log('\n[1] 同じ球（ストレート130km/h・真ん中）で、タイミングだけ変える（早い＝マイナス）');
const rows1 = [];
for (const t of [-100, -70, -35, 0, 35, 70, 100]) {
  const a = collect(500, {}, {}, () => t + BB.gauss() * 8);
  rows1.push({ t, dir: mean(a, e => e.bb.dir), v: mean(a, e => e.bb.v), D: mean(a, e => e.bb.D), q: mean(a, e => e.bb.q), ks: kindShare(a), n: a.length });
  console.log(`  ${String(t).padStart(5)}ms  方向${mean(a, e => e.bb.dir).toFixed(1).padStart(6)}°  速度${mean(a, e => e.bb.v).toFixed(0)}km/h  飛距離${mean(a, e => e.bb.D).toFixed(0)}  質${mean(a, e => e.bb.q).toFixed(2)}  ${kindShare(a)}`);
}
as(rows1[0].dir < rows1[3].dir - 4 && rows1[6].dir > rows1[3].dir + 4, '早いと引っ張り（右打者は左）、遅いと反対方向へ（方向が連続的に変わる）');
as(rows1[3].v > rows1[0].v + 3 && rows1[3].v > rows1[6].v + 3, '芯に近いほど打球が速い');
const gs = rows1.map(r => parseInt(r.ks.match(/g(\d+)/)[1]));
as(gs[5] > gs[3] + 2, '遅いほどゴロが増える（詰まる）');   // 100ms遅いと、ほとんど空振り・ファウルで打球の数が少なくぶれるので、70ms遅いところで比べる

// 2) 同じタイミングでも、コースで変わる
console.log('\n[2] 同じタイミング（芯）で、コースだけ変える（右打者：内角＝zxマイナス）');
const rows2 = {};
for (const [name, zx, zy] of [['内角・真ん中', -0.9, 0], ['真ん中', 0, 0], ['外角・真ん中', 0.9, 0], ['真ん中・高め', 0, 0.9], ['真ん中・低め', 0, -0.9]]) {
  const a = collect(500, {}, { zx, zy }, () => BB.gauss() * 15); rows2[name] = a;
  console.log(`  ${name.padEnd(8)} 方向${mean(a, e => e.bb.dir).toFixed(1).padStart(6)}°  角度${mean(a, e => e.bb.angle).toFixed(1).padStart(5)}°  速度${mean(a, e => e.bb.v).toFixed(0)}  飛距離${mean(a, e => e.bb.D).toFixed(0)}  ${kindShare(a)}`);
}
// 最適なミートポイントはコースで前後する：内角（体に近い）は前（早め）、外角（体から遠い）は後ろ（遅め）。それぞれ最適な側で振ったほうが、当たりの質が高い
{
  const q = (zx, err) => mean(collect(3000, {}, { zx, zy: 0 }, () => err + BB.gauss() * 6), e => e.bb.q);
  const inE = q(-0.9, -25), inL = q(-0.9, 25), outE = q(0.9, -25), outL = q(0.9, 25);
  console.log(`  内角：早め質${inE.toFixed(2)}／遅め質${inL.toFixed(2)}　外角：早め質${outE.toFixed(2)}／遅め質${outL.toFixed(2)}`);
  as(inE > inL, '内角は、前（早め）で捉えるほうが良い当たり');
  as(outL >= outE - 0.04, '外角は、後ろ（遅め）で捉えるほうが、前（早め）と同じかそれ以上に良い当たり（ギリギリのコースは、ずれによる質の低下を小さくしたので、ほぼ同じ）');
}
const fl = (a) => a.filter(e => e.bb.kind === 'fly' || e.bb.kind === 'line' || e.bb.kind === 'pop').length / a.length;
as(Math.abs(fl(rows2['真ん中・高め']) - fl(rows2['真ん中・低め'])) < 0.05, '投球の高さ（縦方向の位置）は、打球の種類に影響しない（高さの概念はない）');
// 内角を振り遅れる／早めに捉える
const inLate = collect(600, {}, { zx: -1, zy: 0 }, () => 70 + BB.gauss() * 15), inEarly = collect(600, {}, { zx: -1, zy: 0 }, () => -35 + BB.gauss() * 10);
console.log(`  内角を遅れて捉える: 速度${mean(inLate, e => e.bb.v).toFixed(0)} 質${mean(inLate, e => e.bb.q).toFixed(2)} 詰まり系${Math.round(100 * inLate.filter(e => /詰まった|根元/.test(e.bb.tag)).length / inLate.length)}%  / 内角を早めに捉える: 速度${mean(inEarly, e => e.bb.v).toFixed(0)} 方向${mean(inEarly, e => e.bb.dir).toFixed(0)}° 質${mean(inEarly, e => e.bb.q).toFixed(2)}`);
as(mean(inLate, e => e.bb.v) < mean(inEarly, e => e.bb.v) - 3, '内角は、遅れると弱い打球・詰まり、早めに捉えると強い打球');
const outEarly = collect(600, {}, { zx: 1, zy: 0 }, () => -60 + BB.gauss() * 10), outLate = collect(600, {}, { zx: 1, zy: 0 }, () => 60 + BB.gauss() * 10);
console.log(`  外角を早く振る: 方向${mean(outEarly, e => e.bb.dir).toFixed(0)}° 質${mean(outEarly, e => e.bb.q).toFixed(2)} / 外角を遅めに捉える: 方向${mean(outLate, e => e.bb.dir).toFixed(0)}° 質${mean(outLate, e => e.bb.q).toFixed(2)}`);
as(mean(outEarly, e => e.bb.dir) < mean(outLate, e => e.bb.dir) - 8, '外角は、早く振ると引っ張り方向、遅めに捉えると流し方向');

// 3) 球種・球速で、打ち損じ方・打球の特徴が変わる
console.log('\n[3] 球種・球速による違い（同じコース・同じタイミングのばらつき）');
const types = [['ストレート140', { type: 'ストレート', kmh: 142, k: 20 }], ['ストレート115', { type: 'ストレート', kmh: 115, k: 20 }], ['スライダー', { type: 'スライダー', kmh: 122, k: 70 }], ['カーブ', { type: 'カーブ', kmh: 105, k: 75 }], ['チェンジアップ', { type: 'チェンジアップ', kmh: 108, k: 50 }]];
const typeRes = {};
for (const [name, p] of types) {
  const a = collect(3000, {}, p, () => BB.gauss() * 45); typeRes[name] = a;
  const tags = {}; a.forEach(e => { tags[e.bb.tag || '通常'] = (tags[e.bb.tag || '通常'] || 0) + 1; });
  console.log(`  ${name.padEnd(10)} 速度${mean(a, e => e.bb.v).toFixed(0)} 質${mean(a, e => e.bb.q).toFixed(2)} 角度${mean(a, e => e.bb.angle).toFixed(1)}° ${kindShare(a)}  当たり方:${Object.entries(tags).sort((x, y) => y[1] - x[1]).map(([k, v]) => k + Math.round(100 * v / a.length) + '%').join(' ')}`);
}
as(mean(typeRes['スライダー'], e => e.bb.q) < mean(typeRes['ストレート115'], e => e.bb.q), '変化の大きい球は、芯を外しやすい');
as(mean(typeRes['ストレート140'], e => e.bb.v) > mean(typeRes['ストレート115'], e => e.bb.v), '球速が速い球の打球は速い');
const fooled = collect(600, {}, { type: 'ストレート', kmh: 146, k: 20 }, () => 85 + BB.gauss() * 10), swim = collect(600, {}, { type: 'チェンジアップ', kmh: 106, k: 50 }, () => -80 + BB.gauss() * 10);
console.log(`  速球に差し込まれる: 差し込まれた${Math.round(100 * fooled.filter(e => e.bb.tag === '差し込まれた').length / fooled.length)}% 速度${mean(fooled, e => e.bb.v).toFixed(0)}  / チェンジアップで泳ぐ: 泳いだ${Math.round(100 * swim.filter(e => e.bb.tag === '泳いだ').length / swim.length)}% 速度${mean(swim, e => e.bb.v).toFixed(0)}`);
as(fooled.filter(e => e.bb.tag === '差し込まれた').length > fooled.length * 0.2, '速球に差し込まれると「差し込まれた当たり」が出る');
as(swim.filter(e => e.bb.tag === '泳いだ').length > swim.length * 0.15, 'チェンジアップにタイミングを崩されると「泳いだ当たり」が出る');

// 4・5) 種類ごとに複数の軌道、速度・飛距離の幅
console.log('\n[4・5] 打球タイプ（種類ごとに複数の軌道）と速度・飛距離・滞空時間');
const mix = collect(6000, {}, () => ({ zx: (Math.random() - 0.5) * 1.8, zy: (Math.random() - 0.5) * 1.8, type: ['ストレート', 'スライダー', 'カーブ', 'チェンジアップ'][Math.floor(Math.random() * 4)], kmh: 108 + Math.random() * 38, k: 20 + Math.random() * 60 }), () => BB.gauss() * 80);
const subs = {}; mix.forEach(e => { subs[e.bb.sub] = (subs[e.bb.sub] || 0) + 1; });
['ground', 'line', 'fly', 'pop'].forEach(k => {
  const a = mix.filter(e => e.bb.kind === k); const ss = {}; a.forEach(e => { ss[e.bb.sub] = (ss[e.bb.sub] || 0) + 1; });
  console.log(`  ${k.padEnd(6)} 速度${Math.min(...a.map(e => e.bb.v)).toFixed(0)}〜${Math.max(...a.map(e => e.bb.v)).toFixed(0)}(SD${sd(a, e => e.bb.v).toFixed(0)}) 角度${Math.min(...a.map(e => e.bb.angle)).toFixed(0)}〜${Math.max(...a.map(e => e.bb.angle)).toFixed(0)}° 距離${Math.min(...a.map(e => e.bb.D)).toFixed(0)}〜${Math.max(...a.map(e => e.bb.D)).toFixed(0)} 滞空${(Math.min(...a.map(e => e.bb.hang)) / 1000).toFixed(1)}〜${(Math.max(...a.map(e => e.bb.hang)) / 1000).toFixed(1)}s  タイプ数${Object.keys(ss).length}: ${Object.entries(ss).sort((x, y) => y[1] - x[1]).map(([k2, v]) => k2 + Math.round(100 * v / a.length) + '%').join(' ')}`);
  as(Object.keys(ss).length >= 4, `${k}：複数（4種類以上）のタイプがある（${Object.keys(ss).length}）`);
});
// 能力との連動：パワーが低くても鋭いライナー、パワーが高くても打ち損じれば弱いゴロ
const lowP = collect(10000, { power: 20 }, { zx: 0, zy: 0 }, () => BB.gauss() * 20), hiP = collect(2500, { power: 90 }, { zx: 0, zy: 0 }, () => BB.gauss() * 20);
const hiBad = collect(1500, { power: 90 }, { zx: 0, zy: 0 }, () => (Math.random() < 0.5 ? -95 : 95) + BB.gauss() * 10);
const lowHardLine = lowP.filter(e => e.bb.kind === 'line' && e.bb.v >= 125).length, hiWeakGround = hiBad.filter(e => e.bb.kind === 'ground' && e.bb.v < 95).length;
console.log(`  パワー20: 平均速度${mean(lowP, e => e.bb.v).toFixed(0)} 強い(125以上)ライナー${lowHardLine}本 / パワー90: 平均速度${mean(hiP, e => e.bb.v).toFixed(0)} / パワー90でタイミングを外すと: 弱い(95未満)ゴロ${hiWeakGround}本`);
as(mean(hiP, e => e.bb.v) > mean(lowP, e => e.bb.v) + 8, 'パワーが高いほど打球が速い');
as(lowHardLine > 0 && hiWeakGround > 0, 'パワーが低くても鋭いライナーが出て、パワーが高くても打ち損じれば弱いゴロが出る');
const trajRes = [1, 4].map(t => collect(2500, { traj: t }, {}, () => BB.gauss() * 30));
console.log(`  弾道1: ${kindShare(trajRes[0])} 平均角度${mean(trajRes[0], e => e.bb.angle).toFixed(1)}° / 弾道4: ${kindShare(trajRes[1])} 平均角度${mean(trajRes[1], e => e.bb.angle).toFixed(1)}°`);
as(mean(trajRes[1], e => e.bb.angle) > mean(trajRes[0], e => e.bb.angle) + 4, '弾道が高いほど打球角度が高い');

// 6) 同じような条件でも、自然な範囲でばらつく
const same = collect(1500, {}, {}, () => BB.gauss() * 10);
console.log(`\n[6] ほぼ同じ条件（真ん中・芯）の打球のばらつき: 速度SD${sd(same, e => e.bb.v).toFixed(1)} 角度SD${sd(same, e => e.bb.angle).toFixed(1)}° 方向SD${sd(same, e => e.bb.dir).toFixed(1)}° タイプ${new Set(same.map(e => e.bb.sub)).size}種類 ${kindShare(same)}`);
as(sd(same, e => e.bb.v) > 6 && sd(same, e => e.bb.angle) > 6 && new Set(same.map(e => e.bb.sub)).size >= 10, '同じ条件でも、速度・角度・方向・タイプが毎回違う');

// 8) 画面（打球の軌道）と結果の一致
console.log('\n[8] 画面の打球と結果の一致');
const SP = BB.SPOT; let outs = 0, outFar = 0, hits = 0, hitNear = 0, tot = 0, maxOutDist = 0;
const d0 = (() => { const { m } = setup(); S.match = null; return null; })();
for (let i = 0; i < 6000; i++) {
  const { m } = setup(); const p = pitchOf({ zx: (Math.random() - 0.5) * 1.6, zy: (Math.random() - 0.5) * 1.6, kmh: 110 + Math.random() * 35 });
  const ev = BB.userPitch(m, p, { act: 'swing', err: BB.gauss() * 70 })[0]; S.match = null;
  if (!ev || ev.type !== 'play' || !ev.ball || !ev.bb || ev.hr) continue;
  const k = ev.ball.kind; if (k !== 'fly' && k !== 'line' && k !== 'pop') continue;
  const pos = ev.fielder; if (!pos || !SP[pos]) continue; tot++;
  const dist = Math.hypot(ev.ball.to[0] - SP[pos][0], ev.ball.to[1] - SP[pos][1]);
  if (ev.hitType) { hits++; let md = 1e9; for (const q in SP) if (q !== '投' && q !== '捕') md = Math.min(md, Math.hypot(ev.ball.to[0] - SP[q][0], ev.ball.to[1] - SP[q][1])); if (md < 18) hitNear++; }
  else if (ev.outsAdd > 0 && !ev.error) { outs++; maxOutDist = Math.max(maxOutDist, dist); if (dist > 130) outFar++; }
}
console.log(`  飛球・ライナー ${tot}本：アウト${outs}本のうち、捕球位置が野手の定位置から130以上離れたもの ${outFar}本（最大${maxOutDist.toFixed(0)}）／ ヒット${hits}本のうち、落下点が野手の定位置のすぐ近く（18未満）のもの ${hitNear}本`);
as(outFar === 0, 'アウトの打球は、野手が届く範囲に落ちる（定位置から離れすぎた捕球がない）');
as(hitNear <= hits * 0.04, 'ヒットの打球は、野手の真正面（定位置のすぐ近く）に落ちることがほとんどない');
// 野手の頭を越えて（深く）落ちるのにアウト、浅くて野手の目の前なのに長打、がないか
let fenceSingle = 0, deepOut = 0, shallowXbh = 0, ofOut = 0, ofXbh = 0;
for (let i = 0; i < 6000; i++) {
  const { m } = setup(); const ev = BB.userPitch(m, pitchOf({ zx: (Math.random() - 0.5) * 1.6, zy: (Math.random() - 0.5) * 1.6 }), { act: 'swing', err: BB.gauss() * 70 })[0]; S.match = null;
  if (!ev || ev.type !== 'play' || !ev.ball || !ev.bb || ev.hr) continue;
  const D = Math.hypot(ev.ball.to[0], ev.ball.to[1]);
  if (ev.hitType === '1B' && !ev.infield && D >= 296) { fenceSingle++; if (process.env.DBG) console.log('   フェンス単打', ev.kind, D.toFixed(0), 'bbD', ev.bb.D.toFixed(0), 'hang', ev.bb.hang.toFixed(0), ev.bb.sub, ev.fielder, ev.text); }
  if (ev.hitType === '2B' || ev.hitType === '3B') { ofXbh++; if (D < 172) { shallowXbh++; if (process.env.DBG) console.log('   浅い長打', ev.hitType, ev.kind, ev.infield, ev.fielder, D.toFixed(0), ev.bb.sub, ev.text); } }
  if (ev.outsAdd > 0 && !ev.error && '左中右'.indexOf(ev.fielder) >= 0 && ev.ball.kind === 'fly') { ofOut++; if (D > 330) deepOut++; }
}
console.log(`  長打${ofXbh}本のうち、浅い落下（172未満）${shallowXbh}本 ／ 外野フライのアウト${ofOut}本のうち、フェンスを越える距離（330超）${deepOut}本`);
as(fenceSingle === 0, 'フェンス近く（落下点296以上）まで届いた打球が単打になることはない（' + fenceSingle + '本）');
as(shallowXbh <= ofXbh * 0.01 && deepOut === 0, '浅い当たりが長打になる・フェンスを越える距離がアウトになる、がない');
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exitCode = ok ? 0 : 1;
