// 新入生の強さの分布：node tools/freshdist.js [人数=30000]  （環境変数 STAR=スター確率 SPREAD=ばらつき BASE=基準 で上書き）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; const N = +process.argv[2] || 30000;
const star = process.env.STAR != null ? +process.env.STAR : (BB.FRESH && BB.FRESH.star != null ? BB.FRESH.star : 0.1);
const spread = process.env.SPREAD != null ? +process.env.SPREAD : (BB.FRESH && BB.FRESH.spread != null ? BB.FRESH.spread : 9);
const bonus = process.env.BONUS != null ? +process.env.BONUS : (BB.FRESH && BB.FRESH.bonus != null ? BB.FRESH.bonus : 14);
const used = {}; const means = [], mx = [], mp = [];
for (let i = 0; i < N; i++) {
  const s = Math.random() < star;
  const p = BB.genPlayer({ grade: 1, pos: BB.pick(BB.FIELD_POS), base: (process.env.BASE != null ? +process.env.BASE : (BB.FRESH ? BB.FRESH.base : 44)) + (s ? bonus : 0), spread, year: 2030, school: 'x', used });
  const v = BB.STAT_KEYS.map(k => p[k]); means.push(v.reduce((a, b) => a + b, 0) / v.length); mx.push(Math.max(...v)); mp.push((p.meet + p.power) / 2);
}
const q = (a, x) => a.slice().sort((p, q) => p - q)[Math.floor(a.length * x)];
const pc = (a, t) => (a.filter(x => x >= t).length / a.length * 100).toFixed(2) + '%';
console.log(`star=${star} spread=${spread} bonus=${bonus}`);
const sd = Math.sqrt(means.reduce((a, b) => a + (b - means.reduce((x, y) => x + y, 0) / N) ** 2, 0) / N);
console.log(`  6能力の平均の標準偏差 ${sd.toFixed(2)}`);
console.log(`  6能力の平均：中央${q(means, .5).toFixed(1)} 90%${q(means, .9).toFixed(1)} 99%${q(means, .99).toFixed(1)} 最大${q(means, .9999).toFixed(1)}　平均${(means.reduce((a, b) => a + b, 0) / N).toFixed(1)}`);
console.log(`  6能力の平均 55以上${pc(means, 55)} 60以上${pc(means, 60)} 65以上${pc(means, 65)}／最高の能力 70以上${pc(mx, 70)} 80以上${pc(mx, 80)}／ミパ平均60以上${pc(mp, 60)} 65以上${pc(mp, 65)}`);
