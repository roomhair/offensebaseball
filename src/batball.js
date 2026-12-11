/* 打球の生成
 *   投球（コース・球種・球速）、スイングのタイミング、打者の能力（ミート・パワー・弾道・打球方向の傾向）から、
 *   打球の「当たり方」「打球速度」「打球角度」「方向」「飛距離」「滞空時間」「バウンド」「左右の曲がり」を連続的に決める。
 *   そのうえで、守備位置との位置関係（正面か、野手の間か、頭上か、手前か）から、どの野手がどれだけ処理しやすいかを求める。
 *   画面の打球の軌道（view3d.js）と、試合の結果（engine.js）は、ここで決めた同じ値を使う。
 *   単位：距離は本塁から（約3.3 = 1m）、角度は度、速度は km/h、時間は ms。 */
(function (BB) {
  'use strict';
  var U = 3.3, G = 9.81;
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var rnd = function () { return Math.random(); };
  var gauss = function () { return BB.gauss(); };
  var sig = function (x) { return 1 / (1 + Math.exp(-x)); };
  var FENCE = 330;
  // 打球の種類ごとの打球角度の範囲（度）
  var BAND = { ground: [-14, 7], line: [7, 21], fly: [21, 52], pop: [52, 80] };
  var OFFSPEED = { 'チェンジアップ': 1, 'スローボール': 1 };

  // ---------- 当たり方：打球の質 q と、バットのどこに当たったか ----------
  //   tn：タイミングのずれ（芯の幅で割った値。マイナス＝早い、プラス＝遅い）。連続値
  //   u：内角（＋）・外角（−）。s：バットの根元寄り（＋）・先端寄り（−）
  function contactOf(o) {
    var b = o.b, pit = o.pit || {}, tn = clamp(o.tn || 0, -3, 3);
    var inSide = pit.inSide || (o.side === '左' ? 1 : -1);
    var u = pit.zx != null ? clamp(pit.zx * inSide, -1.7, 1.7) : gauss() * 0.5;
    var zy = 0;   // 高さの概念はない（ゾーンは平面）。打球の角度・種類には投球位置の縦方向を使わない
    var kmh = pit.kmh || 125;
    var edgeF = 1 - 0.8 * clamp((Math.abs(u) - 0.6) / 0.4, 0, 1);   // 内角・外角ギリギリは、タイミングのずれによる質の低下を少し小さく
    var s = 0.5 * u + 0.2 * edgeF * clamp(tn, -2, 2) + gauss() * 0.18;
    var base = o.perfect ? 0.9 : (o.weak ? 0.3 : 0.62 + 0.12 * clamp(2 - Math.abs(tn), 0, 1));   // ちょうどから少し外れただけ（芯の幅の1〜2倍以内）なら、急に当たりが悪くならず、なだらかに下がる
    var q = base + 0.0014 * ((BB.effMeet ? BB.effMeet(b.meet) : b.meet) - 50) - 0.06 * (o.us ? BB.BAL.offQ : 1) * edgeF * Math.min(2.2, Math.abs(tn)) - 0.2 * Math.max(0, Math.abs(s) - 0.45) + gauss() * 0.07;
    // 変化の大きい球は芯を外しやすい（ミートが高いほど対応できる）
    if (pit.type && pit.type !== 'ストレート') { var brk = pit.k != null ? (pit.k - 40) / 60 : 0, kq = pit.type === 'チェンジアップ' ? BB.KIRE.chg.q : BB.KIRE.other.q; q -= kq * clamp(0.05 * brk * (1.2 - (b.meet - 50) / 100), -0.04, 0.08); }   // キレ：チェンジアップは数字で大きく、ほかの球種は少し
    if (!o.weak && (o.pull || 0) > 0) q += 0.07 * Math.min(1, o.pull);   // 引っ張りのタイミング：芯に近い、少し良い当たりになりやすい
    if (o.perfect) q = clamp(q, 0.8, 1); else if (o.weak) q = clamp(q, 0.1, 0.5); else q = clamp(q, 0.42, 0.93);
    if (o.fairPull) { q = clamp(0.70 + rnd() * 0.26 + 0.0014 * (b.meet - 50), 0.6, 0.95); s = 0; }   // 早めに引っ張ったフェア：芯に近い良い当たり
    var off = OFFSPEED[pit.type] || kmh <= 116, fast = kmh >= 138, tag = '';
    if (tn < -0.8 && off && q < 0.7) tag = '泳いだ';
    else if (tn > 0.9 && fast && q < 0.62) tag = '差し込まれた';
    else if (s > 0.55 && q < 0.78) tag = tn > 0.4 ? '詰まった' : '根元';
    else if (s < -0.55 && q < 0.78) tag = '先端';
    else if (q < 0.36) tag = '打ち損じ';
    else if (q >= 0.88) tag = '芯';
    return { q: q, s: s, u: u, zy: zy, tag: tag, kmh: kmh, tn: tn };
  }

  // ---------- 打球速度（km/h）：パワーと当たりの質、投球の球速で決まる。パワーが低くても芯なら鋭く、パワーが高くても打ち損じは弱い ----------
  function speedOf(o, c) {
    var adj = { '詰まった': -8, '根元': -8, '差し込まれた': -6, '先端': -6, '泳いだ': -4, '打ち損じ': -5, '芯': 4 }[c.tag] || 0;
    // 内角の球を引っ張れないと詰まって打球が失速する（内角ほど・引っ張れていないほど大きく）
    var jam = clamp(c.u, 0, 1.3) * clamp(-(o.pull || 0) * 1.5, 0, 1) * 8;   // 内角を最適より遅く振ると詰まって失速（最適なタイミングなら詰まらない）
    return clamp(50 + 0.42 * (BB.effPower ? BB.effPower(o.b.power) : o.b.power) + 62 * c.q + 0.1 * (c.kmh - 125) + adj - jam + gauss() * 4.5, 56, 168);
  }

  // ---------- 方向（度。マイナス＝三塁・左翼側、プラス＝一塁・右翼側。±43度がファウルライン） ----------
  function dirOf(o, c, kind) {
    var sgn = o.side === '右' ? -1 : 1;                    // 引っ張る向き（右打者は左へ）
    // 早めに引っ張ったフェア：引っ張り側（右打者は三塁方向・左打者は一塁方向）へ。約3割はライン際、残りは三遊間・一二塁間〜外野の引っ張
    if (o.fairPull) return sgn * (rnd() < 0.28 ? 35 + rnd() * 6.5 : 12 + rnd() * 22);
    // 打球方向は、「そのコースの最適なタイミングからのずれ」を、当たる範囲全体に対する位置 x（＋＝早い側、−＝遅い側。端が±1）にして、連続的に決める。
    //   角度（引っ張り側が＋、フェアゾーン全体は±42度）＝ コースによる基準（最適なタイミングで打てたとき：内角は引っ張り、真ん中はセンター、外角は逆方向）＋ 42度×x
    //   → 真ん中の球なら、確実に当たる範囲を三等分すると、早い1/3は引っ張り側、ちょうどの1/3はセンター方向、遅い1/3は逆方向になる。
    //   ライン際・三遊間・左中間右中間・センターなどは、この連続した角度（と小さなばらつき）の中で自然に細分化される
    if (o.dir0 != null) return clamp(sgn * clamp(o.dir0 + gauss() * 2.5 * (1 - c.q), -41.8, 41.8), -42, 42);   // スイングの結果で決まった角度（ライン際を含めて連続）
    // x：「確実に当たる範囲」（ちょうどの幅の1.5倍まで）を±1とした、ずれの位置（そこから外は、空振りが増えていく端の範囲）
    var tnv = c.tn || 0;
    var x = tnv < 0 ? Math.min(1.35, -tnv * (BB.EARLY_MUL || 1) / 1.5) : -Math.min(1.35, tnv * (BB.LATE_MUL || 1) / 1.5);
    var courseDir = clamp(c.u / 0.8, -1, 1);
    var mean = 28 * courseDir + 42 * x + 3 * (o.b.spray || 0);
    // ばらつき：芯で捉えた当たりほど小さい（細かな方向の違いが出る程度）
    var sd = (4 + 9 * (1 - c.q)) * (kind === 'ground' ? 1 : 1.1), d = mean + gauss() * sd;
    // フェアゾーンの端（ライン）を超えたぶんは、ライン際に寄せる（ライン際の打球になる）
    if (Math.abs(d) > 42) d = (d > 0 ? 1 : -1) * (42 - Math.abs(gauss()) * 3.5);
    return clamp(sgn * d, -42, 42);
  }

  // ---------- 打球角度：弾道、投球の高さ、当たりの質で、種類ごとの範囲の中のどこになるかが決まる ----------
  function angleOf(o, c, kind) {
    var band = BAND[kind], mu = 0.5 + 0.14 * (o.b.traj - 2.2) + 0.15 * clamp(c.zy, -1.2, 1.2);
    if (kind === 'ground') mu -= (c.tag === '先端' || c.tag === '打ち損じ') ? 0.12 : 0;
    if (kind === 'fly' || kind === 'pop') mu += (c.tag === '打ち損じ' || c.tag === '根元') ? 0.1 : 0;
    var sd = 0.2 + 0.18 * (1 - c.q);
    var f = clamp(mu + gauss() * sd, 0.02, 0.98);
    return band[0] + f * (band[1] - band[0]);
  }

  // ---------- 打球の物理（飛距離・滞空時間・頂点・バウンド・曲がり） ----------
  function physics(bb, o, c) {
    var v = bb.v / 3.6, th = bb.angle * Math.PI / 180, sin = Math.sin(th), kind = bb.kind, sgn = o.side === '右' ? -1 : 1;
    if (kind === 'ground') {
      var through = 170 + rnd() * 80 + (bb.v - 100) * 0.4;                 // 内野を抜けたあとの落下（転がり止まる）位置
      bb.D = clamp(through, 150, 290);
      bb.hang = clamp(bb.D / (v * U * 0.95) * 1000, 650, 4200);
      bb.bounce = clamp((2.5 + 1.2 * (bb.angle + 8)) * clamp(115 / bb.v, 0.8, 1.25), 1.5, 15);   // 高く跳ねるのは角度が高めで速すぎないゴロ
      bb.nb = bb.angle > 2 ? 2 + (rnd() < 0.5 ? 1 : 0) : 3 + (bb.angle < -6 ? 1 : 0);
      bb.decel = clamp(1.1 + 1.6 * (1 - clamp((bb.v - 60) / 90, 0, 1)), 1.1, 2.7);                  // 弱い打球ほど途中で急に減速する
      bb.peak = 0; bb.curve = 0; bb.arc = 0;
    } else if (kind === 'line') {
      bb.D = clamp(v * v / G * Math.sin(2 * th) * 0.80 * U * 1.7, 85, 335);   // 落ちたあとも弾んで伸びる分を含む
      bb.hang = clamp(2 * v * sin / G * 1000 * 0.9 + 350, 700, 2600);
      bb.peak = clamp((v * sin) * (v * sin) / (2 * G) * 0.85 * U * 1.8, 4, 70);
      bb.arc = 0.35; bb.bounce = 0; bb.nb = 0; bb.decel = 1.3;
    } else {
      var kd = 0.72 - (bb.angle > 38 && bb.v < 100 ? 0.12 : 0);             // 角度が高く打球が遅いと失速して手前に落ちる
      bb.D = clamp(v * v / G * Math.sin(2 * th) * kd * U * (1 + gauss() * 0.04), 18, 400);
      bb.hang = clamp(2 * v * sin / G * 1000 * 0.9, 1500, 7200);
      bb.peak = clamp((v * sin) * (v * sin) / (2 * G) * 0.85 * U * 1.8, 30, 170);
      bb.arc = kind === 'pop' ? 1.2 : 1; bb.bounce = 0; bb.nb = 0; bb.decel = 1;
    }
    // 左右の曲がり：早いと引っ張り側へ巻き込み、遅いと逆方向へ切れる（飛んでいく途中で膨らむ。落下点はそのまま）
    // 左右の曲がりはなし：打球は、打った方向のまま、まっすぐ飛ぶ（落下点へ一直線）
    bb.curve = 0;
    var r = bb.dir * Math.PI / 180;
    bb.L = [Math.sin(r) * bb.D, Math.cos(r) * bb.D];
    return bb;
  }

  // ---------- 打球タイプ（見た目と実況の名前） ----------
  function subOf(bb) {
    var k = bb.kind, v = bb.v, a = bb.angle, line = Math.abs(bb.dir) > 36 ? (bb.dir < 0 ? '三塁線' : '一塁線') : '';
    if (k === 'ground') {
      if (line) return line + 'ぎわのゴロ';
      if (v >= 135 && a < 0) return '低く速いゴロ';
      if (v >= 128) return '強いゴロ';
      if (v < 80) return 'ボテボテのゴロ';
      if (a >= 1.5 && v < 125) return '高く跳ねるゴロ';
      if (v < 96) return '弱いゴロ';
      return '普通のゴロ';
    }
    if (k === 'line') {
      if (line) return line + 'ぎわのライナー';
      if (bb.D >= 295 && a >= 10) return '頭上を越えるライナー';
      if (v >= 135) return '強烈なライナー';
      if (v < 95) return '弱いライナー';
      if (a < 10.5) return '低い弾道のライナー';
      if (a >= 16) return '高めのライナー';
      return '普通のライナー';
    }
    if (k === 'pop') {
      if (bb.D < 34) return 'ファウルフライ';
      if (a >= 68) return '高く上がるポップフライ';
      if (bb.D >= 85) return '内野フライ';
      return 'ポップフライ';
    }
    if (bb.D < 100) return '内野フライ';
    if (bb.D >= 305) return '伸びて頭上を越えるフライ';
    if (a >= 36 && v < 98 && bb.D < 215) return '失速して落ちるフライ';
    if (a >= 44) return '高く上がるフライ';
    if (bb.hang >= 4300) return '滞空時間の長いフライ';
    if (bb.D < 168) return '浅いフライ';
    if (a < 27 && v >= 105) return '低く伸びるフライ';
    return '普通の外野フライ';
  }

  // ---------- 打球を1つ作る ----------
  //   o: {kind, b, weak, perfect, pull, boost, tn, pit, side, hr}
  BB.makeBall = function (o) {
    var kind = o.kind, c = contactOf(o), bb = { kind: kind, q: c.q, tag: c.tag, tn: c.tn, hr: !!o.hr, side: o.side, fairPull: !!o.fairPull };
    bb.v = speedOf(o, c);
    if (kind === 'pop') bb.v = Math.max(44, bb.v * 0.68);      // 打ち上げた当たりは、飛ぶ速さが落ちる
    if (o.hr) {                                                            // 本塁打：フェンスを越える強い打球
      bb.kind = kind = 'fly'; bb.v = clamp(Math.max(bb.v, 112 + 0.3 * o.b.power + 12 * c.q + gauss() * 5), 118, 168);
      bb.angle = 22 + rnd() * 16 + (o.b.traj - 2) * 2.5;
      bb.dir = dirOf(o, c, kind); bb.dir = clamp(bb.dir, -40, 40);
      physics(bb, o, c);
      var need = FENCE + 18 + rnd() * 60; if (bb.D < need) bb.D = need; bb.D = Math.min(bb.D, 430);
      bb.L = [Math.sin(bb.dir * Math.PI / 180) * bb.D, Math.cos(bb.dir * Math.PI / 180) * bb.D];
      bb.hang = clamp(Math.max(bb.hang, 3300), 3300, 6500); bb.peak = Math.max(bb.peak, 95);
      bb.sub = '本塁打'; return bb;
    }
    bb.angle = angleOf(o, c, kind); bb.dir = dirOf(o, c, kind);
    physics(bb, o, c);
    if (kind === 'pop' && rnd() < 0.09) { bb.D = 12 + rnd() * 20; bb.L = [Math.sin(bb.dir * Math.PI / 180) * bb.D, Math.cos(bb.dir * Math.PI / 180) * bb.D]; bb.hang = Math.min(bb.hang, 2800); bb.peak = Math.max(bb.peak, 90); } // 後ろへ高く上がる（捕手が捕る）
    if (kind === 'fly' && bb.D < 62) { bb.kind = kind = 'pop'; bb.arc = 1.2; } else if (kind === 'pop' && bb.D >= 135) { bb.kind = kind = 'fly'; bb.arc = 1; }
    if (kind !== 'ground' && bb.D > FENCE - 18) { bb.D = FENCE - 18 - rnd() * 30; bb.L = [Math.sin(bb.dir * Math.PI / 180) * bb.D, Math.cos(bb.dir * Math.PI / 180) * bb.D]; } // 本塁打にならない打球はフェンス手前
    bb.sub = subOf(bb);
    return bb;
  };

  // ---------- 守備との位置関係 ----------
  var INF = ['三', '遊', '二', '一', '投'];
  //   各野手が、この打球をどれだけ処理できるか（0〜1）を求め、いちばん処理できる野手と、誰にも処理されない度合い g（0〜1）を返す
  BB.ballGeo = function (bb, d) {
    var SPOT = BB.SPOT, kind = bb.kind, tanD = Math.tan(bb.dir * Math.PI / 180), best = '', pb = -1, near = '', sb = -1e9, pass = 1;
    function F(pos) { return d.byPos[pos] || { field: 45, speed: 50, arm: 45, catch: 45 }; }
    // p：その野手が処理できる度合い。score：打球にどれだけ近いか（誰も届かないときに、いちばん近い野手を選ぶ）
    function consider(pos, p, score, skipPick) { pass *= (1 - p); if (!skipPick) { if (p > pb) { pb = p; best = pos; } if (score > sb) { sb = score; near = pos; } } }
    if (kind === 'ground') {
      INF.forEach(function (pos) {
        var sp = SPOT[pos], f = F(pos), xr = tanD * sp[1], lat = Math.abs(xr - sp[0]);
        var R = 21 * clamp(118 / bb.v, 0.72, 1.45) * ((pos === '三' || pos === '一') ? 1.4 : 1);   // 三塁・一塁は線に近く、守備範囲の幅が広い
        if (pos === '投') R = (6 + (bb.v < 88 ? 11 : 0)) * clamp(118 / bb.v, 0.8, 1.3); // 投手は、弱い打球だけ届く
        consider(pos, sig((R - lat) / 4), R - lat, pos === '投' && bb.v >= 92); // 投手は、速い打球では「処理する野手」には選ばない
      });
    } else if (kind === 'line') {
      var th = Math.tan(bb.angle * Math.PI / 180);
      INF.forEach(function (pos) {
        var sp = SPOT[pos], f = F(pos), lat = Math.abs(tanD * sp[1] - sp[0]);
        var z = sp[1] * th * (1 - sp[1] / Math.max(bb.D, sp[1] + 1)) * 1.4;     // 野手の位置での打球の高さ
        var R = (pos === '投' ? 8 : 17), H = pos === '投' ? 8 : 11.5;
        consider(pos, bb.D < sp[1] ? 0 : sig((R - lat) / 3.5) * sig((H - z) / 2.2) * (pos === '投' ? 0.4 : 1), R - lat - Math.max(0, z - H) * 2, pos === '投');
      });
      ['左', '中', '右'].forEach(function (pos) {
        var sp = SPOT[pos], f = F(pos), dist = Math.hypot(bb.L[0] - sp[0], bb.L[1] - sp[1]) * OFX[pos], R = 24 + 11 * bb.hang / 1000;
        consider(pos, sig((R - dist) / 7), R - dist - (bb.D < 150 ? 40 : 0));
      });
    } else {
      var shortBall = bb.D < 172, cand = ['左', '中', '右'].concat(INF.filter(function (x) { return shortBall || x !== '投'; }), ['捕']);
      cand.forEach(function (pos) {
        var sp = SPOT[pos], f = F(pos), dist = Math.hypot(bb.L[0] - sp[0], bb.L[1] - sp[1]) * (OFX[pos] || 1), R, bonus = 0;
        if ('左中右'.indexOf(pos) >= 0) R = 26 + 14 * bb.hang / 1000;
        else if (shortBall) R = Math.max(36, 14 + 20 * bb.hang / 1000);   // 内野に上がったフライ：滞空時間のあいだに、内野手が走って追いつける範囲（時間が長いほど広い）
        else { R = 12; bonus = -60; }          // 深い飛球は内野手の守備範囲ではない
        if (pos === '捕') { R = bb.kind === 'pop' && bb.D < 34 ? 26 : 0; bonus = R > 0 ? 0 : -300; }
        consider(pos, R <= 0 ? 0 : sig((R - dist) / (bb.kind === 'pop' ? 5 : 7)), R - dist + bonus);
      });
    }
    return { pos: (pb > 0.08 ? best : near) || (kind === 'fly' ? '中' : '遊'), p: pb, g: clamp(pass, 0, 1) };
  };
  // 打球の種類ごとの g の平均（ヒット率が従来から大きく変わらないよう、g の平均からのずれでヒット率を増減させる）
  var OFX = { '左': 0.88, '中': 1.15, '右': 0.88 }; // 外野の守備範囲の補正（中堅に集まりすぎないよう、左右をやや広く・中をやや狭く）
  // ゴロの内野安打：内野手が捕ったゴロのうち、内野安打（一塁セーフ）になる割合（%。走者なし＝一塁へ投げる場面の平均）。内野安打はヒットに上乗せなので、足の速さで打率が上がりすぎないよう、速い側はなだらかに
  //   走力40で約2.9%、50で約7.1%、60で約11.4%、70で約15.7%、80で20%、90で約23.6%、100で約27.1%（100超は1につき約0.36%ずつ）。40未満は1につき約0.29%ずつ下がり、最低0%
  BB.INF_BASE_T = [[40, 20 / 7], [50, 50 / 7], [60, 80 / 7], [70, 110 / 7], [80, 20], [90, 165 / 7], [100, 190 / 7]];
  BB.infieldBase = function (speed) {
    var T = BB.INF_BASE_T;
    if (speed >= 100) return (190 / 7 + (speed - 100) * 2.5 / 7) / 100;
    if (speed <= 40) return Math.max(0, 20 / 7 + (speed - 40) * 2 / 7) / 100;
    for (var i = 1; i < T.length; i++) if (speed <= T[i][0]) return (T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (speed - T[i - 1][0]) / (T[i][0] - T[i - 1][0])) / 100;
    return 1.9 / 7;
  };
  // 打球が向かった方向ごとの内野安打の出やすさ（一塁側・センター方向＝一塁手・二塁手・遊撃手・投手の前は出にくく、三塁側は従来どおり）
  // 走力70以上は従来どおり（係数なし）。走力60以下で係数が全部かかり、60〜70の間はなだらかに従来へ戻す
  function infPosF(pos, speed) { var f = BB.INF_POS_F[pos] || 1, w = Math.max(0, Math.min(1, (70 - speed) / 10)); return 1 - (1 - f) * w; }
  BB.INF_POS_F = { '三': 1.0, '遊': 0.6, '二': 0.65, '一': 0.8, '投': 0.8 };
  // 打球の状況による補正：弱い・ボテボテは出やすく、強い当たりは出にくい／野手の移動距離が長い（間・線ぎわ）は出やすく、正面は出にくい。走力による基本確率は掛け算なので差は消えない
  // 内野安打の「打球の状況による補正」：守備側が、打球を捕って一塁へ投げ終えるまでの時間（打球処理時間）が長いほど、内野安打になりやすい。
  //   処理時間 ＝ 打球が捕球位置に届くまで ＋ 捕球・持ち替え（守備力・横に動く距離）＋ 一塁への送球（捕球位置から一塁までの距離・肩力）。
  //   走力そのものの効き（基本確率）とは別に、個々のプレーでの出やすさだけを上下させる（走力ごとの平均は infNorm でそろえる）
  var FB = [63.6, 63.6];   // 一塁ベースの位置
  BB.INF_T = { kappa: 1.6, t0: 3.6, field0: 0.5, fieldPer: 0.0045, runU: 22, release: 0.3, throw0: 28, throwPer: 0.28 };
  BB.infieldChain = function (bb, pos, f, tgt) {
    var T = BB.INF_T, SPOT = BB.SPOT, sp = SPOT[pos] || [0, 100], xr = Math.tan(bb.dir * Math.PI / 180) * sp[1];
    var rt = BB.fielderReachT ? BB.fielderReachT(bb, sp[1], pos === '三' || pos === '一') + 2 : 25;
    var lat = clamp(xr - sp[0], -rt, rt), cx = sp[0] + lat, cy = sp[1];                                   // 捕球位置（野手の守備範囲の中）
    var dd = clamp(0.15 + (clamp(bb.decel || 1.3, 1.1, 2.7) - 1.1) / 1.6 * 0.35, 0.12, 0.5);              // 転がり抵抗による減速
    var tBall = Math.hypot(cx, cy) / Math.max(20, bb.v / 3.6 * U * 0.95 * (1 - dd / 2));                  // 打球が捕球位置に届くまでの時間（秒）
    var field = f && f.field != null ? f.field : 50, arm = f && f.arm != null ? f.arm : 50;
    var tField = Math.max(0.2, T.field0 - T.fieldPer * (field - 50)) + Math.max(0, Math.abs(lat) / T.runU - tBall * 0.85); // 守備力が高いほど素早く処理。打球が来るまでに横へ動ききれない分だけ遅れる
    var to = tgt || FB, tThrow = T.release + Math.hypot(to[0] - cx, to[1] - cy) / ((T.throw0 + T.throwPer * (arm - 50)) * U);   // 送球時間：投げる先（ふつうは一塁。走者がいればフォースの塁）から遠い位置で捕るほど、肩力が弱いほど長い
    return { tBall: tBall, tField: tField, tThrow: tThrow, total: tBall + tField + tThrow, cx: cx, cy: cy };
  };
  BB.infieldMod = function (bb, geo, pos, f, tgt, lead) {
    var c = BB.infieldChain(bb, pos, f, tgt);
    return clamp(Math.exp(BB.INF_T.kappa * (c.total + (lead || 0) - BB.INF_T.t0)), 0.2, 5);
  };
  // 打球ごとの上限（ヒットになる確率）で頭打ちになる分を補い、全ゴロの平均が基本確率になるようにそろえる係数（走力ごと。試合の実測でそろえた）
  BB.infNorm = function (speed) { var T = [[40, 1.015], [50, 0.992], [60, 0.979], [70, 0.726], [80, 0.755], [90, 0.717], [100, 0.761], [120, 0.80]]; if (speed <= T[0][0]) return T[0][1]; for (var i = 1; i < T.length; i++) if (speed <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (speed - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[T.length - 1][1]; };
  // 内野手が捕ったゴロで、打者が一塁でセーフになる確率：打者の走力・打球の状況（捕るまでの時間・一塁までの距離）・守備
  BB.infieldHitProb = function (speed, bb, geo, pos, f) { return BB.infieldBase(speed) * infPosF(pos, speed) * BB.infieldMod(bb, geo, pos, f) * BB.infNorm(speed); };
  // フォースの塁へ向かう走者がセーフになる確率（同じ尺度）：その走者の走力・リード（エンドランならさらに有利）・捕った地点からその塁までの距離
  BB.BASE_XY = { 2: [0, 127.2], 3: [-63.6, 63.6], 4: [0, 0] };
  BB.INF_LEAD = 0.3; BB.INF_LEAD_HR = 0.6;   // 走者のリードによる有利（秒）／ヒットエンドランで走っているときの上乗せ（秒）
  BB.FORCE_PREF = 0.02;   // 先の走者を優先する度合い：フォースの塁でアウトにできる見込みが一塁とほぼ同じ（この差まで）なら、先の走者を狙う
  BB.forceSafeProb = function (speed, bb, geo, pos, f, to, hitRun) {
    return BB.infieldBase(speed) * BB.infieldMod(bb, geo, pos, f, BB.BASE_XY[to], BB.INF_LEAD + (hitRun ? BB.INF_LEAD_HR : 0)) * BB.infNorm(speed);
  };
  BB.GMEAN = { ground: 0.16, line: 0.32, fly: 0.021, pop: 0.7 };
  // 内野へのゴロが内野を抜けるヒットになる確率の倍率（全員同じ。走力は関係しない）。以前の仕組みでは「ゴロのヒットの合計」から内野安打の分を差し引いたものが抜けるヒットだったので、
  //   その頃の割合（走力50の選手で約2割）にそろえる
  BB.INF_THRU_F = 0.74;
  BB.FLY_DMEAN = 280;   // 外野フライの平均の落下距離（本塁打の出やすさの補正の基準）
  BB.G_K = { ground: 0.55, line: 0.55, fly: 0.5, pop: 0.3 };

  // ---------- 打球をアニメーション用の値にそろえる ----------
  //   res.ball を、打球の落下点・滞空時間・頂点・バウンド・曲がりに置き換える。
  //   アウトは捕球する野手のところ（届く範囲）、ヒットは野手のいないところに落とす
  // 落ちたあとの転がりまで含めた到達距離（画面の転がり：落下距離÷滞空時間×約270）。フェンス（330）まで届くかの判定に使う
  BB.hitReach = function (bb) { return bb.D + clamp(bb.D / Math.max(bb.hang, 800) * 269, 12, 70); };
  // 野手が時間内に追いつけそうな横の幅（打球の速さと野手の位置から）
  BB.fielderReachT = function (bb, y, third) { var t = y / Math.max(30, 0.917 * bb.v * 0.88); return (10 + 20 * t) * (third ? 1.25 : 1); };
  BB.avoidFielders = function (to, kind, bb) {
    var SPOT = BB.SPOT, v = bb.v || 110;
    if (kind === 'ground') {
      // 野手のいる深さでの横のずれ（守備範囲の幅より内側なら、間の方へ向きを変える）
      var dl = Math.hypot(to[0], to[1]) || 1, tn = to[0] / Math.max(to[1], 1), hits = ['三', '遊', '二', '一'];
      for (var it = 0; it < 4; it++) {
        var worst = null, wl = 99;
        hits.forEach(function (pos) { var sp = SPOT[pos]; if (to[1] < sp[1]) return; var R = Math.max(21 * clamp(118 / v, 0.72, 1.45) * ((pos === '三' || pos === '一') ? 1.4 : 1), 0.7 * BB.fielderReachT(bb, sp[1], pos === '三' || pos === '一')) + 3, lat = Math.abs(tn * sp[1] - sp[0]); if (lat < R && lat - R < wl) { wl = lat - R; worst = { sp: sp, R: R, lat: lat }; } });
        if (!worst) break;
        // 野手の左右どちらか近い側へ、守備範囲の外まで向きをずらす
        var side = (tn * worst.sp[1] - worst.sp[0]) >= 0 ? 1 : -1, nx = worst.sp[0] + side * (worst.R + 2);
        tn = nx / worst.sp[1];
        var ny = Math.sqrt(dl * dl / (1 + tn * tn)); to = [tn * ny, ny];
      }
      return to;
    }
    // 飛球・ライナー：外野手・内野手が届く範囲にあれば、その外へ押し出す（手前か奥へ）
    var R0 = 24 + 11 * (bb.hang || 2000) / 1000;
    ['左', '中', '右', '三', '遊', '二', '一'].forEach(function (pos) {
      var sp = SPOT[pos], dx = to[0] - sp[0], dy = to[1] - sp[1], d = Math.hypot(dx, dy), R = ('左中右'.indexOf(pos) >= 0 ? R0 : 15) + 4;
      if (d < R) {
        var k = (R + 2) / Math.max(d, 1); if (d < 1) { dx = 0; dy = -1; k = R + 2; }
        // 手前に落とすか、横へずらす（奥へ押し出して長打の距離になってしまわないよう、元の落下距離より深くしない）
        var nx = sp[0] + dx * k, ny = sp[1] + dy * k, dd = Math.hypot(nx, ny), lim = (bb.D || dd) + 6;
        if (dd > lim) { var f = lim / dd; nx *= f; ny *= f; }
        to = [nx, ny];
      }
    });
    return to;
  };
  BB.shapeBall = function (res, bb, pos, isOut, d) {
    var SPOT = BB.SPOT, kind = bb.kind === 'fly' && res.hitType === 'HR' ? 'fly' : bb.kind, to = bb.L.slice(), sp = SPOT[pos] || [0, 100];
    // 飛球・ライナーのヒットは、内野のすぐ前ではなく「内野を越えた先（外野の前）」に落とす（内野安打に見えないように）
    if (!isOut && (kind === 'fly' || kind === 'line') && res.hitType !== 'HR') { var hd = Math.hypot(to[0], to[1]); if (hd < 172) { var sc = (176 + rnd() * 18) / Math.max(hd, 1); to = [to[0] * sc, to[1] * sc]; } }
    if (isOut) {
      // 内野手がさばく打球：野手が打球の速さに間に合う横の幅の中で捕る（野手が打球によって極端に速く動く、をなくす）
      if (kind === 'ground') { var xr = Math.tan(bb.dir * Math.PI / 180) * sp[1], rt = BB.fielderReachT(bb, sp[1], pos === '三' || pos === '一') + 2; to = [sp[0] + clamp(xr - sp[0], -rt, rt), sp[1] + (rnd() - 0.5) * 8]; }
      else if (kind === 'line' && '三遊二一投'.indexOf(pos) >= 0) { var xr2 = Math.tan(bb.dir * Math.PI / 180) * sp[1], rt2 = BB.fielderReachT(bb, sp[1], pos === '三' || pos === '一') + 2; to = [sp[0] + clamp(xr2 - sp[0], -rt2, rt2), sp[1]]; }
      else {
        var dx = to[0] - sp[0], dy = to[1] - sp[1], dist = Math.hypot(dx, dy), reach = Math.max(14, 0.9 * (26 + 14 * bb.hang / 1000));
        if (pos === '捕') to = [(rnd() - 0.5) * 12, -(5 + rnd() * 8)];
        else if (dist > reach && '左中右'.indexOf(pos) >= 0) to = [sp[0] + dx / dist * reach, sp[1] + dy / dist * reach];
      }
    }
    // ヒットの打球は、野手が届くところには落とさない（取れそうな打球が動かずヒットになる、をなくす）：野手の守備範囲に入っていたら、その外（間・頭上・手前）へずらす
    if (!isOut && res.hitType !== 'HR' && (kind === 'ground' || kind === 'line' || kind === 'fly')) to = BB.avoidFielders(to, kind, bb);
    if (!isOut && res.hitType !== 'HR' && (kind === 'fly' || kind === 'line')) { var h2 = Math.hypot(to[0], to[1]); if (h2 < 172) { var s2 = (176 + rnd() * 8) / Math.max(h2, 1); to = [to[0] * s2, to[1] * s2]; } }   // 避けたあとも、内野の中には落とさない
    var ball = { to: to, arc: bb.arc, kind: kind === 'ground' || kind === 'line' || kind === 'fly' || kind === 'pop' ? kind : 'fly', q: clamp((bb.v - 55) / 110, 0.25, 1), bbq: bb.q };
    if (res.hitType === 'HR') ball.arc = 1.4;
    ball.hang = bb.hang; ball.peak = bb.peak; ball.bounce = bb.bounce; ball.nb = bb.nb; ball.decel = bb.decel; ball.curve = bb.curve;
    ball.sub = bb.sub; ball.tag = bb.tag; ball.v = Math.round(bb.v); ball.angle = Math.round(bb.angle); ball.dir = Math.round(bb.dir);
    if (isOut && kind === 'ground') { var dd0 = clamp(0.15 + (clamp(bb.decel || 1.3, 1.1, 2.7) - 1.1) / 1.6 * 0.35, 0.12, 0.5); ball.hang = clamp(Math.hypot(to[0], to[1]) / (bb.v / 3.6 * U * 0.95 * (1 - dd0 / 2)) * 1000, 500, 3600); } // 転がり抵抗でゆっくりになる分、到達までの時間は少し長い
    if (res.ball && res.ball.hit != null) ball.hit = res.ball.hit;
    // ヒットになる地上の打球で、野手が時間内に近づけそうなら、その野手が追う（まったく動かず抜けていく、をなくす）
    if (!isOut && res.hitType !== 'HR' && (kind === 'ground' || (kind === 'line' && bb.D < 185 && bb.angle < 14)) && to[1] > 40) { // 外野へ飛ぶライナー・頭を越える打球には、内野手は動かない（打った瞬間に届かないと分かる）
      var nearPos = null, nl = 1e9, tn2 = to[0] / Math.max(to[1], 1);
      ['三', '遊', '二', '一'].forEach(function (pos2) { var sp2 = SPOT[pos2]; if (to[1] < sp2[1]) return; var lat2 = Math.abs(tn2 * sp2[1] - sp2[0]); if (lat2 < BB.fielderReachT(bb, sp2[1], pos2 === '三' || pos2 === '一') + 14 && lat2 < nl) { nl = lat2; nearPos = pos2; } });
      if (nearPos) ball.near = nearPos;
    }
    res.ball = ball; res.bb = bb;
    return res;
  };

  // ---------- 実況の言葉：当たり方と打球タイプ ----------
  var TAG_PHRASE = { '詰まった': '詰まった当たり', '根元': 'バットの根元に当たった打球', '差し込まれた': '差し込まれた当たり', '泳いだ': 'タイミングを外されて泳いだ当たり', '先端': '先っぽに当たった打球', '打ち損じ': '打ち損じの弱い当たり', '芯': '芯で捉えた強烈な当たり' };
  BB.ballLead = function (bb) { return bb && bb.tag ? TAG_PHRASE[bb.tag] || '' : ''; };
  // 打球の名前（ゴロ・ライナー・フライ）の前につける形容。既存の文章の最初の「ゴロ／ライナー／フライ」に付ける
  var ADJ = {
    '強いゴロ': '強い', '低く速いゴロ': '低く速い', 'ボテボテのゴロ': 'ボテボテの', '高く跳ねるゴロ': '高く跳ねる', '弱いゴロ': '弱い',
    '三塁線ぎわのゴロ': '三塁線ぎわの', '一塁線ぎわのゴロ': '一塁線ぎわの',
    '強烈なライナー': '強烈な', '弱いライナー': '弱い', '低い弾道のライナー': '低い弾道の', '高めのライナー': '高めの', '頭上を越えるライナー': '頭上を襲う',
    '三塁線ぎわのライナー': '三塁線ぎわの', '一塁線ぎわのライナー': '一塁線ぎわの',
    '高く上がるフライ': '高く上がった', '浅いフライ': '浅い', '低く伸びるフライ': '低く伸びる', '滞空時間の長いフライ': '滞空時間の長い', '失速して落ちるフライ': '失速して落ちる', '伸びて頭上を越えるフライ': '伸びていく'
  };
  BB.ballAdj = function (bb) { return bb ? ADJ[bb.sub] || '' : ''; };
  BB.describeText = function (text, bb, withLead) {
    if (!bb || !text) return text;
    var adj = BB.ballAdj(bb), t = text;
    if (adj) t = t.replace(/(ゴロ|ライナー|フライ)/, adj + '$1');
    var lead = withLead ? BB.ballLead(bb) : '';
    return lead ? lead + '、' + t : t;
  };

  // ---------- ファウルの打球（種類・方向・高さに幅を持たせる） ----------
  //   タイミングのずれ・コース・当たりの質から、後ろへ高く上がる、一塁線・三塁線沿いのライナー、転がって切れるゴロ、高く上がるファウルフライ
  // ファウル：タイミングで向きが決まる（早い＝引っ張り側、遅い＝流し側。これは厳守）。種類は、ライン際ぎりぎり・外野のファウルスタンド・
  //   内野ファウルフライ・バックネット方向・ゴロ・ライナー・高いフライなど。
  BB.foulBall = function (o) {
    var c = contactOf({ b: o.b, weak: false, perfect: !!(o.perfect && o.dir0 != null && Math.abs(o.dir0) > 42), pull: o.pull, tn: o.tn, pit: o.pit, side: o.side });   // 完璧なタイミングで捉えて、方向がラインの外へ出ただけのファウルは、いい当たり（質が高い）のまま
    var pull = o.pull == null ? (rnd() * 2 - 1) : o.pull, sgn = o.side === '右' ? -1 : 1;   // sgn：引っ張る側（右打者は三塁側＝−）
    var v = speedOf(o, c), zyn = clamp(c.zy, -1.2, 1.2);
    var pulled = pull >= 0, side = pulled ? sgn : -sgn, a = Math.min(1, Math.abs(pull));  // side：ファウルになる側（−＝三塁側、＋＝一塁側）
    var sname = side < 0 ? '三塁' : '一塁', ball;
    var edgeDir = o.dir0 != null && Math.abs(o.dir0) > 42;   // 方向がラインの外に出た：ライン際ぎりぎりのファウルが多い（ラインから離れるほど、遠くへ切れていく）
    if (edgeDir) { pulled = o.dir0 > 0; side = pulled ? sgn : -sgn; sname = side < 0 ? '三塁' : '一塁'; a = Math.min(1, (Math.abs(o.dir0) - 42) / 14 + 0.3); }
    var back = !edgeDir && Math.abs(pull) < 0.25 && rnd() < 0.6;
    if (back) {
      ball = { to: [(rnd() - 0.5) * 16, -(6 + rnd() * 8)], arc: 1.4, kind: 'foul', back: true, hang: 1100 + rnd() * 700, sub: '後ろへのファウルフライ', fshort: '後方' };
    } else {
      // 種類の重み（高めはフライ・ライナー、低めはゴロが増える。引っ張りで強く振れているほど、深く・ライン際に）
      var wGround = clamp(0.2 - 0.18 * zyn, 0.04, 0.4) * (pulled ? 1 : 1.2), wLine = clamp(0.2 - 0.1 * zyn, 0.08, 0.36);
      var wEdge = 0.17 + 0.1 * a, wStand = pulled ? 0.08 + 0.18 * a : 0.03 + 0.07 * a, wInf = 0.12, wFly = 0.3;
      if (edgeDir) { var ex = Math.abs(o.dir0) - 42; wEdge = 3.2 * clamp(1 - ex / 18, 0.15, 1); }   // ラインのすぐ外ほど、ライン際ぎりぎりのファウル
      var tot = wGround + wLine + wEdge + wStand + wInf + wFly, r = rnd() * tot, kind;
      if ((r -= wGround) < 0) kind = 'ground'; else if ((r -= wLine) < 0) kind = 'line'; else if ((r -= wEdge) < 0) kind = 'edge'; else if ((r -= wStand) < 0) kind = 'stand'; else if ((r -= wInf) < 0) kind = 'inf'; else kind = 'fly';
      if (kind === 'ground') ball = { to: foulPt(side, 28 + rnd() * 40, 46 + 14 * a, 58 + 16 * a), arc: 0.05, kind: 'foul', hang: 900 + rnd() * 600, sub: 'ファウルになるゴロ', fshort: 'ゴロ' };
      else if (kind === 'line') ball = { to: foulPt(side, 90 + rnd() * 100, 46 + 6 * a, 56 + 22 * a), arc: 0.3, kind: 'foul', hang: 900 + rnd() * 400, sub: 'ファウルライナー', fshort: 'ライナー' };
      else if (kind === 'edge') {
        // 一塁線・三塁線のぎりぎり外（ラインのすぐ外側）
        var ty = rnd();
        if (ty < 0.4) ball = { to: foulPt(side, 50 + rnd() * 90, 45.6, 48.4), arc: 0.05, kind: 'foul', hang: 1000 + rnd() * 700, sub: sname + '線ぎりぎりのファウルゴロ', fshort: sname + '線ぎりぎり' };
        else if (ty < 0.7) ball = { to: foulPt(side, 110 + rnd() * 110, 45.6, 48.4), arc: 0.3, kind: 'foul', hang: 1000 + rnd() * 500, sub: sname + '線ぎりぎりのファウルライナー', fshort: sname + '線ぎりぎり' };
        else ball = { to: foulPt(side, 120 + rnd() * 140, 45.6, 48.8), arc: 0.8 + rnd() * 0.4, kind: 'foul', hang: 2200 + rnd() * 1800, sub: sname + '線ぎりぎりのファウルフライ', fshort: sname + '線ぎりぎり' };
      } else if (kind === 'stand') {
        // 外野のファウルスタンドに入る大きなファウル
        ball = { to: foulPt(side, 200 + rnd() * 110, 46 + 14 * a, 64), arc: 1.2 + rnd() * 0.4, kind: 'foul', hang: 3300 + rnd() * 1500, sub: sname + '側スタンドに入るファウル', fshort: sname + '側スタンド' };
      } else if (kind === 'inf') {
        ball = { to: foulPt(side, 35 + rnd() * 60, 47 + 14 * a, 70), arc: 1.3 + rnd() * 0.3, kind: 'foul', hang: 2200 + rnd() * 1300, sub: '内野の後ろへの高いファウルフライ', fshort: '内野ファウルフライ' };
      } else ball = { to: foulPt(side, (pulled ? 100 : 60) + rnd() * 90, 48 + 25 * a, 60 + 40 * a), arc: pulled ? 0.7 + rnd() * 0.5 : 0.9 + rnd() * 0.5, kind: 'foul', hang: 1700 + rnd() * 1500, sub: '高く上がるファウルフライ', fshort: '高いフライ' };
    }
    ball.tag = c.tag; ball.v = Math.round(v);
    return ball;
  };
  function foulPt(side, d, thMin, thMax) {
    var th = (thMin + rnd() * (thMax - thMin)) * Math.PI / 180;
    return [side * Math.sin(th) * d, Math.cos(th) * d];
  }
})(globalThis.BB = globalThis.BB || {});
