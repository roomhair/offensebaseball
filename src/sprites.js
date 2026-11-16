/* 人物（セルルック）：輪郭線つきのベタ塗り＋1段の影。打者は斜め後ろ、投手・野手は正面
 * drawFigure(ctx, kind, team, pose, x, y, scale, flip)
 *   (x,y)=足元の画面座標。scale は「単位あたりのピクセル」。高さは打者76・投手36・野手22単位
 */
(function (BB) {
  'use strict';
  BB.TEAM_PAL = {
    us: { main: '#1f5fd1', mainD: '#16429a', uni: '#dceaf8', uniD: '#a9c3e2', acc: '#d8323c', sock: '#1d2c5e', skin: '#f2c7a0', skinD: '#d79f78' },
    them: { main: '#c62f2f', mainD: '#8e1f1f', uni: '#f3efe6', uniD: '#cfc6b3', acc: '#1d2c5e', sock: '#7a1a1a', skin: '#efc29a', skinD: '#d39a72' }
  };
  var OUT = '#16202c', SHOE = '#20242c', WOOD = '#e2b06a', WOODD = '#b47d3e', GRIP = '#3a2414', GLOVE = '#8a5424';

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

  // ---------- 打者（右打者・斜め後ろ）単位：高さ76 ----------
  function batter(g, P, pose, flip) {
    var fol = pose === 'follow' || pose === 'swing', bunt = pose === 'bunt';
    // 脚（後ろ足＝左、前足＝右）
    var backHip = [-5, -34], backKnee = fol ? [-6, -18] : [-9, -19], backAnk = [-8, -5];
    var frontHip = [5, -34], frontKnee = fol ? [8, -19] : [10, -19], frontAnk = fol ? [9, -5] : [9, -5];
    function leg(h, k, a, flipShade) {
      limb(g, [h, k], 7.5, P.uni); limb(g, [k, [lerp(k[0], a[0], 0.45), lerp(k[1], a[1], 0.45)]], 6.5, P.uni);
      limb(g, [[lerp(k[0], a[0], 0.4), lerp(k[1], a[1], 0.4)], a], 5.5, P.sock);
      ell(g, a[0] + (flipShade ? -1 : 2), a[1] + 2.5, 5, 2.4, SHOE);
    }
    leg(backHip, backKnee, backAnk, true);
    leg(frontHip, frontKnee, frontAnk, false);
    // 腰
    shape(g, [[-10, -38], [10, -38], [11, -31], [-11, -31]], P.uni);
    g.fillStyle = P.mainD; g.fillRect(-10.5, -38.5, 21, 2.4);
    // 胴体（背中）
    var tw = fol ? 2.5 : 0;
    shape(g, [[-11 + tw, -60], [10 + tw, -60], [12 + tw, -54], [10 + tw, -37], [-10 + tw, -37], [-12 + tw, -54]], P.uni);
    // 影（左側の1段影）
    g.save(); g.beginPath(); g.moveTo(-11 + tw, -59); g.lineTo(-5 + tw, -59); g.lineTo(-4 + tw, -38); g.lineTo(-10 + tw, -38); g.lineTo(-11.5 + tw, -54); g.closePath(); g.fillStyle = P.uniD; g.fill(); g.restore();
    // 背番号
    g.save(); g.translate(1.5 + tw, -42); if (flip) g.scale(-1, 1); g.fillStyle = P.main; g.font = 'bold 11px "Archivo", sans-serif'; g.textAlign = 'center'; g.fillText('7', 0, 0); g.restore();
    // 腕とバット
    var shL = [-9 + tw, -56], shR = [9 + tw, -56], hands, tip, elbowL, elbowR;
    if (bunt) { hands = [14, -50]; tip = [34, -53]; elbowL = [0, -48]; elbowR = [14, -52]; }
    else if (fol) { hands = [-14, -60]; tip = [-40, -72]; elbowL = [-16, -52]; elbowR = [-4, -58]; }
    else { hands = [9, -66]; tip = [-9, -95]; elbowL = [-2, -60]; elbowR = [15, -60]; }
    // 奥の腕
    limb(g, [shL, elbowL, hands], 5, P.uni);
    // バット
    var gx = lerp(hands[0], tip[0], 0.2), gy = lerp(hands[1], tip[1], 0.2);
    limb(g, [hands, [gx, gy]], 3.2, GRIP);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(gx, gy); g.lineTo(tip[0], tip[1]); g.strokeStyle = OUT; g.lineWidth = 7.4; g.stroke();
    var grd = g.createLinearGradient(gx, gy, tip[0], tip[1]); grd.addColorStop(0, WOOD); grd.addColorStop(1, '#f0c888');
    g.strokeStyle = grd; g.lineWidth = 4.4; g.stroke();
    g.beginPath(); g.moveTo(lerp(gx, tip[0], 0.3), lerp(gy, tip[1], 0.3) + 1); g.lineTo(tip[0], tip[1] + 1); g.strokeStyle = WOODD; g.lineWidth = 1.2; g.stroke();
    // 手前の腕（エルボーガード）
    limb(g, [shR, elbowR], 5.5, P.uni);
    limb(g, [elbowR, hands], 4.6, P.uni);
    ell(g, elbowR[0], elbowR[1], 3.3, 3, P.acc, 1.2);
    // 手袋
    ell(g, hands[0], hands[1], 3.6, 3.2, P.acc, 1.3);
    // 首・ヘルメット
    shape(g, [[-3 + tw, -62], [4 + tw, -62], [3.5 + tw, -59], [-2.5 + tw, -59]], P.skin, 1.2);
    ell(g, 1 + tw, -69, 8.6, 8.2, P.main);
    g.beginPath(); g.ellipse(1 + tw, -69, 8.6, 8.2, 0, Math.PI * 0.05, Math.PI * 0.75); g.lineTo(1 + tw, -69); g.closePath(); g.fillStyle = P.mainD; g.fill();
    shape(g, [[5 + tw, -71], [10.5 + tw, -70], [10 + tw, -62], [5.5 + tw, -63]], P.main, 1.3); // 耳あて
    g.beginPath(); g.ellipse(-2 + tw, -73.5, 3.6, 1.8, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    ell(g, 1 + tw, -69, 8.6, 8.2, 'rgba(0,0,0,0)');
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
