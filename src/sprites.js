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
  // 振り終わりの姿（本家の全コマ分析：構えの次のコマでいきなりこの姿になり、以後まったく動かない）
  //  ・立ち上がって構えより頭が少し高く、本塁側へ寄る　・背中が完全に捕手側を向く
  //  ・脚はまっすぐで両足は近い　・手は頭の左、頭と同じ高さ　・バットは頭の後ろを通って左上へ長く（約25°）
  var FX = 14, FY = -6; // 構えに対する体の移動（本塁側へ・上へ）
  function F(x, y) { return [x + FX, y + FY]; }
  function blobF(g, pts, fill, ol) { blob(g, pts.map(function (p) { return F(p[0], p[1]); }), fill, ol); }
  function backBody(g, P) {
    var U = P.uni, UD = P.uniD;
    // 脚：まっすぐ、両足を近づけて立つ（足元は動かさない）
    blob(g, [[86, 232], [99, 232], [100, 262], [98, 284], [89, 285], [87, 262]], P.pantsD);
    blob(g, [[90, 272], [99, 272], [99, 292], [90, 292]], P.sock);
    blob(g, [[86, 290], [101, 290], [104, 298], [85, 299]], SHOE);
    blob(g, [[100, 232], [114, 232], [114, 262], [113, 284], [104, 285], [102, 262]], P.pants);
    blob(g, [[104, 272], [113, 272], [114, 292], [105, 292]], P.sock);
    blob(g, [[102, 290], [118, 290], [122, 298], [101, 299]], SHOE);
    // 腰・ベルト
    blob(g, [[84, 214], [116, 214], [118, 226], [115, 236], [100, 238], [86, 236], [83, 226]], P.pants);
    blob(g, [[84, 216], [91, 216], [89, 234], [85, 234], [83, 226]], P.pantsD, 0);
    blob(g, [[84, 214], [116, 214], [118, 226], [115, 236], [100, 238], [86, 236], [83, 226]], null);
    shape(g, [I(83.5, 213), I(116.5, 213), I(116.5, 217.5), I(83.5, 217.5)], P.belt, 1.2);
    // 背中
    var T = [[80, 181], [93, 177], [108, 181], [114, 190], [112, 205], [110, 218], [80, 218], [77, 204], [75, 190]];
    blobF(g, T, U);
    blobF(g, [[80, 182], [87, 180], [85, 200], [84, 217], [80, 217], [77, 204], [75, 190]], UD, 0);
    blobF(g, [[100, 182], [108, 182], [113, 191], [111, 206], [108, 214], [104, 200]], 'rgba(255,255,255,.35)', 0);
    blobF(g, T, null);
    var n = I(96 + FX, 207 + FY); g.save(); g.translate(n[0], n[1]); g.fillStyle = P.main; g.font = 'bold 13px "Archivo", sans-serif'; g.textAlign = 'center'; g.fillText('7', 0, 0); g.restore();
    // 首・後頭部
    blobF(g, [[90, 172], [101, 171], [102, 181], [89, 181]], P.skinD, 1.4);
    var hc = I(96 + FX, 160 + FY); ell(g, hc[0], hc[1], 13, 12.5, P.main);
    g.save(); g.beginPath(); g.ellipse(hc[0], hc[1], 13, 12.5, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = P.mainD; g.beginPath(); g.ellipse(hc[0] - 6, hc[1] + 6, 12, 9, 0, 0, Math.PI * 2); g.fill(); g.restore();
    blobF(g, [[104, 162], [111, 160], [113, 167], [106, 169]], P.mainD);
    g.beginPath(); g.ellipse(hc[0] - 3, hc[1] - 5.5, 4.4, 2.1, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    ell(g, hc[0], hc[1], 13, 12.5, 'rgba(0,0,0,0)');
  }
  function batterImg(g, pose) {
    var IM = BB.BATTER_IMG || {}, st = IM.stance, nb = IM.nobat;
    if (!st || !st.complete || !st.naturalWidth || !nb || !nb.complete || !nb.naturalWidth) return false;
    if (pose === 'stance') { g.drawImage(st, -49, -182, 96, 190); return true; }
    if (pose === 'bunt') { g.save(); g.rotate(0.03); batI(g, [112, 190], [170, 190]); g.drawImage(nb, -49, -182, 96, 190); batI(g, [119, 192], [170, 190]); g.restore(); return true; }
    // 本家のコマ割り：構え → タメ（足を上げる。投手が足を上げた時から）→ 振り抜き。途中のコマは挟まない
    //   いただいた3コマのうち、タメと振り抜きの絵（tools/cut_swing3.py で切り抜いて構えの座標に合わせたもの）
    var key = pose === 'stride' ? 'load' : 'swing';
    var M = (BB.BATTER_GEN || {})[key], img = IM[key];
    if (!M || !img || !img.complete || !img.naturalWidth) { g.drawImage(st, -49, -182, 96, 190); return true; }
    g.drawImage(img, M.x, M.y, M.w, M.h);
    return true;
  }

  // ---------- 打者（投手と同じ作り：関節の位置から、輪郭つきの線で描く）----------
  // 単位は投手と同じ（身長 約22）。右打者を右向き（胸が本塁側）に、手前＝捕手に近い側（後ろ足・後ろの腕）を描く。左打者は drawFigure の flip で反転する
  // 打撃のコマは3つ：stance（構え）／stride（タメ：投手が足を上げた時）／follow（振り抜き）。ほかにバント（bunt）
  // rf/rk：後ろ足（手前）の足首・膝　ff/fk：前足（奥）　hip／sh／hd：腰・肩・頭　nE/nH：手前（後ろ）の腕の肘・手　fE/fH：奥（前）の腕の肘・手　tip：バットの先
  BB.BATTER_KEYS = {
    stance: { rf: [-3.8, -0.4], rk: [-2.6, 6.2], ff: [4.0, 0.2], fk: [3.0, 6.4], hip: [0.2, 10.6], sh: [1.0, 16.4], hd: [2.0, 20.0],
              nE: [1.9, 14.0], nH: [-0.2, 17.3], fE: [3.3, 14.6], fH: [0.3, 17.7], tip: [-4.8, 26.0] },
    stride: { rf: [-3.8, -0.4], rk: [-2.9, 6.3], ff: [4.7, 2.0], fk: [3.5, 7.4], hip: [-0.4, 10.6], sh: [0.2, 16.5], hd: [1.2, 20.0],
              nE: [0.6, 14.3], nH: [-1.7, 17.5], fE: [2.0, 14.9], fH: [-1.1, 17.9], tip: [-6.4, 24.6] },
    follow: { rf: [-3.2, -0.4], rk: [-1.0, 5.4], ff: [6.2, 0.2], fk: [5.2, 6.0], hip: [1.9, 10.4], sh: [2.6, 15.9], hd: [3.4, 19.0],
              nE: [0.2, 17.4], nH: [1.2, 19.8], fE: [1.2, 15.8], fH: [2.2, 19.3], tip: [-6.6, 21.2] },
    bunt:   { rf: [-3.6, -0.4], rk: [-1.4, 5.0], ff: [5.0, 0.2], fk: [4.2, 5.3], hip: [0.6, 8.8], sh: [2.0, 13.8], hd: [3.4, 16.6],
              nE: [3.6, 11.0], nH: [6.0, 12.3], fE: [4.8, 12.4], fH: [8.8, 12.9], tip: [13.4, 13.5] }
  };
  function batterNew(g, P, pose) {
    if (typeof pose === 'object') pose = pose.t < 0.45 ? 'stance' : (pose.t < 0.8 ? 'follow' : 'follow');
    if (pose === 'swing') pose = 'follow';
    var J = BB.BATTER_KEYS[pose] || BB.BATTER_KEYS.stance, K = 6.8, ol = 0.7, pants = P.pants || P.uni;
    g.scale(K, K); g.translate(3.8, 0.4);
    function S(p) { return [p[0], -p[1]]; }
    function limbs(pts, w, fill) { limb(g, pts.map(S), w, fill, ol); }
    function shoe(f) { var q = S(f); ell(g, q[0] + 0.8, q[1] - 0.1, 2.5, 1.25, SHOE, ol); }
    function leg(h, k, f) { limbs([h, k, f], 3.4, pants); shoe(f); }
    var hipF = [J.hip[0] + 0.7, J.hip[1]], hipR = [J.hip[0] - 0.7, J.hip[1]];
    // 奥の脚（前足）→ 手前の脚（後ろ足）→ 胴体
    leg(hipF, J.fk, J.ff); leg(hipR, J.rk, J.rf);
    var dx = J.sh[0] - J.hip[0], dy = J.sh[1] - J.hip[1], dl = Math.hypot(dx, dy) || 1, ux = -dy / dl, uy = dx / dl;   // 体の軸に垂直な向き
    var pt = function (b, k) { return S([b[0] + ux * k, b[1] + uy * k]); };
    shape(g, [pt(J.sh, -2.7), pt(J.sh, 2.7), pt(J.hip, 2.4), pt(J.hip, -2.4)], P.uni, ol);
    var bl = [pt(J.hip, -2.4), pt(J.hip, 2.4), pt([J.hip[0], J.hip[1] - 0.9], 2.4), pt([J.hip[0], J.hip[1] - 0.9], -2.4)]; shape(g, bl, P.belt || '#2a2622', 0.4);
    var nk = S([J.sh[0] * 0.4 + J.hd[0] * 0.6, J.sh[1] * 0.4 + J.hd[1] * 0.6 - 0.6]); limb(g, [S([J.sh[0], J.sh[1] + 0.4]), nk], 1.9, P.skinD || P.skin, ol);
    // 奥の腕 → バット → 頭 → 手前の腕（手前の手がバットの上に重なる）
    var shF = [J.sh[0] + 0.9, J.sh[1] - 0.3], shN = [J.sh[0] - 0.9, J.sh[1] + 0.2];
    limbs([shF, J.fE, J.fH], 1.7, P.sleeve || P.uni);
    var gx = (J.nH[0] + J.fH[0]) / 2, gy = (J.nH[1] + J.fH[1]) / 2, bx = J.tip[0] - gx, by = J.tip[1] - gy, bl2 = Math.hypot(bx, by) || 1;
    var knob = [gx - bx / bl2 * 1.4, gy - by / bl2 * 1.4], mid = [gx + bx * 0.62, gy + by * 0.62];
    limbs([knob, J.tip], 1.0, WOODD || '#b08a46'); limbs([knob, [gx + bx * 0.25, gy + by * 0.25]], 0.7, GRIP); limbs([mid, J.tip], 1.9, WOOD);
    var hd = S(J.hd);
    ell(g, hd[0] + 0.6, hd[1] + 0.4, 2.0, 2.1, P.skin, ol);                                       // 顔（横顔）
    ell(g, hd[0] - 0.2, hd[1] - 0.7, 2.6, 2.4, P.main, ol);                                        // ヘルメット
    shape(g, [[hd[0] + 1.0, hd[1] - 1.5], [hd[0] + 4.6, hd[1] - 0.9], [hd[0] + 4.4, hd[1] - 0.2], [hd[0] + 0.8, hd[1] - 0.2]], P.mainD || P.main, ol * 0.8);   // ひさし
    ell(g, hd[0] - 1.2, hd[1] + 0.3, 1.3, 1.4, P.mainD || P.main, ol * 0.8);                       // 耳あて
    limbs([shN, J.nE, J.nH], 1.9, P.sleeve || P.uni);
    var h1 = S(J.nH), h2 = S(J.fH); ell(g, h2[0], h2[1], 1.1, 1.1, P.acc, ol * 0.7); ell(g, h1[0], h1[1], 1.2, 1.2, P.acc, ol * 0.7);
  }

  function batter(g, P, pose, flip) {
    if (!BB.OLD_BATTER) return batterNew(g, P, pose);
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

  // ---------- 投手（体の向き＝ヨーつきの関節モデル。右投手の連続写真を、フェーズごとに写し取ったキーポーズを補間する）単位：高さ36 ----------
  // 本塁側（カメラ）から見た右投手。世界座標：X＝画面の右、up＝上、Z＝カメラ（本塁）の方向。
  // 体の向き（ヨー）：0度＝三塁側（画面の左）に胸を向けた真横、90度＝胸が本塁（カメラ）の正面。腰（yH）と肩（yS）は別々に回り、腰が先に開いて肩が遅れて開く（連続写真のとおり）。
  //   hip   ：腰の中心 [X, 高さ, Z]　　lean：上体が本塁側へ前傾する角度　　tl：投げる側の肩の上がり
  //   pk/pf ：軸足（右足）の膝・足首の世界座標　　sk/sf：踏み出す足（左足）の膝・足首
  //   tE/tH ：投げる腕の肘・手　　gE/gH：グラブの腕の肘・手（どちらも、肩の中心から見た [右, 上, 胸の向き]）
  // フェーズ（写真の流れ）
  //  set     ：セット。真横に立ち、胸の前でグラブに手を収める。顔だけ本塁を向く
  //  lift    ：踏み出す足の膝を腰より上まで上げ、軸足一本でこらえる（手は胸の前のまま）
  //  stride  ：踏み出す足が本塁へ伸びていく。腰が開き始め、両腕が左右に広がる（グラブは本塁へ、投げる腕は後ろへ）。肩はまだ閉じている
  //  cock    ：踏み出した足が着地。腰が先に開き、肩が遅れて回る。肘は肩の高さ、前腕が立つ（最大外旋）
  //  release ：胸が本塁を向き、上体が前に倒れ、腕が頭の上から前へ振り抜かれてリリース。グラブは胸へ引く。軸足は後ろに残る
  //  follow  ：腕が反対側の膝の方へ振り下ろされ、上体がさらに前へ倒れる。軸足が後ろへ跳ね上がる
  //  ready   ：投げ終えて正面を向き、足を開いて腰を落とす守備の構え
  BB.PITCHER_KEYS = {
    set:     { hip: [0, 17, 0], yH: 6, yS: 6, lean: 1, tl: 0, pk: [-1.6, 8.6, 0], pf: [-1.8, 0, 0], sk: [-1.0, 8.6, 1.2], sf: [-0.8, 0, 2.0], tE: [2.2, -4.2, 3.0], tH: [0.2, -3.2, 5.2], gE: [-2.2, -4.2, 3.0], gH: [-0.2, -3.2, 5.2] },
    lift:    { hip: [-0.2, 17.2, 0], yH: 14, yS: 14, lean: -3, tl: 0, pk: [-1.6, 8.8, 0], pf: [-1.8, 0, 0], sk: [-7.4, 18.2, 1.0], sf: [-5.8, 9.8, 1.2], tE: [2.4, -3.6, 3.0], tH: [0.3, -2.4, 5.4], gE: [-2.4, -3.6, 3.0], gH: [-0.3, -2.4, 5.4] },
    stride:  { hip: [-0.4, 16.2, 3.6], yH: 28, yS: 10, lean: 1, tl: 0.6, pk: [-2.2, 8.0, 1.2], pf: [-3.0, 0.4, -0.2], sk: [-1.0, 9.0, 6.4], sf: [-0.8, 1.0, 11.6], tE: [5.6, -0.6, -0.4], tH: [9.4, -3.4, -1.6], gE: [-4.4, 1.0, 1.0], gH: [-9.0, 2.4, 1.6] },
    cock:    { hip: [-0.2, 14.6, 8.2], yH: 62, yS: 30, lean: 4, tl: 1.6, pk: [-2.8, 8.2, 4.4], pf: [-3.6, 0.2, 0.6], sk: [1.2, 8.2, 12.0], sf: [1.2, 0, 15.2], tE: [5.6, 0.4, 0.5], tH: [5.4, 6.8, 1.0], gE: [-4.6, -0.2, 1.8], gH: [-8.4, 1.2, 3.4] },
    release: { hip: [0.4, 13.8, 10.4], yH: 84, yS: 82, lean: 26, tl: 2.2, pk: [-2.8, 8.0, 5.8], pf: [-3.8, 1.0, 1.0], sk: [2.6, 7.8, 13.4], sf: [2.2, 0, 15.8], tE: [1.8, 5.0, 4.4], tH: [0.6, 8.8, 8.0], gE: [-3.6, -3.2, 3.8], gH: [-1.8, -4.4, 5.4] },
    follow:  { hip: [0.6, 13.4, 10.6], yH: 92, yS: 108, lean: 40, tl: -0.8, pk: [-3.2, 10.4, 4.6], pf: [-5.2, 7.6, -1.2], sk: [3.0, 7.6, 13.4], sf: [2.8, 0, 15.8], tE: [-2.8, -3.8, 5.2], tH: [-6.4, -10.0, 6.0], gE: [-6.0, -3.0, 2.8], gH: [-8.6, -4.4, 3.0] },
    ready:   { hip: [0.4, 14.6, 10.2], yH: 90, yS: 90, lean: 10, tl: 0, pk: [-4.4, 8.0, 7.4], pf: [-5.4, 0, 8.4], sk: [4.4, 8.0, 12.4], sf: [5.4, 0, 12.8], tE: [4.6, -6.6, 3.6], tH: [2.6, -9.8, 6.0], gE: [-4.6, -6.6, 3.6], gH: [-2.6, -9.8, 6.0] }
  };
  // 旧い名前（ほかの画面から呼ばれる）：lift／release／follow／ready／set／crouch
  function mixKeys(A, B, k) { var o = {}; for (var key in A) o[key] = typeof A[key] === 'number' ? lerp(A[key], B[key], k) : A[key].map(function (v, i) { return lerp(v, B[key][i], k); }); return o; }
  function pitcher(g, P, pose) {
    var KK = BB.PITCHER_KEYS, J;
    if (typeof pose === 'string') J = KK[pose] || KK.set;
    else J = mixKeys(KK[pose.a] || KK.set, KK[pose.b] || KK.set, pose.k);
    var ol = 0.9, pants = P.pants || P.uni, D = Math.PI / 180, CAM = 0.30;   // CAM：カメラから見て、本塁側（手前）ほど画面の下に見える度合い
    var sH = Math.sin(J.yH * D), cH = Math.cos(J.yH * D), sS = Math.sin(J.yS * D), cS = Math.cos(J.yS * D), L = J.lean * D;
    function scr(X, up, Z) { return [X, -up + Z * CAM]; }
    // 腰・肩の関節（右側＝投げる側。right ベクトル＝(−sinθ, −cosθ)）
    var hipR = [J.hip[0] - 2.6 * sH, J.hip[1], J.hip[2] - 2.6 * cH], hipL = [J.hip[0] + 2.6 * sH, J.hip[1], J.hip[2] + 2.6 * cH];
    function up(a, c, d) { var c2 = c * Math.cos(L) - d * Math.sin(L), d2 = d * Math.cos(L) + c * Math.sin(L); return [-a * sS - d2 * cS, c2, -a * cS + d2 * sS]; }   // 肩の中心から見た [右, 上, 胸の向き] → 世界の差
    var o0 = up(0, 10.7, 0), sc = [J.hip[0] + o0[0], J.hip[1] + o0[1], J.hip[2] + o0[2]];
    var shR = [sc[0] - 4.4 * sS, sc[1] + J.tl, sc[2] - 4.4 * cS], shL = [sc[0] + 4.4 * sS, sc[1] - J.tl, sc[2] + 4.4 * cS];
    function arm(sh, e, h) { var E = up(e[0], e[1], e[2]), H = up(h[0], h[1], h[2]); return [sh, [sc[0] + E[0], sc[1] + E[1], sc[2] + E[2]], [sc[0] + H[0], sc[1] + H[1], sc[2] + H[2]]]; }
    var aT = arm(shR, J.tE, J.tH), aG = arm(shL, J.gE, J.gH);
    var o1 = up(0, 15.6, 0), head = [J.hip[0] + o1[0], J.hip[1] + o1[1], J.hip[2] + o1[2]];
    var legP = [hipR, J.pk, J.pf], legS = [hipL, J.sk, J.sf];
    // 描く順：奥（Zが小さい）から手前へ
    var parts = [
      { z: (hipR[2] + J.pf[2]) / 2 - 0.5, f: function () { leg(legP); } },
      { z: (hipL[2] + J.sf[2]) / 2 - 0.5, f: function () { leg(legS); } },
      { z: sc[2] - 0.2, f: torso },
      { z: shL[2] + 0.1, f: function () { limbs(aG, 2.5, P.uni); glove(aG[2]); } },
      { z: sc[2] + 0.05, f: headDraw },
      { z: shR[2] + 0.1, f: function () { limbs(aT, 2.5, P.uni); var h = scr(aT[2][0], aT[2][1], aT[2][2]); ell(g, h[0], h[1], 1.6, 1.6, P.skin, 0.7); } }
    ].sort(function (p, q) { return p.z - q.z; });
    function limbs(pts, w, fill) { limb(g, pts.map(function (p) { return scr(p[0], p[1], p[2]); }), w, fill, ol); }
    function leg(pts) { limbs(pts, 3.3, pants); var f = pts[2], q = scr(f[0], f[1], f[2]); ell(g, q[0], q[1] - 0.2, 2.7, 1.3, SHOE, ol); }
    function glove(h) { var q = scr(h[0], h[1], h[2]); ell(g, q[0], q[1], 2.5, 2.5, GLOVE, ol); }
    function torso() {
      var a = scr(shR[0], shR[1], shR[2]), b = scr(shL[0], shL[1], shL[2]), c = scr(hipL[0], hipL[1], hipL[2]), d = scr(hipR[0], hipR[1], hipR[2]);
      // 真横を向いているとき（肩・腰が画面の奥行き方向に重なる）は、胴体が細い線になって「えぐれた」ように見える。胸の厚み（前後）の分だけ、最低限の幅を持たせる
      function wide(p, q, hw) { var mid = (p[0] + q[0]) / 2, h = Math.abs(p[0] - q[0]) / 2; if (h >= hw) return [p, q]; var sg = p[0] <= q[0] ? 1 : -1; return [[mid - sg * hw, p[1]], [mid + sg * hw, q[1]]]; }
      var sw = wide(a, b, 3.0), hw2 = wide(d, c, 2.7); a = sw[0]; b = sw[1]; d = hw2[0]; c = hw2[1];
      shape(g, [a, b, [c[0], c[1] + 1.1], [d[0], d[1] + 1.1]], P.uni, ol);
      var n0 = scr(sc[0], sc[1] - 0.5, sc[2]), n1 = scr(head[0], head[1] - 3, head[2]); limb(g, [n0, n1], 1.9, P.skin, ol);   // 首
    }
    function headDraw() {
      var h = scr(head[0], head[1], head[2]), tx = -Math.cos(Math.min(90, J.yS + 20) * D) * 1.2;   // 顔は、体より早く本塁（カメラ）の方を向く
      ell(g, h[0], h[1], 3.4, 3.6, P.skin, ol);
      shape(g, [[h[0] - 3.7, h[1] - 1.3], [h[0] + 3.7, h[1] - 1.3], [h[0] + 3, h[1] - 4.8], [h[0] - 3, h[1] - 4.8]], P.main, ol);
      ell(g, h[0] + tx, h[1] - 1.1, 3.2, 0.9, P.mainD || P.main, ol);   // つば
    }
    parts.forEach(function (p) { p.f(); });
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
