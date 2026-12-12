// ---------- 優勝画面（地方大会・全国大会・世界大会・宇宙大会）----------
//   絵はすべてこのファイルのSVG（手で描いた図形）。動きは GSAP（src/vendor/gsap.min.js）のタイムラインで付ける。
//   4画面とも同じ組み方（年度と学校 → 英字の肩書き → 大会名と「優勝」→ ひとこと → 主役の絵 → 決勝のスコア → タップの案内）。
//   絵の描き方もそろえる：平らな色の面と、細い線（1px前後）の飾り。ぼかしや光らせる効果、紙吹雪は使わない。
//   格の違い：地方＝夏の昼（青空と入道雲・ペナント）、全国＝夜の球場（深紅の大優勝旗）、世界＝紺と金（日の丸とトロフィー・月桂樹）、宇宙＝宇宙空間（白金のトロフィーと軌道）
(function (BB) {
  var NS = 'http://www.w3.org/2000/svg';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // 決まった並びの乱数（星の位置などを、毎回同じにする）
  function seeded(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function f1(v) { return Math.round(v * 10) / 10; }

  var KINDS = {
    pref: { en: 'PREFECTURAL CHAMPIONS', tn: '地方大会', line: '全国大会への切符をつかんだ！' },
    nat: { en: 'NATIONAL CHAMPIONS', tn: '全国大会', line: '日本一の夏になった！' },
    world: { en: 'WORLD CHAMPIONS', tn: '世界大会', line: '世界一の夏になった！' },
    space: { en: 'CHAMPIONS OF THE UNIVERSE', tn: '宇宙大会', line: '宇宙一の夏になった！' }
  };

  // ===== 空（360×640。上を基準に、はみ出た分は切る）：空の色・太陽・星・線刻だけ。文字の後ろに来ても読めるものだけを置く =====
  var BG = {};
  BG.pref = function () {
    var s = '<defs><linearGradient id="c2pSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d63c9"/><stop offset=".55" stop-color="#3f8fe3"/><stop offset="1" stop-color="#8cc6f2"/></linearGradient></defs>';
    s += '<rect width="360" height="640" fill="url(#c2pSky)"/>';
    s += '<g class="c2-sun"><circle cx="312" cy="46" r="16" fill="#fff7dc"/><circle cx="312" cy="46" r="24" fill="none" stroke="#fff7dc" stroke-opacity=".35" stroke-width="1"/><circle cx="312" cy="46" r="33" fill="none" stroke="#fff7dc" stroke-opacity=".18" stroke-width="1"/></g>';
    return s;
  };
  BG.nat = function () {
    var R = seeded(23), s = '<defs><linearGradient id="c2nSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1c"/><stop offset="1" stop-color="#1a2150"/></linearGradient></defs>';
    s += '<rect width="360" height="640" fill="url(#c2nSky)"/>';
    for (var i = 0; i < 26; i++) s += '<circle cx="' + f1(R() * 360) + '" cy="' + f1(R() * 260) + '" r="' + f1(0.4 + R() * 0.6) + '" fill="#ffffff" fill-opacity="' + f1(0.15 + R() * 0.3) + '"/>';
    return s;
  };
  BG.world = function () {
    var s = '<defs><radialGradient id="c2wSky" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#14306a"/><stop offset="1" stop-color="#060f2a"/></radialGradient></defs>';
    s += '<rect width="360" height="640" fill="url(#c2wSky)"/>';
    var cx = 180, cy = 330, r = 260;   // 地球儀の線刻（経線は少しずつ回る）
    s += '<g fill="none" stroke="#d9b04a" stroke-width="1"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" stroke-opacity=".24"/>';
    for (var p = -3; p <= 3; p++) { var yy = cy + p * r / 4, hw = Math.sqrt(Math.max(0, r * r - (yy - cy) * (yy - cy))); s += '<line x1="' + f1(cx - hw) + '" y1="' + yy + '" x2="' + f1(cx + hw) + '" y2="' + yy + '" stroke-opacity=".11"/>'; }
    for (var m = 0; m < 6; m++) s += '<ellipse class="c2-mer" data-ph="' + (m / 6) + '" cx="' + cx + '" cy="' + cy + '" rx="' + f1(r * Math.abs(Math.cos(m / 6 * Math.PI))) + '" ry="' + r + '" stroke-opacity=".13"/>';
    return s + '</g>';
  };
  BG.space = function () {
    var R = seeded(7), s = '<defs><radialGradient id="c2sSky" cx=".5" cy=".15" r=".95"><stop offset="0" stop-color="#1a1650"/><stop offset=".6" stop-color="#0a0a26"/><stop offset="1" stop-color="#04040f"/></radialGradient></defs>';
    s += '<rect width="360" height="640" fill="url(#c2sSky)"/>';
    for (var i = 0; i < 90; i++) { var big = R() < 0.12; s += '<circle' + (big ? ' class="c2-tw"' : '') + ' cx="' + f1(R() * 360) + '" cy="' + f1(R() * 640) + '" r="' + f1(big ? 1.1 + R() * 0.6 : 0.35 + R() * 0.6) + '" fill="#ffffff" fill-opacity="' + f1(big ? 0.9 : 0.25 + R() * 0.5) + '"/>'; }
    return s;
  };

  // ===== 舞台（主役の絵と同じ 300×240 の座標。地面の線は y=236）：主役の絵の後ろと下に、横と下へはみ出して描く（画面の大きさが変わっても、主役とずれない）=====
  var SCENE = {}, WIDE = 'x="-600" width="1500"';
  function stripes(y0, col) { var o = ''; for (var i = -16; i < 24; i += 2) o += '<polygon points="' + (i * 40) + ',' + y0 + ' ' + (i * 40 + 40) + ',' + y0 + ' ' + (i * 40 + 340) + ',' + (y0 + 500) + ' ' + (i * 40 + 300) + ',' + (y0 + 500) + '" fill="' + col + '"/>'; return o; }
  SCENE.pref = function () {
    function cloud(cx, by, sc, cls) {   // 入道雲：白い丸を重ねた形に、右下へ影の色の丸を重ねる（2つの色だけ）
      var parts = [[-70, -10, 34], [-38, -38, 40], [0, -62, 48], [42, -40, 40], [74, -12, 32], [-20, -100, 34], [22, -112, 30], [-4, -140, 26], [0, 0, 70]];
      var o = '<g class="' + cls + '"><g transform="translate(' + cx + ' ' + by + ') scale(' + sc + ')">';
      o += '<g fill="#ffffff">' + parts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join('') + '<rect x="-104" y="-6" width="208" height="40"/></g>';
      o += '<g fill="#d5e5f7">' + [[24, -30, 30], [56, -2, 26], [40, -96, 18], [-14, -20, 24], [8, -128, 14]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join('') + '</g>';
      return o + '</g></g>';
    }
    var s = cloud(-190, 232, 0.8, 'c2-cl3') + cloud(10, 232, 0.95, 'c2-cl1') + cloud(296, 234, 0.7, 'c2-cl2') + cloud(480, 232, 0.85, 'c2-cl4');
    s += '<rect x="330" y="150" width="3" height="80" fill="#f2d14b"/><rect x="-36" y="150" width="3" height="80" fill="#f2d14b"/>';   // ポール
    s += '<rect ' + WIDE + ' y="224" height="16" fill="#1f5e3a"/><rect ' + WIDE + ' y="224" height="2.5" fill="#f2d14b"/>';   // 外野フェンス
    s += '<rect ' + WIDE + ' y="240" height="1400" fill="#3c9a57"/>' + stripes(240, '#46a862');   // 芝生（刈り目の縞）
    return s;
  };
  SCENE.nat = function () {
    var R = seeded(23), s = '';
    function tower(x, y, dir) {   // 照明塔：光の帯（ごく薄い面）→ 柱 → 灯具（電球の並び）
      var o = '<polygon class="c2-beam" points="' + (x - 16) + ',' + (y + 22) + ' ' + (x + 16) + ',' + (y + 22) + ' ' + (150 + dir * 60) + ',300 ' + (150 - dir * 170) + ',300" fill="#fff3cf" fill-opacity=".05"/>';
      o += '<rect x="' + (x - 1.5) + '" y="' + (y + 22) + '" width="3" height="' + (160 - y) + '" fill="#0b1029"/>';
      o += '<rect x="' + (x - 19) + '" y="' + (y - 4) + '" width="38" height="27" rx="2" fill="#0b1029"/>';
      for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) o += '<circle class="c2-bulb" cx="' + (x - 13.5 + c * 9) + '" cy="' + (y + 3 + r * 8) + '" r="2.8" fill="#fff6dc"/>';
      return o;
    }
    s += tower(8, 20, 1) + tower(292, 20, -1);
    s += '<path d="M-600 170 Q150 110 900 170 L900 226 L-600 226 Z" fill="#11173a"/>';   // スタンド（観客は小さな点の明かり）
    for (var k = 0; k < 4; k++) s += '<path d="M-600 ' + (178 + k * 12) + ' Q150 ' + (120 + k * 12) + ' 900 ' + (178 + k * 12) + '" fill="none" stroke="#ffffff" stroke-opacity=".05" stroke-width="1"/>';
    for (var d = 0; d < 220; d++) { var dx = -300 + R() * 900, dy = 150 + R() * 72 + Math.abs(dx - 150) * 0.05; if (dy < 224) s += '<circle cx="' + f1(dx) + '" cy="' + f1(dy) + '" r="' + f1(0.6 + R() * 0.8) + '" fill="#ffffff" fill-opacity="' + f1(0.08 + R() * 0.22) + '"/>'; }
    s += '<rect ' + WIDE + ' y="226" height="14" fill="#0e3424"/><rect ' + WIDE + ' y="226" height="2" fill="#d9a93a"/>';   // 外野フェンス（上に金の線）
    s += '<rect ' + WIDE + ' y="240" height="1400" fill="#1d5434"/>' + stripes(240, '#215c39');
    return s;
  };
  SCENE.world = function () {
    var s = '<g class="c2-sunw"><circle cx="150" cy="126" r="98" fill="#c8102e"/>';   // 日の丸（トロフィーの後ろ）と、細い同心円
    for (var q = 0; q < 3; q++) s += '<circle cx="150" cy="126" r="' + (110 + q * 12) + '" fill="none" stroke="#d9b04a" stroke-opacity="' + (0.5 - q * 0.14) + '" stroke-width="1"/>';
    s += '</g>';
    s += '<rect ' + WIDE + ' y="236" height="1400" fill="#050b20"/><rect ' + WIDE + ' y="236" height="1.5" fill="#d9b04a" fill-opacity=".85"/><rect ' + WIDE + ' y="242" height="1" fill="#d9b04a" fill-opacity=".3"/>';   // 表彰台の段
    return s;
  };
  SCENE.space = function () {
    var R = seeded(9), s = '';
    s += '<g transform="translate(6 34) rotate(-18) scale(.8)"><ellipse cx="0" cy="0" rx="30" ry="7" fill="none" stroke="#d8c79c" stroke-opacity=".55" stroke-width="2"/><circle r="13" fill="#d9c08a"/><path d="M-13 0 A13 13 0 0 0 13 0 Z" fill="#b39760"/><path d="M-30 0 A30 7 0 0 0 30 0" fill="none" stroke="#e7d7ad" stroke-width="2"/></g>';   // 遠くの土星
    s += '<ellipse cx="150" cy="150" rx="250" ry="62" fill="none" stroke="#8b7bff" stroke-opacity=".25" stroke-width="1" transform="rotate(-12 150 150)"/>';   // 大きな軌道の線
    var cy = 252 + 760, r = 760;   // 地球のふち（大気の線と、夜の街の明かり）
    s += '<circle cx="150" cy="' + cy + '" r="' + r + '" fill="#0b1b46"/><circle cx="150" cy="' + cy + '" r="' + r + '" fill="none" stroke="#6fe3ff" stroke-opacity=".14" stroke-width="12"/><circle cx="150" cy="' + cy + '" r="' + r + '" fill="none" stroke="#8ff0ff" stroke-opacity=".9" stroke-width="1.6"/>';
    s += '<path d="M-400 330 Q150 236 700 330" fill="none" stroke="#2d4f9e" stroke-opacity=".5" stroke-width="18"/>';
    for (var c = 0; c < 70; c++) { var x = -250 + R() * 800, lim = cy - Math.sqrt(r * r - (x - 150) * (x - 150)); s += '<circle cx="' + f1(x) + '" cy="' + f1(lim + 10 + R() * 90) + '" r="' + f1(0.5 + R() * 0.7) + '" fill="#ffcf73" fill-opacity="' + f1(0.25 + R() * 0.45) + '"/>'; }
    return s;
  };

  // ===== 主役の絵（300×240）=====
  var EMB = {};
  // 地方大会：ペナント（旗竿つき）
  EMB.pref = function () {
    var A = 'M76 40 C132 46 196 70 262 92 C196 110 132 130 76 140 Z';
    var s = '<g class="c2-em">';
    s += '<ellipse cx="72" cy="246" rx="26" ry="4" fill="#0b3a1f" opacity=".35"/>';
    s += '<rect x="68" y="26" width="6" height="220" rx="2" fill="#0d2a5c"/><rect x="69" y="26" width="1.6" height="220" fill="#ffffff" opacity=".35"/>';
    s += '<circle cx="71" cy="22" r="7" fill="#f2c94c"/><circle cx="69" cy="20" r="2" fill="#fff6cf"/>';
    s += '<clipPath id="c2pClip"><path class="c2-flagpath" d="' + A + '"/></clipPath>';
    s += '<path class="c2-flagpath" d="' + A + '" fill="#123c8a"/>';
    s += '<g clip-path="url(#c2pClip)">';
    s += '<rect x="76" y="30" width="26" height="120" fill="#ffffff"/><rect x="102" y="30" width="4" height="120" fill="#d7372f"/>';
    s += '<g class="c2-folds"><rect x="-200" y="20" width="700" height="140" fill="url(#c2pFold)"/></g>';
    s += '</g>';
    s += '<defs><linearGradient id="c2pFold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="90" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".35" stop-color="#000" stop-opacity=".16"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>';
    s += '<g class="c2-ptext"><text x="168" y="101" text-anchor="middle" font-family="Dela Gothic One, Zen Kaku Gothic New, sans-serif" font-size="34" fill="#ffffff" letter-spacing="2">優勝</text>';
    s += '<text x="166" y="120" text-anchor="middle" font-family="Zen Kaku Gothic New, sans-serif" font-weight="900" font-size="9.5" fill="#f2c94c" letter-spacing="3">地方大会</text></g>';
    // ボール（旗竿のそば）
    s += '<g transform="translate(118 234)"><circle r="17" fill="#fbfbf7"/><path d="M-11 -12 Q-4 0 -11 12" fill="none" stroke="#d7372f" stroke-width="1.6" stroke-dasharray="2 2.2"/><path d="M11 -12 Q4 0 11 12" fill="none" stroke="#d7372f" stroke-width="1.6" stroke-dasharray="2 2.2"/><path d="M-17 0 A17 17 0 0 0 17 0" fill="#000" opacity=".06"/></g>';
    return s + '</g>';
  };
  // 全国大会：深紅の大優勝旗（黒うるしの竿・金の穂先・房）
  EMB.nat = function () {
    var A = 'M70 40 C120 34 186 46 252 38 L254 196 C188 204 120 192 70 200 Z';
    var s = '<g class="c2-em">';
    s += '<defs><linearGradient id="c2nFold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="96" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".4" stop-color="#000" stop-opacity=".26"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset=".82" stop-color="#ffd9a0" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>';
    // 竿（黒うるし・金の帯）と穂先
    s += '<rect x="58" y="22" width="8" height="216" rx="2" fill="#141218"/><rect x="59.5" y="22" width="1.6" height="216" fill="#ffffff" opacity=".22"/>';
    for (var b = 0; b < 3; b++) s += '<rect x="56.5" y="' + (60 + b * 64) + '" width="11" height="4" fill="#d9a93a"/>';
    s += '<path d="M62 2 L69 18 L62 26 L55 18 Z" fill="#e6b84a"/><path d="M62 2 L62 26 L55 18 Z" fill="#a77a1e"/><rect x="56" y="24" width="12" height="5" rx="1" fill="#d9a93a"/>';
    // 布
    s += '<clipPath id="c2nClip"><path class="c2-flagpath" d="' + A + '"/></clipPath>';
    s += '<path class="c2-flagpath" d="' + A + '" fill="#9a1225"/>';
    s += '<g clip-path="url(#c2nClip)">';
    s += '<rect x="82" y="52" width="160" height="136" fill="none" stroke="#d9a93a" stroke-width="2"/><rect x="88" y="58" width="148" height="124" fill="none" stroke="#d9a93a" stroke-width=".8"/>';
    s += '<text x="162" y="94" text-anchor="middle" font-family="Zen Kaku Gothic New, sans-serif" font-weight="900" font-size="11" fill="#e9c15a" letter-spacing="6">全国大会</text>';
    s += '<text x="162" y="152" text-anchor="middle" font-family="Dela Gothic One, Zen Kaku Gothic New, sans-serif" font-size="50" fill="#e9c15a" stroke="#5c0712" stroke-width="2" paint-order="stroke" letter-spacing="2">優勝</text>';
    s += '<g class="c2-folds"><rect x="-200" y="20" width="700" height="200" fill="url(#c2nFold)"/></g>';
    s += '</g>';
    // 金の房（下と先の辺）
    s += '<path class="c2-fr1" d="M70 202 C120 194 188 206 254 198" fill="none" stroke="#d9a93a" stroke-width="9" stroke-dasharray="1.4 1.6"/>';
    s += '<path class="c2-fr2" d="M257 38 L259 198" fill="none" stroke="#d9a93a" stroke-width="7" stroke-dasharray="1.4 1.6"/>';
    // 竿の上から下がる、房のついた紐
    s += '<path d="M57 30 C40 60 42 104 46 128" fill="none" stroke="#d9a93a" stroke-width="2"/><path d="M57 30 C30 66 30 118 34 146" fill="none" stroke="#c4922c" stroke-width="2"/>';
    s += '<g fill="#d9a93a"><circle cx="46" cy="130" r="4"/><path d="M42 132 L50 132 L52 154 L40 154 Z"/><circle cx="34" cy="148" r="4"/><path d="M30 150 L38 150 L40 172 L28 172 Z"/></g>';
    s += '<g stroke="#8a6416" stroke-width=".7">' + [43, 46, 49].map(function (x) { return '<line x1="' + x + '" y1="136" x2="' + x + '" y2="153"/>'; }).join('') + [31, 34, 37].map(function (x) { return '<line x1="' + x + '" y1="154" x2="' + x + '" y2="171"/>'; }).join('') + '</g>';
    return s + '</g>';
  };
  // 月桂樹の枝（2次ベジェに沿って葉を並べる）
  function laurel(side, col, col2) {
    var p0 = [150 + side * 18, 230], p1 = [150 + side * 128, 214], p2 = [150 + side * 92, 70], o = '';
    function at(t) { var u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; }
    o += '<path d="M' + p0 + ' Q' + p1 + ' ' + p2 + '" fill="none" stroke="' + col2 + '" stroke-width="1.6"/>';
    for (var i = 1; i <= 11; i++) {
      var t = i / 12, a = at(t), b = at(t + 0.01), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      [-1, 1].forEach(function (k) { o += '<ellipse cx="0" cy="-7" rx="3.4" ry="8" fill="' + (k * side > 0 ? col : col2) + '" transform="translate(' + f1(a[0]) + ' ' + f1(a[1]) + ') rotate(' + f1(ang + 90 + k * 52) + ')"/>'; });
    }
    return o;
  }
  // 世界大会：金のトロフィー（線刻の地球）と月桂樹
  EMB.world = function () {
    var bowl = 'M94 64 L206 64 C206 112 184 142 150 150 C116 142 94 112 94 64 Z';
    var s = '<g class="c2-em">';
    s += '<g class="c2-laurel">' + laurel(-1, '#e2b84d', '#a97f22') + laurel(1, '#e2b84d', '#a97f22') + '</g>';
    s += '<clipPath id="c2wClip"><path d="' + bowl + '"/><rect x="138" y="146" width="24" height="56"/><rect x="104" y="198" width="92" height="12"/></clipPath>';
    // 取っ手
    s += '<path d="M98 78 C66 78 64 124 116 128" fill="none" stroke="#a97f22" stroke-width="9" stroke-linecap="round"/><path d="M98 78 C70 80 70 120 116 124" fill="none" stroke="#e2b84d" stroke-width="5" stroke-linecap="round"/>';
    s += '<path d="M202 78 C234 78 236 124 184 128" fill="none" stroke="#a97f22" stroke-width="9" stroke-linecap="round"/><path d="M202 78 C230 80 230 120 184 124" fill="none" stroke="#c99a2e" stroke-width="5" stroke-linecap="round"/>';
    // 杯（左が明るく、右が暗い。平らな3色）
    s += '<path d="' + bowl + '" fill="#d6a838"/>';
    s += '<path d="M150 64 L206 64 C206 112 184 142 150 150 Z" fill="#a97f22"/>';
    s += '<path d="M108 70 C108 104 118 126 134 138 C122 122 116 100 116 70 Z" fill="#f6dc8a"/>';
    s += '<ellipse cx="150" cy="64" rx="56" ry="8" fill="#f1d27a"/><ellipse cx="150" cy="65" rx="49" ry="5" fill="#7a5a14"/>';
    // 杯の地球（線刻）
    s += '<g fill="none" stroke="#7a5a14" stroke-width="1.1"><circle cx="150" cy="104" r="19"/><ellipse cx="150" cy="104" rx="8" ry="19"/><line x1="131" y1="104" x2="169" y2="104"/><path d="M134 94 Q150 98 166 94 M134 114 Q150 110 166 114"/></g>';
    // 脚と台
    s += '<path d="M141 148 L159 148 L156 176 L144 176 Z" fill="#c99a2e"/><path d="M150 148 L159 148 L156 176 L150 176 Z" fill="#a97f22"/>';
    s += '<ellipse cx="150" cy="178" rx="16" ry="5" fill="#e2b84d"/><path d="M128 198 C132 186 168 186 172 198 Z" fill="#d6a838"/><path d="M150 186 C160 186 170 190 172 198 L150 198 Z" fill="#a97f22"/>';
    s += '<rect x="104" y="198" width="92" height="8" fill="#e2b84d"/><rect x="150" y="198" width="46" height="8" fill="#c99a2e"/>';
    s += '<rect x="110" y="206" width="80" height="24" fill="#3a2414"/><rect x="150" y="206" width="40" height="24" fill="#2c1b0f"/><rect x="132" y="212" width="36" height="11" fill="#e2b84d"/><rect x="104" y="230" width="92" height="4" fill="#c99a2e"/>';
    // 光が1本すっと通る
    s += '<g clip-path="url(#c2wClip)"><rect class="c2-shine" x="-40" y="40" width="16" height="200" fill="#fffbe6" opacity=".55" transform="skewX(-20)"/></g>';
    return s + '</g>';
  };
  // 宇宙大会：白金の多面体のトロフィー、上にボール、まわりに軌道
  EMB.space = function () {
    var s = '<g class="c2-em">';
    var ring = function (half) { return '<path d="' + (half ? 'M96 64 A54 13 0 0 0 204 64' : 'M96 64 A54 13 0 0 1 204 64') + '" fill="none" stroke="#8ff0ff" stroke-width="1.6" stroke-opacity="' + (half ? 0.95 : 0.4) + '" transform="rotate(-14 150 64)"/>'; };
    s += '<g class="c2-ringback">' + ring(false) + '<path d="M78 64 A72 20 0 0 1 222 64" fill="none" stroke="#b6a8ff" stroke-width="1" stroke-opacity=".35" transform="rotate(10 150 64)"/></g>';
    s += '<g class="c2-dotback"></g>';
    // 台（六角柱）
    s += '<polygon points="106,206 194,206 206,216 194,234 106,234 94,216" fill="#9aa3c4"/><polygon points="106,206 194,206 206,216 94,216" fill="#e9edf8"/><polygon points="150,216 206,216 194,234 150,234" fill="#7a83a8"/>';
    s += '<line x1="94" y1="216" x2="206" y2="216" stroke="#8ff0ff" stroke-width=".8" stroke-opacity=".8"/>';
    // 脚
    s += '<polygon points="140,150 160,150 166,206 134,206" fill="#c9cfe3"/><polygon points="150,150 160,150 166,206 150,206" fill="#8f98bd"/>';
    s += '<polygon points="128,196 172,196 178,206 122,206" fill="#e9edf8"/>';
    // 杯（縦の面ごとに明るさを変える）
    var top = [98, 124, 150, 176, 202], bot = [112, 131, 150, 169, 188], tone = ['#f4f6fc', '#dde2f1', '#b9c0da', '#8e97bb'];
    for (var i = 0; i < 4; i++) s += '<polygon points="' + top[i] + ',92 ' + top[i + 1] + ',92 ' + bot[i + 1] + ',138 ' + bot[i] + ',138" fill="' + tone[i] + '"/>';
    s += '<polygon points="112,138 188,138 150,156" fill="#7a83a8"/><polygon points="112,138 150,138 150,156" fill="#aab3cf"/>';
    s += '<polygon points="98,92 202,92 196,86 104,86" fill="#ffffff"/>';
    s += '<g stroke="#8ff0ff" stroke-width=".8" stroke-opacity=".75">' + [1, 2, 3].map(function (k) { return '<line x1="' + top[k] + '" y1="92" x2="' + bot[k] + '" y2="138"/>'; }).join('') + '<line x1="98" y1="92" x2="202" y2="92"/></g>';
    s += '<polygon class="c2-glint" points="118,96 124,96 129,132 124,132" fill="#ffffff" opacity=".8"/>';
    // 首とボール
    s += '<polygon points="142,86 158,86 154,80 146,80" fill="#c9cfe3"/>';
    s += '<circle cx="150" cy="60" r="21" fill="#f4f6fc"/><path d="M150 39 A21 21 0 0 1 150 81 A21 21 0 0 0 150 39 Z" fill="#c9cfe3"/><path d="M129 60 A21 21 0 0 0 171 60 A21 12 0 0 1 129 60 Z" fill="#000" opacity=".06"/>';
    s += '<path d="M137 44 Q146 60 137 76" fill="none" stroke="#d24a5a" stroke-width="1.4" stroke-dasharray="1.8 2"/><path d="M163 44 Q154 60 163 76" fill="none" stroke="#d24a5a" stroke-width="1.4" stroke-dasharray="1.8 2"/>';
    s += '<g class="c2-ringfront">' + ring(true) + '</g>';
    s += '<g class="c2-dotfront"><circle class="c2-sat" r="3" fill="#ffffff" cx="204" cy="64"/></g>';
    return s + '</g>';
  };

  // 画面のHTML。p＝{ kind, res }、S＝セーブの状態
  BB.champHtml = function (p, S) {
    var kd = p && KINDS[p.kind] ? p.kind : 'pref', K = KINDS[kd], rec = p && p.res && p.res.rec;
    var team = kd === 'space' ? '地球' : kd === 'world' ? '日本' : S.school;
    var eyebrow = S.year + '年度　' + (kd === 'space' ? '地球代表　' + esc(S.school) : kd === 'world' ? '日本代表　' + esc(S.school) : esc(S.school));
    var score = rec ? '<div class="c2-score"><div class="c2-sl">' + esc(rec.label || '') + '</div><div class="c2-sr"><span class="c2-t c2-us">' + esc(team) + '</span><b>' + rec.us + '</b><i>-</i><b>' + rec.them + '</b><span class="c2-t">' + esc(rec.opp || '') + '</span></div></div>' : '';
    return '<div class="champ2 c2-' + kd + '" data-act="champ-next" role="button" aria-label="' + K.tn + '優勝。タップで試合結果へ">' +
      '<svg class="c2-bg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + BG[kd]() + '</svg>' +
      '<div class="c2-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<div class="c2-in">' +
      '<div class="c2-eyebrow"><span class="c2-rule"></span><span class="c2-eb">' + eyebrow + '</span><span class="c2-rule"></span></div>' +
      '<div class="c2-en">' + K.en + '</div>' +
      '<h2 class="c2-title"><span class="c2-tn">' + K.tn + '</span><span class="c2-win">優勝</span></h2>' +
      '<div class="c2-line">' + K.line + '</div>' +
      '<svg class="c2-emb" viewBox="0 0 300 240" aria-hidden="true"><g class="c2-scene">' + SCENE[kd]() + '</g>' + EMB[kd]() + '</svg>' +
      score +
      '<div class="c2-tap">タップで試合結果へ<span class="c2-chev" aria-hidden="true"></span></div>' +
      '</div></div>';
  };

  // 動き。画面から外れたら、ループを止める
  var live = null;
  BB.champMount = function (root, kind) {
    if (live) { try { live.revert(); } catch (e) { } live = null; }
    if (!root) return;
    var G = window.gsap, reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
    if (!G || reduce) { root.classList.add('c2-static'); return; }
    var q = function (sel) { return root.querySelectorAll(sel); };
    live = G.context(function () {
      var tl = G.timeline({ defaults: { ease: 'power3.out' } });
      tl.from(root.querySelector('.c2-bg'), { opacity: 0, duration: 0.6, ease: 'none' })
        .from(q('.c2-frame'), { opacity: 0, scale: 1.03, duration: 0.7 }, 0.1)
        .from(q('.c2-scene'), { opacity: 0, y: 12, duration: 0.8 }, 0.1)
        .from(q('.c2-em'), { opacity: 0, y: 26, scale: 0.86, transformOrigin: '50% 100%', duration: 0.9, ease: 'back.out(1.5)' }, 0.25)
        .from(q('.c2-eyebrow, .c2-en'), { opacity: 0, y: -8, duration: 0.6, stagger: 0.08 }, 0.35)
        .from(q('.c2-tn'), { opacity: 0, y: 10, letterSpacing: '0.6em', duration: 0.7 }, 0.5)
        .from(q('.c2-win'), { opacity: 0, scale: 1.35, duration: 0.55, ease: 'power4.out' }, 0.62)
        .from(q('.c2-line'), { opacity: 0, y: 8, duration: 0.6 }, 0.95)
        .from(q('.c2-score'), { opacity: 0, y: 14, duration: 0.6 }, 1.1)
        .from(q('.c2-tap'), { opacity: 0, duration: 0.5, ease: 'none' }, 1.5)
        .fromTo(q('.c2-win'), { '--c2-shine': '-30%' }, { '--c2-shine': '130%', duration: 1.1, ease: 'power2.inOut' }, 1.0);
      G.to(q('.c2-tap'), { opacity: 0.45, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 2.1 });
      G.to(q('.c2-win'), { '--c2-shine': '130%', startAt: { '--c2-shine': '-30%' }, duration: 1.2, ease: 'power2.inOut', repeat: -1, repeatDelay: 4.2, delay: 5.2 });
      // 旗：布のふちの形を少しずつ変え、しわの陰を横へ流す
      var FL = {
        pref: ['M76 40 C132 46 196 70 262 92 C196 110 132 130 76 140 Z', 'M76 40 C134 36 196 78 258 98 C198 112 134 122 76 140 Z'],
        nat: ['M70 40 C120 34 186 46 252 38 L254 196 C188 204 120 192 70 200 Z', 'M70 40 C120 46 186 32 250 44 L252 202 C188 192 120 206 70 200 Z']
      }[kind];
      if (FL) {
        G.fromTo(q('.c2-flagpath'), { attr: { d: FL[0] } }, { attr: { d: FL[1] }, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        G.fromTo(q('.c2-folds'), { x: 0 }, { x: kind === 'nat' ? 96 : 90, duration: 1.8, repeat: -1, ease: 'none' });
      }
      if (kind === 'pref') {
        G.to(q('.c2-ptext'), { y: 3, rotation: 1.2, transformOrigin: '50% 50%', duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        G.to(q('.c2-cl1'), { x: '+=8', duration: 7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        G.to(q('.c2-cl2, .c2-cl4'), { x: '-=6', duration: 6, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        G.to(q('.c2-cl3'), { x: '+=6', duration: 8, repeat: -1, yoyo: true, ease: 'sine.inOut' });
      }
      if (kind === 'nat') {
        G.to(q('.c2-fr1'), { attr: { d: 'M70 202 C120 206 188 192 252 204' }, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        G.to(q('.c2-fr2'), { attr: { d: 'M255 44 L257 204' }, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        q('.c2-bulb').forEach(function (b, i) { G.to(b, { opacity: 0.55, duration: 0.18, repeat: -1, yoyo: true, repeatDelay: 2 + (i * 1.37) % 4, delay: (i * 0.61) % 3 }); });
        G.to(q('.c2-beam'), { opacity: 0.6, duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: 1.3 });
      }
      if (kind === 'world') {
        var mer = q('.c2-mer'), st = { t: 0 };
        G.to(st, { t: 1, duration: 24, repeat: -1, ease: 'none', onUpdate: function () { mer.forEach(function (e) { var ph = (+e.getAttribute('data-ph') + st.t / 6) % 1; e.setAttribute('rx', Math.abs(Math.cos(ph * Math.PI)) * 250); }); } });
        G.fromTo(q('.c2-shine'), { x: -40 }, { x: 330, duration: 1.1, ease: 'power2.inOut', delay: 1.2, repeat: -1, repeatDelay: 4.4 });
      }
      if (kind === 'space') {
        q('.c2-tw').forEach(function (e, i) { G.to(e, { opacity: 0.2, duration: 1.2 + (i % 4) * 0.4, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: i * 0.3 }); });
        G.fromTo(q('.c2-glint'), { opacity: 0 }, { opacity: 0.85, duration: 0.5, repeat: -1, yoyo: true, repeatDelay: 2.6, delay: 1.4 });
        // 衛星（白い点）：軌道を回る。手前の半周はボールの前、奥の半周はボールの後ろに描く
        var sat = root.querySelector('.c2-sat'), fr = root.querySelector('.c2-dotfront'), bk = root.querySelector('.c2-dotback'), o = { a: 0 };
        var rot = -14 * Math.PI / 180, cs = Math.cos(rot), sn = Math.sin(rot);
        G.to(o, { a: Math.PI * 2, duration: 5.5, repeat: -1, ease: 'none', onUpdate: function () {
          var x = 54 * Math.cos(o.a), y = 13 * Math.sin(o.a), front = Math.sin(o.a) > 0;
          sat.setAttribute('cx', 150 + x * cs - y * sn); sat.setAttribute('cy', 64 + x * sn + y * cs);
          var par = front ? fr : bk; if (sat.parentNode !== par) par.appendChild(sat);
        } });
      }
    }, root);
    // 画面が変わったら止める（要素が外れたかを、ときどき確かめる）
    var chk = setInterval(function () { if (!root.isConnected) { clearInterval(chk); if (live) { try { live.revert(); } catch (e) { } live = null; } } }, 1000);
  };

  // ===== 出場決定の案内（全国優勝→世界大会、世界優勝→宇宙大会）。優勝画面と同じ組み方・同じ絵の描き方 =====
  var ADV = {
    world: { from: '全国大会 優勝', en: 'ROAD TO THE WORLD', tn: '世界大会', text: '<b>{S}</b>が、<wbr>世界大会に出場することになりました。<br>日本代表として、<wbr>世界の強豪に挑みます。', chips: ['日本代表', '8チームのトーナメント', '世界一をめざせ'], act: 'go-world', btn: '世界大会へ' },
    space: { from: '世界大会 優勝', en: 'ROAD TO THE COSMOS', tn: '宇宙大会', text: '<b>{S}</b>が、<wbr>宇宙大会に出場することになりました。<br>地球代表として、<wbr>太陽系の惑星の強豪に挑みます。', chips: ['地球代表', '8チームのトーナメント', '宇宙一をめざせ'], act: 'go-space', btn: '宇宙大会へ' }
  };
  var ADV_EMB = {
    // 線刻の地球儀。日本の位置に赤い印
    world: function () {
      var o = '<g class="c2-em"><circle cx="150" cy="120" r="96" fill="#0b1f4d"/><circle cx="150" cy="120" r="96" fill="none" stroke="#e2b84d" stroke-width="2"/>';
      o += '<g fill="none" stroke="#e2b84d" stroke-width="1" stroke-opacity=".6">';
      for (var p = -2; p <= 2; p++) { var y = 120 + p * 32, hw = Math.sqrt(96 * 96 - (y - 120) * (y - 120)); o += '<line x1="' + f1(150 - hw) + '" y1="' + y + '" x2="' + f1(150 + hw) + '" y2="' + y + '"/>'; }
      for (var m = 0; m < 6; m++) o += '<ellipse class="c2-mer2" data-ph="' + (m / 6) + '" cx="150" cy="120" rx="' + f1(96 * Math.abs(Math.cos(m / 6 * Math.PI))) + '" ry="96"/>';
      o += '</g><path d="M54 120 A96 96 0 0 0 246 120 A96 30 0 0 1 54 120 Z" fill="#000" opacity=".18"/>';
      o += '<g class="c2-jp"><circle cx="196" cy="92" r="11" fill="none" stroke="#c8102e" stroke-width="1.5" opacity=".7"/><circle cx="196" cy="92" r="5" fill="#c8102e"/></g>';
      o += '<ellipse cx="150" cy="120" rx="128" ry="26" fill="none" stroke="#e2b84d" stroke-opacity=".45" stroke-width="1" transform="rotate(-10 150 120)"/>';
      return o + '</g>';
    },
    // 太陽系：金の太陽と、惑星の軌道
    space: function () {
      var o = '<g class="c2-em"><g fill="none" stroke="#8ff0ff" stroke-width="1">';
      var orb = [[46, 12, 0.55], [74, 19, 0.45], [104, 27, 0.35], [134, 35, 0.25]];
      orb.forEach(function (r) { o += '<ellipse cx="150" cy="120" rx="' + r[0] + '" ry="' + r[1] + '" stroke-opacity="' + r[2] + '"/>'; });
      o += '</g><circle cx="150" cy="120" r="22" fill="#f2c94c"/><circle cx="150" cy="120" r="30" fill="none" stroke="#f2c94c" stroke-opacity=".35"/><path d="M128 120 A22 22 0 0 0 172 120 A22 10 0 0 1 128 120 Z" fill="#c9961f"/>';
      var pl = [[0, '#b9c0da', 3.5], [1, '#6fb4e6', 5], [2, '#e07a5f', 4.5], [3, '#d9c08a', 7]];
      pl.forEach(function (q) { o += '<circle class="c2-pl" data-r="' + orb[q[0]][0] + '" data-ry="' + orb[q[0]][1] + '" data-s="' + (q[0] * 1.7 + 0.6) + '" r="' + q[2] + '" fill="' + q[1] + '" cx="' + (150 + orb[q[0]][0]) + '" cy="120"/>'; });
      return o + '</g>';
    }
  };
  BB.advHtml = function (kind, S) {
    var A = ADV[kind] || ADV.world;
    return '<div class="champ2 c2-adv c2-' + kind + '">' +
      '<svg class="c2-bg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + BG[kind]() + '</svg>' +
      '<div class="c2-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<div class="c2-in">' +
      '<div class="c2-eyebrow"><span class="c2-rule"></span><span class="c2-eb">' + S.year + '年度　' + A.from + '</span><span class="c2-rule"></span></div>' +
      '<div class="c2-en">' + A.en + '</div>' +
      '<h2 class="c2-title"><span class="c2-tn">' + A.tn + '</span><span class="c2-win c2-win4" data-t="出場決定">出場決定</span></h2>' +
      '<svg class="c2-emb" viewBox="0 0 300 240" aria-hidden="true">' + ADV_EMB[kind]() + '</svg>' +
      '<p class="c2-text">' + A.text.replace('{S}', esc(S.school)) + '</p>' +
      '<div class="c2-chips">' + A.chips.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>' +
      '<button class="c2-btn" data-act="' + A.act + '">' + A.btn + '<span class="c2-chev" aria-hidden="true"></span></button>' +
      '</div></div>';
  };
  BB.advMount = function (root, kind) {
    if (live) { try { live.revert(); } catch (e) { } live = null; }
    if (!root) return;
    var G = window.gsap, reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
    if (!G || reduce) { root.classList.add('c2-static'); return; }
    var q = function (sel) { return root.querySelectorAll(sel); };
    live = G.context(function () {
      G.timeline({ defaults: { ease: 'power3.out' } })
        .from(root.querySelector('.c2-bg'), { opacity: 0, duration: 0.6, ease: 'none' })
        .from(q('.c2-frame'), { opacity: 0, scale: 1.03, duration: 0.7 }, 0.1)
        .from(q('.c2-eyebrow, .c2-en'), { opacity: 0, y: -8, duration: 0.6, stagger: 0.08 }, 0.25)
        .from(q('.c2-tn'), { opacity: 0, y: 10, letterSpacing: '0.6em', duration: 0.7 }, 0.4)
        .from(q('.c2-win'), { opacity: 0, scale: 1.3, duration: 0.55, ease: 'power4.out' }, 0.52)
        .from(q('.c2-em'), { opacity: 0, scale: 0.85, transformOrigin: '50% 50%', duration: 0.9, ease: 'back.out(1.4)' }, 0.7)
        .from(q('.c2-text, .c2-chips'), { opacity: 0, y: 8, duration: 0.6, stagger: 0.1 }, 1.0)
        .from(q('.c2-btn'), { opacity: 0, y: 12, duration: 0.6 }, 1.25)
        .fromTo(q('.c2-win'), { '--c2-shine': '-30%' }, { '--c2-shine': '130%', duration: 1.1, ease: 'power2.inOut' }, 1.0);
      var bgm = q('.c2-mer'), em = q('.c2-mer2'), st = { t: 0 };
      G.to(st, { t: 1, duration: 24, repeat: -1, ease: 'none', onUpdate: function () {
        bgm.forEach(function (e) { var ph = (+e.getAttribute('data-ph') + st.t / 6) % 1; e.setAttribute('rx', Math.abs(Math.cos(ph * Math.PI)) * 260); });
        em.forEach(function (e) { var ph = (+e.getAttribute('data-ph') + st.t) % 1; e.setAttribute('rx', Math.abs(Math.cos(ph * Math.PI)) * 96); });
      } });
      if (kind === 'world') G.to(q('.c2-jp circle:first-child'), { attr: { r: 16 }, opacity: 0, duration: 1.4, repeat: -1, ease: 'power1.out' });
      if (kind === 'space') {
        q('.c2-tw').forEach(function (e, i) { G.to(e, { opacity: 0.2, duration: 1.2 + (i % 4) * 0.4, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: i * 0.3 }); });
        var pls = q('.c2-pl'), o = { t: 0 }, rot = -10 * Math.PI / 180;
        G.to(o, { t: 1000, duration: 1000, repeat: -1, ease: 'none', onUpdate: function () {
          pls.forEach(function (e) { var a = o.t / (+e.getAttribute('data-s') + 2) * 1.6, rx = +e.getAttribute('data-r'), ry = +e.getAttribute('data-ry'); e.setAttribute('cx', 150 + rx * Math.cos(a)); e.setAttribute('cy', 120 + ry * Math.sin(a)); });
        } });
      }
    }, root);
    var chk = setInterval(function () { if (!root.isConnected) { clearInterval(chk); if (live) { try { live.revert(); } catch (e) { } live = null; } } }, 1000);
  };
})(globalThis.BB = globalThis.BB || {});
