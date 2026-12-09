/* 体格と成長（強奪高校野球 highbaseball-game/highschool/js/body.js・player.js・team.js から移植）
 *   ・身長・体重が能力に与える影響（入部時の補正・その後の体の変化による補正）
 *   ・能力ごとの伸びやすさ（ease）と上限（cap）。体格と個体差（ind）で決まる
 *   ・守備位置ごとの適性（A〜G）と、その減点
 *   このゲームは1年単位で進むので、強奪高校野球の月ごとの変化は1年分にまとめて使う。
 *   投手（対戦校）は打撃の能力だけに使う（球速・制球は pitching.js の仕組みのまま）。 */
(function (BB) {
  'use strict';
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  function gauss() { return BB.gauss(); }
  var KEYS = ['meet', 'power', 'speed', 'arm', 'field', 'catch'];
  var SCALE = 1.02, HT_SD = 6.9, BMI_SD = 2.1 / SCALE, PHYS_SD = 1.0;
  var JP_HT = { 1: 168.0, 2: 169.8, 3: 170.6, 4: 170.9 }, JP_WT = { 1: 58.2, 2: 61.8, 3: 63.5, 4: 64.0 };
  var OFF_K = 3.2, OFF_CAP = 20, BODY_GAIN = 3.5;
  var DIR_H = { power: 1.2, arm: 1.0, field: -0.9, catch: -0.9, speed: -0.7, meet: -0.8 };
  var DIR_G = { power: 1.2, arm: 1.0, field: -0.12, catch: -0.12, speed: -0.1, meet: 0 };
  var CAP_BASE = { meet: 78, power: 82, speed: 78, arm: 80, field: 76, catch: 76 };
  function refHt(p) { var g = clamp(p.grade || 1, 1, 3); return JP_HT[g] * SCALE + (p.pos === '投' ? 2.0 * SCALE : 0); }
  function bmiRef(g) { g = clamp(g || 1, 1, 4); return JP_WT[g] * SCALE / Math.pow(JP_HT[g] * SCALE / 100, 2); }
  function hz(p) { return (p.ht - refHt(p)) / HT_SD; }
  function bmi(p) { var h = p.ht / 100; return p.wt / (h * h); }
  function zW(p) { return (bmi(p) - bmiRef(p.grade)) / BMI_SD; }
  // 個体差（能力ごとの体格の効き方・体重への反応）は持たない。成長のしやすさは、体格と天才かどうかだけで決まる。旧データの選手だけ、体の変化の差分を合わせるために旧式で計算する
  function indF(p, k, legacy) { return legacy ? clamp(1 + 0.2 * ((p.ind && p.ind[k]) || 0), 0.7, 1.45) : 1; }
  function underweight(p) { return Math.max(0, -0.3 - zW(p)); }
  function gBat(z) { return z <= 1.0 ? z : 1.0 - 0.3 * (z - 1.0); }
  function penSpeed(z) { return Math.max(0, z - 1.0); }
  function penField(z) { return Math.max(0, z - 0.9); }
  function clampAbs(v, c) { return Math.max(-c, Math.min(c, v)); }
  function roomFactor(p, k) { var b = p.initial && p.initial[k] != null ? p.initial[k] : p[k]; return 1 + Math.max(0, Math.min(1, (0.5 - b / 100) / 0.5)); }
  function weightOffset(p, k, legacy) {
    var z = zW(p), z0 = p.zW0 == null ? z : p.zW0, resp = legacy && p.wtResp != null ? p.wtResp : 0.8;
    var soft = function (d) { return d < 0 ? d * 0.3 : d; };
    var dB = soft(gBat(z) - gBat(z0)), v = 0;
    if (k === 'power') v = clampAbs(resp * 10.5 * dB, 14);
    else if (k === 'arm') v = clampAbs(resp * 4.0 * dB, 7);
    else if (k === 'speed') v = clampAbs(-1.5 * (penSpeed(z) - penSpeed(z0)), 6);
    else if (k === 'field') v = clampAbs(-0.6 * (penField(z) - penField(z0)), 3);
    if (v > 0 && k === 'power') v *= roomFactor(p, k);
    return v;
  }
  function heightPhysOffset(p, k) {
    var h = hz(p), h0 = p.hz0 == null ? h : p.hz0;
    // 肩力・守備力・捕球は、入部時の能力が身長の高い低いに関係なく同じ確率・同じ分散で決まる（身長による入部時の補正をしない）
    var base0 = (k === 'arm' || k === 'field' || k === 'catch') ? 0 : h0;
    return OFF_K * (base0 * (DIR_H[k] || 0) + (h - h0) * (DIR_G[k] || 0) + (p.phys || 0) / PHYS_SD);
  }
  function offset(p, k, legacy) {
    return clampAbs((heightPhysOffset(p, k) + weightOffset(p, k, legacy)) * indF(p, k, legacy), OFF_CAP) + ((p.tilt && p.tilt[k]) || 0);
  }
  // 体格に合わない能力をなだらかに寄せる（大きく重い選手のパワーが低すぎない／重い選手の走力が高すぎない）
  function bodyFit(p, k, v) {
    if (BB.isG(p, k)) return v;
    if (k === 'power') { var fl = 18 + 7.5 * Math.max(0, hz(p)) + 5 * Math.max(0, zW(p) - 0.3); if (v < fl) return fl - (fl - v) * 0.4; }
    else if (k === 'speed') { var top = 95 - 14 * Math.max(0, zW(p) - 0.4) - 5 * Math.max(0, hz(p) - 1.0); if (v > top) return top + (v - top) * 0.35; }
    return v;
  }
  function capBody(p, k) {
    var h = hz(p), z = zW(p), under = underweight(p);
    switch (k) {
      case 'power': return 6 * h + 4 * Math.max(0, Math.min(z, 1.5)) - 8 * under;
      case 'arm': return 7 * h + 2 * Math.max(0, Math.min(z, 1.5)) - 6 * under;
      case 'meet': return -3 * h;
      case 'speed': return -3 * h - 5 * Math.max(0, z - 0.6);
      case 'field': case 'catch': return -3 * h;
      default: return 0;
    }
  }
  // 背の高い選手はパワー＋・ミート−、低い選手はその逆に寄ることがある（入部時に一度だけ）
  var TILT_TABLE = [{ min: 0.4, p: [0.30, 0.17, 0.13, 0.40] }, { min: 1.0, p: [0.42, 0.20, 0.14, 0.24] }, { min: 1.8, p: [0.55, 0.20, 0.13, 0.12] }];
  function rollTilt(z) {
    var a = Math.abs(z), row = null;
    TILT_TABLE.forEach(function (r) { if (a >= r.min) row = r; });
    if (!row) return null;
    var r = Math.random(), type = 3, acc = 0;
    for (var i = 0; i < 4; i++) { acc += row.p[i]; if (r < acc) { type = i; break; } }
    var pw = 1.0 + Math.random() * 1.2, mt = 1.2 + Math.random() * 1.6, sg = z > 0 ? 1 : -1, cp = function (v) { return clampAbs(v, 9); };
    var o = { power: 0, meet: 0 };
    if (type === 0) { o.power = cp(sg * a * pw); o.meet = cp(-sg * a * mt); }
    else if (type === 1) o.power = cp(sg * a * pw);
    else if (type === 2) o.meet = cp(-sg * a * mt);
    return o;
  }

  // 選手を作ったときに一度だけ：体格の個性を引き、入部時の補正を能力に足し、上限を決める
  // 創設時・新入生だけ：低身長で高パワーを出にくくする（高身長の希少価値）。平均より低いほど、44を超えた分を強く縮める
  BB.RARE_TALL = { thr: 44, cut: 0.62, hzFull: 1.0 };
  function shortPowerCut(p, v) {
    var h = hz(p), C = BB.RARE_TALL;
    if (h >= 0 || v <= C.thr) return v;
    var s = Math.min(1, -h / C.hzFull);
    return C.thr + (v - C.thr) * (1 - C.cut * s);
  }
  BB.attachBody = function (p, opt) {
    if (!p.ht) BB.genBody(p);
    p.phys = clamp(gauss() * PHYS_SD, -2.6, 2.6);
    p.bodyV2 = 1;
    p.hz0 = hz(p); p.zW0 = zW(p);
    p.tilt = rollTilt(p.hz0);
    p.bodyOff = {};
    KEYS.forEach(function (k) {
      var off = offset(p, k); p.bodyOff[k] = off;
      var cap = BB.isG(p, k) ? BB.GENIUS_CAP : 100;
      var nv = bodyFit(p, k, p[k] + off);
      if (k === 'power' && opt && opt.rareTall) nv = shortPowerCut(p, nv);
      p[k] = Math.round(clamp(nv, 1, cap));
    });
    p.initial = {}; KEYS.forEach(function (k) { p.initial[k] = p[k]; });
    BB.makeCaps(p);
    return p;
  };
  // 能力の上限：体格と個体差とランダムから。いまの値より低くはならない。天才の能力は上限なし
  BB.makeCaps = function (p) {
    p.cap0 = {}; p.capBT = {}; p.capUp = p.capUp || {};
    KEYS.forEach(function (k) {
      if (BB.isG(p, k)) return;
      var bt = capBody(p, k);
      var raw = CAP_BASE[k] + bt + gauss() * 4, r = Math.random();
      if (r < 0.05) raw += 20; else if (r < 0.08) raw -= 15;
      p.cap0[k] = Math.min(108, Math.max(raw, p[k] + Math.floor(Math.random() * 4)));
      p.capBT[k] = bt;
    });
    return p;
  };
  BB.capOf = function (p, k) {
    if (k === 'traj') return 4;
    if (BB.isG(p, k)) return BB.GENIUS_CAP;
    return 100;   // 能力ごと・選手ごとの上限はない：天才でない選手は、すべての能力が100まで。天才の該当能力は上限なし
  };
  BB.capUp = function (p, k, amount) { if (!(amount > 0) || BB.isG(p, k)) return; p.capUp = p.capUp || {}; p.capUp[k] = (p.capUp[k] || 0) + amount; };
  // 伸びやすさ（倍率）。体格と個体差から決まる。試合・特訓・冬の間の成長での伸び方に掛かる
  BB.BODY_EASE_K = 1.4;
  BB.POWER_EASE = 0.8;       // パワーの成長のしやすさの倍率（全体）
  BB.SPEED_LOW_EASE = 0.02;  // 走力50未満の選手の、走力1低いごとの伸びやすさの上乗せ（+2%）
  BB.ease = function (p, k, pure) {
    if (!p.ht) return 1;
    var h = hz(p), zw = zW(p), under = underweight(p), b = 1;
    switch (k) {
      case 'power': b = 1 + 0.12 * h - 0.3 * under; break;
      case 'arm': b = 1 + 0.14 * h - 0.25 * under; break;
      case 'speed': b = 1 - 0.1 * h - 0.25 * Math.max(0, zw - 0.6); break;
      case 'meet': b = 1 - 0.07 * h; break;
      case 'field': case 'catch': b = 1 - 0.1 * h; break;
    }
    b = 1 + (b - 1) * BB.BODY_EASE_K;   // 身長・体重による伸びやすさの差を大きくする（1.4倍）
    var g = b * 1.07;
    if (!pure) {
      if (k === 'power') g *= BB.POWER_EASE;   // パワーが育ちすぎるため、全体に伸びやすさを小さくする
      else if (k === 'speed' && p.speed < 50) g *= 1 + Math.min(0.8, (50 - p.speed) * BB.SPEED_LOW_EASE);   // 走力の低い選手は、走力が上がりやすい（走力30で約1.4倍、20で約1.6倍）
    }   // 個体差をなくした分（個体差の平均が約1.07倍だった）を戻し、全体の成長量を変えない
    if (BB.isG(p, k)) g *= BB.GENIUS_MULT;
    return clamp(g, 0.3, BB.isG(p, k) ? 9.5 : 2.6);
  };
  // 数字が低いほど伸びやすく、高くなるほど伸びにくい傾斜（50で1倍、20で約1.4倍、70で約0.7倍、90で約0.45倍、100で約0.35倍）
  BB.growSlope = function (v) { return clamp(1 + (50 - v) * 0.014, 0.35, 1.6); };
  // 能力を上げる（伸びやすさと、いまの数字による傾斜を掛け、上限で止める）。実際に上がった量を返す
  BB.grow = function (p, k, base) {
    if (k === 'traj') { var t0 = p.traj; p.traj = Math.min(4, p.traj + base); return p.traj - t0; }
    var x = base * BB.ease(p, k) * BB.growSlope(p[k]), g = Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); // 小数部は確率で切り上げ（期待値は変えない）
    if (!(g > 0)) return 0;
    var cap = Math.floor(BB.capOf(p, k)), before = p[k];
    if (before >= cap) return 0;
    p[k] = Math.min(cap, before + g);
    return p[k] - before;
  };
  // ---------- 特訓の成長：指定した量（平均的な選手の平均）を軸に、体格・個体差・上限までの余地で確率表を作って引く ----------
  //   期待値 μ ＝ 指定量 × 伸びやすさ（体格と個体差） × 余地（上限までの距離）／ 基準
  //   同じ選手でも、ヒット1本が+2のこともあれば+3のこともある（μの整数部＋小数部の確率＋ぶれの表）。平均的な選手の平均は指定量になる
  BB.TOKKUN_NORM = { meet: 1.28, power: 1.23, speed: 1.23, arm: 1.2, field: 1.2, catch: 1.2 }; // 初期部員・新入生の平均で、期待値が指定量になるように合わせた値
  BB.TOKKUN_REF_ROOM = 32;
  BB.tokkunMu = function (p, k, base) {
    var room = BB.capOf(p, k) - p[k]; if (room <= 0) return 0;
    var R = clamp(0.35 + 0.65 * room / BB.TOKKUN_REF_ROOM, 0.25, 1.5);
    return base * BB.ease(p, k) * R * BB.growSlope(p[k]) / (BB.TOKKUN_NORM[k] || 1);
  };
  // 確率表：整数部a、小数部fは確率fでもう1、そこへぶれ（小さい量は±1が各20%、大きい量は±2まで）
  BB.tokkunRoll = function (mu) {
    if (mu <= 0) return 0;
    var a = Math.floor(mu), f = mu - a, r = Math.random(), s;
    if (mu < 4) s = r < 0.2 ? -1 : (r < 0.8 ? 0 : 1);
    else s = r < 0.05 ? -2 : r < 0.25 ? -1 : r < 0.75 ? 0 : r < 0.95 ? 1 : 2;
    return Math.max(0, a + (Math.random() < f ? 1 : 0) + s);
  };
  // 確率表（tokkunRoll）の期待値：μから、特訓で実際に出る成長量の平均を求める（0未満にならない分だけμより少し大きい）
  BB.tokkunExpect = function (mu) {
    if (mu <= 0) return 0;
    var a = Math.floor(mu), f = mu - a, T = mu < 4 ? [[-1, 0.2], [0, 0.6], [1, 0.2]] : [[-2, 0.05], [-1, 0.2], [0, 0.5], [1, 0.2], [2, 0.05]], e = 0;
    T.forEach(function (t) { e += t[1] * ((1 - f) * Math.max(0, a + t[0]) + f * Math.max(0, a + 1 + t[0])); });
    return e;
  };
  BB.tokkunGrow = function (p, k, base) {
    var cap = Math.floor(BB.capOf(p, k)), before = p[k];
    if (before >= cap) return 0;
    var g = BB.tokkunRoll(BB.tokkunMu(p, k, base * (k === 'meet' ? 0.85 : k === 'power' ? 1.15 : 1)));   // 特訓：ミートは少し上がりにくく、パワーは少し上がりやすく
    if (!g) return 0;
    p[k] = Math.min(cap, before + g);
    return p[k] - before;
  };
  // 体の変化（冬の間）を能力にそろえる：新しい補正と、すでに足した補正の差だけを足す
  BB.applyBodyChange = function (p) {
    if (!p.bodyOff) return {};
    var ch = {};
    if (!p.bodyV2) { KEYS.forEach(function (k) { p.bodyOff[k] = (p.bodyOff[k] || 0) + offset(p, k) - offset(p, k, true); }); p.bodyV2 = 1; }   // 旧データ：旧式の補正との差をそろえ、能力が急に動かないようにする
    KEYS.forEach(function (k) {
      var target = offset(p, k), done = p.bodyOff[k] || 0, d = target - done;
      // 冬の間に能力は下がらない（体重が増えても走力などは減らない）。上がるのは1年に多くて+8まで（体重のぶれで能力が急に大きく動かないように）
      var step = Math.max(0, Math.min(8, d));
      p.bodyOff[k] = done + step;
      var whole = Math.round(step); if (!whole) return;
      var before = p[k], cap = BB.isG(p, k) ? BB.GENIUS_CAP : 100;
      p[k] = Math.round(clamp(bodyFit(p, k, p[k] + whole), 1, Math.max(before, whole > 0 ? Math.floor(BB.capOf(p, k)) : cap)));
      if (p[k] !== before) ch[k] = p[k] - before;
    });
    return ch;
  };
  BB.bodyKeys = KEYS;

  // ---------- 守備適性（A〜G） ----------
  var APT = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  var KEY = { '捕': 'C', '一': '1B', '二': '2B', '三': '3B', '遊': 'SS', '左': 'LF', '中': 'CF', '右': 'RF' };
  var NEAR = {
    C: { C: 0, '1B': 3, '2B': 5, '3B': 4, SS: 6, LF: 6, CF: 7, RF: 6 },
    '1B': { C: 5, '1B': 0, '2B': 3, '3B': 2, SS: 4, LF: 3, CF: 5, RF: 3 },
    '2B': { C: 5, '1B': 2, '2B': 0, '3B': 2, SS: 1, LF: 3, CF: 3, RF: 3 },
    '3B': { C: 4, '1B': 1, '2B': 2, '3B': 0, SS: 2, LF: 3, CF: 4, RF: 3 },
    SS: { C: 5, '1B': 2, '2B': 1, '3B': 1, SS: 0, LF: 3, CF: 3, RF: 3 },
    LF: { C: 6, '1B': 2, '2B': 4, '3B': 3, SS: 5, LF: 0, CF: 1, RF: 1 },
    CF: { C: 6, '1B': 3, '2B': 3, '3B': 4, SS: 4, LF: 1, CF: 0, RF: 1 },
    RF: { C: 6, '1B': 2, '2B': 4, '3B': 3, SS: 5, LF: 1, CF: 1, RF: 0 }
  };
  var RIGHT_ONLY = ['捕', '二', '三', '遊'];
  BB.APT_LETTERS = APT;
  BB.genAptitude = function (p) {
    var main = p.pos === '投' || p.pos === '指' || !KEY[p.pos] ? BB.pick(BB.FIELD_POS) : p.pos;
    var mk = KEY[main], mainIdx = Math.random() < 0.72 ? 0 : 1, apt = {};
    BB.FIELD_POS.forEach(function (pos) {
      var k = KEY[pos];
      if (pos === main) { apt[pos] = APT[mainIdx]; return; }
      var idx = mainIdx + (NEAR[mk][k] != null ? NEAR[mk][k] : 6) + (Math.floor(Math.random() * 3) - 1);
      if (pos === '捕') idx = Math.max(idx, Math.random() < 0.15 ? 4 : 5); // 捕手は本職でなければまず守れない
      apt[pos] = APT[clamp(idx, 0, 6)];
    });
    if (p.throws === 'L') RIGHT_ONLY.forEach(function (pos) { apt[pos] = 'G'; }); // 左投げは捕手・二塁・三塁・遊撃をやらない
    p.apt = apt;
    return apt;
  };
  BB.aptPenalty = function (letter) { var i = APT.indexOf(letter); return i < 0 ? 30 : [0, 4, 9, 15, 21, 28, 36][i]; };
  BB.aptOf = function (p, pos) { if (pos === '指' || pos === '投') return null; if (!p.apt) BB.genAptitude(p); return p.apt[pos] || 'G'; };
  // その選手がその守備位置をどれだけ守れるか（0〜100）
  BB.posDefScore = function (p, pos) {
    if (pos === '指') return 50;
    if (p.throws === 'L' && RIGHT_ONLY.indexOf(pos) >= 0) return 1;
    var pen = BB.aptPenalty(BB.aptOf(p, pos));
    var base = p.field * 0.55 + p.catch * 0.27 + p.arm * 0.18;
    var tilt = pos === '捕' ? p.arm * 0.12 + p.catch * 0.18 : (pos === '遊' || pos === '二') ? p.field * 0.14 + p.speed * 0.06 : pos === '中' ? p.speed * 0.16 + p.field * 0.04 : (pos === '右' || pos === '左') ? p.arm * 0.10 : 0;
    return Math.max(1, base + tilt * 0.5 - pen);
  };
  // 割り当て問題（ハンガリー法）：cost の合計が最小になる行→列の対応
  BB.bestAssign = function (cost) {
    var n = cost.length, m = cost[0].length, INF = Infinity;
    var u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), link = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (var i = 1; i <= n; i++) {
      link[0] = i; var j0 = 0, minv = new Array(m + 1).fill(INF), used = new Array(m + 1).fill(false);
      do {
        used[j0] = true; var i0 = link[j0], delta = INF, j1 = 0;
        for (var j = 1; j <= m; j++) {
          if (used[j]) continue;
          var cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (var jj = 0; jj <= m; jj++) { if (used[jj]) { u[link[jj]] += delta; v[jj] -= delta; } else minv[jj] -= delta; }
        j0 = j1;
      } while (link[j0] !== 0);
      do { var jb = way[j0]; link[j0] = link[jb]; j0 = jb; } while (j0);
    }
    var out = new Array(n).fill(-1);
    for (var c = 1; c <= m; c++) if (link[c]) out[link[c] - 1] = c - 1;
    return out;
  };

  // 以前の保存データの選手に、体格の個性・上限・適性を付ける（能力は動かさない）
  BB.ensureBody = function (p) {
    if (!p) return p;
    if (!p.ht) BB.genBody(p);
    if (p.hz0 == null) {
      p.phys = clamp(gauss(), -2.6, 2.6); p.bodyV2 = 1;
      p.hz0 = hz(p); p.zW0 = zW(p); p.tilt = null;
      p.bodyOff = {}; KEYS.forEach(function (k) { p.bodyOff[k] = offset(p, k); });
      p.initial = {}; KEYS.forEach(function (k) { p.initial[k] = p[k]; });
      BB.makeCaps(p);
    }
    if (!p.apt) BB.genAptitude(p);
    return p;
  };
})(globalThis.BB = globalThis.BB || {});
