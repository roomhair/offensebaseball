// エラー時のランナーの進塁：ツーアウト（走者は打球と同時にスタート）と外野手のエラーで、多めに進むか   node tools/rules_err.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const bt = { high: [0, 0, 0, 0], low: [0, 0, 0, 0] }; // 外野フライのエラーでの打者走者の到達塁（高いフライ／それ以外）
const st = {}; // キー: 外野/内野 × 2アウト/それ以外 → {n, adv(進塁数の合計/走者), runs}
function key(e) { return ('左中右'.indexOf(e.fielder) >= 0 ? '外野手' : '内野手') + (e.outsBefore === 2 ? '・2アウト' : '・0〜1アウト'); }
const S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
BB.enterTournament(S);
let games = 0, bad = 0;
while (games < 30000) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = true; // 相手の攻撃（自動）を数える
  let g = 0; while (!m.finished && g++ < 3000) {
    if (BB.battingSide(m) === 'us') { const p = BB.genPitch(m); BB.userPitch(m, p, { act: 'take' }); continue; }
    BB.autoPA(m).forEach(e => {
      if (e.type === 'play' && e.error && e.kind === 'fly' && '左中右'.indexOf(e.fielder) >= 0 && e.bb) bt[e.bb.hang >= 3200 ? 'high' : 'low'][e.batterTo]++;
      if (e.type !== 'play' || !e.error) return;
      const bef = e.basesBefore, aft = e.basesAfter; const runners = bef.map((b, i) => b ? i : -1).filter(i => i >= 0);
      if (!runners.length) return;
      const k = key(e); const o = st[k] = st[k] || { n: 0, adv: 0, runners: 0, runs: 0 };
      o.n++; o.runners += runners.length; o.runs += e.runs || 0;
      // 進塁数：各走者の最終位置（得点は4）
      let adv = 0; runners.forEach(i => { const pid = bef[i].pid; let f = aft.findIndex(b => b && b.pid === pid); adv += (f < 0 ? 4 : f) - i; }); o.adv += adv;
      const ids = aft.filter(Boolean).map(b => b.pid); if (new Set(ids).size !== ids.length) bad++;
    });
  }
  S.match = null; games++;
}
for (const k in st) { const o = st[k]; console.log(`  ${k}：エラー${o.n}回（走者あり） 走者1人あたりの進塁 ${(o.adv / o.runners).toFixed(2)}塁  得点 ${(o.runs / o.n).toFixed(2)}点/回`); }
for (const k in bt) { const t = bt[k].reduce((x, y) => x + y, 0); console.log(`  外野フライのエラー（${k === 'high' ? '高いフライ' : 'それ以外'}）${t}回：打者走者 一塁${bt[k][1]} 二塁${bt[k][2]} 三塁${bt[k][3]}`); }
as(bt.high.reduce((x, y) => x + y, 0) > 20 && (bt.high[2] + bt.high[3]) / bt.high.reduce((x, y) => x + y, 0) > 0.85 && bt.high[3] > 0, '高い外野フライのエラー：打者走者はほとんど二塁以上、三塁まで行くこともある');
const a = st['内野手・0〜1アウト'], b = st['内野手・2アウト'], c = st['外野手・0〜1アウト'], d = st['外野手・2アウト'];
if (a && b && c && d) {
  const f = x => x.adv / x.runners;
  as(f(b) > f(a) + 0.2, '2アウトは、エラーで走者が多めに進む（内野手）');
  as(f(c) > f(a) + 0.2, '外野手のエラーは、走者が多めに進む');
  as(f(d) >= f(b) && f(d) >= f(c), '2アウトの外野手のエラーが最も進む');
}
as(bad === 0, '走者の重複なし');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
