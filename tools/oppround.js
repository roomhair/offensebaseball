// 県予選のラウンドごとの相手の平均失点：node tools/oppround.js [試合数=1200] [pref|nat]（環境変数 TEAM で自校を固定）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); const N = +process.argv[2] || 1200, stage = process.argv[3] || 'pref';
const S = BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8')));
const res = [];
for (let r = 0; r < 4; r++) {
  const A = []; let strSum = 0;
  for (let i = 0; i < N; i++) {
    const T = BB.makeBracket(S, stage); S.season[stage] = T;
    for (let k = 0; k < r; k++) BB.advanceBracket(T, 5, 0);
    BB.startMatch(S, stage); const m = S.match; strSum += m.them.str;
    let g = 0;
    while (!m.finished && g++ < 20000) {
      if (BB.battingSide(m) !== 'us') { BB.autoPA(m); continue; }
      const p = BB.genPitch(m); const d = Math.max(Math.abs(p.zx), Math.abs(p.zy));
      const sw = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (d < 1.5 ? 0.3 : 0.08);
      BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' });
    }
    A.push(m.R.them); S.match = null;
  }
  const mean = A.reduce((x, y) => x + y, 0) / A.length, sd = Math.sqrt(A.reduce((x, y) => x + (y - mean) ** 2, 0) / A.length);
  res.push(`${r + 1}回戦 平均失点${mean.toFixed(2)}(SD${sd.toFixed(2)}・相手の強さ平均${(strSum / N).toFixed(1)})`);
}
console.log(stage, res.join('　'));
