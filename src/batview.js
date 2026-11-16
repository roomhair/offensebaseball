/* 打席視点（バッター後方から投手を見る）の描画と投球アニメーション */
(function (BB) {
  'use strict';
  var W = 480, H = 360, HOR = 20, PY = 318, XS = 3.0, CAM = 60;
  // フィールド座標(ft) → 画面座標
  function proj(x, y, h) {
    var f = CAM / (y + CAM);
    return [W / 2 + x * XS * f, HOR + (PY - HOR) * f - (h || 0) * XS * f, f];
  }
  BB.projBat = proj;
  // ストライクゾーン（画面座標）
  var ZC = [W / 2, 258], ZW = 24, ZH = 30;
  BB.ZONE = { cx: ZC[0], cy: ZC[1], w: ZW, h: ZH };

  var SPR = BB.SPR = {
    stand: ['..CC..', '.CCCC.', '..SS..', '..SS..', '.UUUU.', 'UUUUUU', '.UUUU.', '.P..P.', '.P..P.', '.K..K.'],
    windup: ['..CC.S', '.CCCCU', '..SS.U', '..SSU.', '.UUUU.', 'UUUU..', '.UUUU.', '.P..P.', 'P....P', 'K....K'],
    throw: ['S.CC..', 'UCCCC.', 'U.SS..', '.USS..', '.UUUU.', '..UUUU', '.UUUU.', '.P.P..', '.P..P.', 'K...K.'],
    batR: ['...CC....', '..CCCC...', '...SS....', '...SS....', '..UUUUSS.', '.UUUUUU..', '..UUUU...', '..P..P...', '..P..P...', '.KK..KK..'],
    buntR: ['...CC....', '..CCCC...', '...SS....', '...SS....', '..UUUUSSB', '.UUUUUU.B', '..UUUU..B', '..P..P...', '..P..P...', '.KK..KK..'],
    crouch: ['..CC..', '.CCCC.', '..SS..', '.UUUU.', 'UUUUUU', 'PPPPPP', 'K....K']
  };

  var standCache = null;
  function stands() {
    if (standCache) return standCache;
    var c = document.createElement('canvas'); c.width = W; c.height = 120;
    var g = c.getContext('2d');
    var sky = g.createLinearGradient(0, 0, 0, 40);
    sky.addColorStop(0, '#3d8fd6'); sky.addColorStop(1, '#8cc8ee');
    g.fillStyle = sky; g.fillRect(0, 0, W, 40);
    // 雲
    g.fillStyle = 'rgba(255,255,255,.85)';
    [[60, 12], [190, 8], [380, 14]].forEach(function (p) { g.fillRect(p[0], p[1], 34, 6); g.fillRect(p[0] + 6, p[1] - 4, 20, 4); });
    // スコアボード
    g.fillStyle = '#1d3a2c'; g.fillRect(200, 6, 80, 26); g.fillStyle = '#0d1f17'; g.fillRect(204, 10, 72, 18);
    g.fillStyle = '#f2c14e'; for (var i = 0; i < 9; i++) g.fillRect(208 + i * 7, 14, 4, 2);
    // スタンド
    g.fillStyle = '#5b6b62'; g.fillRect(0, 30, W, 90);
    var cols = ['#e8e1cf', '#e2604c', '#6fb4e6', '#f2c14e', '#26332c', '#ffffff', '#1d3d8f', '#a3262a'];
    for (var y = 32; y < 120; y += 3) {
      for (var x = (y % 2) ? 1 : 0; x < W; x += 3) {
        if (Math.random() < 0.7) { g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.globalAlpha = 0.55; g.fillRect(x, y, 2, 2); }
      }
    }
    g.globalAlpha = 1;
    standCache = c; return c;
  }

  function poly(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach(function (p, i) { var q = proj(p[0], p[1], 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function arcPts(cx, cy, r, a0, a1, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.sin(a) * r, cy + Math.cos(a) * r]); }
    return pts;
  }
  BB.drawBatField = function (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(stands(), 0, 0);
    // 外野の芝（フェンス内）
    var fence = arcPts(0, 0, 330, -Math.PI / 4 - 0.25, Math.PI / 4 + 0.25, 40);
    var fp = fence.map(function (p) { return proj(p[0], p[1], 0); });
    var fy = Math.min.apply(null, fp.map(function (p) { return p[1]; }));
    ctx.fillStyle = '#2f8a3f'; ctx.fillRect(0, fy, W, H - fy);
    // 芝の縞
    ctx.fillStyle = '#2a7d39';
    for (var d = 0; d < 360; d += 40) { var a = proj(0, d, 0)[1], b = proj(0, d + 20, 0)[1]; ctx.fillRect(0, b, W, a - b); }
    // フェンス
    ctx.fillStyle = '#17442f'; ctx.fillRect(0, fy - 7, W, 8);
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(0, fy - 7, W, 1);
    // 内野の土
    var dirt = arcPts(0, 62, 96, -Math.PI / 2.1, Math.PI / 2.1, 24);
    dirt.push([66, 40], [10, -6], [-10, -6], [-66, 40]);
    poly(ctx, dirt, '#c97b45');
    // 内野の芝
    poly(ctx, [[0, 10], [52, 63.6], [0, 116], [-52, 63.6]], '#36924a');
    // マウンド
    poly(ctx, arcPts(0, 60.5, 9, 0, Math.PI * 2, 16), '#c97b45');
    // ファウルライン
    ctx.strokeStyle = '#f4f1e4'; ctx.lineWidth = 1.5;
    var h0 = proj(0, 0, 0), l = proj(-235, 235, 0), r = proj(235, 235, 0);
    ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(l[0], l[1]); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(r[0], r[1]); ctx.stroke();
    // ベース
    [[63.6, 63.6], [0, 127.3], [-63.6, 63.6]].forEach(function (b) {
      var c = proj(b[0], b[1], 0), s = 5 * c[2] + 2;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(c[0], c[1] - s * 0.5); ctx.lineTo(c[0] + s, c[1]); ctx.lineTo(c[0], c[1] + s * 0.5); ctx.lineTo(c[0] - s, c[1]); ctx.closePath(); ctx.fill();
    });
    // バッターボックスとホームベース
    ctx.strokeStyle = '#f4f1e4'; ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 92, PY - 34, 58, 52); ctx.strokeRect(W / 2 + 34, PY - 34, 58, 52);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(W / 2 - 16, PY - 6); ctx.lineTo(W / 2 + 16, PY - 6); ctx.lineTo(W / 2 + 16, PY + 2); ctx.lineTo(W / 2, PY + 10); ctx.lineTo(W / 2 - 16, PY + 2); ctx.closePath(); ctx.fill();
  };

  // ---------- 打席ビュー ----------
  BB.BatView = function (canvas) {
    this.cv = canvas;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    this.ctx = canvas.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fieldPal = BB.PAL_THEM; this.batPal = BB.PAL_US;
    this.fielders = {}; this.resetFielders();
    this.pitcherPose = 'stand'; this.batPose = 'stand'; this.batHand = '右';
    this.ball = null; this.showZone = true; this.swingT = -1; this.hideBatter = false;
    this.running = true;
    var self = this;
    function loop() { if (!self.running) return; self.draw(); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  };
  var BV = BB.BatView.prototype;
  BV.destroy = function () { this.running = false; };
  BV.resetFielders = function () {
    this.fielders = {};
    for (var k in BB.SPOT) { if (k === '投' || k === '捕') continue; var s = BB.SPOT[k]; this.fielders[k] = { x: s[0], y: s[1] }; }
  };
  BV.draw = function () {
    var ctx = this.ctx, self = this;
    BB.drawBatField(ctx);
    // 野手（奥から）
    var list = Object.keys(this.fielders).map(function (k) { return self.fielders[k]; }).sort(function (a, b) { return b.y - a.y; });
    list.forEach(function (f) { var p = proj(f.x, f.y, 0); BB.drawSprite(ctx, p[0], p[1] + 2, self.fieldPal, f.y > 180 ? 2 : 3, SPR.stand); });
    // 投手
    var mp = proj(0, 60.5, 0);
    BB.drawSprite(ctx, mp[0], mp[1] + 3, this.fieldPal, 4, SPR[this.pitcherPose] || SPR.stand);
    // ストライクゾーン
    if (this.showZone) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(ZC[0] - ZW, ZC[1] - ZH, ZW * 2, ZH * 2);
    }
    // ボール（打者より奥にある間）
    var b = this.ball;
    function drawBall() {
      if (!b) return;
      if (b.shadow) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(b.shadow[0], b.shadow[1], b.r * 1.1, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c33'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    if (b && !b.front) drawBall();
    // 打者
    if (!this.hideBatter) {
      var lefty = this.batHand === '左';
      var bx = W / 2 + (lefty ? 62 : -62), by = PY + 22;
      var pat = this.batPose === 'bunt' ? SPR.buntR : SPR.batR;
      BB.drawSprite(ctx, bx, by, this.batPal, 6, pat, lefty);
      // バット
      if (this.batPose !== 'bunt') {
        var hx = bx + (lefty ? -14 : 14), hy = by - 34;
        var ang;
        if (this.swingT >= 0) { var k = Math.min(1, (performance.now() - this.swingT) / 140); ang = (-2.3 + k * 3.6); }
        else ang = -2.2;
        if (lefty) ang = Math.PI - ang;
        ctx.strokeStyle = '#d8b27a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 48, hy + Math.sin(ang) * 48); ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
    if (b && b.front) drawBall();
  };

  function tween(dur, fn) {
    return new Promise(function (res) {
      if (dur <= 0) { fn(1); res(); return; }
      var t0 = performance.now();
      function step(t) { var k = Math.min(1, (t - t0) / dur); fn(k); if (k < 1) requestAnimationFrame(step); else res(); }
      requestAnimationFrame(step);
    });
  }

  // 投球：pitch を投げ、到達時刻(performance.now)を onRelease(tArrive) で通知
  BV.throwPitch = function (pitch, onRelease, windupMs) {
    var self = this;
    this.pitcherPose = 'windup';
    return BB.wait(windupMs).then(function () {
      if (!self.running) return;
      self.pitcherPose = 'throw';
      var rel = proj(pitch.hand === 'L' ? 2 : -2, 55, 6.2);
      var mv = pitch.mv || { dx: 0, dy: 0, start: 1, pow: 1 };
      var ax0 = pitch.ax != null ? pitch.ax : pitch.zx, ay0 = pitch.ay != null ? pitch.ay : pitch.zy;
      var f0 = rel[2];
      var t0 = performance.now(), tArr = t0 + pitch.dur;
      if (onRelease) onRelease(tArr);
      return tween(pitch.dur + 160, function () {
        var t = (performance.now() - t0) / pitch.dur;
        if (t > 1.18) { self.ball = null; return; }
        var tt = Math.min(t, 1.18);
        var depth = 55 * (1 - tt);
        var f = CAM / (depth + CAM);
        var k = (f - f0) / (1 - f0);
        // 変化：start以降に pow 乗で効いてくる（フォークは終盤に急落）
        var g = tt <= mv.start ? 0 : Math.pow(Math.min(1.25, (tt - mv.start) / (1 - mv.start)), mv.pow);
        var zxNow = ax0 + mv.dx * g, zyNow = ay0 + mv.dy * g;
        var tx = ZC[0] + zxNow * ZW, ty = ZC[1] - zyNow * ZH;
        var ax = tx, ay = ty;
        self.ball = { x: rel[0] + (ax - rel[0]) * k, y: rel[1] + (ay - rel[1]) * k, r: 1.6 + 4.2 * Math.max(0, k), front: t > 0.97 };
        if (t > 0.35) self.pitcherPose = 'stand';
      }).then(function () { self.ball = null; self.pitcherPose = 'stand'; return tArr; });
    });
  };
  BV.swing = function () { this.swingT = performance.now(); var self = this; setTimeout(function () { self.swingT = -1; }, 420); };
  BV.bunt = function (on) { this.batPose = on ? 'bunt' : 'stand'; };

  // 打球：field座標 to へ飛ばす
  BV.hitBall = function (ball, fielderPos, mul) {
    var self = this;
    if (!ball) return Promise.resolve();
    var dur = ({ ground: 700, line: 600, fly: 1150, pop: 1000, bunt: 450, foul: 700 }[ball.kind] || 800) * mul;
    if (ball.arc >= 1.3) dur = 1500 * mul;
    var maxH = ball.kind === 'ground' || ball.kind === 'bunt' ? 0 : (ball.kind === 'line' ? 18 : 80 * (ball.arc || 1));
    var to = ball.to;
    var f = fielderPos && this.fielders[fielderPos];
    var fx0 = f ? f.x : 0, fy0 = f ? f.y : 0, reach = f && Math.hypot(to[0] - fx0, to[1] - fy0) < 150;
    return tween(dur, function (k) {
      var x = to[0] * k, y = to[1] * k;
      var hgt = 3 + maxH * 4 * k * (1 - k);
      if (maxH === 0) hgt = Math.abs(Math.sin(k * Math.PI * 3)) * 4 * (1 - k);
      var p = proj(x, y, hgt), g = proj(x, y, 0);
      self.ball = { x: p[0], y: p[1], r: Math.max(1.4, 4.5 * p[2] + 0.6), shadow: [g[0], g[1]], front: false };
      if (reach) { var kk = Math.min(1, k * 1.2) * 0.92; f.x = fx0 + (to[0] - fx0) * kk; f.y = fy0 + (to[1] - fy0) * kk; }
    });
  };
})(globalThis.BB = globalThis.BB || {});
