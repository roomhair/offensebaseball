/* ドット絵の人物（独自に描画）：打者（背面）、投手（正面・投球動作）、野手（構え・走り）
 * 低解像度のキャンバスに描いてから整数倍で拡大し、ドット感を出す
 */
(function (BB) {
  'use strict';
  var cache = {};
  // パレット：helmet/cap, skin, uni, uni影, line(帯・ストッキング), shoe, bat, glove
  BB.TEAM_PAL = {
    us: { cap: '#1a2a5e', skin: '#f0c49a', uni: '#f7f7f2', shade: '#c9ccd4', line: '#1a2a5e', shoe: '#1b1b1b', bat: '#2a1d12', glove: '#7a4a1e' },
    them: { cap: '#8a1d1d', skin: '#e9b98e', uni: '#e9e7df', shade: '#b8b2a6', line: '#8a1d1d', shoe: '#1b1b1b', bat: '#2a1d12', glove: '#7a4a1e' }
  };
  function px(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w || 1, h || 1); }
  function lineP(g, c, x0, y0, x1, y1, t) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5 + 1;
    for (var i = 0; i <= n; i++) { var k = i / n; px(g, c, x0 + (x1 - x0) * k - (t > 1 ? 0.5 : 0), y0 + (y1 - y0) * k - (t > 1 ? 0.5 : 0), t || 1, t || 1); }
  }
  function disc(g, c, cx, cy, r) { for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) px(g, c, cx + x, cy + y); }

  // ---------- 打者（背面・右打者基準） ----------
  // pose: stance / swing / follow / bunt
  function drawBatter(g, P, pose) {
    // 原点：足元中央 (20, 50)。細身で背が高い、やや斜め後ろからの姿
    var ox = 20, oy = 50;
    var tw = pose === 'swing' ? 1 : (pose === 'follow' ? 2 : 0);
    // スパイク・ストッキング
    px(g, P.shoe, ox - 6, oy - 2, 4, 2); px(g, P.shoe, ox + 2, oy - 2, 4, 2);
    px(g, P.line, ox - 5, oy - 7, 3, 5); px(g, P.line, ox + 2, oy - 7, 3, 5);
    // 脚（ズボン）
    px(g, P.uni, ox - 6, oy - 20, 4, 13); px(g, P.uni, ox + 1, oy - 20, 4, 13);
    px(g, P.shade, ox - 3, oy - 19, 1, 12); px(g, P.shade, ox + 4, oy - 19, 1, 12);
    px(g, P.uni, ox - 6, oy - 23, 11, 4);
    px(g, '#202020', ox - 6, oy - 24, 11, 1); // ベルト
    // 胴体（背中側）
    px(g, P.uni, ox - 5 + tw, oy - 36, 10, 12);
    px(g, P.shade, ox - 5 + tw, oy - 36, 2, 12);
    px(g, P.line, ox - 1 + tw, oy - 33, 2, 4); // 背番号
    // 首・ヘルメット
    px(g, P.skin, ox - 1 + tw, oy - 38, 3, 2);
    disc(g, P.cap, ox + tw, oy - 41, 3);
    px(g, P.cap, ox + 3 + tw, oy - 40, 2, 2); // 耳あて
    px(g, '#ffffff', ox - 2 + tw, oy - 43, 2, 1);
    // 腕・バット
    var hx, hy, bx, by;
    if (pose === 'stance') { hx = ox + 6; hy = oy - 38; bx = hx - 8; by = hy - 15; }
    else if (pose === 'swing') { hx = ox + 4; hy = oy - 31; bx = hx - 21; by = hy + 1; }
    else if (pose === 'follow') { hx = ox - 5; hy = oy - 38; bx = hx - 13; by = hy + 9; }
    else { hx = ox + 7; hy = oy - 32; bx = hx + 12; by = hy - 1; }
    lineP(g, P.uni, ox + 4 + tw, oy - 35, hx, hy, 2);
    lineP(g, P.uni, ox - 4 + tw, oy - 35, hx - 1, hy + 1, 2);
    lineP(g, P.bat, hx, hy, bx, by, 2);
    px(g, P.skin, hx - 1, hy - 1, 3, 2);
  }

  // ---------- 投手（正面） ----------
  // pose: set / lift / back / release / follow
  function drawPitcher(g, P, pose) {
    var ox = 14, oy = 34;
    var lean = pose === 'release' ? 2 : (pose === 'follow' ? 3 : 0);
    // 脚
    if (pose === 'lift') {
      px(g, P.uni, ox - 2, oy - 10, 3, 9); px(g, P.shoe, ox - 2, oy - 1, 3, 1);
      px(g, P.uni, ox + 1, oy - 15, 5, 3); px(g, P.uni, ox + 4, oy - 13, 2, 4); px(g, P.shoe, ox + 4, oy - 10, 2, 1);
    } else if (pose === 'release' || pose === 'follow') {
      px(g, P.uni, ox - 6, oy - 9, 3, 8); px(g, P.shoe, ox - 7, oy - 1, 3, 1);
      px(g, P.uni, ox + 2, oy - 8, 3, 7); px(g, P.shoe, ox + 2, oy - 1, 3, 1);
    } else {
      px(g, P.uni, ox - 4, oy - 10, 3, 9); px(g, P.uni, ox + 1, oy - 10, 3, 9);
      px(g, P.shoe, ox - 4, oy - 1, 3, 1); px(g, P.shoe, ox + 1, oy - 1, 3, 1);
    }
    px(g, P.line, ox - 4 + lean, oy - 11, 8, 1);
    // 胴体
    px(g, P.uni, ox - 4 + lean, oy - 19 + (lean ? 1 : 0), 8, 8);
    px(g, P.shade, ox + 3 + lean, oy - 18, 1, 7);
    // 頭
    px(g, P.skin, ox - 2 + lean, oy - 23 + (lean ? 1 : 0), 4, 4);
    px(g, P.cap, ox - 3 + lean, oy - 25 + (lean ? 1 : 0), 6, 2); px(g, P.cap, ox - 3 + lean, oy - 23 + (lean ? 1 : 0), 7, 1);
    // 腕
    var sx = ox + lean, sy = oy - 18;
    if (pose === 'set') { lineP(g, P.uni, sx - 4, sy, sx - 1, sy + 3, 1); lineP(g, P.uni, sx + 4, sy, sx + 1, sy + 3, 1); px(g, P.glove, sx - 1, sy + 2, 3, 3); }
    else if (pose === 'lift') { lineP(g, P.uni, sx - 4, sy, sx - 1, sy - 4, 1); lineP(g, P.uni, sx + 4, sy, sx + 1, sy - 4, 1); px(g, P.glove, sx - 1, sy - 6, 3, 3); }
    else if (pose === 'back') { lineP(g, P.uni, sx + 4, sy, sx + 9, sy - 6, 1); px(g, P.skin, sx + 9, sy - 7, 2, 2); lineP(g, P.uni, sx - 4, sy, sx - 8, sy + 1, 1); px(g, P.glove, sx - 10, sy, 3, 3); }
    else if (pose === 'release') { lineP(g, P.uni, sx + 4, sy, sx + 2, sy - 7, 1); px(g, P.skin, sx + 1, sy - 9, 2, 2); lineP(g, P.uni, sx - 4, sy, sx - 7, sy + 4, 1); px(g, P.glove, sx - 8, sy + 4, 3, 3); }
    else { lineP(g, P.uni, sx + 4, sy, sx - 3, sy + 6, 1); lineP(g, P.uni, sx - 4, sy, sx - 7, sy + 3, 1); px(g, P.glove, sx - 8, sy + 3, 3, 3); }
  }

  // ---------- 野手（構え／走る） ----------
  function drawFielder(g, P, pose) {
    var ox = 9, oy = 20;
    if (pose === 'run1' || pose === 'run2') {
      var a = pose === 'run1' ? 1 : -1;
      px(g, P.uni, ox - 1 - a * 2, oy - 6, 2, 5); px(g, P.uni, ox + 1 + a * 2, oy - 6, 2, 5);
      px(g, P.shoe, ox - 1 - a * 3, oy - 1, 2, 1); px(g, P.shoe, ox + 1 + a * 3, oy - 1, 2, 1);
      px(g, P.uni, ox - 3, oy - 13, 6, 7); px(g, P.shade, ox + 2, oy - 12, 1, 6);
      px(g, P.uni, ox - 4 + a, oy - 11, 1, 4); px(g, P.uni, ox + 3 - a, oy - 11, 1, 4);
      px(g, P.skin, ox - 1, oy - 16, 3, 3); px(g, P.cap, ox - 2, oy - 17, 5, 2);
      return;
    }
    // 構え：腰を落として膝に手
    px(g, P.uni, ox - 5, oy - 6, 3, 5); px(g, P.uni, ox + 2, oy - 6, 3, 5);
    px(g, P.shoe, ox - 6, oy - 1, 3, 1); px(g, P.shoe, ox + 3, oy - 1, 3, 1);
    px(g, P.uni, ox - 4, oy - 12, 8, 7); px(g, P.shade, ox + 3, oy - 11, 1, 6);
    px(g, P.uni, ox - 5, oy - 9, 1, 3); px(g, P.uni, ox + 4, oy - 9, 1, 3);
    px(g, P.glove, ox - 6, oy - 7, 2, 2); px(g, P.skin, ox + 4, oy - 7, 2, 2);
    px(g, P.skin, ox - 1, oy - 15, 3, 3); px(g, P.cap, ox - 2, oy - 16, 5, 2); px(g, P.cap, ox - 2, oy - 14, 6, 1);
  }

  var SIZE = { batter: [40, 52], pitcher: [28, 36], fielder: [18, 22] };
  function sprite(kind, team, pose, flip) {
    var key = kind + team + pose + (flip ? 'f' : '');
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas'), sz = SIZE[kind];
    c.width = sz[0]; c.height = sz[1];
    var g = c.getContext('2d');
    var P = BB.TEAM_PAL[team] || BB.TEAM_PAL.us;
    // 黒いふち取り：先に1px太らせた影を描く
    var tmp = document.createElement('canvas'); tmp.width = sz[0]; tmp.height = sz[1];
    var t = tmp.getContext('2d');
    if (kind === 'batter') drawBatter(t, P, pose); else if (kind === 'pitcher') drawPitcher(t, P, pose); else drawFielder(t, P, pose);
    var d = t.getImageData(0, 0, sz[0], sz[1]).data;
    g.fillStyle = '#121212';
    for (var y = 0; y < sz[1]; y++) for (var x = 0; x < sz[0]; x++) {
      if (d[(y * sz[0] + x) * 4 + 3] > 0) continue;
      var n = false;
      for (var dy = -1; dy <= 1 && !n; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < sz[0] && yy < sz[1] && d[(yy * sz[0] + xx) * 4 + 3] > 0) { n = true; break; }
      }
      if (n) g.fillRect(x, y, 1, 1);
    }
    g.drawImage(tmp, 0, 0);
    if (flip) {
      var f = document.createElement('canvas'); f.width = sz[0]; f.height = sz[1];
      var fg = f.getContext('2d'); fg.translate(sz[0], 0); fg.scale(-1, 1); fg.drawImage(c, 0, 0);
      c = f;
    }
    cache[key] = c;
    return c;
  }
  // (x,y)=足元の画面座標、scale=拡大率
  BB.drawFigure = function (ctx, kind, team, pose, x, y, scale, flip) {
    var s = sprite(kind, team, pose, flip), sz = SIZE[kind];
    var anchorX = kind === 'batter' ? 20 : (kind === 'pitcher' ? 14 : 9), anchorY = kind === 'batter' ? 50 : (kind === 'pitcher' ? 34 : 20);
    if (flip) anchorX = sz[0] - anchorX;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s, Math.round(x - anchorX * scale), Math.round(y - anchorY * scale), Math.round(sz[0] * scale), Math.round(sz[1] * scale));
  };
})(globalThis.BB = globalThis.BB || {});
