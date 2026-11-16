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
  var GREEN = '#5f8f12', GREEN2 = '#5a880f', DIRT = '#e36d0b', LINE = '#fbfbf2', WALL = '#2f63b7';
  function drawPark(ctx, c) {
    ctx.imageSmoothingEnabled = false;
    // 空
    ctx.fillStyle = '#5ec8f0'; ctx.fillRect(0, 0, W, H);
    // 観客席（外野スタンド）・フェンス・スコアボード
    var seg = 36, a0 = -1.05, a1 = 1.05;
    var pat = crowdPattern(ctx);
    for (var i = 0; i < seg; i++) {
      var aa = a0 + (a1 - a0) * i / seg, ab = a0 + (a1 - a0) * (i + 1) / seg;
      var p = function (r, a, z) { return [Math.sin(a) * r, Math.cos(a) * r, z]; };
      fillPoly(ctx, c, [p(FENCE + 4, aa, 9), p(FENCE + 4, ab, 9), p(FENCE + 85, ab, 46), p(FENCE + 85, aa, 46)], pat);
      fillPoly(ctx, c, [p(FENCE + 85, aa, 46), p(FENCE + 85, ab, 46), p(FENCE + 85, ab, 51), p(FENCE + 85, aa, 51)], '#101010');
    }
    fillPoly(ctx, c, [[-20, FENCE + 92, 40], [90, FENCE + 92, 40], [90, FENCE + 92, 78], [-20, FENCE + 92, 78]], '#111');
    // 芝生（フェンス内）
    var g = circ(0, 0, FENCE, 40, -1.05, 1.05);
    g.push([400, -90, 0], [-400, -90, 0]);
    fillPoly(ctx, c, g, GREEN);
    // 芝目（外野の帯）
    for (var r = 180; r < FENCE; r += 50) fillPoly(ctx, c, circ(0, 0, r, 30, -0.8, 0.8).concat(circ(0, 0, r + 22, 30, 0.8, -0.8)), GREEN2);
    // フェンス（壁）
    for (var j = 0; j < seg; j++) {
      var ba = a0 + (a1 - a0) * j / seg, bb = a0 + (a1 - a0) * (j + 1) / seg;
      fillPoly(ctx, c, [[Math.sin(ba) * FENCE, Math.cos(ba) * FENCE, 0], [Math.sin(bb) * FENCE, Math.cos(bb) * FENCE, 0], [Math.sin(bb) * (FENCE + 4), Math.cos(bb) * (FENCE + 4), 9], [Math.sin(ba) * (FENCE + 4), Math.cos(ba) * (FENCE + 4), 9]], WALL);
    }
    // 内野の土（扇形）・本塁周り
    fillPoly(ctx, c, [[0, -6, 0]].concat(circ(0, 0, 150, 30, -0.86, 0.86)), DIRT);
    fillPoly(ctx, c, circ(0, 0, 26, 24), DIRT);
    // 内野の芝
    fillPoly(ctx, c, [[0, 12, 0], [55, 64, 0], [0, 116, 0], [-55, 64, 0]], GREEN);
    // マウンド
    fillPoly(ctx, c, circ(0, 60.5, 10, 20), DIRT);
    fillPoly(ctx, c, [[-1.2, 60, 0], [1.2, 60, 0], [1.2, 60.6, 0], [-1.2, 60.6, 0]], LINE);
    // ファウルライン
    line3(ctx, c, [0, 0, 0], [-FENCE * 0.707, FENCE * 0.707, 0], LINE, 2);
    line3(ctx, c, [0, 0, 0], [FENCE * 0.707, FENCE * 0.707, 0], LINE, 2);
    // バッターボックス
    [[-6.5, -2.5], [2.5, 6.5]].forEach(function (b) {
      var y0 = -3, y1 = 3;
      [[[b[0], y0, 0], [b[1], y0, 0]], [[b[1], y0, 0], [b[1], y1, 0]], [[b[1], y1, 0], [b[0], y1, 0]], [[b[0], y1, 0], [b[0], y0, 0]]].forEach(function (s) { line3(ctx, c, s[0], s[1], LINE, 2); });
    });
    // ホームベース・塁
    fillPoly(ctx, c, [[-0.9, 0.4, 0], [0.9, 0.4, 0], [0.9, -0.5, 0], [0, -1.3, 0], [-0.9, -0.5, 0]], LINE);
    [[63.6, 63.6], [0, 127.3], [-63.6, 63.6]].forEach(function (b) {
      fillPoly(ctx, c, [[b[0], b[1] - 1.6, 0], [b[0] + 1.6, b[1], 0], [b[0], b[1] + 1.6, 0], [b[0] - 1.6, b[1], 0]], LINE);
    });
  }

  // ---------- ビュー ----------
  var BAT_POS = [0, -30, 30], BAT_TGT = [0, 55, -20], BAT_F = 460;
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
    drawPark(ctx, c);
    // 人物・ボールを奥から描く
    var items = [];
    var runPh = Math.floor(performance.now() / 110) % 2 ? 'run1' : 'run2';
    for (var k in this.fielders) { var fd = this.fielders[k]; items.push({ q: [fd.x, fd.y, 0], kind: 'fielder', team: this.fieldTeam, pose: fd.moving ? runPh : 'crouch', flip: fd.x > 0, k: 0.36 }); }
    items.push({ q: [0, 60.5, 0.8], kind: 'pitcher', team: this.fieldTeam, pose: this.pitcherPose, flip: false, k: 0.3 });
    this.runners.forEach(function (r) { items.push({ q: [r.x, r.y, 0], kind: 'fielder', team: self.batTeam, pose: runPh, k: 0.26 }); });
    if (this.mode !== 'bat' && !this.hideBatter) items.push({ q: [this.batHand === '左' ? 3.5 : -3.5, -0.5, 0], kind: 'batter', team: this.batTeam, pose: this.batPose, flip: this.batHand === '左', k: 0.2 });
    items.forEach(function (it) { it.v = toCam(c, it.q); });
    items.sort(function (a, b) { return b.v[2] - a.v[2]; });
    var b = this.ball;
    function drawBall() {
      if (!b) return;
      var sh = proj(c, [b.x, b.y, 0]);
      if (sh) { ctx.fillStyle = 'rgba(20,30,0,.55)'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], Math.max(1.5, 0.45 * sh[2]), Math.max(1, 0.25 * sh[2]), 0, 0, Math.PI * 2); ctx.fill(); }
      var p = proj(c, [b.x, b.y, b.z]);
      if (p) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, 0.3 * p[2]), 0, Math.PI * 2); ctx.fill(); }
    }
    var ballDepth = b ? toCam(c, [b.x, b.y, b.z])[2] : -1;
    var ballDrawn = false;
    items.forEach(function (it) {
      if (b && !ballDrawn && ballDepth > it.v[2]) { drawBall(); ballDrawn = true; }
      if (it.v[2] < NEAR) return;
      var p = projC(c, it.v);
      var sc = Math.max(0.5, Math.min(3, it.k * p[2]));
      BB.drawFigure(ctx, it.kind, it.team, it.pose, p[0], p[1] + sc, sc, it.flip);
    });
    // ストライクゾーン（設定で表示）
    if (this.mode === 'bat' && this.showZone) {
      var z1 = proj(c, [-0.85, 0, 1.6]), z2 = proj(c, [0.85, 0, 3.5]);
      if (z1 && z2) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.strokeRect(z1[0], z2[1], z2[0] - z1[0], z1[1] - z2[1]); }
    }
    // 打席カメラの打者（大きく手前に描く）
    var front = b && b.front;
    if (b && !ballDrawn && !front) { drawBall(); ballDrawn = true; }
    if (this.mode === 'bat' && !this.hideBatter) this.drawBatter(ctx, c);
    if (b && !ballDrawn) drawBall();
    // 結果テキスト
    if (this.text) {
      ctx.font = '26px DotGothic16, monospace'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(this.text, W / 2, this.mode === 'bat' ? 128 : 112);
      ctx.fillStyle = '#fff'; ctx.fillText(this.text, W / 2, this.mode === 'bat' ? 128 : 112);
    }
  };
  V.drawBatter = function (ctx, c) {
    var lefty = this.batHand === '左';
    var base = proj(c, [lefty ? 4.5 : -4.5, -0.3, 0]); if (!base) return;
    // 長く伸びる影（斜め後ろ）
    ctx.save(); ctx.translate(base[0] - 24, base[1] - 4); ctx.rotate(-0.22);
    ctx.fillStyle = 'rgba(70,30,0,.38)'; ctx.beginPath(); ctx.ellipse(0, 0, 40, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    BB.drawFigure(ctx, 'batter', this.batTeam, this.batPose, base[0], base[1] + 4, 2.5, lefty);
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
  V.throwPitch = function (pitch, onRelease, windupMs) {
    var self = this;
    this.mode = 'bat'; this.camPos = BAT_POS.slice(); this.camTgt = BAT_TGT.slice(); this.camF = BAT_F; this.text = null;
    if (this.batPose !== 'bunt') this.batPose = 'stance';
    this.pitcherPose = 'set';
    var wu = windupMs || 650;
    setTimeout(function () { self.pitcherPose = 'lift'; }, wu * 0.25);
    setTimeout(function () { self.pitcherPose = 'back'; }, wu * 0.72);
    return BB.wait(wu).then(function () {
      if (!self.running) return;
      self.pitcherPose = 'release';
      var rel = [pitch.hand === 'L' ? 1.8 : -1.8, 54, 6.2];
      var mv = pitch.mv || { dx: 0, dy: 0, start: 1, pow: 1 };
      var ax0 = pitch.ax != null ? pitch.ax : pitch.zx, ay0 = pitch.ay != null ? pitch.ay : pitch.zy;
      var t0 = performance.now(), tArr = t0 + pitch.dur;
      if (onRelease) onRelease(tArr);
      return tween(pitch.dur + 180, function () {
        var t = (performance.now() - t0) / pitch.dur;
        if (t > 1.2) { self.ball = null; return; }
        var g = t <= mv.start ? 0 : Math.pow(Math.min(1.3, (t - mv.start) / (1 - mv.start)), mv.pow);
        var pz = plateXZ(ax0 + mv.dx * g, ay0 + mv.dy * g);
        // 本塁へ向かって直線的に近づき、変化分だけずれる
        var x = lerp(rel[0], pz[0], Math.min(t, 1.2)), z = lerp(rel[2], pz[1], Math.min(t, 1.2));
        var y = rel[1] * (1 - t);
        self.ball = { x: x, y: y, z: Math.max(0.15, z), front: t > 0.96 };
        if (t > 0.3) self.pitcherPose = 'follow';
      }).then(function () { self.ball = null; self.pitcherPose = 'set'; return tArr; });
    });
  };
  // スイング：一瞬で振り抜き、フォロースルーを保つ
  V.swing = function () { var self = this; this.batPose = 'swing'; setTimeout(function () { if (self.batPose === 'swing') self.batPose = 'follow'; }, 50); };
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
      // ファウル・バントは打席カメラのまま
      var d0 = (kind === 'foul' ? 650 : 450) * mul;
      return tween(d0, function (k) {
        var h = kind === 'foul' ? 40 * 4 * k * (1 - k) : Math.abs(Math.sin(k * 9)) * 1.5 * (1 - k);
        self.ball = { x: to[0] * k, y: to[1] * k, z: 3 * (1 - k) + h, front: false };
      }).then(function () { self.ball = null; });
    }
    var dur = ({ ground: 900, line: 900, fly: 1500, pop: 1300 }[kind] || 1100) * mul;
    if (ball.arc >= 1.3) dur = 2000 * mul;
    var maxH = kind === 'ground' ? 0 : (kind === 'line' ? 14 : (kind === 'pop' ? 110 : 60 + dist * 0.18) * (ball.arc >= 1.3 ? 1.3 : 1));
    var f = fielderPos && this.fielders[fielderPos];
    var fx0 = f ? f.x : 0, fy0 = f ? f.y : 0;
    var fieldGo = f && Math.hypot(to[0] - fx0, to[1] - fy0) < 160;
    this.mode = 'follow';
    var startPos = this.camPos.slice(), startTgt = this.camTgt.slice(), startF = this.camF;
    var lookX = 0, lookY = 60;
    return tween(dur, function (k) {
      var x = to[0] * k, y = to[1] * k;
      var z = kind === 'ground' ? Math.abs(Math.sin(k * Math.PI * 3)) * 3 * (1 - k) + 0.3 : 3 + maxH * 4 * k * (1 - k);
      self.ball = { x: x, y: y, z: z, front: false };
      // カメラ：打席から引いて上がり、打球の方向を向く（深い打球ほどスタンドが見える）
      // 1) まず打席の位置のままカメラが上を向き、2) その後に引いて打球を追う
      var tilt = Math.min(1, k * 3.2), pull = Math.max(0, Math.min(1, (k - 0.18) * 1.8));
      lookX = lerp(lookX, x * 0.85, 0.12); lookY = lerp(lookY, Math.max(70, y * 0.95), 0.12);
      var fPos = [lookX * 0.18, -95 + lookY * 0.12, 48];
      var fTgt = [lookX, lookY, Math.min(26, z * 0.25) + (dist > 220 ? 8 : 0)];
      var tiltTgt = [x * 0.4, 120, -4];
      self.camTgt = lerp3(lerp3(startTgt, tiltTgt, tilt), fTgt, pull);
      self.camPos = lerp3(startPos, fPos, pull); self.camF = lerp(startF, 520, pull);
      if (fieldGo) { var kk = Math.min(1, k * 1.15) * 0.96; f.x = fx0 + (to[0] - fx0) * kk; f.y = fy0 + (to[1] - fy0) * kk; f.moving = kk < 0.95; }
    }).then(function () {
      if (f) f.moving = false;
      if (text) self.text = text;
      return BB.wait(900 * mul);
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
})(globalThis.BB = globalThis.BB || {});
