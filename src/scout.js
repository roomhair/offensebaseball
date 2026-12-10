/* 世代No.1投手の選出・対戦相手の紹介文 */
(function (BB) {
  'use strict';
  var clamp = BB.clamp, chance = BB.chance, pick = BB.pick;

  // ---------- 世代No.1右腕・左腕 ----------
  BB.makeAces = function (S) {
    var used = {}; used[S.school] = 1;
    var cands = [];
    for (var i = 0; i < 40; i++) {
      var str = clamp(Math.round(57 + BB.gauss() * 5), 46, 70);
      var pref = chance(0.12) ? S.pref : pick(BB.PREFS), school = BB.schoolName(used, { pref: pref, strong: true });
      var p = BB.genPlayer({ grade: chance(0.25) ? 2 : 3, pos: '投', base: str + 6, spread: 8, year: S.year, school: school, used: {} });
      p.throws = chance(0.32) ? 'L' : 'R';
      if (p.throws === 'L' && p.bats === '右') p.bats = '左';
      cands.push({ p: p, school: school, pref: pref, str: str });
    }
    S.players.forEach(function (p) { delete p.title; });
    S.players.filter(function (p) { return p.pos === '投'; }).forEach(function (p) { cands.push({ p: p, school: S.school, pref: S.pref, str: 0, ours: true }); });
    function score(c) { return BB.pitcherTotal(BB.pitOf(c.p)) + (c.p.grade - 3) * 1.5; }   // 球速・制球・スタミナ・変化球の総合力
    var aces = {};
    ['R', 'L'].forEach(function (h) {
      var best = null, bs = -1e9;
      cands.forEach(function (c) { if ((c.p.throws === 'L' ? 'L' : 'R') !== h) return; var v = score(c); if (v > bs) { bs = v; best = c; } });
      if (!best) return;
      best.p.title = h === 'R' ? '世代No.1右腕' : '世代No.1左腕';
      // 世代No.1の球速：右腕は153〜157km/h前後（中心155）、左腕は150〜153km/h前後（中心151.5）。右腕・左腕とも、およそ10年に1人は突き抜けて、右腕160km/h・左腕156km/h前後
      var pit = BB.pitOf(best.p); if (!best.ours) BB.makeElite(best.p);   // 他校の世代No.1は、球速だけでなく制球・スタミナ・変化球もすべてトップクラス
      pit.v = h === 'R' ? (chance(0.1) ? BB.ri(159, 161) : clamp(Math.round(155 + BB.gauss() * 1.3), 152, 158)) : (chance(0.1) ? BB.ri(155, 157) : clamp(Math.round(151.5 + BB.gauss() * 0.9), 149, 154));
      aces[h] = { pid: best.p.id, name: best.p.name, school: best.school, pref: best.pref, str: best.str, ours: !!best.ours, grade: best.p.grade, title: best.p.title, pit: best.p.pit, player: best.ours ? null : best.p };
    });
    // 他校の世代No.1は、自校と同じ地方大会の区分（地方大会では当たらないため）や、右腕と左腕で同じ都道府県にはしない。
    //   ここで決めておけば、ホームに出す学校名・都道府県が、全国大会の組み合わせで変わることはない
    var takenPref = {};
    ['R', 'L'].forEach(function (h) {
      var a = aces[h]; if (!a || a.ours) return;
      if (BB.samePrefArea(a.pref, S.pref) || takenPref[a.pref]) {
        a.pref = pick(BB.PREFS.filter(function (x) { return !BB.samePrefArea(x, S.pref) && !takenPref[x]; }));
        a.school = BB.schoolName(used, { pref: a.pref, strong: true });
        if (a.player) a.player.school = a.school;
      }
      takenPref[a.pref] = 1;
    });
    S.season.aces = aces;
    return aces;
  };

  // トーナメント表へ世代No.1投手の所属校を組み込む：県予選では当たらず、全国大会で必ずどこかのラウンドで当たる（右腕と左腕は別のラウンド）。
  //   （勝ち上がれば。ほかの学校に負けないよう、組み合わせの消化（simOther）でも、世代No.1の学校は必ず勝ち上がる）
  BB.placeAces = function (S, T, stage) {
    if (stage !== 'nat') return;
    var aces = S.season.aces || {}, usedRound = {}, placedPref = null;
    ['R', 'L'].forEach(function (h) {
      var a = aces[h]; if (!a || a.ours) return;
      var taken = placedPref;   // 右腕と左腕が、同じ都道府県の代表にならないように
      if (BB.samePrefArea(a.pref, S.pref) || a.pref === taken) { var others = BB.PREFS.filter(function (x) { return !BB.samePrefArea(x, S.pref) && x !== taken; }); a.pref = BB.pick(others); a.school = BB.schoolName({}, { pref: a.pref, strong: true }); }   // 自校と同じ県の代表にはならない（全国大会の相手は他県の代表）
      var isFree = function (i) { return !T.teams[i].us && !T.teams[i].aceKey && !T.teams[i].strong; };
      var gr = BB.oppGroups(T.teams.length, T.usIdx);
      var weights = function (excl) { return gr.map(function (g, r) { if (excl && usedRound[r]) return 0; var free = g.filter(isFree).length; return free ? BB.strongW(stage)[Math.min(r, BB.strongW(stage).length - 1)] * free : 0; }); };
      var w = weights(true); if (!w.some(function (x) { return x > 0; })) w = weights(false);
      var tot = w.reduce(function (x, y) { return x + y; }, 0), idx = -1;
      if (tot > 0) { var u = Math.random() * tot, r = 0; while (r < w.length - 1 && u >= w[r]) { u -= w[r]; r++; } var fr = gr[r].filter(isFree); if (fr.length) { idx = fr[BB.ri(0, fr.length - 1)]; usedRound[r] = 1; } }
      if (idx < 0) return;
      placedPref = a.pref;
      var old = T.teams[idx];
      T.teams[idx] = { name: a.school, pref: a.pref, str: Math.max(a.str, 58), aceKey: h, strong: true };
      // 同じ都道府県の代表が2校にならないよう、重なった学校を、入れ替わった枠の都道府県の学校にする
      T.teams.forEach(function (t, j) {
        if (j === idx || t.us || t.aceKey || t.pref !== a.pref || !old) return;
        var used = {}; T.teams.forEach(function (u) { used[u.name] = 1; });
        t.pref = old.pref; t.name = BB.schoolName(used, { pref: t.pref, strong: !!t.strong });
      });
    });
  };
  BB.attachAce = function (S, t) {
    if (!t.aceKey || !t.roster) return;
    var a = (S.season.aces || {})[t.aceKey]; if (!a || !a.player) return;
    var R = t.roster; BB.normalizeTeam(R);
    if (!R.pitcher) return;
    var old = R.pitcher;
    R.players = R.players.filter(function (p) { return p.id !== old; });
    R.players.push(a.player);
    R.pitcher = a.player.id;
  };

  // ---------- 紹介文 ----------
  function avg(arr, f) { return arr.reduce(function (s, x) { return s + f(x); }, 0) / Math.max(1, arr.length); }
  // 紹介文での球種の呼び方：レベルが6以上（優秀な値）の変化球は、「キレ抜群のスライダー」のように紹介してよい（表示は球種名のまま。新しい性質ではなく、レベルの数字を言葉にしただけ）
  function introName(x) { var base = BB.pitchLabel(x); return x.t !== 'ストレート' && BB.breakLevel(x.k) >= 6 ? 'キレ抜群の' + base : base; }
  // 球種ごとの持ち味（紹介文用）。利き手と逆へ曲がる球・同じ方へ曲がる球・落ちる球などの特徴を、言葉にする
  var PITCH_FLAVOR = {
    'スライダー': ['横に鋭く曲がる', '利き手と逆へ逃げていく', '打者の手元で切れる'],
    'カーブ': ['大きく縦に割れる', 'タイミングを外す', '山なりに落ちてくる'],
    'チェンジアップ': ['直球と同じ腕の振りで沈む', '緩急をつける', 'バットの先をかわす'],
    'カットボール': ['小さく鋭く曲がる', '芯を外してくる', '直球と見分けにくい'],
    'ツーシーム': ['手元で小さく動く', '打ち損じを誘う', '食い込んでくる'],
    'シュート': ['内角に食い込む', '右へ鋭く動く', 'ふところをえぐる'],
    'シンカー': ['沈みながら逃げる', '低めに落ちる', 'ゴロを量産する']
  };
  function flavorOf(x) { var f = PITCH_FLAVOR[x.t]; return f ? pick(f) : ''; }
  // 変化球のリストを、いろいろな言い回しで文にする（持ち球が無いとき・1つ・複数）
  function breakingSentence(pit) {
    var list = pit.ps.filter(function (x) { return x.t !== 'ストレート'; });
    if (!list.length) return pick(['変化球はほとんど投げず、真っすぐで押してくる。', '持ち球は直球が中心で、小細工なしの真っ向勝負。', '直球一本やりで向かってくる。']);
    var txt = list.map(introName).join('、'), top = list.slice().sort(function (a, b) { return b.k - a.k; })[0], topL = BB.breakLevel(top.k);
    var base = list.length === 1
      ? pick(['変化球は' + txt + 'が1つ。', '持ち球は直球と' + txt + '。', '決め球は' + txt + '一本。'])
      : pick(['変化球は' + txt + '。', '持ち球は' + txt + '。', txt + 'を交えて打者を翻弄する。', '直球に' + txt + 'を織り交ぜてくる。']);
    var fl = flavorOf(top);
    return base + (topL >= 5 && fl ? pick(['特に' + top.t + 'は' + fl + '。', '勝負球の' + top.t + 'は' + fl + '。', top.t + 'は' + fl + 'ので要注意。']) : '');
  }
  function staminaSentence(pit) {
    if (pit.sta >= 68) return pick(['スタミナも十分で、終盤まで球威が落ちない。', '完投能力も高く、継投は期待しにくい。']);
    if (pit.sta < 40) return pick(['スタミナに不安があり、球数が増えると苦しくなる。', '終盤は球威が落ちやすい。']);
    return '';
  }
  function controlSentence(pit) {
    if (pit.c >= 68) return pick(['四球はほとんど出さない。', 'コーナーを丁寧に突く投球が光る。', '制球は安定していて、甘い球は少ない。', 'コントロールの良さで勝負するタイプ。']);
    if (pit.c < 40) return pick(['ただし制球にはばらつきがある。', '四球から崩れる場面も。', '荒れ球で、ボール球を見極めたい。', 'コントロールに難があり、つけ込む隙はある。']);
    return '';
  }
  function styleOf(pit) {
    if (pit.v >= 140) return pick(['本格派', '速球で押す本格派', '力のある直球が持ち味の本格派']);
    if (pit.c >= 70) return pick(['制球力が武器の技巧派', 'コントロールで勝負する技巧派', '丁寧に低めを突く技巧派']);
    if (pit.v < 118) return pick(['軟投派', '緩急で打たせて取る軟投派', '打たせて取るのが持ち味の軟投派']);
    return pick(['先発の柱', '安定感のある先発の柱', '試合を作れる先発']);
  }
  function pitchListText(pit) {
    return pit.ps.map(introName).join('、');
  }
  BB.scoutReport = function (S, m) { return BB.withSeed('scout|' + m.year + '|' + m.label + '|' + m.them.name, function () { return scoutReport0(S, m); }); };
  function scoutReport0(S, m) {
    var T = m.them, by = {};
    T.players.forEach(function (p) { by[p.id] = p; });
    var lu = T.lineup.map(function (e, i) { return { p: by[e.pid], pos: e.pos, n: i + 1 }; });
    var bat = avg(lu, function (x) { return BB.batScore(x.p); });
    var pow = avg(lu, function (x) { return x.p.power; });
    var spd = avg(lu, function (x) { return x.p.speed; });
    var def = avg(lu, function (x) { return BB.defScore(x.p, x.pos); });
    var pitcher = by[T.pitcher] || (lu.filter(function (x) { return x.pos === '投'; })[0] || lu[0]).p, pit = BB.pitOf(pitcher);
    var hand = pitcher.throws === 'L' ? '左腕' : '右腕';
    var best = pit.ps.slice().sort(function (a, b) { return b.k - a.k; })[0];
    var hitters = lu.filter(function (x) { return x.pos !== '投'; }).sort(function (a, b) { return BB.batScore(b.p) - BB.batScore(a.p); });
    var star = hitters[0];
    var lines = [];
    // チームの特徴
    var batT = bat >= 60 ? pick(['強力打線が自慢のチーム', '上位から下位まで切れ目のない強打のチーム', '打ち勝つ野球を掲げる強打のチーム'])
      : bat >= 52 ? pick(['攻守にバランスの取れたチーム', '打線にまとまりのあるチーム', '着実に得点を重ねる堅実なチーム'])
        : bat >= 44 ? pick(['打線はやや小粒だが粘り強いチーム', '少ないチャンスをものにしたいチーム', '一戦ごとに力をつけてきたチーム'])
          : pick(['打線に課題を抱えるチーム', '得点力不足に悩むチーム']);
    var extra = [];
    if (pow >= 60) extra.push(pick((m.kind === 'world' || m.kind === 'space') ? ['一発のある打者が並ぶ', m.kind === 'space' ? '長打力は宇宙でも屈指' : '長打力は世界でも屈指'] : ['一発のある打者が並ぶ', '長打力は県内でも上位']));
    if (spd >= 60) extra.push(pick(['機動力を絡めた攻撃が持ち味', '足を使った揺さぶりが得意']));
    if (def >= 62) extra.push(pick(['堅い守備で失点を防ぐ', '内外野ともに守備は鉄壁']));
    else if (def < 46) extra.push(pick(['守備にはやや不安がある', '守りのミスが失点につながりやすい']));
    lines.push((T.pref && m.kind === 'nat' ? T.pref + '代表の' : '') + T.name + 'は' + batT + '。' + (extra.length ? extra.join('。') + '。' : ''));
    // 投手陣
    var vc = BB.velocityClass(pit.v);
    var style = pit.v >= 140 ? '本格派' : (pit.c >= 70 ? '制球力が武器の技巧派' : (pit.v < 118 ? '軟投派' : '先発の柱'));
    var ptxt;
    if (pitcher.title) {
      var tl = (best ? BB.breakLevel(best.k) >= 6 ? introName(best) : ('鋭い' + BB.pitchLabel(best)) : '');
      ptxt = pick(['注目は', '今大会最大の難敵は', '最も警戒すべきは']) + pitcher.title + 'の' + pitcher.name + '（' + pitcher.grade + '年）。最速' + pit.v + 'km/hの直球' + (best ? pick(['と', 'に、']) + tl : '') + pick(['を武器に、', 'を操り、']) + pick(['各地の強打者を次々と抑えてきた', '今大会屈指の好投手として名高い', 'スカウトの視線を一身に集める', '数々の強豪を封じてきた']) + '。' + (best && BB.breakLevel(best.k) >= 5 && flavorOf(best) ? best.t + 'は' + flavorOf(best) + '。' : '') + controlSentence(pit) + staminaSentence(pit);
    } else {
      var nm = pitcher.name + '（' + pitcher.grade + '年）', sty = styleOf(pit);
      var opener = pick([
        'エースは' + hand + 'の' + nm + '。' + sty + 'で、最速' + pit.v + 'km/h。',
        'マウンドに上がるのは' + hand + 'の' + nm + '。' + sty + 'で、最速は' + pit.v + 'km/h。',
        '先発は' + hand + '・' + nm + '。最速' + pit.v + 'km/hの' + sty + '。',
        hand + 'エースの' + nm + 'は' + sty + '。最速は' + pit.v + 'km/hを誇る。'
      ]);
      ptxt = opener + breakingSentence(pit) + controlSentence(pit) + staminaSentence(pit);
    }
    lines.push(ptxt);
    // 注目打者
    if (star) {
      var tr = [];
      if (star.p.power >= 65) tr.push('長打力');
      if (star.p.meet >= 65) tr.push('巧みなバットコントロール');
      if (star.p.speed >= 65) tr.push('俊足');
      if (!tr.length) tr.push(star.p.meet >= star.p.power ? 'ミート力' : 'パンチ力');
      lines.push('打線では' + star.n + '番・' + star.p.name + '（' + BB.POS_FULL[star.pos] + '）に注意。' + tr.join('と') + 'が持ち味。');
    }
    var forks = false;
    if (pit.ps.some(function (x) { return x.t === 'ナックル'; })) lines.push('エースは全国でも珍しいナックルボーラー。左右に揺れながら来る遅い球を、どう捉えるかが鍵だ。');
    if (forks && !pitcher.title) lines.push('決め球のフォークには要注意。低めの落ちる球を見極めたい。');
    return { lines: lines, pitcher: pitcher, pit: pit, star: star && star.p, ace: !!pitcher.title, bat: bat, def: def };
  }
})(globalThis.BB = globalThis.BB || {});
