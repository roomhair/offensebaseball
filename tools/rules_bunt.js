// バントの確認：走力に応じた一塁セーフの確率、セーフの打球（三塁線ぎりぎり）、アウトの打球（投手前・一塁線）、走者の進塁、記録
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true;
const as = (c, msg) => { console.log(c ? 'ok  ' : 'NG  ', msg); if (!c) ok = false; };
const S = BB.newGame('A', '神奈川');
while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
const P = { inZone: true, zx: 0, zy: 0, type: 'ストレート', kmh: 130, dur: 500, hand: 'R', mv: { dx: 0, dy: 0 } };
function setup(speed, bases, outs) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top'; m.outs = outs || 0;
  const b = BB.currentBatter(m); b.speed = speed; const ps = S.players.filter(x => x.id !== b.id); // 走者は打者と別の選手（同一人物だと塁の重複に見えてしまう）
  m.bases = [0, 1, 2].map(i => bases[i] ? { pid: ps[3 + i].id, name: 'R' + (i + 1), speed: 50 } : null);
  return { m, b };
}
// 1) 確率の式
as(Math.abs(BB.safeBuntProb(40) - 0.10) < 1e-9 && Math.abs(BB.safeBuntProb(80) - 0.60) < 1e-9, '式：走力40＝10%、走力80＝60%');
const exp = { 0: 1, 20: 1, 30: 1, 39: 8.75, 40: 10, 50: 22.5, 60: 35, 70: 47.5, 80: 60, 90: 72.5, 100: 85, 108: 95, 110: 95, 120: 95 };
let allf = true; for (const k in exp) if (Math.abs(BB.safeBuntProb(+k) * 100 - exp[k]) > 1e-9) { allf = false; console.log('  式の不一致', k, BB.safeBuntProb(+k) * 100, exp[k]); }
as(allf, '式：表の全ての走力（0〜120）が一致');
// 2) 各走力で多数回抽選して実際の割合を確認（走者なし）
const N = 12000;
for (const sp of [0, 20, 40, 60, 80, 100, 110, 120]) {
  let safe = 0, n = 0;
  for (let t = 0; t < N; t++) { const { m } = setup(sp, []); const e = BB.userPitch(m, P, { act: 'bunt' })[0]; n++; if (e.safeBunt) safe++; S.match = null; }
  const pct = 100 * safe / n, want = BB.safeBuntProb(sp) * 100;
  as(Math.abs(pct - want) < 1.6, `走力${sp}: 実測 ${pct.toFixed(1)}% / 設定 ${want.toFixed(2)}%`);
}
// 3) 打球方向とランナー処理
function collect(speed, bases, outs, wantSafe, n) {
  const out = [];
  for (let t = 0; t < 30000 && out.length < n; t++) {
    const { m, b } = setup(speed, bases, outs); const before = { outs: m.outs, bases: m.bases.slice(), R: m.R.us };
    const e = BB.userPitch(m, P, { act: 'bunt' })[0]; S.match = null;
    if (e.type !== 'play' || !!e.safeBunt !== wantSafe) continue;
    out.push({ e, m, b, before });
  }
  return out;
}
// セーフ：三塁側に転がったときだけ（フェア・方向は連続）。投手側・一塁側ではセーフにならない
{ const r = collect(100, [], 0, true, 400); let good = true; const ths = new Set();
  r.forEach(({ e }) => { const [x, y] = e.ball.to; const lim = y * 0.94 - 2; const th = Math.atan2(-x, y) * 180 / Math.PI; ths.add(Math.round(th)); if (!(x < 0 && -x <= lim + 1e-9 && th >= 22 && th <= 42) || e.fielder !== '三') good = false; });
  as(good && ths.size > 8, `セーフの打球：必ず三塁側（フェア）で、方向は連続（角度${Math.min(...ths)}〜${Math.max(...ths)}度、${ths.size}種類以上）`); }
// アウト：三塁側・投手側・一塁側のどこにも転がる（方向は連続）
{ const r = collect(20, [], 0, false, 400); let good = true; const fs = {}, ths = new Set();
  r.forEach(({ e }) => { if (e.kind === 'bunt' || e.bunt) { fs[e.fielder] = (fs[e.fielder] || 0) + 1; const [x, y] = e.ball.to; ths.add(Math.round(Math.atan2(-x, y) * 180 / Math.PI)); if (Math.abs(x) > y * 0.94 - 2 + 1e-9) good = false; } });
  as(good && fs['投'] > 20 && fs['三'] > 20 && fs['一'] > 20 && ths.size > 30, 'アウトの打球：三塁側・投手側・一塁側のどこにも転がる（方向は連続）' + JSON.stringify(fs)); }
