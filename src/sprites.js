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
  // 画像版の打者：構えはイラストそのまま。振った後は同じ絵の体にバットだけ描き足す
  // スイングの軌道：捕手側から見て、バットの先は「頭の後ろ → 背中側へ落ちる → 本塁の前を横切る（ミート）
  //  → 投手側へ抜ける → 前の肩の上へ巻きつく」の順に、画面上で反時計回りに一回転する
  //  t=0 構え、t≈0.62 ミート（バットが本塁側へ水平）、t=1 フォロースルー
  var SW_A0 = -2.31, SW_SPAN = 2 * Math.PI + 0.45, BAT_L = 78;
  BB.SWING_CONTACT = (SW_A0 - (-2 * Math.PI)) / SW_SPAN;
  function swingAt(t) {
    t = Math.max(0, Math.min(1, t));
    var e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); // 振り出しと終わりはゆっくり
    var ang = SW_A0 - e * SW_SPAN;
    // 手：肩口 → 体の前（低め）→ 前の肩の上
    var hx = 112 + Math.sin(e * Math.PI) * 9 - e * 20, hy = 190 + Math.sin(e * Math.PI) * 14 - e * 10;
    // 投手方向（画面の上）・捕手方向（画面の下）を向くときは奥行きで短く見える
    var L = BAT_L * (Math.sin(ang) < 0 ? 1 - 0.42 * Math.pow(-Math.sin(ang), 2) * (e > 0.3 ? 1 : 0.2) : 1 - 0.25 * Math.pow(Math.sin(ang), 2));
    return { h: [hx, hy], tip: [hx + Math.cos(ang) * L, hy + Math.sin(ang) * L], ang: ang, rot: 0.11 * e };
  }
  BB.swingAt = swingAt;
  // 振り終わりの体（本家の分析：体が投手側へ回りきり、背中が捕手側を向く。脚は伸び、
  //  前足の膝がまっすぐ、後ろ足はかかとが上がってつま先立ち。腕は左肩の上に巻きつき、
  //  バットは頭の後ろで横向き（捕手から見て左向き）に寝る）
  function backBody(g, P, k) {
    var U = P.uni, UD = P.uniD;
    // 後ろ足（捕手側から見て左）：膝を内側へ折り、かかとを上げてつま先で回る
    blob(g, [[78, 234], [92, 234], [96, 248], [100, 262], [97, 270], [90, 268], [84, 256], [77, 244]], P.pantsD);
    blob(g, [[90, 262], [99, 263], [102, 282], [96, 285], [91, 280]], P.sock);
    blob(g, [[92, 280], [103, 279], [107, 289], [101, 293], [91, 291]], SHOE);
    // 前足（右）：やや外へ開いて伸び、体重を受け止める
    blob(g, [[95, 234], [110, 233], [114, 250], [117, 270], [108, 272], [103, 252], [97, 244]], P.pants);
    blob(g, [[108, 266], [117, 266], [119, 289], [110, 290]], P.sock);
    blob(g, [[106, 288], [121, 288], [126, 296], [107, 299], [104, 294]], SHOE);
    // 腰（だぼっとしたズボン）・ベルト
    blob(g, [[77, 218], [112, 218], [114, 230], [111, 239], [93, 241], [78, 239], [75, 229]], P.pants);
    blob(g, [[77, 220], [84, 220], [82, 238], [78, 238], [75, 229]], P.pantsD, 0);
    blob(g, [[77, 218], [112, 218], [114, 230], [111, 239], [93, 241], [78, 239], [75, 229]], null);
    shape(g, [I(76.5, 217), I(112.5, 217), I(112.5, 221.5), I(76.5, 221.5)], P.belt, 1.2);
    // 背中：投手側（右）へ少しひねり、肩は丸く、腰に向かって細く
    var T = [[80, 181], [93, 177], [108, 181], [114, 190], [112, 205], [110, 218], [80, 218], [77, 204], [75, 190]];
    blob(g, T, U);
    blob(g, [[80, 182], [87, 180], [85, 200], [84, 217], [80, 217], [77, 204], [75, 190]], UD, 0);
    blob(g, [[100, 182], [108, 182], [113, 191], [111, 206], [108, 214], [104, 200]], 'rgba(255,255,255,.35)', 0);
    blob(g, T, null);
    // 背番号（小さめ）
    var n = I(96, 207); g.save(); g.translate(n[0], n[1]); g.fillStyle = P.main; g.font = 'bold 13px "Archivo", sans-serif'; g.textAlign = 'center'; g.fillText('7', 0, 0); g.restore();
    // 首・後頭部（ヘルメットの背面、ひさしは投手側）
    blob(g, [[90, 172], [101, 171], [102, 181], [89, 181]], P.skinD, 1.4);
    var hc = I(96, 162); ell(g, hc[0], hc[1], 11.5, 11, P.main);
    g.save(); g.beginPath(); g.ellipse(hc[0], hc[1], 11.5, 11, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = P.mainD; g.beginPath(); g.ellipse(hc[0] - 6, hc[1] + 6, 12, 9, 0, 0, Math.PI * 2); g.fill(); g.restore();
    blob(g, [[104, 162], [111, 160], [113, 167], [106, 169]], P.mainD); // 耳あて（投手側）
    g.beginPath(); g.ellipse(hc[0] - 3, hc[1] - 5.5, 4.4, 2.1, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    ell(g, hc[0], hc[1], 11.5, 11, 'rgba(0,0,0,0)');
  }
  // 両腕：肩から左肩の上の手へ（振り終わり）
  function backArms(g, P, h) {
    var mid = [(112 + h[0]) / 2 + 4, Math.min(186, h[1]) - 4];
    armI(g, [[109, 186], mid, [h[0] + 3, h[1] + 2]], 5.2, P.sleeve);
    armI(g, [[80, 186], [h[0] < 90 ? 74 : 86, (186 + h[1]) / 2 + 3], [h[0] + 1, h[1] + 4]], 5.6, P.sleeve);
    var hh = I(h[0], h[1]);
    ell(g, hh[0] + 2, hh[1] + 1, 3.6, 3.3, P.acc, 1.3); ell(g, hh[0] - 1, hh[1] - 1, 3.8, 3.4, P.acc, 1.3);
  }
  // スイング：体全体で振る。本家の分析に合わせた4段階
  //  0〜0.35 踏み込み：前足を踏み出し、腰が沈み、上体が少し捕手側へひねられる（バットはまだ立ったまま後ろへ）
  //  0.35〜0.6 回転：腰→肩の順に投手側へ回り、バットが寝て体の前を横切る（ミート）
  //  0.6〜1 振り抜き：背中が捕手側を向き、脚が伸び、バットは左肩の上で横向きに
  function batterImg(g, pose) {
    var IM = BB.BATTER_IMG || {}, st = IM.stance, nb = IM.nobat;
    if (!st || !st.complete || !st.naturalWidth || !nb || !nb.complete || !nb.naturalWidth) return false;
    if (pose === 'stance') { g.drawImage(st, -49, -182, 96, 190); return true; }
    if (pose === 'bunt') { g.save(); g.rotate(0.03); batI(g, [112, 190], [170, 190]); g.drawImage(nb, -49, -182, 96, 190); batI(g, [119, 192], [170, 190]); g.restore(); return true; }
    var t = typeof pose === 'object' ? pose.t : (pose === 'swing' ? 0.5 : 1);
    var P = BB.TEAM_PAL.us;
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    if (t < 0.48) {
      // 踏み込み〜回転の始まり：イラストの体をひねる（横に縮めて回転して見せ、沈み込む）
      var a = ease(t / 0.48);
      var sq = 1 - 0.16 * Math.max(0, (t - 0.25) / 0.23); // 回り始めると横幅が少し細く見える
      var sink = 4 * Math.sin(a * Math.PI);
      var hands = [112 - 2 * a, 190 + 16 * a]; // 手は肩口から胸の前（低め）へ
      var ang = -2.31 - a * 1.9;               // バットは後ろへ倒れて寝ていく
      var L = 74 - 26 * Math.max(0, Math.sin(-ang)) * a;
      var tip = [hands[0] + Math.cos(ang) * L, hands[1] + Math.sin(ang) * L];
      g.save(); g.translate(0, sink); g.translate(4 * a, 0); g.rotate(0.07 * a); g.scale(sq, 1);
      batI(g, hands, tip);
      g.drawImage(nb, -49, -182, 96, 190);
      var hh = I(hands[0], hands[1]); ell(g, hh[0], hh[1], 3.6, 3.3, P.acc, 1.3);
      g.restore();
      return true;
    }
    // ミート〜振り抜き：背中側の体（回りきった姿）
    var b = ease((t - 0.48) / 0.52);
    var hx = 118 - 40 * b, hy = 196 - 20 * b;           // 手：体の前（投手側）→ 左肩の上
    var ang2 = Math.PI * (0.02 + 1.0 * b);               // バット：投手側へ水平 → 頭の後ろで左向き
    var L2 = 78 - 30 * Math.sin(Math.min(Math.PI, ang2)) ; // 捕手側を通る間は奥行きで短く
    var tip2 = [hx + Math.cos(ang2) * L2, hy - Math.sin(ang2) * L2 * 0.35];
    g.save(); g.translate(0, 3 * (1 - b));
    var behind = b > 0.35;
    if (behind) batI(g, [hx, hy], tip2);
    backBody(g, P, b);
    if (!behind) batI(g, [hx, hy], tip2);
    backArms(g, P, [hx, hy]);
    g.restore();
    // 残像（振り抜く途中だけ）
    return true;
  }
  function batter(g, P, pose, flip) {
    if (P === BB.TEAM_PAL.us && batterImg(g, pose)) return;
    if (typeof pose === 'object') pose = pose.t < 0.45 ? 'stance' : (pose.t < 0.8 ? 'swing' : 'follow');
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
      // 首：肩の上から後頭部へつながる
      blob(g, [[92 + dx, 176], [103 + dx, 174], [107 + dx, 184], [103 + dx, 192], [93 + dx, 190], [89 + dx, 183]], P.skinD, 1.5);
      // 顔（あごから頬）：ひさしの下にのぞく
      blob(g, [[100 + dx, 168], [117 + dx, 169], [119 + dx, 176], [115 + dx, 183], [106 + dx, 185], [100 + dx, 179]], P.skin, 1.5);
      g.fillStyle = OUT; var e = I(114.5 + dx, 174.5); g.beginPath(); g.ellipse(e[0], e[1], 0.9, 1.4, 0, 0, Math.PI * 2); g.fill();
      // 耳あて
      blob(g, [[96 + dx, 166], [106 + dx, 167], [107 + dx, 177], [102 + dx, 182], [96 + dx, 179], [94 + dx, 172]], P.mainD);
      var c = I(107 + dx, 164);
      ell(g, c[0], c[1], 12, 11, P.main);
      g.save(); g.beginPath(); g.ellipse(c[0], c[1], 12, 11, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = P.mainD; g.beginPath(); g.ellipse(c[0] - 5, c[1] + 8, 13, 7, 0.3, 0, Math.PI * 2); g.fill(); g.restore();
      blob(g, [[115 + dx, 164], [124 + dx, 166.5], [127 + dx, 170.5], [119 + dx, 172], [112 + dx, 170]], P.main);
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
  // 実際の投球動作の区切りに合わせたキーポーズ（本塁側から見た右投手。左投手は左右反転）
  //  set     : セット。本塁に対して横向きに立ち（肩幅が狭く見える）、胸の前でグラブに手を収める
  //  lift    : 踏み出す足の膝を腰より上まで上げ、軸足一本で立つ
  //  stride  : 踏み出し。腰が沈み、グラブは本塁方向、投げる腕は下から後ろへ
  //  cock    : 踏み出し足の着地。胸が本塁を向き、肘は肩の高さ、前腕が立つ（最大外旋）
  //  release : 体がグラブ側へ倒れ、腕が斜め上に伸びてリリース。軸足はつま先を引きずる
  //  follow  : 腕が反対の膝の方へ振り下ろされ、上体が前に倒れ、軸足が後ろから跳ね上がる
  //  ws=[肩の半幅, 投げる側の肩の上がり]
  BB.PITCHER_POSE = {
    set:     { head: [0, -33], sh: [0, -28], hip: [0, -17], ws: [3.3, 0], stK: [-1.5, -9], stF: [-1.8, 0], frK: [1.6, -9], frF: [2, 0], tE: [-3.6, -23], tH: [0.6, -22.4], gE: [3.9, -23.4], gH: [1.3, -22.4] },
    lift:    { head: [-0.8, -33.6], sh: [-0.6, -28.6], hip: [-0.3, -17.2], ws: [3.3, 0], stK: [-1.6, -9], stF: [-1.8, 0], frK: [2.6, -20.8], frF: [0.6, -12.6], tE: [-3.9, -24.4], tH: [0.6, -24.6], gE: [3.8, -25], gH: [1.4, -24.6] },
    stride:  { head: [0.6, -30.2], sh: [0.4, -25.4], hip: [0.6, -14.8], ws: [4.1, 0.4], stK: [-3.6, -8.6], stF: [-5.4, -0.4], frK: [3.6, -7.6], frF: [5.2, 1.4], tE: [-7.2, -22.4], tH: [-9.6, -18.4], gE: [5.6, -25], gH: [7.6, -25.6] },
    cock:    { head: [1.2, -29.6], sh: [1.0, -24.8], hip: [0.8, -14.4], ws: [4.8, 0.3], stK: [-4.2, -8.4], stF: [-6.6, -0.8], frK: [4.2, -7.2], frF: [5.6, 1.6], tE: [-8.4, -25.4], tH: [-9, -32.2], gE: [5.8, -21.4], gH: [3.4, -19.8] },
    release: { head: [2.8, -27.6], sh: [2.2, -23.6], hip: [1.2, -13.8], ws: [4.8, 1.7], stK: [-4.6, -7.6], stF: [-7.6, -1.8], frK: [4.6, -7], frF: [5.8, 1.6], tE: [-5.6, -29], tH: [-8.8, -34.4], gE: [6, -19.2], gH: [3.8, -17.6] },
    follow:  { head: [3.4, -26.2], sh: [2.8, -21.6], hip: [1.4, -13.4], ws: [4.6, -1.2], stK: [-5, -9.6], stF: [-8.6, -5.6], frK: [4.6, -6.8], frF: [5.8, 1.6], tE: [2.4, -17.4], tH: [5.6, -12], gE: [6.6, -19.6], gH: [4.4, -21.4] }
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
    var w = J.ws[0], tl = J.ws[1], sT = [J.sh[0] - w, J.sh[1] - tl], sG = [J.sh[0] + w, J.sh[1] + tl], hw = 2.6 + w * 0.3;
    limb(g, [[J.sh[0], J.sh[1] - 0.5], [J.head[0], J.head[1] + 2.5]], 1.9, P.skin, ol); // 首
    shape(g, [sT, sG, [J.hip[0] + hw, J.hip[1] + 1.2], [J.hip[0] - hw, J.hip[1] + 1.2]], P.uni, ol);
    g.fillStyle = P.uniD; g.beginPath(); g.moveTo(J.sh[0] + w * 0.5, J.sh[1] + tl * 0.5 + 0.6); g.lineTo(sG[0] - 0.5, sG[1] + 0.6); g.lineTo(J.hip[0] + hw - 0.4, J.hip[1] + 0.6); g.lineTo(J.hip[0] + hw * 0.45, J.hip[1] + 0.6); g.closePath(); g.fill();
    g.strokeStyle = P.belt || P.mainD; g.lineWidth = 1.4; g.beginPath(); g.moveTo(J.hip[0] - hw + 0.1, J.hip[1] + 0.4); g.lineTo(J.hip[0] + hw - 0.1, J.hip[1] + 0.4); g.stroke();
    // グラブの腕
    limb(g, [[sG[0] - 0.4, sG[1] + 1], J.gE, J.gH], 2.5, P.uni, ol);
    ell(g, J.gH[0], J.gH[1], 2.5, 2.5, GLOVE, ol);
    // 頭・帽子
    ell(g, J.head[0], J.head[1], 3.4, 3.6, P.skin, ol);
    shape(g, [[J.head[0] - 3.7, J.head[1] - 1.3], [J.head[0] + 3.7, J.head[1] - 1.3], [J.head[0] + 3, J.head[1] - 4.8], [J.head[0] - 3, J.head[1] - 4.8]], P.main, ol);
    g.fillStyle = P.mainD; g.fillRect(J.head[0] - 4.2, J.head[1] - 1.7, 8.4, 1.2);
    // 投げる腕（いちばん手前）
    limb(g, [[sT[0] + 0.4, sT[1] + 1], J.tE, J.tH], 2.5, P.uni, ol);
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
