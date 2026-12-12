/* 打者のイラストをドット絵にする（ゲームには入れない。tools/gen_batter_pix.py が src/batter_pix.js を作るときに読み込む）。
 *   今の絵をそのまま粗いドットに落とす：大きく描く → 1ドットに入る元の絵のうち、いちばん多い色にする → 色の数をまとめる → 外側に1ドットの輪郭
 *   ゲームで使うのは 'pixel3'（ドット弱：打者 約350ドット・64色）。'pixel2'（中）・'pixel'（強）は試作で比べたときのもの
 */
(function (BB) {
  'use strict';
  var OUT = [20, 26, 38];
  // 絵の範囲（単位。足もと＝原点）と、1単位あたりのドット数
  //   粗さは2段階：'pixel'＝粗め（打者 約88ドット・14色）、'pixel2'＝細かめ（打者 約130ドット・24色。今のイラストとの中間）
  var BOX = {
    batter: { x0: -80, x1: 100, y0: -172, y1: 14, dpu: 88 / 172 },
    pitcher: { x0: -22, x1: 22, y0: -42, y1: 6, dpu: 46 / 40 },
    fielder: { x0: -12, x1: 12, y0: -27, y1: 3, dpu: 30 / 26 }
  };
  //   'pixel3'＝ドット弱（打者 約350ドット・64色。今のイラストから、わずかにドット寄り）
  var LEVEL = { pixel: { mul: 1, colors: 14, hi: 6 }, pixel2: { mul: 1.5, colors: 24, hi: 6 }, pixel3: { mul: 4, colors: 64, hi: 4 } };
  function boxOf(kind) { var L = LEVEL[BB.FIG_STYLE] || LEVEL.pixel, B = BOX[kind]; return { x0: B.x0, x1: B.x1, y0: B.y0, y1: B.y1, dpu: B.dpu * L.mul, colors: L.colors, hi: L.hi }; }
  var cache = {};
  function poseKey(kind, team, pose) {
    if (kind === 'batter') {
      if (typeof pose === 'object') pose = pose.t < 0.45 ? 'stance' : (pose.t < 0.8 ? 'swing' : 'follow');
      if (team === 'us') pose = pose === 'bunt' ? 'bunt' : (pose === 'stride' ? 'stride' : (pose === 'stance' ? 'stance' : 'swing'));   // 打者のイラストは4コマ
      return pose;
    }
    if (kind === 'pitcher') {
      if (typeof pose === 'object') { var k = Math.round(pose.k * 4) / 4; pose = k <= 0.5 ? pose.a : pose.b; }   // 途中のコマは、近いほうのコマにする
      return BB.PITCHER_KEYS && BB.PITCHER_KEYS[pose] ? pose : 'set';   // 走る・守備の構えなどは、投手の絵では構えと同じ
    }
    return pose === 'run1' || pose === 'run2' ? pose : 'ready';
  }
  function keyStr(p) { return typeof p === 'object' ? p.a + '>' + p.b + '@' + p.k : String(p); }
  // 打者のイラストの読み込みが終わっているか（終わる前に作ると、空のコマがたまってしまう）
  function batterReady() { var IM = BB.BATTER_IMG; return !IM || ['stance', 'load', 'swing', 'bunt'].every(function (k) { return !IM[k] || (IM[k].complete && IM[k].naturalWidth); }); }

  function build(kind, team, pose, mul) {
    var B = boxOf(kind); if (mul) B.dpu *= mul;   // mul：このコマだけドットを細かくする（打者の振り抜き）
    var HI = B.hi, dw = Math.ceil((B.x1 - B.x0) * B.dpu), dh = Math.ceil((B.y1 - B.y0) * B.dpu);
    // 1) 今の絵を大きく描く
    var big = document.createElement('canvas'); big.width = dw * HI; big.height = dh * HI;
    var bg = big.getContext('2d'), s = B.dpu * HI, keep = BB.FIG_STYLE;
    BB.FIG_STYLE = '';
    try { BB.drawFigure(bg, kind, team, pose, -B.x0 * s, -B.y0 * s, s, false); } finally { BB.FIG_STYLE = keep; }
    // 2) ドットの数まで縮める：1ドットに入る元の絵のピクセルのうち、いちばん多い色にする（平均すると色が混ざって濁るので）。
    //    半分以上が塗られていないドットは空き
    var bd = bg.getImageData(0, 0, dw * HI, dh * HI).data, W2 = dw * HI;
    var d = new Uint8ClampedArray(dw * dh * 4), solid = new Uint8Array(dw * dh), i, x, y, px = [];
    for (y = 0; y < dh; y++) for (x = 0; x < dw; x++) {
      var cnt = {}, best = null, bn = 0, filled = 0;
      for (var yy = 0; yy < HI; yy++) for (var xx = 0; xx < HI; xx++) {
        var t = ((y * HI + yy) * W2 + x * HI + xx) * 4;
        if (bd[t + 3] < 160) continue;
        filled++;
        var ck = (bd[t] >> 3) << 10 | (bd[t + 1] >> 3) << 5 | (bd[t + 2] >> 3);
        var e = cnt[ck] || (cnt[ck] = [0, 0, 0, 0]); e[0] += bd[t]; e[1] += bd[t + 1]; e[2] += bd[t + 2]; e[3]++;
        if (e[3] > bn) { bn = e[3]; best = e; }
      }
      if (filled * 2 < HI * HI || !best) continue;
      i = y * dw + x; solid[i] = 1;
      px.push(i, best[0] / best[3], best[1] / best[3], best[2] / best[3]);
    }
    // 3) 打者のイラスト（陰影のある絵）は、色を14色にまとめる（よく使われる色に寄せる。レトロなゲームの限られた色のように）
    var pal = kind === 'batter' && team === 'us' ? kmeans(px, B.colors) : null;
    for (var n = 0; n < px.length; n += 4) {
      var c = pal ? pal[nearest(pal, px[n + 1], px[n + 2], px[n + 3])] : [px[n + 1], px[n + 2], px[n + 3]], t2 = px[n] * 4;
      d[t2] = c[0]; d[t2 + 1] = c[1]; d[t2 + 2] = c[2]; d[t2 + 3] = 255;
    }
    // 4) 外側に1ドットの輪郭
    var out = document.createElement('canvas'); out.width = dw + 2; out.height = dh + 2;
    var og = out.getContext('2d'), od = og.createImageData(dw + 2, dh + 2), o = od.data;
    function S(x, y) { return x >= 0 && y >= 0 && x < dw && y < dh && solid[y * dw + x]; }
    for (y = -1; y <= dh; y++) for (x = -1; x <= dw; x++) {
      var j = ((y + 1) * (dw + 2) + (x + 1)) * 4;
      if (S(x, y)) { var k = (y * dw + x) * 4; o[j] = d[k]; o[j + 1] = d[k + 1]; o[j + 2] = d[k + 2]; o[j + 3] = 255; }
      else if (S(x - 1, y) || S(x + 1, y) || S(x, y - 1) || S(x, y + 1)) { o[j] = OUT[0]; o[j + 1] = OUT[1]; o[j + 2] = OUT[2]; o[j + 3] = 255; }
    }
    og.putImageData(od, 0, 0);
    return { cv: out, B: B };
  }
  function nearest(pal, r, g, b) { var bi = 0, bd = 1e9; for (var k = 0; k < pal.length; k++) { var dr = r - pal[k][0], dg = g - pal[k][1], db = b - pal[k][2], dd = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 * 2; if (dd < bd) { bd = dd; bi = k; } } return bi; }
  // 色の代表を選ぶ（k平均法）。はじめの代表は、明るさの順に均等に取る
  function kmeans(px, K) {
    var n0 = px.length / 4; if (!n0) return [[0, 0, 0]];
    if (n0 > 6000) { var st = n0 / 6000, sub = []; for (var q = 0; q < 6000; q++) { var o = Math.floor(q * st) * 4; sub.push(px[o], px[o + 1], px[o + 2], px[o + 3]); } px = sub; }   // 多いときは、均等に間引いた6000ドットで代表の色を選ぶ（速くするため）
    var n = px.length / 4;
    var idx = []; for (var i = 0; i < n; i++) idx.push(i);
    idx.sort(function (a, b) { return (px[a * 4 + 1] + px[a * 4 + 2] + px[a * 4 + 3]) - (px[b * 4 + 1] + px[b * 4 + 2] + px[b * 4 + 3]); });
    var pal = []; for (var k = 0; k < K; k++) { var j = idx[Math.floor((k + 0.5) / K * n)] * 4; pal.push([px[j + 1], px[j + 2], px[j + 3]]); }
    for (var it = 0; it < 10; it++) {
      var sum = pal.map(function () { return [0, 0, 0, 0]; });
      for (i = 0; i < n; i++) { var r = px[i * 4 + 1], g = px[i * 4 + 2], b = px[i * 4 + 3], c = nearest(pal, r, g, b); sum[c][0] += r; sum[c][1] += g; sum[c][2] += b; sum[c][3]++; }
      pal = sum.map(function (s, k) { return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : pal[k]; });
    }
    return pal.map(function (c) { return c.map(Math.round); });
  }

  // drawFigure と同じ引数：(x,y)＝足もと、scale＝単位あたりのピクセル
  // 前もって作った画像（src/pixel_img.js、tools/gen_pixel.js で作る）があれば、それを使う。なければ、その場で作る
  function fromImage(key, kind) {
    var src = BB.PIXEL_IMG && BB.PIXEL_IMG[key]; if (!src) return null;
    var im = new Image(); im.src = src;
    return { cv: im, B: boxOf(kind), img: true };
  }
  function raw(ctx, kind, team, pose, x, y, scale, flip) { var keep = BB.FIG_STYLE; BB.FIG_STYLE = ''; try { BB.drawFigure(ctx, kind, team, pose, x, y, scale, flip); } finally { BB.FIG_STYLE = keep; } }
  BB.drawPixelFigure = function (ctx, kind, team, pose, x, y, scale, flip) {
    if (!BOX[kind]) kind = 'fielder';
    var p = poseKey(kind, team, pose), key = BB.FIG_STYLE + '/' + kind + '/' + team + '/' + keyStr(p);
    var sp = cache[key] || (cache[key] = fromImage(key, kind));
    if (!sp) { if (kind === 'batter' && !batterReady()) return raw(ctx, kind, team, pose, x, y, scale, flip); sp = cache[key] = build(kind, team, p); }
    if (sp.img && !(sp.cv.complete && sp.cv.naturalWidth)) return raw(ctx, kind, team, pose, x, y, scale, flip);   // 画像の読み込みが終わるまでは、元の絵
    var B = sp.B, px = scale / B.dpu;           // 1ドットの大きさ（画面のピクセル）
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sp.cv, (B.x0 * B.dpu - 1) * px, (B.y0 * B.dpu - 1) * px, sp.cv.width * px, sp.cv.height * px);
    ctx.restore();
  };
  // 試合で使うコマの一覧（前もって作る画像の一覧にも使う）
  BB.PIXEL_JOBS = function () {
    var jobs = [];
    ['us', 'them'].forEach(function (tm) {
      (tm === 'us' ? ['stance', 'stride', 'swing', 'bunt'] : ['stance', 'stride', 'swing', 'follow', 'bunt']).forEach(function (k) { jobs.push(['batter', tm, k]); });
      ['set', 'lift', 'follow'].forEach(function (k) { jobs.push(['pitcher', tm, k]); });
      ['ready', 'run1', 'run2'].forEach(function (k) { jobs.push(['fielder', tm, k]); });
    });
    return jobs;
  };
  BB.PIXEL_BOX = function (level, kind) { var keep = BB.FIG_STYLE; BB.FIG_STYLE = level; try { return boxOf(kind); } finally { BB.FIG_STYLE = keep; } };
  // 画像を作る（tools/gen_batter_pix.js から呼ぶ）
  BB.PIXEL_BUILD = function (level, kind, team, pose, mul) {
    var keep = BB.FIG_STYLE; BB.FIG_STYLE = level;
    try { var p = poseKey(kind, team, pose); return { key: level + '/' + kind + '/' + team + '/' + keyStr(p), url: build(kind, team, p, mul).cv.toDataURL('image/png') }; } finally { BB.FIG_STYLE = keep; }
  };
  // 先に作っておく（試合中に初めて出るコマを作ると、一瞬止まるので）。少しずつ、間をあけて作る
  var warmT = null;
  BB.pixelWarm = function () {
    clearTimeout(warmT);
    if (!BB.FIG_STYLE || typeof document === 'undefined') return;
    if (!batterReady()) { warmT = setTimeout(BB.pixelWarm, 500); return; }
    var st = BB.FIG_STYLE, jobs = BB.PIXEL_JOBS();
    (function next() {
      if (BB.FIG_STYLE !== st || !jobs.length) return;
      var j = jobs.shift(), p = poseKey(j[0], j[1], j[2]), key = st + '/' + j[0] + '/' + j[1] + '/' + keyStr(p);
      if (!cache[key]) cache[key] = fromImage(key, j[0]) || build(j[0], j[1], p);   // 画像があれば読み込むだけ（軽い）
      warmT = setTimeout(next, cache[key].img ? 0 : 30);
    })();
  };
})(globalThis.BB = globalThis.BB || {});
