// 投手の投球フォーム（体の向きと、フェーズごとのキーポーズ）   node tools/rules_pitcher.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout', 'sprites']) { try { require('../src/' + f + '.js'); } catch (e) { if (f !== 'sprites') throw e; } }
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const K = BB.PITCHER_KEYS; const D = Math.PI / 180, order = ['set', 'lift', 'stride', 'cock', 'release', 'follow', 'ready'];
as(order.every(n => K[n]), '投球のフェーズ（セット・足上げ・踏み出し・着地/コッキング・リリース・フォロースルー・構え）のキーポーズがそろっている');
const shoulderSpread = n => Math.abs(2 * 4.4 * Math.sin(K[n].yS * D));   // 画面上の肩幅（体の向きで変わる）
as(K.set.yS < 20 && K.set.yH < 20 && shoulderSpread('set') < 0.4 * shoulderSpread('ready'), 'セットは真横向き（肩幅が正面の4割未満）：ずっと正面を向いていない（' + shoulderSpread('set').toFixed(1) + ' / ' + shoulderSpread('ready').toFixed(1) + '）');
as(K.release.yS > 70 && K.ready.yS > 80, 'リリースで胸が本塁（正面）を向き、投げ終わりは正面');
as(K.cock.yH - K.cock.yS > 15 && K.stride.yH - K.stride.yS > 10, '腰が先に開き、肩が遅れて回る（踏み出し・着地で、腰の向き＞肩の向き）');
as(order.slice(0, 5).every((n, i, a) => i === 0 || K[n].yH >= K[a[i - 1]].yH), 'セット→リリースにかけて、腰の向きが単調に開いていく');
as(K.lift.sk[1] > K.lift.hip[1] && K.lift.pk[1] < K.lift.hip[1], '足上げ：踏み出す足の膝が腰より上、軸足一本で立つ');
as(K.release.lean > K.cock.lean + 15 && K.follow.lean > K.release.lean, '上体は、リリースで前に倒れ、フォロースルーでさらに倒れる');
as(K.cock.tH[1] > K.cock.tE[1] + 4, 'コッキング：肘のあと前腕が立つ（手が肘より高い）');
as(K.follow.pf[1] > 5 && K.release.pf[1] < 3, 'フォロースルーで軸足が後ろへ跳ね上がる（リリースでは地面に残る）');
console.log(ok ? '\nALL OK' : '\nFAILED'); process.exit(ok ? 0 : 1);
