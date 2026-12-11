// 特殊変化球（打撃テスト限定）と、特殊変化球を持つ対戦投手   node tools/rules_special.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players.find(p => p.pos !== '投').id); const m = S.match; m.btest = { course: 'mid', n: 0, h: 0, hr: 0, pitch: 'ストレート', gen: false };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
function pitch(name, course) { m.btest.pitch = name; if (course) m.btest.course = course; return BB.genPitch(m); }
const hand = 'R', EZ = 1.08;
// 軌跡：直球と同じ終点へ向かう線からの横のずれ（ゾーン単位）と、進み具合の速さ
const dev = (p, t) => { const mv = p.mv, g = BB.breakProgress(mv, t), f = BB.pitchF(t, EZ, mv); return (mv.dx * (1 - g)) * f * -1 + 0; };
const spd = (p, t) => (BB.pitchF(t + 0.01, EZ, p.mv) - BB.pitchF(t - 0.01, EZ, p.mv)) / 0.02 / p.dur;   // 単位時間あたりの進み（相対）
const P = {}; for (const n of ['ストレート', ...BB.SPECIAL_NAMES]) P[n] = pitch(n, 'mid');
function pl(name, L, course) { m.btest.level = L; const p = pitch(name, course || 'mid'); m.btest.level = null; return p; }
P['チェンジアップ7'] = pl('チェンジアップ', 7);   // 旧・超チェンジアップ
const st = P['ストレート'];
console.log('球種ごとの球速（基準130km/h）:', Object.entries(P).map(([n, p]) => n + ' ' + p.kmh + 'km/h/到達' + p.dur + 'ms').join('  '));
// 6) 高速カット：球速−2〜3、途中からカット方向（利き手と逆＝dx＞0）、出だしは小さく後半で変化
{ const c = P['高速カットボール'], tot = c.mv.dx, mid = Math.abs(dev(c, 0.5) - dev(c, 0.0)), late = Math.abs(dev(c, 1.0) - dev(c, 0.75));
  as(st.kmh - c.kmh >= 2 && st.kmh - c.kmh <= 3.5, '高速カットボール：球速は直球より2〜3km/h遅い（' + (st.kmh - c.kmh) + '）');
  as(BB.breakProgress(c.mv, 0.3) === 0 && BB.breakProgress(c.mv, 0.45) === 0 && BB.breakProgress(c.mv, 0.7) > 0.1 && BB.breakProgress(c.mv, 0.9) > 0.5 && BB.breakProgress(c.mv, 1) > 0.95, '高速カットボール：序盤（4割強まで）は直球に近く、半ばから変化が現れ始める'); }
// 9) 高速ツーシーム：同じく後半で変化、方向はカットと逆（dxの符号が逆）＋沈む（dy＜0）
{ const t = P['高速ツーシーム'], c = P['高速カットボール'];
  as(st.kmh - t.kmh >= 2 && st.kmh - t.kmh <= 3.5, '高速ツーシーム：球速は直球より2〜3km/h遅い（' + (st.kmh - t.kmh) + '）');
  as(BB.breakProgress(t.mv, 0.3) === 0 && BB.breakProgress(t.mv, 0.42) === 0 && BB.breakProgress(t.mv, 0.7) > 0.1 && BB.breakProgress(t.mv, 0.95) > 0.6, '高速ツーシーム：序盤（4割強まで）は直球に近く、半ばから変化が現れ始める');
  as(Math.sign(t.mv.dx) === -Math.sign(c.mv.dx) && t.mv.dy < -0.3 && Math.abs(c.mv.dy) < 0.3, '高速カットボールと高速ツーシームは、変化の方向が逆（カットは横へ、ツーシームは反対側へ沈む）'); }
