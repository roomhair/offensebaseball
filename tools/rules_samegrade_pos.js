// 同じ学年の部員どうしで守備位置が被らないこと（開始時の部員・新入生の候補セット・特殊な新入生を含む）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB;
let ng = 0; const fails = [];
const dupIn = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
const fielders = (ps) => ps.filter(p => p.pos !== '投');
// 1) ゲーム開始時の部員
for (let i = 0; i < 3000; i++) {
  const ps = fielders(BB.genStartRoster('テスト高校').players);
  for (const g of [1, 2, 3]) { const d = dupIn(ps.filter(p => p.grade === g).map(p => p.pos)); if (d.length) { ng++; if (fails.length < 3) fails.push('開始' + g + '年:' + d.join()); } }
  // 8つの守備位置がそろっていること（以前の仕様）
  if (new Set(ps.map(p => p.pos)).size !== 8) { ng++; if (fails.length < 3) fails.push('開始: 8つそろっていない'); }
}
console.log('開始時の部員 3000チーム');
// 2) 新入生（スカウトレベルを上げて特殊な新入生も出す）
let sets = 0, sp = 0;
for (let i = 0; i < 400; i++) {
  const S = BB.newGame('テスト高校', '神奈川');
  S.history = [{ score: 99 }, { score: 99 }]; S.pros = Array(20).fill({});
  S.players = S.players.filter(p => p.grade < 3);   // 3年生が抜けて空きができた状態に
  S.phase = 'retire';
  BB.updateScout(S);
  const r = BB.beginNewYear(S); if (!r) { console.log('beginNewYear 失敗'); break; }
  for (const set of S.freshSets) { sets++; sp += set.filter(p => p.special).length; const d = dupIn(fielders(set).map(p => p.pos)); if (d.length) { ng++; if (fails.length < 6) fails.push('新入生:' + set.map(p => p.pos + (p.special ? '*' : '')).join('')); } }
}
console.log('新入生のセット', sets, '特殊な新入生', sp);
console.log(fails.join('\n'));
console.log(ng ? 'NG ' + ng + '\nFAILED' : 'ALL OK');