// 走者状況ごとのセーフ処理（走力100で確実に出る）
const cases = [
  ['ランナーなし', [], { bases: [1, 0, 0], runs: 0 }],
  ['一塁走者', [1], { bases: [1, 1, 0], runs: 0 }],
  ['二塁走者のみ', [0, 1], { bases: [1, 0, 1], runs: 0 }],
  ['三塁走者のみ', [0, 0, 1], { bases: [1, 0, 0], runs: 1 }],
  ['一・二塁', [1, 1], { bases: [1, 1, 1], runs: 0 }],
  ['一・三塁', [1, 0, 1], { bases: [1, 1, 0], runs: 1 }],
  ['満塁', [1, 1, 1], { bases: [1, 1, 1], runs: 1 }]
];
cases.forEach(([name, bases, want]) => {
  const r = collect(100, bases, 0, true, 60); let good = r.length > 0;
  r.forEach(({ e, m, before }) => {
    const nb = m.bases.map(x => (x ? 1 : 0));
    const ids = m.bases.filter(Boolean).map(x => x.pid); const dup = new Set(ids).size !== ids.length;
    if (JSON.stringify(nb) !== JSON.stringify(want.bases) || dup || m.outs !== before.outs || m.R.us - before.R !== want.runs || m.bases[0].name !== BB.currentBatter ? false : false) { }
    if (JSON.stringify(nb) !== JSON.stringify(want.bases) || dup || m.outs !== before.outs || m.R.us - before.R !== want.runs) good = false;
    if (!m.bases[0] || m.bases[0].pid !== e.batter.id) good = false; // 打者が一塁
  });
  as(good, `セーフ：${name} → 塁 ${want.bases.join('')}、得点${want.runs}、アウト増えず、塁の重複なし、打者が一塁`);
});
// ラベル
{ const a = collect(100, [], 0, true, 1)[0].e, b2 = collect(100, [1], 0, true, 1)[0].e;
  as(/セーフティバント成功/.test(a.text) && !a.safeAll, '走者なし：「セーフティバント成功」'); as(/オールセーフ/.test(b2.text) && b2.safeAll, '走者あり：「オールセーフ」'); }
// 記録：セーフ＝打数・安打（犠打ではない）
{ let done = false; for (let t = 0; t < 200 && !done; t++) { const { m, b } = setup(100, []); const e = BB.userPitch(m, P, { act: 'bunt' })[0]; const st = m.box[b.id];
  if (e.safeBunt) { done = true; as(st.PA === 1 && st.AB === 1 && st.H === 1 && !st.SH, '記録（セーフ）：打席1・打数1・安打1・犠打0'); } S.match = null; }
  if (!done) as(false, '記録テスト用のセーフが出なかった'); }
// 従来の犠牲バント：走者あり・アウト・走者進塁・犠打（打数に入らない）
{ let sacs = 0, bad = 0; for (let t = 0; t < 20000 && sacs < 300; t++) { const { m, b } = setup(0, [1], 0); const before = m.outs; const e = BB.userPitch(m, P, { act: 'bunt' })[0]; const st = m.box[b.id];
  if (e.type === 'play' && /犠打/.test(e.short)) { sacs++; if (!(m.outs === before + 1 && m.bases[1] && !m.bases[0] && st.SH === 1 && st.AB === 0 && st.PA === 1)) bad++; } S.match = null; }
  as(sacs > 0 && bad === 0, `従来の犠牲バント（走者一塁・アウト・二塁へ進塁・犠打・打数に入らない）: ${sacs}回で不整合${bad}`); }
// 満塁・低走力：成功しなくても処理が崩れない
{ let ng = 0; for (let t = 0; t < 4000; t++) { const { m } = setup(1, [1, 1, 1], 0); const e = BB.userPitch(m, P, { act: 'bunt' })[0]; const ids = m.bases.filter(Boolean).map(x => x.pid); if (new Set(ids).size !== ids.length || m.outs > 3) ng++; S.match = null; }
  as(ng === 0, '満塁・走力1：4000回で塁の重複・アウト数の異常なし'); }
console.log(ok ? 'ALL OK' : 'FAILED'); process.exitCode = ok ? 0 : 1;
// 7) 走者なし・2アウトのバントは、セーフなら「セーフティバント成功」、アウトなら「セーフティバント失敗」と表示
{ let s2 = 0, f2 = 0, s0 = 0, f0 = 0, bad = 0;
  for (let t = 0; t < 1500; t++) for (const [bases, outs] of [[[], 0], [[1, 1, 0], 2], [[0, 0, 1], 2]]) {
    const { m } = setup(60, bases, outs); const e = BB.userPitch(m, P, { act: 'bunt' })[0]; S.match = null;
    if (!e || e.kind !== 'bunt') continue;
    // 画面の表示（ヒット・アウトの場所）は ev.safety で決まるので、試合の出来事にもこの印が付いていること
    if (e.safeBunt) { if (/セーフティバント成功/.test(e.text) && !/オールセーフ/.test(e.text) && e.safety === true) s2++; else bad++; }
    else if (e.outsAdd === 1) { if (/セーフティバント失敗/.test(e.text) && e.safety === true) f2++; else bad++; }
  }
  as(s2 > 0 && f2 > 0 && bad === 0, `走者なし・2アウトのバント：成功${s2}件・失敗${f2}件の表示（食い違い${bad}件）`); }
console.log(ok ? 'ALL OK' : 'FAILED');
