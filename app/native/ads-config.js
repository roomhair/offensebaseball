/* ==================================================
   打つだけ高校野球 iOSアプリ  広告の設定（ここだけ見れば、広告の出し方を変えられる）

   ・ブラウザ版には読み込まれない（アプリ用の www/ にだけ入る）。
   ・このファイルは、リポジトリではいつもテスト広告のまま（useTestAds: true、prod は空）。
     本番広告のビルドは、GitHub Actions の「iOS TestFlight」を production オンで動かすと、
     build-www.mjs が、Secrets の広告ユニットIDを入れて useTestAds: false にした写しを作る。
     prod が空のまま本番にしても、広告は出ない（誤って空のIDで動かさないため）。
   ・広告は画面下のバナーだけ（ゲームを止める全画面広告は出さない）。
   ・テスト広告（Google が用意した、押しても課金されない広告）と本番広告は、useTestAds の1つだけで切り替わる。
   ・自分で本番広告をタップしない（アカウントが止められる）。
   ================================================== */
window.HS_ADS_CONFIG = {

  /* true … テスト広告だけ。開発・TestFlight 用。
     false … 本番広告。App Store に出すビルドの直前に false にする。 */
  useTestAds: true,

  ids: {
    /* Google 公式のテスト用ID（iOS）。どのアプリでも使える */
    test: {
      banner: 'ca-app-pub-3940256099942544/2934735716',
    },
    /* 本番。AdMob で「iOSアプリ」を登録し、広告ユニットを作って、ca-app-pub-XXXX/YYYY を入れる */
    prod: {
      banner: '',
    },
  },

  /* ---------- バナー広告 ----------
     画面の下に出す。操作の邪魔にならない画面だけ。
     試合中（match）・オーダー変更（order）・新規作成（newgame）・優勝などの演出（champion・awaken）・
     ドラフト（retire）・ダイアログが開いているあいだは出さない。名前は、ゲームの画面の名前（BB.UI.screen）。 */
  banner: {
    enabled: true,
    screens: [
      'title',       // タイトル
      'home',        // 学校のホーム（部員一覧）
      'result',      // 試合の結果
      'growth',      // 試合後の成長
      'bracket',     // 大会の組み合わせ
      'tourneyEnd',  // 大会の結果
      'winter',      // 冬の成長
      'newyear',     // 新年度
      'records',     // 記録
    ],
  },

  /* ゲームを止める全画面広告（インタースティシャル）は出さない。広告は画面下のバナーだけ。 */

  /* iOS 14.5 以降の追跡の確認（ATT）を出すか。UMP（同意）のあとに、1回だけ */
  askTracking: true,
};
