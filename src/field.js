/* フィールド描画（Canvas）・ドット絵スプライト・効果音/BGM */
(function (BB) {
  'use strict';

  // ---------- ドット絵スプライト ----------
  var SPRITE = [
    '..CC..',
    '.CCCC.',
    '..SS..',
    '..SS..',
    '.UUUU.',
    'UUUUUU',
    '.UUUU.',
    '.P..P.',
    '.P..P.',
    '.K..K.'
  ];
  var SPRITE_BAT = [
    '..CC...B',
    '.CCCC.B.',
    '..SS.B..',
    '..SSB...',
    '.UUUU...',
    'UUUUUU..',
    '.UUUU...',
    '.P..P...',
    '.P..P...',
    '.K..K...'
  ];
  BB.drawSprite = function (ctx, x, y, pal, px, pat, flip) {
    pat = pat || SPRITE; px = px || 2;
    var w = pat[0].length, hgt = pat.length;
    var ox = Math.round(x - (w * px) / 2), oy = Math.round(y - hgt * px);
    for (var r = 0; r < hgt; r++) {
      for (var c = 0; c < w; c++) {
        var ch = pat[r].charAt(flip ? w - 1 - c : c);
        if (ch === '.') continue;
        ctx.fillStyle = pal[ch] || '#f0f';
        ctx.fillRect(ox + c * px, oy + r * px, px, px);
      }
    }
  };
  BB.PAL_US = { C: '#1d3d8f', S: '#f1c79b', U: '#f4f4ee', P: '#1d3d8f', K: '#222', B: '#c9a26b' };
  BB.PAL_THEM = { C: '#a3262a', S: '#e8b98c', U: '#b9b9b0', P: '#a3262a', K: '#222', B: '#c9a26b' };

  // ---------- フィールド ----------
  var W = 480, H = 360, SC = 0.68, HX = 240, HY = 338;
  function tc(x, y) { return [HX + x * SC, HY - y * SC]; }
  BB.toCanvas = tc;
  var BASE_PT = [[0, 0], [63.6, 63.6], [0, 127.3], [-63.6, 63.6]];
  BB.BASE_PT = BASE_PT;

  var crowdCache = null;
  function crowd() {
    if (crowdCache) return crowdCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#16241f'; g.fillRect(0, 0, W, H);
    var cols = ['#d9d2c0', '#e2604c', '#6fb4e6', '#f2c14e', '#8c9a90', '#ffffff', '#1d3d8f', '#a3262a'];
    for (var y = 0; y < H; y += 4) {
      for (var x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) {
        if (Math.random() < 0.62) { g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.globalAlpha = 0.35 + Math.random() * 0.35; g.fillRect(x, y, 2, 2); }
      }
    }
    g.globalAlpha = 1;
    crowdCache = c; return c;
  }

  BB.drawField = function (ctx, opts) {
    opts = opts || {};
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(crowd(), 0, 0);
    var R = 330 * SC;
    // 芝（スタンドの内側）
    ctx.save();
    ctx.beginPath(); ctx.arc(HX, HY, R, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#2f7d3f'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2a7238';
    for (var i = 0; i < 16; i++) { if (i % 2) ctx.fillRect(0, HY - R + i * 22, W, 11); }
    ctx.restore();
    // フェンス
    ctx.lineWidth = 5; ctx.strokeStyle = '#123a2a';
    ctx.beginPath(); ctx.arc(HX, HY, R, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(HX, HY, R - 3, Math.PI * 1.21, Math.PI * 1.79); ctx.stroke();
    // 内野の土
    var c2 = tc(0, 62);
    ctx.fillStyle = '#c97b45';
    ctx.beginPath(); ctx.arc(c2[0], c2[1], 96 * SC, 0, Math.PI * 2); ctx.fill();
    var hp = tc(0, 0);
    ctx.beginPath(); ctx.moveTo(hp[0], hp[1] + 12);
    var p1 = tc(80, 72), p3 = tc(-80, 72);
    ctx.lineTo(p1[0], p1[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
    // 内野の芝
    ctx.fillStyle = '#358a45';
    var b1 = tc(53, 63.6), b2 = tc(0, 117), b3 = tc(-53, 63.6), b0 = tc(0, 11);
    ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b3[0], b3[1]); ctx.closePath(); ctx.fill();
    // マウンド
    var md = tc(0, 60.5);
    ctx.fillStyle = '#c97b45'; ctx.beginPath(); ctx.arc(md[0], md[1], 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2efe0'; ctx.fillRect(md[0] - 3, md[1] - 1, 6, 2);
    // ファウルライン
    ctx.strokeStyle = '#f2efe0'; ctx.lineWidth = 1.5;
    var fl = tc(-233, 233), fr = tc(233, 233);
    ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(fl[0], fl[1]); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(fr[0], fr[1]); ctx.stroke();
    // バッターボックス
    ctx.strokeRect(hp[0] - 13, hp[1] - 8, 8, 13); ctx.strokeRect(hp[0] + 5, hp[1] - 8, 8, 13);
    // ベース
    ctx.fillStyle = '#ffffff';
    [1, 2, 3].forEach(function (i) { var p = tc(BASE_PT[i][0], BASE_PT[i][1]); ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6); });
    ctx.beginPath(); ctx.moveTo(hp[0] - 4, hp[1] - 3); ctx.lineTo(hp[0] + 4, hp[1] - 3); ctx.lineTo(hp[0] + 4, hp[1] + 1); ctx.lineTo(hp[0], hp[1] + 4); ctx.lineTo(hp[0] - 4, hp[1] + 1); ctx.closePath(); ctx.fill();
    // 塁上ランプ（走者がいる塁を強調）
    if (opts.bases) {
      opts.bases.forEach(function (r, i) {
        if (!r) return; var p = tc(BASE_PT[i + 1][0], BASE_PT[i + 1][1]);
        ctx.fillStyle = '#f2c14e'; ctx.fillRect(p[0] - 4, p[1] - 4, 8, 8);
      });
    }
  };

  // ---------- 試合用フィールドビュー ----------
  BB.FieldView = function (canvas) {
    this.cv = canvas;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    this.ctx = canvas.getContext('2d');
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fielders = {}; this.runners = []; this.ball = null; this.batter = null; this.fieldPal = BB.PAL_THEM; this.batPal = BB.PAL_US;
    this.bases = [null, null, null];
    this.running = true;
    var self = this;
    function loop() { if (!self.running) return; self.draw(); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  };
  var FV = BB.FieldView.prototype;
  FV.destroy = function () { this.running = false; };
  FV.setup = function (fieldPal, batPal, batterHand) {
    this.fieldPal = fieldPal; this.batPal = batPal;
    this.fielders = {};
    for (var k in BB.SPOT) { var s = BB.SPOT[k]; this.fielders[k] = { x: s[0], y: s[1], hx: s[0], hy: s[1] }; }
    this.batterHand = batterHand || '右';
  };
  FV.setBases = function (bases) {
    this.bases = bases.slice();
    this.runners = [];
    for (var i = 0; i < 3; i++) if (bases[i]) this.runners.push({ pid: bases[i].pid, x: BASE_PT[i + 1][0], y: BASE_PT[i + 1][1], a: 1 });
  };
  FV.resetFielders = function () { for (var k in this.fielders) { var f = this.fielders[k]; f.x = f.hx; f.y = f.hy; } };
  FV.draw = function () {
    var ctx = this.ctx;
    BB.drawField(ctx, { bases: this.bases });
    var self = this;
    var px = 2;
    // 守備陣
    for (var k in this.fielders) {
      var f = this.fielders[k], p = tc(f.x, f.y);
      BB.drawSprite(ctx, p[0], p[1] + 4, this.fieldPal, px, null, f.x > 0);
    }
    // 打者
    if (this.batter !== false) {
      var lefty = this.batterHand === '左';
      var bp = tc(lefty ? 12 : -12, 0);
      BB.drawSprite(ctx, bp[0], bp[1] + 6, this.batPal, px, SPRITE_BAT, lefty);
    }
    // 走者
    this.runners.forEach(function (r) {
      var p = tc(r.x, r.y);
      ctx.globalAlpha = r.a;
      BB.drawSprite(ctx, p[0], p[1] + 3, self.batPal, px);
      ctx.globalAlpha = 1;
    });
    // ボール
    if (this.ball) {
      var b = this.ball, g = tc(b.x, b.y);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(g[0], g[1], 3, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      var size = 2.4 + b.h * 0.035;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(g[0], g[1] - b.h * SC, size, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d33'; ctx.lineWidth = 0.6; ctx.stroke();
    }
  };

  function tween(dur, fn) {
    return new Promise(function (res) {
      if (dur <= 0) { fn(1); res(); return; }
      var t0 = performance.now();
      function step(t) {
        var k = Math.min(1, (t - t0) / dur);
        fn(k);
        if (k < 1) requestAnimationFrame(step); else res();
      }
      requestAnimationFrame(step);
    });
  }
  BB.tween = tween;
  BB.wait = function (ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); };
  // タップで飛ばせる待ち時間（結果表示・チェンジなど）。BB.skipNow() で待っているものをすべて終わらせる
  var skippers = [];
  BB.swait = function (ms) { return new Promise(function (r) { if (BB.fastSkip) { r(); return; } var done = false; function f() { if (done) return; done = true; skippers = skippers.filter(function (x) { return x !== f; }); r(); } skippers.push(f); setTimeout(f, Math.max(0, ms)); }); };
  BB.skipNow = function () { var l = skippers.slice(); skippers = []; l.forEach(function (f) { f(); }); BB.lastSkip = performance.now(); };

  FV.animPitch = function (mul) {
    var self = this;
    var s = BB.SPOT['投'];
    return tween(320 * mul, function (k) { self.ball = { x: 0, y: s[1] * (1 - k), h: 6 }; }).then(function () { self.ball = null; });
  };
  FV.animBall = function (ball, mul, fielderPos) {
    var self = this;
    if (!ball) return Promise.resolve();
    var dur = { ground: 520, line: 460, fly: 950, pop: 900, bunt: 380, foul: 600 }[ball.kind] || 600;
    if (ball.arc >= 1.3) dur = 1200;
    dur *= mul;
    var to = ball.to, maxH = ball.kind === 'ground' || ball.kind === 'bunt' ? 0 : (ball.kind === 'line' ? 25 : 70 * (ball.arc || 1));
    var f = fielderPos ? this.fielders[fielderPos] : null;
    var fx0 = f ? f.x : 0, fy0 = f ? f.y : 0;
    var dist = f ? Math.hypot(to[0] - fx0, to[1] - fy0) : 0;
    var reach = f && dist < 140;
    return tween(dur, function (k) {
      var hgt = maxH * 4 * k * (1 - k);
      if (ball.kind === 'ground' || ball.kind === 'bunt') hgt = Math.abs(Math.sin(k * Math.PI * 3)) * 6 * (1 - k);
      self.ball = { x: to[0] * k, y: to[1] * k, h: hgt };
      if (reach) { var kk = Math.min(1, k * 1.15); f.x = fx0 + (to[0] - fx0) * kk * 0.92; f.y = fy0 + (to[1] - fy0) * kk * 0.92; }
    });
  };
  function pathPts(from, to) { // 塁番号 0..4 (4=本塁)
    var pts = [];
    for (var i = from; i <= to; i++) { var b = BASE_PT[i % 4]; pts.push([b[0], b[1]]); }
    return pts;
  }
  FV.animRunners = function (ev, mul) {
    var self = this;
    var moves = [];
    var after = ev.basesAfter || [null, null, null];
    var scored = ev.scored || [], outs = ev.outRunners || [];
    function targetOf(pid, from) {
      for (var i = 0; i < 3; i++) if (after[i] && after[i].pid === pid) return { to: i + 1 };
      if (scored.indexOf(pid) >= 0) return { to: 4 };
      if (outs.indexOf(pid) >= 0) return { to: Math.min(4, from + 1), out: true };
      if ((ev.outsAfter || 0) >= 3) return { to: from, out: false, stay: true };
      return { to: from };
    }
    (ev.basesBefore || []).forEach(function (r, i) {
      if (!r) return;
      var t = targetOf(r.pid, i + 1);
      var rr = null;
      self.runners.forEach(function (x) { if (x.pid === r.pid) rr = x; });
      if (!rr) { rr = { pid: r.pid, x: BASE_PT[i + 1][0], y: BASE_PT[i + 1][1], a: 1 }; self.runners.push(rr); }
      moves.push({ r: rr, pts: pathPts(i + 1, t.to), out: t.out });
    });
    if (ev.type === 'play' && ev.batter) {
      var bt = ev.batterTo || 0;
      var br = { pid: ev.batter.id, x: 0, y: 0, a: 1 };
      self.runners.push(br);
      self.batter = false;
      if (bt === 0) moves.push({ r: br, pts: [[0, 0], [BASE_PT[1][0] * 0.6, BASE_PT[1][1] * 0.6]], out: true });
      else moves.push({ r: br, pts: pathPts(0, bt) });
    }
    if (!moves.length) return Promise.resolve();
    var maxSeg = 1;
    moves.forEach(function (mv) { maxSeg = Math.max(maxSeg, mv.pts.length - 1); });
    var dur = 430 * maxSeg * mul;
    return tween(dur, function (k) {
      moves.forEach(function (mv) {
        var segs = mv.pts.length - 1;
        if (segs <= 0) return;
        var kk = Math.min(1, k * maxSeg / segs);
        var pos = kk * segs, si = Math.min(segs - 1, Math.floor(pos)), f = pos - si;
        var a = mv.pts[si], b = mv.pts[si + 1];
        mv.r.x = a[0] + (b[0] - a[0]) * f; mv.r.y = a[1] + (b[1] - a[1]) * f;
        if (mv.out) mv.r.a = 1 - kk * 0.8;
      });
    });
  };
  FV.animSteal = function (ev, mul) {
    return this.animRunners(ev, mul * 1.3);
  };

  // ---------- オーディオ ----------
  var AU = BB.Audio = { ctx: null, master: null, bgmGain: null, seGain: null, bgmTimer: null, track: null, settings: { bgm: 40, se: 70 } };
  AU.init = function () {
    if (AU.ctx && AU.ctx.state === 'closed') { AU.ctx = null; AU.bgmNodes = []; if (AU.bgmTimer) clearInterval(AU.bgmTimer); AU.bgmTimer = null; }   // 閉じられていたら作り直す
    if (AU.ctx) { if (AU.ctx.state !== 'running') { try { AU.ctx.resume(); } catch (e) { } } return; }
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      AU.ctx = new C();
      AU.bgmGain = AU.ctx.createGain(); AU.seGain = AU.ctx.createGain();
      var lim = AU.ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.12; lim.connect(AU.ctx.destination);   // 音量を上げた分、割れないようにリミッターを通す
      AU.bgmGain.connect(lim); AU.seGain.connect(lim);
      AU.apply();
      setTimeout(function () { try { AU.preloadFiles(); } catch (e) { } }, 0);   // 曲のファイルを先に読み込んでおく（画面を切り替えた瞬間に流れるように）
    } catch (e) { AU.ctx = null; }
  };
  AU.apply = function () {
    if (!AU.ctx) return;
    AU.bgmGain.gain.value = (AU.settings.bgm / 100) * 1.44;
    AU.seGain.gain.value = (AU.settings.se / 100) * 4.5;
  };
  function tone(freq, dur, type, vol, when, dest, slideTo) {
    var c = AU.ctx; if (!c) return;
    var t = c.currentTime + (when || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || AU.seGain); o.start(t); o.stop(t + dur + 0.02);
    if (dest === AU.bgmGain) { (AU.bgmNodes = AU.bgmNodes || []).push(o); o.onended = function () { var i = AU.bgmNodes.indexOf(o); if (i >= 0) AU.bgmNodes.splice(i, 1); }; }
  }
  function noise(dur, vol, freq, when, attack, dest, q) {
    var c = AU.ctx; if (!c) return;
    var t = c.currentTime + (when || 0);
    var len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var s = c.createBufferSource(); s.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 0.7;
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || AU.seGain); s.start(t); s.stop(t + dur);
  }
  var NOTE = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196, A3: 220, B3: 246.9, G2: 98, A2: 110, F2: 87.3, C6: 1046.5 };
  // 効果音 ver.1.0（これまでの効果音。設定で選べる）
  AU.seV1 = function (name) {
    if (!AU.ctx || AU.settings.se <= 0) return;
    // 音が重なって濁らないように：同じ音は短い間隔では鳴らさず、長い歓声系は同時に1つだけ
    var now = performance.now(); AU._last = AU._last || {};
    var gap = { click: 50, ball: 80, strike: 80, foul: 80, hit: 90, out: 150, up: 120 }[name];
    if (gap) { if (now - (AU._last[name] || 0) < gap) return; AU._last[name] = now; }
    var dur = { cheer: 1400, hr: 2300, win: 1300, lose: 1200, draft: 900, score: 400 }[name];
    if (dur) { if (name !== 'hr' && now < (AU._long || 0)) return; AU._long = now + dur; }
    switch (name) {
      case 'click': tone(1300, 0.04, 'square', 0.12); break;
      case 'ball': tone(330 * (1 + 0.05 * kmhS()), 0.07, 'triangle', 0.25); break;   // 球速で音の高さがわずかに変わる
      case 'strike': tone(660 * (1 + 0.05 * kmhS()), 0.09, 'square', 0.18); break;
      case 'foul': noise(0.06, 0.25, 2500); tone(500, 0.06, 'triangle', 0.15); break;
      case 'hit': // 金属バットの「カキーン」：短いアタック＋高い倍音が少し残る
        noise(0.03, 0.9, 4200); tone(2350 * (1 + 0.025 * kmhS()), 0.32, 'triangle', 0.28); tone(3520 * (1 + 0.025 * kmhS()), 0.22, 'sine', 0.16); tone(1180, 0.12, 'square', 0.12, 0, null, 900); break;
      case 'out': tone(300, 0.18, 'sawtooth', 0.15, 0, null, 150); break;
      case 'cheer': noise(1.4, 0.35, 900, 0, 0.25); break;
      case 'hr':
        noise(0.08, 0.7, 3000); noise(2.2, 0.45, 900, 0.1, 0.3);
        ['C5', 'E5', 'G5', 'C6'].forEach(function (n, i) { tone(NOTE[n], 0.22, 'square', 0.2, 0.15 + i * 0.12); });
        break;
      case 'score': ['G4', 'C5', 'E5'].forEach(function (n, i) { tone(NOTE[n], 0.14, 'square', 0.18, i * 0.09); }); break;
      case 'win': ['C5', 'C5', 'C5', 'G4', 'A4', 'B4', 'C5'].forEach(function (n, i) { tone(NOTE[n], 0.18, 'square', 0.2, [0, .14, .28, .42, .62, .82, 1.02][i]); }); break;
      case 'lose': ['E4', 'D4', 'C4'].forEach(function (n, i) { tone(NOTE[n], 0.35, 'triangle', 0.25, i * 0.3); }); break;
      case 'up': ['C5', 'E5', 'G5'].forEach(function (n, i) { tone(NOTE[n], 0.1, 'square', 0.15, i * 0.06); }); break;
      case 'draft': ['G4', 'C5', 'E5', 'G5', 'E5', 'G5'].forEach(function (n, i) { tone(NOTE[n], 0.16, 'square', 0.2, i * 0.11); }); break;
    }
  };
  // 効果音 ver.2.0：より本格的な野球場の音（金属バット・ミットの捕球音・観客・ブラスバンド・サイレン・ベル）。残響（スタジアムのひびき）つき
  var SE2 = {};
  function seNoiseBuf() {
    var c = AU.ctx; if (SE2.nb && SE2.nbCtx === c) return SE2.nb;
    var len = c.sampleRate * 3, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    SE2.nb = b; SE2.nbCtx = c; return b;
  }
  function seWet() {   // スタジアムの残響（ノイズが減衰していく響きを畳み込み）
    var c = AU.ctx; if (SE2.rev && SE2.revCtx === c) return SE2.rev;
    var len = Math.floor(c.sampleRate * 1.8), b = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    var cv = c.createConvolver(); cv.buffer = b; var g = c.createGain(); g.gain.value = 0.32; cv.connect(g); g.connect(AU.seGain);
    SE2.rev = cv; SE2.revCtx = c; return cv;
  }
  // 雑音の1発：type＝フィルターの種類、f＝中心（f2を指定すると、そこへ滑らせる）、wet＝残響に送る量
  function nz(t, dur, o) {
    var c = AU.ctx, s = c.createBufferSource(); s.buffer = seNoiseBuf();
    var f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1500, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur); f.Q.value = o.q || 0.8;
    var g = c.createGain(), a = o.a || 0.003, v = o.v || 0.3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(AU.seGain); if (o.wet) { var w = c.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(seWet()); }
    s.start(t, Math.random() * 2, dur + 0.05);
  }
  // 音程のある音：sine/triangle/sawtooth。f2へ滑らせる、decay＝減衰、wet＝残響
  function pt(t, f, dur, o) {
    var c = AU.ctx, os = c.createOscillator(), g = c.createGain(), a = o.a || 0.002, v = o.v || 0.2;
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var out = g;
    if (o.lp) { var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; os.connect(lp); lp.connect(g); } else os.connect(g);
    out.connect(AU.seGain); if (o.wet) { var w = c.createGain(); w.gain.value = o.wet; out.connect(w); w.connect(seWet()); }
    os.start(t); os.stop(t + dur + 0.05);
  }
  function brass(t, f, dur, v, wet) {   // トランペット風：のこぎり波2本（わずかにずらす）をローパス、立ち上がりに少し吹き込み
    var c = AU.ctx;
    [1, 1.004].forEach(function (k) {
      var os = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      os.type = 'sawtooth'; os.frequency.setValueAtTime(f * k * 0.985, t); os.frequency.exponentialRampToValueAtTime(f * k, t + 0.04);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1800, t + dur); lp.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.5, t + 0.03); g.gain.setValueAtTime(v * 0.42, t + Math.max(0.04, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      os.connect(lp); lp.connect(g); g.connect(AU.seGain); if (wet) { var w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(seWet()); }
      os.start(t); os.stop(t + dur + 0.05);
    });
  }
  function crowd(t, dur, v, o) {   // 観客のどよめき・歓声：帯域の違う雑音を重ね、ゆっくり膨らませ、拍手のぱらぱらを散らす
    o = o || {};
    nz(t, dur, { f: 520, q: 0.5, v: v * 0.9, a: dur * 0.22, wet: 0.5 });
    nz(t, dur, { f: 1250, q: 0.6, v: v * 0.7, a: dur * 0.2, wet: 0.4 });
    nz(t + 0.05, dur * 0.9, { f: 2600, q: 0.7, v: v * 0.25, a: dur * 0.25 });
    var n = o.claps == null ? Math.round(dur * 9) : o.claps;
    // 拍手は歓声が膨らみきってから散らす（静かな出だしに短いクリックが単独で鳴ると「ブチブチ」に聞こえるため）。立ち上がりも少し柔らかく
    for (var i = 0; i < n; i++) nz(t + dur * (0.28 + Math.random() * 0.6), 0.035, { f: 1800 + Math.random() * 1800, q: 0.9, v: v * (0.1 + Math.random() * 0.12), a: 0.004 });
  }
  function siren(t, dur, v, hi) {   // 試合終了のサイレン：低い音から上がって保ち、ゆっくり下がる。わずかなゆらぎ（ビブラート）つき
    var c = AU.ctx, os = c.createOscillator(), os2 = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    var lo = 520, top = hi || 820;
    [os, os2].forEach(function (o, i) { o.type = i ? 'triangle' : 'sine'; o.frequency.setValueAtTime(lo * (i ? 2 : 1), t); o.frequency.linearRampToValueAtTime(top * (i ? 2 : 1), t + dur * 0.28); o.frequency.setValueAtTime(top * (i ? 2 : 1), t + dur * 0.62); o.frequency.linearRampToValueAtTime(lo * 0.9 * (i ? 2 : 1), t + dur); });
    lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg); lg.connect(os.frequency); lg.connect(os2.frequency);
    var g2 = c.createGain(); g2.gain.value = 0.25; os2.connect(g2); g2.connect(g); os.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + dur - 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(AU.seGain); var w = c.createGain(); w.gain.value = 0.35; g.connect(w); w.connect(seWet());
    os.start(t); os2.start(t); lfo.start(t); os.stop(t + dur + 0.05); os2.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }
  function bat(t, k, wet, sp) {   // 金属バットの打球音（高校野球の中継音声を測った特徴：①すぐ消える広い帯域のアタック ②約1.0kHz・2.0kHz・2.75kHz・3.3kHzが鳴り、2kHzが約0.4秒のこる ③低い「ボッ」というこもり）。kは打球の強さ（打球速度に比例）
    //   sp（−1〜＋1）：打球が速い（芯で捉えた）ほど＋＝少し高く軽く（高い倍音が強く、低いこもりは少なく）、詰まった遅い打球ほど−＝低く重く（低いこもりが大きく長く、高い音は弱く）
    k = k || 1; sp = sp || 0; var r = (1 + (Math.random() - 0.5) * 0.06) * (1 + 0.025 * kmhS()), f0 = 2340 * r * (1 + 0.11 * sp), lo = 1 - 0.5 * sp, hi = 1 + 0.5 * sp;
    nz(t, 0.009, { type: 'highpass', f: 1500 * (1 + 0.3 * sp), v: 0.85 * k, a: 0.0005 });
    nz(t, 0.012, { f: 3200, q: 0.5, v: 0.5 * k * Math.max(0.4, hi), a: 0.0006 });
    nz(t, 0.012, { f: 6500, q: 0.5, v: 0.35 * k * Math.max(0.3, hi), a: 0.0005 });
    nz(t, 0.05 * (1 + 0.8 * Math.max(0, -sp)), { f: 650 * (1 + 0.15 * sp), q: 0.7, v: 0.6 * k * lo, a: 0.001 });
    pt(t, 420 * (1 + 0.2 * sp), 0.07 * (1 + 1.0 * Math.max(0, -sp)), { f2: 170 * (1 + 0.2 * sp), v: 0.45 * k * lo, a: 0.001 });
    if (sp < 0) pt(t, 160, 0.12, { f2: 90, v: 0.3 * k * -sp, a: 0.002 });   // 詰まった当たり：さらに低い「ボスッ」
    var dm = 1 - 0.25 * sp;   // 速い当たりほど余韻は短くすっきり、詰まると鈍く長めに
    [[0.5, 0.2, 0.3], [1, 0.3, 0.45], [1.35, 0.22 * Math.max(0.35, hi), 0.34], [1.62, 0.16 * Math.max(0.2, hi * hi), 0.28], [0.69, 0.12 * lo, 0.2]].forEach(function (p) { pt(t, f0 * p[0], p[2] * dm, { v: p[1] * k * (sp < 0 ? 0.8 + 0.2 * (1 + sp) : 1), a: 0.0012, wet: wet == null ? 0.22 : wet }); });
  }
  // 球速による音の変化（わずか）：AU.kmh（その投球の球速）が速いほど＋、遅いほど−（130km/hで0、100〜160km/hで−1〜＋1）
  function kmhS() { var v = AU.kmh; return v ? Math.max(-1, Math.min(1, (v - 130) / 30)) : 0; }
  function mitt(t, k, soft) {   // ミットに収まる「パシッ」：革の衝撃＋低いこもり
    //   速い球ほど少し高く鋭い「パンッ」（高い成分がやや強く、こもりは短め）、遅い球ほど少し低く柔らかい
    k = k || 1; var q = soft ? 0.55 : 1, s = kmhS(), fm = 1 + 0.07 * s;
    nz(t, 0.05 * (1 - 0.12 * s), { f: (soft ? 650 : 1150) * fm, q: 1.3, v: 0.85 * k * q * (1 + 0.06 * s), a: 0.0012 });
    nz(t, 0.02, { type: 'highpass', f: 3000 * fm, v: 0.3 * k * q * (1 + 0.25 * s), a: 0.0008 });
    pt(t, 150 * fm, 0.09 * (1 - 0.1 * s), { f2: 62 * fm, v: 0.5 * k * q, a: 0.001 });
  }
  var BELL = { C5: 523.3, E5: 659.3, G5: 784, C6: 1046.5, G4: 392, E4: 329.6, C4: 261.6 };
  function bell(t, f, v) { pt(t, f, 0.9, { v: v, a: 0.002, wet: 0.3 }); pt(t, f * 2.76, 0.45, { v: v * 0.35, a: 0.002 }); pt(t, f * 5.4, 0.2, { v: v * 0.12, a: 0.002 }); }
  function hitK(opt) { var v = opt && opt.v; return v ? Math.max(0.12, Math.min(1.15, v / 150)) : 0.75; }   // 打球音の大きさ＝打球速度（km/h）に比例（150km/hで1、75km/hで半分）
  function hitSp(opt) { var v = opt && opt.v; return v ? 0.4 + 0.6 * Math.max(-1, Math.min(1, (v - 90) / 50)) : 0.4; }   // 打球速度で音色を変える：速いほど高く軽く、遅い（詰まった）ほど低く重く。差は小さめ（−0.2〜＋1.0）で、全体を少し軽い側に寄せている
  AU.seV2 = function (name, opt) {
    if (!AU.ctx || AU.settings.se <= 0) return;
    var now = performance.now(); AU._last = AU._last || {};
    var gap = { click: 50, ball: 80, strike: 80, foul: 80, hit: 90, out: 150, up: 120 }[name];
    if (gap) { if (now - (AU._last[name] || 0) < gap) return; AU._last[name] = now; }
    var dur = { cheer: 1600, hr: 2800, win: 4300, lose: 4300, draft: 1900, score: 800 }[name];
    if (dur) { if (name !== 'hr' && now < (AU._long || 0)) return; AU._long = now + dur; }
    var t = AU.ctx.currentTime + 0.005;
    switch (name) {
      case 'click': AU._last.click = 0; AU.seV1('click'); break;   // ボタンの音は ver.1.0 のもの
      case 'ball': mitt(t, 0.8, true); break;
      case 'strike': mitt(t, 1); break;
      case 'foul': nz(t, 0.025, { f: 2800, q: 1, v: 0.35, a: 0.001 }); pt(t, 1450 * (1 + Math.random() * 0.06), 0.12, { v: 0.1, a: 0.001 }); pt(t, 210, 0.05, { f2: 120, v: 0.18, a: 0.001 }); break;
      case 'hit': bat(t, hitK(opt), null, hitSp(opt)); break;
      case 'out': mitt(t, 0.8); nz(t + 0.12, 0.9, { f: 800, f2: 320, q: 0.7, v: 0.2, a: 0.18, wet: 0.4 }); break;
      case 'cheer': crowd(t, 1.5, 0.4); break;
      case 'hr':
        bat(t, Math.max(1, hitK(opt)) * 1.05, 0.4, Math.min(0.5, Math.max(0.3, hitSp(opt)))); crowd(t + 0.18, 2.5, 0.5);
        nz(t + 0.35, 1.5, { type: 'highpass', f: 6000, v: 0.12, a: 0.01, wet: 0.5 });
        [['C5', 0.3, 0.16], ['E5', 0.43, 0.16], ['G5', 0.56, 0.16], ['C6', 0.69, 0.9]].forEach(function (n) { brass(t + n[1], BELL[n[0]], n[2], 0.16, 0.35); });
        break;
      case 'score': AU._long = 0; AU.seV1('score'); break;   // 得点の音は ver.1.0 のもの（ピコピコ3音）
      case 'win': crowd(t + 0.3, 3.4, 0.38);   // サイレン（ウーッ）は消した break;
      case 'lose': nz(t + 0.5, 3, { f: 550, f2: 300, q: 0.6, v: 0.13, a: 0.8, wet: 0.5 }); break;
      case 'up': AU._last.up = 0; AU.seV1('up'); break;   // 成長・結果の音は ver.1.0 のもの
      case 'draft': {
        for (var i = 0; i < 16; i++) nz(t + i * 0.035, 0.05, { f: 1900, q: 0.7, v: 0.08 + i * 0.012, a: 0.002 });
        nz(t + 0.58, 1.4, { type: 'highpass', f: 5500, v: 0.28, a: 0.003, wet: 0.5 });
        [['C4', 1], ['E4', 1], ['G4', 1], ['C5', 1]].forEach(function (n) { brass(t + 0.58, BELL[n[0]], 0.95, 0.1, 0.4); });
        crowd(t + 0.6, 1.3, 0.4);
        break;
      }
    }
  };
  // 効果音の入口：設定の seVer（1＝ver.1.0、2＝ver.2.0）で切り替える。通常は2.0
  AU.se = function (name, opt) { if (AU.settings.seVer === 1) AU.seV1(name); else AU.seV2(name, opt); };
  // ---------- BGM：オリジナル曲10曲（ホーム・大会用5／試合用5） ----------
  //  1曲は、A・Bの2つの部分（各8小節）をくり返す。メロディ（lead）と、和音の進行（コード）から、
  //  ベース・伴奏・ドラムを自動で組み立てる。1小節は4拍＝8つの「8分音符」。
  //  メロディの書き方： '小節|小節|…'、各小節は '音名 長さ,…'（長さは8分音符の数。合計8）、'-'は休み
  function hz(n) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) return 0;
    var pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (12 * (+m[3] + 1) + pc - 69) / 12 - 5.75);
  }
  function chordOf(sym) {
    var m = /^([A-G][#b]?)(m7|m|7|dim)?$/.exec(sym); if (!m) return null;
    var pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0);
    var iv = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6] }[m[2] || ''];
    return { pc: ((pc % 12) + 12) % 12, iv: iv };
  }
  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var TRACKS = {
    // ---- ホーム・大会 ----
    main: { bpm: 124, bass: 'rf', harm: 'oom', drum: 'march', lead: 'sq',
      A: { ch: 'C C F C G C F G7', mel: 'E5 2,E5 1,F5 1,G5 2,E5 2|C5 2,D5 1,E5 1,G5 4|A5 2,A5 1,G5 1,F5 2,A5 2|G5 2,E5 2,C5 4|D5 2,D5 1,E5 1,F5 2,D5 2|E5 2,E5 1,G5 1,C6 4|A5 2,F5 2,A5 2,F5 2|G5 4,F5 1,E5 1,D5 2' },
      B: { ch: 'Am Em F C Dm G C G', mel: 'C6 2,B5 1,A5 1,C6 2,A5 2|G5 2,B5 2,G5 2,E5 2|A5 2,C6 2,A5 2,F5 2|E5 2,G5 2,C6 4|D6 2,C6 1,A5 1,F5 2,A5 2|B5 2,G5 2,D5 2,G5 2|E5 1,G5 1,C6 2,G5 2,E5 2|D5 2,E5 1,F5 1,G5 4' } },
    calm: { bpm: 92, bass: 'half', harm: 'arp', drum: 'ballad', lead: 'soft',
      A: { ch: 'G Em C D G Em Am D', mel: 'B4 2,D5 2,G5 4|E5 2,G5 2,B5 2,G5 2|E5 2,G5 2,C6 4|A5 2,F#5 2,D5 4|B5 2,A5 1,G5 1,D5 2,B4 2|G5 2,B5 2,E5 4|C6 2,A5 2,E5 2,C5 2|D5 2,F#5 2,A5 2,F#5 2' },
      B: { ch: 'C G Am D C Bm Em D', mel: 'E5 2,G5 2,C6 2,G5 2|D5 2,G5 2,B5 4|C6 2,E6 2,C6 2,A5 2|F#5 2,A5 2,D6 4|C6 2,B5 2,A5 2,G5 2|B5 2,D6 2,F#5 2,B5 2|G5 2,E5 2,B5 4|A5 2,F#5 2,D5 4' } },
    dusk: { bpm: 80, bass: 'half', harm: 'pad', drum: 'ballad', lead: 'soft',
      A: { ch: 'Am F C G Am F Dm E7', mel: 'E5 4,A5 2,G5 2|A5 4,F5 2,C5 2|E5 2,G5 2,C6 4|B5 4,G5 2,D5 2|C6 2,B5 2,A5 4|C6 4,A5 2,F5 2|D5 2,F5 2,A5 2,D6 2|B5 4,G#5 2,E5 2' },
      B: { ch: 'C G Am Em F C Dm E7', mel: 'G5 2,E5 2,C6 4|B5 2,D6 2,G5 4|A5 2,C6 2,E6 4|D6 2,B5 2,G5 4|A5 2,C6 2,F6 4|E6 4,C6 2,G5 2|D6 4,A5 2,F5 2|E5 2,G#5 2,B5 2,E6 2' } },
    morning: { bpm: 128, bass: 'pump', harm: 'sync', drum: 'rock', lead: 'sq',
      A: { ch: 'D A Bm G D A G A', mel: 'F#5 2,A5 1,F#5 1,D6 4|C#6 2,A5 2,E5 4|D6 2,B5 1,D6 1,F#6 4|D6 2,B5 2,G5 4|A5 1,B5 1,A5 1,F#5 1,D5 4|E5 2,A5 2,C#6 4|B5 2,D6 2,B5 2,G5 2|E6 2,C#6 2,A5 4' },
      B: { ch: 'Bm G D A Bm G A D', mel: 'B5 2,D6 2,F#6 2,D6 2|B5 2,D6 2,G5 4|A5 2,D6 2,F#6 4|E6 2,C#6 2,A5 2,E5 2|D6 2,F#6 2,B5 4|G5 2,B5 2,D6 2,G6 2|A5 2,C#6 2,E6 2,A6 2|F#6 4,D6 2,A5 2' } },
    youth: { bpm: 112, bass: 'rf', harm: 'arp', drum: 'rock', lead: 'sq',
      A: { ch: 'F C Dm Bb F C Bb C', mel: 'A5 2,C6 2,A5 2,F5 2|G5 2,E5 2,G5 4|D5 2,F5 2,A5 2,D6 2|D6 4,C6 2,Bb5 2|A5 2,C6 2,F6 4|E6 2,G5 2,C6 4|D6 2,Bb5 2,F5 2,D5 2|E5 2,G5 2,C6 4' },
      B: { ch: 'Bb F Gm C Bb F C F', mel: 'D6 2,F6 2,D6 2,Bb5 2|C6 2,A5 2,F5 4|G5 2,Bb5 2,D6 2,G6 2|E6 2,G5 2,C6 4|F6 2,D6 2,Bb5 4|A5 2,C6 2,F6 4|G5 2,E5 2,C5 2,E5 2|F5 2,A5 2,C6 4' } },
    // ---- 試合中 ----
    game: { bpm: 152, bass: 'pump', harm: 'sync', drum: 'rock', lead: 'sq',
      A: { ch: 'Am Am F G Am Em F E', mel: 'A5 2,A5 1,C6 1,E6 2,C6 2|A5 2,C6 2,B5 2,A5 2|A5 2,C6 2,F6 4|D6 2,G5 2,B5 4|A5 2,A5 1,C6 1,E6 2,A6 2|G6 2,E6 2,B5 4|C6 2,F6 2,E6 2,C6 2|B5 2,G#5 2,E5 4' },
      B: { ch: 'F G Am Am F G E E', mel: 'F6 2,E6 2,C6 2,A5 2|D6 2,B5 2,G5 4|E6 2,A5 2,C6 2,E6 2|A6 4,E6 4|F6 2,A5 2,C6 2,F6 2|G6 2,D6 2,B5 4|E6 2,G#5 2,B5 2,E6 2|G#6 2,E6 2,B5 4' } },
    dash: { bpm: 172, bass: 'pump', harm: 'arp', drum: 'dance', lead: 'sq',
      A: { ch: 'Em C G D Em C D B7', mel: 'E5 1,G5 1,B5 2,E6 2,B5 2|C6 1,B5 1,G5 2,E5 4|D5 1,G5 1,B5 2,D6 2,B5 2|A5 2,F#5 2,D5 4|E5 1,G5 1,B5 2,E6 2,G6 2|E6 2,C6 2,G5 4|F#5 2,A5 2,D6 2,F#6 2|D#6 2,B5 2,F#5 4' },
      B: { ch: 'Am Em C D Am Em B7 Em', mel: 'A5 1,C6 1,E6 2,A6 2,E6 2|G5 1,B5 1,E6 2,G6 2,E6 2|G6 2,E6 2,C6 4|F#6 2,D6 2,A5 4|C6 1,E6 1,A6 2,E6 2,C6 2|B5 2,E6 2,G6 2,B6 2|F#6 2,D#6 2,B5 2,F#5 2|E6 4,B5 2,E5 2' } },
    cheer: { bpm: 140, bass: 'rf', harm: 'oom', drum: 'march', lead: 'sq',
      A: { ch: 'C F C G C F G C', mel: 'C5 1,C5 1,G5 2,G5 1,G5 1,E5 2|F5 1,F5 1,A5 2,A5 1,A5 1,F5 2|E5 1,E5 1,G5 2,C6 2,G5 2|D5 2,B5 2,G5 4|C5 1,C5 1,G5 2,G5 1,G5 1,E5 2|A5 2,C6 2,A5 2,F5 2|G5 2,B5 2,D6 2,G6 2|E6 2,C6 2,G5 4' },
      B: { ch: 'Am Dm G C F C G C', mel: 'E6 2,C6 2,A5 2,E5 2|F6 2,D6 2,A5 2,F5 2|D6 2,B5 2,G5 4|C6 2,E6 2,G6 4|A6 2,F6 2,C6 4|G6 2,E6 2,C6 4|D6 2,G5 2,B5 2,D6 2|C6 2,G5 2,C6 4' } },
    soul: { bpm: 148, bass: 'pump', harm: 'sync', drum: 'rock', lead: 'sq',
      A: { ch: 'Dm Dm Bb A Dm Gm A A', mel: 'D5 2,F5 1,A5 1,D6 2,A5 2|D6 2,C6 1,D6 1,E6 2,F6 2|D6 2,Bb5 2,F5 2,D5 2|C#6 2,E6 2,A5 4|D5 2,F5 1,A5 1,D6 2,F6 2|G6 2,D6 2,Bb5 4|A5 2,C#6 2,E6 2,A6 2|G6 2,E6 2,C#6 2,A5 2' },
      B: { ch: 'Gm Dm A Dm Bb F A A', mel: 'G5 2,Bb5 2,D6 2,G6 2|F6 2,D6 2,A5 4|E6 2,C#6 2,A5 2,E5 2|F6 2,A5 2,D6 4|D6 2,Bb5 2,F6 4|C6 2,A5 2,F6 4|E6 2,A5 2,C#6 2,E6 2|E6 4,C#6 2,A5 2' } },
    comeback: { bpm: 160, bass: 'pump', harm: 'sync', drum: 'rock', lead: 'sq',
      A: { ch: 'G D Em C G D C D', mel: 'D5 1,G5 1,B5 2,D6 2,G6 2|F#6 2,D6 2,A5 4|E6 2,B5 2,G5 2,B5 2|C6 2,E6 2,G6 4|B5 1,D6 1,G6 2,B6 2,G6 2|A6 2,F#6 2,D6 4|G6 2,E6 2,C6 2,E6 2|F#6 2,A6 2,D6 4' },
      B: { ch: 'C G Am D Em C D G', mel: 'E6 2,G6 2,E6 2,C6 2|D6 2,G6 2,B6 4|C6 2,E6 2,A6 4|A6 2,F#6 2,D6 4|G6 2,E6 2,B5 4|C6 2,E6 2,G6 4|A5 2,D6 2,F#6 2,A6 2|G6 4,D6 2,B5 2' } }
  };
  AU.TRACKS = TRACKS;
  AU.TRACK_NAME = { main: 'マーチ', calm: 'のどか', dusk: '夕焼け', morning: '朝練', youth: '青春', game: '熱闘', dash: '疾走', cheer: '応援歌', soul: '一球入魂', comeback: '逆転' };
  AU.SCENES = [['main', 'ホーム・大会', ['main']], ['game', '試合中', ['game']]];
  AU.choice = { main: 1, game: 1 };
  AU.scene = null;
  AU.setChoice = function (scene, n) {
    if (!(n >= 1 && n <= 5) || !AU.choice.hasOwnProperty(scene)) return;
    AU.choice[scene] = n;
    if (AU.ctx && AU.scene === scene) { AU.track = null; AU.playBgm(scene); }
  };
  // 曲を「出来事の一覧」にする（時刻は8分音符の数）。メロディ・ベース・伴奏・ドラム
  var EV = {};
  function buildEvents(name) {
    if (EV[name]) return EV[name];
    var T = TRACKS[name], ev = [], u0 = 0, errs = [];
    ['A', 'B'].forEach(function (sec) {
      var S = T[sec], chs = S.ch.split(' '), bars = S.mel.split('|');
      if (chs.length !== 8 || bars.length !== 8) errs.push(name + sec + ': 小節数');
      bars.forEach(function (bar, bi) {
        var u = u0 + bi * 8, sum = 0, c = chordOf(chs[bi]);
        if (!c) { errs.push(name + sec + bi + ': コード ' + chs[bi]); return; }
        // メロディ
        bar.split(',').forEach(function (x) {
          var p = x.trim().split(' '), n = +p[1]; if (p[0] !== '-') { if (!hz(p[0])) errs.push(name + sec + bi + ': 音 ' + p[0]); ev.push({ u: u + sum, k: 'lead', f: hz(p[0]), d: n }); } sum += n;
        });
        if (sum !== 8) errs.push(name + sec + (bi + 1) + ': 小節の長さ ' + sum);
        // ベース（ルートは低いド付近）
        var root = 36 + c.pc, fifth = root + 7, st = T.bass;
        if (st === 'rf') [0, 2, 4, 6].forEach(function (s, i) { ev.push({ u: u + s, k: 'bass', f: midiHz(i % 2 ? fifth : root), d: 2 }); });
        else if (st === 'half') { ev.push({ u: u, k: 'bass', f: midiHz(root), d: 4 }); ev.push({ u: u + 4, k: 'bass', f: midiHz(fifth), d: 4 }); }
        else for (var s2 = 0; s2 < 8; s2++) ev.push({ u: u + s2, k: 'bass', f: midiHz(s2 === 3 || s2 === 7 ? root + 12 : root), d: 1 });
        // 伴奏（和音は、C4付近の高さ）
        var base = 60 + c.pc; if (c.pc > 5) base -= 12;
        var notes = c.iv.map(function (i) { return base + i; });
        if (T.harm === 'arp') { var seq = [0, 1, 2, 1, 0, 1, 2, 1]; for (var s3 = 0; s3 < 8; s3++) ev.push({ u: u + s3, k: 'arp', f: midiHz(notes[seq[s3] % notes.length] + 12), d: 1 }); }
        else if (T.harm === 'oom') [1, 3, 5, 7].forEach(function (s) { notes.forEach(function (m) { ev.push({ u: u + s, k: 'stab', f: midiHz(m), d: 1 }); }); });
        else if (T.harm === 'sync') [0, 3, 6].forEach(function (s) { notes.forEach(function (m) { ev.push({ u: u + s, k: 'stab', f: midiHz(m), d: s === 6 ? 2 : 1.5 }); }); });
        else notes.forEach(function (m) { ev.push({ u: u, k: 'pad', f: midiHz(m), d: 8 }); });
        // ドラム（拍の頭にバスドラ、2・4拍にスネア、ハイハットは一定。各部分の最後の小節だけ、スネアのフィル）
        var D = { march: { k: [0, 4], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, rock: { k: [0, 4], s: [2, 6], h: [0, 1, 2, 3, 4, 5, 6, 7] }, dance: { k: [0, 2, 4, 6], s: [2, 6], h: [1, 3, 5, 7] }, ballad: { k: [0, 4], s: [], h: [0, 2, 4, 6], r: 1 } }[T.drum];
        if (D) {
          var fill = bi === 7 && T.drum !== 'ballad';
          D.k.forEach(function (s) { ev.push({ u: u + s, k: 'kick' }); });
          D.s.forEach(function (s) { if (!(fill && s === 6)) ev.push({ u: u + s, k: 'snare' }); });
          D.h.forEach(function (s) { ev.push({ u: u + s, k: 'hat', a: s % 2 ? 0.6 : 1 }); });
          if (D.r) ev.push({ u: u + 4, k: 'rim' });
          if (fill) [6, 6.5, 7, 7.5].forEach(function (s, i) { ev.push({ u: u + s, k: 'snare', a: 0.6 + i * 0.12 }); });
        }
      });
      u0 += 64;
    });
    ev.sort(function (a, b) { return a.u - b.u; });
    EV[name] = { ev: ev, len: u0, errs: errs };
    return EV[name];
  }
  AU.events = buildEvents;
  AU.validateTracks = function () { var all = []; Object.keys(TRACKS).forEach(function (n) { all = all.concat(buildEvents(n).errs); }); return all; };
  // 共通のノイズ素材（毎回作らない）
  var NB = null;
  function noiseBuf() { var c = AU.ctx; if (!NB || NB.c !== c) { var b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; NB = { c: c, b: b }; } return NB.b; }
  function hit(w, dur, vol, type, freq, dest) {   // ノイズ打楽器（w＝音声時計の絶対時刻）
    var c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(); s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, w); g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(w); s.stop(w + dur + 0.02);
  }
  function tone2(freq, dur, type, vol, w, dest, slideTo) {   // 絶対時刻で鳴らす音
    var c = AU.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, w);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, w + dur);
    g.gain.setValueAtTime(0.0001, w); g.gain.linearRampToValueAtTime(vol, w + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    o.connect(g); g.connect(dest); o.start(w); o.stop(w + dur + 0.02);
    o.onended = function () { var i = AU.bgmNodes.indexOf(o); if (i >= 0) AU.bgmNodes.splice(i, 1); };
    (AU.bgmNodes = AU.bgmNodes || []).push(o);
  }
  // 出来事1つを、音声時計の時刻 w で鳴らす
  function playOne(T, e, w, beat, dest) {
    var d = (e.d || 1) * beat, a = e.a || 1;
    switch (e.k) {
      case 'lead':
        if (T.lead === 'soft') { tone2(e.f, d * 0.95, 'triangle', 0.26, w, dest); tone2(e.f * 2, d * 0.7, 'sine', 0.05, w, dest); }
        else { tone2(e.f, d * 0.92, 'square', 0.13, w, dest); tone2(e.f * 1.004, d * 0.92, 'triangle', 0.14, w, dest); }
        break;
      case 'bass': tone2(e.f, d * 0.9, 'triangle', 0.4, w, dest); break;
      case 'arp': tone2(e.f, d * 1.5, 'triangle', 0.11, w, dest); break;
      case 'stab': tone2(e.f, d * 0.8, 'square', 0.03, w, dest); break;
      case 'pad': tone2(e.f, d * 0.98, 'sine', 0.06, w, dest); break;
      case 'kick': tone2(170, 0.16, 'sine', 0.75, w, dest, 40); hit(w, 0.012, 0.25, 'lowpass', 2500, dest); break;
      case 'snare': tone2(210, 0.09, 'triangle', 0.22 * a, w, dest, 150); hit(w, 0.16, 0.5 * a, 'highpass', 1700, dest); break;
      case 'rim': tone2(900, 0.04, 'square', 0.06, w, dest); break;
      case 'hat': hit(w, e.a < 1 ? 0.03 : 0.05, 0.16 * a, 'highpass', 8000, dest); break;
    }
  }
  AU.playOne = playOne;
  // 音声ファイルのBGM（ホーム・大会）。<audio>でくり返し再生し、音量はbgmGainで調整する
  // 音声ファイルのBGM（タイトル・ホーム・大会の試合前・県予選決勝の試合前）。<audio>でくり返し再生し、音量はbgmGainで調整する
  //   一度流した要素は使い回さない（iPhoneでは、止めたあとに位置を最初へ戻しても反映されず、次に流したとき前の続きが数秒流れてから最初に飛ぶ）。
  //   流し終えた要素は捨てて、まだ一度も流していない新しい要素を、すぐ裏で用意しておく（切り替えた瞬間に、最初から流れる）
  AU.fileEls = {};
  function makeFileEl(scene) {
    var c = AU.ctx, el = new Audio((AU.blobUrls && AU.blobUrls[scene]) || BB.BGM_FILE[scene]); el.loop = true; el.preload = 'auto';   // 先に読み込んであれば、その手元のデータから（ネットワークを待たない）
    var src = c.createMediaElementSource(el), g = c.createGain(); g.gain.value = 0.5;
    src.connect(g); g.connect(AU.bgmGain);
    el._nodes = [src, g];
    return el;
  }
  function fileEl(scene) {
    var c = AU.ctx;
    if (AU.fileCtx !== c) { AU.fileEls = {}; AU.fileNext = {}; AU.fileCtx = c; }   // 音声を作り直したときは、要素も作り直す
    if (!AU.fileEls[scene]) AU.fileEls[scene] = makeFileEl(scene);
    return AU.fileEls[scene];
  }
  function retireFileEl(scene) {   // 流した要素を捨てて、新しい要素を用意する
    var el = AU.fileEls[scene]; if (!el) return;
    try { el.pause(); } catch (e) { }
    if (el._loopTimer) { clearInterval(el._loopTimer); el._loopTimer = null; }
    try { el._nodes.forEach(function (n) { n.disconnect(); }); } catch (e) { }
    try { el.removeAttribute('src'); el.load(); } catch (e) { }
    delete AU.fileEls[scene];
    var c = AU.ctx; setTimeout(function () { if (AU.ctx === c && AU.fileCtx === c && !AU.fileEls[scene]) AU.fileEls[scene] = makeFileEl(scene); }, 50);
  }
  // 曲のつなぎ目を無音なしにするため、<audio>のloopではなく、WebAudioのバッファをloopで流す（曲の頭と最後の無音は切り落とす）。
  //   デコードしたあとの音は大きい（1曲 約60MB）ので、使ったものを最大2曲だけ覚えておく
  AU.bufCache = {}; AU.bufOrder = [];
  // 曲のデータの先読み：次に流れそうな曲を、流す前にダウンロードして手元（メモリー）に持っておく。一度読めば、あとは待たずに流せる
  AU.bytes = {}; AU.blobUrls = {};
  function bytesOf(scene) {
    if (AU.bytes[scene]) return AU.bytes[scene];
    var uri = BB.BGM_FILE[scene];
    var pr = fetch(uri).then(function (r) { if (!r.ok) throw new Error('bgm ' + r.status); return r.arrayBuffer(); }).then(function (ab) {
      try { AU.blobUrls[scene] = URL.createObjectURL(new Blob([ab], { type: 'audio/mpeg' })); } catch (e) { }
      return ab;
    });
    AU.bytes[scene] = pr; pr.catch(function () { delete AU.bytes[scene]; });
    return pr;
  }
  // list＝先読みする曲（先頭ほど優先、1つずつ順に読む）。next＝次に流れる可能性が最も高い曲（すぐ流せるよう、デコードや要素の用意まで済ませておく）
  AU.plan = function (list, next) {
    if (!BB.BGM_FILE) return;
    var nexts = (next && !Array.isArray(next)) ? [next] : (next || []);   // 次に流れる可能性のある曲（複数可）。デコードや要素の用意まで済ませる
    var ok = function (sc) { return sc && BB.BGM_FILE[sc] && BB.BGM_FILE[sc].indexOf('data:') !== 0; };
    var chain = AU._planChain || Promise.resolve();
    (list || []).forEach(function (sc) {
      if (!ok(sc)) return;
      chain = chain.then(function () { return bytesOf(sc).catch(function () { }); });
    });
    AU._planChain = chain;
    AU.protect = nexts.concat([AU.scene]);   // デコード済みの曲を捨てるとき、これらは残す
    nexts.forEach(function (nx) {
      if (!ok(nx)) return;
      bytesOf(nx).then(function () {
        if (!AU.ctx || nx === AU.scene) return;
        if (IOS) fileEl(nx); else decodeScene(nx).catch(function () { });
      }).catch(function () { });
    });
  };
  function decodeScene(scene) {
    var c = AU.ctx; if (!c) return Promise.reject();
    if (AU.bufCtx !== c) { AU.bufCache = {}; AU.bufOrder = []; AU.bufCtx = c; }
    var hit = AU.bufCache[scene]; if (hit) return hit;
    var uri = BB.BGM_FILE[scene], getAb;   // 曲は別ファイル（相対パス）。埋め込み（data:）のときも読める
    if (uri.indexOf('data:') === 0) { var bin = atob(uri.slice(uri.indexOf(',') + 1)), ab0 = new ArrayBuffer(bin.length), u8 = new Uint8Array(ab0); for (var i0 = 0; i0 < bin.length; i0++) u8[i0] = bin.charCodeAt(i0); getAb = Promise.resolve(ab0); }
    else getAb = bytesOf(scene).then(function (ab) { return ab.slice(0); });   // 先読み済みのデータを写して使う（デコードで元のデータが消えるため）
    var pr = getAb.then(function (ab) { return new Promise(function (ok, ng) { c.decodeAudioData(ab, ok, ng); }); }).then(function (buf) {
      // 頭と最後の「無音・フェードの小さい音」を切り落とす：50ミリ秒ごとの音の大きさ（RMS）が、曲の平均の約1/6（−16dB）より小さい部分
      var sr = buf.sampleRate, n = buf.length, w = Math.max(1, Math.round(sr * 0.05)), nw = Math.floor(n / w), rms = [], ch, d, i, j, sum, tot = 0;
      for (i = 0; i < nw; i++) { sum = 0; for (ch = 0; ch < buf.numberOfChannels; ch++) { d = buf.getChannelData(ch); for (j = i * w; j < (i + 1) * w; j += 4) sum += d[j] * d[j]; } sum = Math.sqrt(sum / (w / 4 * buf.numberOfChannels)); rms.push(sum); tot += sum; }
      var th = (tot / Math.max(1, nw)) / 6, f0 = 0, l0 = nw - 1;
      while (f0 < nw - 1 && rms[f0] < th) f0++;
      while (l0 > f0 && rms[l0] < th) l0--;
      var first = f0 * w, last = Math.min(n - 1, (l0 + 1) * w - 1);
      return { buf: buf, ls: first / sr, le: (last + 1) / sr };
    });
    AU.bufCache[scene] = pr; AU.bufOrder.push(scene);
    var guardN = 0;   // 覚えておくのは最大3曲（いま流れている曲・次に流れそうな曲は捨てない）
    while (AU.bufOrder.length > 3 && guardN++ < 6) { var old = AU.bufOrder.shift(); if (old !== AU.scene && (AU.protect || []).indexOf(old) < 0) delete AU.bufCache[old]; else AU.bufOrder.push(old); }
    pr.catch(function () { delete AU.bufCache[scene]; });
    return pr;
  }
  AU.preloadFiles = function () { if (!AU.ctx || !BB.BGM_FILE) return; if (IOS) { if (AU.scene && BB.BGM_FILE[AU.scene]) fileEl(AU.scene); return; } if (AU.scene && BB.BGM_FILE[AU.scene]) decodeScene(AU.scene).catch(function () { }); };
  // iPhone・iPadでは、WebAudioのバッファをloopで流すと、画面を閉じたときなどに音声が途中で止められて「プー」と鳴ることがあるため、
  //   OSが管理する<audio>要素で流す（つなぎ目に、ごくわずかな間が空くことがある）。それ以外の端末はバッファで無音なしにつなぐ
  var IOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  AU.isIOS = IOS;
  // ---- iPhone：曲のつなぎ目を、要素を重ねて（クロスフェード）無音なしにつなぐ ----
  var XF = 0.1;   // 重ねる秒数（曲ごとに BB.BGM_LOOP の3つ目で変えられる）
  function xfOf(lp) { return lp[2] || XF; }
  AU.fileNext = {};
  function prepNext(scene, lp) {   // まだ一度も流していない次の要素を作り、くり返し区間の頭（の少し手前）に合わせておく
    var c = AU.ctx; if (!c || AU.fileCtx !== c) return;
    var old = AU.fileNext[scene]; if (old) { try { old.pause(); old._nodes.forEach(function (n) { n.disconnect(); }); old.removeAttribute('src'); old.load(); } catch (e) { } }
    var nx = makeFileEl(scene); nx._nodes[1].gain.value = 0; nx._ready = false; AU.fileNext[scene] = nx;
    var p0 = Math.max(0, lp[0] - xfOf(lp));
    function setPos() { try { nx.currentTime = p0; } catch (e) { } nx._ready = true; }
    if (nx.readyState >= 1) setPos(); else nx.addEventListener('loadedmetadata', setPos, { once: true });
  }
  function crossfade(scene, cur, nx, lp) {
    var xf = xfOf(lp), c = AU.ctx, t = c.currentTime, gc = cur._nodes[1].gain, gn = nx._nodes[1].gain;
    cur._xf = true; AU.fileNext[scene] = null;
    try {
      gc.cancelScheduledValues(t); gc.setValueAtTime(0.5, t); gc.linearRampToValueAtTime(0, t + xf);
      gn.cancelScheduledValues(t); gn.setValueAtTime(0, t); gn.linearRampToValueAtTime(0.5, t + xf);
    } catch (e) { }
    nx._used = true; AU.fileEls[scene] = nx;
    var pr; try { pr = nx.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { }
    setTimeout(function () {
      try { cur.pause(); } catch (e) { }
      try { cur._nodes.forEach(function (n) { n.disconnect(); }); } catch (e) { }
      try { cur.removeAttribute('src'); cur.load(); } catch (e) { }
      if (cur._loopTimer) { clearInterval(cur._loopTimer); cur._loopTimer = null; }
      if (AU.ctx === c && AU.fileEls[scene] === nx) {
        nx._loopTimer = setInterval(function () {
          if (AU.fileEls[scene] !== nx) { clearInterval(nx._loopTimer); nx._loopTimer = null; return; }
          if (nx.paused || nx._xf || nx.currentTime < lp[1] - xfOf(lp)) return;
          var n2 = AU.fileNext && AU.fileNext[scene];
          if (n2 && n2._ready && AU.ctx && AU.fileCtx === AU.ctx) crossfade(scene, nx, n2, lp);
          else if (nx.currentTime >= lp[1] - 0.04) { try { nx.currentTime = lp[0]; } catch (e) { } }
        }, 10);
        setTimeout(function () { if (AU.ctx === c && AU.fileEls[scene] === nx) prepNext(scene, lp); }, 500);
      } else { try { nx.pause(); } catch (e) { } }
    }, xf * 1000 + 80);
  }
  function playFile(scene) {
    if (IOS) {
      var el = fileEl(scene); el._used = true; try { var pr = el.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { }
      // <audio>のloopは、曲の最後の無音と、頭の無音・フェードの分だけ間が空き、つなぎ目で「ブチッ」と切れる。
      //   そこで、次の要素を（くり返し区間の頭へ）先に用意しておき、最後の0.1秒で、いまの要素を小さくしながら次の要素を大きくして重ねる（間もブチッという音もなくなる）。
      //   用意できていないときは、最後の手前で頭へ飛ばす／それも失敗したら元のloopでつなぐ
      var lp = BB.BGM_LOOP && BB.BGM_LOOP[scene];
      if (lp && !el._loopTimer) {
        prepNext(scene, lp);
        el._loopTimer = setInterval(function () {
          if (AU.fileEls[scene] !== el) { clearInterval(el._loopTimer); el._loopTimer = null; return; }
          if (el.paused || el._xf || el.currentTime < lp[1] - xfOf(lp)) return;
          var nx = AU.fileNext && AU.fileNext[scene];
          if (nx && nx._ready && AU.ctx && AU.fileCtx === AU.ctx) crossfade(scene, el, nx, lp);
          else if (el.currentTime >= lp[1] - 0.04) { try { el.currentTime = lp[0]; } catch (e) { } }
        }, 10);
      }
      return;
    }
    var c = AU.ctx, tok = AU.fileTok = (AU.fileTok || 0) + 1;
    decodeScene(scene).then(function (r) {
      if (AU.fileTok !== tok || AU.ctx !== c || AU.track !== 'file:' + scene) return;   // 待っている間に、別の曲に替わった
      var src = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.5;
      src.buffer = r.buf; src.loop = true; src.loopStart = r.ls; src.loopEnd = r.le;
      src.connect(g); g.connect(AU.bgmGain);
      src.start(0, r.ls);
      AU.fileSrc = { src: src, g: g };
    }).catch(function () { });
  }
  AU.playBgm = function (name) {
    if (name === 'main') name = 'home';
    AU.scene = name;
    var fileKey = BB.BGM_FILE && BB.BGM_FILE[name] ? 'file:' + name : null;
    if (!fileKey) { var sc = AU.SCENES.filter(function (x) { return x[0] === name; })[0]; name = sc ? sc[2][(AU.choice[name] || 1) - 1] : name; }
    if (!AU.ctx) return;
    if (fileKey) name = fileKey;
    if (AU.track === name) return;
    AU.stopBgm();
    AU.track = name;
    if (fileKey) { playFile(AU.scene); return; }
    if (!TRACKS[name]) return;
    var E = buildEvents(name), T = TRACKS[name], beat = 60 / T.bpm / 2, loopLen = E.len * beat;
    // 音の時刻は音声側の時計で決める。すこし先（1.2秒分）の出来事だけを予約していく（1周ぶんを一度に作ると、重くなって拍がずれる）
    var loopStart = AU.ctx.currentTime + 0.1, idx = 0;
    function schedule() {
      if (AU.track !== name || !AU.ctx) return;
      var horizon = AU.ctx.currentTime + 1.2;
      while (true) {
        var e = E.ev[idx], w = loopStart + e.u * beat;
        if (w > horizon) break;
        if (w >= AU.ctx.currentTime - 0.05) playOne(T, e, w, beat, AU.bgmGain);
        if (++idx >= E.ev.length) { idx = 0; loopStart += loopLen; }
      }
    }
    schedule();
    AU.bgmTimer = setInterval(schedule, 250);
  };
  // ブラウザやアプリを行き来したあと、音が戻らないことがある（スマホでは、バックグラウンドで音声が止められる。戻っても状態が「running」のまま実際は鳴らない、ということもある）：
  //   戻ってきたら、音声を作り直して（古いものは閉じる）曲も流し直す。作り直した直後は、最初に触れたときに再開される。さらに、1秒ごとに音声の時計が進んでいるかを見て、止まっていれば作り直す
  var hiddenAt = 0, wdLast = null, silenced = false;
  // 画面が見えなくなるとき（スマホを閉じる・アプリを離れる）：OSに音声を途中で止められると「プー」という音が鳴ることがある。
  //   そうなる前に、出力をつなぎ目から切り離し（すぐ無音）、曲と効果音をすべて止めて、音声そのものを閉じる。戻ってきたら作り直して曲を流し直す
  var silenceTimer = null, silencedAt = 0;
  function teardownAudio(c) {
    try { if (AU.master) { AU.master.disconnect(); } } catch (e) { }
    try { if (AU.bgmGain) AU.bgmGain.disconnect(); } catch (e) { }
    try { var t = AU.scene; AU.stopBgm(); AU.scene = t; } catch (e) { }
    try { Object.keys(AU.fileEls || {}).forEach(function (k) { try { AU.fileEls[k].pause(); } catch (e) { } }); } catch (e) { }
    try { c.onstatechange = null; c.close(); } catch (e) { }
    AU.ctx = null; AU.master = null; AU.bgmGain = null; AU.seGain = null; AU.bgmNodes = []; AU.fileEls = {}; AU.fileNext = {}; AU.fileCtx = null; AU.bufCache = {}; AU.bufOrder = []; AU.bufCtx = null;
  }
  // 音を急に切ると「プツッ」というノイズが出る。そこで、まず約0.05秒かけて音量を0まで下げ（今の聴こえ方はそのまま、ノイズだけ消える）、そのあとで曲と音声を止めて閉じる
  function silenceAudio() {
    var c = AU.ctx; if (!c || silenced) return;
    silenced = true;
    var t0 = c.currentTime;
    try { [AU.bgmGain, AU.seGain].forEach(function (g) { if (g) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(g.gain.value, t0); g.gain.linearRampToValueAtTime(0, t0 + 0.05); } }); } catch (e) { }
    if (c.state !== 'running') { teardownAudio(c); return; }
    silenceTimer = setTimeout(function () { silenceTimer = null; if (silenced && AU.ctx === c) teardownAudio(c); }, 90);
  }
  function wakeAudio() {
    if (!silenced) return false;
    silenced = false;
    if (silenceTimer) {   // 音量を下げている途中で戻ってきた：音声はまだ生きているので、音量を戻すだけ
      clearTimeout(silenceTimer); silenceTimer = null;
      try { var c = AU.ctx, t0 = c.currentTime; [AU.bgmGain, AU.seGain].forEach(function (g) { if (g) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(g.gain.value, t0); } }); AU.apply(); } catch (e) { }
      return true;
    }
    try { AU.init(); } catch (e) { } if (AU.ctx && AU.scene) AU.playBgm(AU.scene); return true;
  }
  function hardResetAudio() {
    var t = AU.scene, old = AU.ctx;
    AU.stopBgm();
    AU.ctx = null; AU.bgmNodes = []; AU.master = null; AU.bgmGain = null; AU.seGain = null;
    try { if (old) { old.onstatechange = null; old.close(); } } catch (e) { }
    AU.init();
    if (AU.ctx) { try { AU.ctx.onstatechange = function () { if (!document.hidden && AU.ctx && AU.ctx.state !== 'running') { try { AU.ctx.resume(); } catch (e) { } } }; } catch (e) { } }
    if (t && AU.ctx) AU.playBgm(t);
    wdLast = null;
  }
  AU.hardReset = hardResetAudio;
  function recoverAudio(force) {
    if (!AU.ctx) return;
    try { if (AU.ctx.state === 'closed') { hardResetAudio(); return; } AU.ctx.resume(); } catch (e) { }
    if (force === true) hardResetAudio();
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { hiddenAt = Date.now(); silenceAudio(); return; }
      if (wakeAudio()) return;   // 戻ってきたら、音声を作り直して曲を流し直す
      recoverAudio(Date.now() - hiddenAt > 400);   // しばらく離れていたら、音声を作り直す
    });
    // スマホを閉じる・アプリを離れるとき：音を先に止める（OSに音声を止められるとき、「プー」という音が鳴ることがあるため）
    window.addEventListener('pagehide', function () { silenceAudio(); });
    window.addEventListener('blur', function () { if (document.hidden) silenceAudio(); });
    document.addEventListener('freeze', function () { silenceAudio(); });
    window.addEventListener('pageshow', function () { wakeAudio(); });
    window.addEventListener('pageshow', function (e) { recoverAudio(!!(e && e.persisted)); });
    window.addEventListener('focus', function () { if (!document.hidden && wakeAudio()) return; recoverAudio(false); });   // アプリ版は、中断から戻ったとき focus だけが来る（visibilitychange は来ない）ので、ここでも音を戻す
    ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (silenced && !document.hidden) wakeAudio(); if (AU.ctx && AU.ctx.state !== 'running') { try { AU.ctx.resume(); } catch (e) { } } var fe = AU.track && AU.track.slice(0, 5) === 'file:' ? (AU.fileEls || {})[AU.track.slice(5)] : null; if (fe && fe.paused) { try { fe.play().catch(function () { }); } catch (e) { } } }, true); });   // 触れたときにも再開を試す（スマホは、触れたときでないと再開できないことがある）
    // 見張り：画面が見えていて曲が流れているのに、音声の時計が進んでいなければ、音声を作り直す
    setInterval(function () {
      if (silenced && !document.hidden && Date.now() - silencedAt > 1500) { wakeAudio(); wdLast = null; return; }   // 止めたまま、戻る合図（visibilitychange・focus）が来なかったときの保険
      if (document.hidden || !AU.ctx) { wdLast = null; return; }
      if (AU.ctx.state !== 'running') { try { AU.ctx.resume(); } catch (e) { } wdLast = null; return; }
      var now = performance.now(), ct = AU.ctx.currentTime;
      if (wdLast && AU.track && now - wdLast.n > 900 && ct - wdLast.c < 0.3) { hardResetAudio(); return; }
      wdLast = { n: now, c: ct };
    }, 1000);
  }
  // 曲を止めるときは、すでに予約してある音も止める（前の曲が重なって鳴り続けないように）
  AU.stopBgm = function () {
    if (AU.bgmTimer) clearInterval(AU.bgmTimer); AU.bgmTimer = null; AU.track = null;
    AU.fileTok = (AU.fileTok || 0) + 1; if (AU.fileSrc) { try { AU.fileSrc.src.onended = null; AU.fileSrc.src.stop(); AU.fileSrc.src.disconnect(); AU.fileSrc.g.disconnect(); } catch (e) { } AU.fileSrc = null; }
    Object.keys(AU.fileEls || {}).forEach(function (k) { var el = AU.fileEls[k]; if (el._used) retireFileEl(k); else { try { el.pause(); } catch (e) { } } });   // 止めたときに最初へ戻しておく（次に流すとき、前の続きが鳴らないように）
    (AU.bgmNodes || []).splice(0).forEach(function (o) { try { o.onended = null; o.stop(); o.disconnect(); } catch (e) { } });
  };
})(globalThis.BB = globalThis.BB || {});