// 左投手では左右が反転
{ const l = BB.SPECIAL_PITCHES['高速カットボール'].mv('L'), r = BB.SPECIAL_PITCHES['高速カットボール'].mv('R'); as(l.dx === -r.dx, '左投手では、変化の向きが左右反転する'); }
// 7) チェンジアップ7（旧・超チェンジアップ）：通常のチェンジアップ(0.78〜0.85)よりさらに約10km/h遅い。出だしは直球並み、そこから滑らかに自然に減速（急でない）
{ const c = P['チェンジアップ7'], reg = 130 * 0.815;
  as(Math.abs((reg - c.kmh) - 10) < 2.5, 'チェンジアップ7：通常のチェンジアップ（約' + reg.toFixed(0) + 'km/h）よりさらに約10km/h遅い（' + c.kmh + 'km/h）');
  let prev = spd(c, 0.02), mono = true, maxDrop = 0; for (let t = 0.05; t <= 0.98; t += 0.03) { const v = spd(c, t); if (v > prev + 1e-12) mono = false; maxDrop = Math.max(maxDrop, 1 - v / prev); prev = v; }
  const v0 = spd(c, 0.02), v1 = spd(c, 0.3), v2 = spd(c, 0.6), v3 = spd(c, 0.95), vs = spd(st, 0.02);
  as(mono && v3 > 0, 'チェンジアップ7：速さは出だしから終わりまで単調に下がり続け、止まらない');
  as(maxDrop < 0.12, 'チェンジアップ7：減速は急でない（1刻み〈3%〉あたりの最大の落ち ' + (100 * maxDrop).toFixed(1) + '%）');
  as(v0 / v3 < 3.0 && v0 / v3 > 1.6, 'チェンジアップ7：出だしと終盤の速さの比は穏やか（' + (v0 / v3).toFixed(1) + '倍）');
  as(Math.abs(v0 / vs - 1) < 0.1, 'チェンジアップ7：手を離れた瞬間は直球並みの速さ（直球の' + (100 * v0 / vs).toFixed(0) + '%）');
  as(v1 < v0 * 0.9 && v1 > v3 && v2 > v3, 'チェンジアップ7：直球に見えるのは一瞬で、そこから連続的に遅くなる（0.3で出だしの' + (100 * v1 / v0).toFixed(0) + '%、0.6で' + (100 * v2 / v0).toFixed(0) + '%）'); }
// 8) 火の玉：出だしから滑らかにわずかに加速（急変なし）
{ const h = P['火の玉ストレート']; let prev = spd(h, 0.05), mono = true, maxJump = 0; for (let t = 0.1; t <= 0.96; t += 0.05) { const v = spd(h, t); if (v < prev - 1e-9) mono = false; maxJump = Math.max(maxJump, v / prev - 1); prev = v; }
  const ratio = spd(h, 0.95) / spd(h, 0.05), rs = spd(st, 0.95) / spd(st, 0.05);
  as(mono && maxJump < 0.15, '火の玉ストレート：速さは滑らかに増え続ける（急に変わらない。1刻みの最大変化 ' + (100 * maxJump).toFixed(1) + '%）');
  as(ratio > 1.7 && ratio < 4.2 && ratio > rs + 0.4, '火の玉ストレート：加速は「わずか」（終盤は出だしの' + ratio.toFixed(2) + '倍。直球は' + rs.toFixed(2) + '倍）'); }
