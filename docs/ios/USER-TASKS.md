# あなたが行う作業（GitHub・AdMob・App Store Connect）と順番

勝手に契約・支払い・本人確認・本番広告のタップなどはしません。以下は、**あなたにしかできない作業**です。
上から順に進めます。**★ は、先に私に確認が要る・費用が関わるもの**です。
**審査に出すのは、強奪高校野球の審査が通ってから**です（手順 6）。それまでは、TestFlight での確認までにしてください。

## 0. 決めたこと（変えたいときは、最初のビルドの前に）
| 項目 | 値 |
|---|---|
| アプリ名 | 打つだけ高校野球（App Store で同名があると使えません。取れなければ、末尾に「 – 高校野球の打撃ゲーム」などを足す） |
| Bundle ID | `com.roomhaird.utsudakekoukou`（**あとから変えられません**） |
| SKU | `utsudake-ios`（なんでもよい） |
| 対応端末 | iPhone 専用（iOS 15 以上） |

## 1. GitHub（先にやる）
### 1-1. リポジトリを公開にする（★ macOS の実行時間が無料になる）
1. https://github.com/roomhair/offensebaseball を開く → 上のタブ「Settings」。
2. 「General」を一番下までスクロール → 赤い枠「Danger Zone」→「Change repository visibility」→「Change visibility」→「Make public」。
3. 画面の指示に従って、リポジトリ名を入力して確認。
* **公開すると、コード・`assets/`（取り込み画像など、72MB）・コミットの履歴が、誰でも読めるようになります。** 公開したくないものが入っていないか、先に見てください（鍵・パスワードの類は、このリポジトリには入れていません）。

### 1-2. Secrets を入れる（強奪高校野球と同じ値を、このリポジトリにも）
Settings → 左の「Secrets and variables」→「Actions」→「New repository secret」。1つずつ「Name」と「Secret」を入れて「Add secret」。

| Name | 値（どこにあるか） |
|---|---|
| `APPLE_TEAM_ID` | 強奪高校野球と同じ Team ID（10文字） |
| `ASC_KEY_ID` | 同じ API キーの Key ID |
| `ASC_ISSUER_ID` | 同じ Issuer ID |
| `ASC_KEY_P8` | 同じ .p8 ファイルの中身を、`-----BEGIN PRIVATE KEY-----` から `-----END PRIVATE KEY-----` まで、そのまま貼る |
| `ADMOB_APP_ID` | 手順 2 で作る、このゲームの AdMob アプリ ID（`ca-app-pub-…~…`。**~ が入っている**） |
| `ADMOB_BANNER_ID` | 手順 2 で作る、バナーの広告ユニット ID（`ca-app-pub-…/…`。**/ が入っている**） |
| `ADMOB_INTERSTITIAL_ID` | 手順 2 で作る、インタースティシャルの広告ユニット ID（同上） |

* API キーの権限は **Admin**（強奪高校野球と同じキーなら、設定済みのはずです）。App Store Connect → 「ユーザーとアクセス」→「統合」→「App Store Connect API」で確認できます。
* 値は、チャットや Issue に貼らないでください。

## 2. AdMob（Google）：アプリと広告ユニットを作る
1. https://admob.google.com にログイン（これまでと同じアカウント。パブリッシャー ID `pub-1646091398696967`）。
2. 左メニュー「アプリ」→「アプリを追加」。
   * プラットフォーム：**iOS**
   * 「アプリは App Store または Google Play に掲載されていますか？」→ **いいえ**（公開後に連携できます）
   * アプリ名：`打つだけ高校野球`
   * 「追加」→ 表示される **アプリ ID（`ca-app-pub-…~…`）** を控える → 手順 1-2 の `ADMOB_APP_ID`。
3. そのアプリの画面で「広告ユニットを追加」を2回。
   1. **バナー**：名前 `バナー`。「作成」→ **広告ユニット ID（`ca-app-pub-…/…`）** を控える → `ADMOB_BANNER_ID`。
   2. **インタースティシャル**：名前 `全画面`。**フォーマット：インタースティシャル**。作成して、広告ユニット ID を控える → `ADMOB_INTERSTITIAL_ID`。
