// 打球の統計：人間のタイミング打撃を模して大量に打ち、打球の種類・守備位置・ヒット率・長打・本塁打・飛距離などを集計する
// node tools/ballstats.js [打席数=40000] [タイミングのぶれms=90]
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
try { require('../src/batball.js'); } catch (e) { /* 旧版では無い */ }
const BB = globalThis.BB; const N = +process.argv[2] || 40000, SD = +process.argv[3] || 90;
// 同じチーム（打つ側・守る側・相手）で比べられるよう、保存したチームがあればそれを使う（環境変数 TEAM）
const fs = require('fs'); let S;
if (process.env.TEAM && fs.existsSync(process.env.TEAM)) S = BB.migrate(JSON.parse(fs.readFileSync(process.env.TEAM, 'utf8')));
else { S = BB.newGame('A', '神奈川'); while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); } BB.enterTournament(S); BB.startMatch(S, 'pref'); S.match = null; /* 相手チームを作って固定する */ if (process.env.TEAM) fs.writeFileSync(process.env.TEAM, BB.serialize(S)); }
const st = { PA: 0, AB: 0, H: 0, TB: 0, HR: 0, BB: 0, K: 0, kinds: {}, pos: {}, hitByKind: {}, nByKind: {}, dist: {}, sub: {}, foul: 0, fkinds: {}, xbh: 0, bip: 0, tags: {} };
const inc = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
let g = 0;
while (st.PA < N && g++ < 4000) {
  BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
  if (process.env.MEET || process.env.POWER || process.env.TRAJ) m.us.players.forEach(p => { if (process.env.MEET) p.meet = +process.env.MEET; if (process.env.POWER) p.power = +process.env.POWER; if (process.env.TRAJ) p.traj = +process.env.TRAJ; });   // 能力を揃えて比べる（環境変数 MEET／POWER／TRAJ）
  let n = 0;
  while (!m.finished && BB.battingSide(m) === 'us' && n++ < 200 && st.PA < N) {
    const p = BB.genPitch(m); const dist = Math.max(Math.abs(p.zx), Math.abs(p.zy));
    const swing = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (dist < 1.5 ? 0.3 : 0.08);
    const evs = BB.userPitch(m, p, swing ? { act: 'swing', err: BB.gauss() * SD } : { act: 'take' });
    evs.forEach(e => {
      if (e.type === 'pitch' && e.pitch === 'foul') { st.foul++; const bl = e.ball; if (bl) inc(st.fkinds, bl.back ? '後ろへ' : (bl.arc <= 0.35 ? '低い' : '高い')); }
      if (e.type !== 'play') return;
      st.PA++; if (e.kind === 'walk') { st.BB++; return; } if (e.kind === 'k') { st.K++; st.AB++; return; }
      st.AB++; const hit = !!e.hitType; if (hit) { st.H++; st.TB += { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[e.hitType]; if (e.hitType === 'HR') st.HR++; else if (e.hitType !== '1B') st.xbh++; }
      if (e.kind === 'bunt') return;
      const kind = e.hr ? 'fly' : e.kind; st.bip++;
      inc(st.kinds, kind); inc(st.nByKind, kind); if (hit) inc(st.hitByKind, kind);
      if (e.fielder) inc(st.pos, e.fielder);
      if (e.ball && e.ball.to) { const d = Math.hypot(e.ball.to[0], e.ball.to[1]); inc(st.dist, kind, d); }
      if (e.ball && e.ball.sub) inc(st.sub, e.ball.sub);
      if (e.ball && e.ball.tag) inc(st.tags, e.ball.tag);
    });
    if (evs.some(e => e.type === 'play')) { if (Math.random() < 0.0) break; }
  }
  S.match = null;
}
const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(1) + '%';
console.log(`打席${st.PA} 打率${(st.H / st.AB).toFixed(3)} 長打率${(st.TB / st.AB).toFixed(3)} 本塁打/打席${pct(st.HR, st.PA)} 長打(HR除く)/インプレー${pct(st.xbh, st.bip)} 三振率${pct(st.K, st.PA)} 四球率${pct(st.BB, st.PA)} ファウル/打席${(st.foul / st.PA).toFixed(2)}`);
console.log('打球の種類（インプレー）:', Object.entries(st.kinds).map(([k, v]) => `${k}${pct(v, st.bip)}`).join(' '));
console.log('種類別ヒット率:', Object.keys(st.nByKind).map(k => `${k}${pct(st.hitByKind[k] || 0, st.nByKind[k])}`).join(' '));
console.log('守備位置:', Object.entries(st.pos).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}${pct(v, st.bip)}`).join(' '));
console.log('平均落下距離:', Object.keys(st.dist).map(k => `${k}${(st.dist[k] / st.nByKind[k]).toFixed(0)}`).join(' '));
console.log('ファウル種類:', JSON.stringify(st.fkinds));
if (Object.keys(st.sub).length) console.log('打球タイプ:', Object.entries(st.sub).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}${pct(v, st.bip)}`).join(' '));
if (Object.keys(st.tags).length) console.log('当たり方:', Object.entries(st.tags).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}${pct(v, st.bip)}`).join(' '));

console.log('JSON ' + JSON.stringify(st));
