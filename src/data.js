/* 静的データ・ユーティリティ */
(function (BB) {
  'use strict';

  BB.SURNAMES = ('佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 斎藤 清水 ' +
    '山崎 森 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 ' +
    '福田 太田 西村 藤井 金子 岡本 藤原 中野 三浦 原田 中川 松田 竹内 小野 田村 中山 和田 石田 森田 上田 ' +
    '原 柴田 酒井 工藤 横山 宮崎 宮本 内田 高木 安藤 島田 谷口 大野 高田 丸山 今井 河野 藤本 村田 武田 ' +
    '上野 杉山 増田 小山 大塚 平野 菅原 久保 松井 千葉 岩崎 桜井 木下 野口 松尾 菊地 野村 新井 佐野 大西 ' +
    '杉本 浜田 菅野 市川 古川 平田 東 中西 小松 北村 安田 五十嵐 川口 関 辻 本田 久保田 吉川 永井 宮田 ' +
    '堀 荒木 大島 片山 吉村 水野 小島 西田 星野 熊谷 荒井 飯田 秋山 須藤 南 土屋 岩田 尾崎 服部 川村').split(' ');

  BB.GIVEN = ('翔太 大輝 拓海 蓮 颯太 悠斗 陽翔 湊 大和 海斗 健太 隼人 翔 優斗 涼介 直樹 亮 雄大 大地 航 ' +
    '陸 樹 蒼 悠真 晴 碧 奏太 瑛太 一輝 和也 達也 慎吾 誠 剛 光 康介 純平 智也 雅人 裕太 拓真 将大 恭平 ' +
    '竜也 勇気 駿 新 匠 創 響 大翔 陽向 結翔 颯 朝陽 律 蒼空 湊斗 怜 啓太 修平 圭吾 秀樹 浩二 正人 健吾 ' +
    '翼 歩夢 楓 晃 雄太 俊介 洋平 拓也 亮太 慶太 宏樹 祐介 春樹 壮真 琉生 凌 迅 篤 圭 尚輝 玲央 理人 ' +
    '宗一郎 健太郎 龍之介 慎之介 晴人 悠人 遥斗 克也 貴之 誠也 哲平 竜馬 力 晶 優希 一真 太一 陽介 大貴 ' +
    '弘樹 涼太 敦也 周平 彰 光太郎 聖也 敬太 友哉 大雅 憲吾 幸太 隆之介 直人 秀人 真之 拓郎 啓介 拓斗').split(' ');

  BB.PREFS = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京',
    '神奈川', '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪',
    '兵庫', '奈良', '和歌山', '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀',
    '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];

  // 都道府県の正式な名前（北海道／東京都／大阪府・京都府／○○県）と、地方大会の呼び名（どの地方でも「地方大会」）
  BB.prefFull = function (pref) { return pref === '北海道' ? '北海道' : pref === '東京' ? '東京都' : (pref === '大阪' || pref === '京都') ? pref + '府' : pref + '県'; };
  BB.prefExam = function () { return '地方大会'; };

  // 対戦校名のパーツ（架空の地名）
  BB.PLACE = ('東陵 西浦 南条 北斗 朝日 青葉 若葉 緑ヶ丘 桜台 桐生原 白鷺 大和田 葵 明星 光陽 清流 霧島台 ' +
    '鳳凰 栄和 高嶺 松風 千早 星城 浜風 汐見 雲雀丘 紅葉台 水城 杜の宮 山吹 錦町 天神台 美園 港北台 ' +
    '川辺 柳原 菖蒲 鷹ノ巣 鶴見台 宝来 大谷原 篠原 富岳 瑞穂 梓川 黒潮 弥生 旭台 金剛 剣崎').split(' ');
  BB.SCHOOL_SUFFIX = ['高校', '高校', '高校', '学園', '実業', '商業', '工業', '第一', '学院', '大附属', '館'];

  // 架空のプロ球団
  BB.PRO_TEAMS = ['北海フロンティアーズ', '仙台フォレスターズ', '埼玉ウォリアーズ', '千葉オーシャンズ',
    '東京ブレイズ', '横浜シーガルズ', '名古屋アイアンズ', '大阪キャッスルズ', '神戸ハーバーズ',
    '広島スカーレッツ', '四国サンライズ', '福岡ファルコンズ'];

  BB.POSITIONS = ['投', '捕', '一', '二', '三', '遊', '左', '中', '右'];
  // DH制：守備につく8人＋指名打者（投手は打席に立たない）
  BB.FIELD_POS = ['捕', '一', '二', '三', '遊', '左', '中', '右'];
  BB.POS_FULL = { '指': '指名打者', '投': '投手', '捕': '捕手', '一': '一塁手', '二': '二塁手', '三': '三塁手', '遊': '遊撃手', '左': '左翼手', '中': '中堅手', '右': '右翼手' };
  BB.POS_KATA = { '指': 'DH', '投': 'ピッチャー', '捕': 'キャッチャー', '一': 'ファースト', '二': 'セカンド', '三': 'サード', '遊': 'ショート', '左': 'レフト', '中': 'センター', '右': 'ライト' };

  BB.STAT_KEYS = ['meet', 'power', 'speed', 'arm', 'field', 'catch'];
  BB.STAT_LABEL = { traj: '弾道', meet: 'ミート', power: 'パワー', speed: '走力', arm: '肩力', field: '守備力', catch: '捕球' };

  // パワプロ準拠のランク境界（S:90-100 A:80-89 B:70-79 C:60-69 D:50-59 E:40-49 F:20-39 G:1-19）
  BB.rank = function (v) {
    if (v >= 101) return 'SS';
    if (v >= 90) return 'S';
    if (v >= 80) return 'A';
    if (v >= 70) return 'B';
    if (v >= 60) return 'C';
    if (v >= 50) return 'D';
    if (v >= 40) return 'E';
    if (v >= 20) return 'F';
    return 'G';
  };

  // 乱数（シード不要、Math.random）
  BB.rnd = function () { return Math.random(); };
  // 同じ文字列（シード）なら、同じ乱数の並びで処理する（ロードし直しても、同じ相手チーム・同じ紹介文になる）
  BB.withSeed = function (seed, fn) {
    var h = 1779033703 ^ String(seed).length, i, c;
    for (i = 0; i < String(seed).length; i++) { c = String(seed).charCodeAt(i); h = Math.imul(h ^ c, 3432918353); h = (h << 13) | (h >>> 19); }
    var a = (h ^ (h >>> 16)) >>> 0, orig = Math.random;
    Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { return fn(); } finally { Math.random = orig; }
  };
  BB.ri = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  BB.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  BB.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  BB.gauss = function () {
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  BB.chance = function (p) { return Math.random() < p; };
  BB.uid = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  BB.shuffle = function (a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  BB.weighted = function (pairs) { // [[value, weight], ...]
    var total = 0, i;
    for (i = 0; i < pairs.length; i++) total += pairs[i][1];
    var r = Math.random() * total;
    for (i = 0; i < pairs.length; i++) { r -= pairs[i][1]; if (r <= 0) return pairs[i][0]; }
    return pairs[pairs.length - 1][0];
  };

  BB.fullName = function (usedSet) {
    for (var k = 0; k < 50; k++) {
      var n = BB.pick(BB.SURNAMES) + ' ' + BB.pick(BB.GIVEN);
      if (!usedSet || !usedSet[n]) { if (usedSet) usedSet[n] = 1; return n; }
    }
    return BB.pick(BB.SURNAMES) + ' ' + BB.pick(BB.GIVEN);
  };

  BB.schoolName = function (used) {
    for (var k = 0; k < 80; k++) {
      var n = BB.pick(BB.PLACE) + BB.pick(BB.SCHOOL_SUFFIX);
      if (!used || !used[n]) { if (used) used[n] = 1; return n; }
    }
    return BB.pick(BB.PLACE) + '高校';
  };

  // 成績計算
  BB.emptyStats = function () {
    return { G: 0, PA: 0, AB: 0, H: 0, D: 0, T: 0, HR: 0, RBI: 0, R: 0, BB: 0, HBP: 0, SO: 0, SH: 0, SF: 0, SB: 0, CS: 0 };
  };
  BB.addStats = function (a, b) {
    for (var k in b) if (typeof b[k] === 'number' && k in a) a[k] += b[k];
    return a;
  };
  BB.calc = function (s) {
    var avg = s.AB > 0 ? s.H / s.AB : 0;
    var obpDen = s.AB + s.BB + s.HBP + s.SF;
    var obp = obpDen > 0 ? (s.H + s.BB + s.HBP) / obpDen : 0;
    var tb = (s.H - s.D - s.T - s.HR) + 2 * s.D + 3 * s.T + 4 * s.HR;
    var slg = s.AB > 0 ? tb / s.AB : 0;
    return { avg: avg, obp: obp, slg: slg, ops: obp + slg, tb: tb };
  };
  BB.fmt3 = function (v) { // .285 形式
    var s = v.toFixed(3);
    return s.charAt(0) === '0' ? s.slice(1) : s;
  };
})(globalThis.BB = globalThis.BB || {});
