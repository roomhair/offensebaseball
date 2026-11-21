/* 投手（高校生の球速分布・球種・個性）、天才、覚醒の設定 */
(function (BB) {
  'use strict';
  var clamp = BB.clamp, chance = BB.chance, rnd = BB.rnd;

  // ---------- 調整用パラメータ ----------
  BB.GENIUS_RATE = 0.06;        // 新入生1人あたりの天才出現率（年3〜4人入部 → 5〜6年に1人程度）
  BB.GENIUS_MULT = 2.5;         // 天才の該当能力の成長倍率
  BB.GENIUS_CAP = 140;          // 天才の該当能力の上限
  BB.AWAKEN_CAP = 110;          // 覚醒による通常能力の上限
  BB.AWAKEN_PER_GAME = 1 / 15;  // チーム全体で1試合あたりの覚醒人数の期待値
  BB.OFFICIAL_GROWTH = 0.4;    // 公式戦の成長判定（練習試合の成長量に対する発生確率）

  // ボールの半径（ゾーンの半幅・半高さに対する比）：本塁の半幅21.6cm・ボール半径3.7cm、ゾーン半高さ約30cm
  BB.PITCH_SLOW = 1.3; // 投球の到達時間の倍率（大きいほど遅い）
  // ボールの半径（ゾーンの半幅・半高さに対する比）。画面に描くボール（直径≒ベース幅の0.28倍）と同じ大きさで判定する。
  // 公認野球規則：ボールの一部でもストライクゾーン（ホームベースの上の空間）を通ればストライク
  BB.BALL_R_X = 0.28; BB.BALL_R_Y = 0.28;
  BB.GENIUS_LABEL = { meet: 'ミートの天才', power: 'パワーの天才', speed: '走力の天才' };

  // ---------- 投手の生成 ----------
  // 球速：高校生の分布（中心120km/h台、強豪校の主力135〜139、全国上位145〜、150以上は極めて稀）
  var PITCH_DEF = {
    'スライダー': { r: [0.82, 0.90], w: 30 },
    'カーブ': { r: [0.72, 0.82], w: 28 },
    'チェンジアップ': { r: [0.80, 0.88], w: 13 },
    'シュート': { r: [0.88, 0.94], w: 13 }
  };
  BB.PITCH_DEF = PITCH_DEF;
  function between(a) { return a[0] + rnd() * (a[1] - a[0]); }

  BB.genPitching = function (p) {
    var isP = p.pos === '投';
    var v = 79 + p.arm * 0.72 + ((p.grade || 2) - 2) * 1.8 + BB.gauss() * 3.2 + (isP ? 0 : -7);
    if (v > 140) v = 140 + (v - 140) * 0.75; // 140km/h超は伸びにくく（150以上は極めて稀）
    v = Math.round(clamp(v, 96, 158));
    var c = Math.round(clamp(18 + p.field * 0.35 + p.catch * 0.25 + BB.gauss() * 11, 12, 99));
    var nBrk = isP ? BB.weighted([[1, 30], [2, 45], [3, 25]]) : 1;
    var pool = Object.keys(PITCH_DEF);
    var ps = [];
    while (ps.length < nBrk && pool.length) {
      var t = BB.weighted(pool.map(function (k) { return [k, PITCH_DEF[k].w]; }));
      pool.splice(pool.indexOf(t), 1);
      var r = between(PITCH_DEF[t].r), note = '';
      // 稀な個性
      if (t === 'スライダー' && chance(0.07)) { r = 0.91 + rnd() * 0.04; note = '高速スライダー'; }
      if (t === 'カーブ' && chance(0.08)) { r = 0.62 + rnd() * 0.07; note = 'スローカーブ'; }
      if (t === 'フォーク' && chance(0.12)) { r = 0.92 + rnd() * 0.03; note = '高速フォーク'; }
      var k = Math.round(clamp(30 + c * 0.3 + p.arm * 0.2 + BB.gauss() * 13, 15, 99)); // キレ・変化量
      if (chance(0.06)) { k = Math.min(99, k + 20); note = note || ('キレ抜群の' + t); }
      ps.push({ t: t, r: Math.round(r * 1000) / 1000, k: k, note: note });
    }
    return { v: v, c: c, ps: ps };
  };
  // フォークは投げない（以前のセーブの投手はフォークを持っていない別の変化球に置き換える）
  function noFork(pit) {
    pit.ps.forEach(function (x) {
      if (x.t !== 'フォーク') return;
      var used = pit.ps.map(function (y) { return y.t; });
      var alt = ['チェンジアップ', 'シュート', 'スライダー', 'カーブ'].filter(function (t) { return used.indexOf(t) < 0; })[0] || 'チェンジアップ';
      x.t = alt; x.r = Math.round(between(PITCH_DEF[alt].r) * 1000) / 1000; if (/フォーク/.test(x.note || '')) x.note = '';
    });
    return pit;
  }
  BB.noFork = noFork;
  BB.pitOf = function (p) { if (!p.pit) p.pit = BB.genPitching(p); return noFork(p.pit); };
  BB.pitcherRating = function (pit) {
    var ks = pit.ps.map(function (x) { return x.k; }).sort(function (a, b) { return b - a; });
    var k = ks.length ? (ks[0] + (ks[1] || ks[0] - 15)) / 2 : 35;
    return 50 + (pit.v - 125) * 1.3 + (pit.c - 50) * 0.25 + (k - 50) * 0.25;
  };
  BB.pitchKmh = function (pit, t) {
    if (t === 'ストレート') return pit.v;
    var x = pit.ps.filter(function (q) { return q.t === t; })[0];
    return x ? Math.round(pit.v * x.r) : pit.v;
  };
  BB.velocityClass = function (v) {
    if (v >= 155) return '規格外';
    if (v >= 150) return '世代屈指の超高校級';
    if (v >= 145) return '全国上位クラス';
    if (v >= 140) return '高校生としてかなり優秀';
    if (v >= 135) return '強豪校の主力級';
    if (v >= 130) return '速球派';
    if (v >= 120) return '標準的';
    if (v >= 110) return '球速は遅め';
    return '軟投派';
  };

  // ---------- 1球の生成（軌道つき） ----------
  // 画面上の変化量はストライクゾーン半幅を1とした単位。右投手のスライダーは捕手から見て右へ曲がる
  function movement(t, k, hand) {
    var s = hand === 'L' ? -1 : 1, q = k / 100;
    switch (t) {
      // 本家の計測：いったん逆方向へ少し流れてから、後半に大きく横へ曲がる（横の変化は画面幅の約7%）
      case 'スライダー': return { dx: s * (3.2 + q * 1.6), dy: -0.15, start: 0, pow: 3, curve: 'slider' };
      case 'カーブ': return { dx: s * (0.3 + q * 0.4), dy: -(0.7 + q * 0.7), start: 0.25, pow: 1.6 };
      case 'シュート': return { dx: -s * (0.3 + q * 0.4), dy: -0.15, start: 0.55, pow: 2.2 };
      case 'チェンジアップ': return { dx: -s * 0.15, dy: -(0.35 + q * 0.45), start: 0.45, pow: 2 };
      case 'フォーク': return { dx: 0, dy: -(0.85 + q * 0.85), start: 0.52 + q * 0.12, pow: 2.1 };
      default: return { dx: 0, dy: 0, start: 1, pow: 1 };
    }
  }
  BB.genPitchFull = function (m, pitcher, d) {
    var pit = BB.pitOf(pitcher), hand = pitcher.throws === 'L' ? 'L' : 'R';
    // 球種の選択（ストレート約55%、カウントで変化）
    var wS = 55 + (m.balls - m.strikes) * 6;
    var choices = [['ストレート', Math.max(20, wS)]];
    pit.ps.forEach(function (x) { choices.push([x.t, (100 - wS) / pit.ps.length + (m.strikes === 2 && x.t === 'フォーク' ? 12 : 0)]); });
    var t = BB.weighted(choices);
    var info = pit.ps.filter(function (x) { return x.t === t; })[0];
    var k = info ? info.k : 50;
    var kmh = t === 'ストレート' ? pit.v - (chance(0.75) ? BB.ri(0, 4) : 0) : Math.round(pit.v * info.r + BB.gauss() * 1.5);
    kmh = Math.round(clamp(kmh, 70, 160));
    var mv = movement(t, k, hand);
    // 最終到達位置（制球力でゾーン率が変わる）
    var zoneP = clamp(0.5 + (m.balls - m.strikes) * 0.035 + (pit.c - 50) * 0.0025, 0.36, 0.7);
    var zx, zy;
    if (t === 'フォーク') {
      // 多くは低めのボールゾーンへ落ちる。ゾーン低めに残ることもある
      zx = (rnd() * 2 - 1) * 0.85;
      zy = chance(0.28 + (pit.c - 50) * 0.003) ? -(0.45 + rnd() * 0.5) : -(1.1 + rnd() * 0.6);
    } else if (chance(zoneP)) { zx = (rnd() * 2 - 1) * 0.92; zy = (rnd() * 2 - 1) * 0.92; }
    else {
      var off = 1.3 + Math.pow(rnd(), 1.6) * 0.9; // ボールの球：ボールの端もゾーンにかからない位置（1＋ボール半径より外）
      if (chance(0.5)) { zx = (chance(0.5) ? -1 : 1) * off; zy = (rnd() * 2 - 1) * 1.1; }
      else { zy = (chance(0.5) ? -1 : 1) * off; zx = (rnd() * 2 - 1) * 1.1; }
    }
    // 投球の到達時間：18.44m を実際の球速で進む時間（高校生の120km/h台で約0.5秒）
    // 到達時間（本家の計測）：ストレートは約0.43秒、スライダーは約0.95秒。球速で前後する
    var base = 53000 / pit.v;
    var slow = { 'ストレート': 1, 'スライダー': 1.55, 'カーブ': 1.8, 'チェンジアップ': 1.45, 'フォーク': 1.15, 'シュート': 1.1 }[t] || 1.3;
    var dur = Math.round(clamp(base * slow * (t === 'ストレート' ? pit.v / kmh : 1), 330, 1250) * BB.PITCH_SLOW);
    var ease = 1.08; // 画面上の進み方（本家の計測：ほぼ等速）
    // 死球：打者の側（内角）へ大きく外れた球だけ。右打者は三塁側（画面の左＝zxがマイナス）、左打者は一塁側に立つ
    var bt = BB.currentBatter ? BB.currentBatter(m) : null;
    var inSide = bt && bt.bats === '左' ? 1 : -1;
    if (bt && bt.bats === '両') inSide = hand === 'L' ? -1 : 1; // 両打ちは投手と反対の打席
    var hbp = zx * inSide > 1.55 && chance(0.08);
    if (hbp) { zx = inSide * 2.6; zy = -0.2 + rnd() * 0.9; }
    return {
      hbp: hbp, inSide: inSide,
      type: t, kmh: kmh, k: k, dur: dur, ease: ease, zx: zx, zy: zy, mv: mv, hand: hand,
      // ボールの一部でもストライクゾーン（本塁の幅×ひざ頭の下〜肩とベルトの中間）をかすめればストライク
      inZone: Math.abs(zx) <= 1 + BB.BALL_R_X && Math.abs(zy) <= 1 + BB.BALL_R_Y,
      // 見かけの狙い（変化前の軌道の行き先）
      ax: zx - mv.dx, ay: zy - mv.dy
    };
  };

  // ---------- 天才 ----------
  BB.makeGenius = function (p, kind) {
    kind = kind || BB.pick(['meet', 'power', 'speed']);
    p.genius = kind;
    p[kind] = Math.min(BB.GENIUS_CAP, p[kind] + BB.ri(12, 22));
    if (kind === 'power') p.traj = Math.max(p.traj, 3);
    return p;
  };
  BB.statCap = function (p, k) { return p.genius === k ? BB.GENIUS_CAP : 100; };

  // ---------- 覚醒 ----------
  var POS_LEAN = { '投': ['arm'], '捕': ['arm', 'catch'], '一': ['power'], '二': ['field', 'meet'], '三': ['power', 'arm'], '遊': ['field', 'speed'], '左': ['power', 'meet'], '中': ['speed', 'field'], '右': ['arm', 'power'] };
  BB.rollAwakening = function (S, m) {
    var by = BB.byId(S), list = [];
    var pEach = BB.AWAKEN_PER_GAME / 9;
    m.us.lineup.forEach(function (e) {
      var p = by[e.pid]; if (!p || !chance(pEach)) return;
      var n = BB.weighted([[1, 50], [2, 35], [3, 15]]);
      var keys = BB.STAT_KEYS.slice(), ups = [];
      for (var i = 0; i < n && keys.length; i++) {
        var k = BB.weighted(keys.map(function (x) {
          var w = 10 + Math.max(0, p[x] - 50) * 0.3;
          if ((POS_LEAN[e.pos] || []).indexOf(x) >= 0) w += 8;
          if (p.genius === x) w += 20;
          return [x, w];
        }));
        keys.splice(keys.indexOf(k), 1);
        var cap = p.genius === k ? BB.GENIUS_CAP : BB.AWAKEN_CAP;
        var before = p[k], g = BB.ri(8, 18);
        var after = Math.max(before, Math.min(cap, before + g));
        if (after > before) { p[k] = after; ups.push({ k: k, before: before, after: after }); }
      }
      if (ups.some(function (u) { return u.k === 'power'; }) && p.traj < 4 && chance(0.35)) { ups.push({ k: 'traj', before: p.traj, after: p.traj + 1 }); p.traj++; }
      if (ups.length) { p.awakened = (p.awakened || 0) + 1; list.push({ pid: p.id, name: p.name, pos: e.pos, ups: ups }); }
    });
    return list;
  };
})(globalThis.BB = globalThis.BB || {});
