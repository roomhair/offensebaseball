// 相手チームの得点（1試合あたりの平均・分散）と自チームの得点を測る：node tools/oppruns.js [試合数=600] [ぶれms=90]（環境変数 TEAM で相手を固定）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); const N = +process.argv[2] || 600, SD = +process.argv[3] || 90;
const S = BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8')));
const A = [], U = [], oh = { H: 0, AB: 0, HR: 0, PA: 0 }; const hist = {};
for (let i = 0; i < N; i++) {
  BB.startMatch(S, 'pref'); const m = S.match; let g = 0;
  while (!m.finished && g++ < 20000) {
    if (BB.battingSide(m) !== 'us') { BB.autoPA(m); continue; }
    const p = BB.genPitch(m); const d = Math.max(Math.abs(p.zx), Math.abs(p.zy));
    const sw = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (d < 1.5 ? 0.3 : 0.08);
    BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * SD } : { act: 'take' });
  }
  A.push(m.R.them); U.push(m.R.us); hist[Math.min(m.R.them, 10)] = (hist[Math.min(m.R.them, 10)] || 0) + 1;
  S.match = null;
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
console.log(JSON.stringify({ N, oppMean: +mean(A).toFixed(2), oppSD: +sd(A).toFixed(2), oppVar: +(sd(A) ** 2).toFixed(2), usMean: +mean(U).toFixed(2), usSD: +sd(U).toFixed(2), opp0: +(hist[0] / N * 100).toFixed(1), opp5p: +(A.filter(x => x >= 5).length / N * 100).toFixed(1), opp10p: +(A.filter(x => x >= 10).length / N * 100).toFixed(1) }));
