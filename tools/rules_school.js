// 学校名：地方大会は地域性に沿った名前、全国の強豪は強豪校風の名前、実在の校名は出さない   node tools/rules_school.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
as(BB.PREFS.every(p => BB.REGION[p] && BB.REGION[p].strong && BB.REGION[p].words.length >= 8), '全47都道府県に、強豪校風の名前と地域のことばがある');
as(BB.REAL_SCHOOLS.length > 100, '実在校の確認リスト：' + BB.REAL_SCHOOLS.length + '件');
// 登録した名前（強豪校風・地域のことば）が実在校の確認に引っかからない
const bad = []; BB.PREFS.forEach(p => { const R = BB.REGION[p]; if (BB.isRealSchool(R.strong)) bad.push(R.strong); R.words.forEach(w => BB.SCHOOL_SUFFIX.forEach(sf => { if (BB.isRealSchool(w + sf)) bad.push(w + sf); })); });
as(bad.length === 0, '登録した全ての名前（強豪校風 + 地域のことば×接尾辞）が、実在校リストと一致しない' + (bad.length ? '：' + bad.slice(0, 5) : ''));
as(BB.isRealSchool('大阪桐蔭高校') && BB.isRealSchool('報徳学園') && BB.isRealSchool('横浜高校'), '実在の強豪校名は、実在として検出される');
// 通しで作った学校名：県ごとの地域のことばを使い、実在校と重複しない
let real = 0, wrongRegion = 0, n = 0, strongNames = 0;
for (let t = 0; t < 300; t++) {
  const S = BB.newGame('青葉高校', BB.pick(BB.PREFS));
  for (const st of ['pref', 'nat']) { const T = BB.makeBracket(S, st); T.teams.forEach(tm => { if (tm.us) return; n++; if (BB.isRealSchool(tm.name)) real++; const R = BB.REGION[tm.pref]; const known = tm.name === R.strong || R.words.some(w => tm.name.indexOf(w) === 0); if (!known) wrongRegion++; if (tm.name === R.strong) strongNames++; }); }
}
as(real === 0, `大会の相手校 ${n} 校：実在校と一致 ${real} 校`);
as(wrongRegion === 0, `全ての相手校の名前が、その学校の県の地域のことば／強豪校風の名前（外れ ${wrongRegion} 校）`);
as(strongNames > 0, `強豪校風の名前が使われている（${strongNames} 校）`);
console.log(ok ? 'ALL OK' : 'FAILED');