// 12) 4種類は、球速・軌道・速さのプロファイルがそれぞれ異なる
{ const sig = n => JSON.stringify([P[n].kmh, P[n].mv.dx, P[n].mv.dy, P[n].mv.mode, P[n].mv.prof || 0]); const sigs = new Set([...BB.SPECIAL_NAMES, 'チェンジアップ7'].map(sig).concat([sig('ストレート')])); as(sigs.size === 5, '球種名だけでなく、実際の挙動（球速・変化・速さ）が球種ごとに異なる'); }
// 13) タイミング判定：到達時刻（dur）基準。ストライクゾーン判定・位置はふつうの球と同じ
{ for (const n of [...BB.SPECIAL_NAMES, 'チェンジアップ7']) { const p = P[n]; as(p.inZone === true && Math.abs(p.zx) < 1 && p.dur > 300 && p.dur < 1700 && Number.isFinite(p.ax), n + '：到達時間・位置・ストライク判定が正常（到達' + p.dur + 'ms）'); } }
// 13b) 同じ「バットからの距離」なら、球種が違っても同じ結果になる（時間ではなく距離で決める）：空振りになる境目を調べる
{ const b = S.players.find(p => p.pos !== '投'); b.bats = '右'; b.meet = 60; b.power = 60;
  const edge = (p) => { for (let ms = 0; ms <= 900; ms += 4) { let c = 0; for (let i = 0; i < 60; i++) if (BB.swingOutcome(m, b, p, -ms).r !== 'swing') c++; if (c < 30) return ms; } return 900; };   // 早い側で、当たる（ファウル・インプレー）が半分を切る最初の位置
  // 横に曲がる球（カット・ツーシーム）は、打つ時刻の位置が内角・外角に寄り、コースによるミートポイントのずれ（内角は前・外角は後ろ）も加わるので、
  //   打つ時刻の位置を真ん中にそろえてから比べる（コースの影響を除いて、距離だけを比べる）
  const rows = ['ストレート', ...BB.SPECIAL_NAMES, 'チェンジアップ7'].map(n => { const p = Object.assign({}, n === 'チェンジアップ7' ? pl('チェンジアップ', 7) : pitch(n, 'mid'), { cx: 0, zx: 0 }); return { n, ms: edge(p), ratio: BB.arriveSpeedRatio(p), kmh: p.kmh }; });
  console.log('空振りになる境目（早い側）：', rows.map(r => r.n + ' ' + r.ms.toFixed(0) + 'ms×速さ' + r.ratio.toFixed(2) + '＝' + (r.ms * r.ratio).toFixed(0)).join('　'));
  const eq = rows.map(r => r.ms * r.ratio), spread = (Math.max(...eq) - Math.min(...eq)) / mean(eq);
  as(spread < 0.12, '空振りになる境目は、時間ではなく距離（時間×球の速さ）でそろっている（ばらつき ' + (100 * spread).toFixed(1) + '%）');
  as(rows.find(r => r.n === '火の玉ストレート').ms < rows[0].ms * 0.85, '火の玉ストレートは、普通のストレートより空振りしやすい（空振りしない許容幅が約' + (100 * (1 - rows.find(r => r.n === '火の玉ストレート').ms / rows[0].ms)).toFixed(0) + '%短い）');
  as(rows.find(r => r.n === 'チェンジアップ7').ms > rows[0].ms * 1.5 && rows.find(r => r.n === '火の玉ストレート').ms < rows[0].ms, '遅い球は時間では広く、速い球は時間では狭い（距離が同じなら同じ結果）'); }
// チェンジアップの数字（レベル1〜7）：7＝旧・超チェンジアップ。数字が小さいほど、投げた直後から遅く（直球と見分けやすく）、球速は7より速い＝打ちやすい
{ const C = [1, 2, 3, 4, 5, 6, 7].map(L => pl('チェンジアップ', L)), v0 = L => spd(C[L - 1], 0.02), vs = spd(st, 0.02), kmh = C.map(c => c.kmh);
  console.log('チェンジアップ 数字→球速／出だしの速さ(直球比)：' + C.map((c, i) => (i + 1) + '→' + c.kmh + 'km/h/' + (100 * v0(i + 1) / vs).toFixed(0) + '%').join('　'));
  as(kmh.every((v, i) => i === 0 || v <= kmh[i - 1]) && kmh[0] - kmh[kmh.length - 1] >= 3 && kmh[0] - kmh[kmh.length - 1] <= 8, 'チェンジアップ：数字が小さいほど球速はわずかに速い（変化量＝球速差は数字でほとんど変わらない。数字は「キレ」）（' + kmh.join('→') + '）');
  as(v0(1) < v0(4) && v0(4) < v0(7) && Math.abs(v0(7) / vs - 1) < 0.1, 'チェンジアップ：数字が小さいほど、投げた直後から遅く見える（7は直球並み、1は直球の' + (100 * v0(1) / vs).toFixed(0) + '%）');
  as(Math.abs(C[6].kmh - Math.round(130 * 0.815 - 10)) <= 1 && C[6].mv.dec.v0 === 1.5, 'チェンジアップ7は、以前の超チェンジアップそのまま（96km/h・出だしは直球並み）'); }
