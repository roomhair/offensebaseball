# 【あなたのTodo】TestFlight で自分の iPhone に入れるまで（2026-12-10 版）

ゴール：強奪高校野球と同じ「TestFlight（テスト中）」の状態にする。**審査提出はまだ**（強奪高校野球と同じく、まず実機で確認）。
下の ☐ を上から順に。**所要時間の目安：初回 約60分（待ち時間を除く）**。
値（キー・ID）は、チャットに貼らず、GitHub の画面にだけ入力してください。

## 強奪高校野球の現状（私がリポジトリの資料から確認できた範囲）
* ブラウザ版あり＋iOS アプリ版（Capacitor＋AdMob バナーのみ。全画面広告は出さない。2026-12 にアプリの仕組みからも撤去）。
* Bundle ID `com.roomhaird.godatsukoukou`。**TestFlight への初回アップロードは 2026-12-01 に成功**（ビルド3・テスト広告）。12-03 から、ビルド後に自動で内部テスターに配る仕組み。
* 審査は未提出（提出前チェックリストがある段階）。
* ※ App Store Connect の実際の画面は私には見えません。「今 TestFlight に何があるか」は、あなたの App Store Connect で確認してください。

## 私が済ませたこと（このリポジトリ）
* iOS アプリ（`app/`：Capacitor・Xcode プロジェクト）。ゲーム本体（`src/`）は変えずに、コピーに変換をかけて同梱。**BGM 11曲（mp3）も同梱**するよう直した。アイコン（1024・透過なし）あり。
* 橋渡しの自動テスト（全項目成功）、www の組み立て（成功）。
* GitHub Actions：`iOS setup check`（準備の確認・Bundle ID の自動登録）／`iOS TestFlight`（ビルド→署名→アップロード→テスターに配る。強奪高校野球で成功した方法）／`iOS TestFlight testers`（あなたをテスターに追加）。
* AdMob は、いまは **Google のテスト用 ID**（`app/admob-ids.json`）。**TestFlight まではこのままで動く**（AdMob の作業は審査の前でよい）。
* **できていない（できない）こと**：Mac・Xcode・Apple の認証が無いので、**ワークフローの実行はまだ1回もしていません**。最初は失敗する可能性があります（強奪高校野球でも数回直しました）。失敗したらログを見せてください。

## ☐ 1. 前提の確認（2分）
* リポジトリ `roomhair/offensebaseball` は**公開**（確認済み。macOS の実行は無料）。
* **公開で見られて困るものが入っていないか**：コードと `assets/` が誰でも見えます（鍵・パスワードは入れていません）。

## ☐ 2. GitHub の「既定のブランチ」を切り替える（3分）★私が代わりにできない設定
Actions の「Run workflow」ボタンは、**既定のブランチ（いまは `main`・README だけ）にワークフローがないと出ません**。
1. https://github.com/roomhair/offensebaseball/settings/branches を開く。
2. 「Default branch」の右の ⇄（切り替え）→ `claude/great-brahmagupta-wi4g87` を選び「Update」→ 確認。
   * （代わりに「`main` にマージしてよい」と私に言ってくれれば、私がマージします。どちらでも可）

## ☐ 3. App Store Connect の API キー情報を用意（強奪高校野球と**同じキーを使い回せます**・5分）
1. https://appstoreconnect.apple.com →「ユーザーとアクセス」→「統合」→「App Store Connect API」。
2. 強奪高校野球で作ったキーが一覧にあれば、その **キー ID** と、ページ上部の **Issuer ID** を控える。権限は **Admin**。
3. `.p8` ファイル（作成時に1回だけダウンロードできるもの）を、手元で探す。**無くした場合**は、新しいキーを作る（「+」→ 名前 `github`・アクセス `Admin` → 作成 → `.p8` をダウンロード。**再ダウンロード不可**）。
4. Team ID：https://developer.apple.com/account →「メンバーシップの詳細」の **チーム ID**（10文字）。

## ☐ 4. GitHub の Secrets に4つ入れる（5分）
1. https://github.com/roomhair/offensebaseball/settings/secrets/actions →「New repository secret」。
2. 次の4つを、1つずつ「Name」「Secret」に入れて「Add secret」。

