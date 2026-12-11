/* 選手のドット絵（レトロ風・試作）。設定の「選手の絵」でドット絵を選んだときに、sprites.js の drawFigure の代わりに描く。
 *   絵は文字の格子で持つ（1文字＝1ドット）。輪郭線は自動で付ける（塗ったドットのとなりの空きを濃い色にする）
 *   色の文字：C 帽子・ヘルメット、c その影、H 髪、S 肌、s 肌の影、U ユニフォーム、u その影、L 袖・アンダーシャツ、
 *             A アクセント（ベルト・背番号）、P ズボン、p その影、O ストッキング、B スパイク、G グラブ、g グラブの影
 *   バットは格子とは別に、手の位置から先の位置へ線で引く（振る途中のコマも作りやすいように）
 *   打者は斜め後ろ（右打者。左打者は左右を反転）、投手・野手は正面
 */
(function (BB) {
  'use strict';
  var OUT = '#141a26', SHOE = '#2c2f38', GLOVE = '#9a5a22', GLOVED = '#6b3b12', HAIR = '#2a1f1a', WOOD = '#e8c47a', WOODD = '#a87a3a';

  // ---------- 打者（右打者・斜め後ろ）：幅30×高さ46。足もとは一番下の行 ----------
  var BAT = {
    stance: { hand: [8, 15], tip: [3, 0], g: [
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '............CCCC..............',
      '..........CCCCCCCC............',
      '.........CCCCCCCCCC...........',
      '.........CCCCCCCCCcc..........',
      '.........cCCCCCCCCcc..........',
      '.........HHHHHHHcccc..........',
      '..........HHHHHHHSs...........',
      '...........HHHHHSs............',
      '.......SS...sSSSs.............',
      '......SLLL.uUUUUUuL...........',
      '.......LLLUUUUUUUUUL..........',
      '........LUUAAAUUUUUUL.........',
      '.........UUAUAUUUUUUL.........',
      '.........UUAAAUUUUUULs........',
      '.........UUAUAUUUUUUuSS.......',
      '.........UUAAAUUUUUUu.........',
      '.........uUUUUUUUUUUu.........',
      '..........uUUUUUUUUu..........',
      '..........AAAAAAAAAA..........',
      '..........PPPPPPPPPPp.........',
      '.........PPPPPPPPPPPPp........',
      '.........PPPPp..PPPPPPp.......',
      '........PPPPp....PPPPPp.......',
      '........PPPPp.....PPPPPp......',
      '.......PPPPp.......PPPPp......',
      '.......PPPPp.......PPPPPp.....',
      '.......PPPp.........PPPPp.....',
      '.......PPPp.........PPPPp.....',
      '......OOOO...........OOOO.....',
      '......OOOO...........OOOOO....',
      '......OOOO............OOOO....',
      '......OOOO............OOOO....',
      '.....BBBBB............BBBBB...',
      '....BBBBBB............BBBBBB..'] },
    stride: { hand: [7, 16], tip: [1, 2], g: [
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '...........CCCC...............',
      '.........CCCCCCCC.............',
      '........CCCCCCCCCC............',
      '........CCCCCCCCCcc...........',
      '........cCCCCCCCCcc...........',
      '........HHHHHHHcccc...........',
      '.........HHHHHHHSs............',
      '..........HHHHHSs.............',
      '......SS...sSSSs..............',
      '.....SLLL.uUUUUUuL............',
      '......LLLUUUUUUUUUL...........',
      '.......LUUAAAUUUUUUL..........',
      '........UUAUAUUUUUUL..........',
      '........UUAAAUUUUUULs.........',
      '........UUAUAUUUUUUuSS........',
      '........UUAAAUUUUUUu..........',
      '........uUUUUUUUUUUu..........',
      '.........uUUUUUUUUu...........',
      '.........AAAAAAAAAA...........',
      '.........PPPPPPPPPPPPPP.......',
      '........PPPPPPPPPPPPPPPPP.....',
      '........PPPPp.....pPPPPPPPP...',
      '.......PPPPp..........pPPPPO..',
      '.......PPPPp............OOOOO.',
      '......PPPPp..............OOOB.',
      '......PPPPp...............BBB.',
      '......PPPp....................',
      '......PPPp....................',
      '.....OOOO.....................',
      '.....OOOO.....................',
      '.....OOOO.....................',
      '.....OOOO.....................',
      '....BBBBB.....................',
      '...BBBBBB.....................'] },
    swing: { hand: [13, 17], tip: [0, 15], cx: 25, g: [
      '........................................',
      '........................................',
      '........................................',
      '........................................',
      '........................................',
      '........................................',
      '........................CCCC............',
      '......................CCCCCCCC..........',
      '.....................CCCCCCCCCC.........',
      '.....................CCCCCCCCCCC........',
      '.....................cCCCCCCCCcc........',
      '.....................HHHHHHHcccc........',
      '......................HHHHHHHHs.........',
      '.......................HHHHHHs..........',
      '.......................sSSSSs...........',
      '.............SSLLLLLLLLUUUUUUL..........',
      '............SSLLLLLLLLLUUUUUUUL.........',
      '.............SS.......UUUUUUUUUL........',
      '......................UUUUUUUUUUL.......',
      '......................UUUUUUUUUUU.......',
      '......................UUUUUUUUUUu.......',
      '......................uUUUUUUUUUu.......',
      '......................uUUUUUUUUUu.......',
      '.......................uUUUUUUUu........',
      '.......................AAAAAAAAAA.......',
      '.......................PPPPPPPPPPP......',
      '.......................PPPPPPPPPPPp.....',
      '.......................PPPPPpPPPPPp.....',
      '.......................PPPPp.pPPPPp.....',
      '.......................PPPPp..PPPPp.....',
      '.......................PPPPp..PPPPp.....',
      '.......................PPPp...PPPPp.....',
      '.......................PPPp....PPPP.....',
      '.......................PPPp....PPPP.....',
      '.......................OOOO.....OOOO....',
      '.......................OOOO.....OOOO....',
      '.......................OOOO......OOOO...',
      '.......................OOOO......OBBB...',
      '......................BBBBB.......BBBB..',
      '.....................BBBBBB.............'] },
    bunt: { hand: [13, 20], tip: [28, 17], hand2: [20, 19], g: [
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '...........CCCC...............',
      '.........CCCCCCCC.............',
      '........CCCCCCCCCC............',
      '........CCCCCCCCCcc...........',
      '........cCCCCCCCCcc...........',
      '........HHHHHHHcccc...........',
      '.........HHHHHHHSs............',
      '..........HHHHHSs.............',
      '..........LuUUUUuLLL..........',
      '.........LUUUUUUUUUULLLL......',
      '........LUUUUUUUUUUUUuLSS.....',
      '.......LSUUUUUUUUUUUUu.SS.....',
      '.......SSUUUUUUUUUUUUu........',
      '.........UUUUUUUUUUUu.........',
      '.........uUUUUUUUUUUu.........',
      '..........uUUUUUUUUu..........',
      '..........AAAAAAAAAA..........',
      '..........PPPPPPPPPPPP........',
      '.........PPPPPPPPPPPPPP.......',
      '.........PPPPp....PPPPPP......',
      '........PPPPp......pPPPPP.....',
      '........PPPp........pPPPP.....',
      '.......PPPPp.........PPPP.....',
      '.......PPPp..........PPPP.....',
      '.......OOOO..........OOOO.....',
      '.......OOOO..........OOOO.....',
      '.......OOOO..........OOOO.....',
      '.......OOOO..........OOOO.....',
      '......BBBBB..........BBBBB....',
      '.....BBBBBB..........BBBBBB...',
      '..............................'] }
  };

  // ---------- 投手（正面）：幅24×高さ34 ----------
  var PIT = {
    set: { g: [
      '........................',
      '.........CCCCC..........',
      '........CCCCCCC.........',
      '........CCCCCCC.........',
      '.......cccccccccc.......',
      '........HSSSSSH.........',
      '........SSKSKSS.........',
      '........SSSSSSS.........',
      '.........sSSSs..........',
      '......LUUUUUUUUUL.......',
      '.....LLUUUUUUUUULL......',
      '.....LLUUUAUUUUULL......',
      '.....LLUUUAUUUUULL......',
      '......SUUUGGGUUUS.......',
      '.......UUUGGGGUU........',
      '.......UUUUGGUUU........',
      '.......AAAAAAAAA........',
      '.......PPPPPPPPP........',
      '.......PPPPPPPPP........',
      '.......PPPP.PPPP........',
      '.......PPPP.PPPP........',
      '.......PPPP.PPPP........',
      '.......pPPP.PPPp........',
      '.......PPPP.PPPP........',
      '.......OOOO.OOOO........',
      '.......OOOO.OOOO........',
      '.......OOOO.OOOO........',
      '.......OOOO.OOOO........',
      '......BBBBB.BBBBB.......',
      '......BBBBB.BBBBB.......'] },
    lift: { g: [
      '........................',
      '.........CCCCC..........',
      '........CCCCCCC.........',
      '........CCCCCCC.........',
      '.......cccccccccc.......',
      '........HSSSSSH.........',
      '........SSKSKSS.........',
      '........SSSSSSS.........',
      '.........sSSSs..........',
      '......LUUUUUUUUUL.......',
      '.....LLUUUUUUUUULL......',
      '.....LLUUUAUUUUULL......',
      '.....LLUUUGGGUUULL......',
      '......SUUUGGGGUUS.......',
      '.......UUUUGGUUU........',
      '.......UUUUUUUUU........',
      '.......AAAAAAAAA........',
      '.......PPPPPPPPPPPPP....',
      '.......PPPPPPPPPPPPP....',
      '.......PPPP...pPPPPP....',
      '.......PPPP....PPPPO....',
      '.......PPPP....OOOOO....',
      '.......pPPP.....OOOB....',
      '.......PPPP.....BBBB....',
      '.......OOOO.............',
      '.......OOOO.............',
      '.......OOOO.............',
      '.......OOOO.............',
      '......BBBBB.............',
      '......BBBBB.............'] },
    follow: { g: [
      '........................',
      '........................',
      '........................',
      '...........CCCCC........',
      '..........CCCCCCC.......',
      '.........ccCCCCCC.......',
      '.........cccccccccc.....',
      '..........HSSSSSH.......',
      '..........SSKSKSS.......',
      '.........LSSSSSSSL......',
      '.......LLUUUUUUUUUL.....',
      '.....GGLUUUUUUUUUUUL....',
      '....GGGLUUUAUUUUUUUUS...',
      '....GGG.UUUAUUUUUUU.SS..',
      '.........UUUUUUUUU......',
      '.........UUUUUUUUU......',
      '.........AAAAAAAAA......',
      '.......PPPPPPPPPPPP.....',
      '......PPPPPPPPPPPPPP....',
      '.....PPPPp.....pPPPPP...',
      '....PPPPp........PPPPP..',
      '....PPPp..........OOOO..',
      '...OOOO...........OOOO..',
      '...OOOO............OOO..',
      '...OOOO............OOB..',
      '...OOOO............BBB..',
      '..BBBBB.................',
      '..BBBBB.................',
      '........................',
      '........................'] }
  };
  PIT.ready = PIT.set; PIT.stride = PIT.lift; PIT.cock = PIT.lift; PIT.release = PIT.follow; PIT.crouch = PIT.set;

  // ---------- 野手（正面）：幅16×高さ22 ----------
  var FLD = {
    ready: { g: [
      '................',
      '......CCCC......',
      '.....CCCCCC.....',
      '....cccccccc....',
      '.....SKSSKS.....',
      '.....SSSSSS.....',
      '......sSSs......',
      '...LUUUUUUUUL...',
      '..LLUUUAUUUULL..',
      '..LLUUUAUUUULL..',
      '..LUUUUUUUUUUL..',
      '..GG.AAAAAA.SS..',
      '..GG.PPPPPP.....',
      '....PPPPPPPP....',
      '...PPPp..pPPP...',
      '...PPP....PPP...',
      '..OOO......OOO..',
      '..OOO......OOO..',
      '.BBBB......BBBB.',
      '................'] },
    run1: { g: [
      '................',
      '......CCCC......',
      '.....CCCCCC.....',
      '....cccccccc....',
      '.....SKSSKS.....',
      '.....SSSSSS.....',
      '......sSSs......',
      '....LUUUUUUL....',
      '...SLUUAUUUL....',
      '...SLUUAUUULS...',
      '.....UUUUUU.S...',
      '.....AAAAAA.....',
      '.....PPPPPP.....',
      '....PPPPPPPP....',
      '....PPP..PPP....',
      '...OOO....PPP...',
      '...OOO.....OOO..',
      '..BBB......OOO..',
      '...........BBB..',
      '................'] },
    run2: { g: [
      '................',
      '......CCCC......',
      '.....CCCCCC.....',
      '....cccccccc....',
      '.....SKSSKS.....',
      '.....SSSSSS.....',
      '......sSSs......',
      '....LUUUUUUL....',
      '....LUUAUUULS...',
      '...SLUUAUUULS...',
      '...S.UUUUUU.....',
      '.....AAAAAA.....',
      '.....PPPPPP.....',
      '....PPPPPPPP....',
      '....PPP..PPP....',
      '...PPP....OOO...',
      '..OOO.....OOO...',
      '..OOO......BBB..',
      '..BBB...........',
      '................'] }
  };

  // 色：チームの配色（BB.TEAM_PAL）から
  function colorOf(ch, P) {
    switch (ch) {
      case 'C': return P.main; case 'c': return P.mainD || P.main; case 'H': return HAIR;
      case 'S': return P.skin; case 's': return shade(P.skin, 0.82); case 'K': return OUT;
      case 'U': return P.uni; case 'u': return P.uniD || shade(P.uni, 0.85); case 'L': return P.sleeve || P.main;
      case 'A': return P.acc || P.main; case 'P': return P.pants || P.uni; case 'p': return P.pantsD || shade(P.pants || P.uni, 0.85);
      case 'O': return P.sock || P.main; case 'B': return SHOE; case 'G': return GLOVE; case 'g': return GLOVED;
    }
    return null;
  }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r * k) + ',' + Math.round(g * k) + ',' + Math.round(b * k) + ')';
  }
  // 線（バット）を格子に描く
  function line(grid, a, b, ch) {
    var x0 = a[0], y0 = a[1], x1 = b[0], y1 = b[1], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    for (var i = 0; i < 200; i++) {
      if (grid[y0] && x0 >= 0 && x0 < grid[y0].length) grid[y0][x0] = ch;
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  // 1コマを小さな canvas に描く（チームごとにためておく）
  var cache = {};
  function sprite(set, pose, team) {
    var key = set.name + '/' + pose + '/' + team;
    if (cache[key]) return cache[key];
    var fr = set.frames[pose] || set.frames[set.def], P = BB.TEAM_PAL[team] || BB.TEAM_PAL.us;
    var rows = fr.g.map(function (r) { return r.split(''); }), H = rows.length, W = 0;
    rows.forEach(function (r) { W = Math.max(W, r.length); });
    rows.forEach(function (r) { while (r.length < W) r.push('.'); });
    if (fr.tip) {   // バット：先は太く、手もとは細く（先の半分を2ドットの太さに）
      line(rows, fr.hand, fr.tip, 'W');
      var mx = Math.round((fr.hand[0] + fr.tip[0] * 3) / 4), my = Math.round((fr.hand[1] + fr.tip[1] * 3) / 4);
      var ox = Math.abs(fr.tip[0] - fr.hand[0]) > Math.abs(fr.tip[1] - fr.hand[1]) ? 0 : 1, oy = 1 - ox;
      line(rows, [mx + ox, my + oy], [fr.tip[0] + ox, fr.tip[1] + oy], 'w');
    }
    var pad = 1, cv = document.createElement('canvas'); cv.width = W + pad * 2; cv.height = H + pad * 2;
    var g = cv.getContext('2d');
    function filled(x, y) { return y >= 0 && y < H && x >= 0 && x < W && rows[y][x] !== '.'; }
    for (var y = -1; y <= H; y++) for (var x = -1; x <= W; x++) {
      var ch = filled(x, y) ? rows[y][x] : null, col = null;
      if (ch) col = ch === 'W' ? WOOD : ch === 'w' ? WOODD : colorOf(ch, P);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) col = OUT;   // 輪郭
      if (col) { g.fillStyle = col; g.fillRect(x + pad, y + pad, 1, 1); }
    }
    return (cache[key] = { cv: cv, w: W + pad * 2, h: H + pad * 2 });
  }
  var SETS = {
    batter: { name: 'batter', frames: BAT, def: 'stance', unitH: 170, footY: 8 },   // 今の打者の絵と同じ大きさ（体の高さ約170単位、足もとは基準点の8単位下）
    pitcher: { name: 'pitcher', frames: PIT, def: 'set', unitH: 36, footY: 0 },
    fielder: { name: 'fielder', frames: FLD, def: 'ready', unitH: 22, footY: 0 }
  };
  function batterPose(pose) {
    if (typeof pose === 'object') return pose.t < 0.45 ? 'stance' : 'swing';
    if (pose === 'stride' || pose === 'load') return 'stride';
    if (pose === 'bunt') return 'bunt';
    if (pose === 'swing' || pose === 'follow') return 'swing';
    return 'stance';
  }
  function pitcherPose(pose) { if (typeof pose === 'object') pose = pose.k < 0.5 ? pose.a : pose.b; return PIT[pose] ? pose : 'set'; }
  function fielderPose(pose) { return pose === 'run1' || pose === 'run2' ? pose : 'ready'; }
  // drawFigure と同じ引数：(x,y)＝足もと、scale＝単位あたりのピクセル
  BB.drawPixelFigure = function (ctx, kind, team, pose, x, y, scale, flip) {
    var set = SETS[kind] || SETS.fielder;
    var p = kind === 'batter' ? batterPose(pose) : kind === 'pitcher' ? pitcherPose(pose) : fielderPose(pose);
    var sp = sprite(set, p, team);
    var px = set.unitH * scale / (sp.h - 2);   // 1ドットの大きさ（画面のピクセル）
    if (px >= 2) px = Math.round(px);           // 大きく映るときは整数倍にして、ドットの大きさをそろえる
    var fr = set.frames[p] || set.frames[set.def], cx = (fr.cx != null ? fr.cx + 1 : sp.w / 2);   // 足もとの基準にする列（体の真ん中）
    var w = sp.w * px, h = sp.h * px, fy = y + set.footY * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(fy));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sp.cv, Math.round(-cx * px), Math.round(-h + px), Math.round(w), Math.round(h));
    ctx.restore();
  };
  BB.PIXEL_SPRITES = { BAT: BAT, PIT: PIT, FLD: FLD, sprite: sprite };
})(globalThis.BB = globalThis.BB || {});
