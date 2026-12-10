# 打つだけ高校野球 iOSアプリ化（資料）

ブラウザ版（`src/` → `dist/index.html`。claude.ai の公開ページ）を維持したまま、iPhone アプリ版（`app/`）を足す取り組みの資料です。
手本は「強奪高校野球」のアプリ版（`roomhair/highbaseball-game`、ブランチ `claude/elegant-bardeen-gnqbll`）です。

| ファイル | 内容 |
|---|---|
| `00-investigation.md` | 調査結果（構造・iOS の問題・審査のリスク・費用・決めたこと） |
| `MY-TASKS.md` | **まずこれ。TestFlight までの、あなたのTodo（最新）** |
| `USER-TASKS.md` | **あなたが行う作業**（GitHub・AdMob・App Store Connect）。どこを押すか、細かく書いてある |
| `APP-STORE-LISTING.md` | App Store Connect に入れる文章・審査メモ・年齢制限・プライバシーの回答案 |
| `PRIVACY-POLICY-DRAFT.md` | プライバシーポリシー（roomhaird.com/privacy.html）に足す案（**未反映。あなたの確認が先**） |
| `TEST-REPORT.md` | テスト結果（やったこと・やっていないこと・実機で確認する項目） |

コードは、`app/`（Capacitor の iOS プロジェクト・広告の橋渡し・ビルドの手順）、`.github/workflows/`（`ios-compile.yml`・`ios-testflight.yml`）にあります。`app/README.md` に、コマンドの一覧があります。
