// クラウド保存の書き込み・読み込み・食い違いからの復旧（偽のクラウドで確認）  node tools/rules_store_cloud.js
// 偽のクラウドで、Storeの書き込み・読み込み・食い違いからの復旧を確認
const docs = {}; 
const fake = { doc: p => ({ get: async () => ({ exists: p in docs, data: () => docs[p] }), set: async v => { docs[p] = JSON.parse(JSON.stringify(v)); }, delete: async () => { delete docs[p]; } }) };
function mkEnv(ls) {
  globalThis.window = { claude: { use: async n => n === 'db' ? fake : { id: async () => 'u1' } }, addEventListener() {}, localStorage: ls };
  globalThis.document = { addEventListener() {}, hidden: false };
  globalThis.localStorage = ls;
  for (const k of Object.keys(require.cache)) if (k.includes('store.js')) delete require.cache[k];
  globalThis.BB = {}; require('/home/user/offensebaseball/src/store.js'); return BB.Store;
}
const mkLs = () => ({ _d: {}, getItem(k) { return k in this._d ? this._d[k] : null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } });
const big = n => JSON.stringify({ school: 'x', arr: Array.from({ length: n }, (_, i) => 'データ' + i) });
(async () => {
  let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
  // 1) 通常：書く→別の端末（手元なし）で読む
  let S = mkEnv(mkLs()); S.keys(['K']); S.connect && 0; BB.Store.connect(); await new Promise(r => setTimeout(r, 50));
  const v1 = big(30000); S.set('K', v1); await S.flush();
  const keys1 = Object.keys(docs); as(keys1.some(k => /kvc_K_\d+_0$/.test(k)), '版つきの部分で保存：' + keys1.length + '件');
  let S2 = mkEnv(mkLs()); S2.keys(['K']); BB.Store.connect(); await new Promise(r => setTimeout(r, 100)); as(S2.get('K') === v1, '手元なしの端末で、クラウドから全部読み込めた');
  // 2) 2回目の保存のあと、古い版の部分が消える
  const v2 = big(31000); S.set('K', v2); await S.flush(); await new Promise(r => setTimeout(r, 50));
  const ats = new Set(Object.keys(docs).filter(k => /kvc_K_/.test(k)).map(k => k.split('_')[2])); as(ats.size === 1, '古い版の部分が片付いた（残った版：' + ats.size + '）');
  // 3) 途中で切れた：新しい版の部分を一部だけ書いたところで止まる→前の版がそのまま読める
  const at0 = docs['data/users/u1/kv_K'].at; docs['data/users/u1/kvc_K_' + (at0 + 5) + '_0'] = { s: 'broken', at: at0 + 5 };
  S2 = mkEnv(mkLs()); S2.keys(['K']); BB.Store.connect(); await new Promise(r => setTimeout(r, 100)); as(S2.get('K') === v2, '書き込み途中の新しい版があっても、見出しが指す完全な版を読めた');
  // 4) 古い形式：見出しだけ古い（部分はすべて新しい時刻で、そろっている）→復旧
  for (const k of Object.keys(docs)) delete docs[k];
  const txt = big(40000), CH = 60000, n = Math.ceil(txt.length / CH);
  for (let i = 0; i < n; i++) docs['data/users/u1/kvc_K_' + i] = { s: txt.slice(i * CH, (i + 1) * CH), at: 2000 };
  docs['data/users/u1/kv_K'] = { at: 1000, n: Math.max(1, n - 1) };   // 見出しが古い（個数も少ない）
  S2 = mkEnv(mkLs()); S2.keys(['K']); BB.Store.connect(); await new Promise(r => setTimeout(r, 100)); as(S2.get('K') === txt, '古い形式で見出しが食い違っても、部分がそろっていれば復旧できた');
  // 5) 部分の時刻がばらばら（復旧できない）→手元なしなら null、壊れたデータは使わない
  docs['data/users/u1/kvc_K_0'] = { s: txt.slice(0, CH), at: 1500 };
  S2 = mkEnv(mkLs()); S2.keys(['K']); BB.Store.connect(); await new Promise(r => setTimeout(r, 100)); as(S2.get('K') == null, '部分の時刻がばらばらなら、壊れたデータは使わない');
  console.log(ok ? 'ALL OK' : 'FAILED');
})();
