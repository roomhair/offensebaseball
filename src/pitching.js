/* 投手（高校生の球速分布・球種・個性）、天才、覚醒の設定 */
(function (BB) {
  'use strict';
  var clamp = BB.clamp, chance = BB.chance, rnd = BB.rnd;

  // ---------- 調整用パラメータ ----------
  BB.GENIUS_RATE = 0.032;       // rollGenius（1人ずつの抽選）の出現率。※新入生・創設時の部員は、season.js の FRESH_GENIUS_P・START_GENIUS_P で別に決める
  BB.GENIUS_KINDS = ['meet', 'power', 'speed'];
  BB.GENIUS_RATE_EACH = 1 - Math.pow(1 - BB.GENIUS_RATE, 1 / 3);   // 能力ごとの天才の確率（3能力を独立に抽選して、どれかが天才になる確率が従来の GENIUS_RATE になる値）
  BB.GENIUS_MULT = 2.0;         // 天才の該当能力の成長倍率
  BB.GENIUS_CAP = 9999;         // 天才の該当能力の上限（実質なし）
  BB.AWAKEN_CAP = 100;          // 覚醒による通常能力の上限（天才でない選手は100まで）
  BB.AWAKEN_PER_GAME = 1 / 20;  // 以前 1/15  // チーム全体で1試合あたりの覚醒人数の期待値
  BB.OFFICIAL_GROWTH = 0.502;  // 試合後の成長の発生確率（0.418の1.2倍。もとの0.38の約1.32倍）
  BB.OFFICIAL_ALL_SCALE = 0.85;  // 公式戦の試合後の成長の全体倍率（合算した成長量に掛けてから四捨五入）
  BB.OFFICIAL_STAT_SCALE = { meet: 0.85, power: 0.9, speed: 1.1 };   // 試合後の成長の能力別の倍率（ミート・パワーは少し小さく、走力は僅かに大きく）
  BB.OFFICIAL_HIT_SCALE = 0.86;  // 公式戦のヒット・本塁打などの成長ポイントの倍率（確率に掛ける）
  BB.OFFICIAL_OUT_SCALE = 0.52;   // 公式戦の凡退（バットに当たった）の成長：確率にも成長量にも掛ける倍率（期待値は特訓の約0.27倍）
  BB.SPEED_GROWTH = { p: 0.35, g: 1.2 };   // 走力：試合に出た選手が、1試合ごとにこの確率で（成長量×伸びやすさ×傾斜）伸びる（安打・盗塁での成長に上乗せ）
  BB.TRAJ_UP = { D2: 0.05, D3: 0.08, FLY: 0.03, WINTER: 0.07, FLY_DIST: 250 };   // 弾道が上がる確率の元（二塁打・三塁打1本／大きな外野フライ1本／冬の間）。試合後の本塁打は下のHR_TRAJ_P
  BB.trajPowerMul = function (power) { return Math.max(0.6, Math.min(1.8, 0.6 + power / 125)); };   // パワーが高いほど弾道が上がりやすい（パワー50で1倍、100で1.4倍、30で約0.84倍）
  BB.HR_TRAJ_P = 0.33;           // 試合後の成長：本塁打1本あたり弾道が+1になる確率
  BB.SINGLE_POWER_P = 0.10;      // 単打1本でパワーが+1になる確率
  BB.DEF_GROWTH = { p: 0.5, g: 1.5 };   // 守備・肩・捕球の試合後の完全ランダム成長：1試合に出た選手ごとに、能力ごとに独立して確率pで成長量g（ミパ走と期待値が同程度になるよう合わせた）
  BB.TOKKUN_GROWTH = 1;   // 特訓で各成長ポイントが身につく確率（特訓の成長量は TOKKUN_RULES の数字どおり。体格の伸びやすさと上限は掛かる）
  BB.YEAR_GROWTH = function () { return BB.weighted([[0, 25], [1, 45], [2, 30]]); }; // 冬の間の伸び（以前 1〜3）
  BB.AWAKEN_GAIN = [5, 10];  // 覚醒の上がり幅（ミート・パワー・走力それぞれ。以前 6〜14）

  // ボールの半径（ゾーンの半幅・半高さに対する比）：本塁の半幅21.6cm・ボール半径3.7cm、ゾーン半高さ約30cm
  BB.PITCH_SLOW = 1.3; // 投球の到達時間の倍率（大きいほど遅い）
  // ボールの半径（ゾーンの半幅・半高さに対する比）。画面に描くボール（直径≒ベース幅の0.28倍）と同じ大きさで判定する。
  // 公認野球規則：ボールの一部でもストライクゾーン（ホームベースの上の空間）を通ればストライク
  // ストライクゾーン（野球規則）：本塁上の、打者のひざ頭の下〜肩の上部とズボン上部の中間の空間。ボールの一部でも通ればストライク。
  //   幅＝ホームベース17インチ（43.2cm）に、ボールの半径（硬式球の直径約7.3cm＝約2.9インチ）を左右に足した約19.9インチ。
  //   高さ＝ゾーン約21インチ（ベース幅の約1.25倍。MLBの計測では平均で約1.6〜3.4フィート）に、ボールの半径を上下に足す。
  //   ゾーンの半幅（8.5インチ）に対するボールの半径（約1.45インチ）＝約0.17、半高（約10.6インチ）に対して約0.14
  BB.BALL_R_X = 0.28; BB.BALL_R_Y = 0.25; // 画面に描くボール（半径＝ベース幅の0.14倍＝ゾーン半幅の0.28倍）と同じ大きさで判定する：ベースに少しでもかかって見える球はストライク
  // ストライクゾーン＝画面に描かれているホームベースの形そのもの（画面上の二次元）。
  //   ボールの一部でもベースの形（画面に見えている五角形）に重なればストライク。先端（いちばん下）をかすってもストライク。奥行き・軌道は使わない。
  //   ゾーン単位 (zx, zy) は、横±1＝ベースの左右の端、縦＋1＝ベースの上辺、0＝縦の辺の下端、−1＝先端。
  //   画面(480×440)での大きさ（ピクセル）：横の半幅 zw、上半分の高さ hu、下半分（先端まで）の高さ hd、ボールの半径 r（描くボールと同じ）
  BB.ZONE_PX = { zw: 23.9, hu: 26.6, hd: 31.2, r: 6.69 };
  var ZONE_V = [[-1, 1], [1, 1], [1, 0], [0, -1], [-1, 0]];
  BB.ZONE_V = ZONE_V;
  function zpx(zx, zy) { var Z = BB.ZONE_PX; return [zx * Z.zw, zy >= 0 ? zy * Z.hu : zy * Z.hd]; }
  // 点（zx,zy）からベースの形までの距離（ピクセル。形の中なら0）
  BB.zoneDist = function (zx, zy) {
    if (zx >= -1 && zx <= 1 && zy <= 1 && (zy >= 0 || zy >= -1 + Math.abs(zx))) return 0;
    var P = zpx(zx, zy), best = 1e9;
    for (var i = 0; i < ZONE_V.length; i++) {
      var a = zpx(ZONE_V[i][0], ZONE_V[i][1]), b = zpx(ZONE_V[(i + 1) % ZONE_V.length][0], ZONE_V[(i + 1) % ZONE_V.length][1]);
      var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / (dx * dx + dy * dy))), cx = a[0] + dx * t, cy = a[1] + dy * t;
      best = Math.min(best, Math.hypot(P[0] - cx, P[1] - cy));
    }
    return best;
  };
  BB.zoneHit = function (pt) { return BB.zoneDist(pt.zx, pt.zy) <= BB.ZONE_PX.r; };
  // ストライクの定義：ボールが（画面に描かれている軌道のどこかで）一瞬でもホームベースにかすれば（重なれば）ストライク。毎球、描かれる軌道そのもので判定する。
  //   （ベースの上を通り過ぎて抜けていくあいだも含む。高さの概念はないので、ベースの幅の帯の上を通る球はすべてストライクになる）
  //   画面の幾何（キャンバス座標）：到達点（本塁）から見た投手の放す位置は、右投手＝(−19.05, −373.4)、左投手＝(+19.05, −373.4)。ボールの半径は、ベース幅×(0.1＋0.04×進み具合)
  BB.PITCH_RP = { dx: 19.05, dy: -373.4 };
  BB.pitchPathDist = function (pt) {
    var Z = BB.ZONE_PX, mv = pt.mv || { dx: 0, dy: 0, mode: 'none' }, hs = pt.hand === 'L' ? 1 : -1, rx = hs * BB.PITCH_RP.dx, ry = BB.PITCH_RP.dy, PW = 2 * Z.zw;
    var gc = pt.tc != null && mv.mode && mv.mode !== 'none' && BB.breakProgress ? BB.breakProgress(mv, pt.tc) : 1;   // pt.tc があるとき、zx・zy は「打者が打つ時刻 tc の位置」
    var ax = pt.zx - (mv.dx || 0) * gc, ay = pt.zy - (mv.dy || 0) * gc, ez = pt.ease || 1.08, best = 1e9;
    for (var i = 1; i <= 65; i++) {   // 画面でボールが見えている間（本塁到達 t=1 を過ぎて、捕手の方へ抜けていく t=1.3 まで）のすべて
      var t = i / 50, g = mv.mode && mv.mode !== 'none' && BB.breakProgress ? BB.breakProgress(mv, t) : 0;
      var wob = mv.mode === 'knuckle' ? mv.wob * Math.sin(mv.ph + Math.PI * 2 * mv.f * t) * Math.sin(Math.PI * Math.min(1, t)) : 0;
      var zxv = ax + (mv.dx || 0) * g + wob, zyv = ay + (mv.dy || 0) * g;
      var tx = zxv * Z.zw, ty = -(zyv >= 0 ? zyv * Z.hu : zyv * Z.hd), f = BB.pitchF(t, ez, mv);
      var x = rx + (tx - rx) * f, y = ry + (ty - ry) * f, r = PW * (0.1 + 0.04 * Math.min(1.3, f));
      var d = BB.zoneDist(x / Z.zw, (-y) >= 0 ? (-y) / Z.hu : (-y) / Z.hd) - r;   // ベースの縁からボールの縁までの距離（0以下なら重なっている）
      if (d < best) best = d;
    }
    return best;
  };
  // 打者が打つ場所：画面で、ボールが打者の手・腰の高さまで来たところ（本塁までの進み具合 f≒0.78）。コース（内角・真ん中・外角）と、打撃の判定（内角・外角）は、
  //   このときのボールの位置で決める（打つ場所を通る球が、内角か真ん中かは、ここで見て決まる）。t は、進み具合 f がこの値になる時刻
  BB.HIT_F = 0.78;
  BB.tHit = function (mv, ez) { var lo = 0.3, hi = 1, i; for (i = 0; i < 30; i++) { var mid = (lo + hi) / 2; if (BB.pitchF(mid, ez || 1.08, mv) < BB.HIT_F) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  //   ボールの縁とベースの縁がほぼ接している（約2px以内＝画面では約4px以内）ときも、見た目では「かすっている」ので、ストライクにする。ボール球は、そこからさらに離れた（約2.6px以上）位置に作る
  BB.PATH_TOL = 2.0;
  BB.pitchPathHit = function (pt) { return BB.pitchPathDist(pt) <= BB.PATH_TOL; };
  BB.GENIUS_LABEL = { meet: 'ミート', power: 'パワー', speed: '走力', velo: '球速', ctrl: '制球', stam: 'スタミナ' };   // 球速・制球・スタミナ＝世界大会・宇宙大会の相手投手の天才（球速170km/h、制球101以上、スタミナ101以上のどれか）
  BB.KMH_MAX = 165;          // 球速の上限（これ以上の球は投げられない）
  BB.KMH_GENIUS_MAX = 170;   // 球速の天才だけは、これを超えて166〜170km/hを投げる

  // ---------- 投手の生成 ----------
  // 球速：高校生の分布（中心120km/h台、強豪校の主力135〜139、全国上位145〜、150以上は極めて稀）
  // 変化球（r：ストレートに対する球速の比、w：持っている投手の多さ）。ナックルはチームのエースだけがごくまれに持つ
  var PITCH_DEF = {
    'カットボール': { r: [0.92, 0.96], w: 12 },   // 打者の手前で鋭く、利き手と逆へ小さく。速め
    'スライダー': { r: [0.83, 0.89], w: 26 },     // 少し膨らんで利き手と逆へ。普通
    'カーブ': { r: [0.72, 0.80], w: 20 },         // 大きく膨らんで利き手と逆へ落ちる。遅い
    'ツーシーム': { r: [0.93, 0.97], w: 10 },     // 打者の手前で鋭く、利き手の方へ小さく。速め
    'シュート': { r: [0.85, 0.90], w: 10 },       // 少し膨らんで利き手の方へ。普通
    'シンカー': { r: [0.76, 0.83], w: 8 },        // 大きく膨らんで利き手の方へ落ちる。遅い
    'チェンジアップ': { r: [0.78, 0.85], w: 12 }  // ストレートと同じ軌道で遅い
  };
  BB.KNUCKLE_DEF = { r: [0.66, 0.74] };
  BB.KNUCKLE_RATE = 0.015; // 対戦校のエースがナックルボーラーである確率
  BB.PITCH_DEF = PITCH_DEF;
  function between(a) { return a[0] + rnd() * (a[1] - a[0]); }

  BB.PITCH_COUNT_W = [[1, 0], [2, 82], [3, 18]];   // 変化球の種類の数（投手）：弱い投手は、このあと2種類め以降を持たないことがある（shapeByStrength）。全体で1種類≒5%・2種類≒80%・3種類以上≒15%
  BB.genPitching = function (p) {
    var isP = p.pos === '投';
    var v = 87 + p.arm * 0.68 + ((p.grade || 2) - 2) * 1.8 + BB.gauss() * 3.2 + (isP ? 0 : -7);
    if (v > 140) v = 140 + (v - 140) * 0.75; // 140km/h超は伸びにくく（150以上は極めて稀）
    v = Math.round(clamp(v, 96, 158));
    var c = Math.round(clamp(18 + p.field * 0.35 + p.catch * 0.25 + BB.gauss() * 11, 12, 99));
    var nBrk = isP ? BB.weighted(BB.PITCH_COUNT_W) : 1;
    var pool = Object.keys(PITCH_DEF);
    var ps = [];
    while (ps.length < nBrk && pool.length) {
      var t = BB.weighted(pool.map(function (k) { return [k, PITCH_DEF[k].w]; }));
      pool.splice(pool.indexOf(t), 1);
      var r = between(PITCH_DEF[t].r), note = '';
      // 稀な個性
      if (t === 'スライダー' && chance(0.07)) { r = 0.91 + rnd() * 0.04; note = '高速スライダー'; }
      if (t === 'カーブ' && chance(0.08)) { r = 0.62 + rnd() * 0.07; note = 'スローカーブ'; }
      var k = Math.round(clamp(30 + c * 0.3 + p.arm * 0.2, 15, 99)); // キレ・変化量（あとで球種ごとに得意・苦手の差をつける）
      if (chance(0.06)) k = Math.min(99, k + 20);
      ps.push({ t: t, r: Math.round(r * 1000) / 1000, k: k, note: note });
    }
    // 球種ごとのキレ・変化量：投手ぜんたいの水準（制球・肩力）に、投手ごとの上下と、球種ごとの得意・苦手の差を足す。
    //   得意な球種はレベル4、苦手な球種は1、ということもある（ふつうは差が大きい）。4と4のように近い投手も、一部いる（約25%）。複数の球種を持つ投手は、差の平均が0になるように振り分ける（得意と苦手に分かれる）
    var common = BB.gauss() * 7, wide = chance(0.25) ? 5 : 28, devs = ps.map(function () { return BB.gauss() * wide; });
    if (ps.length >= 2) { var dm = devs.reduce(function (a, b) { return a + b; }, 0) / devs.length; devs = devs.map(function (d) { return d - dm; }); }
    ps.forEach(function (x, i) { x.k = Math.round(clamp(x.k + common + devs[i], 15, 99)); });
    // ナックル：エース（投手）だけ、ごくまれに。持っていれば決め球
    if (isP && chance(BB.KNUCKLE_RATE)) ps.push({ t: 'ナックル', r: Math.round(between(BB.KNUCKLE_DEF.r) * 1000) / 1000, k: Math.round(clamp(60 + BB.gauss() * 10, 40, 95)), note: '' });
    var sta = Math.round(clamp(45 + (p.arm - 50) * 0.2 + BB.gauss() * 14 + (isP ? 0 : -12), 15, 99));   // スタミナ（疲れにくさ）
    var pitRes = { v: v, c: c, sta: sta, ps: ps };
    BB.shapeByStrength(pitRes, isP);
    return pitRes;
  };
  // 弱い投手ほど、変化球の種類の数が少なく、キレ・変化量も小さい（球速145km/h以上の強い投手は、これまでどおり）。
  //   元の（弱さを反映する前の）球種は pit.raw に残し、球速が変わったとき（対戦校の投手は、あとで球速を調整する）は、そこからやり直す
  BB.WEAK_DROP = 0.11;   // 最も弱い投手が、2種類め以降の変化球を持たない確率
  BB.WEAK_V0 = 125; BB.WEAK_V1 = 145; BB.WEAK_C0 = 35; BB.WEAK_C1 = 60;   // 球速・制球がこれ以下で最も弱い／これ以上で強い投手の扱い（球速145km/h以上かつ制球60以上は、これまでどおり）
  BB.shapeByStrength = function (pit, isP) {
    if (isP === false) return pit;
    if (!pit.raw) pit.raw = JSON.parse(JSON.stringify(pit.ps));
    var s = (clamp((pit.v - BB.WEAK_V0) / (BB.WEAK_V1 - BB.WEAK_V0), 0, 1) + clamp((pit.c - BB.WEAK_C0) / (BB.WEAK_C1 - BB.WEAK_C0), 0, 1)) / 2, w = 1 - s;   // 球速と制球から決まる強さ。w：弱さ（0＝強い、1＝いちばん弱い）
    var raw = JSON.parse(JSON.stringify(pit.raw)), keep = [];
    raw.forEach(function (x, i) { if (x.t === 'ナックル' || i === 0 || !chance(w * BB.WEAK_DROP)) keep.push(x); });   // 2種類め以降は、弱いほど持たない
    keep.forEach(function (x) { if (x.t !== 'ナックル') x.k = Math.max(15, Math.round(x.k - w * 20)); });   // キレ・変化量も、弱いほど小さい
    pit.ps = keep;
    return pit;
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
  BB.pitOf = function (p) {
    if (!p.pit) p.pit = BB.genPitching(p);
    if (p.pit.sta == null) p.pit.sta = Math.round(clamp(45 + ((p.arm || 50) - 50) * 0.2 + BB.gauss() * 14 + (p.pos === '投' ? 0 : -12), 15, 99));   // 以前のデータの投手にスタミナを付ける
    return noFork(p.pit);
  };
  // 疲れ：球数が「疲れ始める球数」を超えた分。スタミナが低いほど、疲れ始めが早く（スタミナ20で約62球、50で80球、80で約98球）、落ち方も速い。
  //   疲れると、球速（1球ごとに−0.2km/h）に加えて、制球（−0.7）と変化球のキレ・変化量（−1.0）も落ちる（上限は球速−15・制球−50・キレ−50。以前は2倍小さかった）
  // 球種の表示名：高速スライダー・スローカーブだけは名前が違う球種。それ以外は、球種名そのまま（レベルの数字で強さが分かる）
  BB.pitchLabel = function (x) { return x.note && /高速|スロー/.test(x.note) ? x.note : x.t; };
  BB.STA_DRAIN = 2.2;   // スタミナの減る速さ（1球を、この球数ぶんとして数える。以前は1）
  BB.fatigueOf = function (pit, pc) {
    var sta = pit.sta == null ? 50 : pit.sta, onset = 50 + 0.6 * sta;
    return Math.max(0, (pc || 0) * BB.STA_DRAIN - onset) * (1 + (50 - sta) * 0.012);
  };
  // 世代No.1投手：制球70以上・スタミナ70以上・変化球3種類以上（レベル5以上の球種が1つ以上）にする（球速は別に決める。強すぎないように）
  BB.makeElite = function (pl) {
    var pit = BB.pitOf(pl), used = pit.ps.map(function (x) { return x.t; }), pool = Object.keys(PITCH_DEF).filter(function (t) { return used.indexOf(t) < 0; });
    while (pit.ps.filter(function (x) { return x.t !== 'ナックル'; }).length < 3 && pool.length) {
      var t = BB.weighted(pool.map(function (k) { return [k, PITCH_DEF[k].w]; })); pool.splice(pool.indexOf(t), 1);
      pit.ps.push({ t: t, r: Math.round(between(PITCH_DEF[t].r) * 1000) / 1000, k: Math.round(clamp(50 + BB.gauss() * 10, 30, 75)), note: '' });
    }
    var brk = pit.ps.filter(function (x) { return x.t !== 'ナックル'; }).sort(function (a, b) { return b.k - a.k; });
    if (brk.length && BB.breakLevel(brk[0].k) < 5) brk[0].k = 62 + BB.ri(0, 14);   // レベル5以上（キレ62以上）の球種を1つは持つ
    pit.c = Math.max(pit.c, 70 + BB.ri(0, 8)); pit.sta = Math.max(pit.sta == null ? 0 : pit.sta, 70 + BB.ri(0, 8));
    pit.raw = null; return pl;
  };
  // 世代No.1投手の総合力（球速・制球・スタミナ・変化球）
  BB.pitcherTotal = function (pit) {
    var ks = pit.ps.map(function (x) { return x.k; }).sort(function (a, b) { return b - a; });
    var k = ks.length ? (ks[0] + (ks[1] || ks[0] - 15) + (ks[2] || ks[0] - 20)) / 3 + 3 * Math.min(3, ks.length) : 35;
    return (pit.v - 125) * 1.2 + (pit.c - 50) * 0.6 + ((pit.sta == null ? 50 : pit.sta) - 50) * 0.5 + (k - 50) * 0.6;
  };
  BB.pitcherRating = function (pit) {
    var ks = pit.ps.map(function (x) { return x.k; }).sort(function (a, b) { return b - a; });
    var k = ks.length ? (ks[0] + (ks[1] || ks[0] - 15)) / 2 : 35;
    return 50 + (pit.v - 125) * 1.3 + (pit.c - 50) * 0.25 + (k - 50) * 0.25;
  };
  BB.pitchKmh = function (pit, t) {
    if (t === 'ストレート') return pit.v;
    var x = pit.ps.filter(function (q) { return q.t === t; })[0];
    if (x && t === 'チェンジアップ') return Math.round(BB.changeKmh(pit.v, BB.breakLevel(x.k)));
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
  // 変化の形（dx・dy はゾーン半幅を1とした最終的な変化量。s=+1 は捕手から見て右＝右投手の利き手と逆）
  //   late  ：途中まではまっすぐ、打者の手前で鋭く曲がる（start 以降に pow 乗で効く）
  //   bulge ：膨らみ。出だしは曲がる方向と逆へ球が出て、弧を描いて曲がる（g = t^pow − b·sin(πt)、b が膨らみの大きさ）
  //   knuckle：左右に小さく揺れながら来る
  // ---------- 特殊変化球（打撃テストだけで使う。公式戦・通常の試合の球種には入っていない） ----------
  //   見た目の特徴：高速カットボール／高速ツーシーム＝直球に近い球速（−2〜3km/h）で、出だしは直球に近く、投球の後半（7割すぎ）から変化が現れる（カットは利き手と逆へ、ツーシームは利き手の方へ沈みながら）。
  //   火の玉ストレート＝出だしから終わりまで、滑らかにわずかに加速して見える（prof：−は加速）。
  BB.SPECIAL_PITCHES = {
    // 高速カットボール：直球より2〜3km/h遅い。曲がり方はカットボールと同じ（レベル1〜7。いま投げている球はレベル5）
    '高速カットボール': { level: true, kmh: function (b) { return b - 2 - rnd(); }, mv: function (hand, L) { return cutMv(hand, L || 5); } },
    '火の玉ストレート': { kmh: function (b) { return b; }, mv: function () { return { dx: 0, dy: 0, mode: 'none', prof: -0.45 }; } },
    '高速ツーシーム': { level: true, kmh: function (b) { return b - 2 - rnd(); }, mv: function (hand, L) { L = L || 5; var s = hand === 'L' ? -1 : 1, f = 0.35 + 0.1625 * (L - 1); return { dx: -s * 1.05 * f, dy: -0.72 * f, mode: 'late', start: 0.42 + (5 - L) * 0.02, pow: 1.9 }; } }   // 数字（レベル1〜7）で曲がり方が変わる。5が従来の曲がり方
  };
  BB.SPECIAL_NAMES = ['高速カットボール', '火の玉ストレート', '高速ツーシーム'];
  BB.TEST_PITCH_NAMES = ['ストレート', 'カットボール', 'スライダー', 'カーブ', 'ツーシーム', 'シュート', 'シンカー', 'チェンジアップ', 'ナックル'];   // 打撃テストで選べる通常の球種（数字＝レベル1〜7も選べる）
  // 画面の描画で使う、投球の進み具合（0→1）。prof があるときは、出だしと終わりの速さを変える（滑らかに）
  BB.pitchF = function (t, ez, mv) {
    if (mv && mv.dec) {   // 減速する球（チェンジアップ）：速さ v(t)=vf+(v0−vf)(1−t)^p（出だしは直球並みの速さ、そこから滑らかに自然に落ちていく）
      var v0 = mv.dec.v0, p = mv.dec.p, vf = (p + 1 - v0) / p;
      return t <= 1 ? vf * t + (v0 - vf) * (1 - Math.pow(1 - t, p + 1)) / (p + 1) : 1 + (t - 1) * vf;
    }
    var pr = (mv && mv.prof) || 0;
    var e = pr ? 1 : ez;   // 加速する球は、出だしから終わりまで滑らかに速さが変わるよう、基準を等速にして加える
    return t <= 1 ? Math.pow(t, e) + pr * (t - t * t) : 1 + (t - 1) * (e - pr);
  };
  // 打撃テストの対戦投手：強い学校ほど、特殊変化球を持つ投手が（ごくまれに）出る。投手の能力・球速は、特殊変化球を持つかどうかと連動させない
  BB.testSpecialP = function (str) { return clamp(0.012 + (str - 24) * 0.0016, 0.012, 0.062); };
  // 特殊変化球を持たせる（相手投手・打撃テストの投手）。持つ確率は強い学校ほど高い。2種類持つのはそのうちの5%。数字（高速カットボール）は3〜7
  // 対戦相手の投手の変化球を弱くする：キレ・変化量を一律に下げる（変化球の数字がおよそ1つ下がる）
  BB.OPP_BREAK_CUT = 13;
  BB.weakenBreaks = function (p) { var pit = BB.pitOf(p); pit.ps.forEach(function (x) { if (x.t !== 'ナックル') x.k = Math.max(15, x.k - BB.OPP_BREAK_CUT); else x.k = Math.max(30, x.k - 8); }); return p; };
  BB.rollPitSpecial = function (p, str) {
    var pit = BB.pitOf(p); pit.sp = []; pit.spLv = {};
    if (chance(BB.testSpecialP(str))) {
      pit.sp.push(BB.pick(BB.SPECIAL_NAMES));
      if (chance(0.05)) { var rest = BB.SPECIAL_NAMES.filter(function (x) { return pit.sp.indexOf(x) < 0; }); pit.sp.push(BB.pick(rest)); }
    }
    if (pit.sp.indexOf('火の玉ストレート') >= 0 && pit.v < 145) pit.v = 145 + BB.ri(0, 3);   // 火の玉ストレートを持つ投手は、必ず最速145km/h以上
    pit.sp.forEach(function (n) { if (BB.SPECIAL_PITCHES[n].level) pit.spLv[n] = BB.ri(2, 6); });   // 相手投手の高速カットボールの数字（以前は3〜7）
    return pit;
  };
  BB.genTestPitcher = function (str) {
    var T = BB.genTeam('テスト相手', '神奈川', str), p = T.players[0];
    BB.rollPitSpecial(p, str);
    p.testStr = str;
    return p;
  };
  // 変化球のステータス（レベル1〜7）：画面に出る数字。キレ・変化量 k から決まる
  BB.breakLevel = function (k) { return Math.max(1, Math.min(7, 1 + Math.floor((k - 10) / 13))); };
  BB.levelK = function (L) { return 10 + 13 * (clamp(Math.round(L), 1, 7) - 1) + 6; };   // レベルの真ん中あたりの k（打撃テストで数字を直接選ぶとき）
  // カットボールの曲がり方：レベル5が基準（以前の「高速カットボール」の曲がり方）。数字が大きいほど強く（曲がりが大きく・早く始まる）、小さいほど弱い
  function cutMv(hand, L) {
    var s = hand === 'L' ? -1 : 1, f = 0.35 + 0.1625 * (L - 1);   // レベル1＝0.35倍、5＝1.0倍、7＝約1.33倍
    return { dx: s * 1.15 * f, dy: -0.15 * f, mode: 'late', start: 0.45 + (5 - L) * 0.02, pow: 1.9 };
  }
  // チェンジアップ：レベル7が基準（以前の「超チェンジアップ」）＝手を離れた直後は直球並みの速さに見え、そこから滑らかに減速する遅い球。
  //   数字が小さいほど、手を離れた直後から遅く（直球と見分けやすく）、球速も7より速くなっていく＝打ちやすい
  function changeMv(L) { return { dx: 0, dy: 0, mode: 'none', dec: { v0: 1.0 + 0.5 * (L - 1) / 6, p: 3 } }; }
  BB.changeKmh = function (base, L) { return base * 0.815 - 10 + (7 - L) * 0.8; };   // 球速差（＝変化量）は、数字でほとんど変わらない（数字は「キレ」）
  function durOfKmh(kmh) { return Math.round(clamp(kmh >= 145 ? 475 * 145 / kmh : 475 * Math.pow(145 / kmh, 2), 330, 1700)); }
  // 投球が打者に届くまでの時間。チェンジアップは、数字が小さいほど（球速表示は速くても）手を離れてからの運びが遅く見えるよう、到達までの時間を7の約0.985倍ずつ短くするだけにとどめる
  BB.pitchDur = function (kmh, t, k, base) {
    if (t !== 'チェンジアップ') return durOfKmh(kmh);
    var L = BB.breakLevel(k); return Math.round(durOfKmh(BB.changeKmh(base, 7)) * (1 - (7 - L) * 0.004));
  };
  // 変化球の数字（レベル1〜7）：チェンジアップは「キレ」が大きく変わる（変化量＝球速差・減速はほとんど変わらない）。
  //   それ以外の球種は「変化量」がガッツリ変わる（レベル1＝0.35倍、5＝1.0倍、7＝約1.33倍）のに加えて、「キレ」も少し変わる（打者の打ちにくさ。BB.KIRE）。
  function lvF(L) { return 0.35 + 0.1625 * (L - 1); }
  BB.KIRE = { chg: { typeSlope: 0.009, q: 2.0, lo: 0.6 }, other: { typeSlope: 0.0014, q: 0.4, lo: 0.7 } };   // キレの効き（空振り・当たりの質）：チェンジアップは大きく、ほかは少し
  function movement(t, k, hand) {
    var s = hand === 'L' ? -1 : 1, q = k / 100, L = BB.breakLevel(k), f = lvF(L);
    switch (t) {
      case 'カットボール': return cutMv(hand, L);
      case 'チェンジアップ': return changeMv(L);
      case 'ツーシーム': return { dx: -s * 0.46 * f, dy: -0.15 * f, mode: 'late', start: 0.62, pow: 2.2 };
      case 'スライダー': return { dx: s * 2.6 * f, dy: -0.25 * f, mode: 'bulge', b: 0.18, pow: 2.6 };
      case 'シュート': return { dx: -s * 2.2 * f, dy: -0.3 * f, mode: 'bulge', b: 0.18, pow: 2.6 };
      case 'カーブ': return { dx: s * 1.9 * f, dy: -(2.3 * f), mode: 'bulge', b: 0.45, pow: 2.2 };
      case 'シンカー': return { dx: -s * 1.7 * f, dy: -(1.7 * f), mode: 'bulge', b: 0.42, pow: 2.2 };
      case 'ナックル': return { dx: 0, dy: -0.3, mode: 'knuckle', start: 0.5, pow: 2, wob: 0.15 + 0.6 * f, ph: rnd() * Math.PI * 2, f: 1.8 + rnd() * 0.8 };
      default: return { dx: 0, dy: 0, mode: 'none' };
    }
  }
  // 変化の進み具合（0→1）。画面の描画で使う
  BB.breakProgress = function (mv, t) {
    var tc = Math.min(1, t);
    if (t > 1 && mv.mode && mv.mode !== 'none') return 1 + (t - 1) * 0.5;   // 本塁を過ぎたあとは、横へ大きく流れ続けない（真ん中を通った球が、画面の端まで飛んでいかない）
    if (mv.mode === 'bulge') return Math.pow(Math.min(1.2, t), mv.pow) - mv.b * Math.sin(Math.PI * tc);
    if (mv.mode === 'late' || mv.mode === 'knuckle') return t <= mv.start ? 0 : Math.pow(Math.min(1.3, (t - mv.start) / (1 - mv.start)), mv.pow);
    if (mv.mode === 'none') return 0;
    // 以前の保存データの形
    return t <= (mv.start || 1) ? 0 : Math.pow(Math.min(1.3, (t - mv.start) / (1 - mv.start)), mv.pow || 1);
  };
  BB.COUNT_PLAN = {
    '0-0': [0.50, 0, 0, 0], '1-0': [0.54, 0.02, 0, -0.02], '2-0': [0.58, 0.07, -0.04, -0.10], '3-0': [0.66, 0.16, -0.08, -0.20],
    '0-1': [0.48, 0, 0.02, 0.03], '1-1': [0.50, 0.01, 0, 0], '2-1': [0.55, 0.04, -0.02, -0.06], '3-1': [0.64, 0.12, -0.06, -0.16],
    '0-2': [0.33, -0.04, 0.10, 0.28], '1-2': [0.38, -0.03, 0.08, 0.22], '2-2': [0.50, 0, 0.03, 0.06], '3-2': [0.58, 0.03, 0.04, -0.06]
  };
  BB.genPitchFull = function (m, pitcher, d) {
    var pit = BB.pitOf(pitcher), hand = pitcher.throws === 'L' ? 'L' : 'R';
    // 球種の選択（ストレート約55%、カウントで変化）
    var wS = 55 + (m.balls - m.strikes) * 6;
    var choices = [['ストレート', Math.max(20, wS)]];
    pit.ps.forEach(function (x) { choices.push([x.t, (100 - wS) / pit.ps.length + (m.strikes === 2 && x.t === 'フォーク' ? 12 : 0)]); });
    var t = BB.weighted(choices);
    // 特殊変化球（持っている投手だけ）：火の玉ストレートを持つ投手は、ストレートを投げず、ストレートの場面はすべて火の玉ストレート、高速カット・高速ツーシームは全体の約20%で投げる
    var spN = null;
    if (!m.btest && pit.sp && pit.sp.length) pit.sp.forEach(function (n) { if (spN) return; if (n === '火の玉ストレート' ? t === 'ストレート' : chance(0.2)) spN = n; });
    if (spN) t = spN;
    var info = spN ? null : pit.ps.filter(function (x) { return x.t === t; })[0];
    var fpc0 = (m.oppPC || {})[pitcher.id] || 0, F = (!m.tokkun && !m.btest) ? BB.fatigueOf(pit, fpc0) : 0;   // 疲れ（球速・制球・変化球に効く）
    var k = info ? info.k : 50; if (info && F > 0) k = Math.max(10, k - Math.min(50, F * 1.0));
    var kmh = spN ? BB.SPECIAL_PITCHES[spN].kmh(pit.v) : t === 'ストレート' ? pit.v - (chance(0.75) ? BB.ri(0, 4) : 0) : (t === 'チェンジアップ' ? Math.round(BB.changeKmh(pit.v, BB.breakLevel(k)) + BB.gauss() * 1.5) : Math.round(pit.v * info.r + BB.gauss() * 1.5));
    if (F > 0) kmh -= Math.min(15, F * 0.2);   // 疲れ：疲れ始めの球数を超えると、1球ごとに球速が落ちる
    kmh = Math.round(clamp(kmh, 70, (BB.isG(pitcher, 'velo') || m.btest) ? BB.KMH_GENIUS_MAX : BB.KMH_MAX));   // 打撃テストだけは170km/hまで（自分用。最終的に消す予定）
    var btestCourse = false;
    var mv = spN ? BB.SPECIAL_PITCHES[spN].mv(hand, (pit.spLv || {})[spN] || 5) : movement(t, k, hand);
    //   コース（ゾーン内の位置）は、「打者が打つ場所」（ボールが打者の手の高さまで来たところ）でのボールの位置で決める。変化球は、本塁に着く位置がそこからずれる
    var dur = BB.pitchDur(kmh, t, k, pit.v), tc = BB.tHit(mv, 1.08);
    // 最終到達位置（制球力でゾーン率が変わる）
    //   制球が良い投手：ゾーンに入る率は少しだけ高い。ストライクもボールも、ゾーンの端ぎりぎりの際どい球が多い。スリーボールからは、ボールを投げる確率がかなり低い
    //   制球が悪い投手：真ん中に甘く入る球と、明らかなボール球が多い
    var cc = Math.max(5, pit.c - Math.min(50, F * 0.7));   // 疲れると制球も落ちる
    // カウント別の配球（現実に沿わせる）：[ストライクゾーンに投げる率, 真ん中近辺の増減, ゾーンの端ぎりぎりの増減, ボール球が「際どい球」になる率の増減]
    //   ・追い込んだ（0-2・1-2）：ボールになる際どい球で誘う。ゾーンに入れるときも端を突く。ゾーンに入る率は低い
    //   ・不利なカウント（2-0・3-0・3-1など）：とにかくストライクがほしいので、真ん中近辺でもストライクを取りにくる。ボール球は少なく、投げても大きく外れやすい
    //   ・フルカウント（3-2）：四球は避けたいが、打たれたくもないので、ゾーンの中でも端寄りを狙う
    var CP = BB.COUNT_PLAN, cp = CP[m.balls + '-' + m.strikes] || CP['0-0'];
    var zoneP = clamp(cp[0] + (cc - 50) * (m.balls >= 3 ? 0.006 : 0.0012), m.balls >= 3 ? 0.45 : 0.2, m.balls >= 3 ? 0.95 : 0.7);
    var zx, zy;
    function pickIn(test, tries0) { var n = 0; do { zx = (rnd() * 2 - 1) * 1.0; zy = (rnd() * 2 - 1) * 1.0; n++; } while (n < tries0 && !test(zx, zy)); }
    if (t === 'フォーク') {
      // 多くは低めのボールゾーンへ落ちる。ゾーン低めに残ることもある
      zx = (rnd() * 2 - 1) * 0.85;
      zy = chance(0.28 + (cc - 50) * 0.003) ? -(0.45 + rnd() * 0.5) : -(1.1 + rnd() * 0.6);
    } else if (chance(zoneP)) {
      // ゾーン（ホームベースの形）の中：際どい球（端ぎりぎり。ボールの端がかかるかどうかの球を含む）、真ん中付近の甘い球、ふつうの球。判定は常に厳密
      // 制球が良いほど、端ぎりぎり（pe）が増え、真ん中の甘い球（pm）と、ふつうのゾーン内の球の中心寄りが減る。カウントで増減する
      var gd = Math.max(0, cc - 50);
      var pe = clamp(0.12 + (cc - 50) * 0.007 + gd * 0.0035 + cp[2], 0.02, 0.5), pm = clamp(0.16 - (cc - 50) * 0.0045 - gd * 0.0020 + cp[1], 0.02, 0.5), ru = rnd();
      if (ru < pe) {
        if (chance(0.4)) { var tries = 0; do { zx = (rnd() * 2 - 1) * 1.35; zy = (rnd() * 2 - 1) * 1.35; tries++; } while (tries < 200 && !(BB.zoneDist(zx, zy) > 0.3 && BB.zoneDist(zx, zy) <= BB.ZONE_PX.r - 0.15)); }
        else pickIn(function (x, y) { return BB.zoneDist(x, y) === 0 && Math.max(Math.abs(x), Math.abs(y)) >= 0.78; }, 300);
      }
      else if (ru < pe + pm) pickIn(function (x, y) { return BB.zoneDist(x, y) === 0 && Math.abs(x) <= 0.45 && Math.abs(y) <= 0.5; }, 300);
      else {   // ふつうのゾーン内の球：制球が良い投手は、ど真ん中を避ける
        var avoidMid = chance(clamp(gd * 0.012 - cp[1] * 2, 0, 0.55)), t2 = 0;
        do { zx = (rnd() * 2 - 1) * 0.94; zy = (rnd() * 2 - 1) * 0.94; t2++; } while (t2 < 200 && (BB.zoneDist(zx, zy) > 0 || (avoidMid && Math.abs(zx) < 0.4 && Math.abs(zy) < 0.4)));
      }
    }
    else if (chance(clamp(0.40 + (cc - 50) * 0.012 + cp[3], 0.08, 0.92))) { // ゾーンのすぐ外（ボールの端がぎりぎりかからない）のきわどい球：制球が良いほど多い
      var t3 = 0; do { zx = (rnd() * 2 - 1) * 1.7; zy = (rnd() * 2 - 1) * 1.7; t3++; } while (t3 < 400 && !(BB.zoneDist(zx, zy) > BB.ZONE_PX.r + 0.15 && BB.zoneDist(zx, zy) <= BB.ZONE_PX.r + 6 && BB.pitchPathDist({ zx: zx, zy: zy, mv: mv, hand: hand, ease: 1.08 }) > BB.PATH_TOL + 0.6));
    }
    else {
      var off0 = 1.3 + Math.pow(rnd(), 1.6) * 0.9, t4 = 0, off = off0; // 明らかなボール球：制球が悪いほど多い
      do {
        if (chance(0.5)) { zx = (chance(0.5) ? -1 : 1) * off; zy = (rnd() * 2 - 1) * 1.1; }
        else { zy = (chance(0.5) ? -1 : 1) * off; zx = (rnd() * 2 - 1) * 1.1; }
        t4++; if (t4 % 6 === 0) off += 0.15;
      } while (t4 < 80 && BB.pitchPathDist({ zx: zx, zy: zy, mv: mv, hand: hand, ease: 1.08 }) <= BB.PATH_TOL + 0.6);   // 画面の軌道が一瞬でもベースに重なる球は、ボール球にしない（その球はストライク）
    }
    // 投球の到達時間：18.44m を実際の球速で進む時間（高校生の120km/h台で約0.5秒）
    // 到達時間（本家の計測）：ストレートは約0.43秒、スライダーは約0.95秒。球速で前後する
    // 画面上の到達時間：145km/hで0.475秒（これまでの見え方）。それより遅い球は、球速の差をより大きく感じるように
    //   （到達時間は球速の2乗に反比例）。速い球は球速にほぼ比例して速く
    var ease = 1.08; // 画面上の進み方（本家の計測：ほぼ等速）
    // 死球：打者の側（内角）へ大きく外れた球だけ。右打者は三塁側（画面の左＝zxがマイナス）、左打者は一塁側に立つ
    var bt = BB.currentBatter ? BB.currentBatter(m) : null;
    var inSide = bt && bt.bats === '左' ? 1 : -1;
    if (bt && bt.bats === '両') inSide = hand === 'L' ? -1 : 1; // 両打ちは投手と反対の打席
    var hbp = zx * inSide > 1.55 && chance(0.08);
    if (hbp) { zx = inSide * 2.6; zy = -0.2 + rnd() * 0.9; }
    if (m.btest && m.btest.pitch !== '投手まかせ') {   // 打撃テスト：選んだ投手・球種を、指定したコース（インコース／真ん中／アウトコース）へ投げ続ける。「投手まかせ」のときは、この上書きをせず、選んだ投手が自分の球種・制球・コースで投げる（強さの違いを試せる）
      var bt0 = m.btest, cz = { in: 0.9, mid: 0, out: -0.9 }[bt0.course];   // ゾーン単位：±1が画面のホームベースの左右の端（0.9＝端寄りの、ストライクの角）
      if (cz == null) cz = 0;
      var sel = bt0.pitch || 'ストレート', base = bt0.kmh || (bt0.gen ? pit.v : 130), spd = BB.SPECIAL_PITCHES[sel], lvl = bt0.level || 0;   // 球速・数字（レベル1〜7）は選べる（選んでいなければ、投手の最速／テスト投手の130km/h、投手が持つ球ならその球の数字・持たなければ5）
      t = sel; hbp = false; zx = inSide * cz + (bt0.shift || 0); zy = 0;   // shift：画面の左右への微調整（＋＝画面の右） k = 50; btestCourse = true;
      if (spd) { kmh = spd.kmh(base); mv = spd.mv(hand, lvl || 5); }                                   // 特殊変化球（打撃テストだけ）
      else if (sel === 'ストレート') { kmh = base; mv = movement('ストレート', 50, hand); }
      else { var inf0 = pit.ps.filter(function (x) { return x.t === sel; })[0], L0 = lvl || (inf0 ? BB.breakLevel(inf0.k) : 5); k = BB.levelK(L0);
        var r0 = inf0 ? inf0.r : (PITCH_DEF[sel] ? (PITCH_DEF[sel].r[0] + PITCH_DEF[sel].r[1]) / 2 : (sel === 'ナックル' ? 0.7 : 0.9));
        kmh = sel === 'チェンジアップ' ? BB.changeKmh(base, L0) : base * r0; mv = movement(sel, k, hand); }   // 通常の球種：どの球種・どの数字（レベル）でも試せる
      kmh = Math.round(kmh); dur = BB.pitchDur(kmh, t, k, base); tc = BB.tHit(mv, 1.08);
      if (bt0.course === 'inb' || bt0.course === 'outb') {   // インコース／アウトコースのボール球：ゾーンのすぐ外の、際どい球を毎球ちがう位置へ（変化球は、曲がりながらベースの上を通らないように）
        var sg = bt0.course === 'inb' ? inSide : -inSide, tr = 0; btestCourse = false;   // ボール球コースは、本塁に着く位置で、ベースから離れた位置に作る
        do { zx = sg * (0.95 + Math.pow(rnd(), 1.3) * 0.85 + (tr > 40 ? 0.01 * (tr - 40) : 0)); zy = (rnd() * 2 - 1) * 1.15; tr++; } while (tr < 200 && BB.pitchPathDist({ zx: zx, zy: zy, mv: mv, hand: hand, ease: 1.08 }) <= BB.PATH_TOL + 0.6);
      }
    }
    // 打つ場所での位置（cx, cy）：ふつうの試合では、本塁に着く位置（zx, zy）から、変化の分をさかのぼって求める（打撃の判定の、内角・外角に使う）。
    //   打撃テストのコース指定は、この打つ場所での位置を指定する（変化球は、本塁に着く位置が、そこからずれる）
    var cxv, cyv, gcn = (mv.mode && mv.mode !== 'none') ? BB.breakProgress(mv, tc) : 1;
    if (btestCourse) { cxv = zx; cyv = zy; if (!hbp) { zx = cxv + (mv.dx || 0) * (1 - gcn); zy = cyv + (mv.dy || 0) * (1 - gcn); } }
    else { cxv = zx - (mv.dx || 0) * (1 - gcn); cyv = zy - (mv.dy || 0) * (1 - gcn); }
    return {
      hbp: hbp, inSide: inSide, cx: cxv, cy: cyv,
      type: t, label: info && info.t === t ? BB.pitchLabel(info) : t, kmh: kmh, k: k, dur: dur, ease: ease, zx: zx, zy: zy, mv: mv, hand: hand,
      // ボールの一部でもストライクゾーン（本塁の幅×ひざ頭の下〜肩とベルトの中間）をかすめればストライク
      // ホームベースの形のゾーンに、ボールの一部でもかかればストライク（画面上の二次元で判定）
      inZone: BB.pitchPathHit({ zx: zx, zy: zy, mv: mv, hand: hand, ease: ease }),   // 画面に描かれる軌道のどこかで、一瞬でもベースにかすればストライク
      // 見かけの狙い（変化前の軌道の行き先）
      ax: zx - mv.dx, ay: zy - mv.dy
    };
  };

  // ---------- 天才 ----------
  // 天才の能力：p.genius（最初の1つ）と p.geniusX（2つ目以降）。複数の能力が天才になることもある
  BB.geniusKinds = function (p) { return p && p.genius ? [p.genius].concat(p.geniusX || []) : []; };
  BB.isG = function (p, k) { return !!p && (p.genius === k || (p.geniusX || []).indexOf(k) >= 0); };
  BB.geniusText = function (p) { return BB.geniusKinds(p).map(function (k) { return BB.GENIUS_LABEL[k]; }).join('・'); };
  BB.makeGenius = function (p, kind) {
    kind = kind || BB.pick(BB.GENIUS_KINDS);
    if (BB.isG(p, kind)) return p;
    if (!p.genius) p.genius = kind; else p.geniusX = (p.geniusX || []).concat([kind]);
    p[kind] = Math.min(BB.GENIUS_CAP, p[kind] + BB.ri(12, 22));
    if (kind === 'power') p.traj = Math.max(p.traj, 3);
    return p;
  };
  // 天才の抽選：ミート・パワー・走力を、能力ごとに独立して抽選する（ある能力が天才になっても、ほかの能力の確率は変わらない。
  //   2つ以上が同時に天才になる確率は、それぞれの確率の積になるので、重なるほど希少になる。重なったことによる特別な補正はない）
  BB.rollGenius = function (p) {
    BB.GENIUS_KINDS.forEach(function (k) { if (BB.chance(BB.GENIUS_RATE_EACH)) BB.makeGenius(p, k); });
    return p;
  };
  BB.statCap = function (p, k) { return BB.isG(p, k) ? BB.GENIUS_CAP : 100; };

  // ---------- 覚醒 ----------
  var POS_LEAN = { '投': ['arm'], '捕': ['arm', 'catch'], '一': ['power'], '二': ['field', 'meet'], '三': ['power', 'arm'], '遊': ['field', 'speed'], '左': ['power', 'meet'], '中': ['speed', 'field'], '右': ['arm', 'power'] };
  BB.rollAwakening = function (S, m) {
    var by = BB.byId(S), list = [];
    var pEach = BB.AWAKEN_PER_GAME / 9;
    m.us.lineup.forEach(function (e) {
      var p = by[e.pid]; if (!p || !chance(pEach)) return;
      // 覚醒：ミート・パワー・走力は必ず（100%）それぞれ5〜10上がる。弾道は50%で1段階上がる（上限4）
      var ups = [];
      ['meet', 'power', 'speed'].forEach(function (k) {
        var cap = BB.isG(p, k) ? BB.GENIUS_CAP : BB.AWAKEN_CAP;
        var before = p[k], g = BB.ri(BB.AWAKEN_GAIN[0], BB.AWAKEN_GAIN[1]);
        var after = Math.max(before, Math.min(cap, before + g));
        if (after > before) { p[k] = after; ups.push({ k: k, before: before, after: after }); if (BB.capUp) BB.capUp(p, k, after - before); }
      });
      if (p.traj < 4 && chance(0.5)) { ups.push({ k: 'traj', before: p.traj, after: p.traj + 1 }); p.traj++; }
      if (ups.length) { p.awakened = (p.awakened || 0) + 1; list.push({ pid: p.id, name: p.name, pos: e.pos, ups: ups }); var aw = {}; ups.forEach(function (u) { aw[u.k] = u.after - u.before; }); if (BB.logGrowth) BB.logGrowth(p, S.year, '覚醒（' + m.label + '）', aw); }
    });
    return list;
  };
})(globalThis.BB = globalThis.BB || {});
