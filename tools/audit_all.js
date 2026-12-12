// 通しの整合性チェック：複数年を自動で回し、各段階で不変条件（数値の範囲・重複・得点の整合・保存の往復など）を確認する
// node tools/audit_all.js [本数=5] [年数=10]
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
for (const f of ['data', 'engine', 'batball', 'pitching', 'body', 'season', 'scout']) require('../src/' + f + '.js');
const BB = globalThis.BB;
const RUNS = +process.argv[2] || 5, YEARS = +process.argv[3] || 10;
const bad = {}; const note = (k, d) => { bad[k] = bad[k] || { n: 0, ex: d }; bad[k].n++; };
const fin = (x) => typeof x === 'number' && isFinite(x);
function scanNaN(o, path, depth) { if (depth > 6 || o == null) return; if (typeof o === 'number') { if (!isFinite(o)) note('NaN/Infinity ' + path.replace(/\d+/g, '#'), path); return; } if (typeof o !== 'object') return; for (const k in o) scanNaN(o[k], path + '.' + k, depth + 1); }
function checkPlayers(S, where) {
  const ids = new Set();
  S.players.forEach((p) => {
    if (ids.has(p.id)) note(where + ': 選手ID重複', p.id); ids.add(p.id);
    BB.STAT_KEYS.forEach((k) => { if (!fin(p[k]) || p[k] < 0) note(where + ': 能力が不正 ' + k, p.name + ' ' + p[k]); if (p[k] > 130 && !BB.isG(p, k)) note(where + ': 能力が大きすぎる ' + k, p.name + ' ' + p[k] + ' G' + p.grade + ' ' + JSON.stringify({ sp: p.special, ge: p.genius, aw: p.awak, m: p.meet, p: p.power, h: p.ht, w: p.wt })); });
    if (!(p.traj >= 1 && p.traj <= 4)) note(where + ': 弾道が範囲外', p.name + ' ' + p.traj);
    if (![1, 2, 3].includes(p.grade)) note(where + ': 学年が不正', p.name + ' ' + p.grade);
    if (!fin(p.ht) || p.ht < 150 || p.ht > 205) note(where + ': 身長が不自然', p.name + ' ' + p.ht);
    if (!fin(p.wt) || p.wt / Math.pow(p.ht / 100, 2) < 15.5 || p.wt > 130) note(where + ': 体重が不自然（BMI15.5未満など）', p.name + ' ' + p.wt + 'kg/' + p.ht + 'cm');
    if (!p.name) note(where + ': 名前なし', p.id);
    if (!['L', 'R'].includes(p.throws) || !['右', '左', '両'].includes(p.bats)) note(where + ': 投打の左右が不正', p.name + p.throws + p.bats);
  });
  const n = S.players.length; if (n < 1 || n > 80) note(where + ': 部員数が不自然', n);
}
function checkLineup(m, side, where) {
  const L = m[side].lineup, seen = new Set(), pos = new Set();
  if (L.length !== 9) note(where + ': 打順が9人でない', L.length);
  L.forEach((e) => { if (seen.has(e.pid)) note(where + ': 打順に同じ選手が2人', e.pid); seen.add(e.pid); if (e.pos && e.pos !== '指') { if (pos.has(e.pos)) note(where + ': 守備位置の重複 ' + e.pos, side); pos.add(e.pos); } });
  if (!L.some((e) => e.pos === '投') && !L.some((e) => e.pos === '指')) { /* 投手が打順にいないDH制 */ }
}
function checkMatch(m, where) {
  scanNaN(m.box, 'box', 0);
  if (m.finished) {
    const num = (a) => a.reduce((x, y) => x + (parseInt(y, 10) || 0), 0); const sumUs = num(m.line.us), sumTh = num(m.line.them);
    if (sumUs !== m.R.us || sumTh !== m.R.them) note(where + ': イニング別得点の合計と総得点が違う', sumUs + '/' + m.R.us + ' ' + sumTh + '/' + m.R.them);
    let rbi = 0, runs = 0, h = 0, so = 0, bb = 0; for (const k in m.box) { const b = m.box[k]; rbi += b.RBI || 0; runs += b.R || 0; }
    let sh = 0; for (const k in m.box) { const b = m.box[k]; sh += b.H;
      if (b.PA !== b.AB + b.BB + b.HBP + b.SH + b.SF) note(where + ': 打席数≠打数+四死球+犠打飛', JSON.stringify(b).slice(0, 120));
      if (b.H > b.AB || b.D + b.T + b.HR > b.H) note(where + ': 安打の内訳が矛盾', JSON.stringify(b).slice(0, 120));
      if (b.SO > b.AB) note(where + ': 三振が打数より多い', ''); if (b.RBI < 0 || b.SB < 0) note(where + ': 負の数', ''); }
    if (sh !== m.H.us) note(where + ': 自チーム安打数と個人の合計が違う', sh + '/' + m.H.us);
    if (runs !== m.R.us) note(where + ': 打者の得点の合計と自チーム得点が違う', runs + '/' + m.R.us);
    if (m.R.us === m.R.them && !m.tied && !m.noWinner && !m.winner) note(where + ': 同点なのに勝者なし', '');
    if (m.winner && m.winner !== 'us' && m.winner !== 'them') note(where + ': 勝者の値が不正', m.winner);
    if (m.winner === 'us' && m.R.us <= m.R.them) note(where + ': 勝者と得点が矛盾', m.R.us + '-' + m.R.them);
    if (m.winner === 'them' && m.R.them <= m.R.us) note(where + ': 勝者と得点が矛盾', m.R.us + '-' + m.R.them);
  }
  if (m.outs < 0 || m.outs > 3) note(where + ': アウト数が不正', m.outs);
  const b = m.bases.filter(Boolean).map((r) => r.pid || r.name); if (new Set(b).size !== b.length) note(where + ': 塁に同一走者', JSON.stringify(b));
}
function humanPlay(m, S, where) {
  let g = 0, guard = 0;
  while (!m.finished && g++ < 20000) {
    if (BB.battingSide(m) !== 'us') { BB.autoPA(m); continue; }
    const p = BB.genPitch(m); const dist = Math.max(Math.abs(p.zx), Math.abs(p.zy));
    const r = Math.random(); let inp;
    if (r < 0.04 && m.bases.some(Boolean) && m.outs < 2) inp = { act: 'bunt' };
    else if (r < 0.06) inp = { act: 'take' };
    else { const swing = p.inZone ? Math.random() < 0.85 : Math.random() < (dist < 1.5 ? 0.3 : 0.08); inp = swing ? { act: 'swing', err: BB.gauss() * 90 } : { act: 'take' }; }
    try { BB.userPitch(m, p, inp); } catch (e) { note(where + ': 例外 ' + e.message, e.stack.split('\n')[1]); return; }
    if (m.outs > 3 || m.balls > 4 || m.strikes > 3) note(where + ': カウント異常', m.outs + ' ' + m.balls + ' ' + m.strikes);
  }
  if (!m.finished) note(where + ': 試合が終わらない', '');
}
for (let r = 0; r < RUNS; r++) {
  const S = BB.newGame('テスト高校', ['神奈川', '大阪', '東京', '北海道', '沖縄'][r % 5]);
  for (let y = 0; y < YEARS; y++) {
    const yw = 'y' + (y + 1);
    checkPlayers(S, yw + '/開始');
    try {
      let n = 0;
      while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[n++ % S.players.length].id); humanPlay(S.match, S, yw + '/特訓'); BB.finishMatch(S); if (n > 100) { note('特訓が終わらない', ''); break; } }
      BB.enterTournament(S);
      let g = 0;
      while (['pref', 'nat', 'world', 'space'].includes(S.phase)) {
        const kind = S.phase; BB.startMatch(S, kind); const m = S.match;
        checkLineup(m, 'us', yw + '/' + kind); checkLineup(m, 'them', yw + '/' + kind + '(相手)');
        humanPlay(m, S, yw + '/' + kind); checkMatch(m, yw + '/' + kind);
        BB.finishMatch(S); if (++g > 20) { note('大会が終わらない', ''); break; }
      }
      checkPlayers(S, yw + '/大会後');
      scanNaN(S.players, 'players', 0);
      const out = BB.retireSeniors(S);
      out.retirees.forEach((x) => { if (x.rank && !x.rank) note('?', ''); });
      checkPlayers(S, yw + '/引退後');
      BB.newYear(S);
      const rt = BB.serialize(S); const S2 = BB.migrate(JSON.parse(rt)); if (S2.players.length !== S.players.length) note('保存の往復で部員数が変わる', S.players.length + '/' + S2.players.length);
      if (BB.serialize(S2) !== rt) note('保存の往復で内容が変わる（migrate後に差）', yw);
      if (S.pendingFreshmen && S.pendingFreshmen.length) note('新入生が未選択のまま', S.pendingFreshmen.length);
      for (const k of Object.keys(S)) if (k !== 'match') scanNaN(S[k], 'S.' + k, 0);
      if (y === YEARS - 1) { const pros = (S.pros || []); if (!pros.length) note('プロ選手が1人もいない', YEARS + '年'); pros.forEach((q) => { const t = BB.proTotals ? BB.proTotals(q) : null; if (t) scanNaN(t, 'proTotals', 0); }); }
    } catch (e) { note('例外 ' + e.message, e.stack.split('\n').slice(0, 3).join(' | ')); break; }
  }
}
const keys = Object.keys(bad); if (!keys.length) console.log('ALL OK（' + RUNS + '本×' + YEARS + '年）'); else keys.sort().forEach((k) => console.log('NG ×' + bad[k].n + ' ' + k + '  例: ' + bad[k].ex));
