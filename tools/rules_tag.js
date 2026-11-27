// 二塁走者のタッチアップ（無死・一死、センター／ライトのフライ）：走力が高いほど・捕球地点が三塁から遠いほど進塁しやすい。浅いフライでは進めない
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB; let bad = 0; const as = (c, t) => { console.log((c ? 'ok   ' : 'NG   ') + t); if (!c) bad++; };
const S = BB.newGame('A', '神奈川'); BB.startMatch(S, 'practice', S.players[0].id); const m = S.match; m.tokkun = false;
const rate = (pos, L, sp, outs) => { let n = 0; for (let i = 0; i < 3000; i++) { m.outs = outs; m.bases = [null, { pid: 'r', speed: sp }, null]; m.hitRun = false; const r = BB._flyOut(m, { power: 50, speed: 50 }, pos, { arm: 50 }, { L: L.slice(), D: Math.hypot(...L), dir: 0 }); if (r.newBases[2]) n++; } return n / 3000; };
as(rate('中', [0, 252], 80, 0) > rate('中', [0, 252], 30, 0) + 0.3, '走力が高いほどタッチアップしやすい');
as(rate('中', [0, 300], 50, 1) > rate('中', [0, 252], 50, 1) + 0.15, '捕球地点が三塁から遠い（深い）ほど進みやすい');
as(rate('右', [90, 150], 90, 0) < 0.1 && rate('中', [0, 185], 50, 0) < 0.05, '浅いフライでは進めない');
as(rate('左', [-122, 208], 90, 0) === 0, 'レフトフライでは進まない');
as(rate('中', [0, 300], 90, 2) === 0, '二死では動かない（タッチアップではない）');
console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
