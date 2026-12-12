/* 試合エンジン：打撃判定・走塁・守備（自動）・スコア管理
 * 重要：判定はすべて能力の生の数値で行う（ランク表示は装飾のみ）
 */
(function (BB) {
  'use strict';
  var clamp = BB.clamp, chance = BB.chance, rnd = BB.rnd;

  // ---------- 選手 ----------
  var POS_BIAS = {
    '投': { arm: 14, field: 2, catch: 0, meet: -10, power: -6, speed: -2 },
    '捕': { arm: 8, catch: 12, field: 4, speed: -10, power: 2 },
    '一': { power: 10, catch: 4, field: -6, speed: -6, arm: -6 },
    '二': { field: 8, catch: 6, speed: 4, meet: 4, power: -6, arm: -4 },
    '三': { arm: 8, power: 6, field: 2, catch: 2 },
    '遊': { field: 12, arm: 8, speed: 6, catch: 4, power: -6 },
    '左': { power: 6, meet: 2, field: -4, arm: -2 },
    '中': { speed: 12, field: 8, arm: 2 },
    '右': { arm: 10, power: 4 }
  };

  BB.genPlayer = function (opt) {
    // opt: {grade, pos, base, spread, year, school, used}
    var base = opt.base, sp = opt.spread == null ? 9 : opt.spread;
    var bias = POS_BIAS[opt.pos] || {};
    var p = {
      id: BB.uid(), name: BB.fullName(opt.used), grade: opt.grade, pos: opt.pos,
      bats: BB.weighted([['右', 64], ['左', 31], ['両', opt.fewBoth ? 1.7 / 3 : 1.7]]),   // 両打ちは約2%。チーム創設・新入生だけ、その1/3（約0.7%）
      throws: 'R',
      school: opt.school || '', enrollYear: opt.year - (opt.grade - 1),
      stats: BB.emptyStats(), log: []
    };
    if (opt.pos === '捕' || opt.pos === '二' || opt.pos === '三' || opt.pos === '遊') p.throws = 'R';
    else p.throws = chance(opt.pos === '投' ? 0.3 : 0.2) ? 'L' : 'R'; // 投手は約3割が左腕
    if (p.throws === 'L' && p.bats === '右') p.bats = chance(0.7) ? '左' : '右';
    var off = opt.statOff || {};   // 6能力が同程度の水準になるように、能力ごとに平均をそろえる補正（チーム結成時・新入生）
    BB.STAT_KEYS.forEach(function (k) {
      p[k] = Math.round(clamp(base + (bias[k] || 0) + (off[k] || 0) + BB.gauss() * sp, 8, 99));
    });
    var tr = (p.power - 45) / 18 + 1.6 + BB.gauss() * 0.6;
    p.traj = Math.round(clamp(tr, 1, 4));
    p.spray = Math.round(clamp(BB.gauss() * 0.5, -1, 1) * 100) / 100; // 打球方向の得意（＋引っ張り、−流し）
    p.pit = BB.genPitching(p); // 投手としての能力（球速・制球・球種）
    BB.genBody(p, opt.bodyOpt);
    BB.genAptitude(p);   // 守備位置ごとの適性（A〜G）
    BB.attachBody(p, { rareTall: !!opt.rareTall });    // 体格の能力への影響・伸びやすさ・上限（強奪高校野球と同じ）
    return p;
  };

  // ---------- 身長・体重：強奪高校野球（highbaseball-game/highschool/js/body.js）と同じ確率・分散 ----------
  //   学年の平均（日本の高校男子の平均×1.02）＋守備位置ごとの差＋ばらつき。
  //   身長は高い側の幅4.8cm（6.5%の確率で10.5cm）、低い側の幅4.8cm、下限155cm。体重はBMI（学年の標準＋位置の差＋ばらつき2.0/1.02）から
  var BODY_SCALE = 1.02;
  var JP_HT = { 1: 168.0, 2: 169.8, 3: 170.6, 4: 170.9 }, JP_WT = { 1: 58.2, 2: 61.8, 3: 63.5, 4: 64.0 };
  var HT_UP_SD = 4.8, HT_UP_WIDE_SD = 10.5, HT_UP_WIDE_P = 0.065, HT_DOWN_SD = 4.8, HT_MIN = 155;
  var HT_SHIFT = 0.3989 * ((HT_UP_WIDE_P * HT_UP_WIDE_SD + (1 - HT_UP_WIDE_P) * HT_UP_SD) - HT_DOWN_SD);
  var POS_KEY = { '投': 'P', '捕': 'C', '一': '1B', '二': '2B', '三': '3B', '遊': 'SS', '左': 'LF', '中': 'CF', '右': 'RF', '指': 'DH' };
  var POS_BMI = { C: 1.0, '1B': 1.2, DH: 0.8, '3B': 0.4, SS: -0.5, '2B': -0.4, CF: -0.6, LF: 0.1, RF: 0.3, P: 0.2 };
  var POS_HT = { C: 0.5, '1B': 2.0, DH: 1.0, '3B': 0.8, SS: -1.5, '2B': -1.5, CF: -0.5, LF: 0.4, RF: 0.8, P: 0 };
  function bmiRef(g) { return JP_WT[g] * BODY_SCALE / Math.pow(JP_HT[g] * BODY_SCALE / 100, 2); }
  // 体重（身長−体重＝D）の確率表：2・3年生は、身長から105（2年）・100（3年）を引いたくらいが体重。パワーが低い選手は軽め（最大で110を引いたくらい）、
  //   パワーが高い選手ほど重くなる（パワーが高いのに軽いのは不自然なので）。値は [D, 確率]。実際の体重は、D に±1kg弱のばらつきを足して決める
  BB.WT_TABLE = {
    3: { top: [[94, .15], [96, .30], [98, .30], [100, .20], [102, .05]],
         high: [[96, .15], [98, .25], [100, .35], [102, .20], [104, .05]],
         mid: [[96, .10], [98, .20], [100, .30], [102, .25], [104, .15]],
         low: [[100, .10], [102, .15], [104, .20], [106, .20], [108, .20], [110, .15]] },
    2: { top: [[99, .15], [101, .30], [103, .30], [105, .20], [107, .05]],
         high: [[101, .15], [103, .25], [105, .35], [107, .20], [109, .05]],
         mid: [[101, .10], [103, .20], [105, .30], [107, .25], [109, .15]],
         low: [[105, .15], [107, .20], [108, .20], [110, .30], [111, .15]] }
  };
  function powerBand(pw) { return pw >= 75 ? 'top' : pw >= 60 ? 'high' : pw >= 40 ? 'mid' : 'low'; }
  // 1年生：もとの体重（BMIで決めたもの）のまま。ただしパワーが高い選手は、軽すぎないよう下限をつける（身長−体重が大きくなりすぎない）
  var D_CAP_G1 = { top: 102, high: 106, mid: 110 };
  var BMI_MIN = 16;   // 体重の下限（BMI）。高校の野球部員として自然な範囲に収める
  BB.targetWeight = function (ht, grade, power, curWt) {
    var band = powerBand(power || 50);
    if (grade >= 2) {
      var tab = BB.WT_TABLE[Math.min(3, grade)][band], r = Math.random(), acc = 0, d = tab[tab.length - 1][0];
      for (var i = 0; i < tab.length; i++) { acc += tab[i][1]; if (r < acc) { d = tab[i][0]; break; } }
      return ht - (d + (Math.random() - 0.5) * 1.8);
    }
    var cap = D_CAP_G1[band];
    return cap ? Math.max(curWt, ht - cap) : curWt;
  };
  BB.genBody = function (p, o) {   // o：{ht：平均の身長への加算(cm)、sd：身長のばらつきの倍率}（新入生で使う）
    o = o || {};
    var g = Math.min(3, Math.max(1, p.grade || 1)), key = POS_KEY[p.pos] || 'LF';
    var refH = JP_HT[g] * BODY_SCALE + (key === 'P' ? 2.0 * BODY_SCALE : 0) + (o.ht || 0);
    var zt = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    var ht = Math.max(HT_MIN, refH + (POS_HT[key] || 0) * BODY_SCALE - HT_SHIFT + zt * (o.sd || 1) * (zt > 0 ? (Math.random() < HT_UP_WIDE_P ? HT_UP_WIDE_SD : HT_UP_SD) : HT_DOWN_SD));
    var bmi = bmiRef(g) + (POS_BMI[key] || 0) / BODY_SCALE + BB.gauss() * 2.0 / BODY_SCALE;
    bmi = Math.max(BMI_MIN, bmi);   // ばらつきの裾で極端にやせた体（BMI13〜15）が出ないように
    var r = Math.random();
    var wt0 = bmi * Math.pow(ht / 100, 2);
    p.ht = Math.round(ht * 10) / 10; p.wt = Math.round((g >= 2 ? BB.targetWeight(ht, g, p.power, wt0) : BB.targetWeight(ht, 1, p.power, wt0)) * 10) / 10;
    p.htType = r < 0.25 ? -1 : (r < 0.75 ? 0 : 1); // 早熟・普通・晩成（身長の伸び方）
    return p;
  };
  // 1年の体の変化（強奪高校野球の1→2年、2→3年の平均の伸びと、学年の標準体格の変化に合わせる）
  var HT_GROW = { 1: 2.6 * BODY_SCALE, 2: 1.3 * BODY_SCALE, 3: 0.4 * BODY_SCALE }, HT_TYPE_F = { '-1': 0.5, '0': 1.0, '1': 1.6 };
  BB.growBody = function (p, fromGrade) {
    if (!p.ht) return;
    var g = Math.min(3, Math.max(1, fromGrade)), h0 = p.ht / 100, bmi = p.wt / (h0 * h0);
    var dh = Math.max(0, HT_GROW[g] * (HT_TYPE_F[String(p.htType || 0)] || 1) + BB.gauss() * 0.6);
    var nb = Math.max(BMI_MIN, bmi + (bmiRef(Math.min(4, g + 1)) - bmiRef(g)) + BB.gauss() * 0.5);
    p.ht = Math.round((p.ht + dh) * 10) / 10; var h1 = p.ht / 100;
    var w1 = nb * h1 * h1;
    // 2・3年生に上がるときは、冬の間に増量する（身長−体重の確率表。いまより軽くはならない：減っても2kgまで）
    //   増量は目標との差の6割（平均+3kgほど、多くても+5kg）。もともと軽い選手は、いくらかマシになるだけで軽いまま
    if (g + 1 >= 2) { var gain = BB.targetWeight(p.ht, Math.min(3, g + 1), p.power, w1) - p.wt; if (gain > 0) { gain *= 0.62; if (gain > 4) gain = 4 + (gain - 4) * 0.25; gain = Math.min(5, gain); } else gain = Math.max(gain, -2); w1 = p.wt + gain; }
    p.wt = Math.round(w1 * 10) / 10;
  };
  BB.potLetter = function (v) { return v >= 1.3 ? 'S' : v >= 0.5 ? 'A' : v >= -0.3 ? 'B' : v >= -1.0 ? 'C' : 'D'; };
  BB.POT_MULT = { S: 1.5, A: 1.25, B: 1, C: 0.8, D: 0.6 };
  BB.batScore = function (p) { return p.meet * 0.42 + p.power * 0.38 + p.speed * 0.12 + (p.traj - 2) * 3; };
  BB.defScore = function (p, pos) {
    pos = pos || p.pos;
    if (pos === '投') return p.arm * 0.6 + p.field * 0.2 + p.catch * 0.2;
    if (pos === '捕') return p.arm * 0.45 + p.catch * 0.4 + p.field * 0.15;
    if (pos === '一') return p.catch * 0.5 + p.field * 0.4 + p.arm * 0.1;
    if (pos === '左' || pos === '右' || pos === '中') return p.field * 0.45 + p.arm * 0.3 + p.speed * 0.15 + p.catch * 0.1;
    return p.field * 0.45 + p.catch * 0.3 + p.arm * 0.25;
  };
  BB.overall = function (p) {
    return Math.round(BB.batScore(p) * 0.65 + BB.defScore(p) * 0.35);
  };

  // 守備位置が本職でない場合の守備補正
  function posFactor(player, pos) {
    if (player.pos === pos) return 1;
    var inf = '一二三遊', of = '左中右';
    if (pos === '投' || pos === '捕' || player.pos === '投' || player.pos === '捕') return 0.75;
    if ((inf.indexOf(pos) >= 0 && inf.indexOf(player.pos) >= 0) || (of.indexOf(pos) >= 0 && of.indexOf(player.pos) >= 0)) return 0.92;
    return 0.85;
  }
  BB.posFactor = posFactor;

  // ---------- 打順自動編成 ----------
  // 打順の自動編成（DH制）：投手は打順に入れず、守備の8人＋指名打者の9人
  BB.autoLineup = function (players) {
    var avail = players.filter(function (p) { return p.pos !== '投'; });
    var lineup = [];
    // 打つ9人（守備の8人＋指名打者）と、その守備位置を、チーム全体でいちばん良くなるように決める（ハンガリー法）。
    //   ・守備位置ごとの価値＝その選手の守備力（適性・守備力・捕球・肩力）× 位置の重み（打球の多い遊・二・三・中、肩の要る捕は重く、一・左・右は軽く）
    //   ・全員が打つので、どの選手を入れるかには打力（batScore）も同じ重みで効く。指名打者は打力だけ。控えに回る選手は打力ぶんを失う
    var rows = BB.FIELD_POS.concat(['指']);
    if (avail.length >= rows.length) {
      var POS_W = { '捕': 1.0, '一': 0.75, '二': 1.0, '三': 1.0, '遊': 1.25, '左': 0.8, '中': 1.15, '右': 0.8 };
      var cost = rows.map(function (pos) {
        return avail.map(function (p) {
          var def = pos === '指' ? 0 : BB.posDefScore(p, pos) * POS_W[pos];
          return -(BB.batScore(p) + def);
        });
      });
      var pick = BB.bestAssign(cost);
      rows.forEach(function (pos, i) { var p = avail[pick[i]]; if (p) lineup.push({ pid: p.id, pos: pos }); });
    } else {
      // 人数が足りないとき：守備位置を打力と守備のバランスで順に埋める（ふつうは通らない）
      var left = avail.slice();
      BB.FIELD_POS.forEach(function (pos) { if (!left.length) return; var bi = 0, bv = -1e9; left.forEach(function (p, k) { var v = BB.posDefScore(p, pos) + BB.batScore(p) * 0.5; if (v > bv) { bv = v; bi = k; } }); lineup.push({ pid: left[bi].id, pos: pos }); left.splice(bi, 1); });
      if (left.length) { var dh = left.sort(function (a, b) { return BB.batScore(b) - BB.batScore(a); })[0]; lineup.push({ pid: dh.id, pos: '指' }); }
    }
    return BB.autoOrder(lineup, players);
  };
  BB.autoOrder = function (lineup, players) {
    var by = {}; players.forEach(function (p) { by[p.id] = p; });
    var rest = lineup.slice();
    function take(fn) {
      var bi = 0, bv = -1e9;
      rest.forEach(function (e, i) { var v = fn(by[e.pid]); if (v > bv) { bv = v; bi = i; } });
      return rest.splice(bi, 1)[0];
    }
    var o = [];
    var third = take(function (p) { return BB.batScore(p); });
    var fourth = take(function (p) { return p.power * 0.7 + p.traj * 6 + p.meet * 0.2; });
    var first = take(function (p) { return p.speed * 0.6 + p.meet * 0.4; });
    var fifth = take(function (p) { return p.power * 0.6 + p.meet * 0.3; });
    var second = take(function (p) { return p.meet * 0.7 + p.speed * 0.2; });
    o = [first, second, third, fourth, fifth];
    while (rest.length) o.push(take(function (p) { return BB.batScore(p); }));
    return o;
  };

  // ---------- 守備陣の構築 ----------
  // pitcherId：投手（打順の外）。自軍は投手がいないので、チーム全体の投手力（一定）で投げる
  BB.TEAM_PITCHER_Q = 50;
  BB.buildDefense = function (lineup, byId, pitcherId) {
    var d = { byPos: {} };
    lineup.forEach(function (e) {
      var p = byId[e.pid]; if (!p || e.pos === '指') return;
      // 守備適性の減点（A=0 … G=36）を守備力・捕球・肩力に効かせる
      var pen = BB.aptPenalty(BB.aptOf(p, e.pos)) * (p.throws === 'L' && ['捕', '二', '三', '遊'].indexOf(e.pos) >= 0 ? 1.4 : 1);
      d.byPos[e.pos] = {
        id: p.id, name: p.name,
        arm: Math.max(5, p.arm - pen * 0.3), field: Math.max(5, p.field - pen), catch: Math.max(5, p.catch - pen * 0.6), speed: p.speed
      };
    });
    var pp = pitcherId ? byId[pitcherId] : byId[(lineup.filter(function (e) { return e.pos === '投'; })[0] || {}).pid];
    if (pp && !d.byPos['投']) d.byPos['投'] = { id: pp.id, name: pp.name, arm: pp.arm, field: pp.field, catch: pp.catch, speed: pp.speed };
    if (!d.byPos['投']) d.byPos['投'] = { arm: 50, field: 50, catch: 50, speed: 50, name: '' }; // 投手のいないチーム：投手前の打球は標準的に処理
    // 投手力：肩力を球威として最重視
    d.pitcher = pp || null;
    d.pitcherQ = pp ? BB.pitcherRating(BB.pitOf(pp)) - (pp.pos === '投' ? 0 : 8) : BB.TEAM_PITCHER_Q;
    d.catcherArm = (d.byPos['捕'] || { arm: 40 }).arm;
    var sum = 0, n = 0;
    for (var k in d.byPos) { sum += d.byPos[k].field; n++; }
    d.avgField = n ? sum / n : 50;
    return d;
  };

  // ---------- 打球方向 ----------
  var SPOT = {
    '投': [0, 60], '捕': [0, -6], '一': [72, 82], '二': [36, 132], '三': [-72, 82], '遊': [-38, 132],
    '左': [-122, 208], '中': [0, 252], '右': [122, 208] // 外野は高校野球らしくやや前（本塁から約74〜77m）
  };
  BB.SPOT = SPOT;
  function mirrorPos(pos) { return { '一': '三', '三': '一', '二': '遊', '遊': '二', '左': '右', '右': '左' }[pos] || pos; }
  // pull：打つタイミング（+1=早め＝引っ張り、-1=遅め＝流し打ち）。右打者なら引っ張りは三塁・遊撃・レフト側
  function pickFielder(kind, bats, pull) {
    var w;
    if (kind === 'ground') w = [['三', 24], ['遊', 30], ['二', 22], ['一', 14], ['投', 10]];
    else if (kind === 'line') w = [['左', 18], ['中', 18], ['右', 14], ['三', 14], ['遊', 14], ['二', 14], ['一', 8]];
    else if (kind === 'pop') w = [['三', 22], ['遊', 22], ['二', 22], ['一', 20], ['捕', 14]];
    else w = [['左', 38], ['中', 36], ['右', 26]];
    if (pull) w = w.map(function (x) {
      var side = '三遊左'.indexOf(x[0]) >= 0 ? 1 : ('一二右'.indexOf(x[0]) >= 0 ? -1 : 0);
      var f = side * pull > 0 ? 1 + 2 * Math.abs(pull) : (side * pull < 0 ? Math.max(0.15, 1 - 0.8 * Math.abs(pull)) : 1);
      return [x[0], x[1] * f];
    });
    var pos = BB.weighted(w);
    var lefty = bats === '左' || (bats === '両' && chance(0.6));
    return lefty ? mirrorPos(pos) : pos;
  }
  function jitter(pt, r) { return [pt[0] + (rnd() - 0.5) * r, pt[1] + (rnd() - 0.5) * r]; }
  // フェア地域：本塁から見て一塁線・三塁線（45°）の内側。線上はフェア
  function fairPoint(p) {
    var x = p[0], y = p[1];
    if (y < 4) y = 4;
    var lim = y * 0.94 - 1.5;
    if (Math.abs(x) > lim) x = (x < 0 ? -1 : 1) * Math.max(0, lim);
    return [x, y];
  }
  BB.fairPoint = fairPoint;
  // ファウル地域：線の外側（本塁の後ろも含む）
  // sgn：-1=三塁側、+1=一塁側（省略時はどちらか）。th：本塁から見た角度（0=センター方向、45=ファウルライン、90=真横、180=真後ろ）
  function foulPoint(dMin, dMax, sgn, thMin, thMax) {
    sgn = sgn || (chance(0.5) ? -1 : 1);
    var th = ((thMin != null ? thMin : 52) + rnd() * ((thMax != null ? thMax : 110) - (thMin != null ? thMin : 52))) * Math.PI / 180, d = dMin + rnd() * (dMax - dMin);
    return [sgn * Math.sin(th) * d, Math.cos(th) * d];
  }
  // 打ったファウルの行き先：早すぎ（引っ張り）は引っ張り側、遅すぎ（流し）は流し側のファウルゾーンへ切れていく。
  //   タイミングが合っていて当たりそこね（ボールの上下をこする）は後ろへのファウル（バックネット方向）
  function battedFoul(b, pull, rc, m) {
    if (BB.foulBall && rc && rc.pit) return BB.foulBall({ b: b, pull: pull, tn: rc.tn, pit: rc.pit, dir0: rc.dir0, perfect: !!rc.perfect, side: b.bats === '両' ? (m && BB.battingSide(m) === 'us' ? '左' : '右') : b.bats });
    var pullSide = b.bats === '左' ? 1 : -1; // 右打者の引っ張り＝三塁側
    if (pull == null) pull = (rnd() * 2 - 1);
    if (Math.abs(pull) < 0.25 && chance(0.6)) return { to: [(rnd() - 0.5) * 16, -(6 + rnd() * 8)], arc: 1.4, kind: 'foul', back: true }; // 真上〜後ろ（バックネット）へ
    var side = pull >= 0 ? pullSide : -pullSide, a = Math.min(1, Math.abs(pull));
    // 大きくずれるほどファウルラインから大きく切れる。引っ張りは強く遠く、流しは弱く近い
    return { to: foulPoint(pull >= 0 ? 110 : 70, pull >= 0 ? 220 : 160, side, 48 + 25 * a, 60 + 40 * a), arc: pull >= 0 ? 0.6 : 0.9, kind: 'foul' };
  }
  BB.foulPoint = foulPoint;
  function gapPoint(pos, deep, shallow) {
    var a = { '左': -32, '中': 0, '右': 32, '三': -40, '遊': -14, '二': 14, '一': 40, '投': 0, '捕': 0 }[pos] || 0;
    a += (rnd() - 0.5) * 22;
    var d = deep ? 270 + rnd() * 70 : (shallow ? 140 + rnd() * 45 : 170 + rnd() * 45); // shallow：外野手の前に落ちる。deep：外野の頭を越える
    var r = a * Math.PI / 180;
    return [Math.sin(r) * d, Math.cos(r) * d];
  }
  function hrPoint(pos) {
    var a = { '左': -30, '中': 0, '右': 30 }[pos] || 0;
    a += (rnd() - 0.5) * 20; var r = a * Math.PI / 180, d = 390 + rnd() * 50;
    return [Math.sin(r) * d, Math.cos(r) * d];
  }

  // ---------- 1球の判定 ----------
  // b: 打者, pq: 投手力
  BB.pitchSwing = function (m, b, pq) {
    var zoneP = clamp(0.45 + (m.balls - m.strikes) * 0.035 + (pq - 50) * 0.001, 0.35, 0.62);
    var inZone = chance(zoneP);
    if (inZone) {
      var take = clamp(0.24 - m.strikes * 0.09 - (b.meet - 50) * 0.001, 0.03, 0.3);
      if (chance(take)) return { r: 'called' };
      var contact = clamp(0.84 + (b.meet - 50) * 0.004 - (pq - 50) * 0.0022, 0.5, 0.97);
      if (!chance(contact)) return { r: 'swing' };
      if (chance(clamp(0.40 - (b.meet - 50) * 0.0015, 0.25, 0.5))) return { r: 'foul' };
      return { r: 'inplay', weak: false };
    }
    if (chance(0.012)) return { r: 'hbp' };
    var chase = clamp(0.25 - (b.meet - 50) * 0.003 + m.strikes * 0.09 + (pq - 50) * 0.0025, 0.06, 0.6);
    if (!chance(chase)) return { r: 'ball' };
    var c2 = clamp(0.56 + (b.meet - 50) * 0.004 - (pq - 50) * 0.003, 0.3, 0.85);
    if (!chance(c2)) return { r: 'swing' };
    if (chance(0.52)) return { r: 'foul' };
    return { r: 'inplay', weak: true };
  };

  // 見送り（盗塁時）
  BB.pitchTake = function (m, pq) {
    var zoneP = clamp(0.5 + (m.balls - m.strikes) * 0.03 + (pq - 50) * 0.001, 0.35, 0.65);
    return chance(zoneP) ? { r: 'called' } : { r: 'ball' };
  };

  // ---------- 試合の生成 ----------
  // side情報: { name, players:[...], lineup:[{pid,pos}], isUser }
  BB.createMatch = function (opts) {
    var m = {
      id: BB.uid(), kind: opts.kind, label: opts.label || '', round: opts.round || 0,
      year: opts.year, usHome: opts.usHome != null ? opts.usHome : chance(0.5), noCold: !!opts.noCold,
      us: opts.us, them: opts.them,
      inning: 1, half: 'top', outs: 0, balls: 0, strikes: 0,
      bases: [null, null, null],
      line: { us: [], them: [] }, R: { us: 0, them: 0 }, H: { us: 0, them: 0 }, E: { us: 0, them: 0 },
      order: { us: 0, them: 0 },
      box: {}, dbox: {}, finished: false, winner: null, log: [], paLog: [], stealDone: false
    };
    m.us.lineup.forEach(function (e) {
      m.box[e.pid] = BB.emptyStats(); m.box[e.pid].seq = [];
    });
    m.line.us.push(null); m.line.them.push(null);
    startHalf(m);
    return m;
  };

  function sideOf(m, s) { return m[s]; }
  BB.battingSide = function (m) { return (m.half === 'top') === m.usHome ? 'them' : 'us'; };
  BB.fieldingSide = function (m) { return BB.battingSide(m) === 'us' ? 'them' : 'us'; };
  BB.playerById = function (m, side, pid) {
    var ps = m[side].players;
    for (var i = 0; i < ps.length; i++) if (ps[i].id === pid) return ps[i];
    return null;
  };
  BB.currentBatter = function (m) {
    var s = BB.battingSide(m);
    var e = m[s].lineup[m.order[s] % m[s].lineup.length];
    return BB.playerById(m, s, e.pid);
  };
  BB.nextBatter = function (m, k) {
    var s = BB.battingSide(m);
    var e = m[s].lineup[(m.order[s] + (k || 1)) % m[s].lineup.length];
    return BB.playerById(m, s, e.pid);
  };
  // ---------- 相手投手の継投 ----------
  // 調査したこと：高校野球では、①1週間500球の球数制限（日本高野連・2025年版特別規則）があり、球数が交代の最大の材料。②継投は、走者がいる途中より、
  //   イニングの頭からが定石（途中は流れを変えるので控える。大量失点のときだけ例外）。③夏の甲子園で完投は約3〜5割（2018年46%・2019年29%）、
  //   1試合に平均約2人が投げる。④エースは続投が多い。⑤大量リードのときは温存のために替える。
  //   → 球数（疲れ）・前の回の失点・失点の合計・点差・エースかどうか、で替わる確率を決める。投手は疲れると球速が落ちる（80球を超えると、1球ごとに−0.1km/h）
  BB.oppChange = function (m, mid) {
    if (!m || m.tokkun || m.btest || m.finished || !m.them || BB.battingSide(m) !== 'us') return false;
    var T = m.them, cur = T.pitcher; if (!cur) return false;
    if (!m.oppStarter) { m.oppStarter = cur; m.oppUsed = {}; m.oppUsed[cur] = 1; }
    var rel = (T.relievers || []).filter(function (id) { return !m.oppUsed[id] && id !== cur; });
    if (!rel.length) return false;
    var pl = BB.playerById(m, 'them', cur), isAce = !!(pl && pl.title);
    if (!m.oppLimit) m.oppLimit = clamp(Math.round(102 + BB.gauss() * 12), 80, 130);   // 先発の球数の目安（監督ごとに違う）
    var sta0 = pl ? BB.pitOf(pl).sta : 50;   // スタミナが低い投手ほど、早めに替えられる
    var lim = cur === m.oppStarter ? m.oppLimit + (isAce ? 15 : 0) + (sta0 - 50) * 0.5 : 55 + (T.str >= 52 ? 10 : 0) + (sta0 - 50) * 0.3;
    var pc = (m.oppPC || {})[cur] || 0, pr = (m.oppPR || {})[cur] || 0, inn = m.oppInnRuns || 0, last = m.oppLastInn || 0;
    var lead = m.R.them - m.R.us, p = 0, why = '';
    // スタミナのゲージ（画面表示と同じ式）：残りが少ない（球数が疲れ始めを大きく超えた）投手は、球数の目安にかかわらず替えられやすくする
    var gOn = 50 + 0.6 * sta0, gRem = 1 - pc * (BB.STA_DRAIN || 1) / (gOn * 1.4), gLow = gRem <= 0.05;
    if (!mid) {
      var tired = clamp((pc - (lim - 20)) / 25, 0, 1) * 0.9;
      if (tired > 0) { p += tired; why = '球数がかさんだため'; }
      if (last >= 3) { p += 0.35; why = why || '前の回に大量失点したため'; }
      if (gLow) { p += 0.25; why = why || '疲れが見えたため'; }
      if (pr >= 6 && m.inning >= 4) { p += gLow ? 0.5 : 0.3; why = why || '失点がかさんだため'; }
      if (lead >= 7 && m.inning >= 6) { p += 0.4; why = why || '大量リードで投手を温存するため'; }
      if (m.inning < 3 && !(gLow && pr >= 4)) p *= 0.3;    // 序盤は替えにくい（スタミナ切れで打ち込まれているときは別）
    } else {
      if (pc >= lim + 15) { p = 0.8; why = '球数がかさんだため'; }
      else if (gRem <= 0.05 && inn >= 2) { p = 0.7; why = '疲れが見え、打ち込まれたため'; }
      else if (inn >= 4) { p = 0.5; why = '大量失点で流れを変えるため'; }
      else if (inn >= 3 && pc >= lim - 10) { p = 0.4; why = '打ち込まれたため'; }
    }
    // 次の投手との能力差：差が大きいほど（エースと2番手以降の差が大きいほど）替えにくく、差がほぼないダブルエースのようなチームでは替えやすい
    var nxt = BB.playerById(m, 'them', rel[0]);
    if (pl && nxt) { var gap = BB.pitcherTotal(BB.pitOf(pl)) - BB.pitcherTotal(BB.pitOf(nxt)); p *= clamp(1.5 - gap * 0.03, 0.3, 1.5); }
    if (isAce && gRem > 0.1) p *= 0.6;   // エースは続投が多い（ただしスタミナが尽きたら別）
    // 登板したばかりの救援投手は、すぐには替えない（現実では、少なくとも1イニングは投げさせる）。打たれても続投が基本で、
    //   ごくまれに（約5%）、1人に打たれただけで替えることもある。先発は対象外
    if (cur !== m.oppStarter && pc < 20 && pr < 5) p = (pr >= 2 && pc <= 10) ? Math.max(p * 0.1, 0.05) : p * 0.1;
    if (!chance(clamp(p, 0, 0.95))) return false;
    var next = rel[0], np = BB.playerById(m, 'them', next); if (!np) return false;
    m.oppUsed[next] = 1; T.pitcher = next; m._def = null; m.pitchChangeN = (m.pitchChangeN || 0) + 1;
    m.oppInnRuns = 0; m.oppLastInn = 0;   // 前の投手の失点は、新しい投手の継投の判断に引き継がない
    var pit = BB.pitOf(np);
    m.pchange = { from: cur, to: next, name: np.name, throws: np.throws, v: pit.v, why: why, inning: m.inning, shown: false };
    m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' 投手交代：' + np.name + '（' + why + '）', side: 'them', runs: 0 });
    return true;
  };

  function defense(m) {
    var s = BB.fieldingSide(m);
    if (!m._def) m._def = {};
    if (!m._def[s]) {
      var by = {}; m[s].players.forEach(function (p) { by[p.id] = p; });
      m._def[s] = BB.buildDefense(m[s].lineup, by, m[s].pitcher);
    }
    return m._def[s];
  }
  BB.defense = defense;

  function runnerObj(p) { return { pid: p.id, name: p.name, speed: p.speed }; }

  function startHalf(m) {
    m.outs = 0; m.balls = 0; m.strikes = 0; m.bases = [null, null, null]; m.stealDone = false;
    var s = BB.battingSide(m);
    var idx = m.inning - 1;
    // スコアボード：その回の0はスリーアウトで確定したときに入れる（得点はその時点で入る）
    if (s === 'us' && !m.tokkun && !m.btest) { m.oppLastInn = m.oppInnRuns || 0; m.oppInnRuns = 0; }   // 前の回の失点を覚えておく（継投の判断に使う）
    // タイブレーク（10回以降：無死一・二塁から）
    if (m.inning >= 10) {
      var lu = m[s].lineup, o = m.order[s];
      var p2 = BB.playerById(m, s, lu[(o + 8) % 9].pid);
      var p1 = BB.playerById(m, s, lu[(o + 7) % 9].pid);
      m.bases[1] = runnerObj(p2); m.bases[0] = runnerObj(p1);
      m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' タイブレーク：無死一・二塁から', side: s });
    }
    if (s === 'us') BB.oppChange(m, false);   // イニングの頭（ふつうの継投のタイミング）
  }

  // ---------- 試合終了判定・イニング進行 ----------
  function homeSide(m) { return m.usHome ? 'us' : 'them'; }
  function awaySide(m) { return m.usHome ? 'them' : 'us'; }

  function checkWalkoff(m) {
    if (m.half === 'bottom' && m.inning >= 9 && m.R[homeSide(m)] > m.R[awaySide(m)]) {
      finish(m); return true;
    }
    // 後攻の攻撃中にコールドの点差がついたら、その時点で終了
    if (m.half === 'bottom' && coldNow(m) && m.R[homeSide(m)] > m.R[awaySide(m)]) { m.cold = true; finish(m); return true; }
    return false;
  }

  // コールドゲーム（強奪高校野球と同じ：5回以降10点差、7回以降7点差。全国大会と決勝では行わない）
  BB.COLD = [{ inning: 5, diff: 10 }, { inning: 7, diff: 7 }];
  function coldNow(m) {
    if (m.noCold) return false;
    var diff = Math.abs(m.R.us - m.R.them);
    return BB.COLD.some(function (r) { return m.inning >= r.inning && diff >= r.diff; });
  }
  function endHalf(m) {
    var ev = { type: 'change' };
    var bs = BB.battingSide(m), li = m.inning - 1;
    if (m.line[bs][li] == null) m.line[bs][li] = 0; // スリーアウトでその回の0が確定
    if (m.half === 'top') {
      if (m.inning >= 9 && m.R[homeSide(m)] > m.R[awaySide(m)]) { finish(m); ev.end = true; return ev; }
      // 表を終えて後攻がコールドの点差でリードしていれば終了（先攻のリードなら裏の攻撃を待つ）
      if (coldNow(m) && m.R[homeSide(m)] > m.R[awaySide(m)]) { m.cold = true; finish(m); ev.end = true; ev.cold = true; return ev; }
      m.half = 'bottom';
    } else {
      if (m.inning >= 9 && m.R.us !== m.R.them) { finish(m); ev.end = true; return ev; }
      if (coldNow(m)) { m.cold = true; finish(m); ev.end = true; ev.cold = true; return ev; }
      if (m.inning >= 30) { // 安全装置（実際にはほぼ到達しない）
        m.R[chance(0.5) ? 'us' : 'them'] += 1; finish(m); ev.end = true; return ev;
      }
      m.inning++; m.half = 'top';
      m.line.us.push(null); m.line.them.push(null);
    }
    startHalf(m);
    return ev;
  }

  function finish(m) {
    m.finished = true;
    m.winner = m.R.us > m.R.them ? 'us' : (m.R.us < m.R.them ? 'them' : 'draw');
    // 下位イニングの未実施を 'X' 扱いに
    var hs = homeSide(m);
    var idx = m.inning - 1;
    if (m.half === 'top' || m.line[hs][idx] == null) m.line[hs][idx] = 'X';
  }

  // ---------- 得点 ----------
  function scoreRuns(m, side, runners) {
    if (!runners.length) return;
    m.R[side] += runners.length;
    var idx = m.inning - 1;
    m.line[side][idx] = (m.line[side][idx] || 0) + runners.length;
    if (side === 'us') runners.forEach(function (r) { if (m.box[r.pid]) m.box[r.pid].R++; });
  }

  // ---------- 打席の結果適用 ----------
  // res: {text, short, outsAdd, newBases, scored:[runner], batterOut, stat:{...}, rbi, kind, ball, fielder, hitType}
  function applyPA(m, res) {
    var bs = BB.battingSide(m);
    var batter = BB.currentBatter(m);
    var before = m.bases.slice();
    var outsBefore = m.outs;
    m.outs += res.outsAdd || 0;
    if (bs === 'us' && !m.tokkun && !m.btest && m.them) { var ol = (m.oppLine = m.oppLine || {}), lp = ol[m.them.pitcher] = ol[m.them.pitcher] || { o: 0, H: 0, BB: 0, K: 0 }, ls = res.stat || {}; lp.o += res.outsAdd || 0; if (res.hitType) lp.H++; if (ls.BB || ls.HBP) lp.BB++; if (ls.SO) lp.K++; }   // 相手投手のその試合の投球成績（アウト・被安打・四死球・三振）
    var scored = res.scored || [];
    var counted = scored;
    if (m.outs >= 3 && !res.runsCountOnThirdOut) counted = [];
    // サヨナラ：決勝点が入った時点で試合終了。本塁打以外は、勝ち越しに必要な点数までしか数えない（打者に与えられるのも必要な塁まで）
    if (m.half === 'bottom' && m.inning >= 9 && res.hitType !== 'HR' && counted.length) {
      var need = m.R[awaySide(m)] - m.R[bs] + 1;
      if (need >= 1 && counted.length > need) counted = counted.slice(0, need);
    }
    scoreRuns(m, bs, counted);
    // 三振以外の凡退（バットに当たった）は、飛距離を残す（ミート・パワーの成長に使う。犠打・犠飛は別の成長があるので除く）
    if (bs === 'us' && (res.outsAdd > 0 || res.fc) && res.kind !== 'k' && res.kind !== 'bunt' && !(res.stat && (res.stat.SH || res.stat.SF))) {   // 野選（オールセーフ）も打者にとっては凡打
      var bt = res.ball && res.ball.to, bd = bt ? (Array.isArray(bt) ? Math.hypot(bt[0], bt[1]) : Math.hypot(bt.x || 0, bt.y || 0)) : 0;
      (m.tkOut = m.tkOut || []).push({ pid: batter.id, d: Math.round(bd) });
    }
    // 試合後の成長のための、打席ごとの結果（1打席につき1回だけ記録する）。成長の計算は打席ごとに行い、小数のまま合算する（season.js の applyGrowth）
    if (bs === 'us' && !m.tokkun) {
      var pek = res.hitType ? res.hitType : (res.kind === 'walk' ? 'BB' : (res.stat && res.stat.SH ? 'SH' : (res.stat && res.stat.SF ? 'SF' : ((res.outsAdd > 0 || res.fc) && res.kind !== 'k' && res.kind !== 'bunt' ? 'OUT' : null))));
      if (pek) { var pbt = res.ball && res.ball.to, pbd = pbt ? (Array.isArray(pbt) ? Math.hypot(pbt[0], pbt[1]) : Math.hypot(pbt.x || 0, pbt.y || 0)) : 0; (m.paEv = m.paEv || []).push({ pid: batter.id, k: pek, d: Math.round(pbd) }); }
    }
    if (res.hitType) m.H[bs]++;
    if (res.error) m.E[BB.fieldingSide(m)]++;
    // 打者成績
    var cycleHit = false;
    if (bs === 'us' && m.box[batter.id]) {
      var st = m.box[batter.id];
      st.PA++;
      var s = res.stat || {};
      if (!s.BB && !s.HBP && !s.SH && !s.SF) st.AB++;
      if (res.hitType) {
        st.H++;
        if (res.hitType === '2B') st.D++;
        if (res.hitType === '3B') st.T++;
        if (res.hitType === 'HR') st.HR++;
        // サイクルヒット（試合でも）：1試合で単打・二塁打・三塁打・本塁打をすべて打つ。ボーナスの成長は、試合後に特訓と同じ量で入る
        if (!m.tokkun && !m.cycleBy) m.cycleBy = {};
        if (!m.tokkun && !m.cycleBy[batter.id] && st.H - st.D - st.T - st.HR > 0 && st.D > 0 && st.T > 0 && st.HR > 0) { m.cycleBy[batter.id] = 1; cycleHit = true; }
      }
      ['BB', 'HBP', 'SO', 'SH', 'SF'].forEach(function (k) { if (s[k]) st[k]++; });
      if (!res.noRbi) st.RBI += counted.length;
      st.seq.push(res.short);
      (st.seqR = st.seqR || []).length = st.seq.length - 1; st.seqR.push(res.noRbi ? 0 : counted.length);   // 打席ごとの打点（表示の色分けに使う）
    }
    if (res.ball && res.ball.to && res.ball.kind !== 'foul') res.ball.to = fairPoint(res.ball.to);
    var ev = {
      type: 'play', side: bs, text: res.text, short: res.short, kind: res.kind || 'none', ball: res.ball || null,
      fielder: res.fielder || null, hitType: res.hitType || null, basesBefore: before,
      basesAfter: (m.outs >= 3 ? [null, null, null] : res.newBases.slice()), batter: { id: batter.id, name: batter.name },
      outsBefore: outsBefore, outsAfter: Math.min(3, m.outs), runs: counted.length,
      scored: counted.map(function (r) { return r.pid; }), outRunners: res.outRunners || [],
      batterTo: res.batterTo, hr: res.hitType === 'HR', inning: m.inning, half: m.half,
      outsAdd: res.outsAdd || 0, score: { us: m.R.us, them: m.R.them }, bunt: !!res.bunt, safeBunt: !!res.safeBunt, safeAll: !!res.safeAll, safety: !!res.safety, infield: !!res.infield, fc: !!res.fc, error: !!res.error, bb: res.bb || null
    };
    if (cycleHit) ev.cycle = true;
    if (m.outs < 3) m.bases = res.newBases;
    m.balls = 0; m.strikes = 0; m.stealDone = false;
    if (m.tokkun) {
      // 特訓：走者は置かない。アウトになるまで同じ打者が打ち続け、アウトで次の打者へ。全員が終わったら終了
      m.bases = [null, null, null]; m.outs = 0;
      if ((res.outsAdd || 0) > 0 && !m.btest) m.order[bs]++; // 打席数の上限はなし（アウトになるまで打ち続ける）。打撃テストはアウトでも同じ打者のまま
      ev.outsAfter = ev.outsBefore; ev.basesAfter = [null, null, null];
      // サイクルヒット：単打・二塁打・三塁打・本塁打を1回の特訓で全部打つ
      if (res.hitType) {
        m.tkHit = m.tkHit || {}; m.tkHit[res.hitType] = 1;
        if (!m.tkCycle && m.tkHit['1B'] && m.tkHit['2B'] && m.tkHit['3B'] && m.tkHit.HR) { m.tkCycle = batter.id; ev.cycle = true; }
      }
      // 特訓の結果欄：出塁・安打だけを選手ごとに書いていく（凡退は書かない）
      if (!(res.outsAdd > 0)) {
        m.tkLog = m.tkLog || {}; (m.tkLog[batter.id] = m.tkLog[batter.id] || []).push(res.hitType === 'HR' ? '本塁打' : res.hitType === '3B' ? '三塁打' : res.hitType === '2B' ? '二塁打' : res.hitType ? '単打' : res.kind === 'walk' ? (res.short === '死球' ? '死球' : '四球') : '失策で出塁');
      }
      m.log.push({ t: '特訓 ' + batter.name + '：' + res.text, side: bs, runs: 0 });
      m.paLog.push({ side: bs, pid: batter.id, short: res.short, runs: 0, inning: m.inning });
      if (!m.btest && m.order[bs] >= m[bs].lineup.length) { finish(m); ev.end = true; }
      return ev;
    }
    m.order[bs]++;
    m.log.push({ t: (m.inning + '回' + (m.half === 'top' ? '表' : '裏')) + ' ' + batter.name + '：' + res.text + (counted.length ? '（' + counted.length + '点）' : ''), side: bs, runs: counted.length });
    m.paLog.push({ side: bs, pid: batter.id, short: res.short, runs: counted.length, inning: m.inning });
    if (bs === 'us' && !m.tokkun && !m.btest && m.them) { var rpid = m.them.pitcher; m.oppPR = m.oppPR || {}; m.oppPR[rpid] = (m.oppPR[rpid] || 0) + counted.length; m.oppInnRuns = (m.oppInnRuns || 0) + counted.length; }   // 相手投手の失点
    if (checkWalkoff(m)) { ev.end = true; if (m.cold) ev.cold = true; else ev.walkoff = true; return ev; }
    if (m.outs >= 3) { var ch = endHalf(m); ev.change = true; if (ch.end) ev.end = true; }
    else if (bs === 'us') BB.oppChange(m, true);   // イニング途中の継投（大量失点など）
    return ev;
  }

  // ---------- 打球の結果判定 ----------
  function fieldName(pos) { return BB.POS_KATA[pos]; }
  var DIR = { '左': 'レフト', '中': 'センター', '右': 'ライト', '三': 'サード', '遊': 'ショート', '二': 'セカンド', '一': 'ファースト', '投': 'ピッチャー', '捕': 'キャッチャー' };
  var DIR1 = { '左': '左', '中': '中', '右': '右', '三': '三', '遊': '遊', '二': '二', '一': '一', '投': '投', '捕': '捕' };

  function inPlay(m, b, weak, perfect, pull, boost, rc) {
    boost = boost || 0;
    var d = defense(m), pq = d.pitcherQ;
    var K = BB.battingSide(m) === 'us' ? BB.BAL : BB.BAL_OPP; // 打球の式：こちらの打者は調整後、相手校は以前のまま
    var side = b.bats === '両' ? (BB.battingSide(m) === 'us' ? '左' : '右') : b.bats;
    var oppF = 1; // 相手校の打撃だけに掛ける補正（ヒット・本塁打の出やすさ）
    if (K === BB.BAL_OPP) { var ir = m.line.them[m.inning - 1]; ir = typeof ir === 'number' ? ir : 0; oppF = K.hitMul * BB.oppStrF(m.them && m.them.str, m.kind) * (1 - K.bigInn * Math.min(3, Math.max(0, ir - 1))); }
    var tn = rc && rc.tn != null ? rc.tn : -(pull || 0), pit = rc && rc.pit || null;
    var pullX = rc && rc.opt != null ? (rc.opt - 0.5) : pull;   // 二塁打などの出やすさ：最適なタイミングに近いほど長打が出やすい（相手校の打撃は従来どおり）
    // 打球の種類：弾道・ミートで決めた割合（従来どおり）を、投球の高さ（高め＝フライ・ライナー、低め＝ゴロ）と、
    //   タイミング（遅い＝ゴロ・詰まり、早い＝フライ寄り）で連続的に傾ける。傾きは平均では打ち消し合い、全体の割合は変えない
    var zyc = 0;   // 投球の高さ（高め・低め）の概念はない：ストライクゾーンは画面上の平面だけ。打球の種類には影響しない
    var gb = [0.60, 0.46, 0.32, 0.19][b.traj - 1] * 0.95;   // 弾道1は転がしやすく、弾道4は打ち上げやすい（差を大きく）   // 高さの概念をなくした分、全体の割合を元に戻す
    var ln = clamp(0.12 + (b.meet - 50) * 0.001, 0.08, 0.17);  // ライナーは少なめ、その分外野へのフライを多く
    if (weak) { gb += 0.12; ln -= 0.05; }
    var wg = gb * Math.exp(-0.30 * zyc) * (1 + 0.18 * Math.max(0, tn)), wl = ln * Math.exp(0.08 * zyc), wf = Math.max(0.05, 1 - gb - ln) * Math.exp(0.30 * zyc) * (1 + 0.12 * Math.max(0, -tn));
    if (rc && rc.fairPull) { wg = 0.40; wl = 0.28; wf = 0.32; }   // 早めに引っ張ったフェア：強いゴロ・ライナー・フライ（ポップにはしない）
    var r = rnd() * (wg + wl + wf), kind;
    if (r < wg) kind = 'ground';
    else if (r < wg + wl) kind = 'line';
    else kind = (!(rc && rc.fairPull) && chance((weak ? 0.3 : clamp(0.14 - (b.power - 50) * 0.002, 0.05, 0.22)) * 1.15)) ? 'pop' : 'fly';
    var bb = BB.makeBall({ us: K === BB.BAL, kind: kind, b: b, weak: weak, perfect: perfect, pull: pull, boost: boost, tn: tn, pit: pit, side: side, fairPull: !!(rc && rc.fairPull) });
    kind = bb.kind;
    var geo = BB.ballGeo(bb, d), pos = geo.pos;
    if (BB._calib) BB._calib(kind, geo, bb);
    var f = d.byPos[pos] || { arm: 40, field: 40, catch: 40, name: '' };
    var bases = m.bases, outs = m.outs;

    // 本塁打：従来の確率に、打球が深いほど出やすい補正（平均では1）を掛ける
    if (kind === 'fly') {
      var pHR = clamp(K.hrBase + (BB.effPower(b.power) - 50) * K.hrPow + (b.traj - 2) * 0.038 - (pq - 50) * 0.0015 * K.pqF, K.hrMin, 0.55);
      if (weak) pHR *= 0.3;
      if (perfect) pHR = Math.min(0.7, pHR * 1.3);
      // 引っ張った打球はよく飛ぶ（本塁打が出やすい）、流した打球は飛びにくい
      if (rc && rc.opt != null) pHR *= (0.85 + 0.6 * Math.max(rc.opt, 0.3 * clamp(rc.opt / 0.45, 0, 1))) * (1 + 0.5 * (rc.earlyIn || 0));   // 最適に近い範囲は、少しずれても同じようによく飛ぶ（なだらかな山の頂上を広く）   // 最適なタイミングで捉えるほど、本塁打になりやすい（コースの方向・どの方向でも同じ）
      else if (pull) pHR *= pull > 0 ? 1 + 0.6 * pull : 1 + 0.3 * pull; // 相手校の打撃：従来どおり
      pHR *= Math.max(0.3, 1 + 0.6 * boost);
      pHR *= clamp(0.55 + 0.45 * bb.D / BB.FLY_DMEAN, 0.4, 1.7);
      pHR *= oppF * (K === BB.BAL_OPP ? K.hrMul : 1);
      if (rc && rc.fairPull) pHR *= 0.45;   // 早めに引っ張ったフェアからの本塁打は、低確率に
      if (chance(pHR)) {
        var hb = BB.makeBall({ us: K === BB.BAL, kind: 'fly', b: b, weak: false, perfect: perfect, pull: pull, boost: boost, tn: tn, pit: pit, side: side, hr: true, fairPull: !!(rc && rc.fairPull) });
        var hpos = hb.dir < -13 ? '左' : (hb.dir > 13 ? '右' : '中');
        var hrr = homeRun(m, b, hpos); BB.shapeBall(hrr, hb, hpos, false, d); return hrr;
      }
    }
    // エラー判定（アウトになりうる打球）
    var pHit;
    var gPlan = null, inf = kind === 'ground' && '三遊二一投'.indexOf(pos) >= 0, pI = inf ? BB.infieldHitProb(b.speed, bb, geo, pos, f) : 0; // ゴロの内野安打（走力で決まる確率×打球の状況）
    if (kind === 'ground') {
      // 内野の間を抜けるゴロのヒット（強い打球ほど抜けやすい）
      pHit = K.gBase + ((K === BB.BAL ? BB.effMeet(b.meet) : b.meet) - 50) * K.gMeet - (f.field - 50 - BB.DEF_SHIFT) * 0.004 - (pq - 50) * 0.0008 * K.pqF; // 内野を抜けるかどうかは打球と守備だけで決まる（走力は関係しない。走力は、内野手が捕ったゴロの内野安打の判定で効く）
    } else if (kind === 'line') {
      pHit = K.lBase + ((K === BB.BAL ? BB.effMeet(b.meet) : b.meet) - 50) * K.lMeet + ((K === BB.BAL ? BB.effPower(b.power) : b.power) - 50) * K.lPow - (f.field - 50 - BB.DEF_SHIFT) * 0.0032 - (pq - 50) * 0.001 * K.pqF;
    } else if (kind === 'fly') {
      pHit = K.fBase + (b.power - 50) * K.fPow - (f.field - 50 - BB.DEF_SHIFT) * 0.0032 - (f.speed - 50 - BB.DEF_SHIFT) * 0.0016; // 外野の前に落ちるヒットを含む
    } else pHit = 0.01;
    pHit += 0.05 * boost; // コース・得意な方向と合った打球はヒットになりやすい
    if (weak) pHit *= 0.6;
    if (perfect) pHit += 0.05;
    // 守備との位置関係：野手の正面・届く範囲ならアウトに、野手のいない所（間・頭上・手前）ならヒットになりやすい（平均は従来どおり）
    if (kind !== 'pop') pHit *= 0.12 + 0.88 * geo.g / BB.GMEAN[kind]; // 野手の正面・届く範囲（g≈0）ならほぼアウト、間や頭上（g≈1）ならヒットになりやすい。gの平均では1倍
    if (rc && rc.opt != null) { if (kind !== 'pop') pHit *= (0.94 + 0.12 * Math.max(rc.opt, 0.3 * clamp(rc.opt / 0.45, 0, 1))) * (1 + 0.55 * (rc.earlyIn || 0)); }   // 最適なタイミングで捉えた打球ほど、ヒットになりやすい
    else if (pull > 0 && kind !== 'pop') pHit *= 1 + 0.12 * Math.min(1, pull);   // 相手校の打撃：従来どおり
    if (rc && rc.fairPull) pHit *= 1.45;   // 早めに引っ張った良い当たり：ヒットになりやすい（ただし必ずではない）
    if ((kind === 'fly' || kind === 'line') && K === BB.BAL) {   // 芯で捉えた鋭い打球は、野手の正面（レフト方向など）に飛んでも、ヒットになりやすい（左中間などの野手の間だけが有利にならないように）
      var qb = clamp((bb.q - 0.75) / 0.15, 0, 1);
      pHit = clamp(pHit, 0, 0.88); pHit += ((kind === 'line' ? BB.GOOD_HIT_P_LINE : BB.GOOD_HIT_P) - pHit) * BB.GOOD_HIT_W * qb;   // 野手の正面なら上へ、野手の間なら下へ寄せる（平均は変えない）
    }
    if (kind === 'fly') pHit *= 0.92; else if (kind === 'ground') pHit *= 0.97;   // 高さの概念をなくした分（フライの落ち方が変わり、ヒットが増えた）を戻す
    pHit = clamp(pHit * oppF, 0.005, 0.88);
    if (kind === 'pop') pHit = 0;   // 内野に上がったポップフライは、内野手が追えるのでヒットにしない（外野手が追ってヒットになる不自然な打球をなくす）
    if (inf) {
      // 内野へのゴロ：① 内野を抜けるかどうかは打球だけで決める（走力は関係しない）。
      //   ② 抜けずに内野手が捕ったゴロだけ、走力・打球の状況・守備で内野安打（セーフ）になるかを決める。内野安打のぶんはヒットに上乗せ（足が速いほど打率が上がる）
      //   内野手が捕ったゴロのうち内野安打（セーフ）になる割合が pI（走力の基本確率×打球の状況：捕るまでの時間・投げる塁までの距離）
      var pThru = clamp(pHit * BB.INF_THRU_F, 0, 0.95), qI = clamp(pI, 0, 0.95);
      if (chance(pThru)) pHit = 1;
      else {
        // 内野手が捕ったゴロ：フォースの走者がいれば、先の走者（その走者の走力・リード）と一塁（打者の走力）のうち、アウトにしやすい方へ投げる
        //   フォースの塁が複数あれば、いちばんアウトにしやすい塁を選ぶ
        var fr = forcedRunners(m), lf = null, sF = 1;
        fr.forEach(function (x) { var p = clamp(BB.forceSafeProb(x.r.speed, bb, geo, pos, f, x.to, m.hitRun), 0, 0.95); if (p < sF) { sF = p; lf = x; } });
        var toForce = !!lf && sF <= qI + BB.FORCE_PREF;
        if (toForce && chance(sF)) { var fc = fcAllSafe(m, b, pos, lf.to); BB.shapeBall(fc, bb, pos, true, d); fc.text = BB.describeText(fc.text, bb, true); return fc; }
        if (!toForce && chance(qI)) { var ih = baseHit(m, b, kind, pos, f, false, pullX, bb); ih.infield = true; BB.shapeBall(ih, bb, pos, true, d); ih.text = BB.describeText(ih.text, bb, true); return ih; }
        gPlan = fr.length ? (toForce ? { t: 'force', to: lf.to, idx: lf.idx } : { t: 'first' }) : null;   // 先の走者をアウトにした（このあと併殺を狙うかは groundOut で）／一塁へ投げて打者アウト
        pHit = 0;
      }
    }

    if (chance(pHit)) { var hres = baseHit(m, b, kind, pos, f, true, pullX, bb); BB.shapeBall(hres, bb, hres.fielder || pos, false, d); hres.text = BB.describeText(hres.text, bb, true); return hres; }

    // アウト性の打球 → エラーの可能性（捕球・守備力・肩力）
    var pErr = 0.022 + (50 - f.catch) * 0.0011 + (50 - f.field) * 0.0012;
    if (kind === 'ground') pErr += (50 - f.arm) * 0.0006;
    if (kind === 'pop') pErr *= 0.4;
    pErr = clamp(pErr, 0.004, 0.13);
    var usField = BB.fieldingSide(m) === 'us' && f.id;
    if (chance(pErr)) {
      // インフィールドフライ：無死・一死で走者一・二塁か満塁のとき、内野フライは落球しても打者はアウト
      if (kind === 'pop' && outs < 2 && bases[0] && bases[1]) { var ifr = popOut(m, b, pos); BB.shapeBall(ifr, bb, pos, true, d); return ifr; }
      if (usField) dboxOf(m, f.id).E++;
      var er = reachOnError(m, b, kind, pos, f, bb); BB.shapeBall(er, bb, pos, true, d); return er;
    }
    var good = false;
    if (usField) { var db = dboxOf(m, f.id); db.PO++; if (pHit >= 0.3 && chance(0.6)) { db.GP++; good = true; } }
    var res;
    if (kind === 'ground') res = groundOut(m, b, pos, f, weak, bb, gPlan);
    else if (kind === 'line') res = lineOut(m, b, pos, f);
    else if (kind === 'pop') res = popOut(m, b, pos);
    else res = flyOut(m, b, pos, f, bb);
    BB.shapeBall(res, bb, pos, true, d);
    res.text = BB.describeText(res.text, bb, true);
    if (good) { res.text = DIR[pos] + 'の好守備! ' + res.text; res.goodPlay = true; }
    return res;
  }

  // パワーが低い選手は、打球が飛ばない：50未満は、差を1.5倍にして飛距離・打球速度・本塁打に効かせる（パワー50以上は従来どおり）。低い選手と高い選手の差を大きくする
  BB.POWER_LOW_K = 1.5;
  BB.MEET_LOW_K = 1.6;   // ミートが50未満のとき、差を広げて数える（低い選手が打ちやすすぎないように。難易度調整）
  BB.effMeet = function (p) { return p >= 50 ? p : 50 - (50 - p) * BB.MEET_LOW_K; };
  BB.effPower = function (p) { return p >= 50 ? p : 50 - (50 - p) * BB.POWER_LOW_K; };
  // パワーが高いほど遠くへ飛ぶ（50で基準、100で約2.5割遠く、20で約1.4割手前）。引っ張りは遠く、流しは手前。ヒットにも同じように効く
  function distScale(res, b, kind, pull, boost, K) {
    if (!res || !res.ball || !(kind === 'fly' || kind === 'line')) return;
    var fk = clamp(1 + (BB.effPower(b.power) - 50) * K.distPow, 0.6, 1.4) * (pull ? 1 + (pull > 0 ? 0.10 : 0.04) * pull : 1) * (1 + 0.06 * boost);
    var nt = [res.ball.to[0] * fk, res.ball.to[1] * fk], nd = Math.hypot(nt[0], nt[1]);
    if (nd > 360) { nt = [nt[0] * 360 / nd, nt[1] * 360 / nd]; } // フェンス手前まで
    res.ball.to = nt;
  }
  function dboxOf(m, id) { if (!m.dbox) m.dbox = {}; if (!m.dbox[id]) m.dbox[id] = { PO: 0, GP: 0, E: 0, CSK: 0 }; return m.dbox[id]; }
  BB.dboxOf = dboxOf;
  function homeRun(m, b, pos) {
    var scored = m.bases.filter(Boolean);
    var batR = runnerObj(b);
    scored.push(batR);
    var n = scored.length;
    var name = n === 4 ? '満塁ホームラン!!' : (n === 1 ? 'ソロホームラン!' : (n === 2 ? '2ランホームラン!' : '3ランホームラン!'));
    var where = { '左': 'レフトスタンドへ', '中': 'バックスクリーンへ', '右': 'ライトスタンドへ' }[pos] || '';
    return {
      text: where + name, short: DIR1[pos] + '本', kind: 'hr', hitType: 'HR', ball: { to: hrPoint(pos), arc: 1.4, kind: 'fly' },
      newBases: [null, null, null], scored: scored, outsAdd: 0, batterTo: 4, fielder: pos
    };
  }

  function baseHit(m, b, kind, pos, f, through, pull, bb) {
    pull = pull || 0;
    var outs = m.outs, bs = m.bases;
    var isOF = '左中右'.indexOf(pos) >= 0;
    // ライナー・フライのヒットは内野の頭を越えて外野へ（内野安打にはしない）
    var dirPos = bb ? (bb.dir < -14 ? '左' : (bb.dir > 14 ? '右' : '中')) : null; // 打球の方向から、どの外野に落ちるか
    if (!isOF && kind !== 'ground' && dirPos) { pos = dirPos; isOF = true; }
    else if (!isOF && kind !== 'ground') { pos = { '三': '左', '遊': chance(0.5) ? '左' : '中', '二': chance(0.5) ? '中' : '右', '一': '右', '投': '中', '捕': '中' }[pos] || '中'; isOF = true; }
    var hitType = '1B';
    if (kind === 'line' || kind === 'fly') {
      var pTriple = 0.025;
      var pDouble = clamp(0.20 + (b.power - 50) * (BB.battingSide(m) === 'us' ? BB.BAL : BB.BAL_OPP).dblPow + (b.speed - 50) * 0.002 - (f.field - 50) * 0.002 + 0.12 * pull, 0.04, 0.55); // 引っ張りは長打になりやすい
      if (kind === 'fly') { pDouble += 0.02; pTriple += 0.01; }
      // 長打（二塁打）のうち、足が速いほど三塁まで行ける（走力30で約0、50で約1割、80で約25%、100で約35%）
      // 打球が深いほど長打になりやすい（平均では1）。浅い打球は単打、フェンス際の深い打球は長打
      var dF = bb ? clamp(0.65 + 0.65 * (bb.D - 170) / 160, 0.3, 1.5) : 1, xr = rnd();
      var rch = bb ? BB.hitReach(bb) : 0; // 落ちたあとの転がりまで含めた到達距離（フェンスまで届くか）
      var ofSp = BB.SPOT[pos] || [0, 252], nearOF = null, nearD = 1e9;
      if (bb && bb.L) ['左', '中', '右'].forEach(function (q) { var sp = BB.SPOT[q], dd = Math.hypot(bb.L[0] - sp[0], bb.L[1] - sp[1]); if (dd < nearD) { nearD = dd; nearOF = q; } });
      if (nearOF) { ofSp = BB.SPOT[nearOF]; }   // 落下点にいちばん近い外野手（右中間なら、中堅か右翼のうち近いほう）
      var overHead = !!bb && bb.D >= Math.hypot(ofSp[0], ofSp[1]) + 6;   // 外野手の頭を越えた（その外野手の定位置より深く落ちる）
      var inGap = !!bb && nearOF && bb.D >= Math.hypot(ofSp[0], ofSp[1]) - 6 && nearD >= 48;   // 外野手と外野手の間（左中間・右中間）で、外野手の定位置の深さまで届いた打球（定位置より手前なら、これまでどおり単打が多い）
      var ofDep = Math.hypot(ofSp[0], ofSp[1]), frontOF = !!bb && !overHead && !inGap && bb.D < ofDep - 5 && rch < 316;   // 外野手の前に落ちた打球
      var isX = frontOF ? chance(clamp((b.speed - 62) * 0.004, 0, 0.1))   // 外野の前のヒットは基本的に単打。よほど足の速い打者だけ、低い確率で二塁打
        : bb && bb.D < 172 ? false : (bb && (bb.D >= 290 || rch >= 300 || overHead || inGap) ? true : xr < (pTriple + pDouble) * dF * 0.56 * (bb && bb.fairPull ? 1.5 : 1));
      if (isX) hitType = rnd() < clamp(0.1 + (b.speed - 50) * 0.005 - (f.arm - 50) * 0.002 + (bb && (bb.D >= 290 || rch >= 300) ? 0.08 : 0), 0.01, 0.4) ? '3B' : '2B';
    } else if (kind === 'ground') {
      // 内野手と内野手の間（一二塁間・二遊間・三遊間。打球方向は三塁手・一塁手の守備位置の角度＝約41度より内側）を抜けたゴロは必ず単打。
      // 二塁打（まれに三塁打）になるのは、三塁線・一塁線ぎわ（約41度より外側）を抜けて、フェンス近くまで転がったときだけ
      var lineHug = !!bb && Math.abs(bb.dir) >= 41;
      if (through && lineHug && (bb.D >= 280 || BB.hitReach(bb) >= 316)) { hitType = chance(clamp(0.08 + (b.speed - 50) * 0.004, 0.02, 0.3)) ? '3B' : '2B'; if (!isOF) { pos = dirPos || pos; isOF = '左中右'.indexOf(pos) >= 0; } }
      else if (through && lineHug && (pos === '三' || pos === '一') && chance(0.06 + (b.power - 50) * 0.001)) { hitType = '2B'; pos = pos === '三' ? '左' : '右'; isOF = true; }
      else if (through) { pos = dirPos || ({ '三': '左', '遊': chance(0.5) ? '左' : '中', '二': chance(0.5) ? '中' : '右', '一': '右', '投': '中' }[pos] || pos); isOF = true; } // 内野を抜けて外野へ（打球の方向で、左・中・右のどこへ抜けたか）
    }
    var ofArm = isOF ? f.arm : 50;
    var shallowLine = chance(0.6); // ライナーの単打も多くは外野手の前に落ちる
    var scored = [], nb = [null, null, null], outRunners = [];
    var batR = runnerObj(b);
    var two = outs === 2 ? 0.25 : 0;
    var text, short;
    if (hitType === '3B') {
      bs.forEach(function (r) { if (r) scored.push(r); });
      nb = [null, null, batR];
      text = (pos === '左' ? 'レフト' : pos === '右' ? 'ライト' : 'センター') + 'オーバーのタイムリースリーベース!';
      if (!scored.length) text = (pos === '左' ? '左中間' : pos === '右' ? '右中間' : 'センター') + 'を破るスリーベースヒット!';
      short = DIR1[pos] + '3';
    } else if (hitType === '2B') {
      if (bs[2]) scored.push(bs[2]);
      if (bs[1]) scored.push(bs[1]);
      if (bs[0]) {
        var p1 = clamp(0.34 + (bs[0].speed - 50) * 0.014 - (ofArm - 50) * 0.006 + two + (m.hitRun ? 0.3 : 0), 0.03, 0.97); // 一塁走者が二塁打で生還（走力しだい）
        if (chance(p1)) scored.push(bs[0]); else nb[2] = bs[0];
      }
      nb[1] = batR;
      var gap = pos === '左' ? (chance(0.5) ? '左中間' : 'レフト線') : pos === '右' ? (chance(0.5) ? '右中間' : 'ライト線') : (chance(0.5) ? '左中間' : '右中間');
      text = gap + 'を破る' + (scored.length ? 'タイムリーツーベース!' : 'ツーベースヒット!');
      short = DIR1[pos] + '2';
    } else {
      // 単打
      if (bs[2]) scored.push(bs[2]);
      if (bs[1]) {
        var p2 = isOF ? clamp(0.45 + (bs[1].speed - 50) * 0.014 - (ofArm - 50) * 0.007 + two + (m.hitRun ? 0.2 : 0), 0.04, 0.97) : 0; // 二塁走者が単打で本塁へ突入する確率（走力しだい）
        // 本塁タッチアウトは従来の半分にし、減った分は三塁ストップと本塁生還に半々で回す
        var qOut = isOF ? clamp(0.07 + (ofArm - bs[1].speed) * 0.002, 0.01, 0.2) : 0;
        var pOut2 = p2 * qOut * 0.5, pScore2 = p2 * (1 - qOut) + p2 * qOut * 0.25, rr = rnd();
        if (rr < pOut2) outRunners.push(bs[1]);
        else if (rr < pOut2 + pScore2) scored.push(bs[1]);
        else nb[2] = bs[1];
      }
      if (bs[0]) {
        var p3 = isOF && !nb[2] ? clamp(0.26 + (bs[0].speed - 50) * 0.011 - (ofArm - 50) * 0.005 + (pos === '右' ? 0.12 : 0) + (m.hitRun ? 0.35 : 0), 0.02, 0.92) : 0;
        if (chance(p3)) nb[2] = bs[0]; else nb[1] = bs[0];
      }
      nb[0] = batR;
      if (isOF) {
        text = DIR[pos] + '前' + (scored.length ? 'タイムリーヒット!' : 'ヒット');
        if (kind === 'line' && shallowLine && !(bb && bb.D >= 230)) text = DIR[pos] + '前に落ちる' + (scored.length ? 'タイムリーヒット!' : 'ヒット');
        else if (kind === 'line' && chance(0.3)) text = DIR[pos] + 'へ痛烈なライナー、' + (scored.length ? 'タイムリーヒット!' : 'ヒット!');
        if (kind === 'fly') text = DIR[pos] + (bb && bb.D >= 250 ? 'の深いところに落ちる' : (bb && bb.D >= 190 ? 'の前に落ちる' : 'の前にポトリと落ちる')) + (scored.length ? 'タイムリーヒット!' : 'ヒット!');
      } else {
        text = DIR[pos] + 'への内野安打' + (scored.length ? '、ランナー生還!' : '');
      }
      short = DIR1[pos] + '安';
    }
    var res = {
      text: text, short: short, kind: kind, hitType: hitType, fielder: pos,
      ball: { to: isOF ? gapPoint(pos, hitType !== '1B', hitType === '1B' && (kind === 'fly' || (kind === 'line' && shallowLine))) : jitter(SPOT[pos], 30), arc: kind === 'ground' ? 0 : (kind === 'line' ? 0.4 : 1), kind: kind, hit: true },
      newBases: nb, scored: scored, outsAdd: outRunners.length, outRunners: outRunners.map(function (r) { return r.pid; }), batterTo: hitType === '1B' ? 1 : hitType === '2B' ? 2 : 3,
      runsCountOnThirdOut: true
    };
    if (outRunners.length) res.text += '　しかし二塁走者は本塁タッチアウト!';
    return res;
  }

  function reachOnError(m, b, kind, pos, f, bb) {
    var bs = m.bases, scored = [], nb = [null, null, null];
    var batR = runnerObj(b);
    // ツーアウトでは走者は打球と同時にスタートを切っているので、エラーがあるとかなり進む（特にフライ）。外野手のエラーも、走者は多めに進む
    var twoOut = m.outs === 2, air = kind !== 'ground', oF = '左中右'.indexOf(pos) >= 0;
    if (bs[2]) scored.push(bs[2]);
    if (bs[1]) {
      var p2 = 0.5 + (bs[1].speed - 50) * 0.006;
      if (twoOut) p2 = (air ? 0.9 : 0.75) + (bs[1].speed - 50) * 0.003;
      if (oF) p2 += 0.2;
      if (chance(clamp(p2, 0.05, 0.98))) scored.push(bs[1]); else nb[2] = bs[1];
    }
    if (bs[0]) {
      var p1 = 0.4 + (twoOut ? (air ? 0.35 : 0.2) : 0) + (oF ? 0.2 : 0), pH = (twoOut && air ? 0.22 : 0) + (oF ? 0.12 : 0) + (bs[0].speed - 50) * 0.004;
      if ((twoOut || oF) && chance(clamp(pH, 0, 0.6))) scored.push(bs[0]);   // 一塁走者が一気に生還
      else if (!nb[2] && chance(clamp(p1, 0, 0.97))) nb[2] = bs[0]; else nb[1] = bs[0];
    }
    var bad = kind === 'ground' && chance(0.4 + (50 - f.arm) * 0.006) ? '悪送球' : 'エラー';
    var batTo = 1;
    var want = 0; // 打者走者が行ける塁（0＝一塁、1＝二塁、2＝三塁）
    if (oF && air) {
      // 外野フライのエラー（特に高いフライ）：打者走者はほとんど二塁まで進み、場合によっては三塁まで行く
      var high = bb && bb.hang >= 3200;
      if (chance(high ? 0.93 : 0.8)) want = chance(high ? 0.15 : 0.06) ? 2 : 1;
    } else if (bad === '悪送球' && !nb[1]) want = 1;
    else if (!nb[1] && (oF || (twoOut && air)) && chance(oF ? 0.5 : 0.35)) want = 1;   // 打者も二塁へ
    if (want === 2 && (nb[2] || nb[1])) want = nb[2] ? 1 : 1;
    if (want === 1 && nb[1]) { if (!nb[2]) { nb[2] = nb[1]; nb[1] = null; } else want = 0; } // 二塁の走者を三塁へ押し出せるときだけ
    nb[want] = batR; batTo = want + 1;
    var label = { ground: 'ゴロ', line: 'ライナー', fly: 'フライ', pop: 'フライ' }[kind];
    return {
      text: DIR[pos] + label + '…' + DIR[pos] + 'の' + bad + '! 打者は' + batTo + '塁へ', short: DIR1[pos] + '失',
      kind: kind, fielder: pos, error: true, noRbi: true,
      ball: { to: jitter(SPOT[pos], 24), arc: kind === 'ground' ? 0 : 1, kind: kind },
      newBases: nb, scored: scored, outsAdd: 0, batterTo: batTo
    };
  }

  // 三塁に走者がいて（一塁走者はいてもよい）一死以下のゴロ：内野の守り方（前進守備・中間守備・ゲッツー体制）で結果が変わる。
  //   前進守備：併殺は狙えない。三塁走者が自重すれば一塁へ送球して打者アウト（一死一三塁なら二死二三塁）、突っ込めばホームへ送球（間に合えば走者アウトで打者は一塁セーフ、間に合わなければ得点）。
  //   中間守備・ゲッツー体制：一塁走者がいれば併殺を狙い、三塁走者はホームへ向かう。併殺が取れれば二死（一死からなら3つ目のアウトで得点なし）、取りきれなければ（一塁セーフ）得点が入る（一死なら二死一塁）。
  //   一塁走者がいなければ、中間守備では三塁走者は高い確率で生還する
  BB.infieldShift = function (m) {
    var bs = m.bases, late = m.inning >= 7 && Math.abs(m.R.us - m.R.them) <= 1, pIn = late ? 0.65 : 0.2, r = rnd();
    if (bs[0]) { var pi = pIn * 0.7; return r < pi ? '前進' : (r < pi + 0.4 * (1 - pi) ? 'ゲッツー' : '中間'); }
    return r < pIn ? '前進' : '中間';
  };
  function groundOutThird(m, b, pos, f, weak, ball, dpMul, plan) {
    if (dpMul == null) dpMul = 1;
    var bs = m.bases, outs = m.outs, r3 = bs[2], r1 = bs[0], shift = BB.infieldShift(m), batR = runnerObj(b), name = DIR[pos];
    var tag = shift === '前進' ? '前進守備' : (shift === 'ゲッツー' ? 'ゲッツー体制' : '中間守備');
    var res = function (text, short, nb, scored, outsAdd, batterTo, outRunners, noRbi) { return { text: text + '（' + tag + '）', short: short, kind: 'ground', fielder: pos, ball: ball, newBases: nb, scored: scored, outsAdd: outsAdd, batterTo: batterTo, outRunners: outRunners || [], noRbi: !!noRbi }; };
    if (shift === '前進') {
      var pBreak = clamp(0.5 + (r3.speed - 50) * 0.01 + (weak ? 0.12 : 0) - (f.arm - 50) * 0.004, 0.2, 0.9);
      if (!chance(pBreak)) {   // 三塁走者は自重：一塁へ送球して打者アウト。一塁走者は二塁へ
        var nb0 = [null, r1 || null, r3];
        return res(name + 'ゴロ、三塁走者は自重。一塁に送球してアウト', DIR1[pos] + 'ゴ', nb0, [], 1, 0);
      }
      var pOut = clamp(0.6 - (r3.speed - 50) * 0.01 + (f.arm - 50) * 0.004 + (f.field - 50) * 0.003, 0.2, 0.9);
      var nb1 = [batR, r1 || null, null];
      if (chance(pOut)) return res(name + 'ゴロ、ホームに送球して三塁走者タッチアウト! 打者走者は一塁セーフ', DIR1[pos] + 'ゴ', nb1, [], 1, 1, [r3.pid], true);
      return res(name + 'ゴロ、ホームへの送球が間に合わず三塁走者生還! 打者走者は一塁セーフ', DIR1[pos] + 'ゴ', nb1, [r3], 0, 1);
    }
    // 中間守備・ゲッツー体制
    if (r1) {
      if (plan ? plan.t === 'force' : chance(0.9)) {   // 二塁で一塁走者をアウトにして、併殺を狙う（一塁に間に合うかは打者の走力）
        var pDP = clamp(BB.DP_RELAY + 0.1 - (b.speed - 50) * 0.007 + (f.field - 50) * 0.004 + (f.arm - 50) * 0.003 + (pos === '投' ? -0.1 : 0) + (shift === 'ゲッツー' ? 0.1 : 0), 0.08, 0.92) * dpMul;
        if (chance(pDP)) {
          var sc = outs === 0 ? [r3] : [];   // 一死から併殺なら3つ目のアウトで、得点なし
          return res(name + 'ゴロ、ダブルプレー!' + (sc.length ? '　その間に三塁走者生還' : ''), DIR1[pos] + '併', [null, null, null], sc, 2, 0, [r1.pid], true);
        }
        return res(name + 'ゴロ、二塁封殺。打者走者は一塁セーフ。その間に三塁走者生還', DIR1[pos] + 'ゴ', [batR, null, null], [r3], 1, 1, [r1.pid]);
      }
      return res(name + 'ゴロ、一塁でアウト。その間に三塁走者生還', DIR1[pos] + 'ゴ', [null, r1, null], [r3], 1, 0);
    }
    if (chance(clamp(0.88 + (r3.speed - 50) * 0.004 + (pos === '二' || pos === '一' ? 0.04 : 0), 0.5, 0.97))) return res(name + 'ゴロ、その間に三塁走者生還', DIR1[pos] + 'ゴ', [null, null, null], [r3], 1, 0);
    return res(name + 'ゴロ、三塁走者は動けず', DIR1[pos] + 'ゴ', [null, null, r3], [], 1, 0);
  }
  function groundOut(m, b, pos, f, weak, bb, plan) {
    var bs = m.bases, outs = m.outs, nb = bs.slice(), scored = [];
    // ボテボテ（球速80未満）や弱い当たりのゴロは、野手が捕るまでに時間がかかるので、ダブルプレーは取れない（弱いゴロは大きく減らす）
    var bv = bb && bb.v != null ? bb.v : null, dpMul = (weak || (bv != null && bv < 80)) ? 0 : (bv != null && bv < 96 ? 0.4 : 1);
    var ball = { to: jitter(SPOT[pos], 26), arc: 0, kind: 'ground' };
    if (bs[2] && !bs[1] && outs < 2 && !m.hitRun) return groundOutThird(m, b, pos, f, weak, ball, dpMul, plan);   // 三塁に走者：守り方（前進・中間・ゲッツー）で変わる
    // フォースの塁で先の走者をアウトにした（アウトかセーフかは、その走者の走力・リードで決めた）。続けて一塁へ投げて併殺を狙う（一塁に間に合うかは打者の走力）
    if (plan && plan.t === 'force') {
      var oR = bs[plan.idx], bn = { 2: '二塁', 3: '三塁', 4: 'ホーム' }[plan.to];
      nb = [null, null, null];
      var nF = 0; while (nF < 3 && bs[nF]) nF++;   // フォースの走者（一塁から続いている走者）は1つずつ進む。それ以外の走者はそのまま
      for (var k = 0; k < 3; k++) if (bs[k] && k !== plan.idx) { if (k < nF) { if (k + 1 >= 3) scored.push(bs[k]); else nb[k + 1] = bs[k]; } else nb[k] = bs[k]; }
      var pRelay = (outs < 2 && !m.hitRun) ? clamp(BB.DP_RELAY - (b.speed - 50) * 0.007 + (f.field - 50) * 0.004 + (f.arm - 50) * 0.003 + (pos === '投' ? -0.1 : 0), 0.08, 0.9) * dpMul : 0;
      if (chance(pRelay)) {
        if (outs === 1) scored = [];   // 3つ目のアウトなので得点なし
        return { text: DIR[pos] + 'ゴロ、ダブルプレー!', short: DIR1[pos] + '併', kind: 'ground', fielder: pos, ball: ball, newBases: nb, scored: scored, outsAdd: 2, batterTo: 0, noRbi: true, outRunners: [oR.pid] };
      }
      nb[0] = runnerObj(b);
      if (outs === 2) scored = [];
      return { text: DIR[pos] + 'ゴロ、' + bn + '封殺。打者走者は一塁セーフ', short: DIR1[pos] + 'ゴ', kind: 'ground', fielder: pos, ball: ball, newBases: nb, scored: scored, outsAdd: 1, batterTo: 1, outRunners: [oR.pid] };
    }
    var forced1 = !!bs[0] && !(plan && plan.t === 'first');   // 一塁へ投げて打者アウトなら、走者は進塁（下へ）
    // 併殺
    if (forced1 && outs < 2 && !m.hitRun) {
      var pDP = clamp(0.45 - (b.speed - 50) * 0.006 + (f.field - 50) * 0.004 + (f.arm - 50) * 0.002 + (pos === '投' ? -0.1 : 0), 0.08, 0.8) * dpMul;
      if (chance(pDP)) {
        // 走者進塁（フォースで押し出された分のみ）
        nb = [null, null, null];
        if (bs[1]) nb[2] = bs[1];
        if (bs[2]) { if (bs[1]) scored.push(bs[2]); else if (chance(0.6)) scored.push(bs[2]); else nb[2] = bs[2]; }
        return {
          text: DIR[pos] + 'ゴロ、ダブルプレー!', short: DIR1[pos] + '併', kind: 'ground', fielder: pos, ball: ball,
          newBases: nb, scored: scored, outsAdd: 2, batterTo: 0, noRbi: true, outRunners: [bs[0].pid]
        };
      }
      // フィルダースチョイス（先頭走者を封殺）
      if (chance(0.38)) {
        nb = [runnerObj(b), null, null];
        if (bs[1]) nb[2] = bs[1];
        if (bs[2]) { if (bs[1]) scored.push(bs[2]); else if (chance(0.5)) scored.push(bs[2]); else nb[2] = bs[2]; }
        return {
          text: DIR[pos] + 'ゴロ、二塁封殺。打者走者は一塁セーフ', short: DIR1[pos] + 'ゴ', kind: 'ground', fielder: pos, ball: ball,
          newBases: nb, scored: scored, outsAdd: 1, batterTo: 1, outRunners: [bs[0].pid]
        };
      }
    }
    // 打者アウト、走者は進塁
    nb = [null, null, null];
    if (outs < 2) {
      if (bs[2]) {
        if (bs[0] && bs[1]) scored.push(bs[2]);
        else if (chance(clamp(0.5 + (bs[2].speed - 50) * 0.008 + (pos === '二' || pos === '一' ? 0.15 : 0), 0.1, 0.92))) scored.push(bs[2]);
        else nb[2] = bs[2];
      }
      if (bs[1]) {
        // エンドランでスタートしていた二塁走者は、ゴロなら必ず三塁へ。
        // 二塁走者：右方向のゴロなら進める。遊ゴロ・三ゴロ・投ゴロは基本的に動けない（ボテボテのときだけ進める）
        if (bs[0] || (m.hitRun && !bs[2]) || chance(pos === '二' || pos === '一' ? 0.85 : (weak ? 0.6 : 0.08))) { if (!nb[2]) nb[2] = bs[1]; else nb[1] = bs[1]; }
        else nb[1] = bs[1];
      }
      if (bs[0]) { if (!nb[1]) nb[1] = bs[0]; else nb[0] = bs[0]; }
    } else {
      nb = bs.slice();
    }
    var t = DIR[pos] + 'ゴロ';
    if (scored.length) t += '、その間にランナー生還';
    else if (outs < 2 && (bs[0] || bs[1])) t += m.hitRun ? '、エンドランで走者は進塁' : '、ランナーは進塁';
    return { text: t, short: DIR1[pos] + 'ゴ', kind: 'ground', fielder: pos, ball: ball, newBases: nb, scored: scored, outsAdd: 1, batterTo: 0 };
  }

  function lineOut(m, b, pos, f) {
    var bs = m.bases, nb = bs.slice();
    var ball = { to: jitter(SPOT[pos], 20), arc: 0.3, kind: 'line' };
    // 飛び出し併殺
    if (m.outs < 2 && (bs[0] || bs[1]) && chance(m.hitRun ? 0.35 : 0.1)) {
      var i = bs[1] ? 1 : 0, out = bs[i]; nb[i] = null;
      return { text: DIR[pos] + 'ライナー、飛び出した走者も戻れず、ランナーも飛び出してアウト!', short: DIR1[pos] + '直', kind: 'line', fielder: pos, ball: ball, newBases: nb, scored: [], outsAdd: 2, batterTo: 0, outRunners: [out.pid] };
    }
    return { text: DIR[pos] + 'ライナー', short: DIR1[pos] + '直', kind: 'line', fielder: pos, ball: ball, newBases: nb, scored: [], outsAdd: 1, batterTo: 0 };
  }

  function popOut(m, b, pos) {
    var ball = { to: jitter(SPOT[pos], 16), arc: 1.2, kind: 'pop' };
    var label = pos === '捕' ? 'キャッチャーファウルフライ' : DIR[pos] + 'フライ';
    if (pos !== '捕' && m.outs < 2 && m.bases[0] && m.bases[1]) label = 'インフィールドフライ! ' + label; // 走者一・二塁か満塁（一死以下）
    return { text: label, short: DIR1[pos] + '飛', kind: 'pop', fielder: pos, ball: ball, newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0 };
  }

  function flyOut(m, b, pos, f, bb) {
    var bs = m.bases, nb = bs.slice(), scored = [], outs = m.outs;
    var deep = clamp(0.35 + (b.power - 50) * 0.006, 0.1, 0.8);
    var isDeep = bb ? bb.D >= (BB.SPOT[pos] ? BB.SPOT[pos][1] : 230) + 8 : chance(deep); // 打球が野手の定位置より深いか
    var ball = { to: jitter(SPOT[pos], 40), arc: 1, kind: 'fly' };
    if (isDeep) ball.to = [ball.to[0] * 1.15, ball.to[1] * 1.15];
    var res = { text: DIR[pos] + 'フライ', short: DIR1[pos] + '飛', kind: 'fly', fielder: pos, ball: ball, newBases: nb, scored: scored, outsAdd: 1, batterTo: 0, stat: {} };
    // エンドランでスタートしていた走者は、フライで戻りきれずダブルプレーになることがある
    if (m.hitRun && outs < 2 && (bs[0] || bs[1]) && chance(isDeep ? 0.12 : 0.3)) {
      var hi = bs[1] ? 1 : 0, hr = bs[hi]; nb[hi] = null;
      res.text = DIR[pos] + 'フライ、スタートを切っていた走者が戻れず、ランナーも飛び出してアウト!'; res.outsAdd = 2; res.outRunners = [hr.pid];
      return res;
    }
    if (outs < 2) {
      if (bs[2] && '左中右'.indexOf(pos) >= 0) {   // タッチアップ（犠牲フライ）ができるのは、外野フライだけ。内野フライでは走者は動かない
        var dpt = bb ? clamp((bb.D - ((BB.SPOT[pos] ? BB.SPOT[pos][1] : 230) + 8)) / 55, 0, 1) : 0.5;   // 定位置より、どれだけ深いか（0〜1：最深部で1）
        var p = clamp((isDeep ? 0.85 + 0.13 * dpt : 0.64) + (bs[2].speed - 50) * 0.006 - (f.arm - 50) * 0.007, 0.08, 0.99); // 犠牲フライ：深いフライほど・走力が高いほど・外野手の肩が弱いほど成功しやすい
        if (chance(p)) {
          scored.push(bs[2]); nb[2] = null;
          res.text = (isDeep ? '大きな' : '') + DIR[pos] + 'への犠牲フライ! 三塁走者タッチアップで生還';
          res.short = DIR1[pos] + '犠飛'; res.stat.SF = 1;
        } else if (!isDeep && chance(0.10 + (f.arm - 50) * 0.003)) {
          // タッチアップ失敗（本塁タッチアウト）
          nb[2] = null; res.outsAdd = 2; res.outRunners = [bs[2].pid];
          res.text = DIR[pos] + 'フライ、三塁走者タッチアップも' + DIR[pos] + 'の好返球で本塁タッチアウト!';
        }
      }
      // 二塁走者のタッチアップ（センター・ライトのフライ）：走者の走力と、捕球地点が三塁ベースからどれだけ遠いか（遠いほど送球が長く、進塁しやすい）で決まる。浅いフライでは進めない
      var tagP = 0;
      if (bs[1] && !nb[2] && res.outsAdd === 1 && (pos === '右' || pos === '中')) {
        var Lp = bb && bb.L ? bb.L : ball.to, d3 = Math.hypot(Lp[0] + 63.6, Lp[1] - 63.6), dep = Math.hypot(Lp[0], Lp[1]);
        tagP = clamp(0.02 + (d3 - 150) * 0.008 + (bs[1].speed - 50) * 0.011 - (f.arm - 50) * 0.004, 0, 0.97) * clamp((dep - 170) / 50, 0, 1);
      }
      if (tagP > 0 && chance(tagP)) {
        nb[2] = bs[1]; nb[1] = null; if (res.short.indexOf('犠飛') < 0) res.text += '、二塁走者はタッチアップで三塁へ';
      }
    }
    return res;
  }

  BB._flyOut = flyOut; BB._groundOut = groundOut; BB._applyPA = function () { return applyPA.apply(null, arguments); };   // 試験用
  // ---------- 打者のアクション：打つ ----------
  function doSwingPitch(m) {
    var b = BB.currentBatter(m), d = defense(m);
    var r = BB.pitchSwing(m, b, d.pitcherQ);
    return resolvePitch(m, b, r);
  }

  function resolvePitch(m, b, r) {
    var bs = BB.battingSide(m);
    if (r.r === 'ball') {
      m.balls++;
      if (m.balls >= 4) return walk(m, b, false);
      return { type: 'pitch', pitch: 'ball', text: 'ボール' };
    }
    if (r.r === 'hbp') return walk(m, b, true);
    if (r.r === 'called' || r.r === 'swing') {
      m.strikes++;
      if (m.strikes >= 3) {
        return applyPA(m, {
          text: r.r === 'called' ? '見逃し三振' : '空振り三振', short: r.r === 'called' ? '見三振' : '三振',
          kind: 'k', newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0, stat: { SO: 1 }
        });
      }
      return { type: 'pitch', pitch: r.r === 'called' ? 'called' : 'swing', text: r.r === 'called' ? 'ストライク（見逃し）' : '空振り' };
    }
    if (r.r === 'foul') {
      // ファウルチップは発生させない（ファウルは、ファウルゾーンへ飛ぶ打球として処理する）
      // 2ストライク未満のファウルはストライク。2ストライク後はカウントそのまま
      if (m.strikes < 2) m.strikes++;
      var fb = battedFoul(b, r.pull, r, m); return { type: 'pitch', pitch: 'foul', text: 'ファウル' + (fb && fb.fshort ? '（' + fb.fshort + '）' : ''), ball: fb };
    }
    // インプレー
    return applyPA(m, inPlay(m, b, r.weak, r.perfect, r.pull, r.boost, r));
  }

  function walk(m, b, hbp) {
    var bs = m.bases, nb = bs.slice(), scored = [];
    var batR = runnerObj(b);
    if (bs[0]) {
      if (bs[1]) { if (bs[2]) scored.push(bs[2]); nb[2] = bs[1]; }
      nb[1] = bs[0];
    }
    nb[0] = batR;
    return applyPA(m, {
      text: hbp ? 'デッドボール!' : 'フォアボール', short: hbp ? '死球' : '四球', kind: 'walk',
      newBases: nb, scored: scored, outsAdd: 0, batterTo: 1, stat: hbp ? { HBP: 1 } : { BB: 1 }
    });
  }

  // ---------- バント ----------
  // セーフティバントで一塁セーフになる確率（走力で決まる）：10＋(走力−40)×1.25 ％。1％〜95％で止める（100％にはしない）
  BB.safeBuntProb = function (speed) { return Math.min(95, Math.max(1, 10 + (speed - 40) * 1.25)) / 100; };
  // 一塁セーフになるバント：三塁線のすぐ内側（フェア）をぎりぎりに転がり、三塁手が処理しきれない。
  //   打者が一塁に残るので、走者はおされる分だけ進む（一塁走者→二塁、一・二塁なら二塁走者→三塁、満塁なら三塁走者が生還）。塁は重ならない。アウトは増えない
  // バントの転がる先：本塁から見た角度（度。−は三塁側、＋は一塁側、0は投手方向）を連続値で決める（三方向だけではない）。
  //   一塁セーフになるのは三塁側に転がったときだけ（投手側・一塁側ではセーフにならない）。アウトになるバントは、三塁側にも投手側にも一塁側にも転がる（三塁側に転がっても一塁でアウトになる）
  function buntSpot(safe) {
    var y = 20 + rnd() * 18, lim = y * 0.94 - 2, th;
    if (safe) th = -(24 + rnd() * 17);
    else { var r = rnd(); th = r < 0.4 ? BB.gauss() * 9 : (r < 0.7 ? -(10 + rnd() * 31) : 10 + rnd() * 31); }
    th = clamp(th, -41, 41);
    var x = clamp(y * Math.tan(th * Math.PI / 180), -lim, lim);
    var fPos = Math.abs(th) <= 14 ? '投' : (th < 0 ? '三' : '一');
    return { to: [x, y], th: th, fPos: fPos };
  }
  function safeBuntResult(m, b, d) {
    var bs = m.bases, batR = runnerObj(b), hasRunner = !!(bs[0] || bs[1] || bs[2]);
    var sp = buntSpot(true), ball = { to: sp.to, arc: 0, kind: 'bunt' };   // 一塁セーフになるのは、三塁側に転がったときだけ（方向は連続）
    var nb = bs.slice(), sc = [];
    // オールセーフ：走者は全員1つ先の塁へ進む（二塁走者のみでも三塁へ、三塁走者は生還）
    nb = [batR, bs[0], bs[1]]; if (bs[2]) sc.push(bs[2]);
    var safety = !hasRunner || m.outs === 2;   // 走者なし・2アウトのバントは送りバントではなくセーフティバント
    return {
      text: safety ? '三塁線ぎりぎりに転がるセーフティバント成功! 三塁手が処理しきれず、打者は一塁セーフ' + (sc.length ? '（' + (bs[0] && bs[1] ? '押し出しで' : '三塁走者が生還、') + sc.length + '点）' : '') : hasRunner ? '三塁側に転がる絶妙なバント! 三塁手が処理しきれず、打者も一塁セーフ。オールセーフ' + (sc.length ? (bs[0] && bs[1] ? '（押し出しで' : '（三塁走者が生還、') + sc.length + '点）' : '') : '',
      short: DIR1['三'] + '安', kind: 'bunt', hitType: '1B', fielder: '三', ball: ball, newBases: nb, scored: sc, outsAdd: 0, batterTo: 1, safeBunt: true, safeAll: hasRunner, safety: safety
    };
  }
  // バントの構えを取ったのが、球が本塁に届く何ms前か（lead）で、セーフティバント（オールセーフ）の成功しやすさが変わる。
  //   遅いほど守備が準備できていないので成功しやすく（80msで1.35倍）、早い構えほど守備が対応して成功しにくい（約1000ms前で0.15倍）。
  //   ただし届く直前（50ms未満）に構えると間に合わず、空振りしやすい
  BB.BUNT_LATE = { minMs: 80, maxMs: 1000, fMax: 1.35, fMin: 0.15, whiffMs: 50 };
  BB.buntReady = function (lead) {   // 0＝ぎりぎり遅い構え … 1＝早くから構えている
    var K = BB.BUNT_LATE; return clamp((lead - K.minMs) / (K.maxMs - K.minMs), 0, 1);
  };
  BB.buntFactor = function (lead) { var K = BB.BUNT_LATE; return lead == null ? 1 : K.fMax - (K.fMax - K.fMin) * BB.buntReady(lead); };
  function doBunt(m, forcedZone, lead) {
    var b = BB.currentBatter(m), d = defense(m), pq = d.pitcherQ;
    if (lead != null && lead < BB.BUNT_LATE.whiffMs && !chance(0.25 + 0.75 * clamp(lead / BB.BUNT_LATE.whiffMs, 0, 1))) {   // 構えが遅すぎると間に合わず空振りしやすい
      m.strikes++;
      if (m.strikes >= 3) return applyPA(m, { text: 'バント空振り、三振', short: '三振', kind: 'k', newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0, stat: { SO: 1 } });
      return { type: 'pitch', pitch: 'swing', text: 'バント空振り（構えが間に合わず）' };
    }
    // バントを決めたとき、走力に応じた確率（構えの早さで増減）で、まず一塁セーフになるかどうかを抽選する
    if (chance(clamp(BB.safeBuntProb(b.speed) * BB.buntFactor(lead), 0.01, 0.95))) return applyPA(m, safeBuntResult(m, b, d));
    var inZone = forcedZone != null ? forcedZone : chance(0.58);
    if (forcedZone == null && !inZone && chance(0.6)) {
      m.balls++;
      if (m.balls >= 4) return walk(m, b, false);
      return { type: 'pitch', pitch: 'ball', text: 'ボール（バントの構えから見送り）' };
    }
    var contact = clamp(0.95 + (b.meet - 50) * 0.0015 - (pq - 50) * 0.001 - (inZone ? 0 : 0.06), 0.82, 0.995); // バントはほとんど当たる（空振りは稀）
    if (!chance(contact)) {
      m.strikes++;
      if (m.strikes >= 3) return applyPA(m, { text: 'バント空振り、三振', short: '三振', kind: 'k', newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0, stat: { SO: 1 } });
      return { type: 'pitch', pitch: 'swing', text: 'バント空振り' };
    }
    if (chance(0.04)) { // バントのファウルはごく稀
      if (m.strikes >= 2) return applyPA(m, { text: 'スリーバント失敗、三振', short: '三振', kind: 'k', newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0, stat: { SO: 1 } });
      m.strikes++;
      return { type: 'pitch', pitch: 'foul', text: 'バントはファウル', ball: { to: foulPoint(14, 32), arc: 0.2, kind: 'foul' } };
    }
    return applyPA(m, buntInPlay(m, b, d));
  }

  function buntInPlay(m, b, d) {
    var bs = m.bases, outs = m.outs;
    var sp = buntSpot(false), fPos = sp.fPos;   // アウトになるバント：転がる方向は連続（三塁側・投手側・一塁側のどこにも転がる）
    var f = d.byPos[fPos] || { field: 45, catch: 45, arm: 45 };
    var fq = ((d.byPos['投'] || f).field + (d.byPos['三'] || f).field + (d.byPos['一'] || f).field + (d.byPos['捕'] || f).field) / 4;
    var ball = { to: sp.to, arc: 0, kind: 'bunt' };
    var batR = runnerObj(b);
    var hasRunner = !!(bs[0] || bs[1] || bs[2]);
    if (!hasRunner || outs === 2) {
      // 走者なし（または2アウト）で一塁セーフにならなかったバント：打者はアウト
      return { safety: true, text: 'セーフティバント失敗! ' + DIR[fPos] + 'が処理してアウト', short: DIR1[fPos] + 'ゴ', kind: 'bunt', fielder: fPos, ball: ball, newBases: bs.slice(), scored: [], outsAdd: 1, batterTo: 0 };
    }
    // 送りバント（三塁走者がいればスクイズ）
    var pPop = clamp(0.02 - (b.meet - 50) * 0.0004, 0.005, 0.04);
    var pFail = clamp(0.045 - (b.meet - 50) * 0.0008 + (fq - 50) * 0.0012 - ((bs[0] || bs[1] || {}).speed - 50) * 0.0008, 0.01, 0.14);
    var r = rnd();
    var lead = bs[2] ? 2 : (bs[1] ? 1 : 0);
    if (r < pPop) {
      var nb4 = bs.slice(), outsAdd = 1, outR = [];
      var t = 'バントは小フライ、' + DIR[fPos] + 'がキャッチ';
      if (chance(0.3)) { var ri = bs[0] ? 0 : lead; outR.push(bs[ri].pid); nb4[ri] = null; outsAdd = 2; t += '、飛び出した走者も戻れず、ランナーも飛び出してアウト!'; }
      return { bunt: true, text: t, short: DIR1[fPos] + '飛', kind: 'pop', fielder: fPos, ball: { to: ball.to, arc: 0.9, kind: 'pop' }, newBases: nb4, scored: [], outsAdd: outsAdd, batterTo: 0, outRunners: outR };
    }
    if (r < pPop + pFail) {
      // 先頭走者封殺（スクイズ失敗含む）
      var out = bs[lead], nb5;
      if (lead === 2) nb5 = [batR, bs[0] || null, bs[1] || null];
      else if (lead === 1) nb5 = [batR, bs[0] || null, null];
      else nb5 = [batR, null, null];
      var txt = lead === 2 ? 'スクイズ失敗! 三塁走者は本塁タッチアウト' : 'バント失敗、' + (lead === 1 ? '三塁' : '二塁') + '封殺';
      return { text: txt, short: DIR1[fPos] + (lead === 2 ? '野選' : 'ゴ'), kind: 'bunt', fielder: fPos, ball: ball, newBases: nb5, scored: [], outsAdd: 1, batterTo: 1, outRunners: [out.pid] };
    }
    // 成功：打者アウト、走者1つずつ進塁
    var nb6 = [null, null, null], sc6 = [];
    if (bs[2]) sc6.push(bs[2]);
    if (bs[1]) nb6[2] = bs[1];
    if (bs[0]) nb6[1] = bs[0];
    var tx = bs[2] ? 'スクイズ成功! 三塁走者生還' : '送りバント成功! ランナーは' + (bs[1] ? '三塁' : '二塁') + 'へ';
    return { text: tx, short: DIR1[fPos] + '犠打', kind: 'bunt', fielder: fPos, ball: ball, newBases: nb6, scored: sc6, outsAdd: 1, batterTo: 0, stat: { SH: 1 } };
  }

  // ---------- 盗塁 ----------
  BB.canSteal = function (m) {
    if (m.finished || m.tokkun) return false;
    var b = m.bases;
    return (!!b[0] && !b[1]) || (!!b[1] && !b[2]);
  };
  BB.stealTarget = function (m) {
    var b = m.bases;
    if (b[1] && !b[2]) return { from: 1, to: 2, runner: b[1], double: !!b[0] };
    if (b[0] && !b[1]) return { from: 0, to: 1, runner: b[0], double: false };
    return null;
  };
  // 盗塁の成否：走者の足（走力）、投手が投げた球の球速（速いほど刺されやすい）、捕手の肩と守備（肩・守備力）で決まる。
  //   kmh：その投球の球速。わからないとき（相手の盗塁など）は、守っている投手の最速から見積もる
  BB.STEAL3_RATIO = 0.6;
  BB.STEAL_W = { kmh: 0.40, arm: 0.40, field: 0.15, mid: 0.05 };   // 守備側の影響度（合計100%）
  BB.STEAL_KMH_PTS = 1.5;   // 球速1km/hを能力の何ポイント分として扱うか（125km/hが平均＝50）
  BB.STEAL_SLOW = 0.004;    // 球速の遅い球ほど、盗塁が成功しやすい上乗せ：その投手の最速（直球）より3km/h以上遅い分、1km/hごとに+0.4ポイント（最大+15ポイント）。直球のときは上乗せなし
  BB.STEAL_C = 0.012;       // 阻止能力が1ポイント高いと、成功率が下がる割合（1.2ポイント）
  BB.stealProb = function (m, kmh) {
    var t = BB.stealTarget(m); if (!t) return 0;
    var d = defense(m);
    // 二遊間の捕球能力：二盗は二塁手・遊撃手、三盗は三塁手
    var mid = t.to === 1 ? ((d.byPos['二'] || { catch: 50 }).catch + (d.byPos['遊'] || { catch: 50 }).catch) / 2 : (d.byPos['三'] || { catch: 50 }).catch;
    var cat = d.byPos['捕'] || { arm: 50, field: 50 };
    var given = kmh != null, ptc = d.pitcher ? BB.pitOf(d.pitcher) : null;
    if (kmh == null) kmh = ptc ? ptc.v - 6 : 126;
    // 攻撃側：走ってくるランナーの走力だけ（100%）。基準：平均的な守備側のとき、走力50で45%、走力80で70%。走力が1上がるごとに約0.83ポイントずつ均等に上がる
    var p = 0.45 + (t.runner.speed - 50) * (0.25 / 30);
    // 守備側：投手の球速40%・捕手の肩40%・捕手の守備力15%・二遊間の捕球5%の重みで合わせた「阻止能力」D（50が平均）。高いほど成功率が下がる
    var W = BB.STEAL_W, vScore = 50 + (kmh - 125) * BB.STEAL_KMH_PTS;      // 球速も、ほかの能力と同じ目盛り（平均125km/hで50）に直す
    var D = W.kmh * vScore + W.arm * d.catcherArm + W.field * cat.field + W.mid * mid;
    p -= BB.STEAL_C * (D - 50);
    if (given && ptc) p += Math.min(0.15, Math.max(0, ptc.v - 3 - kmh) * BB.STEAL_SLOW);   // 遅い球のときは成功しやすい
    p = clamp(p, 0.01, 0.99);
    if (t.to === 2) p = Math.max(0.01, p * BB.STEAL3_RATIO); // 三盗の成功率は、二盗の約6割
    return p;
  };

  function doSteal(m, prGiven, pitch) {
    var t = BB.stealTarget(m);
    if (!t) return null;
    var bs = BB.battingSide(m);
    var p = BB.stealProb(m, pitch && pitch.kmh);
    var d = defense(m);
    var success = chance(p);
    var pr = prGiven || BB.pitchTake(m, d.pitcherQ);
    var before = m.bases.slice();
    var nb = m.bases.slice();
    var runner = t.runner;
    var lbl = t.to === 1 ? '二盗' : '三盗';
    var outRunners = [];
    var textSteal;
    if (success) {
      nb[t.to] = runner; nb[t.from] = null;
      if (t.double) { nb[1] = before[0]; nb[0] = null; }
      textSteal = runner.name + '、' + lbl + '成功!' + (t.double ? '（ダブルスチール）' : '');
      if (bs === 'us' && m.box[runner.pid]) m.box[runner.pid].SB++;
      if (t.double && bs === 'us' && m.box[before[0].pid]) m.box[before[0].pid].SB++;
    } else {
      nb[t.from] = null;
      if (t.double) { nb[1] = before[0]; nb[0] = null; }
      textSteal = runner.name + '、' + lbl + '失敗… 捕手の送球でタッチアウト';
      outRunners.push(runner.pid);
      if (BB.fieldingSide(m) === 'us' && d.byPos['捕']) dboxOf(m, d.byPos['捕'].id).CSK++;
      if (bs === 'us' && m.box[runner.pid]) m.box[runner.pid].CS++;
      if (t.double && bs === 'us' && m.box[before[0].pid]) m.box[before[0].pid].SB++;
    }
    m.stealDone = false; // 盗塁は1打席に何度でも（二盗のあと三盗も）
    var ev = { type: 'steal', side: bs, success: success, text: textSteal, basesBefore: before, basesAfter: nb.slice(), outRunners: outRunners, outsBefore: m.outs };
    m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' ' + textSteal, side: bs });
    // 投球の結果
    var b = BB.currentBatter(m);
    if (pr.r === 'ball') {
      m.balls++;
    } else {
      m.strikes++;
    }
    m.bases = nb;
    if (!success) m.outs++;
    ev.pitchText = pr.r === 'ball' ? 'ボール' : 'ストライク';
    if (m.outs >= 3) {
      // 三死目：打者は次の回の先頭（カウントリセット）
      ev.outsAfter = 3;
      ev.basesAfter = [null, null, null];
      if (m.strikes >= 3) { // 三振ダブルプレー
        var st = bs === 'us' ? m.box[b.id] : null;
        if (st) { st.PA++; st.AB++; st.SO++; st.seq.push('三振'); }
        m.order[bs]++;
        ev.text += '（打者は三振、ダブルプレー）';
      }
      m.balls = 0; m.strikes = 0;
      var ch = endHalf(m); ev.change = true; if (ch.end) ev.end = true;
      return ev;
    }
    ev.outsAfter = m.outs;
    if (m.balls >= 4) { ev.follow = walk(m, b, false); return ev; }
    if (m.strikes >= 3) {
      ev.follow = applyPA(m, { text: '見逃し三振', short: '見三振', kind: 'k', newBases: m.bases.slice(), scored: [], outsAdd: 1, batterTo: 0, stat: { SO: 1 } });
    }
    return ev;
  }


  // ---------- 投球の生成（タイミング打撃用） ----------
  BB.genPitch = function (m) {
    if (!m.tokkun && !m.btest && m.them && BB.battingSide(m) === 'us') { m.oppPC = m.oppPC || {}; m.oppPC[m.them.pitcher] = (m.oppPC[m.them.pitcher] || 0) + 1; }   // 相手投手の球数（1球ごと）
    var d = defense(m);
    var pitcher = d.pitcher || { arm: 50, field: 50, catch: 50, pos: '投', grade: 2, throws: 'R' };
    return BB.genPitchFull(m, pitcher, d);
  };
  function ri(a, b) { return BB.ri(a, b); }
  // タイミングの許容幅（ミートが高いほど広い）
  // ミートが高いほどタイミングの許容幅が広い（芯：ミート30で±48ms、50で±63ms、80で±86ms、100で±101ms。当たる範囲はその2.5倍）
  // ---------- 打撃のバランス（能力による差の付き方）。低い能力でもある程度打てるよう、傾きを緩やかにしてある ----------
  BB.BAL = {
    winBase: 20, winMeet: 6 / 7, okMul: 2.35, foulExt: 1.4, foulExtEarly: 1.1, // 芯の幅(ms)＝winBase＋ミート×winMeet（難易度調整で32.143→28.5→27→25→20。ミート50で約63ms、ミート30と100の差が60ms。以前 49＋ミート×0.52）／当たる範囲は芯の幅×okMul（以前 2.5）
    contactMeet: 0.0021,              // 当たる確率へのミートの効き（以前 0.003）
    hrBase: 0.058, hrPow: 0.004, hrMin: 0.01, // 本塁打（以前 0.035＋(パワー−50)×0.0058、下限0.003）
    gBase: 0.255, gMeet: 0.0008, gSpeed: 0.0022,    // ゴロのヒット（以前 ミート0.001・走力0.003）
    lBase: 0.70, lMeet: 0.0022, lPow: 0.0007,       // ライナーのヒット（以前 0.003・0.001）
    fBase: 0.32, fPow: 0.001,                     // フライのヒット（以前 0.002）
    pqF: 0.6,                         // 投手の質の効き（強い投手でも低い打者が打てるように。以前 1）
    dblPow: 0.003, distPow: 0.004,    // 二塁打・飛距離へのパワーの効き（飛距離は以前 0.003→0.004、ヒットにも適用）
    offWeak: 1.9, offQ: 7,             // offQ：芯から外れたときの打球の質（速さ・角度）の落ち方の倍率／offWeak：芯から外れた当たりが打ち損じ（弱い打球）になる割合の倍率。
    // ※打ちやすさの調整は、当たった後の確率（ヒット・本塁打の確率）ではなく、芯の幅（winBase）と、この芯から外れたときの質の落ち方（offWeak）で行う
  };
  // 相手校の打球は以前の式のまま（相手の強さを変えないため）
  BB.BAL_OPP = { hrBase: 0.035, hrPow: 0.0058, hrMin: 0.003, gBase: 0.25, gMeet: 0.001, gSpeed: 0.003, lBase: 0.71, lMeet: 0.003, lPow: 0.001, fBase: 0.33, fPow: 0.002, dblPow: 0.004, distPow: 0.004, pqF: 1,
    hitMul: 0.79, hrMul: 0.79, bigInn: 0.16 }; // 相手校だけの調整：ヒット・本塁打をやや減らし、同じイニングに3点目以降は1点ごとにさらに出にくく（得点の平均とばらつきを小さく。自校の打撃とは独立）
  // 守備の効き：基準値（50＋この分）より守備が高いほど打球をアウトにしやすく、低いほどヒットになりやすい。係数を大きくして、相手の守備力の違いが結果に出るようにした
  BB.DEF_SHIFT = 5;
  // 相手の強さによる補正：強い学校ほど打つ（地方大会1回戦の相手は平均2点前後、決勝の相手は平均5点前後になるよう傾斜をつける）
  BB.OPP_STR_F = { base: 38, slope: 0.0165, lo: 0.92, hi: 1.28 };
  // 全国大会は相手が全国の強豪ぞろいなので、別の傾斜（1回戦の相手は平均3.5点前後、決勝の相手は5点前後）
  BB.OPP_STR_F_NAT = { base: 50, f0: 0.863, slope: 0.008, lo: 0.75, hi: 1.3 };
  // 世界大会は相手が各国の強豪（強さ68〜75）。全国大会の決勝の相手（強さ60前後で補正0.94前後）より一段強く、打たれやすい
  BB.OPP_STR_F_WORLD = { base: 50, f0: 0.95, slope: 0.004, lo: 0.75, hi: 1.4 };
  // 宇宙大会は世界大会より、もう少しだけ強い（相手の強さ68〜70で補正1.04前後）
  BB.OPP_STR_F_SPACE = { base: 50, f0: 0.97, slope: 0.004, lo: 0.75, hi: 1.45 };
  BB.oppStrF = function (str, kind) {
    if (str == null) return 1;
    if (kind === 'space') { var Sp = BB.OPP_STR_F_SPACE; return clamp(Sp.f0 + Sp.slope * (str - Sp.base), Sp.lo, Sp.hi); }
    if (kind === 'world') { var W = BB.OPP_STR_F_WORLD; return clamp(W.f0 + W.slope * (str - W.base), W.lo, W.hi); }
    if (kind === 'nat') { var N = BB.OPP_STR_F_NAT; return clamp(N.f0 + N.slope * (str - N.base), N.lo, N.hi); }
    var K = BB.OPP_STR_F; return clamp(1 + K.slope * (str - K.base), K.lo, K.hi);
  };
  BB.DP_RELAY = 0.53;   // 先の走者をフォースアウトにしたあと、一塁への転送で打者もアウトにできる基本の確率（打者の走力・守備力・肩力で変わる）
  BB.PULL_FAIR_P = 1 / 3;   // 早めのスイングでファウルになる場合に、フェアの良い打球に変わる割合
  BB.timingWindow = function (b) { var w1 = BB.BAL.winBase + BB.effMeet(b.meet) * BB.BAL.winMeet; return { perfect: w1, ok: w1 * BB.BAL.okMul }; };
  // 振った結果（err: 到達時刻とのズレms、マイナス=早い）
  // ベストのタイミングを到達の瞬間より少し前に（ms）。空振り・ファウルになる範囲も同じだけ前にずれる
  BB.INSIDE_POINT_MS = 28; // 内角の球（ゾーンの端で+1.0）はミートポイントを前へ、外角の球（−1.0）は後ろへずらす量（ms）。真ん中は0
  BB.INSIDE_POINT_MS_IN = 50;   // 内角（ゾーンの端で+1.0）の、ミートポイントを前へずらす量（ms）。外角は上の28のまま
  BB.DIR_SD = 8; BB.DIR_KNEE = 90; BB.DIR_COMP = 1;   // 打球方向：ばらつき（度）／（端を詰める設定：使わない）
  BB.LINE_HUG = { from: 33, p: 0.45, mean: 40.6, sd: 3.0 };   // 引っ張り・逆方向の端（33度以上）に向かう打球のうち、この割合は「ライン際」に寄る（ライン際ぎりぎりのフェアと、ぎりぎりのファウルになる）
  BB.EARLY_MUL = 1.28;   // 早い側のずれは、この倍率で数える（当たる範囲は ok÷1.28。ミート60なら、ちょうどの位置から約170ms早いまで。それより早いと、バットが届かず空振り）
  BB.LATE_MUL = 1.5;   // 遅い側のずれは、この倍率で重く数える（遅い側の当たる範囲を1/1.5に）
  BB.GOOD_HIT_P = 0.66; BB.GOOD_HIT_P_LINE = 0.74; BB.GOOD_HIT_W = 0.9;   // 芯で捉えた鋭いフライ・ライナーのヒット確率の下支え（野手の正面でも、この確率に半分近づく）
  BB.TIMING_SHIFT = 5; // 30→15：同じタイミングでも打球がやや引っ張り方向に（空振り・ファウルの境目も同じだけ遅い側へ）
  // 球が打者の近くを通るときの速さ（相対）：投球の長さと、終盤の速さの変わり方（超チェンジの減速・火の玉の加速）から出す。基準は130km/hの直球
  BB.SPEED_RATIO_EXP = 0.75;
  BB.arriveSpeedRatio = function (pitch) {
    var D = pitch && pitch.dur; if (!D) return 1;
    var ez = pitch.ease || 1.08, mv = pitch.mv, fe = (BB.pitchF(1, ez, mv) - BB.pitchF(0.99, ez, mv)) / 0.01;
    var ref = (BB.pitchF(1, 1.08, null) - BB.pitchF(0.99, 1.08, null)) / 0.01 / 591;
    // 加速する球（火の玉ストレート）は、早い段階の速さで到達を見積もると遅れてしまうので、同じ距離のずれでも空振りしやすい（許容幅がさらに短い）
    return Math.pow(clamp(fe / D / ref, 0.45, 1.6), BB.SPEED_RATIO_EXP) * (1 + 0.25 * Math.max(0, -((mv && mv.prof) || 0)));   // 球が遅いほど許される時間は長く、速いほど短い（その差を少し小さくするため、指数でなだらかに）
  };
  BB.swingOutcome = function (m, b, pitch, err) { BB._lastErr = null; var r = BB.swingOutcome0(m, b, pitch, err); r.early = BB._lastErr == null ? null : BB._lastErr < 0; r.errMs = BB._lastErr; return r; };
  BB.swingOutcome0 = function (m, b, pitch, err) {
    // ストライク（画面の軌道がベースにかすった球）は、ゾーンの端より少し外（コース1.3ほど）でも、打つほうではゾーンの端（1.00）として扱う
    //   （ストライクと判定された球が、ボール球扱いで必ず弱い当たりになってしまわないように）
    if (pitch.inZone) {
      var cl1 = function (v) { return v == null ? v : Math.max(-1, Math.min(1, v)); };
      if (Math.abs(PZX(pitch)) > 1 || Math.abs(pitch.zx) > 1 || Math.abs(pitch.zy) > 1 || Math.abs(PZY(pitch)) > 1) pitch = Object.assign({}, pitch, { zx: cl1(pitch.zx), zy: cl1(pitch.zy), cx: cl1(pitch.cx), cy: cl1(pitch.cy) });
    }
    // タイミングのずれは「時間」ではなく、ボールがバットからどれだけ離れているか（距離）で決める：遅い球は同じ時間のずれでも距離は小さく、速い球は大きい。
    //   ずれ（距離）＝ 時間のずれ × そのときの球の速さ。ちょうどの位置（本塁の手前の一定の距離）は、時間ではなく距離で決まっている
    var TS = BB.TAP_SHIFT_MS || 0, ratio = BB.arriveSpeedRatio(pitch);
    if (err > -9000) err = (err - TS) * ratio + TS;
    err = err + BB.TIMING_SHIFT;
    // 体に近い球（内角）ほど最適なミートポイントは前（早い側）、体から遠い球（外角）ほど後ろ（遅い側）：内角は早めに、外角は遅めに振るのが「ちょうど」になる
    var inS = pitch.inSide || (b.bats === '左' ? 1 : -1), inU = Math.max(-1.2, Math.min(1.2, (PZX(pitch) || 0) * inS));
    err += (inU > 0 ? BB.INSIDE_POINT_MS_IN : BB.INSIDE_POINT_MS) * inU;   // 内角は、外角より前（早め）で打たないと詰まるので、「ちょうど」の位置をより前に
    BB._lastErr = err;   // （コースを考えた、ちょうどからのずれ。マイナス＝早い。打撃テストの表示用）
    // 早めに振ったときは許容幅を広く（引っ張った打球になる）。遅いと振り遅れて空振りしやすい
    var w = BB.timingWindow(b), early = err < 0, a = Math.abs(err) * (early ? BB.EARLY_MUL : BB.LATE_MUL);   // 遅い側は、当たる範囲をせまく（本塁を過ぎたボールには当たらない） // 早めの空振りはやや少なく
    // 引っ張り度：芯より少し早い（ミート50で約0.11秒早い）と完全に引っ張り。遅いと流し打ち
    // 引っ張り側は少し早いだけで大きく引っ張る（センター・流しの範囲を狭く）
    var pull = Math.max(-1, Math.min(1, -err / (w.perfect * (err < 0 ? 1.15 : 1.5))));
    // 引っ張りのタイミング（早め）：芯の外側でも、早めの範囲はバットに当たりやすい
    var pullZone = early && Math.abs(err) <= w.ok / BB.EARLY_MUL * 0.9;
    // 当たる範囲の外側に、ファウルだけになる幅を足す（際どい球を、わざとフェアにならないタイミングで振ってカットできる）
    var foulOnly = a > w.ok && a <= w.ok * (early ? BB.BAL.foulExtEarly : BB.BAL.foulExt);   // 早い側は、ファウルだけになる幅を遅い側より広く取る
    if (a > w.ok && !foulOnly) return { r: 'swing', timing: err < 0 ? '早い' : '遅い' };
    var perfect = Math.abs(err) <= w.perfect;   // 早い側は、ちょうど（芯）の範囲を広く（少し早めに振っても、良い当たりになる）
    var dist = Math.max(Math.abs(pitch.zx), Math.abs(pitch.zy));
    var fork = pitch.type === 'フォーク';
    // バットが届く範囲：横（外・内）はゾーンの外へボール半個〜1個分ほど、縦は少しだけ当たりやすい。
    // ゾーン外の球は当たっても打ち損じ（凡打・ファウル）になりやすい
    var ox = Math.max(0, Math.abs(pitch.zx) - 1), oy = Math.max(0, Math.abs(pitch.zy) - 1);
    // 外角（打者から遠い側）と内角は、ゾーンから外れるほど届きにくい（外れ始めから効き、落ち方も急）
    var inSide0 = pitch.inSide || (b.bats === '左' ? 1 : -1), outer = PZX(pitch) * inSide0 < 0;
    var locF = clamp(1 - Math.max(0, ox - (outer ? 0.08 : 0.09)) * (outer ? 0.85 : 0.85) - Math.max(0, oy - 0.05) * 1.0, 0.15, 1);
    if (fork && pitch.zy < -1) locF = Math.min(locF, clamp(1 - oy * 0.6, 0.35, 1));
    var pq = defense(m).pitcherQ;
    var typeF = 1;
    if (fork) typeF = clamp(0.42 + (BB.effMeet(b.meet) - 50) * 0.009 - ((pitch.k || 50) - 50) * 0.004, 0.18, 0.92);
    else if (pitch.type !== 'ストレート') { var KR = pitch.type === 'チェンジアップ' ? BB.KIRE.chg : BB.KIRE.other; typeF = clamp(1 - ((pitch.k || 50) - 40) * KR.typeSlope + (BB.effMeet(b.meet) - 50) * 0.002, KR.lo, 1.1); }   // キレ：チェンジアップは数字で大きく、ほかの球種は少し
    var pc = clamp((perfect ? 0.97 : (pullZone ? 0.93 : 0.82)) * locF * typeF + (BB.effMeet(b.meet) - 50) * BB.BAL.contactMeet - (pq - 50) * 0.002 * BB.BAL.pqF, 0.04, 0.99);
    if (locF >= 0.3) pc = 1; // バットが届く球は、バットに当たるタイミングなら（ちょうどの場合も含め）必ず当たる（空振りにならない）。届かない球だけ空振りがある
    // ちょうどの位置から離れるほど、バットが届きにくくなる（当たる範囲の端に近づくほど、少しずつ空振りが増え、端では空振り。早すぎ・遅すぎは自然に空振りになる）
    if (!foulOnly && a > w.perfect * 1.5) pc *= clamp((w.ok - a) / (w.ok - w.perfect * 1.5), 0, 1);
    if (!chance(pc)) return { r: 'swing', timing: fork && dist > 1 ? '落ちる球に空振り' : (perfect ? 'ジャスト' : (err < 0 ? 'やや早い' : 'やや遅い')) };
    // タイミングが合っていればファウルにならない（芯の範囲を外れたときだけファウルが出る）
    var pFoul = perfect ? 0 : (early ? 0.14 : 0.17) + (dist > 1 ? 0.18 + Math.min(0.15, (dist - 1) * 0.3) : 0);   // ラインの外へ出る方向のファウル（下の dir0）が加わったので、ほかのファウルは少し減らして、全体のファウル数を保つ
    var pitInfo = { zx: PZX(pitch), zy: pitch.zy, type: pitch.type, kmh: pitch.kmh, k: pitch.k, inSide: pitch.inSide, hand: pitch.hand }, tnv = err / w.perfect;
    // 打球の方向（引っ張り側が＋の角度。フェアゾーンは±42度）：コースの基準（内角＝引っ張り・外角＝逆方向）＋ ずれの位置 x（確実に当たる範囲を±1）× 42度 ＋ 小さなばらつき。
    //   ±42度を超えるとファウル：ライン際ぎりぎりのフェアと、ぎりぎりのファウルが、同じ角度の連続の中で自然に出る
    var xs = err < 0 ? Math.min(1.35, -err * BB.EARLY_MUL / (w.perfect * 1.5)) : -Math.min(1.35, err * BB.LATE_MUL / (w.perfect * 1.5));
    var opt = 1 - Math.min(1, Math.abs(xs));
    var earlyIn = xs > 0 ? Math.min(1, xs) * Math.max(0, clamp(inU / 0.8, -1, 1)) : 0;   // 内角を早めに振った度合い（早めの内角は、体の近くをうまくさばいた良い当たりになりやすい）   // そのコースの最適なタイミングにどれだけ近いか（1＝ちょうど、0＝当たる範囲の端）
    var cdir = clamp(inU, -1.05, 1.05), dsd = 3 + (BB.DIR_SD - 3) * Math.min(1, Math.abs(xs) * 1.5);   // 完璧なタイミング（xs≈0）ほど、方向のばらつきは小さい
    //   コースごとの、完璧なタイミングでの打球方向（右打者から見て。左打者は左右が逆）：内角ギリギリ＝レフト線ぎりぎりフェア（約37度）、内角の真ん中＝レフト（約25度）、真ん中寄りの内角＝左中間（約12度）、真ん中＝センター。外角は左右対称（ライト線ぎりぎり）。
    //   そこから早く振る（内角）／遅く振る（外角）と、引っ張り側（外角は逆方向側）へ42度×xsずつ寄るので、ギリギリのコースは少しずれるだけでファウルに、真ん中寄りはずれてもフェアのまま
    var edgeE = clamp((Math.abs(inU) - 0.6) / 0.4, 0, 1);   // 内角・外角ギリギリは、ずれによる方向の寄り方を少し小さく（ファウルになりにくく）
    var dir0 = 37 * cdir + 42 * (1 - 0.85 * edgeE) * xs + 3 * (b.spray || 0) + BB.gauss() * dsd;   // 早めの内角は、ライン際へ切れすぎない（ファウルが減り、フェアの良い当たりが増える）
    if (Math.abs(dir0) > BB.LINE_HUG.from && chance(BB.LINE_HUG.p * Math.min(1, Math.abs(xs) * 3)))   // （完璧なタイミングの打球は、ライン際に寄せ直さない）
      dir0 = (dir0 > 0 ? 1 : -1) * (BB.LINE_HUG.mean + BB.gauss() * BB.LINE_HUG.sd);
    if (Math.abs(dir0) > BB.DIR_KNEE) dir0 = (dir0 > 0 ? 1 : -1) * (BB.DIR_KNEE + (Math.abs(dir0) - BB.DIR_KNEE) * BB.DIR_COMP);   // 引っ張り・逆方向の端は、角度の増え方をゆるめる（ライン際に打球が集まる）
    if (foulOnly || chance(pFoul)) {
      // 早めのスイングでファウルになるタイミングのうち、約1/3は、ファウルではなく「引っ張り方向への良い打球（フェア）」にする（強いゴロ・ライン際・ライナー・長打・まれに本塁打）
      if (early && chance(BB.PULL_FAIR_P)) return { r: 'inplay', weak: false, perfect: false, pull: Math.max(0.5, pull), boost: 0.7, tn: tnv, pit: pitInfo, fairPull: true };
      return { r: 'foul', pull: Math.abs(err) <= 12 ? 0 : pull, tn: tnv, pit: pitInfo, dir0: dir0, perfect: perfect };
    }
    // フェアゾーンの外へ出る方向（ラインの外）なら、ファウル（ライン際ぎりぎりのファウルになる）
    if (Math.abs(dir0) > 42) return { r: 'foul', pull: dir0 > 0 ? Math.max(0.3, pull) : Math.min(-0.3, pull), tn: tnv, pit: pitInfo, dir0: dir0, perfect: perfect };
    var pl = Math.abs(err) <= 12 ? 0 : pull;
    // コースと打球方向の相性：内角は引っ張ると、外角は流すとよく飛ぶ。真ん中はどの方向でもよく飛ぶ
    var inSide = pitch.inSide || (b.bats === '左' ? 1 : -1), u = clamp(PZX(pitch) * inSide, -1.5, 1.5); // u>0：内角
    var fit = Math.abs(u) < 0.35 ? 0.55 : Math.min(1, Math.abs(u)) * (1 - 0.6 * Math.min(1, Math.abs(pl)));   // コースの方向へ打てていれば（最適なタイミングに近いほど）よく飛ぶ
    // 選手の得意な方向（spray>0：引っ張りが得意、<0：流しが得意）と打球方向が合えば、ヒットになりやすく飛ぶ
    var boost = clamp(0.5 * fit + 0.45 * pl * (b.spray || 0), -1, 1);
    var weakX = boost < -0.2 && chance(0.25);
    // ゾーンの外（ボール球）：ストライクのきわきわは少し打ちにくいだけで、ホームベースから離れるほど急激に打ちにくくなる（弱い当たり・完璧に捉えにくい）
    var oz = Math.max(0, dist - 1), pwB = Math.min(1, Math.pow(oz / 0.5, 1.7));
    var ballWeak = oz > 0 && chance(pwB), perfectE = perfect && !(oz > 0 && chance(Math.min(1, 0.08 + 1.1 * pwB)));
    return { r: 'inplay', weak: ballWeak || weakX || (!perfectE && chance(Math.min(0.95, (Math.abs(err) <= w.perfect * 1.6 ? (early ? 0.12 : 0.5) : (pullZone ? 0.25 : (early ? 0.35 : 0.5))) * BB.BAL.offWeak))) || (fork && !perfect && chance(0.4)), perfect: perfectE, pull: pl, boost: boost, tn: tnv, pit: pitInfo, dir0: dir0, opt: opt, earlyIn: earlyIn };
  };
  // 打つ時刻でのボールの位置（コース）：変化球は、本塁に着く位置（zx・zy）ではなく、打者が打つ時刻の位置で、内角・外角・高低を決める
  // 内野ゴロのときのフォースの走者（一塁走者→二塁、一・二塁なら二塁走者→三塁、満塁なら三塁走者→本塁）
  function forcedRunners(m) {
    var bs = m.bases || [], out = [];
    for (var i = 0; i < 3 && bs[i]; i++) out.push({ r: bs[i], to: i + 2, idx: i });
    return out;
  }
  // 先の走者を狙ったが間に合わず、全員セーフ（野選）。フォースの走者だけ1つ進む（満塁なら三塁走者は生還）
  function fcAllSafe(m, b, pos, to) {
    var bs = m.bases, nb = bs.slice(), scored = [];
    if (bs[0] && bs[1] && bs[2]) scored.push(bs[2]);
    if (bs[0] && bs[1]) nb[2] = bs[1];
    nb[1] = bs[0]; nb[0] = runnerObj(b);
    var bn = { 2: '二塁', 3: '三塁', 4: 'ホーム' }[to];
    return { text: DIR[pos] + 'ゴロ、' + bn + 'へ送球するも間に合わず（フィルダースチョイス）。オールセーフ', short: DIR1[pos] + '野選', kind: 'ground', fielder: pos,
      ball: { to: jitter(SPOT[pos], 26), arc: 0, kind: 'ground' }, newBases: nb, scored: scored, outsAdd: 0, batterTo: 1, fc: true };
  }
  function PZX(p) { return p.cx != null ? p.cx : p.zx; }
  function PZY(p) { return p.cy != null ? p.cy : p.zy; }
  // 見逃し：ボールの一部でもゾーンを通ればストライク（ゾーン内の球に当たってもストライク）。
  // ゾーン外で振らずに当たれば死球
  BB.takeOutcome = function (pitch) {
    if (pitch.inZone) return { r: 'called' };
    var dist = Math.max(Math.abs(pitch.zx), Math.abs(pitch.zy));
    if (pitch.hbp) return { r: 'hbp' }; // 打者の体に当たる球（内角）だけが死球
    return { r: 'ball' };
  };
  // 打球の強さ（画面上の打球の速さに使う）：芯で捉えると強く、打ち損じは弱い。パワーでも少し変わる。ヒットは強め
  function tagQ(ev, r, b) {
    if (!ev || !ev.ball || r.r !== 'inplay') return;
    if (ev.ball.bbq != null) return; // 新しい打球は、打球速度から決めた強さを使う
    var q = r.perfect ? 0.95 : (r.weak ? 0.35 : 0.65);
    q += ((b.power || 50) - 50) * 0.004;
    if (ev.hitType) q = Math.max(q, ev.hitType === '1B' ? 0.6 : 0.8);
    ev.ball.q = Math.max(0.25, Math.min(1, q));
  }
  // ユーザーの1球：input = {act:'take'|'swing'|'bunt', err}
  BB.userPitch = function (m, pitch, input) {
    if (m.finished || BB.battingSide(m) !== 'us') return [];
    if (m.tokkun && !m.btest && input && input.act === 'bunt') input = { act: 'take' }; // 特訓ではバントしない
    var b = BB.currentBatter(m);
    var steal = m.stealCall && BB.canSteal(m) && !m.stealDone;
    m.stealCall = false;
    var r;
    if (input.act === 'bunt') {
      if (steal) m.hitRun = true;
      var ev = doBunt(m, pitch.inZone || Math.max(Math.abs(pitch.zx), Math.abs(pitch.zy)) < 1.25, input.lead);
      m.hitRun = false;
      if (steal && ev.type === 'pitch' && ev.pitch !== 'foul') { // 空振り・見送り → 盗塁判定
        var se = doStealAfter(m, ev, pitch); return se;
      }
      return [ev];
    }
    r = input.act === 'swing' ? (input.pre || BB.swingOutcome(m, b, pitch, input.err)) : BB.takeOutcome(pitch);
    if (steal) {
      if (r.r === 'ball' || r.r === 'called' || r.r === 'swing') {
        var sev = doSteal(m, { r: r.r === 'ball' ? 'ball' : 'called' }, pitch);
        sev.swing = r.r === 'swing'; sev.timing = r.timing;
        var out = [sev]; if (sev.follow) out.push(sev.follow);
        return out;
      }
      if (r.r === 'inplay') { m.hitRun = true; var e2 = resolvePitch(m, b, r); tagQ(e2, r, b); m.hitRun = false; e2.hitRun = true; return [e2]; }
      // ファウル・死球は盗塁取り消し
    }
    var e = resolvePitch(m, b, r); tagQ(e, r, b);
    if (r.timing) e.timing = r.timing;
    if (r.early != null) { e.early = r.early; e.errMs = r.errMs; }
    if (e.type === 'pitch' && r.r === 'swing') e.text = '空振り' + (r.timing ? '（' + r.timing + '）' : '');
    var wp = maybeWildPitch(m, e, r);
    return wp ? [e, wp] : [e];
  };
  // ワイルドピッチ：走者がいるとき、投手の制球と捕手の捕球が低いほど出やすい（ボール球と空振りのとき。見逃しストライクでは起きない）。全走者が1つ進み、三塁走者は生還する
  BB.WP_BASE = 0.016; BB.WP_SLOPE = 0.0006;
  BB.wildPitchProb = function (m, pitchKind) {
    var d = defense(m), pit = d.pitcher ? BB.pitOf(d.pitcher) : null, ctl = pit && pit.c != null ? pit.c : 50, ct = d.byPos && d.byPos['捕'] ? (d.byPos['捕'].catch != null ? d.byPos['捕'].catch : 50) : 50;
    var p = BB.WP_BASE + (50 - ctl) * BB.WP_SLOPE + (50 - ct) * BB.WP_SLOPE * 0.8;
    return clamp(p * (pitchKind === 'ball' ? 1.3 : 0.8), 0.002, 0.08);
  };
  function maybeWildPitch(m, e, r) {
    if (m.tokkun || m.btest || m.finished || !e || e.type !== 'pitch' || e.follow || m.outs >= 3) return null;
    if (e.pitch !== 'ball' && e.pitch !== 'swing') return null;
    if (!m.bases[0] && !m.bases[1] && !m.bases[2]) return null;
    if (!chance(BB.wildPitchProb(m, e.pitch))) return null;
    var bs = BB.battingSide(m), before = m.bases.slice(), nb = [null, null, null], scored = [];
    if (before[2]) scored.push(before[2]);
    if (before[1]) nb[2] = before[1];
    if (before[0]) nb[1] = before[0];
    m.bases = nb; m._def = null;
    scoreRuns(m, bs, scored);
    if (bs === 'us' && !m.tokkun && !m.btest && m.them && scored.length) { var rpid = m.them.pitcher; m.oppPR = m.oppPR || {}; m.oppPR[rpid] = (m.oppPR[rpid] || 0) + scored.length; m.oppInnRuns = (m.oppInnRuns || 0) + scored.length; }
    var txt = 'ワイルドピッチ' + (scored.length ? '（' + scored.length + '点）' : '');
    m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' ' + txt, side: bs, runs: scored.length });
    var ev = { type: 'wp', side: bs, success: true, text: txt, runs: scored.length, basesBefore: before, basesAfter: nb.slice(), outsBefore: m.outs, outsAfter: m.outs, score: { us: m.R.us, them: m.R.them } };
    if (scored.length && checkWalkoff(m)) { ev.end = true; if (m.cold) ev.cold = true; else ev.walkoff = true; }
    return ev;
  }
  function doStealAfter(m, pitchEv, pitch) {
    // バント空振り等の後に走者が走っていた場合：カウントは既に更新済みのため、盗塁の成否のみ判定
    var t = BB.stealTarget(m); if (!t) return [pitchEv];
    var p = BB.stealProb(m, pitch && pitch.kmh) + 0.05;
    var bs = BB.battingSide(m), before = m.bases.slice(), nb = m.bases.slice(), outR = [];
    var ok = chance(p);
    if (ok) { nb[t.to] = t.runner; nb[t.from] = null; if (t.double) { nb[1] = before[0]; nb[0] = null; } if (bs === 'us' && m.box[t.runner.pid]) m.box[t.runner.pid].SB++; }
    else { nb[t.from] = null; if (t.double) { nb[1] = before[0]; nb[0] = null; } outR.push(t.runner.pid); if (bs === 'us' && m.box[t.runner.pid]) m.box[t.runner.pid].CS++; m.outs++; }
    m.bases = nb; m.stealDone = false;
    var txt = t.runner.name + (ok ? '、盗塁成功!' : '、盗塁失敗…');
    m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' ' + txt, side: bs });
    var ev = { type: 'steal', side: bs, success: ok, text: pitchEv.text + '　' + txt, basesBefore: before, basesAfter: nb.slice(), outRunners: outR, outsBefore: m.outs - (ok ? 0 : 1), outsAfter: Math.min(3, m.outs) };
    if (m.outs >= 3) { m.balls = 0; m.strikes = 0; ev.basesAfter = [null, null, null]; var ch = endHalf(m); ev.change = true; if (ch.end) ev.end = true; }
    return [ev];
  }

  // 代打：いまの打者に代えて控えの選手を打たせる（守備位置はそのまま引き継ぐ）。代えられた選手はこの試合に戻れない
  BB.pinchHit = function (m, pid) {
    var idx = m.order.us % m.us.lineup.length, old = m.us.lineup[idx];
    var p = BB.playerById(m, 'us', pid); if (!p || !old) return false;
    if (m.us.lineup.some(function (e) { return e.pid === pid; }) || (m.us.usedOut || []).indexOf(pid) >= 0) return false;
    var op = BB.playerById(m, 'us', old.pid); if (op && op.special && op.special.locked) return false; // 起用の制限中の確約選手は、交代できない
    m.us.usedOut = (m.us.usedOut || []).concat([old.pid]);
    m.us.lineup[idx] = { pid: pid, pos: old.pos };
    if (!m.box[pid]) { m.box[pid] = BB.emptyStats(); m.box[pid].seq = []; }
    m._def = null;
    var oldP = BB.playerById(m, 'us', old.pid);
    m.log.push({ t: m.inning + '回' + (m.half === 'top' ? '表' : '裏') + ' 代打：' + (oldP ? oldP.name : '') + ' → ' + p.name, side: 'us' });
    return true;
  };
  BB.pinchCandidates = function (m) {
    var inLu = {}; m.us.lineup.forEach(function (e) { inLu[e.pid] = 1; });
    var out = m.us.usedOut || [];
    return m.us.players.filter(function (p) { return !inLu[p.id] && out.indexOf(p.id) < 0; });
  };

  // ---------- 公開API：ユーザー操作 ----------
  BB.userAction = function (m, act) {
    if (m.finished || BB.battingSide(m) !== 'us') return null;
    var ev;
    if (!m.tokkun && !m.btest && m.them) { m.oppPC = m.oppPC || {}; m.oppPC[m.them.pitcher] = (m.oppPC[m.them.pitcher] || 0) + 1; }   // 試験用の自動の1球（相手投手の球数）
    if (act === 'swing') ev = doSwingPitch(m);
    else if (act === 'bunt') ev = doBunt(m);
    else if (act === 'steal') ev = BB.canSteal(m) ? doSteal(m) : null;
    return ev;
  };

  // ---------- 相手攻撃（自動）：1打席分 ----------
  BB.autoPA = function (m) {
    var evs = [];
    var startOrder = m.order[BB.battingSide(m)];
    var side = BB.battingSide(m);
    if (side === 'us' && !m.tokkun && !m.btest && m.them && !m.finished) { m.oppPC = m.oppPC || {}; m.oppPC[m.them.pitcher] = (m.oppPC[m.them.pitcher] || 0) + BB.ri(3, 6); }   // 自動で進める打席（試験用）：1打席の球数の見積もり
    var guard = 0;
    var bunting = aiBunt(m);
    while (!m.finished && BB.battingSide(m) === side && m.order[side] === startOrder && guard++ < 40) {
      // 盗塁判断
      if (!m.stealDone && BB.canSteal(m)) {
        var t = BB.stealTarget(m);
        var p = BB.stealProb(m);
        if (t.runner.speed >= 58 && p > 0.5 && m.outs < 2 && chance(0.16 + (t.runner.speed - 60) * 0.006)) {
          var e = doSteal(m); evs.push(e); if (e.follow) { evs.push(e.follow); }
          if (e.change || e.end) break;
          continue;
        }
      }
      var ev = bunting ? doBunt(m) : doSwingPitch(m);
      evs.push(ev);
      if (ev.type !== 'pitch') break;
    }
    return evs;
  };
  BB.aiShouldBunt = aiBunt;
  function aiBunt(m) {
    var bs = m.bases, b = BB.currentBatter(m);
    if (m.outs !== 0 || !(bs[0] || bs[1]) || bs[2]) return false;
    var diff = Math.abs(m.R.us - m.R.them);
    if (diff > 3) return false;
    return chance(b.meet < 50 ? 0.5 : 0.22);
  }

  // ---------- 自動プレイ（テスト・シミュレーション用）：我々の攻撃も自動 ----------
  BB.simWhole = function (m, strategy) {
    var guard = 0;
    while (!m.finished && guard++ < 5000) {
      if (BB.battingSide(m) === 'us') {
        var act = 'swing';
        if (strategy === 'smart') {
          var bs = m.bases, b = BB.currentBatter(m);
          if (BB.canSteal(m) && !m.stealDone && BB.stealProb(m) > 0.75 && chance(0.4)) act = 'steal';
          else if (m.outs === 0 && bs[0] && !bs[1] && !bs[2] && b.meet < 45 && chance(0.5)) act = 'bunt';
        }
        BB.userAction(m, act);
      } else BB.autoPA(m);
    }
    return m;
  };
})(globalThis.BB = globalThis.BB || {});
