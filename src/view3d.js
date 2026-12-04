/* 球場の簡易3D描画：打席カメラ（投球）と、打球を追うカメラ
 * 座標：x=横（一塁側が+）、y=本塁から外野方向、z=高さ（単位ft）
 */
(function (BB) {
  'use strict';
  var W = 480, H = 440; // 本家の画面に近い縦横比（ほぼ正方形）
  // 打席の画面の大きさのバランス（本家の画面を計測：ホームベースの幅を1として
  //   画面幅の約10%・投手の高さ1.3・打者2.8・ボール0.24・影はボールの1.2〜1.5下）
  var PH = 2.33;                                   // ホームベースの半幅
  var BOX_IN = 4.2, BOX_OUT = 10.8, BOX_Y = 5.0;   // バッターボックス（内側・外側のx、前後の±y）
  var MOUND_R = 15;                                // マウンドの半径
  var PIT_SIZE = 2.0, BAT_SIZE = 1.65;            // 投手・野手／打者の絵の倍率
  var FENCE = 330;

  // ---------- カメラ ----------
  function cam(pos, tgt, focal) {
    var f = norm(sub(tgt, pos));
    var r = norm(cross(f, [0, 0, 1]));
    var u = cross(r, f);
    return { p: pos, f: f, r: r, u: u, F: focal || 420 };
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function lerp3(a, b, k) { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
  function toCam(c, q) { var d = sub(q, c.p); return [dot(d, c.r), dot(d, c.u), dot(d, c.f)]; }
  var NEAR = 2;
  function projC(c, v) { return [W / 2 + v[0] / v[2] * c.F, H / 2 - v[1] / v[2] * c.F, c.F / v[2]]; }
  function proj(c, q) { var v = toCam(c, q); if (v[2] < NEAR) return null; return projC(c, v); }
  // 近クリップつき多角形
  function polyPts(c, pts) {
    var cs = pts.map(function (q) { return toCam(c, q); });
    var out = [];
    for (var i = 0; i < cs.length; i++) {
      var a = cs[i], b = cs[(i + 1) % cs.length];
      var ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { var t = (NEAR - a[2]) / (b[2] - a[2]); out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), NEAR]); }
    }
    return out.map(function (v) { return projC(c, v); });
  }
  function fillPoly(ctx, c, pts, style) {
    var s = polyPts(c, pts); if (s.length < 3) return;
    ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
    for (var i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]);
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
  }
  function line3(ctx, c, a, b, style, w) {
    var s = polyPts(c, [a, b, b]); if (s.length < 2) return;
    ctx.strokeStyle = style; ctx.lineWidth = w || 2; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke();
  }
  function circ(cx, cy, r, n, a0, a1) {
    var pts = []; n = n || 24; a0 = a0 == null ? 0 : a0; a1 = a1 == null ? Math.PI * 2 : a1;
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.sin(a) * r, cy + Math.cos(a) * r, 0]); }
    return pts;
  }

  // ---------- 観客席（テクスチャ） ----------
  var crowdPat = null, crowdAnchor = null;
  function crowdPattern(ctx) {
    if (crowdPat) return crowdPat;
    // 観客：本家のように、頭と服の2色だけの小さなかたまりを並べる（一人ひとりは描き込まない）
    var c = document.createElement('canvas'); c.width = 60; c.height = 20;
    var g = c.getContext('2d');
    g.fillStyle = '#1e1e22'; g.fillRect(0, 0, 60, 20);
    var shirt = ['#e8c06a', '#d9653d', '#f0e6d2', '#c9a05a', '#6f9fd0', '#e8c06a', '#d9653d'], head = ['#e9c39b', '#c98f62', '#3a2a22'];
    var r = function (n) { return Math.floor(Math.random() * n); };
    for (var y = 0; y < 20; y += 10) for (var x = (y / 10) % 2 ? 3 : 0; x < 60; x += 6) {
      g.fillStyle = shirt[r(shirt.length)]; g.fillRect(x, y + 4, 5, 5);
      g.fillStyle = head[r(head.length)]; g.fillRect(x + 1, y + 1, 3, 3);
    }
    crowdPat = ctx.createPattern(c, 'repeat');
    return crowdPat;
  }

  // バックスクリーンの電光掲示板：実際の球場のスコアボードと同じ、イニングごとの得点表（1〜9回・R・H・E）と、B・S・O のランプ。
  //   （調べたこと：球場のスコアボードは、チーム名・イニングごとの得点・合計（R）・安打（H）・失策（E）・ボール／ストライク／アウトのカウントが基本）
  function drawBoardScore(ctx, c, corners) {
    var m = null; try { var S0 = BB.getState && BB.getState(); m = S0 && S0.match; } catch (e) { m = null; }
    if (!m || !m.R || !m.us || !m.them || !m.line) return;
    // 表示の時点の得点など（打った直後の結果が先に出てしまわないように。無ければ、いまの状態）
    var sn = BB.UI && BB.UI.boardSnap && BB.UI.boardSnap.ref === m ? BB.UI.boardSnap : null;
    if (sn) m = { us: m.us, them: m.them, usHome: m.usHome, R: sn.R, H: sn.H, E: sn.E, line: sn.line, inning: sn.inning, half: sn.half, balls: sn.balls, strikes: sn.strikes, outs: sn.outs, finished: sn.finished };
    var pts = polyPts(c, corners); if (pts.length < 4) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    var w = x1 - x0, h = y1 - y0; if (w < 20 || h < 12) return;
    var top = m.usHome ? 'them' : 'us', bot = m.usHome ? 'us' : 'them', nm = function (sd) { return (m[sd].name || '').charAt(0); };
    var n = 9, first = Math.max(0, Math.max(m.line.us.length, m.line.them.length, m.inning) - n);   // 延長に入ったら、直近の9回ぶんを出す
    var cols = 1.6 + n + 3, u = (w * 0.94) / cols, ox = x0 + w * 0.03;
    var rowH = h / 4.2, fs = Math.min(u * 0.95, rowH * 0.8);
    var rows = [y0 + h * 0.04 + rowH * 0.5, y0 + h * 0.04 + rowH * 1.5, y0 + h * 0.04 + rowH * 2.5];
    var AMBER = '#ffb347', DIM = '#a9722a';
    ctx.save();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = '700 ' + fs + 'px "Archivo", "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.shadowColor = 'rgba(255,170,60,.55)'; ctx.shadowBlur = Math.max(0.5, fs * 0.12);
    var cx = function (i) { return ox + u * (1.6 + i + 0.5); };   // 回の列（0〜n-1）、続けて R・H・E は n, n+1, n+2
    // 見出し（回・R・H・E）
    ctx.fillStyle = DIM;
    for (var i = 0; i < n; i++) ctx.fillText(String(first + i + 1), cx(i), rows[0]);
    ['R', 'H', 'E'].forEach(function (t, k) { ctx.fillText(t, cx(n + k), rows[0]); });
    // 各チーム
    [top, bot].forEach(function (sd, r) {
      var y = rows[r + 1], cur = !m.finished && BB.battingSide(m) === sd;
      ctx.fillStyle = AMBER; ctx.textAlign = 'center'; ctx.fillText(nm(sd), ox + u * 0.8, y);
      for (var i = 0; i < n; i++) {
        var v = m.line[sd][first + i];
        if (v == null) { if (cur && first + i === m.inning - 1) { ctx.fillStyle = DIM; ctx.fillText('•', cx(i), y); ctx.fillStyle = AMBER; } continue; }
        ctx.fillText(String(v), cx(i), y);
      }
      ctx.fillText(String(m.R[sd]), cx(n), y); ctx.fillText(String(m.H[sd]), cx(n + 1), y); ctx.fillText(String(m.E[sd]), cx(n + 2), y);
    });
    // B・S・O のランプ（下の段。試合が終わったら出さない）
    if (!m.finished) {
      var sfs = fs * 0.72;   // B・S・O の文字とランプは、得点の表より小さめ
      ctx.font = '700 ' + sfs + 'px "Archivo", "Noto Sans JP", "Hiragino Sans", sans-serif';
      var by = y0 + h * 0.04 + rowH * 3.5, rr = Math.max(0.8, sfs * 0.27), lamp = function (lx, on, col) {
        ctx.beginPath(); ctx.arc(lx, by, rr, 0, Math.PI * 2); ctx.fillStyle = on ? col : 'rgba(255,255,255,.12)'; ctx.shadowBlur = on ? rr * 1.5 : 0; ctx.shadowColor = col; ctx.fill();
      };
      var lx = ox + u * 0.3;
      [['B', 3, m.balls, '#4ade80'], ['S', 2, m.strikes, '#ffd23a'], ['O', 2, m.outs, '#ff5a5a']].forEach(function (g) {
        ctx.shadowBlur = 0; ctx.fillStyle = DIM; ctx.textAlign = 'left'; ctx.fillText(g[0], lx, by); lx += sfs * 0.85;
        for (var k = 0; k < g[1]; k++) { lamp(lx + rr, k < g[2], g[3]); lx += rr * 2.6; }
        lx += sfs * 0.7;
      });
    }
    ctx.restore();
  }

  // ---------- 球場の描画 ----------
  // セルルックの配色
  // 本家のように平らな色面：芝は1色、土は1色（ふちの濃い線なし）、外野の壁は青
  var GREEN = '#78a23a', GREEN2 = '#78a23a', GREEN_IN = '#78a23a', DIRT = '#d27838', DIRT_D = '#d27838', LINE = '#ffffff', WALL = '#3d63b0', WALL_TOP = '#33539a';
  function drawPark(ctx, c) {
    ctx.imageSmoothingEnabled = true;
    // 空：平らな水色（雲・照明塔は描かない）
    ctx.fillStyle = '#7cc4ec'; ctx.fillRect(0, 0, W, H);
    var seg = 36, a0 = -1.05, a1 = 1.05;
    var p = function (r, a, z) { return [Math.sin(a) * r, Math.cos(a) * r, z]; };
    var pat = crowdPattern(ctx);
    // 観客の模様は、画面に固定されたままだと、カメラが動いたとき（打球を追うとき）に、スタンドの形だけが動いて模様が流れ、チカチカして見える。
    //   模様もスタンドといっしょに動かす（スタンドの中心の画面上の動きに合わせる）
    var anc = proj(c, [0, FENCE + 40, 30]);
    if (anc) {
      if (!crowdAnchor) crowdAnchor = [anc[0], anc[1]];
      try { if (pat.setTransform) pat.setTransform(new DOMMatrix([1, 0, 0, 1, anc[0] - crowdAnchor[0], anc[1] - crowdAnchor[1]])); } catch (e) { /* 動かせない環境では、そのまま */ }
    }
    // スタンド（座席）と上段の看板
    for (var i = 0; i < seg; i++) {
      var aa = a0 + (a1 - a0) * i / seg, ab = a0 + (a1 - a0) * (i + 1) / seg;
      fillPoly(ctx, c, [p(FENCE + 4, aa, 9), p(FENCE + 4, ab, 9), p(FENCE + 80, ab, 64), p(FENCE + 80, aa, 64)], pat);
      fillPoly(ctx, c, [p(FENCE + 80, aa, 64), p(FENCE + 80, ab, 64), p(FENCE + 80, ab, 74), p(FENCE + 80, aa, 74)], '#1e1e22');
    }
    // スコアボード：黒い板だけ（本家と同じく細部は描かない）
    fillPoly(ctx, c, [[-82, FENCE + 86, 38], [82, FENCE + 86, 38], [82, FENCE + 86, 104], [-82, FENCE + 86, 104]], '#141418');
    drawBoardScore(ctx, c, [[-82, FENCE + 86, 38], [82, FENCE + 86, 38], [82, FENCE + 86, 104], [-82, FENCE + 86, 104]]);   // バックスクリーンの電光掲示板に、いまの得点
    // 芝生（フェンス内）
    var gr = circ(0, 0, FENCE, 40, -1.05, 1.05);
    gr.push([400, -90, 0], [-400, -90, 0]);
    fillPoly(ctx, c, gr, GREEN);
    // フェンス（壁）と黄色い上端
    for (var j = 0; j < seg; j++) {
      var ba = a0 + (a1 - a0) * j / seg, bb = a0 + (a1 - a0) * (j + 1) / seg;
      fillPoly(ctx, c, [p(FENCE, ba, 0), p(FENCE, bb, 0), p(FENCE + 4, bb, 9), p(FENCE + 4, ba, 9)], WALL);
      fillPoly(ctx, c, [p(FENCE + 4, ba, 9), p(FENCE + 4, bb, 9), p(FENCE + 4.3, bb, 10.5), p(FENCE + 4.3, ba, 10.5)], WALL_TOP);
    }
    // 内野の土（ふちを濃く）
    fillPoly(ctx, c, [[0, -8, 0]].concat(circ(0, 0, 153, 30, -0.87, 0.87)), DIRT_D);
    fillPoly(ctx, c, [[0, -5, 0]].concat(circ(0, 0, 150, 30, -0.86, 0.86)), DIRT);
    // 本塁周りの土（ダートサークル）：白い円の線つき
    fillPoly(ctx, c, circ(0, 0, 18.0, 40), DIRT);
    // 内野の芝
    fillPoly(ctx, c, [[0, 13, 0], [54, 64, 0], [0, 115, 0], [-54, 64, 0]], GREEN_IN);
    // マウンド
    fillPoly(ctx, c, circ(0, 60.5, MOUND_R + 1, 24), DIRT_D);
    fillPoly(ctx, c, circ(0, 60.5, MOUND_R, 24), DIRT);
    fillPoly(ctx, c, [[-1.2, 60, 0], [1.2, 60, 0], [1.2, 60.6, 0], [-1.2, 60.6, 0]], LINE);
    // ファウルライン
    // ファウルラインはバッターボックスの前の角から外野へ（ボックスの中には引かない）
    var FL = function (sx) { return [sx * BOX_Y, BOX_Y, 0]; };
    line3(ctx, c, FL(-1), [-FENCE * 0.707, FENCE * 0.707, 0], LINE, 3);
    line3(ctx, c, FL(1), [FENCE * 0.707, FENCE * 0.707, 0], LINE, 3);
    // バッターボックス
    // バッターボックス：幅122cm×長さ183cm、本塁の端から15cm（選手の身長175cmに対する比率）
    [[-BOX_OUT, -BOX_IN], [BOX_IN, BOX_OUT]].forEach(function (b) {
      var y0 = -BOX_Y, y1 = BOX_Y;
      [[[b[0], y0, 0], [b[1], y0, 0]], [[b[1], y0, 0], [b[1], y1, 0]], [[b[1], y1, 0], [b[0], y1, 0]], [[b[0], y1, 0], [b[0], y0, 0]]].forEach(function (sg) { line3(ctx, c, sg[0], sg[1], LINE, 3); });
    });
    // ホームベース・塁
    // ホームベース：幅43.2cm（身長の約0.25倍）
    var h1 = PH, h2 = PH * 0.94;
    fillPoly(ctx, c, [[-h1, h1, 0], [h1, h1, 0], [h1, 0.05, 0], [0, -h1, 0], [-h1, 0.05, 0]], '#8f9ba8');
    fillPoly(ctx, c, [[-h2, h2, 0], [h2, h2, 0], [h2, 0, 0], [0, -h2, 0], [-h2, 0, 0]], LINE);
    [[63.6, 63.6], [0, 127.3], [-63.6, 63.6]].forEach(function (b) {
      fillPoly(ctx, c, [[b[0], b[1] - 1.7, 0], [b[0] + 1.7, b[1], 0], [b[0], b[1] + 1.7, 0], [b[0] - 1.7, b[1], 0]], LINE);
    });
  }

  // ---------- ビュー ----------
  // 本塁からの距離・画角を変えずに、見下ろす角度だけを約11度深くした位置（ホームベース・打者の大きさは同じ）
  // 基準のカメラ（[0,-8.21,31.14] → [0,50.61,-25.76]、俯角44.05度）を、本塁の上（打者の腰の高さ）を中心に回して、
  // 距離・画角はそのままに俯角を2度だけ大きくした（44.05度 → 46.05度。一度+8度にしたものから6度戻した）
  var BAT_POS = [0, -7.22, 31.41], BAT_TGT = [0, 49.58, -27.51], BAT_F = 300;
  // ---------- カメラワークの設定（ここでまとめて調整） ----------
  // カメラは打席の位置（BAT_POS）から動かさず、ズームもしない。向き（上下・左右）だけを変えて打球を追う（本家と同じ）。
  // 動かし方：目標の向きに対して「ばね」で近づき、角速度と角加速度に上限を設けて、急発進・急停止・急な切り返しをしない。
  //   start  : 打ってからカメラが動き始めるまで（ms）。本家の計測は約0.43秒
  //   yawMax / pitMax : 左右・上方向に向ける最大の角度（rad）
  //   deadY / deadP   : 画面中央の「動かない範囲」。打球がこの外に出た分だけ向きを変える（rad）
  //   vMax / aMax     : 角速度（rad/秒）・角加速度（rad/秒²）の上限
  //   lead   : 打球の何秒先の位置を狙うか（追いかけ遅れを防ぐ）
  var CAMWORK = {
    spring: 14,                       // ばねの強さ（減衰は臨界減衰 2√k）
    ret: { vMax: 0.6, aMax: 1.6 },    // プレー後に打席の構図へ戻るとき
    retFast: { vMax: 1.1, aMax: 3.0 },// 次の投球が始まるまでに戻りきっていないとき
    ground: { start: 430, yawMax: 0.16, pitMax: 0, deadY: 0.30, deadP: 9, vMax: 0.35, aMax: 1.2, lead: 0.25 },   // ゴロ：左右に少しだけ
    line:   { start: 430, yawMax: 0.32, pitMax: 0.22, deadY: 0.26, deadP: 0.30, vMax: 0.55, aMax: 1.8, lead: 0.2 },
    fly:    { start: 430, yawMax: 0.40, pitMax: 0.62, deadY: 0.24, deadP: 0.26, vMax: 0.65, aMax: 2.0, lead: 0.2 },  // 外野フライ：本家のように上を向きながら打球の方向へ
    pop:    { start: 430, yawMax: 0.12, pitMax: 0.30, deadY: 0.30, deadP: 0.26, vMax: 0.5, aMax: 1.6, lead: 0.2 },
    foul:   null, bunt: null          // ファウル・バントはカメラを動かさない
  };
  // 本家の外野フライ（右打者のレフトフライ）の映像を1/60秒ごとに計測したカメラの向き。
  //   [打ってからの秒, 上向きの角度(度), 打球方向への振り(度)]。地平線とマウンドの画面上の位置から算出
  //   0.43秒までは動かない → 約1.1秒で31度・1.6秒で45度まで一気に上を向き、打球方向へも振る →
  //   2.0秒で上向き48度の頂点 → 打球が落ちてくるのに合わせてゆっくり下を向く（3.4秒で41度）。振りは31度で止まる
  var FLY_SCRIPT = [[0, 0, 0], [0.43, 0, 0], [0.54, 5.8, 4.3], [0.97, 28.1, 16.4], [1.2, 34.3, 19.4], [1.44, 41.7, 23.6],
    [1.74, 46.8, 27.6], [2.07, 48.2, 29.4], [2.4, 46.3, 30.2], [2.74, 43.8, 31.2], [3.07, 42.0, 31.6], [3.4, 40.8, 31.6], [9, 40.8, 31.6]];
  var FLY_REF = { dur: 3.35, maxH: 97, yaw: 31 }; // 計測した打球：滞空約3.35秒、頂点の高さ、落下点の方向の大きさ（約31度）
  function flyScript(t) {
    var S = FLY_SCRIPT, i = 1;
    while (i < S.length - 1 && S[i][0] < t) i++;
    var a = S[i - 1], b = S[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    k = k * k * (3 - 2 * k);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  // 選手の身長（全員同じ。遠近法だけで大きさが変わる）
  var PLAYER_FT = 8;
  BB.View3D = function (canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d'); this.resize();
    this.fieldPal = BB.PAL_THEM; this.batPal = BB.PAL_US; this.fieldTeam = 'them'; this.batTeam = 'us';
    this.camPos = BAT_POS.slice(); this.camTgt = BAT_TGT.slice(); this.camF = BAT_F; this.resetCam();
    this.mode = 'bat';
    this.fielders = {}; this.resetFielders();
    this.pitcherPose = 'set'; this.batPose = 'stance'; this.batHand = '右';
    this.ball = null; this.showZone = false; this.swingT = -1; this.hideBatter = false; this.text = null;
    this.runners = [];
    this.running = true;
    var self = this;
    // 本家のコマ数に合わせて、画面は約0.1秒ごと（毎秒10コマ）に描き替える。
    // 動きの計算はすべて経過時間で行うので、コマが少なくても速さやタイミングは変わらない（入力の判定も時刻で行う）
    var nextAt = 0;
    function loop(t) { if (!self.running) return; if (t >= nextAt) { self.draw(); var fm = self.pitching ? BB.PITCH_FRAME_MS : BB.FRAME_MS; nextAt = (nextAt && t - nextAt < fm) ? nextAt + fm : t + fm; } requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  };
  BB.HIT_SLOW = 1.3;   // 打球の飛ぶ時間の倍率（大きいほど遅い）
  BB.PITCH_FRAME_MS = 50; // 投球中（投手の手を離れてから捕手まで）のコマの長さ：毎秒20コマ
  BB.FRAME_MS = 100; // 試合画面の1コマの長さ（ms）。本家の画面を計測すると6〜8フレーム（60fps）ごとに更新されていた
  var V = BB.View3D.prototype;
  // 画質（描画の解像度）。低はキャンバスを半分の解像度で描き、拡大時にぼかさずドット感を出す
  V.resize = function () {
    var cv = this.cv, sc = BB.renderScale ? BB.renderScale() : Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
    cv.style.imageRendering = sc < 1 ? 'pixelated' : '';
    this.ctx.setTransform(sc, 0, 0, sc, 0, 0); this.ctx.imageSmoothingEnabled = sc >= 1;
  };
  V.destroy = function () { this.running = false; };
  // 野手の定位置。smooth=true のときは瞬間移動せず、定位置まで走って戻る（drawで時間に応じて動かす）
  V.resetFielders = function (smooth) {
    if (this.pitcherF) { if (smooth) { this.pitcherF.moving = false; this.pitcherF.ret = [0, 60.5]; } else this.pitcherF = null; }
    if (!smooth || !this.fielders || !Object.keys(this.fielders).length) {
      this.fielders = {};
      for (var k in BB.SPOT) { if (k === '投' || k === '捕') continue; var s = BB.SPOT[k]; this.fielders[k] = { x: s[0], y: s[1] }; }
      return;
    }
    for (var k2 in this.fielders) { var f = this.fielders[k2], h = BB.SPOT[k2]; f.moving = false; if (Math.hypot(f.x - h[0], f.y - h[1]) > 0.5) f.ret = [h[0], h[1]]; }
  };
  V.stepFielders = function (dt) {
    var pf = this.pitcherF;
    if (pf && pf.ret) { var px = pf.ret[0] - pf.x, py = pf.ret[1] - pf.y, pd = Math.hypot(px, py), ps = 75 * dt; if (pd <= ps) this.pitcherF = null; else { pf.x += px / pd * ps; pf.y += py / pd * ps; pf.moving = true; } }
    for (var k in this.fielders) {
      var f = this.fielders[k]; if (!f.ret) continue;
      var dx = f.ret[0] - f.x, dy = f.ret[1] - f.y, d = Math.hypot(dx, dy), st = 75 * dt; // 約23m/秒で戻る
      if (d <= st) { f.x = f.ret[0]; f.y = f.ret[1]; f.ret = null; f.moving = false; }
      else { f.x += dx / d * st; f.y += dy / d * st; f.moving = true; }
    }
  };
  V.camera = function () { return cam(this.camPos, this.camTgt, this.camF); };
  // ---------- カメラの向きの制御 ----------
  var BASE_DIR = norm(sub(BAT_TGT, BAT_POS)), YAW0 = Math.atan2(BASE_DIR[0], BASE_DIR[1]), PIT0 = Math.asin(BASE_DIR[2]);
  function softDead(d, dz) { var a = Math.abs(d); return a <= dz ? 0 : Math.sign(d) * (a - dz); }
  V.resetCam = function () { this.cw = { yaw: YAW0, pit: PIT0, vy: 0, vp: 0, follow: null, back: null }; this.applyCam(); };
  V.applyCam = function () {
    var w = this.cw, d = [Math.sin(w.yaw) * Math.cos(w.pit), Math.cos(w.yaw) * Math.cos(w.pit), Math.sin(w.pit)];
    this.camPos = BAT_POS.slice(); this.camF = BAT_F;
    this.camTgt = [BAT_POS[0] + d[0] * 100, BAT_POS[1] + d[1] * 100, BAT_POS[2] + d[2] * 100];
  };
  V.camSettled = function () { var w = this.cw; return Math.abs(w.yaw - YAW0) < 1e-3 && Math.abs(w.pit - PIT0) < 1e-3 && Math.abs(w.vy) < 1e-3 && Math.abs(w.vp) < 1e-3; };
  // 打球（時刻 tms の位置）が画面の余白の内側に見えるカメラの向きの範囲
  function ballBounds(f, tms, mgYf, mgXf) {
    var P = f.posAt(tms), v = sub([P[0], P[1], P[2]], BAT_POS), hd = Math.hypot(v[0], v[1]), e = Math.atan2(v[2], hd), az = Math.atan2(v[0], v[1]);
    var aa = Math.atan((H / 2 - mgYf * H) / BAT_F), ay = Math.atan((W / 2 - mgXf * W) / BAT_F) / Math.max(0.3, Math.cos(e));
    var wide = hd < 8; // ほぼ真上：左右の向きは問わない
    return { az: az, pLo: e - aa, pHi: e + aa, yLo: wide ? -3 : az - ay, yHi: wide ? 3 : az + ay };
  }
  // 臨界減衰のばね（ω：速さ、vmax：向きの変わる速さの上限 rad/s）
  function springTo(w, tY, tP, dt, om, vmax) {
    var n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, k = om * om, c = 2 * om;
    for (var i = 0; i < n; i++) {
      w.vy += (k * (tY - w.yaw) - c * w.vy) * h; w.vp += (k * (tP - w.pit) - c * w.vp) * h;
      w.vy = Math.max(-vmax, Math.min(vmax, w.vy)); w.vp = Math.max(-vmax, Math.min(vmax, w.vp));
      w.yaw += w.vy * h; w.pit += w.vp * h;
    }
  }
  // 最後の保証：打球は必ず画面の中（ごく狭い余白）に入れる
  function hardKeep(w, f, tms, dt) {
    var bd = ballBounds(f, tms, 0.04, 0.04), mx = 6 * Math.max(dt, 0.001), cy = Math.max(bd.yLo, Math.min(bd.yHi, w.yaw)), cp = Math.max(PIT0, Math.min(1.45, Math.max(bd.pLo, Math.min(bd.pHi, w.pit))));
    // 急に向きを変えすぎない（速さに上限）。ごく速い打球では、一瞬だけ画面の外へ出ることがある
    w.yaw += Math.max(-mx, Math.min(mx, cy - w.yaw)); w.pit += Math.max(-mx, Math.min(mx, cp - w.pit));
  }
  // 毎フレーム：経過時間 dt（秒）で更新するので、画面の更新頻度が違っても同じ速さで動く
  V.updateCam = function (dt) {
    var w = this.cw; if (!w) return;
    var tY = YAW0, tP = PIT0, lim = null, f = w.follow;
    if (f && f.script) {
      // 外野への打球：本家の計測どおりの向きの変化（打球の高さ・方向・滞空時間に合わせて拡大縮小）
      var sc = f.script, ts = (performance.now() - f.t0) / 1000;
      var tt = ts <= 0.43 ? ts : 0.43 + (ts - 0.43) / sc.tk;
      var pr = flyScript(tt);
      var ny = YAW0 + pr[1] / 57.2958 * sc.ky, /* ky<0：左へ振る */ np = PIT0 + pr[0] / 57.2958 * sc.kp;
      // 本家の動きを「目標」にして、打球が画面の外へ出ないよう目標を打球の見える範囲に収め、ばねでなめらかに追う
      var bd = ballBounds(f, ts * 1000, 0.14, 0.12);
      var azc = Math.abs(bd.az - YAW0) < 3 ? bd.az : YAW0, tY0 = Math.max(bd.yLo, Math.min(bd.yHi, YAW0 + (azc - YAW0) * 0.8)), tP0 = Math.max(PIT0, Math.min(1.45, Math.max(bd.pLo, Math.min(bd.pHi, np))));
      springTo(w, tY0, tP0, dt, 12, 6);
      hardKeep(w, f, ts * 1000, dt);
      this.applyCam(); return;
    }
    if (f) {
      var el = performance.now() - f.t0;
      lim = f.cfg;
      if (el >= f.cfg.start) {
        var q = f.posAt(el + f.cfg.lead * 1000);
        var v = norm(sub([q[0], q[1], Math.max(0, q[2])], BAT_POS));
        var yb = Math.atan2(v[0], v[1]), pb = Math.asin(v[2]);
        tY = YAW0 + Math.max(-f.cfg.yawMax, Math.min(f.cfg.yawMax, softDead(yb - YAW0, f.cfg.deadY)));
        tP = PIT0 + Math.max(0, Math.min(f.cfg.pitMax, softDead(pb - PIT0, f.cfg.deadP)));
        if (pb - PIT0 < 0) tP = PIT0; // 下は向かない
      } else { // 打ってすぐは上下は動かさない。左右は最初から打球の方向へ（止まっていると、打球がいったん外へ流れてから戻って曲がって見える）
        var q0 = f.posAt(el + f.cfg.lead * 1000), v0 = norm(sub([q0[0], q0[1], Math.max(0, q0[2])], BAT_POS));
        tY = YAW0 + Math.max(-f.cfg.yawMax, Math.min(f.cfg.yawMax, softDead(Math.atan2(v0[0], v0[1]) - YAW0, f.cfg.deadY))); tP = w.pit;
      }
      var bdg = ballBounds(f, el, 0.14, 0.12), tY1 = Math.max(bdg.yLo, Math.min(bdg.yHi, tY)), tP1 = Math.max(PIT0, Math.min(1.45, Math.max(bdg.pLo, Math.min(bdg.pHi, tP))));
      if (tY1 !== tY || tP1 !== tP) { lim = { vMax: 7, aMax: 80 }; tY = tY1; tP = tP1; }   // 打球が見えなくなりそうなときは、速く向きを合わせる
    } else if (w.back) lim = w.back;
    if (!lim) { if (w.hold || this.camSettled()) return; lim = CAMWORK.ret; }
    var k = CAMWORK.spring, c = 2 * Math.sqrt(k);
    var step = function (cur, vel, tgt) {
      var acc = k * (tgt - cur) - c * vel;
      acc = Math.max(-lim.aMax, Math.min(lim.aMax, acc));
      vel = Math.max(-lim.vMax, Math.min(lim.vMax, vel + acc * dt));
      return [cur + vel * dt, vel];
    };
    // 長いフレーム落ちでも飛ばないように、細かく分けて進める
    var n = Math.max(1, Math.ceil(dt / 0.017)); dt = dt / n;
    for (var i = 0; i < n; i++) { var r1 = step(w.yaw, w.vy, tY); w.yaw = r1[0]; w.vy = r1[1]; var r2 = step(w.pit, w.vp, tP); w.pit = r2[0]; w.vp = r2[1]; }
    if (f) hardKeep(w, f, performance.now() - f.t0, dt * n);
    if (!f && Math.abs(w.yaw - YAW0) < 2e-4 && Math.abs(w.pit - PIT0) < 2e-4 && Math.abs(w.vy) < 2e-3 && Math.abs(w.vp) < 2e-3) { w.yaw = YAW0; w.pit = PIT0; w.vy = 0; w.vp = 0; w.back = null; }
    this.applyCam();
  };
  V.draw = function () {
    var now = performance.now(), dt = Math.min(0.1, (now - (this.lastCamT || now)) / 1000); this.lastCamT = now;
    this.updateCam(dt);
    var ctx = this.ctx, c = this.camera(), self = this;
    this._drawInner(ctx, c, self);
  };
  V._drawInner = function (ctx, c, self) {
    var now = performance.now(); this.stepFielders(Math.min(0.05, (now - (this.lastDraw || now)) / 1000)); this.lastDraw = now;
    drawPark(ctx, c);
    // 人物・ボールを奥から描く
    var items = [];
    var runPh = Math.floor(performance.now() / 110) % 2 ? 'run1' : 'run2';
    for (var k in this.fielders) { var fd = this.fielders[k]; items.push({ q: [fd.x, fd.y, 0], kind: 'fielder', team: this.fieldTeam, pose: fd.moving ? runPh : 'crouch', flip: fd.x > 0, k: PIT_SIZE * PLAYER_FT * 0.92 / 22 }); }
    var pf = this.pitcherF;
    items.push({ q: [pf ? pf.x : 0, pf ? pf.y : 60.5, 0.8], kind: 'pitcher', team: this.fieldTeam, pose: pf ? (pf.moving ? runPh : 'crouch') : this.pitcherPoseNow(), flip: pf ? pf.x > 0 : !!this.pitcherLefty, k: PIT_SIZE * PLAYER_FT / 37 });
    this.runners.forEach(function (r) { items.push({ q: [r.x, r.y, 0], kind: 'fielder', team: self.batTeam, pose: runPh, k: PIT_SIZE * PLAYER_FT / 24 }); });
    items.forEach(function (it) { it.v = toCam(c, it.q); });
    items.sort(function (a, b) { return b.v[2] - a.v[2]; });
    var b = this.ball;
    function drawBall() {
      if (!b) return;
      if (b.sx != null) {
        ctx.fillStyle = 'rgba(14,26,6,.78)'; ctx.beginPath(); ctx.ellipse(b.sx, b.shy, b.sr * 0.95, b.sr * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.sx, b.sy, b.sr, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.strokeStyle = '#d0392f'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(b.sx - b.sr * 0.9, b.sy, b.sr * 0.7, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(b.sx + b.sr * 0.9, b.sy, b.sr * 0.7, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
        return;
      }
      var sh = proj(c, [b.x, b.y, 0]);
      var bz = b.z; // 高さは縮めずにそのまま（カメラが上を向いて追う）
      if (sh) { ctx.fillStyle = 'rgba(14,26,6,.78)'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], Math.max(2.6, 0.6 * sh[2]), Math.max(1.5, 0.32 * sh[2]), 0, 0, Math.PI * 2); ctx.fill(); }
      var p = proj(c, [b.x, b.y, bz]);
      if (p) { var br = Math.min(9, Math.max(2.8, 0.55 * p[2])); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p[0], p[1], br, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.2; ctx.stroke(); }
    }
    var ballDepth = b ? (b.sx != null ? 30 : toCam(c, [b.x, b.y, b.z])[2]) : -1;
    var ballDrawn = false;
    items.forEach(function (it) {
      if (b && !ballDrawn && ballDepth > it.v[2]) { drawBall(); ballDrawn = true; }
      if (it.v[2] < NEAR) return;
      var p = projC(c, it.v);
      var sc = Math.max(0.3, it.k * p[2]);
      BB.drawFigure(ctx, it.kind, it.team, it.pose, p[0], p[1] + sc, sc, it.flip);
    });
    // ストライクゾーン（設定で表示）
    if (this.mode === 'bat' && this.showZone) {
      var A = this.arrival(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(A.x - A.zw, A.y - A.hu); ctx.lineTo(A.x + A.zw, A.y - A.hu); ctx.lineTo(A.x + A.zw, A.y); ctx.lineTo(A.x, A.y + A.hd); ctx.lineTo(A.x - A.zw, A.y); ctx.closePath(); ctx.stroke(); // ホームベースの形のゾーン
    }
    // 打席カメラの打者（大きく手前に描く）
    var front = b && b.front;
    if (b && !ballDrawn && !front) { drawBall(); ballDrawn = true; }
    if (!this.hideBatter) this.drawBatter(ctx, c);
    if (b && !ballDrawn) drawBall();
    // 結果テキスト
    if (this.text) {
      ctx.font = '900 30px "Zen Kaku Gothic New", "Noto Sans JP", sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      var ty = this.mode === 'bat' ? 128 : H * 0.36;
      var tl = String(this.text).split('\n');
      ctx.lineWidth = 7; ctx.strokeStyle = '#14202e'; ctx.strokeText(tl[0], W / 2, ty);
      ctx.fillStyle = '#fff'; ctx.fillText(tl[0], W / 2, ty);
      // 2行目（ヒットのあとのランナーのアウトなど）は小さめに下へ
      if (tl[1]) {
        ctx.font = '900 21px "Zen Kaku Gothic New", "Noto Sans JP", sans-serif';
        ctx.lineWidth = 5; ctx.strokeStyle = '#14202e'; ctx.strokeText(tl[1], W / 2, ty + 32);
        ctx.fillStyle = '#ffd7d7'; ctx.fillText(tl[1], W / 2, ty + 32);
      }
    }
  };
  // 投手の動き（本家のコマ割り）：セット → 足を上げる（リリース0.17秒前）→ リリース（前に倒れる）→
  //   フォロースルー → 投球の6割ほど進んだところで守備の構え。補間せずコマを切り替える
  // 投手も打者と同じ3コマ（補間せずコマを切り替える）：構え → 足上げ（右投手は三塁側へ、左投手は一塁側へ）→ 投げたあと
  V.pitcherPoseNow = function () {
    var a = this.pAnim; if (!a) return 'set';
    var t = performance.now() - a.t0, wu = a.wu, dur = a.dur || 600;
    if (t < wu * 0.65) return 'set';        // 構え
    if (t < wu) return 'lift';              // 足を上げる（リリースまで）
    if (t < wu + Math.max(600, dur * 0.8) + 300) return 'follow';   // 投げたあと
    this.pAnim = null; return 'set';
  };
  // 打者：打席のカメラでは大きく、カメラが引くと同じ絵のまま連続して小さくなる
  V.batterScale = function (c) {
    var b = this.batterBase(c, this.batHand === '左'); return b ? BAT_SIZE * PLAYER_FT / 150 * b[2] : 1; // 絵の体の高さは約150単位
  };
  V.drawBatter = function (ctx, c) {
    var lefty = this.batHand === '左';
    var base = this.batterBase(c, lefty); if (!base) return;
    var sc = this.batterScale(c), sx = lefty ? -1 : 1;
    // 影：足元から左へ伸びる
    ctx.save(); ctx.translate(base[0] - sx * 26 * sc, base[1] - 12 * sc); ctx.rotate(-sx * 0.12);
    ctx.fillStyle = 'rgba(150,80,20,.4)'; ctx.beginPath(); ctx.ellipse(0, 0, 34 * sc, 9 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    var pose = this.batPose;
    BB.drawFigure(ctx, 'batter', this.batTeam, pose, base[0], base[1], sc, lefty);
  };

  // 固定カメラで高い打球を画面内に収める：その地点で画面の上端（上から7%）に届く高さを上限に、
  // 上限の6割を超えた分はなめらかに縮める（低い打球・ゴロはそのまま）
  function visZ(c, x, y, z) {
    if (z <= 8) return z;
    var top = H * 0.07, g = proj(c, [x, y, 0]);
    if (!g || g[1] <= top) return Math.min(z, 8);
    var lo = 0, hi = 600;
    for (var i = 0; i < 14; i++) { var mid = (lo + hi) / 2, pm = proj(c, [x, y, mid]); if (pm && pm[1] > top) lo = mid; else hi = mid; }
    var zm = lo, a = zm * 0.6;
    if (z <= a) return z;
    return a + (zm - a) * (1 - Math.exp(-(z - a) / Math.max(1, zm - a)));
  }
  function tween(dur, fn, stop, shift) {   // shift：いま止まっている（一時停止している）時間の合計(ms)。止めた時間のぶんだけ時計を進めない
    return new Promise(function (res) {
      if (dur <= 0) { fn(1); res(); return; }
      var t0 = performance.now();
      function step(t) { if (stop && stop()) { res(); return; } var k = Math.min(1, (t - t0 - (shift ? shift() : 0)) / dur); fn(k); if (k < 1) requestAnimationFrame(step); else res(); }
      requestAnimationFrame(step);
    });
  }

  // ---------- 投球 ----------
  // ゾーン単位(zx,zy) → 本塁上の実座標
  function plateXZ(zx, zy) { return [zx * 0.85, 2.55 + zy * 0.95]; }
  // 投球：本家の画面上の動きを計測して再現（出だしはゆっくり、打者の手前で一気に迫る。
  //       影はボールの真下に一定の距離で付いてくる。到達点は画面の横49%・縦57%）
  // 到達点：本塁の真上、打者の肩の高さ（本家の比率）。ゾーンの大きさは打者の大きさに比例
  // 打者の立ち位置：いただいたイラストの比率（本塁から横に画面幅の約2割、足元は本塁よりわずかに上）
  V.batterBase = function (c, lefty) {
    var BX = BB.BAT_X || 7.2, BY = BB.BAT_Y || -2.6; var b = proj(c || this.camera(), [lefty ? BX : -BX, BY, 0]); if (!b) return null;
    return [b[0], b[1], b[2]];
  };
  // 到達点：画面に描かれているホームベースの形がそのままストライクゾーン（ゾーン単位 zx=±1がベースの左右の端、zy=+1が上辺、0が縦の辺の下端、−1が先端）
  V.arrival = function () {
    var c = this.camera(), f = function (x, y) { return proj(c, [x, y, 0]); };
    var tl = f(-PH, PH), tr = f(PH, PH), mid = f(0, 0.05), tip = f(0, -PH);
    if (!tl || !tr || !mid || !tip) return { x: W * 0.5, y: H * 0.9, zw: 24, zh: 28.9, hu: 26.6, hd: 31.2 };
    return { x: mid[0], y: mid[1], zw: (tr[0] - tl[0]) / 2, hu: mid[1] - tl[1], hd: tip[1] - mid[1], zh: ((mid[1] - tl[1]) + (tip[1] - mid[1])) / 2 };
  };
  function pitchFrac(t) { return 0.45 * t + 0.55 * Math.pow(t, 4); }
  V.throwPitch = function (pitch, onRelease, windupMs) {
    var self = this;
    // 前のプレーのカメラが戻りきっていなければ、投球までに速めに戻す（構図は毎回同じ）
    if (this.cw && !this.camSettled()) this.resetCam(); // 戻りきっていなければ一瞬で打席の構図へ
    this.text = null;
    var wu = windupMs || 900;
    this.pitcherLefty = pitch.hand === 'L';
    this.pAnim = { t0: performance.now(), wu: wu, dur: pitch.dur };
    // 打者：投手が足を上げると同時に構えから踏み込み（タメ）の形へ
    var tok = this.pAnim;
    setTimeout(function () { if (self.pAnim === tok && self.batPose === 'stance') self.batPose = 'stride'; }, Math.max(0, wu - 170));
    return BB.wait(wu).then(function () {
      if (!self.running) return;
      self.pitcherPose = 'release';
      var rp = proj(self.camera(), [(pitch.hand === 'L' ? 1 : -1) * 1.8 * PIT_SIZE, 58.5, 0.8 + PLAYER_FT * PIT_SIZE * 0.95]) || [W * 0.46, H * 0.33];
      var mv = pitch.mv || { dx: 0, dy: 0, start: 1, pow: 1 };
      var ax0 = pitch.ax != null ? pitch.ax : pitch.zx, ay0 = pitch.ay != null ? pitch.ay : pitch.zy;
      var A = self.arrival(), ARR = [A.x, A.y], PZW = A.zw, PZH = A.zh;
      // 死球：打者の腰〜太もものあたりに当たる位置へ向かい、当たったところで止まる（右打者は左、左打者は右）
      if (pitch.hbp) {
        var cb = self.camera(), bb2 = self.batterBase(cb, self.batHand === '左'), sc2 = self.batterScale(cb);
        if (bb2) { ax0 = (bb2[0] - ARR[0]) / PZW - mv.dx; ay0 = (ARR[1] - (bb2[1] - (70 + 40 * Math.random()) * sc2)) / PZH - mv.dy; }
      }
      // 画面上のホームベースの幅（ボールの大きさ・影の距離の基準）
      var cc = self.camera(), pa = proj(cc, [-PH, PH, 0]), pb = proj(cc, [PH, PH, 0]), PW = pa && pb ? pb[0] - pa[0] : 45;
      self.lastGeom = { rp: rp.slice(), ARR: ARR.slice(), PZW: PZW, PW: PW, hu: A.hu, hd: A.hd };   // 判定用の幾何（試験・確認用）
      var t0 = performance.now(), tArr = t0 + pitch.dur;
      if (onRelease) onRelease(tArr);
      self.hitNow = false; self.pitching = true;
      // バットに当たったら（hitNow）その瞬間に投球を打ち切り、ボールはその場所から打球として飛び出す
      self.pauseTotal = 0; self.pauseAt = null;
      return tween(pitch.dur + 200, function () {
        var t = (performance.now() - t0 - self.pauseNow()) / pitch.dur;
        if (pitch.hbp && t > 1) t = 1; // 体に当たったボールは抜けていかない
        if (t > 1.3) { self.ball = null; return; }
        // 変化：球種ごとの形（膨らみ・手前で鋭く・揺れ）で曲げる
        var g = mv.curve === 'slider' ? Math.pow(Math.min(1.2, t), 3) - 0.29 * Math.sin(Math.PI * Math.min(1, t)) : BB.breakProgress(mv, t);
        var wob = mv.mode === 'knuckle' ? mv.wob * Math.sin(mv.ph + Math.PI * 2 * mv.f * t) * Math.sin(Math.PI * Math.min(1, t)) : 0;
        var zyv = ay0 + mv.dy * g, tx = ARR[0] + (ax0 + mv.dx * g + wob) * PZW, ty = ARR[1] - (zyv >= 0 ? zyv * A.hu : zyv * A.hd);
        var ez = pitch.ease || 1.2;
        var f = BB.pitchF(t, ez, mv); // 到達後は捕手の方へ抜けていく（特殊変化球は、出だしと終わりで速さが変わる）
        var x = rp[0] + (tx - rp[0]) * f, y = rp[1] + (ty - rp[1]) * f;
        // ボール：直径はベース幅の約0.2→0.28倍。影はボールの真下、ベース幅の約1.47→1.2倍の距離（本家の計測）
        var ff = Math.min(1.3, f), r = PW * (0.1 + 0.04 * ff);
        self.ball = { sx: x, sy: y, sr: r, shy: y + PW * (1.47 - 0.26 * ff), front: t > 0.97 };
        if (t <= 1.0) self.lastPitchPt = self.ball;
      }, function () { return self.hitNow; }, function () { return self.pauseNow(); }).then(function () {
        self.pitching = false;
        if (self.hitNow) { self.ball = self.lastPitchPt; return tArr; }
        self.ball = null; if (self.batPose === 'stride') self.batPose = 'stance'; return tArr;
      });
    });
  };
  // スイング（本家のコマ割り）：踏み込みの形から途中のコマなしで一瞬で振り抜きの形になり、そのまま止まる
  // スイングのやり直しの猶予：投球（ボールの動き）を一時停止して、止めたぶんだけ時計を進めない
  V.pauseNow = function () { return (this.pauseTotal || 0) + (this.pauseAt != null ? performance.now() - this.pauseAt : 0); };
  V.pauseStart = function () { if (this.pauseAt == null) this.pauseAt = performance.now(); };
  V.pauseEnd = function () { if (this.pauseAt == null) return 0; var d = performance.now() - this.pauseAt; this.pauseTotal = (this.pauseTotal || 0) + d; this.pauseAt = null; return d; };
  V.cancelSwing = function () { this.batPose = this.pitching ? 'stride' : 'stance'; this.swingAt = -1; };
  V.swing = function () { this.batPose = 'follow'; this.swingAt = performance.now(); };
  V.releaseSwing = function () {};
  // スイングがボールに当たった：投球をその場で止める（打者は振り抜きの形、ボールは打点に残り、次の打球の起点になる）
  V.contact = function () { this.hitNow = true; };
  V.bunt = function (on) { this.batPose = on ? 'bunt' : 'stance'; };

  // ---------- 打球（カメラが打球を追う） ----------
  // ball: {to:[x,y], arc, kind}, text: 表示する結果
  V.hitBall = function (ball, fielderPos, mul, text) {
    var self = this;
    if (!ball) return Promise.resolve();
    var kind = ball.kind;
    var to = ball.to;
    var dist = Math.hypot(to[0], to[1]);
    if (kind === 'foul' || kind === 'bunt') {
      self.releaseSwing();
      // ファウル・バントは打席カメラのまま
      // ファウル：切れていく方向へ、後ろへのファウルは高く上がって短く（距離に応じた時間）
      //   画面の手前（打席のすぐ横）を一瞬で横切らないよう、打ち上がりながら斜め上へ抜けていく
      //   一定の速さで切れていき、画面の外へ出たところで終わる
      var d0 = (kind === 'foul' ? (ball.hang || (ball.back ? 1400 : 2000)) : 450) * mul, gone = false;
      var hp = this.lastPitchPt || null, tf0 = performance.now();
      return tween(d0, function (k) {
        var kk = k;
        var h = kind === 'foul' ? (ball.back ? 90 : 10 + dist * 0.05 * (ball.arc || 0.8)) * 4 * k * (1 - k) : Math.abs(Math.sin(k * 9)) * 1.5 * (1 - k);
        var nb = { x: to[0] * kk, y: to[1] * kk, z: 3 * (1 - k) + h, front: false };
        var el = performance.now() - tf0;
        if (hp && el < 120) { var c0 = self.camera(), pp = proj(c0, [nb.x, nb.y, nb.z]), ps = proj(c0, [nb.x, nb.y, 0]), p0 = proj(c0, [0, 0, 3]); if (pp && ps && p0) { var q = 1 - el / 120; q *= q; nb.sx = pp[0] + (hp.sx - p0[0]) * q; nb.sy = pp[1] + (hp.sy - p0[1]) * q; nb.sr = Math.max(2.8, hp.sr * q + 0.55 * pp[2] * (1 - q)); nb.shy = ps[1]; } }
        self.ball = nb;
        if (kind === 'foul' && k > 0.04) { var pq = proj(self.camera(), [nb.x, nb.y, nb.z]); if (!pq || pq[0] < -30 || pq[0] > W + 30 || pq[1] < -30 || pq[1] > H + 30) gone = true; }
      }, function () { return gone; }).then(function () {
        self.ball = null; self.lastPitchPt = null;
        // バントの結果（セーフティバント成功・オールセーフ・バント成功・バント失敗・エラーなど）を、ヒット・アウトと同じ場所に表示する
        if (kind === 'bunt' && text) { self.text = text; return BB.swait(1100 * mul).then(function () { if (self.text === text) self.text = null; }); }
      });
    }
    // 本家のコマ割り：当たった瞬間はボールが打点に約2コマ（0.07秒）残る → 打球が飛び出す。
    //   約0.43秒はカメラが打席のまま動かず、打球は画面の上へ抜けて影がグラウンドを進む →
    //   その後カメラは本塁の後ろの同じ位置から、打球を追って向きだけ変える（外野フライなら上を向いてスタンドと空が映る）
    // 打球の強さ q（0.3=打ち損じ 〜 1=芯で強打）。強いほど速く、打ち損じはゆっくり飛ぶ
    var q = ball.q != null ? ball.q : 0.6, hr = ball.arc >= 1.3;
    if (hr) q = Math.max(q, 0.95);
    var dur;
    if (kind === 'ground') dur = dist / (55 + 95 * q) * 1000;                 // ゴロ：強い打球は内野を一気に抜ける
    else if (kind === 'line') dur = dist / (75 + 105 * q) * 1000;             // ライナー
    else if (kind === 'pop') dur = 2300 + 500 * (1 - q);                       // ポップフライ：高く上がってゆっくり
    else dur = (1300 + dist * 5.5) * (1.3 - 0.4 * q);                          // フライ：強いほど速く遠くへ
    if (ball.hang != null) dur = ball.hang;                                   // 打球ごとに決めた滞空時間（打球速度・角度から）
    if (hr) dur = Math.max(dur, 3400);
    dur = Math.max(650, dur) * mul * BB.HIT_SLOW;
    var HOLD = 33; // 振り抜きの形とボールが打点に並ぶ一瞬（本家：1〜2コマ）
    var maxH = kind === 'ground' ? 0 : (kind === 'line' ? 10 + 8 * (1 - q) + Math.max(0, dist - 170) * 0.38 : (kind === 'pop' ? 110 : 25 + dist * 0.30 + 10 * (1 - q)) * (hr ? 1.15 : 1));
    if (ball.peak != null && kind !== 'ground') maxH = Math.min(ball.peak, kind === 'pop' ? 135 : 175) * (hr ? 1.1 : 1);   // 打球ごとの頂点の高さ
    var f = fielderPos && (fielderPos === '投' ? (this.pitcherF = { x: 0, y: 60.5, moving: false }) : this.fielders[fielderPos]);   // 投手は専用の人物。打球を処理するときは、野手と同じように動く
    if (f) f.ret = null;
    var fx0 = f ? f.x : 0, fy0 = f ? f.y : 0;
    var nf = (ball.near && ball.near !== fielderPos && this.fielders[ball.near]) || null, nx0 = 0, ny0 = 0, nTx = 0, nfK = 1;
    if (nf) { nf.ret = null; nx0 = nf.x; ny0 = nf.y; var tq = to[0] / Math.max(to[1], 1); nTx = nx0 + Math.max(-26, Math.min(26, tq * ny0 - nx0)); nfK = Math.max(0.08, Math.min(0.95, ny0 / Math.max(to[1], 1))); }
    var fieldGo = f && Math.hypot(to[0] - fx0, to[1] - fy0) < 170;
    var catchOut = false; // 内野・外野のフライ/ポップのアウト：野手が落下点へ入って、グラブの高さで捕る（落ちてから拾う形にしない）。捕手のフライは従来のまま
    // 本塁打：外野手は打球を追ってフェンスまで走り、スタンドに入るのを見送る
    var hrChase = hr && f && '左中右'.indexOf(fielderPos) >= 0, wallPt = null;
    if (hrChase) { var dl0 = Math.hypot(to[0], to[1]) || 1; wallPt = [to[0] / dl0 * (FENCE - 6), to[1] / dl0 * (FENCE - 6)]; fieldGo = false; }
    var t0 = performance.now();
    var hitPt = this.lastPitchPt || null, off = null, lastT = performance.now();
    // 打球の出だし：バットに当たった位置（早く振ったときは、本塁の手前）から飛び出す。本塁の中心から出ると、いったん手前（下）へ動いてから飛んで見える
    var st0 = [0, 0];
    if (hitPt && hitPt.sx != null) {
      var c0s = this.camera(), gx = 0, gy = 0, ok = true;
      for (var it0 = 0; it0 < 8 && ok; it0++) {
        var p0s = proj(c0s, [gx, gy, 3]); if (!p0s) { ok = false; break; }
        var ex = hitPt.sx - p0s[0], ey = hitPt.sy - p0s[1]; if (Math.abs(ex) + Math.abs(ey) < 0.3) break;
        var pxs = proj(c0s, [gx + 1, gy, 3]), pys = proj(c0s, [gx, gy + 1, 3]); if (!pxs || !pys) { ok = false; break; }
        var a11 = pxs[0] - p0s[0], a21 = pxs[1] - p0s[1], a12 = pys[0] - p0s[0], a22 = pys[1] - p0s[1], det = a11 * a22 - a12 * a21;
        if (Math.abs(det) < 1e-6) { ok = false; break; }
        gx += (ex * a22 - ey * a12) / det; gy += (a11 * ey - a21 * ex) / det;
      }
      if (ok && isFinite(gx) && isFinite(gy)) st0 = [Math.max(-14, Math.min(14, gx)), Math.max(-8, Math.min(45, gy))];
    }

    // ヒット：ボールは落ちた（抜けた）あと弾んで転がり、野手は少し遅れて追いつく（捕ったように見せない）
    var isHit = !!ball.hit && !hr && kind !== 'pop';
    catchOut = !!(fieldGo && !isHit && !hr && (kind === 'fly' || kind === 'pop') && fielderPos !== '捕');
    var ROLL = isHit ? 700 * mul : 0, dl = Math.hypot(to[0], to[1]) || 1;
    var rollD = isHit ? Math.max(12, Math.min(70, dl / dur * ROLL / 2)) : (kind === 'ground' ? 28 : 34); if (hr) rollD = 0; rollD = Math.max(0, Math.min(rollD, FENCE - 3 - dl)); // フェンスより先へは転がらない
    var end = [to[0] + to[0] / dl * rollD, to[1] + to[1] / dl * rollD];
    // 打ってから el0 ms 後の打球の位置 [x, y, z, 転がり進行度, 水平進行度]（カメラの先読みにも使う）
    function posAt(el0) {
      var el1 = Math.max(0, el0 - HOLD), kr = Math.min(1, el1 / dur);
        // 水平方向：はじかれた直後が速く、空気抵抗で少しずつ遅くなる。高さ：時間に対して放物線
        // フライ・ホームランは高く打ち上がるので、水平方向はほぼ一定の速さ（最初に前へ急いで進まない）。
        // ゴロ・ライナーは打球が速く、はじかれた直後がいちばん速い
        var air = kind === 'fly' || kind === 'pop';
        // 水平方向の進み：ヒットは落ちるまで等速。ゴロのアウトは、転がり抵抗で速さが一定の割合でなめらかに落ちる（バウンドの前後で急に失速しない）。
        //   フライ・ポップはほぼ等速。ライナーはやや減速
        var dcl = ball.decel || 1.3, dd = kind === 'ground' ? Math.max(0.12, Math.min(0.5, 0.15 + (Math.min(2.7, Math.max(1.1, dcl)) - 1.1) / 1.6 * 0.35)) : 0;
        var k = isHit ? kr : (air ? 1 - Math.pow(1 - kr, 1.08) : (kind === 'ground' ? (kr - dd * kr * kr / 2) / (1 - dd / 2) : (kr - 0.1 * kr * kr / 2) / (1 - 0.05)));
        var x = st0[0] + (to[0] - st0[0]) * k, y = st0[1] + (to[1] - st0[1]) * k;
        if (ball.curve && kind !== 'ground') x += ball.curve * Math.sin(Math.PI * Math.min(1, k)); // 左右への曲がり（早いと巻き込み、遅いと切れる）。落下点はそのまま
        // 高さ：フライは空気抵抗で頂点がやや手前（上がりが速く、落ちはゆっくり）
        var kz = air ? Math.pow(kr, 0.9) : kr; // 頂点はわずかに手前（空気抵抗）、落下点は影の位置にぴったり
        var z;
        if (kind === 'ground') {
          // バウンド：1回ごとの放物線。1バウンド目がいちばん高く長く、あとは回数ごとに低く短くなる（時間で決める。水平の速さとは独立）
          var nbv = Math.max(1, ball.nb || 3), rr = 0.62, Ls = (1 - Math.pow(rr, nbv)) / (1 - rr), uu = Math.min(0.9999, kr) * Ls, ci = 0, cum = 0;
          while (ci < nbv - 1 && uu >= cum + Math.pow(rr, ci)) { cum += Math.pow(rr, ci); ci++; }
          var ww = (uu - cum) / Math.pow(rr, ci), hh = (ball.bounce != null ? ball.bounce : 3) * Math.pow(rr, 2 * ci);
          z = 4 * hh * ww * (1 - ww) + 0.3;
        } else z = 3 + maxH * 4 * kz * (1 - kz);
        var rk = ROLL ? Math.max(0, Math.min(1, (el1 - dur) / ROLL)) : 0;
        if (rk > 0) { // 落ちたあと：弾んで転がり、だんだん止まる
          var e = 1 - (1 - rk) * (1 - rk);
          x = to[0] + (end[0] - to[0]) * e; y = to[1] + (end[1] - to[1]) * e;
          z = kind === 'ground' ? 0.3 : 0.3 + Math.abs(Math.sin(Math.min(1, rk * 1.6) * Math.PI * 2)) * 5 * (1 - rk);
        }
        return [x, y, z, rk, k];
    }
    // カメラ：打球の種類ごとの設定で、打球の少し先を狙ってなめらかに向きを変える
    if (this.cw) {
      var cfg = CAMWORK[kind === 'bunt' || kind === 'foul' ? kind : (hr ? 'fly' : kind)]; this.cw.back = null; this.cw.follow = cfg ? { t0: t0, cfg: cfg, posAt: posAt } : null;
      // 外野へのフライ・本塁打・外野の頭を越えるライナー：本家の計測したカメラの動きで
      if (kind === 'fly' || hr || (kind === 'line' && maxH > 30)) {
        var az = Math.atan2(to[0], to[1]) * 57.2958; // 落下点の方向（左がマイナス）
        this.cw.follow.script = {
          tk: Math.max(0.7, Math.min(1.5, dur / 1000 / FLY_REF.dur)),
          kp: Math.max(0.55, Math.min(1.12, maxH / FLY_REF.maxH)),
          ky: Math.max(-1.15, Math.min(1.15, az / FLY_REF.yaw)) * 0.65 // 本家のスクリーンショット（最後のコマでマウンドが画面の横74%）に合わせた振りの大きさ
        };
      }
    }
    return tween(dur + HOLD + ROLL, function () {
      var now = performance.now(); lastT = now;
      var el0 = now - t0;
      if (el0 < HOLD) { if (hitPt) self.ball = hitPt; return; }
      var el1 = el0 - HOLD, P = posAt(el0), x = P[0], y = P[1], z = P[2], rk = P[3], k = P[4];
      var nb = { x: x, y: y, z: z, front: false };
      // 打点と打球の軌道の始点のずれ（数ピクセル）は、最初の0.12秒で消す。ボール自体は最初から打球の速さで飛ぶ
      if (hitPt && el1 < 120) { var c0 = self.camera(), pp = proj(c0, [x, y, z]), ps = proj(c0, [x, y, 0]); if (pp && ps) { if (!off) { var p0 = proj(c0, [st0[0], st0[1], 3]); off = p0 ? [hitPt.sx - p0[0], hitPt.sy - p0[1]] : [0, 0]; } var qq = 1 - el1 / 120; qq *= qq; nb.sx = pp[0] + off[0] * qq; nb.sy = pp[1] + off[1] * qq; nb.sr = Math.max(hitPt.sr * qq + Math.max(2.8, 0.55 * pp[2]) * (1 - qq), 2.8); nb.shy = ps[1]; } }
      if (catchOut && k > 0.86) { var cw = Math.min(1, (k - 0.86) / 0.1), gz = 9; nb.x += (f.x - nb.x) * cw; nb.y += (f.y - nb.y) * cw; nb.z += (gz - nb.z) * cw; } // 落ちる前に、野手のグラブへ収まる
      self.ball = nb;
      if (nf) { var kn = Math.min(1, k / nfK); nf.x = nx0 + (nTx - nx0) * kn; nf.y = ny0; nf.moving = kn < 0.98; } // 近くの野手は、打球の通り道へ横に動いて追う（届かず抜けていく）
      if (fieldGo && isHit) { // ヒット：打球が落ちる時点では届かず、転がるボールに追いつく
        var kh = rk > 0 ? 0.72 + 0.28 * rk : Math.min(1, k) * 0.72; f.x = fx0 + (end[0] - fx0) * kh; f.y = fy0 + (end[1] - fy0) * kh; f.moving = kh < 0.99;
      } else if (hrChase) { var kc = Math.min(1, k * 1.25); kc = kc * (2 - kc); f.x = fx0 + (wallPt[0] - fx0) * kc; f.y = fy0 + (wallPt[1] - fy0) * kc; f.moving = true; // フェンスに着いても、その場で足を動かし続ける
      } else if (fieldGo) { var kt = Math.min(1, Math.max(0, (el1 / dur - 0.06) / (catchOut ? 0.8 : 0.88))), kk = kt * (catchOut ? 1 : 0.97); f.x = fx0 + (to[0] - fx0) * kk; f.y = fy0 + (to[1] - fy0) * kk; f.moving = kt < 0.98; } // 野手は、打球の速さに関係なく、反応してから一定の速さで走る（打球の減速に合わせて急に速く動かない）
    }, function () { return !!BB.fastSkip; }).then(function () {
      if (f && !hrChase) f.moving = false; // 本塁打を見送る外野手は、フェンス際で動き続ける
      if (catchOut) self.ball = null; // 捕った：ボールは野手のグラブの中
      if (nf) nf.moving = false;
      if (text) self.text = text;
      // 結果表示の間に、カメラはなめらかに打席の構図へ戻り始める
      // 結果表示の間はカメラをその場に止めておき、終わったら一瞬で打席の構図へ切り替える（動いて戻らない）
      if (self.cw) { self.cw.back = null; self.cw.hold = true; }   // 追従は続ける（打球が落ちた位置は止まっているので、画面の外へ出ていたら収まるところまで向きを直すだけ）
      return BB.swait(1100 * mul);
    }).then(function () {
      self.ball = null; self.text = null;
      if (self.cw) { self.cw.hold = false; self.resetCam(); }
      self.resetFielders(); self.batPose = 'stance';
    });
  };
  V.flash = function (text, ms) {
    var self = this; this.text = text;
    return BB.swait(ms).then(function () { if (self.text === text) self.text = null; });
  };

  // タイトル等で使う静止画
  BB.drawStadium = function (ctx, pos, tgt, focal) { drawPark(ctx, cam(pos || BAT_POS, tgt || BAT_TGT, focal || BAT_F)); };
  BB.BAT_CAM = { pos: BAT_POS, tgt: BAT_TGT, F: BAT_F }; BB.VIEW_W = W; BB.VIEW_H = H;
  BB.drawBatterAt = function (ctx, cm, pose) { var v = { batHand: '右', batTeam: 'us', batPose: pose || 'stance', batterBase: V.batterBase, batterScale: V.batterScale, camera: function () { return cam(cm.pos, cm.tgt, cm.F); } }; V.drawBatter.call(v, ctx, v.camera()); };
  BB.projStadium = function (cm, q) { return proj(cam(cm.pos, cm.tgt, cm.F), q); };
})(globalThis.BB = globalThis.BB || {});

