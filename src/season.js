/* 年度進行・大会・成長・引退・ドラフト・プロ成績・セーブ */
(function (BB) {
  'use strict';
  var clamp = BB.clamp, chance = BB.chance, ri = BB.ri;

  BB.START_YEAR = 2026;
  BB.ROSTER = 10;
  BB.SAVE_KEY = 'yakyubu_story_auto_v1';
  BB.SLOT_KEY = 'yakyubu_story_slot_v1_';
  // 地方大会は16校（4勝で優勝）、全国大会は32校（5勝で優勝）。以前の大会（保存データ）にも対応するため、決勝からの数で名前を決める
  BB.BRACKET_SIZE = 16;        // 地方大会：16校（4勝で優勝）
  BB.BRACKET_SIZE_NAT = 32;    // 全国大会：32校（5勝で優勝）
  BB.bracketSize = function (stage) { return stage === 'nat' ? BB.BRACKET_SIZE_NAT : BB.BRACKET_SIZE; };
  BB.ROUND_NAMES = ['1回戦', '準々決勝', '準決勝', '決勝'];
  BB.lastRound = function (T) { return Math.round(Math.log(T.teams.length) / Math.LN2) - 1; };
  BB.roundName = function (T, r) { var d = BB.lastRound(T) - r; return d <= 2 ? ['決勝', '準決勝', '準々決勝'][d] : (r + 1) + '回戦'; };

  // ---------- 新規ゲーム ----------
  // 初期部員の候補を1組つくる（野手10人・投手はいない。学年は3人・3人・4人）
  // 6能力（ミート・パワー・走力・肩力・守備力・捕球）の平均が同程度の水準になるようにする補正（以前は守備・肩力・捕球が約3高かった）。
  //   守備・肩力・捕球も試合後にランダムで成長するようになったので、初期値を高くして調整するのはやめた
  BB.STAT_OFF_START = { meet: 1.9, power: 1.2, speed: 5.2, arm: -1.5, field: -1.6, catch: -1.9 };
  BB.STAT_OFF_FRESH = { meet: 1.7, power: -0.1, speed: 4.4, arm: -0.8, field: -0.8, catch: -1.3 };
  BB.FRESH_GENIUS_P = 1 / 5;    // 新入生：毎年の5セットの候補のどれかに天才が1人以上いる確率（＝天才のいるセットを選べば、およそ5年に1人）
  BB.START_GENIUS_P = 1 / 30;   // チーム創設時、1つの群（チームA・B・Cのそれぞれ）に天才が1人以上いる確率（3群を同時に見られるので、1回の表示で約1/10）
  BB.genStartRoster = function (school) {
    // 守備位置は学年に固定せず、ランダムに割り振る。野手10人＝8つの守備位置が1人ずつ＋被りの2人。被る守備位置もランダム（2つ。同じ位置が3人になることはない）。同じ学年の中では被らない
    var base8 = ['捕', '一', '二', '三', '遊', '左', '中', '右'], dup = base8.slice();
    for (var di = dup.length - 1; di > 0; di--) { var dj = BB.ri(0, di), dt = dup[di]; dup[di] = dup[dj]; dup[dj] = dt; }
    var poss = base8.concat(dup.slice(0, 2));
    // 学年は3人・3人・4人。4人の学年（3年・2年・1年のどれか）もランダム
    var big = BB.ri(1, 3), cnt = { 3: 3, 2: 3, 1: 3 }; cnt[big] = 4;
    // 同じ学年の中で守備位置が被らないように、被りのない並びになるまで混ぜ直す
    var plan, uniq = function (a) { return a.every(function (x, i) { return a.indexOf(x) === i; }); };
    for (var tries = 0; tries < 200; tries++) {
      for (var si = poss.length - 1; si > 0; si--) { var sj = BB.ri(0, si), st = poss[si]; poss[si] = poss[sj]; poss[sj] = st; }
      plan = { 3: poss.slice(0, cnt[3]), 2: poss.slice(cnt[3], cnt[3] + cnt[2]), 1: poss.slice(cnt[3] + cnt[2], 10) };
      if (uniq(plan[3]) && uniq(plan[2]) && uniq(plan[1])) break;
    }
    // ゲーム開始時の部員だけの基準（新入生は newYear の base 44 のまま）。以前は 3年52・2年47・1年42、その後 3年47・2年43・1年39（さらに全体を3下げた）
    var bases = BB.START_BASES || { 3: 44, 2: 40, 1: 36 };
    var used = {}, players = [];
    [3, 2, 1].forEach(function (g) {
      plan[g].forEach(function (pos) {
        players.push(BB.genPlayer({ grade: g, pos: pos, base: bases[g] + (chance(0.08) ? 12 : 0), statOff: BB.STAT_OFF_START, rareTall: true, fewBoth: true, year: BB.START_YEAR, school: school, used: used }));
      });
    });
    // 天才：1つの群（10人）に天才が1人以上いる確率が START_GENIUS_P（1/30）になるように、10人×3能力を同じ確率で独立に抽選する
    var ge = 1 - Math.pow(1 - BB.START_GENIUS_P, 1 / (players.length * BB.GENIUS_KINDS.length));
    players.forEach(function (p) { BB.GENIUS_KINDS.forEach(function (k) { if (chance(ge)) BB.makeGenius(p, k); }); });
    return { players: players, usedNames: used };
  };

  BB.newGame = function (school, pref, candidate) {
    school = school || '青葉高校';
    var S = {
      v: 1, school: school, pref: pref || '神奈川', year: BB.START_YEAR,
      phase: 'preseason', players: [], lineup: [], alumni: [], pros: [], history: [],
      season: null, match: null, pending: null, usedNames: {},
      settings: { bgm: 40, se: 70, speed: 2 }, created: Date.now()
    };
    // 部員（初期部員の候補）は選んだものをそのまま使う。なければここで作る
    var roster = candidate || BB.genStartRoster(school);
    S.players = roster.players; S.usedNames = roster.usedNames; BB.updateScout(S);
    S.players.forEach(function (p) { p.school = school; });
    S.lineup = BB.autoLineup(S.players);
    BB.startSeason(S);
    return S;
  };

  // 特訓：春に、野手の中から1人を選んで「アウトになるまで打ち続ける」を、この回数だけ行う
  BB.TOKKUN_COUNT = 5;
  BB.tokkunLeft = function (S) { var n = S.season && S.season.tokkunLeft; return n == null ? BB.TOKKUN_COUNT : n; };

  BB.startSeason = function (S) {
    S.season = { year: S.year, practice: null, games: [], pref: null, nat: null, result: null, growth: null, newcomers: null, tokkunLeft: BB.TOKKUN_COUNT, tokkunLog: [] };
    BB.makeAces(S);
    S.phase = 'preseason';
  };

  BB.byId = function (S) { var o = {}; S.players.forEach(function (p) { o[p.id] = p; }); return o; };
  BB.findAny = function (S, id) {
    var i;
    for (i = 0; i < S.players.length; i++) if (S.players[i].id === id) return { type: 'player', p: S.players[i] };
    for (i = 0; i < S.pros.length; i++) if (S.pros[i].id === id) return { type: 'pro', p: S.pros[i] };
    for (i = 0; i < S.alumni.length; i++) if (S.alumni[i].id === id) return { type: 'alumni', p: S.alumni[i] };
    return null;
  };

  // ---------- 対戦校の生成 ----------
  // 対戦校の野手の能力のずらし（こちらの初期能力・成長を抑えた分の釣り合い。投手＝球速は変えない）
  BB.OPP_FIELDER_SHIFT = 0;
  // 学校の強さ→先発投手の球速（平均）。強さ24で132、54で143、62で約146（km/h）
  BB.oppVelocity = function (str) { return 132 + (str - 24) * 0.367 - 0.6 * clamp((str - 30) / 24, 0, 1.2); };   // 強さ54で平均約143km/h（140超は伸びにくい分を補正）
  BB.genTeam = function (name, pref, str) {
    var used = {};
    // 対戦校：投手1人（打順の外）＋野手9人（守備8人と指名打者）
    var pos9 = BB.FIELD_POS.concat([BB.pick(BB.FIELD_POS)]);
    var players = ['投'].concat(pos9).map(function (pos) {
      var base = str + (pos === '投' ? 6 : BB.OPP_FIELDER_SHIFT);
      return BB.genPlayer({ grade: BB.pick([2, 3, 3]), pos: pos, base: base, spread: 8, year: 0, school: name, used: used });
    });
    // 投手の球速：学校の強さの平均（強さ24＝132km/h、54＝143km/h、62＝約146km/h）に、個人差（もとの散らばりの8割）を足す
    var pv = BB.pitOf(players[0]);
    if (pv) pv.v = Math.min(152, Math.round(BB.oppVelocity(str) + 0.8 * (pv.v - (118 + (str - 24) * 0.645))));
    if (pv) BB.shapeByStrength(pv);   // 球速に合わせて、変化球の数・キレを弱い投手ほど小さくする   // 世代No.1（右腕153〜）より速い投手は出さない
    BB.rollPitSpecial(players[0], str); BB.weakenBreaks(players[0]);
    var lineup = BB.autoLineup(players);
    // 控え投手（継投用）：先発より少し遅い。強豪は控えも実力がある
    var relievers = [];
    for (var ri2 = 0; ri2 < 2; ri2++) {
      var rp = BB.genPlayer({ grade: BB.pick([1, 2, 3]), pos: '投', base: str + 2, spread: 8, year: 0, school: name, used: used });
      var rv = BB.pitOf(rp); rv.v = Math.min(150, Math.round(BB.oppVelocity(str) - (str >= 52 ? 2 : 3) - 2 * ri2 + BB.gauss() * 3)); BB.shapeByStrength(rv);
      BB.rollPitSpecial(rp, str); BB.weakenBreaks(rp);
      players.push(rp); relievers.push(rp.id);
    }
    return { name: name, pref: pref, players: players, lineup: lineup, pitcher: players[0].id, relievers: relievers, str: str };
  };

  BB.ourSide = function (S) {
    return { name: S.school, players: S.players, lineup: S.lineup.slice(), pitcher: null, isUser: true };
  };

  // ---------- トーナメント ----------
  // 自校から見た「ラウンドごとの対戦相手が入る枠」：1回戦＝隣の1枠、2回戦＝その先の2枠、3回戦＝4枠、準決勝以降＝8枠…
  BB.oppGroups = function (n, pos) {
    var g = [];
    for (var r = 0; (1 << r) < n; r++) { var size = 1 << r, start = ((pos >> r) ^ 1) << r, a = []; for (var i = 0; i < size; i++) a.push(start + i); g.push(a); }
    return g;
  };
  // 強豪が各ラウンド（1回戦から順）の枠に入る重みの目安（枠の数も掛かる）。1回戦はごく僅か
  BB.ROUND_STRONG_W = [0.02, 0.25, 0.5, 0.9];
  BB.ROUND_STRONG_W_NAT = [0.01, 0.06, 0.1, 0.1, 0.45]; // 1回戦・2回戦・準々決勝・準決勝・決勝 // 全国は全国から強豪が集まっている前提なので、傾きを緩く（後半に偏りすぎない）
  // 相手が強豪である確率（1回戦・2回戦・3回戦・決勝）。県予選は後ほど、全国は最初から高め。決勝は、1〜3回戦で強豪と当たっていなければ100%
  BB.OPP_STRONG_P = { pref: [0.05, 0.15, 0.40, 0.80], nat: [0.25, 0.30, 0.40, 0.50, 0.99] };   // 全国は5回戦ぶん（1回戦・2回戦・準々決勝・準決勝・決勝）
  BB.setupOpponent = function (T) {
    if (!T || !T.alive) return;
    var mt = BB.usMatchup(T); if (!mt) return;
    if (T.stage === 'world' || T.stage === 'space') return;   // 世界大会の相手は各国代表のまま（高校に差し替えない）
    var oi = mt.a === T.usIdx ? mt.b : mt.a, last = BB.lastRound(T);
    var P = BB.OPP_STRONG_P[T.stage] || BB.OPP_STRONG_P.pref, p = P[Math.min(T.round, P.length - 1)];
    if (T.round === last && !T.metStrong) p = 1;
    var cur = T.teams[oi], want = chance(p) || !!cur.aceKey;   // 世代No.1の学校は、必ずこのラウンドで当たる
    if (!!cur.strong !== want && !cur.aceKey) {
      var used = {}; T.teams.forEach(function (t) { used[t.name] = 1; });
      var nat = T.stage === 'nat', str;
      if (want) str = nat ? ri(57, 63) : ri(52, 58); else str = nat ? clamp(Math.round(50 + BB.gauss() * 5), 40, 56) : clamp(Math.round(38 + BB.gauss() * 7), 24, 51);
      T.teams[oi] = { name: BB.schoolName(used, { pref: cur.pref, strong: want }), pref: cur.pref, str: str, strong: want ? true : undefined };
    }
    if (T.teams[oi].strong) T.metStrong = true;
  };
  BB.strongW = function (stage) { return stage === 'nat' ? BB.ROUND_STRONG_W_NAT : BB.ROUND_STRONG_W; };
  BB.makeBracket = function (S, stage) {
    var used = {}; used[S.school] = 1;
    var teams = [], N = BB.bracketSize(stage), nStrong = stage === 'pref' ? 3 : 6;   // 強豪：地方大会3校・全国大会6校
    var natPrefs = BB.shuffle(BB.PREFS.filter(function (x) { return !BB.samePrefArea(x, S.pref); }));
    for (var i = 0; i < N - 1; i++) {
      var str, pref;
      if (stage === 'pref') {
        str = clamp(Math.round(38 + BB.gauss() * 7), 24, 56);
        if (i < 3) str = ri(52, 58);
        pref = S.pref;
      } else {
        str = clamp(Math.round(50 + BB.gauss() * 6), 40, 62);
        if (i < nStrong) str = ri(57, 63);
        pref = natPrefs[i % natPrefs.length];   // 全国大会：各地方の代表なので、同じ都道府県（地方）は重ならない
      }
      teams.push({ name: BB.schoolName(used, { pref: pref, strong: i < nStrong }), pref: pref, str: str });
    }
    BB.shuffle(teams);
    var pos = ri(0, N - 1);
    // 強豪は、1回戦ではごく僅かな確率、2回戦・3回戦と進むほど当たりやすくなるように配置する（1〜決勝のどこかで必ず強豪が組み込まれる）
    var thr = stage === 'pref' ? 52 : 57, strong = teams.filter(function (t) { return t.str >= thr; }).map(function (t) { t.strong = true; return t; }), rest = teams.filter(function (t) { return t.str < thr; });
    var slots = [], groups = BB.oppGroups(N, pos);
    for (var q = 0; q < N; q++) slots.push(null);
    slots[pos] = { name: S.school, pref: S.pref, str: 0, us: true };
    BB.shuffle(strong);
    strong.forEach(function (t) {
      var w = groups.map(function (g, r) { var free = g.filter(function (i) { return !slots[i]; }).length; return free ? BB.strongW(stage)[Math.min(r, BB.strongW(stage).length - 1)] * free : 0; });
      var tot = w.reduce(function (x, y) { return x + y; }, 0), u = Math.random() * tot, r = 0;
      while (r < w.length - 1 && u >= w[r]) { u -= w[r]; r++; }
      if (!w[r]) r = w.findIndex(function (x) { return x > 0; });
      var fr = groups[r].filter(function (i) { return !slots[i]; });
      slots[fr[ri(0, fr.length - 1)]] = t;
    });
    for (var q2 = 0; q2 < slots.length; q2++) if (!slots[q2]) slots[q2] = rest.pop();
    teams = slots;
    var rounds = [];
    var cur = teams.map(function (t, i) { return i; });
    // ラウンド0の組み合わせ
    var r0 = [];
    for (var k = 0; k < N; k += 2) r0.push({ a: k, b: k + 1, w: null, sa: null, sb: null });
    rounds.push(r0);
    var T = { stage: stage, teams: teams, rounds: rounds, round: 0, alive: true, champion: false, usIdx: pos };
    BB.placeAces(S, T, stage);
    BB.setupOpponent(T);
    return T;
  };

  function teamStr(t) { return t.str; }
  function simOther(T, mt) {
    var A = T.teams[mt.a], B = T.teams[mt.b];
    var pa = 1 / (1 + Math.pow(10, (teamStr(B) - teamStr(A)) / 18));
    if (A.strong && !B.strong) pa = Math.max(pa, 0.95); else if (B.strong && !A.strong) pa = Math.min(pa, 0.05); // 強豪は格下にまず負けない（決勝までに強豪と当たる、が崩れないように）
    var aw = chance(pa);
    if (A.aceKey && !B.aceKey) aw = true; else if (B.aceKey && !A.aceKey) aw = false;   // 世代No.1の学校は、自校と当たるまで負けない
    var w = aw ? mt.a : mt.b;
    var ws = ri(2, 9), ls = ri(0, ws - 1);
    mt.w = w; mt.sa = aw ? ws : ls; mt.sb = aw ? ls : ws;
  }
  BB.usMatchup = function (T) {
    var r = T.rounds[T.round];
    for (var i = 0; i < r.length; i++) {
      if (r[i].a === T.usIdx || r[i].b === T.usIdx) return r[i];
    }
    return null;
  };
  BB.currentOpponent = function (T) {
    var mt = BB.usMatchup(T); if (!mt) return null;
    return T.teams[mt.a === T.usIdx ? mt.b : mt.a];
  };
  // 我々の試合結果を記録し、他の試合を消化して次ラウンドを作る
  BB.advanceBracket = function (T, usScore, themScore) {
    var r = T.rounds[T.round];
    r.forEach(function (mt) {
      if (mt.a === T.usIdx || mt.b === T.usIdx) {
        var usA = mt.a === T.usIdx;
        mt.sa = usA ? usScore : themScore; mt.sb = usA ? themScore : usScore;
        mt.w = usScore > themScore ? T.usIdx : (usA ? mt.b : mt.a);
      } else if (mt.w == null) simOther(T, mt);
    });
    var won = usScore > themScore;
    if (!won) { T.alive = false; T.finishedRound = T.round; return; }
    if (T.round === BB.lastRound(T)) { T.champion = true; T.alive = false; T.finishedRound = T.round; return; }
    var next = [];
    for (var k = 0; k < r.length; k += 2) next.push({ a: r[k].w, b: r[k + 1].w, w: null, sa: null, sb: null });
    T.rounds.push(next);
    T.round++;
    BB.setupOpponent(T); // 次の相手が強豪かどうかを、ラウンドごとの確率で決める
  };
  // 敗退後に残りのブラケットを最後まで消化（表示用）
  BB.completeBracket = function (T) {
    var g = 0;
    while (g++ < 10) {
      var r = T.rounds[T.rounds.length - 1];
      r.forEach(function (mt) { if (mt.w == null) simOther(T, mt); });
      if (r.length === 1) break;
      var next = [];
      for (var k = 0; k < r.length; k += 2) next.push({ a: r[k].w, b: r[k + 1].w, w: null, sa: null, sb: null });
      T.rounds.push(next);
    }
  };

  // ---------- 世界大会（全国大会の決勝で5点差以上をつけて勝つと、そのまま出場する。日本代表として8チームのトーナメント） ----------
  BB.WORLD_MARGIN = 5;   // 全国大会の決勝で、この点差以上をつけて勝つと世界大会へ
  //   強さは全国大会の決勝の相手（57〜63）より少し上（64〜66）。中南米の国（latin）は、さらに球速・パワーを上乗せし、そのぶん制球を少し下げる。
  BB.WORLD_LATIN = { vel: 5, power: 9, ctl: 7 };
  BB.WORLD_BAT_SHIFT = -2;   // 世界大会の相手の野手は、全能力を僅かに（−2）弱くする
  // 野手の全能力をまとめてずらす（1〜99）
  function shiftBat(p, d) { BB.STAT_KEYS.forEach(function (k) { p[k] = clamp(p[k] + d, 1, 99); }); }
  //   現実のWBCで強い国。全国大会の強豪（強さ57〜63、世代No.1の学校でも最大70前後）よりさらに一段強い（強さ64〜70。全国大会の強豪は57〜63、世代No.1の学校でも最大70前後で、試合の失点は全国決勝の相手より約3〜5割多い）
  BB.WORLD_TEAMS = [
    { name: 'アメリカ', str: 66, latin: true, sur: 'スミス ジョンソン ウィリアムズ ブラウン ジョーンズ ミラー デイビス ウィルソン アンダーソン テイラー トーマス ムーア マーティン ジャクソン ホワイト ハリス クラーク ルイス ウォーカー ホール'.split(' '), giv: 'ジェイク タイラー ライアン カイル ブランドン ザック コナー ローガン イーサン ダレン トレバー ネイト ケビン ジャスティン マット'.split(' ') },
    { name: 'ドミニカ共和国', str: 66, latin: true, sur: 'ロドリゲス ペレス ガルシア マルティネス サンチェス ラミレス ディアス ヘルナンデス レイエス クルス ヒメネス ブルゴス ソト アルバレス メヒア バティスタ ゲレーロ タティス'.split(' '), giv: 'フアン ホセ ルイス カルロス ミゲル ペドロ ラファエル エルネスト アンヘル ビクトル オズワルド フェリックス ロベルト'.split(' ') },
    { name: 'ベネズエラ', str: 65, latin: true, sur: 'ゴンザレス トーレス ロペス リベラ モラレス アクーニャ アルトゥーベ ペレス カブレラ マルドナド ロハス ブリト サラサール ベタンコート'.split(' '), giv: 'ロナルド ホセ ミゲル ヘスス グレゴリー ヘクター アレクサンダー エドガー ヘクトル ルイス アンドレス ダニエル'.split(' ') },
    { name: 'プエルトリコ', str: 65, latin: true, sur: 'リンドア バエズ ベルトラン コレア モリーナ クレメンテ ロサリオ オルティス ナバーロ サントス ベガ マルドナド セラーノ フィゲロア'.split(' '), giv: 'フランシスコ ハビエル ヤディアー カルロス アンヘル エドウィン ホセ ルイス ミゲル ヘクター ラモン ナポレオン'.split(' ') },
    { name: 'メキシコ', str: 64, latin: true, sur: 'ヘルナンデス ロペス マルティネス ゴメス フローレス メンドーサ アルバレス アギラール カスティージョ ベラスケス バルデス オチョア アレジャノ'.split(' '), giv: 'ヘスス アレハンドロ ミゲル ホセ ルイス ダニエル ディエゴ ハビエル ラウル エドゥアルド ロベルト パブロ'.split(' ') },
    { name: 'キューバ', str: 65, latin: true, sur: 'ガルシア アコスタ チャップマン モンテス カスティーヨ ゴンザレス エルナンデス アロンソ ペレス ロドリゲス グリエル ガルロボ'.split(' '), giv: 'ヨエニス アロルディス ヤスマニ ルイス ホセ ラウル ミゲル アンドレ リカルド カルロス ペドロ ヤディル'.split(' ') },
    { name: '韓国', str: 65, sur: 'キム イ パク チェ チョン カン チョ ユン チャン イム ハン オ ソ シン クォン ファン'.split(' '), giv: 'ミンジュン ソンホ ジフン ヒョンジン ドンヒョン ジュンホ ソンミン テヒョン ウジン ジェホ スンヒョン ヨンス'.split(' ') }
  ];
  function worldName(def, used) {
    for (var k = 0; k < 60; k++) { var n = BB.pick(def.giv) + '・' + BB.pick(def.sur); if (!used[n]) { used[n] = 1; return n; } }
    return BB.pick(def.giv) + '・' + BB.pick(def.sur);
  }
  BB.worldTeamOf = function (name) { return BB.WORLD_TEAMS.filter(function (t) { return t.name === name; })[0]; };
  BB.makeWorldBracket = function (S) {
    var teams = BB.WORLD_TEAMS.map(function (d) { return { name: d.name, pref: '', str: d.str, world: true, strong: true }; });
    BB.shuffle(teams);
    var pos = ri(0, 7), slots = [], i, k = 0;
    for (i = 0; i < 8; i++) slots.push(i === pos ? { name: '日本', pref: '', str: 0, us: true } : teams[k++]);
    var r0 = []; for (i = 0; i < 8; i += 2) r0.push({ a: i, b: i + 1, w: null, sa: null, sb: null });
    return { stage: 'world', teams: slots, rounds: [r0], round: 0, alive: true, champion: false, usIdx: pos };
  };
  // 世界大会の対戦相手のチーム（選手は、その国らしい名前にする）
  BB.genWorldRoster = function (t) {
    var def = BB.worldTeamOf(t.name) || BB.WORLD_TEAMS[0], used = {};
    var R = BB.genTeam(t.name, t.name, t.str);
    var L = BB.WORLD_LATIN;
    R.players.forEach(function (p) {
      p.name = worldName(def, used); p.school = t.name;
      var isPit = p.pos === '投' || (R.relievers || []).indexOf(p.id) >= 0;
      if (!isPit) { shiftBat(p, BB.WORLD_BAT_SHIFT); p.traj = Math.round(clamp((p.power - 45) / 18 + 1.6 + BB.gauss() * 0.3, 1, 4)); }
      if (!def.latin) return;
      var pt = BB.pitOf(p);
      if (p.pos === '投' || (R.relievers || []).indexOf(p.id) >= 0) { pt.v = Math.min(158, pt.v + L.vel); pt.c = Math.max(15, pt.c - L.ctl); }   // 球速を上げ、制球を少し下げる
      p.power = Math.min(99, p.power + L.power); p.traj = Math.round(clamp((p.power - 45) / 18 + 1.6 + BB.gauss() * 0.3, 1, 4));
    });
    rollOppGenius(R, 'world');
    return R;
  };

  // 世界大会・宇宙大会の相手には、天才（ミート・パワー・走力のどれか）が低確率で出る。天才のうち一部は、能力が101以上（天才の能力は上限なし）
  //   rate＝野手1人・1能力あたりの天才になる確率、hi＝天才になった能力が101以上になる確率、span＝101から上にどこまで伸びるか
  BB.OPP_GENIUS = { world: { rate: 0.025, span: 14, pit: 0.08 }, space: { rate: 0.04, span: 26, pit: 0.14 } };
  //   野手：天才の能力は、必ず101以上（上限超え）。投手：天才は、球速166〜170km/h（球速の天才だけが上限165を超える）・制球101以上・スタミナ101以上のどれか（先発は pit の確率、控えはその半分）
  function rollOppGenius(R, kind) {
    var G = BB.OPP_GENIUS[kind]; if (!G) return;
    R.players.forEach(function (p) {
      var rel = (R.relievers || []).indexOf(p.id) >= 0;
      if (p.pos === '投' || rel) {
        if (!chance(rel ? G.pit / 2 : G.pit)) return;
        var pt = BB.pitOf(p), gk = BB.pick(['velo', 'ctrl', 'stam']); p.genius = gk;   // 球速・制球・スタミナのどれか（3分の1ずつ）
        if (gk === 'velo') pt.v = ri(BB.KMH_MAX + 1, BB.KMH_GENIUS_MAX); else if (gk === 'ctrl') pt.c = 101 + ri(0, G.span); else pt.sta = 101 + ri(0, G.span);
        return;
      }
      BB.GENIUS_KINDS.forEach(function (k) {
        if (!chance(G.rate)) return;
        BB.makeGenius(p, k);
        p[k] = 101 + ri(0, G.span);
        if (k === 'power') p.traj = 4;
      });
    });
  }

  // ---------- 宇宙大会（世界大会の決勝で5点差以上をつけて優勝すると出場。太陽系の惑星対抗、地球代表として8チームのトーナメント） ----------
  BB.SPACE_MARGIN = 5;
  //   世界大会の強豪（強さ64〜66、中南米は球速・パワーを上乗せ）より、もう少しだけ強い（強さ68〜70）。全惑星が球速・パワーを上乗せし、制球を少し下げる
  BB.SPACE_BOOST = { vel: 6, power: 8, ctl: 5 };   // power は野手のパワーの上乗せ（野手は、強さ65の世界大会の相手の野手と同じ水準にそろえる）
  BB.SPACE_TEAMS = [
    { name: '水星', str: 68, giv: 'ヒュリオ ケルミス ソルバ ジェド アルケス ミレク ヴァルド ネブラ'.split(' '), sur: 'メルクーリ ヘルモス ティル ゾラ ピロス カドゥ ラクス'.split(' ') },
    { name: '金星', str: 68, giv: 'ヴェルナ アフロス ルシフ ミラリア セリオ ヌーラ ファロス'.split(' '), sur: 'ヴェヌシア イシュタル ラクシュ ウルド モルフェ ピエラ'.split(' ') },
    { name: '火星', str: 69, giv: 'マルス アレス ザグ ディモス フォボ ガドル ヴァルク'.split(' '), sur: 'オリンポ マリネリ タルシス ヘラス ガレ キドニア アルバ'.split(' ') },
    { name: '木星', str: 70, giv: 'ゼウル ガニメ カリス イオン エウロ アマルテ ヨヴィ ドルゴ'.split(' '), sur: 'ジュピタ ガニメデ タイタン ボルドー グレート ラディオ'.split(' ') },
    { name: '土星', str: 70, giv: 'サトゥル タイタ エンケ ミマス レアン ヒペリ ヤヌス'.split(' '), sur: 'リングス カッシニ ヴェルダ オルブ ハイペ スカイラ'.split(' ') },
    { name: '天王星', str: 69, giv: 'ウラヌ ミランダ オベロ ティタニ アリエル ウンブ プクス'.split(' '), sur: 'アーゼロ クロリス ヴェイル ソルン イーセ キャリバ'.split(' ') },
    { name: '海王星', str: 70, giv: 'ネプト トリト ネレイ ラリッサ プロテ ガラテ ディープ'.split(' '), sur: 'アビスル オーシャ ポセイ トーンズ ブルーム ヴォルタ'.split(' ') }
  ];
  BB.spaceTeamOf = function (name) { return BB.SPACE_TEAMS.filter(function (t) { return t.name === name; })[0]; };
  BB.makeSpaceBracket = function (S) {
    var teams = BB.SPACE_TEAMS.map(function (d) { return { name: d.name, pref: '', str: d.str, world: true, strong: true }; });
    BB.shuffle(teams);
    var pos = ri(0, 7), slots = [], i, k = 0;
    for (i = 0; i < 8; i++) slots.push(i === pos ? { name: '地球', pref: '', str: 0, us: true } : teams[k++]);
    var r0 = []; for (i = 0; i < 8; i += 2) r0.push({ a: i, b: i + 1, w: null, sa: null, sb: null });
    return { stage: 'space', teams: slots, rounds: [r0], round: 0, alive: true, champion: false, usIdx: pos };
  };
  BB.genSpaceRoster = function (t) {
    var def = BB.spaceTeamOf(t.name) || BB.SPACE_TEAMS[0], used = {};
    var R = BB.genTeam(t.name, t.name, t.str), B = BB.SPACE_BOOST;
    R.players.forEach(function (p) {
      p.name = worldName(def, used); p.school = t.name;
      var pt = BB.pitOf(p);
      if (p.pos === '投' || (R.relievers || []).indexOf(p.id) >= 0) { pt.v = Math.min(160, pt.v + B.vel); pt.c = Math.max(15, pt.c - B.ctl); return; }   // 投手は強さ68〜70のまま、球速を上乗せ
      shiftBat(p, 65 - t.str);   // 野手は、強さ68〜70で作ったものを、強さ65（世界大会の相手の野手と同じ水準）に戻す
      p.power = Math.min(99, p.power + B.power); p.traj = Math.round(clamp((p.power - 45) / 18 + 1.6 + BB.gauss() * 0.3, 1, 4));
    });
    rollOppGenius(R, 'space');
    return R;
  };

  // ---------- テスト版：世界大会／宇宙大会からスタート ----------
  //   部員を強くして（全能力70以上、弾道3以上、ミートかパワーが天才の選手を2人）、地方大会・全国大会（・世界大会）を勝ち抜いた状態の新しいデータを作る
  BB.testStart = function (kind) {
    var S = BB.newGame('青葉高校', '東東京');
    S.players.forEach(function (p) { BB.STAT_KEYS.forEach(function (k) { p[k] = Math.max(p[k], 70 + ri(0, 8)); }); p.traj = Math.max(p.traj, 3); });
    var hit = S.players.filter(function (p) { return p.pos !== '投'; });
    if (hit[0]) BB.makeGenius(hit[0], 'meet'); if (hit[1]) BB.makeGenius(hit[1], 'power');
    BB.updateScout(S);
    while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S);
    var guard = 0;
    while (S.phase !== kind && ['pref', 'nat', 'world'].indexOf(S.phase) >= 0 && guard++ < 20) {
      var ph = S.phase; BB.startMatch(S, ph); var m = S.match; BB.simWhole(m, 'smart');
      var T = S.season[ph], fin = T.round === BB.lastRound(T);
      m.R.us = fin && ph !== 'pref' ? 9 : 6; m.R.them = 1; m.winner = 'us'; BB.finishMatch(S);
    }
    S.testMode = kind;
    return S;
  };

  // プロ入りテスト：kind = 'p9'（プロ入り9人）／'p15'（15人）／'p40'（9人の後、40年プレイを続けてプロ入りと引退を繰り返す）
  BB.testPro = function (kind) {
    var S = BB.newGame('青葉高校', '東東京');
    S.players.forEach(function (p) { BB.STAT_KEYS.forEach(function (k) { p[k] = Math.max(p[k], 70 + ri(0, 8)); }); p.traj = Math.max(p.traj, 3); });
    BB.updateScout(S);
    var target = kind === 'p15' ? 15 : 9, years = 0;
    var oneYear = function (quota) {
      while (S.phase === 'preseason') { S.season.tokkunLeft = 0; S.phase = 'summer'; }   // 特訓は省く
      BB.enterTournament(S);
      BB.startMatch(S, 'pref'); var m = S.match; BB.simWhole(m, 'smart'); m.R.us = 0; m.R.them = 3; m.winner = 'them'; BB.finishMatch(S);   // 初戦敗退で年度を終える
      S.phase = 'over'; S.testQuota = quota;
      BB.retireSeniors(S); S.testQuota = 0;
      BB.beginNewYear(S); BB.chooseFreshmen(S, 0); years++;
    };
    var guard = 0;
    while (S.pros.length < target && guard++ < 30) oneYear(Math.min(5, target - S.pros.length));
    if (kind === 'p40') { for (var i = 0; i < 40; i++) oneYear(ri(1, 3)); }
    S.testMode = kind;
    return S;
  };

  // 優勝テスト：kind（pref/nat/world/space）で、優勝を決める最後の試合が終わった直後（結果はまだ記録していない）の状態を作る
  BB.testChamp = function (kind, lose) {
    var S = BB.newGame('青葉高校', '東東京');
    S.players.forEach(function (p) { BB.STAT_KEYS.forEach(function (k) { p[k] = Math.max(p[k], 70 + ri(0, 8)); }); p.traj = Math.max(p.traj, 3); });
    var hit = S.players.filter(function (p) { return p.pos !== '投'; });
    if (hit[0]) BB.makeGenius(hit[0], 'meet'); if (hit[1]) BB.makeGenius(hit[1], 'power');
    BB.updateScout(S);
    while (S.phase === 'preseason') { BB.startMatch(S, 'practice', S.players[0].id); BB.simWhole(S.match, 'smart'); BB.finishMatch(S); }
    BB.enterTournament(S);
    var guard = 0, win = function (ph, big) { BB.startMatch(S, ph); var m = S.match; BB.simWhole(m, 'smart'); m.R.us = big ? 9 : 6; m.R.them = 1; m.winner = 'us'; return m; };
    while (S.phase !== kind && ['pref', 'nat', 'world'].indexOf(S.phase) >= 0 && guard++ < 40) { var ph0 = S.phase, T0 = S.season[ph0]; win(ph0, T0.round === BB.lastRound(T0) && ph0 !== 'pref'); BB.finishMatch(S); }
    var T = S.season[kind];
    while (T.round < BB.lastRound(T) && guard++ < 80) { win(kind, false); BB.finishMatch(S); T = S.season[kind]; }
    var m = win(kind, kind !== 'pref'); m.started = true;
    if (lose) { m.R.us = 1; m.R.them = 3; m.winner = 'them'; }   // 敗戦テスト：決勝で負けた試合の終了直後
    S.testMode = 'champ';
    return S;
  };

  // ---------- 試合の開始 ----------
  BB.startMatch = function (S, kind, tokkunPid) {
    var opp, label, round = 0;
    if (BB.lineupViolations(S, S.lineup).length) S.lineup = BB.enforceLineup(S, S.lineup); // 起用の制限に合わせる
    if (kind === 'practice') {
      // 特訓：選んだ1人が、投手と対戦する（アウトになるまで何打席でも）
      opp = BB.genTeam('特訓', S.pref, 46);
      opp.players.forEach(function (pl) {
        // 特訓の相手：投手は弱め（球速は130〜140km/hでランダム、制球は低め、変化球なし＝直球だけ）。守備は全員、守備力・肩力・捕球がG（19以下）
        var pt = BB.pitOf(pl); pt.sp = []; pt.spLv = {};
        pt.v = BB.ri(130, 140); pt.c = Math.min(35, Math.round(pt.c * 0.6));
        pt.ps = [];   // 特訓は直球だけ（変化球は投げない）
        pl.field = BB.ri(5, 19); pl.arm = BB.ri(5, 19); pl.catch = BB.ri(5, 19);
      });
      label = '特訓 ' + (BB.TOKKUN_COUNT - BB.tokkunLeft(S) + 1) + '回目';
    } else {
      var T = S.season[kind];
      var t = BB.currentOpponent(T);
      if (!t.roster) BB.withSeed('roster|' + S.school + '|' + S.year + '|' + kind + '|' + t.name + '|' + (t.pref || ''), function () { t.roster = kind === 'space' ? BB.genSpaceRoster(t) : kind === 'world' ? BB.genWorldRoster(t) : BB.genTeam(t.name, t.pref, t.str); if (kind !== 'world' && kind !== 'space') BB.attachAce(S, t); });   // 乱数は固定（保存前にロードし直しても同じチーム）
      opp = t.roster;
      round = T.round;
      label = (kind === 'pref' ? BB.prefExam(S.pref) + ' ' : kind === 'space' ? '宇宙大会 ' : kind === 'world' ? '世界大会 ' : '全国大会 ') + BB.roundName(T, T.round);
    }
    var m = BB.createMatch({
      kind: kind, label: label, round: round, year: S.year, usHome: kind === 'practice' ? false : undefined, noCold: kind === 'nat' || kind === 'world' || kind === 'space' || (kind === 'pref' && round === BB.lastRound(S.season.pref)),
      us: (function () { var u = BB.ourSide(S); if (kind === 'world') u.name = '日本'; if (kind === 'space') u.name = '地球'; return u; })(), them: { name: opp.name, pref: opp.pref, players: opp.players, lineup: opp.lineup, pitcher: BB.normalizeTeam(opp).pitcher, relievers: (opp.relievers || []).slice(), str: opp.str }
    });
    if (kind === 'practice') {
      m.tokkun = true; m.usHome = false; m.half = 'top';
      var tp = BB.byId(S)[tokkunPid] || S.players[0];
      m.us.lineup = [{ pid: tp.id, pos: tp.pos }]; m.tokkunPid = tp.id;
      m.box = {}; m.box[tp.id] = BB.emptyStats(); m.box[tp.id].seq = [];
    }
    S.match = m;
    return m;
  };

  // ---------- 試合終了処理 ----------
  BB.finishMatch = function (S) {
    var m = S.match; if (!m || !m.finished) return null;
    var by = BB.byId(S);
    // 通算成績へ反映（特訓は試合ではないので成績に入れない）
    if (!m.tokkun) m.us.lineup.forEach(function (e) {
      var p = by[e.pid]; if (!p) return;
      var b = m.box[e.pid];
      var add = {}; for (var k in b) if (typeof b[k] === 'number') add[k] = b[k];
      add.G = 1;
      BB.addStats(p.stats, add);
      p.log.push({ year: S.year, label: m.label, opp: m.them.name, seq: b.seq.slice(), H: b.H, AB: b.AB, HR: b.HR, RBI: b.RBI });
    });
    var rec = {
      year: S.year, kind: m.kind, label: m.label, opp: m.them.name, oppPref: m.them.pref,
      us: m.R.us, them: m.R.them, result: m.winner === 'us' ? '勝' : (m.winner === 'them' ? '負' : '分'),
      innings: m.inning, line: { us: m.line.us.slice(), them: m.line.them.slice() }, usHome: m.usHome,
      H: { us: m.H.us, them: m.H.them }, E: { us: m.E.us, them: m.E.them },
      box: m.us.lineup.map(function (e) { var b = m.box[e.pid]; var p = by[e.pid]; return { pid: e.pid, name: p ? p.name : '?', pos: e.pos, seq: b.seq.slice(), PA: b.PA, AB: b.AB, H: b.H, HR: b.HR, RBI: b.RBI, R: b.R, BB: b.BB + b.HBP, SO: b.SO, SB: b.SB, D: b.D, T: b.T, SF: b.SF, SH: b.SH }; })
    };
    S.season.games.push(rec);
    var out = { rec: rec };
    out.growth = BB.applyGrowth(S, m, m.kind !== 'practice');
    out.awaken = BB.rollAwakening(S, m);
    if (!m.tokkun && m.kind !== 'practice') BB.rollAptitude(S, m, out.growth);
    S.season.lastGrowth = { label: m.label, opp: m.them.name, official: m.kind !== 'practice', win: m.winner === 'us', growth: out.growth, awaken: out.awaken };
    if (out.awaken.length) {
      S.awakenLog = S.awakenLog || [];
      out.awaken.forEach(function (a) { S.awakenLog.push({ year: S.year, label: m.label, pid: a.pid, name: a.name, ups: a.ups }); });
    }
    if (m.kind === 'practice') {
      S.season.practice = rec;
      S.season.growth = out.growth;
      S.season.tokkunLog = S.season.tokkunLog || [];
      S.season.tokkunLog.push({ pid: m.tokkunPid, name: (by[m.tokkunPid] || {}).name || '', seq: (m.box[m.tokkunPid] || { seq: [] }).seq.slice() });
      S.season.tokkunLeft = Math.max(0, BB.tokkunLeft(S) - 1);
      if (S.season.tokkunLeft <= 0) S.phase = 'summer';
    } else {
      var T = S.season[m.kind];
      // 引き分けは発生しない（タイブレーク）
      BB.advanceBracket(T, m.R.us, m.R.them);
      if (!T.alive) {
        if (T.champion && m.kind === 'pref') {
          S.season.nat = BB.makeBracket(S, 'nat');
          S.phase = 'nat';
          out.advance = 'nat';
        } else if (T.champion && m.kind === 'nat' && m.R.us - m.R.them >= BB.WORLD_MARGIN) {
          // 全国大会の決勝で5点差以上をつけて優勝：そのまま世界大会へ（終わったらいつもどおり引退・ドラフトへ）
          S.season.result = 'champion';
          S.season.world = BB.makeWorldBracket(S);
          S.phase = 'world';
          out.advance = 'world';
        } else if (T.champion && m.kind === 'world' && m.R.us - m.R.them >= BB.SPACE_MARGIN) {
          // 世界大会の決勝で5点差以上をつけて優勝：そのまま宇宙大会へ（地球代表）
          S.season.result = 'champion'; S.season.worldResult = 'champion';
          S.season.space = BB.makeSpaceBracket(S);
          S.phase = 'space';
          out.advance = 'space';
        } else {
          BB.completeBracket(T);
          S.phase = 'over';
          BB.releaseSpecials(S);
          if (m.kind === 'space') { S.season.spaceResult = T.champion ? 'champion' : 'lost'; S.season.result = 'champion'; }
          else if (m.kind === 'world') { S.season.worldResult = T.champion ? 'champion' : 'lost'; S.season.result = 'champion'; }
          else S.season.result = m.kind === 'nat' && T.champion ? 'champion' : 'lost';
          out.over = true;
        }
      }
    }
    S.match = null;
    return out;
  };

  BB.enterTournament = function (S) {
    if (S.phase !== 'summer') return;
    S.season.pref = BB.makeBracket(S, 'pref');
    S.phase = 'pref';
  };

  BB.seasonResultText = function (S, season) {
    season = season || S.season;
    if (season.space) {
      var SP = season.space;
      if (SP.champion) return '宇宙大会 優勝（宇宙一）';
      return '世界大会 優勝／宇宙大会 ' + BB.roundName(SP, SP.finishedRound != null ? SP.finishedRound : SP.round) + '敗退';
    }
    if (season.world) {
      var W = season.world;
      if (W.champion) return '世界大会 優勝（世界一）';
      return '全国大会 優勝／世界大会 ' + BB.roundName(W, W.finishedRound != null ? W.finishedRound : W.round) + '敗退';
    }
    if (season.nat) {
      var T = season.nat;
      if (T.champion) return '全国大会 優勝';
      return '全国大会 ' + BB.roundName(T, T.finishedRound != null ? T.finishedRound : T.round) + '敗退';
    }
    if (season.pref) {
      var P = season.pref;
      if (P.alive) return BB.prefExam(S.pref) + ' ' + BB.roundName(P, P.round) + '進出';
      return BB.prefExam(S.pref) + ' ' + BB.roundName(P, P.finishedRound) + '敗退';
    }
    return '大会前';
  };

  // ---------- 練習試合による成長 ----------
  // 打撃結果ごとの成長量（数値の上限100、弾道は4）
  BB.GROWTH_RULES = [
    { key: '1B', label: '単打', gain: { meet: 2 } },
    { key: '2B', label: '二塁打', gain: { meet: 2, power: 2, speed: 1 } },
    { key: '3B', label: '三塁打', gain: { meet: 2, power: 1, speed: 3 } },
    { key: 'HR', label: '本塁打', gain: { power: 12, meet: 2, traj: 1 } },
    { key: 'BB', label: '四死球', gain: { meet: 1 } },
    { key: 'SB', label: '盗塁成功', gain: { speed: 3 } },
    { key: 'SH', label: '犠打', gain: { meet: 1 } },
    { key: 'SF', label: '犠飛', gain: { power: 2 } }
  ];
  BB.DEF_GROWTH_RULES = [
    { key: 'GP', label: '好守備', gain: { field: 2, catch: 1 } },
    { key: 'PO4', label: 'アウト処理（4つごと）', gain: { catch: 1 } },
    { key: 'CSK', label: '盗塁刺', gain: { arm: 2 } }
  ];
  // official=true のとき公式戦（成長判定：各成長ポイントが確率で発生）
  // 成長履歴：いつ・何で・身長と体重・能力の変化を、選手ごとに残す（個人画面の「成長履歴」）
  // プロでの伸び（隠し）：高校での伸びやすさ（体格と個体差）からそのまま決める
  BB.proPotential = function (p) {
    var ks = BB.bodyKeys || ['meet', 'power', 'speed'], sum = 0;
    ks.forEach(function (k) { sum += Math.log(BB.ease(p, k, true)) / 0.32; });
    return BB.clamp(sum / ks.length * 0.9, -2.2, 2.4);   // 体格と天才かどうかだけで決まる（乱数なし）
  };
  BB.logGrowth = function (p, year, label, s, h0, w0) {
    var keys = Object.keys(s || {}).filter(function (k) { return s[k]; });
    var dh = h0 != null ? Math.round((p.ht - h0) * 10) / 10 : 0, dw = w0 != null ? Math.round((p.wt - w0) * 10) / 10 : 0;
    if (!keys.length && !dh && !dw) return;
    p.growthLog = p.growthLog || [];
    var o = {}; keys.forEach(function (k) { o[k] = s[k]; });
    p.growthLog.push({ y: year, label: label, ht: p.ht, wt: p.wt, dh: dh, dw: dw, s: o });
    if (p.growthLog.length > 80) p.growthLog.splice(0, p.growthLog.length - 80);
  };
  // 特訓の凡退の飛距離（単位はゲーム内の距離）からパワーの成長ポイント：内野ゴロ・ポップは0、外野フライは2、フェンス際は3
  // 特訓の成長量（打撃結果1回ごと。積み重なる）。弾道は本塁打で50%の確率で+1
  BB.TOKKUN_RULES = [
    { key: '1B', label: '単打', gain: { meet: 2 } },
    { key: '2B', label: '二塁打', gain: { meet: 2, power: 3, speed: 2 } },
    { key: '3B', label: '三塁打', gain: { meet: 2, power: 3, speed: 4 } },
    { key: 'HR', label: '本塁打', gain: { meet: 2, power: 5, traj: 1 } },
    { key: 'BB', label: '四死球', gain: { meet: 1 } },
    { key: 'CYCLE', label: 'サイクルヒット達成', gain: { meet: 4, power: 4, speed: 4, traj: 1 } }
  ];
  BB.tokkunPowerPts = function (d) { return d < 150 ? 0 : Math.min(3, Math.floor((d - 150) / 65) + 1); };
  // 守備適性の向上：その守備位置で試合に出ていると、試合後に適性が1段階上がることがある（G→F→…→A）。
  //   上がりやすさ＝適性が低いほど上がりやすい（Aに近いほど上がりにくい）×その試合の守備機会（刺殺・失策が多いほど経験になる）×守備力。左投げが守れない位置（捕・二・三・遊）は対象外
  BB.APT_UP_BASE = { G: 0.20, F: 0.19, E: 0.17, D: 0.15, C: 0.12, B: 0.08 };
  BB.rollAptitude = function (S, m, growth) {
    var by = BB.byId(S), ups = [];
    m.us.lineup.forEach(function (e) {
      var p = by[e.pid]; if (!p || !e.pos || e.pos === '指' || e.pos === '投' || !BB.FIELD_POS || BB.FIELD_POS.indexOf(e.pos) < 0) return;
      if (p.throws === 'L' && ['捕', '二', '三', '遊'].indexOf(e.pos) >= 0) return;
      var cur = BB.aptOf(p, e.pos), base = BB.APT_UP_BASE[cur]; if (!base) return;
      var db = (m.dbox && m.dbox[e.pid]) || { PO: 0, E: 0 }, chances = (db.PO || 0) + (db.E || 0);
      var pr = base * (0.7 + 0.12 * Math.min(5, chances)) * (0.75 + p.field * 0.005); // 守備機会0で0.7倍、5回以上で1.3倍。守備力50で1.0倍
      if (!chance(pr)) return;
      var to = BB.APT_LETTERS[BB.APT_LETTERS.indexOf(cur) - 1];
      p.apt[e.pos] = to; var u = { pid: p.id, name: p.name, pos: e.pos, from: cur, to: to }; ups.push(u);
      var g = (growth || []).filter(function (x) { return x.pid === p.id; })[0]; if (g) g.apt = u;
    });
    return ups;
  };
  BB.applyGrowth = function (S, m, official) {
    var by = BB.byId(S), res = [];
    m.us.lineup.forEach(function (e, li) {
      var p = by[e.pid]; if (!p) return;
      var b = m.box[e.pid];
      var db = (m.dbox && m.dbox[e.pid]) || { PO: 0, GP: 0, E: 0, CSK: 0 };
      var counts = { '1B': b.H - b.D - b.T - b.HR, '2B': b.D, '3B': b.T, HR: b.HR, BB: b.BB + b.HBP, SB: b.SB, SH: b.SH, SF: b.SF, GP: db.GP, PO4: Math.floor(db.PO / 4), CSK: db.CSK };
      var before = { traj: p.traj }; BB.STAT_KEYS.forEach(function (k) { before[k] = p[k]; });
      var reasons = [];
      if (m.tokkun) {
        // 特訓：結果1回ごとに、指定量（平均的な選手の平均）を軸に、体格・個体差・上限までの余地の確率表で引く
        var outs = (m.tkOut || []).filter(function (o) { return o.pid === e.pid; });
        var add = function (label, n, ups) { var t = Object.keys(ups).filter(function (k) { return ups[k]; }).map(function (k) { return BB.STAT_LABEL[k] + '+' + ups[k] + (BB.isG(p, k) ? '（天才）' : ''); }).join(' '); if (t) reasons.push({ label: label, n: n, text: t }); };
        BB.TOKKUN_RULES.forEach(function (rule) {
          var n = rule.key === 'CYCLE' ? (m.tkCycle === e.pid ? 1 : 0) : (counts[rule.key] || 0); if (!n) return;
          var ups = {};
          for (var i = 0; i < n; i++) for (var k in rule.gain) {
            var up;
            if (k === 'traj') continue;   // 弾道は下でまとめて判定（特訓1回で+1まで）
            up = BB.tokkunGrow(p, k, rule.gain[k]);
            ups[k] = (ups[k] || 0) + up;
            if (rule.key === '1B' && k === 'meet' && chance(0.3)) ups.power = (ups.power || 0) + BB.tokkunGrow(p, 'power', 1);   // 特訓の単打：ときどきパワーも上がる
          }
          add(rule.label, n, ups);
        });
        var u1 = {}, u2 = {};
        outs.forEach(function (o) {
          u1.meet = (u1.meet || 0) + BB.tokkunGrow(p, 'meet', 1);
          var pts = BB.tokkunPowerPts(o.d);
          if (!pts && o.d >= 105 && chance(0.3)) pts = 1;   // 特訓だけ：飛距離の短い外野フライでも、ときどきパワーが身につく
          if (pts) u2.power = (u2.power || 0) + BB.tokkunGrow(p, 'power', pts);
        });
        add('凡退（バットに当たった）', outs.length, u1); add('凡退の飛距離', outs.length, u2);
        // 弾道：打球の質（本塁打・二塁打・三塁打・大きな外野フライ）ごとに低確率で判定。特訓1回で最高でも+1（パワーが高いほど出やすい）
        var tm = BB.trajPowerMul(before.power), th = false;
        for (var q = 0; q < counts.HR; q++) if (chance(0.25 * tm)) th = true;
        for (q = 0; q < counts['2B']; q++) if (chance(BB.TRAJ_UP.D2 * tm)) th = true;
        for (q = 0; q < counts['3B']; q++) if (chance(BB.TRAJ_UP.D3 * tm)) th = true;
        outs.forEach(function (o) { if (o.d >= BB.TRAJ_UP.FLY_DIST && chance(BB.TRAJ_UP.FLY * tm)) th = true; });
        if (th) { var tg = BB.grow(p, 'traj', 1); if (tg) reasons.push({ label: '打球の質', n: 1, text: '弾道+' + tg }); }
      } else {
        // 公式戦：成長は打席ごとに判定して、成長量を小数のまま計算し、全打席ぶんを合算してから最後に四捨五入して整数にする
        //   （各打席で整数にしてしまうと、小さな成長が何度あっても0になってしまうため）。同じ打席の判定は1回だけ（engine の m.paEv に1打席1件）
        var acc = { meet: 0, power: 0, speed: 0, arm: 0, field: 0, catch: 0 };
        var evsP = (m.paEv || []).filter(function (x) { return x.pid === e.pid; });
        var pPt = BB.OFFICIAL_GROWTH * BB.OFFICIAL_HIT_SCALE;                          // 成長ポイント1つあたりの発生確率（ヒットなど）
        var fr = function (k, pts, pr) {                                              // ポイントを1つずつ判定し、身についた数×伸びやすさ（体格・個体差・上限までの余地）を小数のまま返す
          var n = 0; for (var q = 0; q < pts; q++) if (chance(pr)) n++;
          return n ? n * BB.ease(p, k) * BB.growSlope(before[k]) : 0;
        };
        var rule = {}; BB.GROWTH_RULES.forEach(function (r) { rule[r.key] = r.gain; });
        evsP.forEach(function (x) {
          if (x.k === 'OUT') {
            // 凡退（バットに当たった）でもミート・パワーが成長する。期待値は特訓の約1/3（確率も成長量も、それぞれ√(1/3)倍＝約0.58倍）
            var sc = BB.OFFICIAL_OUT_SCALE;
            if (chance(sc)) acc.meet += BB.tokkunExpect(BB.tokkunMu(p, 'meet', 1)) * sc;
            var pts = BB.tokkunPowerPts(x.d); if (pts && chance(sc)) acc.power += BB.tokkunExpect(BB.tokkunMu(p, 'power', pts)) * sc;
            return;
          }
          var g = rule[x.k]; if (!g) return;
          for (var k in g) { if (k === 'traj') continue; acc[k] += fr(k, g[k], pPt); }
          if (x.k === '1B' && chance(BB.SINGLE_POWER_P)) acc.power += 1;             // 単打1本につき、10%でパワー+1（1本ごとに独立。長打には適用しない）
        });
        if (counts.SB) for (var sbI = 0; sbI < counts.SB; sbI++) acc.speed += fr('speed', rule.SB.speed, BB.OFFICIAL_GROWTH); // 盗塁成功（打席ではないので1回ごとに）
        // 弾道：本塁打のたびに50%で+1
        var tmul = BB.trajPowerMul(before.power), trajHit = false;   // 弾道は、1試合で上がるのは+1まで（どのきっかけでも、複数回当たっても+1）
        for (var hh = 0; hh < counts.HR; hh++) if (chance(BB.HR_TRAJ_P * tmul)) trajHit = true;
        for (var d2 = 0; d2 < counts['2B']; d2++) if (chance(BB.TRAJ_UP.D2 * tmul)) trajHit = true;   // 二塁打・三塁打・大きな外野フライでも、低い確率で弾道+1（パワーが高いほど出やすい）
        for (var d3 = 0; d3 < counts['3B']; d3++) if (chance(BB.TRAJ_UP.D3 * tmul)) trajHit = true;
        evsP.forEach(function (x) { if (x.k === 'OUT' && x.d >= BB.TRAJ_UP.FLY_DIST && chance(BB.TRAJ_UP.FLY * tmul)) trajHit = true; });
        if (trajHit) BB.grow(p, 'traj', 1);
        //   // 試合後：本塁打1本あたり33%で弾道+1
        // 守備・肩・捕球：試合の内容に関係なく、試合に出た選手ごとに独立して完全ランダムで成長（期待値はミート・パワー・走力と同程度）
        ['field', 'arm', 'catch'].forEach(function (k) { if (chance(BB.DEF_GROWTH.p)) acc[k] += BB.DEF_GROWTH.g * BB.ease(p, k) * BB.growSlope(before[k]); });
        // 走力：安打・盗塁での成長に加えて、試合に出た選手ごとに独立してランダムでも成長（走力が伸びにくすぎたため）
        if (chance(BB.SPEED_GROWTH.p)) acc.speed += BB.SPEED_GROWTH.g * BB.ease(p, 'speed') * BB.growSlope(before.speed);
        // サイクルヒット（1試合で単打・二塁打・三塁打・本塁打）のボーナス：特訓と同じ成長量（ミート・パワー・走力+4相当、弾道+1）
        if (m.cycleBy && m.cycleBy[e.pid]) {
          var cyc = BB.TOKKUN_RULES.filter(function (r) { return r.key === 'CYCLE'; })[0], cu = {};
          if (cyc) for (var ck in cyc.gain) { cu[ck] = ck === 'traj' ? BB.grow(p, 'traj', 1) : BB.tokkunGrow(p, ck, cyc.gain[ck]); }
          var ct = Object.keys(cu).filter(function (k) { return cu[k]; }).map(function (k) { return BB.STAT_LABEL[k] + '+' + cu[k]; }).join(' ');
          reasons.push({ label: 'サイクルヒット達成', n: 1, text: ct || '（上限）' });
        }
        // 合算してから四捨五入し、その能力の上限まで
        BB.STAT_KEYS.forEach(function (k) {
          var gi = Math.round(acc[k] * BB.OFFICIAL_ALL_SCALE * (BB.OFFICIAL_STAT_SCALE[k] || 1) + 1e-9); if (gi <= 0) return;   // 小数第1位を四捨五入（浮動小数の誤差で0.5がずれないよう極小値を足す）
          var cap = Math.floor(BB.capOf(p, k)); if (p[k] >= cap) return;
          p[k] = Math.min(cap, p[k] + gi);
        });
      }
      // 本塁打を打った試合は、パワーが全く上がらないことがないようにする（上限に達していなければ最低+1）
      if (!m.tokkun && counts.HR > 0 && p.power === before.power && p.power < Math.floor(BB.capOf(p, 'power'))) { p.power++; reasons.push({ label: '本塁打（最低保証）', n: counts.HR, text: 'パワー+1' + (BB.isG(p, 'power') ? '（天才）' : '') }); }
      if (p.traj > before.traj + 1) p.traj = before.traj + 1;   // 公式戦：弾道は1試合で+1まで（サイクルヒットのボーナスと重なっても）
      var after = { traj: p.traj }; BB.STAT_KEYS.forEach(function (k) { after[k] = p[k]; });
      var dlt = {}; ['traj'].concat(BB.STAT_KEYS).forEach(function (k) { if (after[k] !== before[k]) dlt[k] = after[k] - before[k]; });
      BB.logGrowth(p, S.year, m.label + '（' + m.them.name + '戦）', dlt);
      res.push({ pid: p.id, name: p.name, pos: e.pos, no: m.tokkun ? 0 : li + 1, seq: b.seq.slice(), sb: counts.SB || 0, before: before, after: after, reasons: reasons });
    });
    return res;
  };

  // ---------- 引退・評価・ドラフト ----------
  BB.evaluate = function (p, S) {
    var ab = p.meet * 0.24 + p.power * 0.24 + p.speed * 0.13 + p.arm * 0.1 + p.field * 0.13 + p.catch * 0.08 + (p.traj - 2) * 2.5 + 8;
    if (p.pos === '捕' || p.pos === '遊') ab += 2.5;
    if (p.pos === '中' || p.pos === '二') ab += 1;
    // 能力7：成績3 の割合で評価する。成績は能力と同じ目盛りに直す（OPS・本塁打・盗塁）。打席が少ないほど能力の評価に寄せる
    var s = p.stats, c = BB.calc(s), statScore = ab;
    if (s.PA >= 1) {
      var rel = clamp(s.PA / 40, 0, 1);
      var raw = clamp(62 + (c.ops - 0.72) * 55 + s.HR * 1.4 + s.SB * 0.3, 30, 110);
      statScore = rel * raw + (1 - rel) * ab;
    }
    var statBonus = (statScore - ab) * 0.3;
    var team = 0;
    if (S && S.season) {
      if (S.season.result === 'champion') team = 3;
      else if (S.season.nat) team = 1.5;
    }
    var total = ab + statBonus + team;
    return { ability: Math.round(ab * 10) / 10, stat: Math.round(statBonus * 10) / 10, team: team, total: Math.round(total * 10) / 10 };
  };
  BB.evalLabel = function (t) {
    if (t >= 88) return '超高校級';
    if (t >= 81) return 'ドラフト上位候補';
    if (t >= 75) return 'プロ注目';
    if (t >= 68) return '有望株';
    if (t >= 58) return '主力級';
    if (t >= 50) return 'レギュラー級';
    return '控え';
  };
  BB.DRAFT_LINE = [88, 84, 81, 78.5, 76.5, 74.5, 71]; // ドラフト1位〜6位・育成の評価ライン（調整用）
  BB.DRAFT_LABEL = ['ドラフト1位', 'ドラフト2位', 'ドラフト3位', 'ドラフト4位', 'ドラフト5位', 'ドラフト6位', '育成ドラフト'];
  function draftRankFor(total) {
    var t = total + BB.gauss() * 2.2;
    var D = BB.DRAFT_LINE;
    for (var i = 0; i < D.length; i++) if (t >= D[i]) return i + 1; // 7 = 育成
    return 0;
  }

  // 大会終了 → 引退処理（プロ成績確定 → ドラフト → 記録）
  BB.retireSeniors = function (S) {
    if (S.phase !== 'over') return S.pending;
    // 1) 既存のプロ選手の今季成績を確定（この年度のシーズン終了）
    var proReport = BB.simulateProSeason(S, S.year);
    // 2) 3年生の評価・ドラフト
    var seniors = S.players.filter(function (p) { return p.grade === 3; });
    var list = seniors.map(function (p) {
      var ev = BB.evaluate(p, S);
      var rank = draftRankFor(ev.total);
      return { p: p, ev: ev, rank: rank };
    });
    // 同一球団の重複は避けて割り当て
    var teamsUsed = {};
    if (S.testQuota) {   // テスト版：その年にプロ入りする人数が quota に満たなければ、評価の高い3年生から順に育成〜下位指名にする
      var have = list.filter(function (x) { return x.rank; }).length;
      list.filter(function (x) { return !x.rank; }).sort(function (a, b) { return b.ev.total - a.ev.total; }).slice(0, Math.max(0, S.testQuota - have)).forEach(function (x) { x.rank = ri(4, 7); });
      list.filter(function (x) { return x.rank; }).sort(function (a, b) { return b.ev.total - a.ev.total; }).slice(S.testQuota).forEach(function (x) { x.rank = 0; });   // 多すぎれば評価の低い方から外す
    }
    list.sort(function (a, b) { return (a.rank || 99) - (b.rank || 99) || b.ev.total - a.ev.total; });
    var retireeData = list.map(function (x) {
      var p = x.p;
      var snapshot = { traj: p.traj }; BB.STAT_KEYS.forEach(function (k) { snapshot[k] = p[k]; });
      var base = {
        id: p.id, name: p.name, pos: p.pos, bats: p.bats, throws: p.throws, school: S.school, gradYear: S.year,
        enrollYear: p.enrollYear, ht: p.ht, wt: p.wt, genius: p.genius || null, geniusX: (p.geniusX || []).slice(), title: p.title || null, apt: p.apt ? JSON.parse(JSON.stringify(p.apt)) : null, hsAbility: snapshot, pitScore: (p.pos === '投' && p.pit) ? clamp(0.5 * (p.pit.v - 60) + 0.3 * p.pit.c + 0.2 * p.pit.sta, 20, 95) : null, hsStats: JSON.parse(JSON.stringify(p.stats)), hsHL: (p.log || []).slice().sort(function (u, v) { var sc = function (g) { return g.HR * 5 + g.RBI * 2 + g.H * 2 - (g.AB - g.H) * 0.2; }; return sc(v) - sc(u); }).slice(0, 3).filter(function (g) { return g.H > 0; }).map(function (g) { return { label: g.label, opp: g.opp, AB: g.AB, H: g.H, HR: g.HR, RBI: g.RBI }; }), eval: x.ev, evalLabel: BB.evalLabel(x.ev.total)
      };
      if (x.rank) {
        var team = BB.ensureProLeague(S).us;   // 卒業生は、自校のプロチームに入る
        var pro = Object.assign({}, base, {
          draftYear: S.year, draftRank: x.rank, draftLabel: BB.DRAFT_LABEL[x.rank - 1], draftTeam: team,
          team: team, teamHistory: [{ year: S.year + 1, team: team }], ability: BB.proEntryAbility(snapshot),
          potential: BB.proPotential(p), birthYear: S.year - 18, ikusei: x.rank === 7, status: x.rank === 7 ? '育成' : '現役',
          seasons: [], retireYear: null, zeroYears: 0
        });
        S.pros.push(pro);
        return { id: p.id, name: p.name, pos: p.pos, ev: x.ev, evalLabel: base.evalLabel, rank: x.rank, label: pro.draftLabel, team: team, ability: snapshot, stats: base.hsStats };
      }
      S.alumni.push(base);
      return { id: p.id, name: p.name, pos: p.pos, ev: x.ev, evalLabel: base.evalLabel, rank: 0, ability: snapshot, stats: base.hsStats };
    });
    // 3) 年度記録
    S.history.push({
      year: S.year, score: BB.seasonScore(S.season), result: S.season.spaceResult === 'champion' ? '宇宙一' : S.season.space ? '世界一（宇宙大会 ' + BB.roundName(S.season.space, S.season.space.finishedRound != null ? S.season.space.finishedRound : S.season.space.round) + '敗退）' : S.season.worldResult === 'champion' ? '世界一' : (S.season.result === 'champion' ? (S.season.world ? '全国優勝（世界大会 ' + BB.roundName(S.season.world, S.season.world.finishedRound != null ? S.season.world.finishedRound : S.season.world.round) + '敗退）' : '全国優勝') : BB.seasonResultText(S)),
      games: S.season.games.slice(), practice: S.season.practice,
      retirees: retireeData.map(function (r) { return { id: r.id, name: r.name, pos: r.pos, rank: r.rank, team: r.team || null }; })
    });
    S.players = S.players.filter(function (p) { return p.grade !== 3; });
    S.lineup = S.lineup.filter(function (e) { return S.players.some(function (p) { return p.id === e.pid; }); });
    S.phase = 'retire';
    S.pending = { retirees: retireeData, proReport: proReport, year: S.year, result: S.history[S.history.length - 1].result };
    return S.pending;
  };

  // ---------- 新年度 ----------
  // 設定から学校名・都道府県を変える。学校名はすぐ（組み合わせ表の自校の名前も）。
  // 都道府県は大会前（春の特訓〜大会直前）ならすぐ、大会中・大会後なら次の年度（次の特訓）から
  BB.setSchoolInfo = function (S, name, pref) {
    name = (name || '').trim();
    if (name && name !== S.school) {
      var old = S.school; S.school = name;
      ['pref', 'nat'].forEach(function (k) { var T = S.season && S.season[k]; if (T && T.teams) T.teams.forEach(function (t) { if (t.us) t.name = name; }); });
      if (S.match && S.match.us) S.match.us.name = name;
      S.players.forEach(function (p) { if (p.school === old) p.school = name; });
    }
    if (pref && BB.PREFS.indexOf(pref) >= 0) {
      if (S.phase === 'preseason' || S.phase === 'summer') { S.pref = pref; S.prefNext = null; }
      else S.prefNext = pref === S.pref ? null : pref;
    }
  };
  // 新入生の強さ：基準・ばらつき（能力ごと）・突出した選手の出現率と上乗せ。ばらつきを小さく、とても強い選手はごくまれ（6能力の平均が60以上は約1.5%＝部員候補9人×約10年に1人程度）
  BB.FRESH = { base: 41, spread: 8, star: 0.03, bonus: 11 };
  BB.FRESH_BODY = { ht: 1.5, sd: 1.15 };   // 新入生の身長：平均を+1.5cm、ばらつきを1.15倍

  // ---------- 強豪度・スカウトレベル・特殊な新入生（自校のみ。強豪度の数値そのものは画面に出さない） ----------
  BB.SCOUT = {
    order: ['E', 'D', 'C', 'B', 'A'],
    thr: { A: 32, B: 20, C: 11, D: 4.5 },                 // 隠し：強豪度がこれ以上でそのレベル
    starMul: { A: 1.5, B: 1.3, C: 1.15, D: 1.0, E: 0.9 }, // 通常の新入生の「ずば抜けた子」の出やすさにだけ小さく効く（天才の確率・基本の生成は不変）
    // 特殊な新入生（C以上）：種類ごとの1年あたりの出現率。3種を合わせて A≈0.51 / B≈0.33 / C≈0.18 人/年
    spP: { A: 0.17, B: 0.11, C: 0.06, D: 0, E: 0 },
    types: ['スタメン確約', 'ショートスタメン確約', '4番確約'],
    base: 4.5, decay: 0.65, proW: 0.8, proCap: 12
  };
  BB.SPECIAL_TYPES = BB.SCOUT.types;
  // 1年の夏の結果から強豪度への加点（県予選の敗退ラウンド／全国大会の敗退ラウンド／優勝）
  var SC_PREF = [-1, 0.5, 2.5, 5], SC_NAT = [8, 9, 10, 12, 14];   // 全国：1回戦・2回戦・準々決勝・準決勝・決勝で敗退
  BB.seasonScore = function (season) {
    if (!season) return 0;
    var T;
    if (season.space && season.space.champion) return 26;   // 宇宙一
    if (season.world && season.world.champion) return 22;   // 世界一
    if (season.nat) { T = season.nat; if (T.champion) return 18; var r = T.finishedRound != null ? T.finishedRound : T.round; return SC_NAT[Math.max(0, Math.min(SC_NAT.length - 1, r + (BB.lastRound(T) < 4 ? 1 : 0)))]; }   // 以前の16校のセーブは、1回戦＝2回戦の扱い
    if (season.pref) { T = season.pref; var q = T.finishedRound != null ? T.finishedRound : T.round; return SC_PREF[Math.max(0, Math.min(3, q))]; }
    return 0;
  };
  // 強豪度：自校の夏の成績（新しい年ほど重い）＋自校から出たプロ入りの累計。ほかの学校には関係しない
  BB.calcPrestige = function (S) {
    var C = BB.SCOUT, v = C.base, w = 1, i;
    for (i = (S.history || []).length - 1; i >= 0; i--) { v += (S.history[i].score || 0) * w; w *= C.decay; }
    v += C.proW * Math.min(C.proCap, (S.pros || []).length);
    return Math.max(0, v);
  };
  BB.scoutLevelOf = function (v) { var C = BB.SCOUT; return v >= C.thr.A ? 'A' : v >= C.thr.B ? 'B' : v >= C.thr.C ? 'C' : v >= C.thr.D ? 'D' : 'E'; };
  BB.updateScout = function (S) { S.prestige = BB.calcPrestige(S); S.scoutLevel = BB.scoutLevelOf(S.prestige); return S.scoutLevel; };
  // 特殊な新入生：能力は役割とは無関係（ふつうの新入生と同じ分布で、別の守備位置の傾きで作ってから役割の守備位置を与える）。補正・下限・やり直しはしない
  BB.genSpecial = function (S, type, usedPos) {
    var fp = BB.pick(BB.FIELD_POS);
    var p = BB.genPlayer({ grade: 1, pos: fp, base: BB.FRESH.base, spread: BB.FRESH.spread, statOff: BB.STAT_OFF_FRESH, bodyOpt: BB.FRESH_BODY, rareTall: true, fewBoth: true, year: S.year, school: S.school, used: S.usedNames });
    // 天才の抽選は、新入生の候補全員まとめて beginNewYear の最後で行う（FRESH_GENIUS_P）
    // 守備位置は、同じセットのほかの新入生（usedPos）と被らないものから選ぶ
    var freePos = BB.FIELD_POS.filter(function (pp) { return !usedPos || usedPos.indexOf(pp) < 0; });
    var pos = type === 'ショートスタメン確約' ? '遊' : BB.pick(freePos.length ? freePos : BB.FIELD_POS);
    if (pos !== p.pos) {
      p.pos = pos;
      if (p.throws === 'L' && ['捕', '二', '三', '遊'].indexOf(pos) >= 0) p.throws = 'R';
      BB.genAptitude(p);
    }
    p.special = { type: type, locked: true, since: S.year };
    return p;
  };
  BB.rollSpecials = function (S) {
    var pr = BB.SCOUT.spP[S.scoutLevel] || 0, out = [];
    if (pr <= 0) return out;
    BB.SCOUT.types.forEach(function (t) { if (chance(pr)) out.push(t); });
    return out;
  };
  // 起用の制限（入部した年の夏の大会がすべて終わるまで）
  BB.lockedSpecials = function (players) { return players.filter(function (p) { return p.special && p.special.locked; }); };
  BB.lineupViolations = function (S, lineup) {
    var out = [], by = {};
    lineup.forEach(function (e, i) { by[e.pid] = { e: e, i: i }; });
    BB.lockedSpecials(S.players).forEach(function (p) {
      var x = by[p.id], t = p.special.type;
      if (!x) out.push(p.name + 'は、スタメンから外せません'); 
      else if (t === 'ショートスタメン確約' && x.e.pos !== '遊') out.push(p.name + 'は、ショートで起用する決まりです');
      else if (t === '4番確約' && x.i !== 3) out.push(p.name + 'は、4番で起用する決まりです');
    });
    return out;
  };
  // 制限に合うよう、オーダーを整える（おまかせ編成や、不整合の補正に使う）
  BB.enforceLineup = function (S, lineup) {
    var L = lineup.map(function (e) { return { pid: e.pid, pos: e.pos }; }), sp = BB.lockedSpecials(S.players), by = BB.byId(S);
    var locked = {}; sp.forEach(function (p) { locked[p.id] = 1; });
    function idx(pid) { for (var i = 0; i < L.length; i++) if (L[i].pid === pid) return i; return -1; }
    function ovr(pid) { var p = by[pid]; return p ? (p.meet + p.power + p.speed) : 0; }
    // 1) 全員をスタメンに：入っていない確約選手は、確約でない選手の枠（指名打者→いちばん打力の低い枠）に入れる
    sp.forEach(function (p) {
      if (idx(p.id) >= 0) return;
      var c = -1, best = 1e9;
      L.forEach(function (e, i) { if (locked[e.pid] || e.pos === '投') return; var v = ovr(e.pid) - (e.pos === '指' ? 1000 : 0); if (v < best) { best = v; c = i; } });
      if (c >= 0) L[c].pid = p.id;
    });
    // 2) ショート確約：遊撃の枠に置く（枠の選手と守備位置を入れ替える）
    sp.filter(function (p) { return p.special.type === 'ショートスタメン確約'; }).forEach(function (p) {
      var a = idx(p.id), b = -1; L.forEach(function (e, i) { if (e.pos === '遊') b = i; });
      if (a >= 0 && b >= 0 && a !== b) { var t = L[a].pos; L[a].pos = L[b].pos; L[b].pos = t; }
    });
    // 3) 4番確約：打順4番に置く（枠ごと入れ替える）
    sp.filter(function (p) { return p.special.type === '4番確約'; }).forEach(function (p) {
      var a = idx(p.id); if (a >= 0 && a !== 3 && L.length > 3) { var t = L[a]; L[a] = L[3]; L[3] = t; }
    });
    return L;
  };
  // 夏の大会が終わったら、その年に入部した確約選手の制限を解く（自動）。まだ続いている年は解かない
  BB.releaseSpecials = function (S) {
    var out = [];
    S.players.forEach(function (p) {
      if (p.special && p.special.locked) { p.special.locked = false; p.special.releasedYear = S.year; out.push(p.id); }
    });
    return out;
  };

  BB.beginNewYear = function (S) {
    if (S.phase !== 'retire') return null;
    S.year++;
    if (S.prefNext) { S.pref = S.prefNext; S.prefNext = null; }
    var growth = [];
    S.players.forEach(function (p) {
      p.grade++;
      var g = {};
      // 冬の間の成長：1年分の練習の伸び（伸びやすさを掛け、上限まで）と、体の変化（身長・体重）による能力の変化
      var h0 = p.ht, w0 = p.wt;
      BB.STAT_KEYS.forEach(function (k) { var base = BB.YEAR_GROWTH(); if (!base) return; var up = BB.grow(p, k, base); if (up) g[k] = up; });
      if (p.traj < 4 && chance(BB.TRAJ_UP.WINTER * BB.trajPowerMul(p.power))) { var tu = BB.grow(p, 'traj', 1); if (tu) g.traj = tu; }   // 冬の間にも、低い確率で弾道+1（パワーが高いほど出やすい）
      if (p.ht) {
        BB.growBody(p, p.grade - 1); // 学年はすでに上がっている
        var bc = BB.applyBodyChange(p);
        for (var bk in bc) g[bk] = (g[bk] || 0) + bc[bk];
      }
      BB.logGrowth(p, S.year, '冬の間の成長（' + (p.grade - 1) + '年生→' + p.grade + '年生）', g, h0, w0);
      growth.push({ id: p.id, name: p.name, g: g });
    });
    // 新入生：部員A〜Eの5セットをつくり、その中から1セットを選ぶ（ゲーム開始時と同じ）。ポジションの不足を補う
    // 引退した人数だけ1年生が入る（部員は常に10人）。不足している守備位置から埋める
    // 守備位置が空いたところを、順番はランダムに先に埋め、余った枠は、被る位置もランダムに選ぶ（同じ位置が3人になることはない）。
    //   毎年、どの位置が被るかが変わる（去年はセカンドが2人でも、今年はサードが2人、のように）
    var cnt = {};
    BB.FIELD_POS.forEach(function (pp) { cnt[pp] = 0; });
    S.players.forEach(function (p) { if (cnt[p.pos] != null) cnt[p.pos]++; });
    var count = Math.max(0, BB.ROSTER - S.players.length);
    var need = BB.FIELD_POS.filter(function (pp) { return cnt[pp] === 0; });
    BB.shuffle(need);
    var picks = need.slice(0, count);
    picks.forEach(function (pp) { cnt[pp]++; });
    while (picks.length < count) {
      // 新入生どうし（同じ1年生）で守備位置が被らないように、今回まだ選んでいない守備位置から選ぶ
      var open = BB.FIELD_POS.filter(function (pp) { return cnt[pp] < 2 && picks.indexOf(pp) < 0; });
      if (!open.length) open = BB.FIELD_POS.filter(function (pp) { return picks.indexOf(pp) < 0; });
      if (!open.length) open = BB.FIELD_POS.slice();
      var pk = open[Math.floor(Math.random() * open.length)];
      picks.push(pk); cnt[pk]++;
    }
    BB.updateScout(S);
    var starP = BB.FRESH.star * (BB.SCOUT.starMul[S.scoutLevel] || 1);
    S.freshSets = [0, 1, 2, 3, 4].map(function () {
      return picks.map(function (pos) {
        var star = chance(starP);
        var p = BB.genPlayer({ grade: 1, pos: pos, base: BB.FRESH.base + (star ? BB.FRESH.bonus : 0), spread: BB.FRESH.spread, statOff: BB.STAT_OFF_FRESH, bodyOpt: BB.FRESH_BODY, rareTall: true, fewBoth: true, year: S.year, school: S.school, used: S.usedNames });
        return p;
      });
    });
    // 特殊な新入生（スカウトレベルC以上）：5つのセットのどれかに、通常の1人と入れ替わる形で加わる（役割と能力は無関係）
    // ショートスタメン確約を先に入れる（後から入るほかの特殊な新入生が、遊撃手と被らないように）
    BB.rollSpecials(S).sort(function (x, y) { return (y === 'ショートスタメン確約') - (x === 'ショートスタメン確約'); }).forEach(function (t) {
      var si = Math.floor(Math.random() * S.freshSets.length), set = S.freshSets[si], cand = [];
      set.forEach(function (q, i) { if (!q.special) cand.push(i); });
      if (!cand.length) return;
      // ショートスタメン確約は、セットに遊撃手がいればその選手と入れ替える（1年生どうしで遊撃手が被らないように）
      var ss = t === 'ショートスタメン確約' ? cand.filter(function (i) { return set[i].pos === '遊'; }) : [];
      var ri = ss.length ? ss[0] : cand[Math.floor(Math.random() * cand.length)];
      var others = set.filter(function (q, j) { return j !== ri; }).map(function (q) { return q.pos; });
      set[ri] = BB.genSpecial(S, t, others);
    });
    // 天才：5セットの候補のどれかに天才が1人以上いる確率が FRESH_GENIUS_P（1/5）になるように、候補全員×3能力を同じ確率で独立に抽選する
    //   （天才のいるセットを選べば、およそ5年に1人の天才が入部する）
    var allF = [].concat.apply([], S.freshSets), nT = allF.length * BB.GENIUS_KINDS.length;
    if (nT) { var fe = 1 - Math.pow(1 - BB.FRESH_GENIUS_P, 1 / nT); allF.forEach(function (p) { BB.GENIUS_KINDS.forEach(function (k) { if (chance(fe)) BB.makeGenius(p, k); }); }); }
    S.season = S.season || {};
    S.springGrowthPending = growth;
    S.phase = 'freshmen';   // 新入部員を選ぶ
    S.pending = null;
    return { growth: growth, sets: S.freshSets };
  };
  // 選んだ1セットを部員に加えて、新しい年度を始める
  BB.chooseFreshmen = function (S, idx) {
    if (S.phase !== 'freshmen' || !S.freshSets) return null;
    var set = S.freshSets[idx] || S.freshSets[0], growth = S.springGrowthPending || [];
    set.forEach(function (p) { S.players.push(p); });
    S.lineup = BB.enforceLineup(S, BB.autoLineup(S.players));
    BB.startSeason(S);
    S.season.newcomers = set.map(function (p) { return p.id; });
    S.season.springGrowth = growth;
    S.freshSets = null; S.springGrowthPending = null; S.winterSeen = false;
    return { newcomers: set, growth: growth };
  };
  // ヘッドレス用（テスト・シミュレーション）：1セット目を自動で選ぶ
  BB.newYear = function (S) {
    if (!BB.beginNewYear(S)) return null;
    return BB.chooseFreshmen(S, 0);
  };

  // ---------- プロ野球シーズン生成 ----------
  // プロ入り時：高校での100超えはプロの水準では100として扱う（プロでの伸び次第）
  BB.proEntryAbility = function (snap) { var a = JSON.parse(JSON.stringify(snap)); BB.STAT_KEYS.forEach(function (k) { a[k] = Math.min(100, a[k]); }); return a; };
  function proBat(a) { return a.meet * 0.45 + a.power * 0.4 + a.speed * 0.15 + (a.traj - 2) * 3; }
  BB.proBat = proBat;
  // プロでの「打順」と「守備位置」（その年にいちばん多く出た組み合わせ）。選手id・年から決まる（同じ年は何度見ても同じ）
  function hashU(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
  BB.proRole = function (pro, a, year) {
    var u1 = hashU(pro.id + ':' + year + ':o'), u2 = hashU(pro.id + ':' + year + ':p');
    var r = proBat(a), pos = pro.pos || '指';
    if (pos === '投') return { ord: 9, pos: '投' };
    // 守備位置：基本は本職。打力はあるが守備が弱い選手は、ときどき指名打者に回る
    var aptL = pro.apt && pro.apt[pos];
    var dhP = (r >= 72 ? 0.10 : 0.03) + (aptL && 'DEFG'.indexOf(aptL) >= 0 ? 0.10 : 0) + (pos === '一' || pos === '左' ? 0.05 : 0);
    var p2 = u2 < dhP ? '指' : pos;
    // 打順：打力の順位を目安に、俊足なら上位、長打型なら中軸、守備型の捕手・遊撃は下位寄り
    var base = r >= 86 ? 3 : r >= 78 ? 4 : r >= 70 ? 5 : r >= 62 ? 6.5 : 8;
    if (a.speed >= 74 && a.power < a.meet + 6) base = r >= 70 ? 1.5 : 2.5;
    else if (a.power >= 78 && r >= 70) base = 4;
    else if (a.speed >= 66 && a.meet >= a.power) base = Math.min(base, 3);
    var o = Math.round(base + (u1 - 0.5) * 3);
    return { ord: clamp(o, 1, 9), pos: p2 };
  };
  // ---------- プロ入り後の能力の変化（1年に1回） ----------
  // 参考：野球チームメーカー（roomhair/baseball-statsquiz の team/js/ratings.js）の衰えの仕組み。
  //   毎年、能力ひとつひとつについて「大きく伸びる／伸びる／ほぼ変わらず／落ちる／大きく落ちる」のくじを1回ずつ引く。
  //   くじの出方は年齢と能力のグループ（脚・打・肩・技）で決まり、歳を取るほど「落ちる」側へ少しずつ寄る（若くても落ちることがあり、年寄りでも伸びることがある）。
  //   グループごとに落ち始める年齢がちがう（脚＞肩＞打＞技の順に早い）。さらに「その年ぜんたいの当たり外れ」を1人1年に1回引いて全能力に同じだけ足す。
  //   打つだけ高校野球では、全員が高卒でプロ入り（プロ入り時18歳、1年目は19歳）なので、くじの表は19歳から使う。能力のスケールが違うので、動く幅は0.5倍にしている。
  //   成長と衰退は同じ1回のくじで決まる（別々に二重で足さない）。選手ごとに「老け方の個人差」（早熟・晩成：年齢の進み方、衰えやすさ）を持つ。
  var PRO_STEP = { bigUp: [7, 14], up: [3, 7], flat: [-1, 2], down: [-4, -1], bigDown: [-11, -4] }, PRO_ORDER = ['bigUp', 'up', 'flat', 'down', 'bigDown'];
  BB.PRO_AGING = { stepScale: 0.5, yearNoise: 1.0, noise: 0.6, potYoung: 0.5 };
  var PRO_GROUP = { speed: 'legs', meet: 'bat', power: 'bat', arm: 'body', field: 'skill', catch: 'skill' };
  var PRO_TABLE = {
    legs: [[21, [0.260, 0.440, 0.220, 0.060, 0.020]], [24, [0.170, 0.400, 0.300, 0.110, 0.020]], [27, [0.045, 0.200, 0.530, 0.200, 0.025]], [29, [0.020, 0.110, 0.550, 0.280, 0.040]],
      [31, [0.012, 0.060, 0.440, 0.420, 0.068]], [33, [0.008, 0.035, 0.330, 0.500, 0.127]], [36, [0.005, 0.020, 0.210, 0.545, 0.220]], [39, [0.003, 0.012, 0.120, 0.510, 0.355]], [99, [0.002, 0.006, 0.060, 0.400, 0.532]]],
    bat: [[21, [0.270, 0.450, 0.210, 0.060, 0.010]], [24, [0.180, 0.410, 0.300, 0.100, 0.010]], [27, [0.070, 0.280, 0.470, 0.170, 0.010]], [29, [0.040, 0.190, 0.550, 0.205, 0.015]],
      [32, [0.022, 0.120, 0.575, 0.265, 0.018]], [35, [0.012, 0.060, 0.440, 0.420, 0.068]], [38, [0.006, 0.030, 0.280, 0.500, 0.184]], [99, [0.003, 0.012, 0.140, 0.470, 0.375]]],
    body: [[21, [0.240, 0.430, 0.260, 0.060, 0.010]], [24, [0.160, 0.390, 0.340, 0.100, 0.010]], [27, [0.060, 0.250, 0.520, 0.160, 0.010]], [29, [0.035, 0.160, 0.580, 0.210, 0.015]],
      [31, [0.020, 0.100, 0.550, 0.310, 0.020]], [34, [0.012, 0.055, 0.420, 0.440, 0.073]], [37, [0.006, 0.030, 0.280, 0.500, 0.184]], [99, [0.003, 0.012, 0.150, 0.460, 0.375]]],
    skill: [[21, [0.220, 0.420, 0.300, 0.050, 0.010]], [24, [0.150, 0.380, 0.380, 0.080, 0.010]], [27, [0.060, 0.260, 0.550, 0.120, 0.010]], [30, [0.040, 0.190, 0.610, 0.150, 0.010]],
      [33, [0.025, 0.130, 0.635, 0.200, 0.010]], [36, [0.015, 0.080, 0.575, 0.310, 0.020]], [39, [0.008, 0.040, 0.400, 0.470, 0.082]], [99, [0.004, 0.020, 0.250, 0.530, 0.196]]]
  };
  // 1回のくじ（group：脚・打・肩・技、age：その年の年齢）。落ちる側の幅には衰えやすさ(dm)を掛ける
  function proDraw(group, age, dm) {
    var tbl = PRO_TABLE[group] || PRO_TABLE.skill, row = tbl[tbl.length - 1][1];
    for (var i = 0; i < tbl.length; i++) if (age <= tbl[i][0]) { row = tbl[i][1]; break; }
    var r = Math.random(), kind = PRO_ORDER[PRO_ORDER.length - 1];
    for (var j = 0; j < row.length; j++) { r -= row[j]; if (r <= 0) { kind = PRO_ORDER[j]; break; } }
    var st = PRO_STEP[kind], d = st[0] + Math.random() * (st[1] - st[0]);
    return d < 0 ? d * dm : d;
  }
  // 選手ごとの老け方の個人差（初めて使うときに決めて保存。古いセーブにも後から付く）
  //   pace：年齢の進み方（＋なら早熟＝早く伸びて早く衰える、−なら晩成＝長く伸びて長くもつ）。約±2歳のばらつき
  //   decl：衰えやすさ（落ちる幅の倍率。0.7〜1.4）
  function proAging(pro) {
    if (pro.agePace == null) pro.agePace = Math.round(clamp(BB.gauss() * 2.0, -4, 4));
    if (pro.agingDecl == null) pro.agingDecl = Math.round(clamp(Math.exp(BB.gauss() * 0.22), 0.7, 1.4) * 100) / 100;
    return pro;
  }
  function developPro(pro, age) {
    proAging(pro);
    var A = BB.PRO_AGING, pot = pro.potential || 0, a = pro.ability, eff = age + pro.agePace;
    var year = BB.gauss() * A.yearNoise;   // その年ぜんたいの当たり外れ（全能力に同じだけ）
    BB.STAT_KEYS.forEach(function (k) {
      var d = proDraw(PRO_GROUP[k] || 'skill', eff, pro.agingDecl) * A.stepScale + year + BB.gauss() * A.noise;
      if (age <= 24) d += pot * A.potYoung; else if (age <= 27) d += pot * A.potYoung * 0.5;   // 隠し素質：若いうちの伸びに効く
      var capP = BB.isG(pro, k) ? 110 : 100;
      a[k] = Math.round(clamp(a[k] + d, 10, Math.max(capP, a[k])));
    });
    if (a.traj < 4 && a.power >= 75 && chance(0.25)) a.traj++;
    if (a.traj > 1 && age >= 34 && chance(0.2)) a.traj--;
  }
  function proSeasonStats(pro, year, age, Gfix) {
    var a = pro.ability, r = proBat(a);
    var G = 0;
    var promoted = false;
    if (pro.status === '育成') {
      if (r >= 64 && chance(0.6)) { pro.status = '現役'; pro.ikusei = false; promoted = true; pro.promotedYear = year; }
    }
    if (Gfix != null) G = Gfix;
    else if (pro.status === '現役') {
      var g = (r - 70) * 9 + BB.gauss() * 16 - (year - pro.draftYear === 1 ? 20 : 0);
      if (chance(0.06)) g *= 0.4; // 故障
      G = Math.round(clamp(g, 0, 143));
    }
    var s = BB.emptyStats();
    s.G = G;
    if (G > 0) {
      var paPerG = Gfix != null && Gfix >= 100 ? 4.0 + clamp((r - 70) / 14, 0, 1) * 0.35 : 2.4 + clamp((r - 70) / 14, 0, 1) * 1.8;
      var PA = Math.round(G * paPerG);
      var k = clamp(0.23 - (a.meet - 72) * 0.004 + (a.power - 70) * 0.0015, 0.08, 0.26);
      var bb = clamp(0.07 + (a.meet - 72) * 0.0012 + (a.power - 72) * 0.001, 0.03, 0.15);
      var hbp = 0.009;
      var babip = clamp(0.272 + (a.meet - 72) * 0.0022 + (a.speed - 70) * 0.0012, 0.27, 0.37);   // 下限を上げる：打率が.200を大きく下回る選手が出ないように
      var hrRate = clamp(0.017 + (a.power - 72) * 0.0019 + (a.traj - 2) * 0.007, 0.002, 0.075);
      for (var i = 0; i < PA; i++) {
        s.PA++;
        var x = Math.random();
        if (x < k) { s.SO++; s.AB++; continue; }
        x -= k;
        if (x < bb) { s.BB++; continue; }
        x -= bb;
        if (x < hbp) { s.HBP++; continue; }
        // 打球
        if (Math.random() < 0.012) { s.SH++; continue; }
        if (Math.random() < 0.012) { s.SF++; s.RBI++; continue; }
        s.AB++;
        if (Math.random() < hrRate) { s.HR++; s.H++; continue; }
        if (Math.random() < babip) {
          s.H++;
          var y = Math.random();
          var t3 = clamp(0.015 + (a.speed - 70) * 0.0012, 0.002, 0.06);
          var d2 = clamp(0.19 + (a.power - 70) * 0.002 + (a.speed - 70) * 0.001, 0.1, 0.32);
          if (y < t3) s.T++; else if (y < t3 + d2) s.D++;
        }
      }
      var onBase = s.H - s.HR + s.BB + s.HBP;
      // 盗塁
      var att = onBase * clamp((a.speed - 64) * 0.008, 0, 0.28);
      var sbp = clamp(0.62 + (a.speed - 70) * 0.008, 0.4, 0.9);
      var nAtt = Math.round(att + BB.gauss() * Math.sqrt(att + 0.01));
      nAtt = Math.max(0, nAtt);
      for (var j = 0; j < nAtt; j++) { if (Math.random() < sbp) s.SB++; else s.CS++; }
      // 得点・打点（近似）
      s.R = Math.round(s.HR + (onBase - s.CS) * (0.30 + (a.speed - 70) * 0.003) + BB.gauss() * 3);
      var c = BB.calc(s);
      s.RBI += Math.round(s.HR * 1.6 + (s.H - s.HR) * (0.22 + (a.power - 70) * 0.002) + BB.gauss() * 3);
      s.R = Math.max(s.R, s.HR); s.RBI = Math.max(s.RBI, s.HR);
    }
    return { s: s, promoted: promoted };
  }

  // year のシーズン成績を、draftYear < year の現役選手に生成
  // ================= プロチーム（卒業生で作るチーム）と、2リーグ×6チームの143試合制シーズン =================
  // 選手が9人以上そろったら、毎年のシーズンを戦う。2位・3位までポストシーズン（NPBのクライマックスシリーズ→日本シリーズ）に進む。
  var TEAM_G = 143;
  var AI_TEAMS = [['北海フロンティアーズ', 0], ['仙台フォレスターズ', 0], ['埼玉ウォリアーズ', 0], ['千葉オーシャンズ', 0], ['東京ブレイズ', 0],
    ['横浜シーガルズ', 1], ['名古屋アイアンズ', 1], ['大阪キャッスルズ', 1], ['神戸ハーバーズ', 1], ['広島スカーレッツ', 1], ['四国サンライズ', 1]];
  BB.PRO_LEAGUES_DEFAULT = ['東リーグ', '西リーグ'];
  BB.PRO_LEAGUES = BB.PRO_LEAGUES_DEFAULT.slice();   // セーブごとに、ensureProLeague で L.lgNames（設定した名前）に合わせる
  // チーム名・リーグ名の設定（自チームは lg 0 の東リーグ側。リーグはもう一方の名前も設定できる）。過去の成績に出てくる名前も書き換える
  BB.renameProLeague = function (S, usName, lg0, lg1) {
    var L = BB.ensureProLeague(S), clean = function (v) { return String(v == null ? '' : v).replace(/[<>&"]/g, '').trim().slice(0, 12); };
    usName = clean(usName); lg0 = clean(lg0); lg1 = clean(lg1);
    if (!usName || !lg0 || !lg1) return '名前を入力してください';
    if (lg0 === lg1) return '2つのリーグは、別の名前にしてください';
    if (L.teams.some(function (t) { return !t.us && t.name === usName; })) return 'ほかの球団と同じ名前は使えません';
    var old = L.us;
    if (usName !== old) {
      var walk = function (o) {
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach(function (k) { var v = o[k]; if (v === old) o[k] = usName; else if (v && typeof v === 'object') walk(v); });
      };
      walk(L.hist); walk(S.pros); walk(S.history); walk(S.pending); walk(L.teams);
      L.us = usName;
    }
    L.lgNames = [lg0, lg1]; BB.PRO_LEAGUES = L.lgNames.slice();
    return '';
  };
  BB.PRO_MIN = 9;
  BB.proTeamName = function (school) { var n = String(school || '').replace(/(高等学校|高校|学園|学院)$/, ''); return (n || 'OB') + 'ユナイテッド'; };
  BB.ensureProLeague = function (S) {
    var L = S.proLeague;
    BB.PRO_LEAGUES = (L && L.lgNames ? L.lgNames : BB.PRO_LEAGUES_DEFAULT).slice();
    if (!L) {
      L = S.proLeague = { us: BB.proTeamName(S.school), teams: [], hist: [] };
      AI_TEAMS.forEach(function (t) { L.teams.push({ name: t[0], lg: t[1], rating: 64 + BB.gauss() * 3.5 }); });
      L.teams.splice(5, 0, { name: L.us, lg: 0, us: true, rating: 60 });
    }
    (S.pros || []).forEach(function (p) {
      if (!p.seasons) p.seasons = [];
      p.team = L.us;
      if (!p.teamHistory || p.teamHistory.length !== 1 || p.teamHistory[0].team !== L.us) p.teamHistory = [{ year: p.draftYear + 1, team: L.us }];
      if (p.devYear == null) { var my = p.seasons.reduce(function (m, x) { return Math.max(m, x.year); }, 0); p.devYear = my || p.draftYear; }
      if (p.pos !== '投' && !p.apt) BB.genAptitude(p);
    });
    return L;
  };
  // ---------- セイバー指標（推定） ----------
  // wOBA（加重出塁率）：各結果に得点価値の重みを付けた出塁率。wRC+：wOBAから作った「打撃での得点創出」をリーグ平均=100として表したもの
  //   wRC+ = ((wOBA − リーグwOBA) / wOBAスケール + リーグ得点/打席) ÷ (リーグ得点/打席) × 100（球場補正はなし）
  //   リーグの基準値は、このゲームのプロ成績の作り方で平均的な打者になる値に合わせてある
  BB.WOBA_W = { BB: 0.69, HBP: 0.72, S: 0.89, D: 1.27, T: 1.62, HR: 2.10 };
  BB.WOBA_LG = { woba: 0.336, scale: 1.20, rpa: 0.127 };
  BB.wOBA = function (s) {
    var W = BB.WOBA_W, den = (s.AB || 0) + (s.BB || 0) + (s.SF || 0) + (s.HBP || 0); if (!den) return null;
    var sg = (s.H || 0) - (s.D || 0) - (s.T || 0) - (s.HR || 0);
    return (W.BB * (s.BB || 0) + W.HBP * (s.HBP || 0) + W.S * sg + W.D * (s.D || 0) + W.T * (s.T || 0) + W.HR * (s.HR || 0)) / den;
  };
  BB.wRCplus = function (s) {
    var w = BB.wOBA(s), L = BB.WOBA_LG; if (w == null) return null;
    return Math.round(((w - L.woba) / L.scale + L.rpa) / L.rpa * 100);
  };
  // UZR（守備で、同じ守備位置の平均的な野手より何点多く防いだか）：守備範囲・失策・肩（外野）・併殺（二遊間）の合計。
  //   ここでは選手の守備力・捕球・肩と守備位置の適性から、143試合あたりの値を推定し、守った試合数の割合を掛ける。捕手と指名打者は対象外（NPBのUZRと同じ）
  var UZR_W = {   // 守備位置ごとの重み：[守備力(範囲), 捕球(失策), 肩, 難しさ(±の振れ幅)]
    '一': [0.20, 0.10, 0.02, 0.5], '二': [0.34, 0.12, 0.06, 1.1], '三': [0.28, 0.12, 0.10, 0.9], '遊': [0.36, 0.12, 0.10, 1.2],
    '左': [0.26, 0.06, 0.10, 0.8], '中': [0.34, 0.06, 0.10, 1.1], '右': [0.26, 0.06, 0.14, 0.8]
  };
  BB.estUZR = function (pro, pos, G, year) {
    var w = UZR_W[pos]; if (!w || !G) return null;
    var a = pro.ability, apt = BB.aptOf(pro, pos), pen = BB.aptPenalty(apt || 'C');
    var v = ((a.field - 70) * w[0] + (a.catch - 70) * w[1] + (a.arm - 70) * w[2]) * w[3] * 0.75 - pen * 0.2;
    v += (hashU(pro.id + ':' + year + ':uzr') - 0.5) * 7;   // その年の当たり外れ
    v = clamp(v, -20, 20) * Math.min(1, G / 143);
    return Math.round(v * 10) / 10;
  };
  // プロのWAR（推定）＝（打撃の得点 ＋ 守備の得点 ＋ ポジション補正 ＋ 控え選手との差）÷ 1勝あたりの得点
  //   打撃：wRC+ から、平均的な打者より何点多く生んだか（(wRC+/100 − 1) × リーグ得点/打席 × 打席）
  //   守備：UZR（捕手・指名打者はなし）　ポジション補正：守る位置の難しさ（143試合あたり、捕手+11〜指名打者−20）を試合数に応じて
  //   控え選手との差：600打席あたり20点　1勝＝10点
  var POS_ADJ = { '捕': 11, '遊': 6.6, '二': 2.2, '三': 2.2, '中': 2.2, '左': -6.6, '右': -6.6, '一': -11, '指': -19.8 };
  BB.proWar = function (s, pro) {
    if (!s || !s.PA || !s.G) return 0;
    var L = BB.WOBA_LG, w = BB.wRCplus(s); if (w == null) return 0;
    var bat = (w / 100 - 1) * L.rpa * s.PA;
    var fld = s.uzr || 0;
    var pos = s.pos || (pro && pro.pos), adj = (POS_ADJ[pos] || 0) * Math.min(1, s.G / 143) * (s.ord ? 1 : 0.6);
    var repl = 20 * s.PA / 600;
    return (bat + fld + adj + repl) / 10;
  };
  BB.proSeasonsOf = function (pro) { return (pro.seasons || []).filter(function (x) { return x.lg; }); };   // 旧方式（チームなし）で作った成績は表示しない
  function pitScoreOf(p) {
    var a = p.ability, b = p.hsAbility || a, base = p.pitScore != null ? p.pitScore : (b.arm || 50) * 0.9;
    return base * (b.arm ? clamp(a.arm / b.arm, 0.6, 1.15) : 1);
  }
  BB.proPitScore = pitScoreOf;
  var AP_ORDER = ['遊', '捕', '中', '二', '三', '右', '左', '一'];
  // 控えを含む全選手から、先発9人（守備位置つき）・打順・投手陣を決める
  function buildLineup(act) {
    var fld = act.filter(function (p) { return p.pos !== '投'; }), pit = act.filter(function (p) { return p.pos === '投'; });
    var used = {}, slots = [];
    AP_ORDER.forEach(function (pos) {
      var best = null, bv = -1e9;
      fld.forEach(function (p) {
        if (used[p.id]) return;
        var v = proBat(p.ability) - BB.aptPenalty(BB.aptOf(p, pos)) * 0.9 + (p.pos === pos ? 3 : 0);
        if (v > bv) { bv = v; best = p; }
      });
      if (best) { used[best.id] = 1; slots.push({ p: best, pos: pos, v: proBat(best.ability) - BB.aptPenalty(BB.aptOf(best, pos)) * 0.35 }); }
    });
    var dh = fld.filter(function (p) { return !used[p.id]; }).sort(function (a, b) { return proBat(b.ability) - proBat(a.ability); })[0];
    if (dh) { used[dh.id] = 1; slots.push({ p: dh, pos: '指', v: proBat(dh.ability) }); }
    // 打順：3番＝最も打てる、4番＝長打、1番＝出塁と足、2番＝ミート、5番＝長打、あとは打力順
    var rest = slots.slice(), ord = {}, take = function (n, f) { if (!rest.length) return; var b = rest.reduce(function (m, s) { return f(s.p) > f(m.p) ? s : m; }); ord[n] = b; rest.splice(rest.indexOf(b), 1); };
    take(3, function (p) { return proBat(p.ability); }); take(4, function (p) { return p.ability.power; });
    take(1, function (p) { return p.ability.meet * 0.5 + p.ability.speed * 0.8; }); take(2, function (p) { return p.ability.meet; });
    take(5, function (p) { return p.ability.power; });
    rest.sort(function (a, b) { return proBat(b.p.ability) - proBat(a.p.ability); }); [6, 7, 8, 9].forEach(function (n) { if (rest.length) ord[n] = rest.shift(); });
    var starters = []; for (var n = 1; n <= 9; n++) if (ord[n]) { ord[n].ord = n; starters.push(ord[n]); }
    var bench = fld.filter(function (p) { return !used[p.id]; }).sort(function (a, b) { return proBat(b.ability) - proBat(a.ability); });
    pit.sort(function (a, b) { return pitScoreOf(b) - pitScoreOf(a); });
    return { starters: starters, bench: bench, pit: pit };
  }
  function teamRating(lu) {
    var bat = 0, i;
    for (i = 0; i < 9; i++) bat += lu.starters[i] ? lu.starters[i].v : 50;
    bat /= 9;
    var W = [.13, .13, .13, .13, .13, .07, .07, .07, .07, .07], pit = 0;
    for (i = 0; i < 10; i++) pit += W[i] * (lu.pit[i] ? pitScoreOf(lu.pit[i]) : 50);
    var raw = 0.55 * bat + 0.45 * pit;
    return { rating: 64 + 7 * Math.tanh((raw - 64) / 10), raw: raw, bat: bat, pit: pit };   // 強さは頭打ち（どれだけ選手が揃っても、勝率は6割台まで）
  }
  function binom(n, p) { var k = 0; for (var i = 0; i < n; i++) if (Math.random() < p) k++; return k; }
  function winP(ra, rb) { return 1 / (1 + Math.exp(-(ra - rb) / 13)); }
  // 先に needA 勝（advA は最初から持っている勝ち数）したほうが勝つ。maxG 試合まで
  function series(ra, rb, need, advA, maxG) {
    var a = advA || 0, b = 0, g = 0, p = winP(ra, rb);
    while (a < need && b < need && g < maxG) { if (Math.random() < p) a++; else b++; g++; }
    return { a: a, b: b, aWin: a >= need || (a > b && g >= maxG) };
  }
  function playLeague(S, year, usRating) {
    var L = S.proLeague, T = L.teams;
    T.forEach(function (t) { if (t.us) t.rating = usRating; else t.rating = clamp(0.55 * t.rating + 0.45 * 64 + BB.gauss() * 2.6, 54, 74); t.w = 0; t.l = 0; });
    for (var i = 0; i < T.length; i++) for (var j = i + 1; j < T.length; j++) {
      var g = T[i].lg === T[j].lg ? 25 : 3, w = binom(g, winP(T[i].rating, T[j].rating));
      T[i].w += w; T[i].l += g - w; T[j].w += g - w; T[j].l += w;
    }
    var res = { year: year, lg: [] };
    [0, 1].forEach(function (lg) {
      var tm = T.filter(function (t) { return t.lg === lg; }); tm.forEach(function (t) { t.tb = Math.random(); });
      tm.sort(function (a, b) { return b.w - a.w || b.tb - a.tb; });
      var s1 = tm[0], s2 = tm[1], s3 = tm[2];
      var f = series(s2.rating, s3.rating, 2, 0, 3), w1 = f.aWin ? s2 : s3;
      var fin = series(s1.rating, w1.rating, 4, 1, 6), champ = fin.aWin ? s1 : w1;
      res.lg.push({ lg: lg, order: tm.map(function (t) { return { name: t.name, w: t.w, l: t.l, us: !!t.us, rating: Math.round(t.rating * 10) / 10 }; }),
        first: { hi: s2.name, lo: s3.name, a: f.a, b: f.b, win: w1.name }, final: { hi: s1.name, lo: w1.name, a: fin.a + 0, b: fin.b, win: champ.name }, champ: champ.name, pennant: s1.name });
    });
    var c0 = T.filter(function (t) { return t.name === res.lg[0].champ; })[0], c1 = T.filter(function (t) { return t.name === res.lg[1].champ; })[0];
    var js = series(c0.rating, c1.rating, 4, 0, 7); res.js = { e: c0.name, w: c1.name, a: js.a, b: js.b, win: js.aWin ? c0.name : c1.name };
    return res;
  }
  function usOutcome(res, name) {
    var me = null, lgi = -1, rank = 0;
    res.lg.forEach(function (r) { r.order.forEach(function (t, i) { if (t.name === name) { me = t; lgi = r.lg; rank = i + 1; } }); });
    var r = res.lg[lgi], post;
    if (rank >= 4) post = 'ポストシーズン進出なし';
    else if (rank === 1 || rank === 2 || rank === 3) {
      if (res.js.win === name) post = '日本一';
      else if (r.champ === name) post = '日本シリーズ敗退';
      else if (rank >= 2 && r.first.win !== name) post = 'クライマックスシリーズ・ファーストステージ敗退';
      else post = 'クライマックスシリーズ・ファイナルステージ敗退';
    }
    return { rank: rank, lg: lgi, w: me.w, l: me.l, pennant: rank === 1, post: post, champion: post === '日本一' };
  }
  function proBatG(pro, isStarter, benchIdx) {
    var inj = Math.random() < 0.07 ? 0.45 : 1;
    if (isStarter) return Math.round(clamp(TEAM_G * (0.94 + BB.gauss() * 0.04), 100, TEAM_G) * inj);
    return Math.round(clamp(62 - benchIdx * 9 + (proBat(pro.ability) - 62) * 1.4 + BB.gauss() * 10, 0, 100) * inj);
  }
  function pitLine(pro, slot, teamWp) {
    var sc = pitScoreOf(pro), inj = Math.random() < 0.08 ? 0.45 : 1, sp = slot < 5, line = { G: 0, GS: 0, W: 0, L: 0, SV: 0, outs: 0, H: 0, ER: 0, BB: 0, SO: 0, HR: 0 };
    if (sp) { line.GS = Math.round(clamp(27 + BB.gauss() * 2.5, 14, 32) * inj); line.G = line.GS; line.outs = Math.round(line.GS * clamp(6.0 + (sc - 60) * 0.03 + BB.gauss() * 0.35, 4.3, 7.9) * 3); }
    else { line.G = Math.round(clamp(52 + BB.gauss() * 9, 20, 72) * inj); line.outs = Math.round(line.G * clamp(0.95 + BB.gauss() * 0.1, 0.6, 1.4) * 3); if (slot === 5) line.SV = Math.round(line.G * clamp(0.5 + (teamWp - 0.5), 0.2, 0.75)); }
    var ip = line.outs / 3, era = clamp(4.55 - (sc - 62) * 0.085 + BB.gauss() * 0.4, 1.0, 7.0);
    line.ER = Math.round(era * ip / 9);
    line.SO = Math.round(ip / 9 * clamp(6.6 + (sc - 60) * 0.13 + BB.gauss() * 0.6, 3.5, 13));
    line.BB = Math.round(ip / 9 * clamp(3.3 - (sc - 60) * 0.03 + BB.gauss() * 0.4, 1.0, 5.5));
    line.H = Math.round(ip / 9 * clamp(8.4 + (era - 3.8) * 0.9, 5.5, 12));
    line.HR = Math.round(ip / 9 * clamp(0.95 + (era - 3.8) * 0.16, 0.25, 1.9));
    var dec = sp ? Math.round(line.GS * 0.78) : Math.round(line.G * 0.09), wp = clamp(0.5 + (teamWp - 0.5) * 1.3 + (3.9 - era) * 0.04, 0.12, 0.88);
    line.W = binom(dec, wp); line.L = dec - line.W;
    return line;
  }
  BB.pitCalc = function (t) { var ip = (t.outs || 0) / 3; return { ip: ip, era: ip ? t.ER * 9 / ip : 0, whip: ip ? (t.H + t.BB) / ip : 0 }; };
  BB.ipTxt = function (outs) { return Math.floor(outs / 3) + (outs % 3 ? '.' + (outs % 3) : '.0'); };
  BB.proPitTotals = function (pro) {
    var t = { G: 0, GS: 0, W: 0, L: 0, SV: 0, outs: 0, H: 0, ER: 0, BB: 0, SO: 0, HR: 0 };
    BB.proSeasonsOf(pro).forEach(function (s) { if (s.pit) Object.keys(t).forEach(function (k) { t[k] += s.pit[k] || 0; }); });
    return t;
  };
  BB.pitWar = function (pit) { var c = BB.pitCalc(pit); return (5.2 - c.era) * c.ip / 90; };
  var TITLE_BM = [['首位打者', 'avg', .330, .016], ['本塁打王', 'HR', 40, 8], ['打点王', 'RBI', 112, 13], ['盗塁王', 'SB', 38, 9], ['最多安打', 'H', 182, 11]];
  var PIT_BM = [['最優秀防御率', 'era', 2.1, .32], ['最多勝', 'W', 16, 2.2], ['最多奪三振', 'SO', 200, 22]];
  function awardTitles(S, year, lgi, rows, prows, pennant) {
    var out = [], pa = TEAM_G * 3.1;
    TITLE_BM.forEach(function (t) {
      var bm = t[2] + BB.gauss() * t[3], best = null, bv = -1;
      rows.forEach(function (r) { var c = BB.calc(r.s), v = t[1] === 'avg' ? (r.s.PA >= pa ? c.avg : -1) : r.s[t[1]]; if (v > bv) { bv = v; best = r; } });
      if (best && bv > bm) out.push({ pid: best.p.id, name: best.p.name, title: t[0], v: t[1] === 'avg' ? f3s(bv) : String(bv) });
    });
    PIT_BM.forEach(function (t) {
      var bm = t[2] + BB.gauss() * t[3], best = null, bv = t[1] === 'era' ? 99 : -1;
      prows.forEach(function (r) { var c = BB.pitCalc(r.s), v = t[1] === 'era' ? (c.ip >= TEAM_G ? c.era : 99) : r.s[t[1]]; if (t[1] === 'era' ? v < bv : v > bv) { bv = v; best = r; } });
      if (best && (t[1] === 'era' ? bv < bm : bv > bm)) out.push({ pid: best.p.id, name: best.p.name, title: t[0], v: t[1] === 'era' ? bv.toFixed(2) : String(bv) });
    });
    if (pennant) {   // MVP：優勝チームでいちばん貢献した選手
      var bm2 = null, bw = -99;
      rows.forEach(function (r) { var w = r.war; if (w > bw) { bw = w; bm2 = r.p; } });
      prows.forEach(function (r) { var w = BB.pitWar(r.s); if (w > bw) { bw = w; bm2 = r.p; } });
      if (bm2 && bw >= 3) out.push({ pid: bm2.id, name: bm2.name, title: 'MVP', v: '' });
    }
    return out;
  }
  function f3s(v) { var s = v.toFixed(3); return s.replace(/^0/, ''); }
  function batWarOf(s, pro) { return BB.proWar(s, pro); }
  function batWarOfOld(s, pro) {
    // 簡易のWAR（打撃＋出場）。MVPの選考用
    var c = BB.calc(s); return (c.ops - 0.68) * s.PA / 45 + s.G * 0.012;
  }
  BB.simulateProSeason = function (S, year) {
    var L = BB.ensureProLeague(S), report = { year: year, team: L.us, formed: false, n: 0 };
    // ① 年ごとの衰え・成長（シーズンを戦っていない年のぶんも追いつく）。育成選手の支配下登録も
    S.pros.forEach(function (pro) {
      if (pro.status === '引退' || pro.draftYear >= year) return;
      for (var y = (pro.devYear || pro.draftYear) + 1; y <= year; y++) {
        developPro(pro, y - pro.birthYear); pro.devYear = y;
        if (pro.status === '育成') {   // 育成選手の支配下登録：力をつけたら登録。登録された年から試合に出る
          var rr = proBat(pro.ability), yrs = y - pro.draftYear;
          if ((rr >= 64 && chance(0.6)) || (yrs >= 2 && rr >= 58 && chance(0.35))) { pro.status = '現役'; pro.ikusei = false; pro.promotedYear = y; }
        }
      }
    });
    var act = S.pros.filter(function (p) { return p.status === '現役' && p.draftYear < year; });
    report.n = act.length;
    if (act.length < BB.PRO_MIN) return report;   // 9人そろうまで試合はできない
    report.formed = true;
    var lu = buildLineup(act), tr = teamRating(lu);
    var res = playLeague(S, year, tr.rating), me = usOutcome(res, L.us);
    var wp = me.w / (me.w + me.l);
    // ② 個人成績
    var rows = [], prows = [], cur = {};
    lu.starters.forEach(function (s) { cur[s.p.id] = { p: s.p, st: true, ord: s.ord, pos: s.pos }; });
    lu.bench.forEach(function (p, i) { cur[p.id] = { p: p, st: false, bi: i, ord: 0, pos: p.pos }; });
    Object.keys(cur).forEach(function (id) { cur[id].G = proBatG(cur[id].p, cur[id].st, cur[id].bi || 0); });
    Object.keys(cur).forEach(function (id) { var c = cur[id]; if (c.p.promotedYear === year && c.G < 10 && c.p.pos !== '投') c.G = ri(10, 45); });   // 支配下登録された年は、控えでも少し試合に出る
    // ケガで休んだ先発の代わりに多く出た控えは、先発（出場が多い9人）として扱う
    var byG = Object.keys(cur).map(function (id) { return cur[id]; }).sort(function (a, b) { return b.G - a.G; }), top9 = byG.slice(0, 9);
    var outs = lu.starters.map(function (x) { return cur[x.p.id]; }).filter(function (c) { return top9.indexOf(c) < 0; }).sort(function (a, b) { return b.G - a.G; });
    top9.filter(function (c) { return !c.st; }).forEach(function (c) {
      var o = outs.shift(); if (!o) return;
      c.st = true; c.ord = o.ord; c.pos = BB.aptPenalty(BB.aptOf(c.p, o.pos)) <= 15 ? o.pos : c.p.pos;
      o.st = false; o.ord = 0; o.pos = o.p.pos;
    });
    Object.keys(cur).forEach(function (id) {
      var c = cur[id], p = c.p, age = year - p.birthYear, G = c.G;
      var rs = proSeasonStats(p, year, age, G), entry = Object.assign({ year: year, n: year - p.draftYear, age: age, team: L.us, lg: 1, ord: c.ord, pos: c.pos, rk: me.rank }, rs.s);
      entry.uzr = BB.estUZR(p, c.st ? c.pos : p.pos, Math.round(G * (c.st ? 1 : 0.6)), year);   // 控えは、守備に就く試合が少ない
      p.seasons.push(entry); rows.push({ p: p, s: entry, war: batWarOf(entry, p), e: entry });
    });
    lu.pit.forEach(function (p, i) {
      var age = year - p.birthYear, ln = pitLine(p, i, wp), e = Object.assign({ year: year, n: year - p.draftYear, age: age, team: L.us, lg: 1, rk: me.rank, pit: ln, pr: i < 5 ? '先発' : '救援' }, BB.emptyStats());
      p.seasons.push(e); prows.push({ p: p, s: ln, e: e });
    });
    var titles = awardTitles(S, year, me.lg, rows, prows, me.pennant);
    titles.forEach(function (t) { var pr = S.pros.filter(function (p) { return p.id === t.pid; })[0]; if (pr) { var se = pr.seasons[pr.seasons.length - 1]; se.titles = (se.titles || []).concat(t.title); } });
    // ③ 引退
    var notes = [];
    act.forEach(function (pro) {
      var age = year - pro.birthYear, n = year - pro.draftYear, e = pro.seasons[pro.seasons.length - 1], G = e.pit ? e.pit.G * 2 : e.G;
      if (G === 0) pro.zeroYears = (pro.zeroYears || 0) + 1; else pro.zeroYears = 0;
      var r = proBat(pro.ability), retire = false;
      if (age >= 41) retire = true;
      else if (age >= 35 && r < 80 && chance(0.45)) retire = true;
      else if (age >= 33 && G < 30 && chance(0.4)) retire = true;
      else if (pro.zeroYears >= 2 && age >= 23 && chance(0.6)) retire = true;
      else if (n >= 6 && r < 70 && chance(0.35)) retire = true;
      if (retire) { pro.status = '引退'; pro.retireYear = year; notes.push(pro.name); }
    });
    S.pros.forEach(function (pro) { if (pro.status === '育成' && year - pro.draftYear >= 4) { pro.status = '引退'; pro.retireYear = year; } });
    var h = { year: year, rank: me.rank, lg: me.lg, w: me.w, l: me.l, pennant: me.pennant, post: me.post, champion: me.champion, rating: Math.round(tr.rating * 10) / 10, bat: Math.round(tr.bat * 10) / 10, pit: Math.round(tr.pit * 10) / 10, n: act.length, res: res, titles: titles, retired: notes };
    L.hist.push(h);
    report.h = h;
    return report;
  };

  // 最も多く出場した「打順＋守備位置」（例：7遊）。出場試合数で重みを付ける
  BB.proMainRole = function (pro) {
    var m = {}, best = null;
    if (pro.pos === '投') { var gs = 0, g = 0; BB.proSeasonsOf(pro).forEach(function (x) { if (x.pit) { gs += x.pit.GS; g += x.pit.G; } }); return g ? (gs * 2 >= g ? '先発' : '救援') : null; }
    BB.proSeasonsOf(pro).forEach(function (x) { if (!(x.G > 0)) return; var k = x.ord ? x.ord + x.pos : '控' + x.pos; m[k] = (m[k] || 0) + x.G; if (!best || m[k] > m[best]) best = k; });
    return best;
  };
  BB.proRoleOf = function (pro, x) { if (x.pit) return x.pr || ''; if (!(x.G > 0)) return ''; return x.ord ? x.ord + x.pos : '控' + x.pos; };
  BB.proTotals = function (pro) {
    var t = BB.emptyStats();
    BB.proSeasonsOf(pro).forEach(function (s) { BB.addStats(t, s); });
    return t;
  };

  // 古いセーブデータの補正
  // 以前の形式（投手が打順に入っている）のチームを、DH制（投手は打順の外＋指名打者）に直す
  BB.normalizeTeam = function (T) {
    if (!T || !T.lineup || T.pitcher !== undefined && !T.lineup.some(function (e) { return e.pos === '投'; })) return T;
    var pe = T.lineup.filter(function (e) { return e.pos === '投'; })[0];
    if (!pe) { if (T.pitcher === undefined) T.pitcher = null; return T; }
    T.pitcher = pe.pid;
    var inLu = {}; T.lineup.forEach(function (e) { inLu[e.pid] = 1; });
    var bench = T.players.filter(function (p) { return !inLu[p.id] && p.pos !== '投'; });
    var dh = bench.sort(function (a, b) { return BB.batScore(b) - BB.batScore(a); })[0];
    if (!dh) { dh = BB.genPlayer({ grade: 3, pos: BB.pick(BB.FIELD_POS), base: T.str || 50, spread: 8, year: 0, school: T.name, used: {} }); T.players.push(dh); }
    pe.pid = dh.id; pe.pos = '指';
    return T;
  };
  // 自軍：投手という区分をなくす（以前の投手は守備位置のある野手に）、打順はDH制で組み直す
  function ourNoPitcher(S) {
    var changed = false;
    S.players.forEach(function (p) {
      if (p.pos !== '投') return;
      var best = null, bs = -1;
      BB.FIELD_POS.forEach(function (pos) { var v = BB.defScore(p, pos); if (v > bs) { bs = v; best = pos; } });
      p.pos = best; changed = true;
    });
    if (changed || S.lineup.some(function (e) { return e.pos === '投'; }) || !S.lineup.some(function (e) { return e.pos === '指'; })) S.lineup = BB.autoLineup(S.players);
  }
  BB.migrate = function (S) {
    if (!S) return S;
    if (S.players) ourNoPitcher(S);
    if (S.players && S.prestige == null) BB.updateScout(S);   // 古いセーブ：強豪度・スカウトレベルを成績から求める
    if (S.players && !S.scoutLevel) S.scoutLevel = BB.scoutLevelOf(S.prestige);
    if (S.match) {
      S.match.us.lineup.forEach(function (e) { if (e.pos === '投') e.pos = '指'; });
      S.match.us.pitcher = null; S.match._def = null;
      BB.normalizeTeam(S.match.them);
    }
    if (S.season) for (var key in S.season) { var T0 = S.season[key]; if (T0 && T0.teams) T0.teams.forEach(function (t) { if (t.roster) BB.normalizeTeam(t.roster); }); }
    // 古いセーブに残った「○○県予選」「大阪府予選」などの呼び名を「地方大会」にそろえる
    var oldPref = /(?:北海道|東京都|大阪府|京都府|[^\s　0-9]{2,3}県)予選/g, fixTxt = function (t) { return typeof t === 'string' ? t.replace(oldPref, '地方大会') : t; };
    if (S.season && S.season.games) S.season.games.forEach(function (g) { if (g) g.label = fixTxt(g.label); });
    (S.history || []).forEach(function (h) { if (h) h.result = fixTxt(h.result); });
    if (S.pending) S.pending.result = fixTxt(S.pending.result);
    if (S.match) S.match.label = fixTxt(S.match.label);
    function fix(p) { if (p) BB.ensureBody(p); if (p && p.spray == null) p.spray = Math.round(BB.clamp(BB.gauss() * 0.5, -1, 1) * 100) / 100; if (p) BB.pitOf(p); if (p && !p.ht) BB.genBody(p); }
    (S.players || []).forEach(fix);
    if (S.match) {
      var by = BB.byId(S);
      S.match.us.players.forEach(function (p) { var o = by[p.id]; if (o) { if (!p.pit) p.pit = o.pit; if (!p.ht) { p.ht = o.ht; p.wt = o.wt; } } fix(p); });
      S.match.them.players.forEach(fix);
      if (!S.match.dbox) S.match.dbox = {};
    }
    if (S.season && !S.season.aces) BB.makeAces(S);
    if (S.season && S.season.aces) for (var ah in S.season.aces) { var ac = S.season.aces[ah]; if (ac && ac.pit) BB.noFork(ac.pit); }
    return S;
  };
  // ---------- セーブ ----------
  function strip(S) {
    // 試合中の守備キャッシュは保存不要
    var copy = JSON.parse(JSON.stringify(S, function (k, v) { return k === '_def' ? undefined : v; }));
    return copy;
  }
  BB.serialize = function (S) { return JSON.stringify(strip(S)); };
  // 保存は BB.Store（ブラウザの保存領域＋claude.ai の閲覧者ごとの保存領域）へ
  // 自動セーブの前の状態を、10分以上あけて2世代まで残す（古いデータで上書きしてしまったときも、ここから戻せる）
  BB.BAK_KEY = 'yakyubu_story_bak_';
  BB.BAK_GAP = 10 * 60 * 1000;
  BB.autosave = function (S) {
    try {
      var cur = BB.Store.get(BB.SAVE_KEY), m1 = BB.Store.get(BB.BAK_KEY + '1_at');
      if (cur && Date.now() - (+m1 || 0) > BB.BAK_GAP) {
        var b1 = BB.Store.get(BB.BAK_KEY + '1');
        if (b1) { BB.Store.set(BB.BAK_KEY + '2', b1); BB.Store.set(BB.BAK_KEY + '2_at', BB.Store.get(BB.BAK_KEY + '1_at') || '0'); }
        BB.Store.set(BB.BAK_KEY + '1', cur); BB.Store.set(BB.BAK_KEY + '1_at', String(BB.Store.at(BB.SAVE_KEY) || Date.now()));
      }
      return BB.Store.set(BB.SAVE_KEY, BB.serialize(S));
    } catch (e) { return false; }
  };
  BB.bakAt = function (n) { return +BB.Store.get(BB.BAK_KEY + n + '_at') || 0; };
  BB.loadBak = function (n) { try { var t = BB.Store.get(BB.BAK_KEY + n); return t ? BB.migrate(JSON.parse(t)) : null; } catch (e) { return null; } };
  BB.loadAuto = function () {
    BB.lastLoadError = '';
    try { var t = BB.Store.get(BB.SAVE_KEY); if (t) BB.Store.claim(BB.SAVE_KEY); return t ? BB.migrate(JSON.parse(t)) : null; } catch (e) { BB.lastLoadError = (e && e.message) || String(e); return null; }   // 読み込めなくても、保存データ自体は消さない
  };
  BB.hasAuto = function () { return !!BB.Store.get(BB.SAVE_KEY); };
  // 保存データの中身の要約（どのデータか見分けるため）：学校名・年度・試合中か
  BB.summaryOf = function (txt) {
    try { var o = JSON.parse(txt); return o && o.school ? { school: o.school, year: o.year, inMatch: !!(o.match && !o.match.finished) } : null; } catch (e) { return null; }
  };
  BB.autoSummary = function () { var t = BB.Store.get(BB.SAVE_KEY); return t ? BB.summaryOf(t) : null; };
  BB.deleteAuto = function () { BB.Store.del(BB.SAVE_KEY); };
  BB.saveSlot = function (S, n) {
    try {
      var ok = BB.Store.set(BB.SLOT_KEY + n, BB.serialize(S));
      BB.Store.set(BB.SLOT_KEY + n + '_meta', JSON.stringify({ school: S.school, year: S.year, phase: S.phase, at: Date.now() }));
      return ok;
    } catch (e) { return false; }
  };
  BB.loadSlot = function (n) {
    try { var t = BB.Store.get(BB.SLOT_KEY + n); return t ? BB.migrate(JSON.parse(t)) : null; } catch (e) { return null; }
  };
  BB.slotMeta = function (n) {
    try { var t = BB.Store.get(BB.SLOT_KEY + n + '_meta'); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  };
  BB.STORE_KEYS = [BB.SAVE_KEY, BB.BAK_KEY + '1', BB.BAK_KEY + '1_at', BB.BAK_KEY + '2', BB.BAK_KEY + '2_at'].concat([1, 2, 3].reduce(function (a, n) { return a.concat([BB.SLOT_KEY + n, BB.SLOT_KEY + n + '_meta']); }, []));
  BB.exportCode = function (S) {
    var json = BB.serialize(S);
    return btoa(unescape(encodeURIComponent(json)));
  };
  BB.importCode = function (code) {
    var json = decodeURIComponent(escape(atob(code.trim())));
    var S = JSON.parse(json);
    if (!S || !S.players || !S.year) throw new Error('invalid');
    return BB.migrate(S);
  };
})(globalThis.BB = globalThis.BB || {});