// カットボールの数字：5＝旧・高速カットボールの曲がり方。数字の上下で強く／弱く。高速カットボールにも1〜7
{ const mv = (n, L) => pl(n, L).mv, c5 = BB.SPECIAL_PITCHES['高速カットボール'].mv('R', 5);
  const cut = [1, 2, 3, 4, 5, 6, 7].map(L => Math.abs(mv('カットボール', L).dx)), fast = [1, 2, 3, 4, 5, 6, 7].map(L => Math.abs(mv('高速カットボール', L).dx));
  console.log('カットボール 数字→変化量：' + cut.map((d, i) => (i + 1) + '→' + d.toFixed(2)).join('　') + '／高速カットボール：' + fast.map((d, i) => (i + 1) + '→' + d.toFixed(2)).join('　'));
  as(Math.abs(cut[4] - Math.abs(c5.dx)) < 1e-9 && Math.abs(fast[4] - 1.15) < 1e-9, 'カットボール5・高速カットボール5は、以前の高速カットボールの曲がり方そのまま（変化量1.15）');
  as(cut.every((v, i) => i === 0 || v > cut[i - 1]) && fast.every((v, i) => i === 0 || v > fast[i - 1]), '数字が大きいほど曲がりが強い（カットボール・高速カットボールとも、1〜7）');
  const t = n => pl(n, 5); as(t('高速カットボール').kmh < t('ストレート').kmh && t('カットボール').kmh <= t('高速カットボール').kmh + 6, '高速カットボールは直球より2〜3km/h遅い（カットボールは従来の球速のまま）'); }
// 打撃テスト：すべての球種・すべての数字が選べて、投げられる
{ let n = 0, bad = 0; for (const name of [...BB.TEST_PITCH_NAMES, ...BB.SPECIAL_NAMES]) for (const L of [0, 1, 2, 3, 4, 5, 6, 7]) { m.btest.level = L || null; const p = pitch(name, 'mid'); n++; if (!(p.type === name && Number.isFinite(p.kmh) && p.dur > 300 && p.dur < 1700 && Number.isFinite(p.ax) && p.mv)) bad++; } m.btest.level = null;
  as(bad === 0, '打撃テストで、すべての球種（' + BB.TEST_PITCH_NAMES.length + '種＋特殊' + BB.SPECIAL_NAMES.length + '種）×すべての数字（自動・1〜7）を投げられる（' + n + '通り）'); }
// 通常の試合の球種：カットボール・チェンジアップは、数字（キレ）に応じて曲がり方・速さが決まる
{ const S3 = BB.newGame('C', '神奈川'); while (S3.phase === 'preseason') { BB.startMatch(S3, 'practice', S3.players[0].id); BB.simWhole(S3.match, 'smart'); BB.finishMatch(S3); } BB.enterTournament(S3); BB.startMatch(S3, S3.phase); const m3 = S3.match; m3.usHome = false; m3.half = 'top'; m3._def = null; const pl3 = BB.playerById(m3, 'them', m3.them.pitcher), pit3 = BB.pitOf(pl3); pit3.ps = [{ t: 'チェンジアップ', r: 0.82, k: BB.levelK(7), note: '' }, { t: 'カットボール', r: 0.94, k: BB.levelK(5), note: '' }];
  const seen = {}; for (let i = 0; i < 4000; i++) { const p = BB.genPitch(m3); if (!seen[p.type]) seen[p.type] = p; }
  as(seen['チェンジアップ'] && seen['チェンジアップ'].mv.dec && seen['カットボール'] && Math.abs(seen['カットボール'].mv.dx) > 1.0, '通常の試合の投手でも、チェンジアップ（数字7＝減速する球）・カットボール（数字5＝高速カットボールの曲がり方）がそのまま働く'); }
