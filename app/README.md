# 打つだけ高校野球 iOSアプリ（Capacitor）

ブラウザ版（`../src` → `../dist/index.html`）を**コピーして**同梱する iOS アプリ。ブラウザ版のファイルは書き換えない。
資料は `../docs/ios/`（まず `USER-TASKS.md`）。

## ブラウザ版との関係
* ブラウザ版（`src/`・`dist/`）は**一切書き換えない**。`scripts/build-www.mjs` が、コピー（`www/`）にだけ変換をかける。
* 変換の中身：1ファイルの断片を完全な HTML にする／Google Fonts を外す（数字用の Archivo だけ同梱）／claude.ai 用の `<meta>` を外す／「ブラウザに保存」などの文言をアプリ用に直す／結果画面などの「次へ」に広告の区切り（`adBreak`）を足す。探す箇所が見つからなければ、黙って進まずエラーで止まる。

## 構成
| 場所 | 役割 |
|---|---|
| `scripts/build-www.mjs` | `tools/build.py` で `dist/index.html` を作り直し → `www/` に組み立て。`HS_ADS_MODE=prod` で本番広告 |
| `native/bridge.js` | 広告（AdMob）・同意（UMP）・ATT・スプラッシュ・外部リンク・中断復帰・設定画面の足し物（同意の変更・ライセンス） |
| `native/ads-config.js` | **広告の設定（場所・頻度・テスト/本番）** |
| `native/app.css` | Safe Area・拡大防止・バナーの余白 |
| `scripts/patch-ios.mjs` | `Info.plist` 等に、広告・ATT・言語（ja）・縦固定・iPhone 専用の設定を入れる（何度実行しても同じ） |
| `scripts/make-assets.mjs` | アイコン（1024・透過なし）とスプラッシュ |
| `scripts/test-bridge.mjs` | 橋渡しの自動テスト（ネイティブを偽物に差し替えて Playwright で確かめる） |
| `ios/` | `cap add ios` で生成した Xcode プロジェクト（Swift Package Manager）。`ios/skadnetwork-extra.txt` は SKAdNetwork の ID 一覧 |

## よく使うコマンド
```bash
cd app
npm ci
npm run build:www       # www/ を作る（python3 が要る）
npm run test:bridge     # 橋渡しの自動テスト
npm run sync            # www → ios に反映し、Info.plist を整える（Mac なしでも動く）
npm run assets          # アイコン・スプラッシュを作り直す
```
ビルド・署名・TestFlight は、GitHub Actions の「iOS TestFlight」（Mac は不要）。コンパイルだけの確認は「iOS compile check」。

## 守ること
* 開発中・TestFlight は**テスト広告のまま**（`useTestAds: true`）。本番は、CI の `production = true` のときだけ。
* 本番広告は、自分でタップしない。
* 広告の場所・頻度を変えるときは `native/ads-config.js` だけを触る。
