// ストライクの定義：ボールが画面の軌道のどこかで一瞬でもホームベースにかすれば（重なれば）ストライク。毎球、その定義どおりに判定されること（全球種・通常の試合・打撃テスト）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; const hit = (p) => BB.pitchPathHit({ zx: p.zx, zy: p.zy, mv: p.mv, hand: p.hand, ease: p.ease }); let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; m.tokkun = false;
const pl = BB.playerById(m, 'them', m.them.pitcher), pit = BB.pitOf(pl); const R = BB.ZONE_PX.r;
const names = BB.TEST_PITCH_NAMES.concat(BB.SPECIAL_NAMES);
// 通常の試合：全球種・全レベル・制球を変えて
{ let n = 0, vis = 0, st = 0; pit.sp = [];
  for (const c of [20, 50, 80]) for (let lv = 0; lv < 3; lv++) { pit.c = c; pit.ps = ['スライダー', 'カーブ', 'シュート', 'ツーシーム', 'チェンジアップ', 'カットボール', 'シンカー', 'ナックル'].map(t => ({ t, r: 0.9, k: [20, 55, 95][lv], note: '' })); pit.sp = ['火の玉ストレート', '高速カットボール', '高速ツーシーム'];
    for (let i = 0; i < 4000; i++) { m.balls = i % 4; m.strikes = i % 3; const p = BB.genPitchFull(m, pl, {}); n++; if (p.inZone) st++; else if (hit(p)) vis++; } }
  as(vis === 0 && st > 0, `通常の試合：軌道がベースに重なるのにボールと判定される球は 0（${vis}／${n}球）　ストライク率 ${(100 * st / n).toFixed(1)}%`); }
// 毎球、描かれる軌道で判定されている（inZone は軌道の判定そのもの）
{ let diff = 0, n = 0; pit.c = 50; for (let i = 0; i < 20000; i++) { m.balls = 0; m.strikes = 0; const p = BB.genPitchFull(m, pl, {}); n++; if (p.inZone !== hit(p)) diff++; } as(diff === 0, `inZone は、軌道のどこかがベースに重なるかの判定と毎球一致（食い違い ${diff}／${n}球）`); }
// 打撃テスト：コース（内・真ん中・外・内ボール・外ボール）× 全球種 × 数字
{ let n = 0, vis = 0, strikeBall = 0; pit.sp = [];
  for (const course of ['in', 'mid', 'out', 'inb', 'outb']) for (const sel of names) for (const lvl of [0, 1, 4, 7]) for (let i = 0; i < 40; i++) {
    m.btest = { course, pitch: sel, level: lvl, n: 0, h: 0, hr: 0, bats: i % 2 ? '右' : '左' }; m.balls = 0; m.strikes = 0; const p = BB.genPitchFull(m, pl, {}); n++;
    if (!p.inZone && hit(p)) vis++;
    if ((course === 'inb' || course === 'outb') && p.inZone) strikeBall++; }
  delete m.btest;
  as(vis === 0, `打撃テスト：ベースの上を通る／かするのにボールと判定される球は 0（${vis}／${n}球）`);
  as(strikeBall === 0, 'インコース・アウトコースのボール球コースは、ストライクにならない'); }
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