// 14) 通常の試合：特殊変化球を持たない投手は投げない／持つ相手投手（まれ）だけが投げる
{ const S2 = BB.newGame('B', '神奈川'); while (S2.phase === 'preseason') { BB.startMatch(S2, 'practice', S2.players[0].id); BB.simWhole(S2.match, 'smart'); BB.finishMatch(S2); }
  BB.enterTournament(S2); BB.startMatch(S2, S2.phase); const m2 = S2.match; const pl2 = BB.playerById(m2, 'them', m2.them.pitcher), pit2 = BB.pitOf(pl2);
  pit2.sp = []; const names = new Set(); for (let i = 0; i < 3000; i++) names.add(BB.genPitchFull(m2, pl2, {}).type);
  as(![...names].some(n => BB.SPECIAL_NAMES.includes(n)), '特殊変化球を持たない投手は、通常の試合で特殊変化球を投げない（出た球種：' + [...names].join('・') + '）');
  pit2.sp = ['火の玉ストレート', '高速カットボール']; pit2.v = 148; pit2.spLv = { '高速カットボール': 5 }; const n2 = {}; for (let i = 0; i < 3000; i++) { const t = BB.genPitchFull(m2, pl2, {}).type; n2[t] = (n2[t] || 0) + 1; }
  as(n2['火の玉ストレート'] > 300 && n2['高速カットボール'] > 200 && !n2['高速ツーシーム'], '持っている特殊変化球だけを投げる（' + JSON.stringify(n2) + '）');
  pit2.sp = ['火の玉ストレート']; const n3 = {}; for (let i = 0; i < 3000; i++) { const t = BB.genPitchFull(m2, pl2, {}).type; n3[t] = (n3[t] || 0) + 1; }
  as(!n3['ストレート'] && n3['火の玉ストレート'] > 800, '火の玉ストレートを持つ投手は、ストレートを投げず、ストレートの代わりに火の玉ストレートを投げる（' + JSON.stringify(n3) + '）');
  let spOwn = 0, tot = 0; for (let i = 0; i < 1500; i++) { const T = BB.genTeam('x', '神奈川', 60); T.players.filter(p => p.pos === '投').forEach(p => { tot++; const pt = BB.pitOf(p); if ((pt.sp || []).length) { spOwn++; if (pt.sp.includes('火の玉ストレート')) as(pt.v >= 145, '火の玉ストレート持ちは最速145km/h以上'); } }); }
  as(spOwn > 0 && spOwn / tot < 0.15, '対戦校の投手のごく一部（' + (100 * spOwn / tot).toFixed(1) + '%）が特殊変化球を持つ'); }