4. 左メニュー「プライバシーとメッセージ」→「GDPR（欧州の規制メッセージ）」：このアプリに適用して、メッセージを**公開**（公開しないと、EU で同意の画面が出ず、広告が出なくなります）。強奪高校野球で作ったメッセージを、このアプリにも使えます。
5. app-ads.txt：**済み**（`https://roomhaird.com/app-ads.txt`。ドメインが同じなので、追加の作業は要りません）。App Store Connect の「マーケティング URL」が roomhaird.com 配下であることが条件です（手順 4）。
6. 「お支払い」：すでに設定済みのはずです。

## 3. TestFlight で実機確認（テスト広告）
1. （手順 1・2 が終わってから）このリポジトリの「Actions」タブ →左の「iOS TestFlight」→ 右の「Run workflow」。
   * 「Use workflow from」は、`claude/great-brahmagupta-wi4g87`（開発ブランチ）を選ぶ。
   * `production`（本番広告）は**オフ**。バージョンは `1.0.0`。
   * 緑の「Run workflow」。
2. 終わると（20〜40分）、実行結果の「Summary」に「ビルド番号」「テスト広告」と出ます。
3. App Store Connect（https://appstoreconnect.apple.com）→「TestFlight」に、ビルドが出ます（処理に10〜30分）。「内部テスト」に、自分を追加。
4. iPhone に「TestFlight」アプリを入れて、ビルドをインストール。
5. `TEST-REPORT.md` の「実機で確認する項目」を、上から確認。**特に、タイミング打撃の押し心地**（ボールが来た瞬間に押して、ブラウザ版と同じ感覚か）。
6. ダメなところは、画面の様子と Actions のログを私に見せてください。
* テスト広告は、タップしても課金されません。**本番広告は、絶対に自分でタップしないでください**（アカウントが止められます）。

## 4. App Store Connect にアプリを登録（審査に出す前の準備）
1. https://developer.apple.com/account → 「Certificates, IDs & Profiles」→「Identifiers」→「+」→「App IDs」→「App」→ 説明 `打つだけ高校野球`、Bundle ID `com.roomhaird.utsudakekoukou`（Explicit）→ Register。
2. https://appstoreconnect.apple.com →「マイ App」→「+」→「新規 App」：プラットフォーム iOS、名前、主言語＝日本語、バンドル ID＝上のもの、SKU＝`utsudake-ios`。
3. 「App 情報」「価格および配信状況」「App Store」タブに、`APP-STORE-LISTING.md` の内容を貼る。
   * サポート URL：`https://roomhaird.com/contact.html`
   * プライバシーポリシー URL：`https://roomhaird.com/privacy.html`（**手順 5 の追記が先**）
   * マーケティング URL：roomhaird.com 配下のこのゲームのページ（**必須**。AdMob が app-ads.txt の確認に使います。ページの置き場所は、私に相談してください）
4. 「App のプライバシー」と「年齢制限」に回答（**回答は、Google の「Apple のデータ開示」ページと照合してください。私は照合できません**）。

## 5. プライバシーポリシー（★ あなたの確認が先）
`PRIVACY-POLICY-DRAFT.md` の追記案を読んで、よければ、`roomhair/baseball-statsquiz` の `privacy.html` に反映してください（私は、そのリポジトリに触っていません）。

## 6. 審査に出す（強奪高校野球が通ってから）
1. Actions → iOS TestFlight → Run workflow：**`production` をオン**、バージョン `1.0.0`。実行結果の Summary に、「本番広告」「ビルド番号」が出ることを確認（**審査に出すのは、本番広告のビルド**）。
2. App Store Connect の「App Store」タブで、そのビルドを選ぶ。スクリーンショットを上げる（TestFlight の実機で撮ったものが確実）。
3. 審査メモに `APP-STORE-LISTING.md` の「審査担当者向けメモ」を貼る。
4. 「審査に提出」。審査は、通常 1〜3 日。
5. 拒否されたら、拒否理由の文面を私に貼ってください。根本原因から直します。

## 7. 公開後
App Store の URL が決まったら、私に伝えてください。ブラウザ版への案内を足すかは、許可をもらってから決めます（いまは何も足しません）。
