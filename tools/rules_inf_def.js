// 内野安打（項目6）：打球処理時間・捕球位置・守備力・肩力が結果に反映されるか、走力ごとの平均は保たれるか   node tools/rules_inf_def.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB, fs = require('fs'); let ok = true; const as = (c, m) => { console.log(c ? 'ok  ' : 'NG  ', m); if (!c) ok = false; };
const mod = (bb, pos, f) => BB.infieldMod(bb, null, pos, f);
// 1) 同じ打球なら、守備側の処理が遅いほど（捕球までに時間がかかるほど）内野安打になりやすい
const slow = { v: 70, dir: -3, decel: 2.0 }, fast = { v: 120, dir: -3, decel: 1.2 };
as(mod(slow, '遊', { field: 50, arm: 50 }) > mod(fast, '遊', { field: 50, arm: 50 }), `捕球までに時間がかかる打球（遅いゴロ）のほうが内野安打になりやすい（補正 ${mod(slow, '遊', { field: 50, arm: 50 }).toFixed(2)} ＞ ${mod(fast, '遊', { field: 50, arm: 50 }).toFixed(2)}）`);
// 2) 捕球位置が一塁から遠いほど内野安打になりやすい（同じ打球速度・守備能力で、三塁手／遊撃手／二塁手／一塁手）
const farOrder = ['三', '遊', '二', '一'].map(pos => ({ pos, d: Math.hypot(BB.SPOT[pos][0] - 63.6, BB.SPOT[pos][1] - 63.6), c: BB.infieldChain({ v: 95, dir: Math.atan(BB.SPOT[pos][0] / BB.SPOT[pos][1]) * 180 / Math.PI, decel: 1.5 }, pos, { field: 50, arm: 50 }) }));
console.log('  捕球位置から一塁までの距離と、送球時間：' + farOrder.map(x => `${x.pos} ${x.d.toFixed(0)}（${x.c.tThrow.toFixed(2)}秒）`).join('　'));
as(farOrder[0].c.tThrow > farOrder[1].c.tThrow && farOrder[1].c.tThrow > farOrder[2].c.tThrow && farOrder[2].c.tThrow > farOrder[3].c.tThrow, '一塁から遠い位置で捕るほど、送球に時間がかかる（三＞遊＞二＞一）');
// 3) 守備力・肩力が高い野手ほど、内野安打になりにくい
const bb0 = { v: 95, dir: -6, decel: 1.5 };
as(mod(bb0, '遊', { field: 30, arm: 50 }) > mod(bb0, '遊', { field: 50, arm: 50 }) && mod(bb0, '遊', { field: 50, arm: 50 }) > mod(bb0, '遊', { field: 70, arm: 50 }), '守備力が高いほど内野安打になりにくい');
as(mod(bb0, '遊', { field: 50, arm: 30 }) > mod(bb0, '遊', { field: 50, arm: 50 }) && mod(bb0, '遊', { field: 50, arm: 50 }) > mod(bb0, '遊', { field: 50, arm: 70 }), '肩力が高いほど内野安打になりにくい');
const cs = [30, 50, 70].map(a => BB.infieldChain(bb0, '遊', { field: 50, arm: a }).tThrow);
as(cs[0] > cs[1] && cs[1] > cs[2], `肩力が高いほど送球時間が短い（肩30/50/70：${cs.map(x => x.toFixed(2)).join(' / ')}秒）`);
// 4) 実際の試合：守備側の守備力・肩力が違うチームで、同じ走力の打者の内野安打率を比べる（走力60）
const TEAM = process.env.TEAM; const S = TEAM ? BB.migrate(JSON.parse(fs.readFileSync(TEAM, 'utf8'))) : (() => { const s = BB.newGame('A', '東東京'); s.season.pref = BB.makeBracket(s, 'pref'); return s; })();   // TEAM（セーブのJSON）が無ければ新しいチームで
function rate(def, speed, n) {
  S.players.forEach(p => { p.speed = speed; });
  let g = 0, inf = 0, thru = 0, guard = 0;
  while (g < n && guard++ < 400000) {
    BB.startMatch(S, 'pref'); const m = S.match; m.usHome = false; m.half = 'top';
    m.them.players.forEach(p => { p.field = def.field; p.arm = def.arm; p.catch = def.field; p.throws = 'R'; p.apt = {}; BB.FIELD_POS.forEach(pos => { p.apt[pos] = 'A'; }); }); m._def = null;
    let k = 0; while (!m.finished && BB.battingSide(m) === 'us' && k++ < 200 && g < n) {
      const p = BB.genPitch(m), dd = Math.max(Math.abs(p.zx), Math.abs(p.zy)), sw = p.inZone ? Math.random() < (m.strikes === 2 ? 0.95 : 0.85) : Math.random() < (dd < 1.5 ? 0.3 : 0.08);
      const empty = !m.bases[0] && !m.bases[1] && !m.bases[2];   // 内野安打の基本確率は、走者なし（一塁へ投げる場面）で決める
      BB.userPitch(m, p, sw ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }).forEach(e => { if (e.type === 'play' && e.kind === 'ground' && !e.bunt && empty) { g++; if (e.infield) inf++; else if (e.hitType) thru++; } });
    }
    S.match = null;
  }
  return inf / Math.max(1, g - thru) * 100;   // 内野手が捕ったゴロのうち内野安打の割合
}
const N = +process.argv[2] || 25000;
const rLow = rate({ field: 30, arm: 30 }, 60, N), rMid = rate({ field: 50, arm: 50 }, 60, N), rHigh = rate({ field: 70, arm: 70 }, 60, N);
console.log(`  走力60の打者の内野安打率：守備側が低い（守備力・肩力30）${rLow.toFixed(1)}%　普通（50）${rMid.toFixed(1)}%　高い（70）${rHigh.toFixed(1)}%（基本 ${(BB.infieldBase(60) * 100).toFixed(1)}%）`);
as(rLow > rMid + 1 && rMid > rHigh + 1, '守備側の守備力・肩力が高いほど、内野安打率が低い（差が結果に出る）');
as(Math.abs(rMid - BB.infieldBase(60) * 100) < 1.8, '平均的な守備側（守備力・肩力50）では、走力60の平均内野安打率は基本確率（' + (BB.infieldBase(60) * 100).toFixed(1) + '%）前後（守備適性の減点などのぶれを含む）');
console.log(ok ? 'ALL OK' : 'FAILED'); process.exit(ok ? 0 : 1);
