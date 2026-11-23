// 相手の強さごとの平均失点：node tools/oppstr.js [試合数=1500] "強さ,強さ,..."（環境変数 TEAM で自校を固定）
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); const N = +process.argv[2] || 1500; const STRS = (process.argv[3] || '30,38,45,52,58,62').split(',').map(Number);
const S = BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8')));
const out = {};
for (const str of STRS) {
  const A = [];
  for (let i = 0; i < N; i++) {
    BB.startMatch(S, 'pref'); const m = S.match; const o = BB.genTeam('相手', S.pref, str);
    m.them = { name: o.name, pref: o.pref, players: o.players, lineup: o.lineup, pitcher: BB.normalizeTeam(o).pitcher, str: o.str };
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
  out[str] = { mean: +mean.toFixed(2), sd: +sd.toFixed(2) };
}
console.log(JSON.stringify(out));