| Name | 値 |
|---|---|
| `APPLE_TEAM_ID` | 手順3-4 のチーム ID |
| `ASC_KEY_ID` | 手順3 の キー ID |
| `ASC_ISSUER_ID` | 手順3 の Issuer ID |
| `ASC_KEY_P8` | `.p8` をテキストエディタで開き、`-----BEGIN PRIVATE KEY-----` から `-----END PRIVATE KEY-----` まで**全部**コピーして貼る |

## ☐ 5. App Store Connect に「アプリ」を作る（5分）★あなたにしかできない
アプリの新規作成は、Apple の仕様で API からできません。
1. https://appstoreconnect.apple.com →「マイ App」→「＋」→「新規 App」。
2. プラットフォーム＝**iOS**、名前＝`打つだけ高校野球`（使われていたら末尾に「 – 高校野球の打撃ゲーム」などを足す）、主言語＝**日本語**、SKU＝`utsudake-ios`、ユーザーアクセス＝フルアクセス。
3. バンドル ID の欄：`com.roomhaird.utsudakekoukou` が選べなければ、先に手順 6 を実行して（私の仕組みが自動登録します）から、この画面を開き直す。
   * **Bundle ID はあとから変えられません**。違うものにしたいなら、今のうちに教えてください。

## ☐ 6. 準備の確認（Actions・2分）
1. https://github.com/roomhair/offensebaseball/actions → 左の「iOS setup check」→「Run workflow」→ ブランチは既定のまま →「Run workflow」。
2. 終わったら実行結果を開き、下の「Summary」を読む。✅ が並べば OK。❌ は日本語で原因が出ます（キーが違う等）。
   * 「アプリがまだ無い」と出たら、手順 5 をやってからもう一度。

## ☐ 7. TestFlight にビルドを上げる（Actions・20〜40分）
1. Actions → 左の「iOS TestFlight」→「Run workflow」。
2. `production` は**オフのまま**、`marketing_version` は `1.0`。「Run workflow」。
3. 終わるまで待つ（緑✓）。**赤✗なら、ログの画面をそのまま私に見せてください**（秘密の値は出ません）。直して再実行します。
4. 成功すると、ビルド処理の完了を待って、**自動で内部テスターのグループに入ります**。

## ☐ 8. 自分をテスターにする（Actions・2分）
1. Actions →「iOS TestFlight testers」→ Run workflow。
2. あなたの Apple ID のメールに招待が届く。App Store Connect →「TestFlight」→「内部テスト」にグループができているのも確認。

## ☐ 9. iPhone で確認（15分〜）
1. iPhone に「TestFlight」アプリを入れる（App Store）。招待メールのリンク、またはアプリから「打つだけ高校野球」→「インストール」。
2. 確認すること（`TEST-REPORT.md` の C が詳細）：
   * 起動・タイトル・新規作成〜試合まで遊べる／**ボールが来た瞬間に押して、ブラウザ版と同じ感覚で打てるか（いちばん大事）**／BGM・効果音が鳴る（**マナースイッチがオンだと鳴らない**＝iOS の仕様）／閉じて開き直して続きから／画面の上下の余白／機内モードでも遊べる。
   * 広告は、いまはテスト広告（「Test Ad」と出る）。タップしても大丈夫。
3. 気になることは、画面（スクショ）と一緒に私に。

## ここまでで「強奪高校野球と同じ TestFlight の状態」です。以降は審査提出（まだ）
審査に出す前にやること（急ぎません）：
* AdMob に、このゲーム用のアプリと広告ユニット（バナーだけ）を作り、ID を `app/admob-ids.json` へ（`USER-TASKS.md` 手順 2）。**本番ビルドは、テスト用 ID のままだと止まります**。
* プライバシーポリシーへの追記（`PRIVACY-POLICY-DRAFT.md`）、App のプライバシー・年齢制限の回答、マーケティング URL、スクリーンショット（6.9 インチ）（`APP-STORE-LISTING.md`、`USER-TASKS.md` 手順 4〜6）。
* **広告を入れるかどうか**：この iOS 版は広告ありで作ってあります。**「広告なし」にもできます**（その方が審査もプライバシー回答も簡単）。希望を教えてください。
