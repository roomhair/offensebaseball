/* 球場の簡易3D描画：打席カメラ（投球）と、打球を追うカメラ
 * 座標：x=横（一塁側が+）、y=本塁から外野方向、z=高さ（単位ft）
 */
(function (BB) {
  'use strict';
  var W = 480, H = 360;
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
  var crowdPat = null;
  function crowdPattern(ctx) {
    if (crowdPat) return crowdPat;
    var c = document.createElement('canvas'); c.width = 96; c.height = 48;
    var g = c.getContext('2d');
    g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, 96, 48);
    var cols = ['#f2e6cf', '#e2604c', '#f0a040', '#6fb4e6', '#ffffff', '#3a3a3a', '#d94f8a', '#7ac86a', '#f2c14e'];
    for (var y = 0; y < 48; y += 4) for (var x = (y / 4) % 2 ? 2 : 0; x < 96; x += 4) {
      g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.fillRect(x, y, 3, 3);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 3, 3, 1);
    }
    crowdPat = ctx.createPattern(c, 'repeat');
    return crowdPat;
  }

  // ---------- 球場の描画 ----------
  // セルルックの配色
  var GREEN = '#80cf42', GREEN2 = '#94d543', GREEN_IN = '#8fd443', DIRT = '#e79242', DIRT_D = '#cf7a32', LINE = '#ffffff', WALL = '#395b5c', WALL_TOP = '#2c4748';
  var BILL = ['#e44853', '#eac05a', '#6dc588', '#4a8fd8', '#9a6cd6', '#e44853', '#3fb6c4', '#eac05a', '#6dc588', '#f08a3c'];
  var seatPat = null;
  function seatPattern(ctx) {
    if (seatPat) return seatPat;
    var c = document.createElement('canvas'); c.width = 64; c.height = 24;
    var g = c.getContext('2d');
    g.fillStyle = '#3f6c83'; g.fillRect(0, 0, 64, 24);
    for (var y = 0; y < 24; y += 6) { g.fillStyle = '#3b78a5'; g.fillRect(0, y, 64, 3); g.fillStyle = '#2f5a70'; g.fillRect(0, y + 5, 64, 1); }
    var cols = ['#ffffff', '#f6c531', '#e8463c', '#ffffff', '#1d2c5e'];
    for (var i = 0; i < 26; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(Math.floor(Math.random() * 62), Math.floor(Math.random() * 4) * 6, 2, 2); }
    seatPat = ctx.createPattern(c, 'repeat');
    return seatPat;
  }
  function drawPark(ctx, c) {
    ctx.imageSmoothingEnabled = true;
    // 空
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.4);
    sky.addColorStop(0, '#6cc4ef'); sky.addColorStop(1, '#c4ecfb');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    [[70, 22, 34], [380, 30, 40], [230, 12, 26]].forEach(function (cl) {
      ctx.beginPath(); ctx.ellipse(cl[0], cl[1], cl[2], cl[2] * 0.32, 0, 0, Math.PI * 2); ctx.ellipse(cl[0] + cl[2] * 0.4, cl[1] - 5, cl[2] * 0.5, cl[2] * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    });
    var seg = 36, a0 = -1.05, a1 = 1.05;
    var p = function (r, a, z) { return [Math.sin(a) * r, Math.cos(a) * r, z]; };
    var pat = seatPattern(ctx);
    // 照明塔
    [-0.85, 0.85].forEach(function (a) {
      var base = p(FENCE + 95, a, 50), top = p(FENCE + 95, a, 120);
      var b1 = proj(c, base), t1 = proj(c, top);
      if (b1 && t1) {
        ctx.strokeStyle = '#8a97a6'; ctx.lineWidth = Math.max(2, 3 * t1[2] / 3); ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(t1[0], t1[1]); ctx.stroke();
        var w = Math.max(10, 26 * t1[2] / 3), h = w * 0.55;
        ctx.fillStyle = '#5b6878'; ctx.fillRect(t1[0] - w / 2, t1[1] - h, w, h);
        ctx.fillStyle = '#fff6c8'; for (var q = 0; q < 3; q++) ctx.fillRect(t1[0] - w / 2 + 2 + q * (w - 4) / 3, t1[1] - h + 2, (w - 4) / 3 - 1.5, h - 4);
      }
    });
    // スタンド（座席）と上段の看板
    for (var i = 0; i < seg; i++) {
      var aa = a0 + (a1 - a0) * i / seg, ab = a0 + (a1 - a0) * (i + 1) / seg;
      fillPoly(ctx, c, [p(FENCE + 4, aa, 9), p(FENCE + 4, ab, 9), p(FENCE + 80, ab, 44), p(FENCE + 80, aa, 44)], pat);
      fillPoly(ctx, c, [p(FENCE + 80, aa, 44), p(FENCE + 80, ab, 44), p(FENCE + 80, ab, 58), p(FENCE + 80, aa, 58)], BILL[Math.floor(i / 3) % BILL.length]);
      fillPoly(ctx, c, [p(FENCE + 80, aa, 58), p(FENCE + 80, ab, 58), p(FENCE + 80, ab, 59.5), p(FENCE + 80, aa, 59.5)], '#1b2a3a');
    }
    // スコアボード（中央）
    fillPoly(ctx, c, [[-62, FENCE + 86, 30], [62, FENCE + 86, 30], [62, FENCE + 86, 92], [-62, FENCE + 86, 92]], '#225448');
    fillPoly(ctx, c, [[-54, FENCE + 85, 40], [54, FENCE + 85, 40], [54, FENCE + 85, 84], [-54, FENCE + 85, 84]], '#24393e');
    fillPoly(ctx, c, [[-20, FENCE + 85, 92], [20, FENCE + 85, 92], [20, FENCE + 85, 104], [-20, FENCE + 85, 104]], '#225448');
    for (var row = 0; row < 3; row++) for (var col = 0; col < 9; col++) {
      var x0 = -46 + col * 10.5, z0 = 76 - row * 11;
      fillPoly(ctx, c, [[x0, FENCE + 84.5, z0], [x0 + 6, FENCE + 84.5, z0], [x0 + 6, FENCE + 84.5, z0 - 6], [x0, FENCE + 84.5, z0 - 6]], row === 0 ? '#f6c531' : '#e9f4ee');
    }
    // 芝生（フェンス内）
    var gr = circ(0, 0, FENCE, 40, -1.05, 1.05);
    gr.push([400, -90, 0], [-400, -90, 0]);
    fillPoly(ctx, c, gr, GREEN);
    // 芝目（明るい帯を交互に）
    for (var r = 40; r < FENCE; r += 36) fillPoly(ctx, c, circ(0, 0, r, 30, -1.0, 1.0).concat(circ(0, 0, r + 18, 30, 1.0, -1.0)), GREEN2);
    // 光の筋（中央上から放射状に、うっすら明るく）
    var fc = proj(c, [0, FENCE, 0]);
    if (fc) {
      ctx.save(); ctx.globalAlpha = 0.09; ctx.fillStyle = '#ffffff';
      for (var k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(fc[0], fc[1]); ctx.lineTo(fc[0] + k * 150 - 25, H); ctx.lineTo(fc[0] + k * 150 + 25, H); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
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
    fillPoly(ctx, c, [[0, 30, 0], [37, 64, 0], [0, 98, 0], [-37, 64, 0]], GREEN2);
    // マウンド
    fillPoly(ctx, c, circ(0, 60.5, 10.5, 20), DIRT_D);
    fillPoly(ctx, c, circ(0, 60.5, 9.5, 20), DIRT);
    fillPoly(ctx, c, [[-1.2, 60, 0], [1.2, 60, 0], [1.2, 60.6, 0], [-1.2, 60.6, 0]], LINE);
    // ファウルライン
    // ファウルラインはバッターボックスの前の角から外野へ（ボックスの中には引かない）
    var FL = function (sx) { return [sx * 4.2, 4.2, 0]; };
    line3(ctx, c, FL(-1), [-FENCE * 0.707, FENCE * 0.707, 0], LINE, 3);
    line3(ctx, c, FL(1), [FENCE * 0.707, FENCE * 0.707, 0], LINE, 3);
    // スリーフットライン（一塁線の後半、外側に平行）
    var e3 = function (d, off) { return [d * 0.707 + off * 0.707, d * 0.707 - off * 0.707, 0]; };
    line3(ctx, c, e3(45, 0), e3(45, 4), LINE, 2); line3(ctx, c, e3(45, 4), e3(88, 4), LINE, 2);
    // コーチャーズボックス（一塁・三塁の外側）
    [[1, 1], [-1, 1]].forEach(function (sd) {
      var bx = sd[0] * 86, by = 50, w = 9, h = 14;
      line3(ctx, c, [bx, by, 0], [bx + sd[0] * w, by, 0], LINE, 2);
      line3(ctx, c, [bx, by, 0], [bx, by + h, 0], LINE, 2);
    });
    // ネクストバッターズサークル
    [[-26, -10], [26, -10]].forEach(function (cc) {
      var pts = circ(cc[0], cc[1], 3.4, 20);
      for (var q = 0; q < pts.length - 1; q++) line3(ctx, c, pts[q], pts[q + 1], LINE, 2);
    });
    // キャッチャーボックス（バッターボックスの後ろの内側の角から、捕手側へ）
    line3(ctx, c, [-1.68, -4.2, 0], [-1.68, -12, 0], LINE, 2);
    line3(ctx, c, [1.68, -4.2, 0], [1.68, -12, 0], LINE, 2);
    line3(ctx, c, [-1.68, -12, 0], [1.68, -12, 0], LINE, 2);
    // バッターボックス
    // バッターボックス：幅122cm×長さ183cm、本塁の端から15cm（選手の身長175cmに対する比率）
    [[-7.25, -1.68], [1.68, 7.25]].forEach(function (b) {
      var y0 = -4.2, y1 = 4.2;
      [[[b[0], y0, 0], [b[1], y0, 0]], [[b[1], y0, 0], [b[1], y1, 0]], [[b[1], y1, 0], [b[0], y1, 0]], [[b[0], y1, 0], [b[0], y0, 0]]].forEach(function (sg) { line3(ctx, c, sg[0], sg[1], LINE, 3); });
    });
    // ホームベース・塁
    // ホームベース：幅43.2cm（身長の約0.25倍）
    fillPoly(ctx, c, [[-1.06, 1.06, 0], [1.06, 1.06, 0], [1.06, 0.05, 0], [0, -1.06, 0], [-1.06, 0.05, 0]], '#8f9ba8');
    fillPoly(ctx, c, [[-0.99, 0.99, 0], [0.99, 0.99, 0], [0.99, 0, 0], [0, -0.99, 0], [-0.99, 0, 0]], LINE);
    [[63.6, 63.6], [0, 127.3], [-63.6, 63.6]].forEach(function (b) {
      fillPoly(ctx, c, [[b[0], b[1] - 1.7, 0], [b[0] + 1.7, b[1], 0], [b[0], b[1] + 1.7, 0], [b[0] - 1.7, b[1], 0]], LINE);
    });
  }

  // ---------- ビュー ----------
  var BAT_POS = [0, -15, 21], BAT_TGT = [0, 64, -19], BAT_F = 280;
  // 選手の身長（全員同じ。遠近法だけで大きさが変わる）
  var PLAYER_FT = 8;
  BB.View3D = function (canvas) {
    this.cv = canvas;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    this.ctx = canvas.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fieldPal = BB.PAL_THEM; this.batPal = BB.PAL_US; this.fieldTeam = 'them'; this.batTeam = 'us';
    this.camPos = BAT_POS.slice(); this.camTgt = BAT_TGT.slice(); this.camF = BAT_F;
    this.mode = 'bat';
    this.fielders = {}; this.resetFielders();
    this.pitcherPose = 'set'; this.batPose = 'stance'; this.batHand = '右';
    this.ball = null; this.showZone = false; this.swingT = -1; this.hideBatter = false; this.text = null;
    this.runners = [];
    this.running = true;
    var self = this;
    function loop() { if (!self.running) return; self.draw(); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  };
  var V = BB.View3D.prototype;
  V.destroy = function () { this.running = false; };
  V.resetFielders = function () {
    this.fielders = {};
    for (var k in BB.SPOT) { if (k === '投' || k === '捕') continue; var s = BB.SPOT[k]; this.fielders[k] = { x: s[0], y: s[1] }; }
  };
  V.camera = function () { return cam(this.camPos, this.camTgt, this.camF); };
  V.draw = function () {
    var ctx = this.ctx, c = this.camera(), self = this;
    var sh = this.shake || 0; ctx.save(); if (sh) ctx.translate((Math.random() - 0.5) * 2 * sh, (Math.random() - 0.5) * 2 * sh);
    this._drawInner(ctx, c, self);
    ctx.restore();
  };
  V._drawInner = function (ctx, c, self) {
    drawPark(ctx, c);
    // 人物・ボールを奥から描く
    var items = [];
    var runPh = Math.floor(performance.now() / 110) % 2 ? 'run1' : 'run2';
    for (var k in this.fielders) { var fd = this.fielders[k]; items.push({ q: [fd.x, fd.y, 0], kind: 'fielder', team: this.fieldTeam, pose: fd.moving ? runPh : 'crouch', flip: fd.x > 0, k: PLAYER_FT * 0.92 / 22 }); }
    items.push({ q: [0, 60.5, 0.8], kind: 'pitcher', team: this.fieldTeam, pose: this.pitcherPoseNow(), flip: !!this.pitcherLefty, k: PLAYER_FT / 37 });
    this.runners.forEach(function (r) { items.push({ q: [r.x, r.y, 0], kind: 'fielder', team: self.batTeam, pose: runPh, k: PLAYER_FT / 24 }); });
    items.forEach(function (it) { it.v = toCam(c, it.q); });
    items.sort(function (a, b) { return b.v[2] - a.v[2]; });
    var b = this.ball;
    function drawBall() {
      if (!b) return;
      if (b.sx != null) {
        ctx.fillStyle = 'rgba(60,40,10,.45)'; ctx.beginPath(); ctx.ellipse(b.sx, b.shy, b.sr * 1.05, b.sr * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.sx, b.sy, b.sr, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.strokeStyle = '#d0392f'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(b.sx - b.sr * 0.9, b.sy, b.sr * 0.7, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(b.sx + b.sr * 0.9, b.sy, b.sr * 0.7, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
        return;
      }
      var sh = proj(c, [b.x, b.y, 0]);
      if (sh) { ctx.fillStyle = 'rgba(60,40,10,.45)'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], Math.max(2.6, 0.6 * sh[2]), Math.max(1.5, 0.32 * sh[2]), 0, 0, Math.PI * 2); ctx.fill(); }
      var p = proj(c, [b.x, b.y, b.z]);
      if (p) { var br = Math.max(2.8, 0.55 * p[2]); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p[0], p[1], br, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.2; ctx.stroke(); }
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
      var A = this.arrival(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(A.x - A.zw, A.y - A.zh, A.zw * 2, A.zh * 2);
    }
    // 打席カメラの打者（大きく手前に描く）
    var front = b && b.front;
    if (b && !ballDrawn && !front) { drawBall(); ballDrawn = true; }
    if (!this.hideBatter) this.drawBatter(ctx, c);
    this.drawImpact(ctx);
    if (b && !ballDrawn) drawBall();
    // 結果テキスト
    if (this.text) {
      ctx.font = '900 30px "Zen Kaku Gothic New", "Noto Sans JP", sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      var ty = this.mode === 'bat' ? 128 : H * 0.36;
      ctx.lineWidth = 7; ctx.strokeStyle = '#14202e'; ctx.strokeText(this.text, W / 2, ty);
      ctx.fillStyle = '#fff'; ctx.fillText(this.text, W / 2, ty);
    }
  };
  // 投手の動き：セット → 足を上げる → 踏み出す → リリース → フォロースルー（ポーズの間を補間）
  V.pitcherPoseNow = function () {
    var a = this.pAnim; if (!a) return 'set';
    var t = performance.now() - a.t0, wu = a.wu;
    var K = [[0, 'set'], [wu * 0.3, 'lift'], [wu * 0.5, 'lift'], [wu * 0.78, 'stride'], [wu * 0.92, 'cock'], [wu, 'release'], [wu + 170, 'follow'], [wu + 800, 'follow'], [wu + 1100, 'set']];
    if (t >= K[K.length - 1][0]) { this.pAnim = null; return 'set'; }
    for (var i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { var k = (t - K[i][0]) / (K[i + 1][0] - K[i][0]); k = k * k * (3 - 2 * k); return { a: K[i][1], b: K[i + 1][1], k: Math.max(0, k) }; }
    return 'set';
  };
  // 打者：打席のカメラでは大きく、カメラが引くと同じ絵のまま連続して小さくなる
  V.batterScale = function (c) {
    var b = this.batterBase(c, this.batHand === '左'); return b ? PLAYER_FT / 150 * b[2] : 1; // 絵の体の高さは約150単位
  };
  V.drawImpact = function (ctx) {
    var tr = this.trail;
    if (tr && tr.length > 1) {
      ctx.save(); ctx.lineCap = 'round';
      for (var i = 1; i < tr.length; i++) { if (Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]) > 60) continue; ctx.strokeStyle = 'rgba(255,255,255,' + (0.15 + 0.6 * i / tr.length).toFixed(2) + ')'; ctx.lineWidth = 1 + 4 * i / tr.length; ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke(); }
      ctx.restore();
    }
    var im = this.impact; if (!im) return;
    var t = im.t; // 0〜1：ヒットストップ中、1〜2：はじいた後
    ctx.save(); ctx.translate(im.x, im.y);
    var a = t < 1 ? 1 : Math.max(0, 2 - t);
    // 白い閃光
    var R0 = t < 1 ? 10 + 8 * t : 18 + 30 * (t - 1);
    var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R0);
    gr.addColorStop(0, 'rgba(255,255,255,' + (0.95 * a).toFixed(2) + ')'); gr.addColorStop(0.5, 'rgba(255,245,180,' + (0.6 * a).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R0, 0, Math.PI * 2); ctx.fill();
    // 放射状の線（パチン）
    ctx.strokeStyle = 'rgba(255,250,210,' + a.toFixed(2) + ')'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (var k = 0; k < 10; k++) {
      var ang = k / 10 * Math.PI * 2 + 0.2, r1 = 8 + 10 * Math.min(1, t), r2 = r1 + 9 + 14 * Math.min(1, t);
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1); ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2); ctx.stroke();
    }
    // 広がる輪
    if (t >= 1) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * a).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 14 + 40 * (t - 1), 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  };
  V.drawBatter = function (ctx, c) {
    var lefty = this.batHand === '左';
    var base = this.batterBase(c, lefty); if (!base) return;
    var sc = this.batterScale(c), sx = lefty ? -1 : 1;
    // 影：足元から左へ伸びる
    ctx.save(); ctx.translate(base[0] - sx * 26 * sc, base[1] - 12 * sc); ctx.rotate(-sx * 0.12);
    ctx.fillStyle = 'rgba(150,80,20,.4)'; ctx.beginPath(); ctx.ellipse(0, 0, 34 * sc, 9 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    var pose = this.batPose;
    // 振った直後の残像（バットの通り道）
    var since = performance.now() - (this.swingAt || -1e9);
    if (false) {
      var a = 1 - since / 280;
      var hx = base[0] + sx * 17 * sc, hy = base[1] - 104 * sc, R0 = 66 * sc, R1 = 22 * sc;
      var angS = -2.25, angF = pose === 'swing' ? 0.25 : 3.6;
      ctx.save(); ctx.translate(hx, hy); ctx.scale(sx, 0.62);
      var grad = ctx.createRadialGradient(0, 0, R1, 0, 0, R0);
      grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,' + (0.8 * a).toFixed(2) + ')');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, R0, angS, angF, false); ctx.arc(0, 0, R1, angF, angS, true); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,210,' + (0.95 * a).toFixed(2) + ')'; ctx.lineWidth = 3 * sc; ctx.beginPath(); ctx.arc(0, 0, R0 - 2, angS + 0.25, angF - 0.1, false); ctx.stroke();
      ctx.restore();
    }
    if (pose === 'swing') { var tt = (performance.now() - (this.swingAt || 0)) / SWING_MS; pose = { t: Math.min(this.swingHold ? 0.45 : 1, tt) }; }
    BB.drawFigure(ctx, 'batter', this.batTeam, pose, base[0], base[1], sc, lefty);
  };

  function tween(dur, fn) {
    return new Promise(function (res) {
      if (dur <= 0) { fn(1); res(); return; }
      var t0 = performance.now();
      function step(t) { var k = Math.min(1, (t - t0) / dur); fn(k); if (k < 1) requestAnimationFrame(step); else res(); }
      requestAnimationFrame(step);
    });
  }

  // ---------- 投球 ----------
  // ゾーン単位(zx,zy) → 本塁上の実座標
  function plateXZ(zx, zy) { return [zx * 0.85, 2.55 + zy * 0.95]; }
  // 投球：本家の画面上の動きを計測して再現（出だしはゆっくり、打者の手前で一気に迫る。
  //       影はボールの真下に一定の距離で付いてくる。到達点は画面の横49%・縦57%）
  var SH_OFF = H * 0.14, BAT_SCALE = 0.78;
  // 到達点：本塁の真上、打者の肩の高さ（本家の比率）。ゾーンの大きさは打者の大きさに比例
  // 打者の立ち位置：いただいたイラストの比率（本塁から横に画面幅の約2割、足元は本塁よりわずかに上）
  V.batterBase = function (c, lefty) {
    var BX = BB.BAT_X || 4.6, BY = BB.BAT_Y || -0.4; var b = proj(c || this.camera(), [lefty ? BX : -BX, BY, 0]); if (!b) return null;
    return [b[0], b[1], b[2]];
  };
  V.arrival = function () {
    var c = this.camera(), pl = proj(c, [0, 0, 0]), bb = this.batterBase(c, false);
    if (!pl || !bb) return { x: W * 0.49, y: H * 0.57, zw: 15, zh: 17 };
    var sc = this.batterScale(c);
    return { x: pl[0], y: bb[1] - 105 * sc, zw: 17 * sc, zh: 19 * sc };
  };
  function pitchFrac(t) { return 0.45 * t + 0.55 * Math.pow(t, 4); }
  V.throwPitch = function (pitch, onRelease, windupMs) {
    var self = this;
    this.mode = 'bat'; this.camPos = BAT_POS.slice(); this.camTgt = BAT_TGT.slice(); this.camF = BAT_F; this.text = null;
    if (this.batPose !== 'bunt') this.batPose = 'stance';
    var wu = windupMs || 900;
    this.pitcherLefty = pitch.hand === 'L';
    this.pAnim = { t0: performance.now(), wu: wu };
    return BB.wait(wu).then(function () {
      if (!self.running) return;
      self.pitcherPose = 'release';
      var rp = proj(self.camera(), [pitch.hand === 'L' ? 1.8 : -1.8, 55, 6.2]) || [W * 0.46, H * 0.33];
      var mv = pitch.mv || { dx: 0, dy: 0, start: 1, pow: 1 };
      var ax0 = pitch.ax != null ? pitch.ax : pitch.zx, ay0 = pitch.ay != null ? pitch.ay : pitch.zy;
      var A = self.arrival(), ARR = [A.x, A.y], PZW = A.zw, PZH = A.zh;
      var t0 = performance.now(), tArr = t0 + pitch.dur;
      if (onRelease) onRelease(tArr);
      return tween(pitch.dur + 200, function () {
        var t = (performance.now() - t0) / pitch.dur;
        if (t > 1.3) { self.ball = null; return; }
        var g = t <= mv.start ? 0 : Math.pow(Math.min(1.3, (t - mv.start) / (1 - mv.start)), mv.pow);
        var gx = mv.curve === 'slider' ? Math.pow(Math.min(1.2, t), 3) - 0.29 * Math.sin(Math.PI * Math.min(1, t)) : g;
        var tx = ARR[0] + (ax0 + mv.dx * gx) * PZW, ty = ARR[1] - (ay0 + mv.dy * g) * PZH;
        var ez = pitch.ease || 1.2;
        var f = t <= 1 ? Math.pow(t, ez) : 1 + (t - 1) * ez; // 到達後は捕手の方へ抜けていく
        var x = rp[0] + (tx - rp[0]) * f, y = rp[1] + (ty - rp[1]) * f;
        var r = 3.2 + 1.8 * Math.min(1.3, f);
        self.ball = { sx: x, sy: y, sr: r, shy: y + SH_OFF, front: t > 0.97 };
        if (t <= 1.02) self.lastPitchPt = self.ball;
        if (t > 0.3) self.pitcherPose = 'follow';
        if (t > 0.45 && self.batPose === 'stance') self.batPose = 'stride';
      }).then(function () { self.ball = null; self.pitcherPose = 'set'; if (self.batPose === 'stride') self.batPose = 'stance'; return tArr; });
    });
  };
  // スイング：一瞬で振り抜き、フォロースルーを保つ
  // スイング：野球部物語のように一瞬で振り抜き、残像を残してフォロースルーで止まる
  var SWING_MS = 200; // 振り出し → ミート → 振り抜き → フォロースルー
  // スイング：振り出し→ミートの形で止まって待つ。当たれば打球と同時に、空振りなら球が通り過ぎてから振り抜く
  V.swing = function () { this.batPose = 'swing'; this.swingAt = performance.now(); this.swingHold = true; };
  V.releaseSwing = function () {
    if (this.batPose !== 'swing' || !this.swingHold) return;
    this.swingHold = false; this.swingAt = performance.now() - SWING_MS * 0.45;
    var self = this; setTimeout(function () { if (self.batPose === 'swing') self.batPose = 'follow'; }, SWING_MS * 0.55);
  };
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
      var d0 = (kind === 'foul' ? 650 : 450) * mul;
      return tween(d0, function (k) {
        var h = kind === 'foul' ? 40 * 4 * k * (1 - k) : Math.abs(Math.sin(k * 9)) * 1.5 * (1 - k);
        self.ball = { x: to[0] * k, y: to[1] * k, z: 3 * (1 - k) + h, front: false };
      }).then(function () { self.ball = null; });
    }
    // 本家の計測：打ってから約0.5秒は打席のカメラのまま（打球は画面上へ抜け、影がグラウンドを進む）→
    //            約0.5秒かけてカメラが上を向きながら引いて球場全体へ → 打球と野手をゆっくり追う
    var dur = ({ ground: 2000, line: 1900, fly: 3000, pop: 2600 }[kind] || 2200) * mul;
    if (ball.arc >= 1.3) dur = 3800 * mul;
    var HOLD = 70; // 当たった瞬間の「タメ」（ヒットストップ）。速度設定に関係なく一定
    var maxH = kind === 'ground' ? 0 : (kind === 'line' ? 16 : (kind === 'pop' ? 120 : 70 + dist * 0.2) * (ball.arc >= 1.3 ? 1.3 : 1));
    var f = fielderPos && this.fielders[fielderPos];
    var fx0 = f ? f.x : 0, fy0 = f ? f.y : 0;
    var fieldGo = f && Math.hypot(to[0] - fx0, to[1] - fy0) < 170;
    this.mode = 'follow';
    var startPos = this.camPos.slice(), startTgt = this.camTgt.slice(), startF = this.camF;
    var lookX = to[0] * 0.3, lookY = 150;
    var tA = 400 * mul, tB = 330 * mul; // 本家：約0.4秒は打席のカメラのまま → 約0.33秒で引く
    var t0 = performance.now();
    var hitPt = this.lastPitchPt || null;
    return tween(dur + HOLD, function (k0) {
      var el0 = performance.now() - t0;
      if (el0 >= HOLD) self.releaseSwing();
      if (el0 < HOLD) { if (hitPt) self.ball = hitPt; self.impact = { x: hitPt ? hitPt.sx : W / 2, y: hitPt ? hitPt.sy : H / 2, t: el0 / HOLD }; self.shake = 3 * (1 - el0 / HOLD); return; }
      self.shake = 0;
      var kr = Math.min(1, (el0 - HOLD) / dur);
      // はじかれた瞬間がいちばん速く、だんだん遅くなる（最初の0.08秒で大きく進む）
      var k = 1 - Math.pow(1 - kr, 3.2);
      var x = to[0] * k, y = to[1] * k;
      var z = kind === 'ground' ? Math.abs(Math.sin(k * Math.PI * 3)) * 3 * (1 - k) + 0.3 : 3 + maxH * 4 * k * (1 - k);
      var nb = { x: x, y: y, z: z, front: false };
      // 打点から飛び出す最初の一瞬は画面上で打点とつなぐ（ボールが瞬間移動して見えないように）
      var el1 = el0 - HOLD;
      if (hitPt && el1 < 90) { var pp = proj(self.camera(), [x, y, z]); if (pp) { var q = el1 / 90; nb.sx = hitPt.sx + (pp[0] - hitPt.sx) * q; nb.sy = hitPt.sy + (pp[1] - hitPt.sy) * q; nb.sr = hitPt.sr; nb.shy = nb.sy + (hitPt.shy - hitPt.sy) * (1 - q); } }
      // 残像（直前の位置）
      var trail = self.ball && (self.ball.sx != null ? [self.ball.sx, self.ball.sy] : null);
      var cur = nb.sx != null ? [nb.sx, nb.sy] : (function () { var pp = proj(self.camera(), [x, y, z]); return pp ? [pp[0], pp[1]] : null; })();
      self.trail = (self.trail || []).concat(cur ? [cur] : []).slice(-6);
      if (el1 > 260) self.trail = [];
      self.impact = el1 < 160 ? { x: hitPt ? hitPt.sx : W / 2, y: hitPt ? hitPt.sy : H / 2, t: 1 + el1 / 160 } : null;
      self.ball = nb;
      var el = performance.now() - t0;
      var cb = Math.max(0, Math.min(1, (el - tA) / tB)); cb = cb * cb * (3 - 2 * cb);
      lookX = lerp(lookX, x * 0.7, 0.05); lookY = lerp(lookY, Math.max(140, y * 0.9), 0.05);
      // 追うカメラも野球盤のように高い位置から。打球の方向へ向きを変えつつ、少し引いて全体を映す
      var fPos = [lookX * 0.2, -80 + lookY * 0.05, 120];
      var fTgt = [lookX * 0.8, Math.min(lookY, 230) * 0.75 + 40, 0];
      self.camPos = lerp3(startPos, fPos, cb); self.camTgt = lerp3(startTgt, fTgt, cb); self.camF = lerp(startF, 320, cb);
      if (fieldGo) { var kk = Math.min(1, k * 1.1) * 0.97; f.x = fx0 + (to[0] - fx0) * kk; f.y = fy0 + (to[1] - fy0) * kk; f.moving = kk < 0.96; }
    }).then(function () {
      self.impact = null; self.trail = []; self.shake = 0;
      if (f) f.moving = false;
      if (text) self.text = text;
      return BB.wait(1100 * mul);
    }).then(function () {
      self.ball = null; self.text = null;
      self.mode = 'bat'; self.camPos = BAT_POS.slice(); self.camTgt = BAT_TGT.slice(); self.camF = BAT_F;
      self.resetFielders(); self.batPose = 'stance';
    });
  };
  V.flash = function (text, ms) {
    var self = this; this.text = text;
    return BB.wait(ms).then(function () { if (self.text === text) self.text = null; });
  };

  // タイトル等で使う静止画
  BB.drawStadium = function (ctx, pos, tgt, focal) { drawPark(ctx, cam(pos || BAT_POS, tgt || BAT_TGT, focal || BAT_F)); };
  BB.BAT_CAM = { pos: BAT_POS, tgt: BAT_TGT, F: BAT_F };
  BB.drawBatterAt = function (ctx, cm, pose) { var v = { batHand: '右', batTeam: 'us', batPose: pose || 'stance', batterBase: V.batterBase, batterScale: V.batterScale, camera: function () { return cam(cm.pos, cm.tgt, cm.F); } }; V.drawBatter.call(v, ctx, v.camera()); };
  BB.projStadium = function (cm, q) { return proj(cam(cm.pos, cm.tgt, cm.F), q); };
})(globalThis.BB = globalThis.BB || {});

