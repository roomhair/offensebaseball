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

  // ---------- 打者（右打者・斜め後ろから。いただいたイラストのデザイン）単位：高さ76 ----------
  function batter(g, P, pose, flip) {
    var fol = pose === 'follow' || pose === 'swing', bunt = pose === 'bunt';
    // 脚：後ろ足（捕手側＝左）と前足（投手側＝右）。膝を曲げた構え
    var bH = [-4, -35], bK = fol ? [-6, -19] : [-9, -19], bA = fol ? [-8, -5] : [-11, -5];
    var fH = [4, -35], fK = fol ? [8, -19] : [11, -20], fA = [9, -5];
    function leg(h, k, a, near) {
      limb(g, [h, k], 8.5, near ? P.pants : P.pantsD);
      limb(g, [k, [lerp(k[0], a[0], 0.35), lerp(k[1], a[1], 0.35)]], 7, near ? P.pants : P.pantsD);
      limb(g, [[lerp(k[0], a[0], 0.3), lerp(k[1], a[1], 0.3)], a], 5.6, P.sock);
      shape(g, [[a[0] - 3, a[1] - 1.5], [a[0] + 5.5, a[1] - 1], [a[0] + 6.5, a[1] + 2.5], [a[0] - 3.5, a[1] + 2.5]], SHOE, 1.3);
    }
    leg(fH, fK, fA, false);
    leg(bH, bK, bA, true);
    // 腰・ベルト
    shape(g, [[-10, -40], [9, -40], [10, -32], [-10, -32]], P.pants);
    g.fillStyle = P.belt; g.fillRect(-10.4, -41, 20, 3);
    // 胴体（斜め後ろ。投手側へ少し前かがみ）
    var tw = fol ? 2 : 0;
    shape(g, [[-10 + tw, -59], [6 + tw, -60], [11 + tw, -54], [9 + tw, -40], [-10 + tw, -40], [-12 + tw, -52]], P.uni);
    g.save(); g.beginPath(); g.moveTo(-10 + tw, -58.5); g.lineTo(-4 + tw, -59); g.lineTo(-3 + tw, -40.5); g.lineTo(-9.6 + tw, -40.5); g.lineTo(-11.5 + tw, -52); g.closePath(); g.fillStyle = P.uniD; g.fill(); g.restore();
    // 胸のマーク（赤）
    shape(g, [[4 + tw, -52], [9 + tw, -53], [9.5 + tw, -48], [4.5 + tw, -47.5]], P.acc, 1);
    // 腕・手袋・バット
    var sN = [-8 + tw, -55], sF = [7 + tw, -56], hands, tip, eN, eF;
    if (bunt) { hands = [14, -50]; tip = [36, -54]; eN = [-2, -47]; eF = [13, -52]; }
    else if (fol) { hands = [-13, -61]; tip = [-42, -72]; eN = [-17, -52]; eF = [-3, -58]; }
    else { hands = [6, -60]; tip = [-17, -92]; eN = [-14, -52]; eF = [12, -52]; }
    // 奥の腕（投手側）
    limb(g, [sF, eF, [hands[0] + 1, hands[1] + 1]], 5, P.sleeve);
    // バット（グリップ→先端）
    var gx = lerp(hands[0], tip[0], 0.16), gy = lerp(hands[1], tip[1], 0.16);
    limb(g, [hands, [gx, gy]], 3.4, GRIP);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(gx, gy); g.lineTo(tip[0], tip[1]); g.strokeStyle = OUT; g.lineWidth = 7.8; g.stroke();
    var grd = g.createLinearGradient(gx, gy, tip[0], tip[1]); grd.addColorStop(0, '#cfa95e'); grd.addColorStop(1, '#ead08f');
    g.strokeStyle = grd; g.lineWidth = 4.8; g.stroke();
    g.beginPath(); g.moveTo(lerp(gx, tip[0], 0.25) + 0.8, lerp(gy, tip[1], 0.25) - 0.8); g.lineTo(tip[0] + 0.8, tip[1] - 0.8); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.1; g.stroke();
    // 手前の腕（捕手側）：肘を張る
    limb(g, [sN, eN], 5.8, P.sleeve);
    limb(g, [eN, hands], 5, P.sleeve);
    // 手袋（赤）
    ell(g, hands[0] - 1.5, hands[1] + 1, 3.6, 3.3, P.acc, 1.3);
    ell(g, hands[0] + 2, hands[1] - 1.5, 3.4, 3.1, P.acc, 1.3);
    g.fillStyle = P.accD; g.fillRect(hands[0] - 3, hands[1] + 2.5, 4, 1.2);
    // 首・ヘルメット（ひさしと耳あては投手側）
    shape(g, [[-2 + tw, -62], [4 + tw, -62], [3.5 + tw, -58.5], [-1.5 + tw, -58.5]], P.skin, 1.1);
    ell(g, 0 + tw, -68.5, 8.4, 8, P.main);
    g.beginPath(); g.ellipse(0 + tw, -68.5, 8.4, 8, 0, Math.PI * 0.6, Math.PI * 1.25); g.lineTo(0 + tw, -68.5); g.closePath(); g.fillStyle = P.mainD; g.fill();
    shape(g, [[6 + tw, -69], [12.5 + tw, -66.5], [12 + tw, -64.5], [6.5 + tw, -65.5]], P.main, 1.2); // ひさし
    shape(g, [[3 + tw, -67], [8 + tw, -66], [8.5 + tw, -60], [3.5 + tw, -60.5]], P.main, 1.2); // 耳あて
    g.beginPath(); g.ellipse(-2.5 + tw, -72.5, 3.6, 1.7, -0.45, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill();
    ell(g, 0 + tw, -68.5, 8.4, 8, 'rgba(0,0,0,0)');
  }

  // ---------- 投手（正面）単位：高さ36 ----------
  function pitcher(g, P, pose) {
    var lean = pose === 'release' ? 2.5 : (pose === 'follow' ? 3.5 : 0), ol = 0.9;
    var hip = [lean * 0.4, -16];
    // 脚
    if (pose === 'lift') {
      limb(g, [[-1.5, -16], [-1.5, -1]], 3.2, P.uni, ol); limb(g, [[1.5, -16], [6, -14], [5, -9]], 3.2, P.uni, ol);
      ell(g, -1.5, 0, 2.6, 1.2, SHOE, ol); ell(g, 5, -8.5, 2, 1.1, SHOE, ol);
    } else if (pose === 'release' || pose === 'follow') {
      limb(g, [[-1, -16], [-5, -8], [-6, -1]], 3.2, P.uni, ol); limb(g, [[2, -16], [4, -8], [3, -1]], 3.2, P.uni, ol);
      ell(g, -6, 0, 2.5, 1.1, SHOE, ol); ell(g, 3, 0, 2.5, 1.1, SHOE, ol);
    } else {
      limb(g, [[-2, -16], [-2.5, -1]], 3.2, P.uni, ol); limb(g, [[2, -16], [2.5, -1]], 3.2, P.uni, ol);
      ell(g, -2.5, 0, 2.5, 1.1, SHOE, ol); ell(g, 2.5, 0, 2.5, 1.1, SHOE, ol);
    }
    // 胴
    shape(g, [[-5 + lean, -29], [5 + lean, -29], [4.5 + hip[0], -15], [-4.5 + hip[0], -15]], P.uni, ol);
    g.fillStyle = P.uniD; g.fillRect(2.2 + lean * 0.7, -28, 2, 12);
    g.fillStyle = P.mainD; g.fillRect(-4.6 + hip[0], -16.6, 9.2, 1.3);
    // 腕
    var sR = [4.5 + lean, -27], sL = [-4.5 + lean, -27];
    if (pose === 'set') { limb(g, [sR, [3 + lean, -22], [0.5 + lean, -21]], 2.4, P.uni, ol); limb(g, [sL, [-3 + lean, -22], [0 + lean, -21]], 2.4, P.uni, ol); ell(g, 0.3 + lean, -21, 2.4, 2.4, GLOVE, ol); }
    else if (pose === 'lift') { limb(g, [sR, [3, -31], [1, -34]], 2.4, P.uni, ol); limb(g, [sL, [-3, -31], [-1, -34]], 2.4, P.uni, ol); ell(g, 0, -34.5, 2.4, 2.4, GLOVE, ol); }
    else if (pose === 'back') { limb(g, [sR, [9, -30], [12, -35]], 2.4, P.uni, ol); ell(g, 12, -35.5, 1.5, 1.5, P.skin, 0.7); limb(g, [sL, [-8, -25], [-11, -26]], 2.4, P.uni, ol); ell(g, -12, -26, 2.4, 2.4, GLOVE, ol); }
    else if (pose === 'release') { limb(g, [sR, [6 + lean, -33], [3 + lean, -37]], 2.4, P.uni, ol); ell(g, 3 + lean, -37.5, 1.5, 1.5, P.skin, 0.7); limb(g, [sL, [-8, -22], [-9, -19]], 2.4, P.uni, ol); ell(g, -9.5, -19, 2.4, 2.4, GLOVE, ol); }
    else { limb(g, [sR, [3 + lean, -20], [-3 + lean, -15]], 2.4, P.uni, ol); limb(g, [sL, [-8, -21], [-9, -18]], 2.4, P.uni, ol); ell(g, -9.5, -18, 2.4, 2.4, GLOVE, ol); }
    // 頭・帽子
    ell(g, lean, -32, 3.4, 3.6, P.skin, ol);
    shape(g, [[-3.6 + lean, -33.5], [3.6 + lean, -33.5], [3 + lean, -37], [-3 + lean, -37]], P.main, ol);
    g.fillStyle = P.mainD; g.fillRect(-4 + lean, -33.8, 8, 1.2);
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