// 15〜19) 対戦投手の特殊変化球
{ const rate = s => { let n = 0, two = 0, N = 40000; for (let i = 0; i < N; i++) { const p = BB.genTestPitcher(s), sp = BB.pitOf(p).sp || []; if (sp.length) n++; if (sp.length > 1) two++; } return { p: n / N, two: two / Math.max(1, n) }; };
  const r = {}; [28, 42, 54, 62].forEach(s => r[s] = rate(s));
  console.log('特殊変化球を持つ投手の割合：', Object.entries(r).map(([s, v]) => '強さ' + s + ' ' + (100 * v.p).toFixed(1) + '%（うち2種類 ' + (100 * v.two).toFixed(1) + '%）').join('　'));
  as(r[28].p > 0 && r[28].p < 0.025, '弱い学校では非常に稀（' + (100 * r[28].p).toFixed(1) + '%）');
  as(r[28].p < r[42].p && r[42].p < r[54].p && r[54].p <= r[62].p + 0.003, '強い学校ほど所持投手が出やすい（緩やかな増え方）');
  as(r[62].p < 0.08, '強豪でも特殊変化球だらけにならない（' + (100 * r[62].p).toFixed(1) + '%）');
  as(r[54].two < 0.12 && r[62].two < 0.12, '特殊変化球を2種類持つ投手は、所持投手のごく一部（' + (100 * r[54].two).toFixed(1) + '%）');
  // 能力と連動しない：所持の有無で球速・制球に差がない
  const A = [], B = []; for (let i = 0; i < 30000; i++) { const p = BB.genTestPitcher(54), pit = BB.pitOf(p); if ((pit.sp || []).includes('火の玉ストレート')) continue; ((pit.sp || []).length ? A : B).push(pit.v); }   // 火の玉は「最速145km/h以上」の指定があるので除く
  as(Math.abs(mean(A) - mean(B)) < 1.0, '特殊変化球の所持と球速は連動しない（所持 ' + mean(A).toFixed(1) + ' / 非所持 ' + mean(B).toFixed(1) + 'km/h）'); }
// 火の玉ストレートを持つ投手は、必ず最速145km/h以上
{ let n = 0, low = 0; for (let i = 0; i < 60000; i++) { const q = BB.genTestPitcher(54 + (i % 10)); if ((BB.pitOf(q).sp || []).includes('火の玉ストレート')) { n++; if (BB.pitOf(q).v < 145) low++; } }
  as(n > 50 && low === 0, '火の玉ストレートを持つ投手（' + n + '人）は、全員 最速145km/h以上'); }
// 球速を選べる：選んだ球速が、投げる球に反映される（特殊変化球も、その球速が基準）
{ m.them.pitcher = m.them.players[0].id; m._def = null; m.btest.gen = false; m.btest.kmh = 150; const a = pitch('ストレート', 'mid'), c = pitch('高速カットボール', 'mid'), h = pitch('火の玉ストレート', 'mid'), cu = pl('チェンジアップ', 7); m.btest.kmh = 110; const b2 = pitch('ストレート', 'mid');
  as(a.kmh === 150 && h.kmh === 150 && c.kmh >= 146 && c.kmh <= 148 && b2.kmh === 110 && b2.dur > a.dur, '打撃テストで球速を選べる（150km/h→直球' + a.kmh + '・カット' + c.kmh + '・火の玉' + h.kmh + '、110km/h→直球' + b2.kmh + '。球速が遅いほど到達が遅い）'); m.btest.kmh = null; }
// 高速カット・ツーシームの変化量は、以前より少し大きい
{ const c = BB.SPECIAL_PITCHES['高速カットボール'].mv('R'), t = BB.SPECIAL_PITCHES['高速ツーシーム'].mv('R'); as(Math.abs(c.dx) >= 1.1 && Math.abs(t.dx) >= 1.0 && t.dy <= -0.7, '高速カットボール・高速ツーシームの変化量が大きくなっている（カット ' + Math.abs(c.dx) + '、ツーシーム ' + Math.abs(t.dx) + '／' + t.dy + '）'); }
// 生成した投手の球種を打撃テストで投げられる
{ let p = null; for (let i = 0; i < 4000 && !p; i++) { const q = BB.genTestPitcher(62); if ((BB.pitOf(q).sp || []).length) p = q; }
  m.them.players.push(p); m.them.pitcher = p.id; m._def = null; m.btest.gen = true; const sp = BB.pitOf(p).sp[0]; const pp = pitch(sp, 'mid');
  as(pp.type === sp && Number.isFinite(pp.kmh), '特殊変化球を持つ投手は、その球種を打撃テストで投げられる（' + sp + ' ' + pp.kmh + 'km/h）');
  const pit = BB.pitOf(p), normal = pit.ps[0] && pitch(pit.ps[0].t, 'mid'); as(!normal || normal.type === pit.ps[0].t, '持っている通常の球種も選べる'); }
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
