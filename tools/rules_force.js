// 走者がいるときの内野ゴロ：先の走者（フォースの塁）のアウト・セーフはその走者の走力、一塁は打者の走力で決まるか   node tools/rules_force.js [ゴロ数=6000]
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const N = +process.argv[2] || 6000;
const S = BB.newGame('A', '東東京'); S.season.pref = BB.makeBracket(S, 'pref');
// 一塁走者あり・無死で内野ゴロを打たせ、結果を数える（打者の走力 bs、一塁走者の走力 rs）
function run(bs, rs, bases) {
  S.players.forEach(p => { p.speed = bs; });
  const c = { n: 0, thru: 0, inf: 0, fc: 0, force: 0, dp: 0, adv: 0 };
  let guard = 0;
  while (c.n < N && guard++ < 400000) {
    if (!S.match || S.match.finished || BB.battingSide(S.match) !== 'us') { S.match = null; BB.startMatch(S, 'pref'); S.match.usHome = false; S.match.half = 'top'; }
    const m = S.match; m.outs = 0; m.hitRun = false; m.bases = bases.map(on => on ? { pid: 'r' + Math.random(), name: '走者', speed: rs } : null);
    const p = BB.genPitch(m); if (!p.inZone) continue;
    BB.userPitch(m, p, { act: 'swing', err: BB.gauss() * 90 }).forEach(e => {
      if (e.type !== 'play' || e.kind !== 'ground' || e.bunt || e.error) return;
      c.n++;
      if (e.fc) c.fc++; else if (e.infield) c.inf++; else if (e.hitType) c.thru++;
      else if (e.outsAdd >= 2) c.dp++; else if (/封殺/.test(e.text)) c.force++; else c.adv++;
    });
  }
  const r = {}; for (const k in c) if (k !== 'n') r[k] = 100 * c[k] / c.n; r.n = c.n; return r;
}
const f = x => x.toFixed(1) + '%';
const show = (t, r) => console.log(`  ${t}：抜けるヒット ${f(r.thru)} 内野安打 ${f(r.inf)} 野選 ${f(r.fc)} 封殺 ${f(r.force)} 併殺 ${f(r.dp)} 打者アウト・走者進塁 ${f(r.adv)}（${r.n}球）`);
const base = run(50, 50, [1, 0, 0]), fastR = run(50, 90, [1, 0, 0]), fastB = run(90, 50, [1, 0, 0]), none = run(50, 50, [0, 0, 0]);
show('打者50・一塁走者50', base); show('打者50・一塁走者90', fastR); show('打者90・一塁走者50', fastB); show('走者なし・打者50', none);
// 二塁でアウトにできるかは一塁走者の走力：一塁走者が速いと、二塁封殺・併殺が減り、野選（オールセーフ）や一塁へ投げる場面が増える
as(fastR.force + fastR.dp < base.force + base.dp - 3, '一塁走者が速いと、二塁でのアウト（封殺・併殺）が減る');
as(fastR.fc + fastR.adv > base.fc + base.adv + 3, '一塁走者が速いと、野選や一塁へ投げる場面が増える');
// 一塁に間に合うかは打者の走力：打者が速いと併殺が減る（二塁封殺で止まる）
as(fastB.dp < base.dp - 2 && fastB.force > base.force, '打者が速いと、併殺が減り、二塁封殺だけで止まることが増える');
// 内野を抜けるヒットは、走者・走力で変わらない
as(Math.abs(base.thru - none.thru) < 3 && Math.abs(fastR.thru - base.thru) < 3 && Math.abs(fastB.thru - base.thru) < 3, '内野を抜けるヒットの割合は、走者の有無・走力で変わらない');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
