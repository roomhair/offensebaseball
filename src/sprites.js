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

  // ---------- 打者：いただいたイラストをなぞった形（右打者・後ろ足の足元が原点、高さ約76単位） ----------
  // pose: stance（構え）/ swing（振り抜く瞬間）/ follow（フォロースルー）/ bunt
  BB.BATTER_POSE = {
    stance: { head: [6.2, -67.7], sh: [-8.7, -55], shF: [5.6, -54], el: [-9.5, -50.5], elF: [13.8, -50], h1: [7.7, -60], h2: [13.8, -56.4], tip: [-20.5, -88], tw: 0,
      bk: [-2.6, -18.5], ba: [0.5, -4.6], fh: [3, -31.8], fk: [12.5, -25.5], fa: [12, -17.5], ff: [13.5, -15.2] },
    swing: { head: [7.5, -66.5], sh: [-6.5, -54], shF: [8.5, -53], el: [-2, -48], elF: [16, -49], h1: [12, -50], h2: [15, -51], tip: [52, -58], tw: 2,
      bk: [-1, -18], ba: [1.5, -4.6], fh: [3.5, -31.8], fk: [10.5, -24], fa: [11.5, -18], ff: [12.5, -16.4] },
    follow: { head: [4.5, -67], sh: [-6.5, -55], shF: [8, -54], el: [-12, -57], elF: [1, -59], h1: [-8, -63], h2: [-4.5, -64], tip: [-40, -76], tw: 3,
      bk: [0, -18.5], ba: [2.5, -5.5], fh: [4, -31.8], fk: [11, -24], fa: [11, -18], ff: [12, -16.4] },
    bunt: { head: [7, -66.5], sh: [-6.5, -54], shF: [7.5, -53], el: [-2, -47], elF: [15, -49], h1: [11, -51], h2: [16, -52.5], tip: [34, -56], tw: 1.5,
      bk: [-2.6, -18.5], ba: [0.5, -4.6], fh: [2.6, -31.8], fk: [9.7, -24.6], fa: [9.2, -18.5], ff: [10.3, -16.4] }
  };
  function batter(g, P, pose, flip) {
    var Q = BB.BATTER_POSE[pose] || BB.BATTER_POSE.stance, tw = Q.tw;
    // --- 前足（投手側・奥） ---
    limb(g, [Q.fh, Q.fk], 7.6, P.pants);
    limb(g, [Q.fk, [lerp(Q.fk[0], Q.fa[0], 0.4), lerp(Q.fk[1], Q.fa[1], 0.4)]], 6.5, P.pants);
    limb(g, [[lerp(Q.fk[0], Q.fa[0], 0.3), lerp(Q.fk[1], Q.fa[1], 0.3)], Q.fa], 5.2, P.sock);
    shape(g, [[Q.ff[0] - 3, Q.ff[1] - 2.5], [Q.ff[0] + 4.5, Q.ff[1] - 1.8], [Q.ff[0] + 5.5, Q.ff[1] + 1.2], [Q.ff[0] - 3.2, Q.ff[1] + 1.4]], SHOE, 1.3);
    // --- 後ろ足（捕手側・手前） ---
    var bh = [-6.5, -31];
    limb(g, [bh, Q.bk], 9, P.pants);
    limb(g, [Q.bk, [lerp(Q.bk[0], Q.ba[0], 0.38), lerp(Q.bk[1], Q.ba[1], 0.38)]], 7.4, P.pants);
    limb(g, [[lerp(Q.bk[0], Q.ba[0], 0.3), lerp(Q.bk[1], Q.ba[1], 0.3)], Q.ba], 6, P.sock);
    g.fillStyle = P.pantsD; g.beginPath(); g.moveTo(bh[0] - 3.5, bh[1]); g.lineTo(Q.bk[0] - 3.5, Q.bk[1]); g.lineTo(Q.bk[0] - 1.5, Q.bk[1]); g.lineTo(bh[0] - 1, bh[1]); g.closePath(); g.fill();
    shape(g, [[Q.ba[0] - 4.5, Q.ba[1] - 1], [Q.ba[0] + 5, Q.ba[1] - 1], [Q.ba[0] + 6, Q.ba[1] + 3.2], [Q.ba[0] - 5, Q.ba[1] + 3.2]], SHOE, 1.4);
    // --- 腰（ズボン）・ベルト ---
    shape(g, [[-12.5 + tw, -38.5], [5.5 + tw, -38.5], [6 + tw, -31], [-10.5, -29.5]], P.pants);
    g.fillStyle = P.belt; g.beginPath(); g.moveTo(-12.6 + tw, -39); g.lineTo(5.6 + tw, -39); g.lineTo(5.6 + tw, -36.4); g.lineTo(-12.4 + tw, -36.4); g.closePath(); g.fill();
    // --- 胴体（背中側が手前、胸は投手側） ---
    var T = [[-12 + tw, -38], [-12.5 + tw, -48], [-9.5 + tw, -56], [-1 + tw, -59], [6 + tw, -56.5], [7.5 + tw, -48], [5.5 + tw, -38]];
    shape(g, T, P.uni);
    g.save(); g.beginPath(); g.moveTo(-12 + tw, -38.5); g.lineTo(-12.5 + tw, -48); g.lineTo(-9.5 + tw, -55.5); g.lineTo(-5.5 + tw, -56.5); g.lineTo(-7 + tw, -38.5); g.closePath(); g.fillStyle = P.uniD; g.fill(); g.restore();
    shape(g, T, 'rgba(0,0,0,0)');
    // 胸のマーク
    if (pose !== 'follow') { g.save(); g.translate(1 + tw, -48); g.rotate(-0.25); shape(g, [[-1, -3], [5, -4.2], [5.5, 0], [-0.5, 1]], P.acc, 0.9); g.restore(); }
    // --- 奥の腕（投手側） ---
    limb(g, [Q.shF, Q.elF, Q.h2], 4.4, P.sleeve);
    // --- バット ---
    var hm = [(Q.h1[0] + Q.h2[0]) / 2, (Q.h1[1] + Q.h2[1]) / 2];
    var gx = lerp(Q.h1[0], Q.tip[0], 0.14), gy = lerp(Q.h1[1], Q.tip[1], 0.14);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(Q.h2[0], Q.h2[1]); g.lineTo(gx, gy); g.strokeStyle = OUT; g.lineWidth = 5.2; g.stroke(); g.strokeStyle = GRIP; g.lineWidth = 2.6; g.stroke();
    g.beginPath(); g.moveTo(gx, gy); g.lineTo(Q.tip[0], Q.tip[1]); g.strokeStyle = OUT; g.lineWidth = 7.6; g.stroke();
    var grd = g.createLinearGradient(gx, gy, Q.tip[0], Q.tip[1]); grd.addColorStop(0, '#cfa95e'); grd.addColorStop(1, '#ecd393');
    g.strokeStyle = grd; g.lineWidth = 4.8; g.stroke();
    g.beginPath(); g.moveTo(lerp(gx, Q.tip[0], 0.2) - 0.6, lerp(gy, Q.tip[1], 0.2) - 1); g.lineTo(Q.tip[0] - 0.6, Q.tip[1] - 1); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.2; g.stroke();
    // --- 首・ヘルメット ---
    var H0 = Q.head;
    shape(g, [[H0[0] - 6, H0[1] + 6.5], [H0[0] + 1, H0[1] + 6.5], [H0[0] + 0.5, H0[1] + 9.5], [H0[0] - 5, H0[1] + 9.5]], P.mainD, 1.1);
    ell(g, H0[0], H0[1], 8, 7.6, P.main);
    g.beginPath(); g.ellipse(H0[0], H0[1], 8, 7.6, 0, Math.PI * 0.35, Math.PI * 1.05); g.lineTo(H0[0], H0[1]); g.closePath(); g.fillStyle = P.mainD; g.fill();
    shape(g, [[H0[0] + 5, H0[1] + 0.5], [H0[0] + 10.5, H0[1] + 3], [H0[0] + 10, H0[1] + 5], [H0[0] + 4.5, H0[1] + 3.5]], P.main, 1.2); // ひさし
    shape(g, [[H0[0] + 1.5, H0[1] + 1], [H0[0] + 6.5, H0[1] + 2], [H0[0] + 6.5, H0[1] + 7.5], [H0[0] + 2, H0[1] + 7.5]], P.mainD, 1.2); // 耳あて
    g.beginPath(); g.ellipse(H0[0] - 2.5, H0[1] - 3.8, 3.4, 1.7, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    ell(g, H0[0], H0[1], 8, 7.6, 'rgba(0,0,0,0)');
    // --- 手前の腕（捕手側）：肘を張る ---
    limb(g, [Q.sh, Q.el], 4.9, P.sleeve);
    limb(g, [Q.el, Q.h1], 4.3, P.sleeve);
    // --- 手袋（赤） ---
    ell(g, Q.h2[0], Q.h2[1], 3.4, 3.1, P.acc, 1.3);
    ell(g, Q.h1[0], Q.h1[1], 3.7, 3.3, P.acc, 1.3);
    g.fillStyle = P.accD; g.fillRect(Q.h1[0] - 2.5, Q.h1[1] + 1.2, 4.5, 1.2);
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
