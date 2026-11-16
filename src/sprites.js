/* 人物（セルルック）：輪郭線つきのベタ塗り＋1段の影。打者は斜め後ろ、投手・野手は正面
 * drawFigure(ctx, kind, team, pose, x, y, scale, flip)
 *   (x,y)=足元の画面座標。scale は「単位あたりのピクセル」。高さは打者76・投手36・野手22単位
 */
(function (BB) {
  'use strict';
  BB.TEAM_PAL = {
    us: { main: '#446fd7', mainD: '#2d4fa8', uni: '#c9effa', uniD: '#a1c9e3', pants: '#b5e0e7', pantsD: '#93c4d3', sleeve: '#3d63c8', acc: '#d0392f', accD: '#8e2219', sock: '#3557c0', skin: '#f2c7a0', skinD: '#d79f78', belt: '#26324f' },
    them: { main: '#c8353a', mainD: '#8e1f24', uni: '#f6f2ea', uniD: '#d6cdbb', pants: '#efeadf', pantsD: '#d0c6b2', sleeve: '#2b3a66', acc: '#2b3a66', accD: '#18213d', sock: '#b5262d', skin: '#efc29a', skinD: '#d39a72', belt: '#2b3a66' }
  };
  var OUT = '#1d2433', SHOE = '#3a3d45', WOOD = '#dcbc73', WOODD = '#b08a46', GRIP = '#3a2a1c', GLOVE = '#8a5424';

  // 輪郭つきの線（手足・バット）
  function limb(g, pts, w, fill, ol) {
    ol = ol == null ? 1.6 : ol;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokeStyle = OUT; g.lineWidth = w + ol * 2; g.stroke();
    g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  function shape(g, pts, fill, ol) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath();
    g.fillStyle = fill; g.fill(); g.lineJoin = 'round'; g.strokeStyle = OUT; g.lineWidth = ol == null ? 1.6 : ol; g.stroke();
  }
  function ell(g, x, y, rx, ry, fill, ol) {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
    if (ol !== 0) { g.strokeStyle = OUT; g.lineWidth = ol == null ? 1.6 : ol; g.stroke(); }
  }
  function lerp(a, b, k) { return a + (b - a) * k; }

  // ---------- 打者：いただいたイラストの輪郭を面でなぞった形 ----------
  // 単位＝イラストの1px。原点＝後ろ足の足元（イラストの (93,300)）。高さ約148、バット先端まで約172
  function I(x, y) { return [x - 93, y - 300]; }
  // なめらかな閉曲線（Catmull-Rom）で塗り、輪郭線を付ける
  function blob(g, pts, fill, ol) {
    var q = pts.map(function (p) { return I(p[0], p[1]); }), n = q.length;
    g.beginPath(); g.moveTo(q[0][0], q[0][1]);
    for (var i = 0; i < n; i++) {
      var p0 = q[(i - 1 + n) % n], p1 = q[i], p2 = q[(i + 1) % n], p3 = q[(i + 2) % n];
      g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (ol !== 0) { g.lineJoin = 'round'; g.strokeStyle = OUT; g.lineWidth = ol == null ? 1.7 : ol; g.stroke(); }
  }
  function armI(g, pts, w, fill) { limb(g, pts.map(function (p) { return I(p[0], p[1]); }), w, fill, 1.7); }
  function batI(g, h, t) { // 先が太いバット
    var a = I(h[0], h[1]), b = I(t[0], t[1]);
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    function pt(k, w) { return [a[0] + dx * k + nx * w, a[1] + dy * k + ny * w]; }
    var top = [pt(0, 1.5), pt(0.3, 1.9), pt(0.62, 3.5), pt(0.96, 3.8)], bot = [pt(0.96, -3.8), pt(0.62, -3.5), pt(0.3, -1.9), pt(0, -1.5)];
    g.beginPath(); g.moveTo(top[0][0], top[0][1]); top.slice(1).forEach(function (p) { g.lineTo(p[0], p[1]); });
    g.quadraticCurveTo(b[0] + ux * 3.4, b[1] + uy * 3.4, bot[0][0], bot[0][1]); bot.slice(1).forEach(function (p) { g.lineTo(p[0], p[1]); });
    g.closePath();
    var grd = g.createLinearGradient(a[0], a[1], b[0], b[1]); grd.addColorStop(0, '#c9a25a'); grd.addColorStop(1, '#e9cf8c');
    g.fillStyle = grd; g.fill(); g.lineJoin = 'round'; g.strokeStyle = OUT; g.lineWidth = 1.7; g.stroke();
    g.beginPath(); var h1 = pt(0.4, 1.2), h2 = pt(0.92, 2.2); g.moveTo(h1[0], h1[1]); g.lineTo(h2[0], h2[1]); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.1; g.stroke();
    ell(g, a[0] - ux * 1, a[1] - uy * 1, 2.3, 2.3, '#b98f4a', 1.4);
  }
  // 手とバット先端（イラスト座標）。残像の計算にも使う
  BB.BATTER_GEOM = {
    stance: { hands: [110, 187], tip: [58, 131] },
    swing: { hands: [126, 205], tip: [188, 197] },
    follow: { hands: [89, 180], tip: [45, 158] },
    bunt: { hands: [118, 204], tip: [168, 196] }
  };
  function batter(g, P, pose, flip) {
    var G = BB.BATTER_GEOM[pose] || BB.BATTER_GEOM.stance;
    var turn = pose === 'swing' ? 3 : (pose === 'follow' ? 5 : 0); // 振ると腰と肩が投手側へ回る
    // --- 前足（投手側・奥）---
    blob(g, [[97, 228], [108, 232], [116 + turn * 0.4, 243], [114 + turn * 0.4, 254], [110 + turn * 0.4, 263], [102, 262], [100, 250], [94, 240]], P.pants);
    blob(g, [[103 + turn * 0.4, 259], [113 + turn * 0.4, 258], [121 + turn * 0.4, 263], [120 + turn * 0.4, 269], [106 + turn * 0.4, 270], [102 + turn * 0.4, 266]], SHOE);
    // --- 後ろ足（捕手側・手前）：ズボン → ストッキング → スパイク ---
    blob(g, [[81, 264], [92, 264], [94, 280], [96, 291], [86, 292], [84, 280]], P.sock);
    blob(g, [[71, 226], [98, 229], [100, 240], [96, 252], [93, 262], [91, 269], [80, 269], [76, 256], [68, 242], [67, 232]], P.pants);
    blob(g, [[70, 228], [75, 229], [74, 242], [80, 256], [83, 268], [80, 268], [76, 256], [68, 242]], P.pantsD, 0);
    blob(g, [[83, 289], [96, 288], [105, 293], [105, 300], [84, 300], [81, 296]], SHOE);
    // --- 胴体 ---
    var T = [[83 + turn, 184], [93 + turn, 186], [104 + turn, 193], [106 + turn, 205], [102 + turn * 0.5, 218], [100, 227], [71, 224], [72, 210], [76 + turn * 0.6, 196]];
    blob(g, T, P.uni);
    blob(g, [[83 + turn, 185], [76 + turn * 0.6, 197], [72, 211], [71.5, 223], [78, 224], [80, 208], [87 + turn, 192]], P.uniD, 0);
    blob(g, T, null);
    if (pose !== 'follow') { armI(g, [[94 + turn, 207], [102 + turn, 199]], 1.6, P.acc); armI(g, [[96 + turn, 209], [103 + turn, 203]], 1.2, P.acc); }
    // ベルト
    var bl = [I(70.5, 221), I(100.5, 225), I(100, 229.5), I(70.5, 226)];
    shape(g, bl, P.belt, 1.2);
    // --- 腕・バット・ヘルメット（構えはイラストどおり、ほかは同じ絵柄で）---
    function helmet(dx) {
      blob(g, [[95 + dx, 168], [104 + dx, 170], [106 + dx, 180], [101 + dx, 187], [94 + dx, 184], [92 + dx, 175]], P.mainD);
      blob(g, [[111 + dx, 171], [119 + dx, 172], [118 + dx, 179], [112 + dx, 181]], P.skinD, 1.2);
      var c = I(108 + dx, 163);
      ell(g, c[0], c[1], 12, 11, P.main);
      g.save(); g.beginPath(); g.ellipse(c[0], c[1], 12, 11, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = P.mainD; g.beginPath(); g.ellipse(c[0] - 5, c[1] + 8, 13, 7, 0.3, 0, Math.PI * 2); g.fill(); g.restore();
      blob(g, [[117 + dx, 163], [125 + dx, 166], [127.5 + dx, 170], [120 + dx, 171.5], [114 + dx, 169]], P.main);
      g.beginPath(); g.ellipse(c[0] - 3.5, c[1] - 5.5, 4.6, 2.2, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
      ell(g, c[0], c[1], 12, 11, 'rgba(0,0,0,0)');
    }
    function gloves(h, far) {
      blob(g, [[far[0] - 4, far[1] - 4], [far[0] + 4, far[1] - 4], [far[0] + 6, far[1] + 2], [far[0] + 2, far[1] + 6], [far[0] - 4, far[1] + 4]], P.acc);
      blob(g, [[h[0] - 6, h[1] - 6], [h[0] + 3, h[1] - 7], [h[0] + 8, h[1] - 1], [h[0] + 5, h[1] + 6], [h[0] - 4, h[1] + 7], [h[0] - 8, h[1] + 1]], P.acc);
      armI(g, [[h[0] - 5, h[1] + 4], [h[0] + 2, h[1] + 5]], 1.1, P.accD);
    }
    if (pose === 'stance') {
      blob(g, [[116, 193], [126, 196], [129, 203], [124, 208], [116, 205], [113, 198]], P.sleeve); // 奥の腕
      batI(g, [113, 189], G.tip);
      helmet(0);
      blob(g, [[80, 197], [90, 193], [104, 188], [107, 194], [96, 201], [84, 206], [79, 203]], P.sleeve); // 手前の前腕
      blob(g, [[80, 186], [90, 188], [92, 197], [86, 203], [78, 200], [76, 192]], P.uni); // 肩（袖）
      gloves([110, 186], [121, 193]);
    } else if (pose === 'swing' || pose === 'bunt') {
      var hs = G.hands, far = pose === 'bunt' ? [140, 200] : [hs[0] + 3, hs[1] + 1];
      armI(g, [[103 + turn, 196], [116, 205], far], 6, P.sleeve);
      helmet(turn * 0.6);
      batI(g, pose === 'bunt' ? [110, 205] : [hs[0] - 3, hs[1]], G.tip);
      armI(g, [[86 + turn, 193], [104, 204], hs], 7, P.sleeve);
      blob(g, [[80 + turn, 186], [90 + turn, 188], [93 + turn, 197], [86 + turn, 202], [78 + turn, 199], [76 + turn, 192]], P.uni);
      gloves(hs, far);
    } else { // follow：振り抜いてバットが左肩の後ろへ
      var hf = G.hands;
      batI(g, [hf[0] + 3, hf[1] + 1], G.tip);
      armI(g, [[103 + turn, 196], [102, 185], [hf[0] + 4, hf[1] + 1]], 6, P.sleeve);
      helmet(turn * 0.6);
      armI(g, [[86 + turn, 193], [80, 186], hf], 7, P.sleeve);
      blob(g, [[81 + turn, 187], [91 + turn, 188], [94 + turn, 197], [87 + turn, 202], [79 + turn, 199], [77 + turn, 192]], P.uni);
      gloves(hf, [hf[0] + 6, hf[1] - 2]);
    }
  }

  // ---------- 投手（正面・関節つき。ポーズ間を補間して自然な投球動作にする）単位：高さ36 ----------
  // T=投げる腕（右投手は画面の左側）、G=グラブの腕。st=軸足、fr=踏み出す足
  BB.PITCHER_POSE = {
    set:     { head: [0, -33], sh: [0, -28], hip: [0, -17], stK: [-2.4, -9], stF: [-2.8, 0], frK: [2.4, -9], frF: [2.8, 0], tE: [-5, -23.5], tH: [-0.8, -21.5], gE: [5, -23.5], gH: [0.8, -21.5] },
    lift:    { head: [-0.6, -33.6], sh: [-0.5, -28.6], hip: [-0.3, -17.2], stK: [-2.2, -9], stF: [-2.6, 0], frK: [4.2, -20], frF: [2.4, -11.5], tE: [-5.5, -24.5], tH: [-0.5, -24.5], gE: [5, -25], gH: [1, -24.5] },
    stride:  { head: [0.8, -30], sh: [0.8, -25.2], hip: [0.5, -14.6], stK: [-4.6, -8], stF: [-7, -0.2], frK: [5.2, -8.4], frF: [7.4, 0.6], tE: [-8, -26.5], tH: [-10.5, -32.5], gE: [6.8, -24], gH: [9.6, -21.5] },
    release: { head: [2.2, -27.6], sh: [2.2, -23.2], hip: [1.2, -13.8], stK: [-4.8, -8.2], stF: [-8, -1.5], frK: [5.6, -7.4], frF: [7.2, 0.8], tE: [-2.8, -29.5], tH: [-1.2, -35], gE: [6.6, -19.5], gH: [4.4, -17] },
    follow:  { head: [3.4, -24.4], sh: [3, -20.2], hip: [1.6, -12.8], stK: [-5.4, -11.5], stF: [-9, -6.5], frK: [5.8, -7], frF: [7.2, 0.8], tE: [3.2, -15.5], tH: [7.4, -10.5], gE: [7.4, -18.5], gH: [5, -20.5] }
  };
  function mixPose(A, B, k) { var o = {}; for (var key in A) o[key] = [lerp(A[key][0], B[key][0], k), lerp(A[key][1], B[key][1], k)]; return o; }
  function pitcher(g, P, pose) {
    var PP = BB.PITCHER_POSE, J;
    if (typeof pose === 'string') J = PP[pose] || PP.set;
    else J = mixPose(PP[pose.a] || PP.set, PP[pose.b] || PP.set, pose.k);
    var ol = 0.9, pants = P.pants || P.uni;
    function shoe(f) { ell(g, f[0], f[1] - 0.4, 2.7, 1.3, SHOE, ol); }
    // 脚（軸足 → 踏み出す足）
    limb(g, [[J.hip[0] - 1.8, J.hip[1]], J.stK, [J.stF[0], J.stF[1] - 1.2]], 3.3, pants, ol); shoe(J.stF);
    limb(g, [[J.hip[0] + 1.8, J.hip[1]], J.frK, [J.frF[0], J.frF[1] - 1.2]], 3.3, pants, ol); shoe(J.frF);
    // 胴
    shape(g, [[J.sh[0] - 4.8, J.sh[1]], [J.sh[0] + 4.8, J.sh[1]], [J.hip[0] + 4, J.hip[1] + 1.2], [J.hip[0] - 4, J.hip[1] + 1.2]], P.uni, ol);
    g.fillStyle = P.uniD; g.beginPath(); g.moveTo(J.sh[0] + 2.4, J.sh[1] + 0.6); g.lineTo(J.sh[0] + 4.3, J.sh[1] + 0.6); g.lineTo(J.hip[0] + 3.6, J.hip[1] + 0.6); g.lineTo(J.hip[0] + 1.8, J.hip[1] + 0.6); g.closePath(); g.fill();
    g.strokeStyle = P.belt || P.mainD; g.lineWidth = 1.4; g.beginPath(); g.moveTo(J.hip[0] - 3.9, J.hip[1] + 0.4); g.lineTo(J.hip[0] + 3.9, J.hip[1] + 0.4); g.stroke();
    // グラブの腕
    limb(g, [[J.sh[0] + 4.4, J.sh[1] + 1], J.gE, J.gH], 2.5, P.uni, ol);
    ell(g, J.gH[0], J.gH[1], 2.5, 2.5, GLOVE, ol);
    // 頭・帽子
    ell(g, J.head[0], J.head[1], 3.4, 3.6, P.skin, ol);
    shape(g, [[J.head[0] - 3.7, J.head[1] - 1.3], [J.head[0] + 3.7, J.head[1] - 1.3], [J.head[0] + 3, J.head[1] - 4.8], [J.head[0] - 3, J.head[1] - 4.8]], P.main, ol);
    g.fillStyle = P.mainD; g.fillRect(J.head[0] - 4.2, J.head[1] - 1.7, 8.4, 1.2);
    // 投げる腕（いちばん手前）
    limb(g, [[J.sh[0] - 4.4, J.sh[1] + 1], J.tE, J.tH], 2.5, P.uni, ol);
    ell(g, J.tH[0], J.tH[1], 1.6, 1.6, P.skin, 0.7);
  }

  // ---------- 野手（構え／走る）単位：高さ22 ----------
  function fielder(g, P, pose) {
    var ol = 0.8;
    if (pose === 'run1' || pose === 'run2') {
      var a = pose === 'run1' ? 1 : -1;
      limb(g, [[-1, -10], [-1 - a * 3, -5], [-1 - a * 3.5, -1]], 2.2, P.uni, ol); limb(g, [[1, -10], [1 + a * 3, -5], [1 + a * 3.5, -1]], 2.2, P.uni, ol);
      shape(g, [[-3, -19], [3, -19], [2.8, -9.5], [-2.8, -9.5]], P.uni, ol);
      limb(g, [[-3, -17], [-4 + a * 2, -13]], 1.7, P.uni, ol); limb(g, [[3, -17], [4 - a * 2, -13]], 1.7, P.uni, ol);
      ell(g, 0, -21, 2.3, 2.4, P.skin, ol); shape(g, [[-2.5, -22], [2.5, -22], [2, -24.2], [-2, -24.2]], P.main, ol);
      return;
    }
    // 構え：腰を落として膝に手
    limb(g, [[-2, -9], [-4.5, -5], [-4, -1]], 2.3, P.uni, ol); limb(g, [[2, -9], [4.5, -5], [4, -1]], 2.3, P.uni, ol);
    ell(g, -4.2, -0.3, 1.9, 0.9, SHOE, ol); ell(g, 4.2, -0.3, 1.9, 0.9, SHOE, ol);
    shape(g, [[-3.5, -16.5], [3.5, -16.5], [3, -8.5], [-3, -8.5]], P.uni, ol);
    limb(g, [[-3.3, -15], [-4.6, -7]], 1.7, P.uni, ol); limb(g, [[3.3, -15], [4.6, -7]], 1.7, P.uni, ol);
    ell(g, -4.8, -6.5, 1.7, 1.7, GLOVE, ol);
    ell(g, 0, -18.5, 2.3, 2.4, P.skin, ol); shape(g, [[-2.6, -19.6], [2.6, -19.6], [2.1, -21.8], [-2.1, -21.8]], P.main, ol);
  }

  BB.drawFigure = function (ctx, kind, team, pose, x, y, scale, flip) {
    var P = BB.TEAM_PAL[team] || BB.TEAM_PAL.us;
    ctx.save();
    ctx.translate(x, y);
    var s = scale * (kind === 'batter' ? 1 : 1);
    ctx.scale(flip ? -s : s, s);
    if (kind === 'batter') batter(ctx, P, pose, flip);
    else if (kind === 'pitcher') pitcher(ctx, P, pose);
    else fielder(ctx, P, pose);
    ctx.restore();
  };
})(globalThis.BB = globalThis.BB || {});
