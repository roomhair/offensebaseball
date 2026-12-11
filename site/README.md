# ブラウザ版（部屋 roomhaird.com に置く版）

**まだ公開していません。** 公開の準備だけ済ませてあります。

置き場所（予定）：`https://roomhaird.com/utsudake/`
（名前を変えるときは `tools/build_site.py` の `SLUG` を変えて作り直す）

強奪高校野球（`roomhair/highbaseball-game` の `highschool/`）と同じ作りにしてあります。

## 作り方

```sh
python3 tools/build_site.py        # → site/utsudake/
```

ゲーム本体（`src/`）から毎回作り直すので、ゲームを直したらこれを実行するだけで済みます。
ゲーム本体・claude.ai 版・iOSアプリ版は書き換えません。

| ファイル | 中身 |
|---|---|
| `utsudake/index.html` | ゲーム本体＋サイト用の `<head>`（タイトル・説明・canonical・OGP・構造化データ・AdSense の審査タグ）・広告枠・フッター |
| `utsudake/style.css` | 見た目（`<head>` を小さくするため別ファイル。本番の `check-adsense.sh` が大きい `<head>` で誤検知するため） |
| `utsudake/favicon.ico` ほか | アイコン（アプリと同じ絵 `app/assets/icon-source.png` から。`tools/make_site_icons.py`） |
| `utsudake/ogp.png` | SNSで共有されたときの画像 1200×630（`tools/make_site_ogp.cjs`） |
| `utsudake/site.webmanifest` | ホーム画面に追加したときの名前・アイコン |
| `utsudake/bgm/` | BGM（`dist/bgm/` のコピー。24MBあるので git には入れていない） |

## 広告

- 部屋の共通ファイル `../js/ads.js`（楽天アフィリエイト。`AD_CONFIG`）をそのまま使います。
  中身を変えるときは本番の `js/ads.js` を直すだけです。
- 枠は `ad-footer` の1つだけ。ページのいちばん下（フッターの上）で、ボタンのすぐ隣には置きません。
- **試合・オーダー・特訓など、操作が続く画面では枠ごと隠します**（誤タップは規約違反になるため）。
  出すのは タイトル・ホーム・試合結果・大会の終わり・年度の終わり・記録・トーナメント表・大会成績 だけ
  （`build_site.py` の `AD_SCREENS`）。
- 広告が出ているときだけ「当サイトはアフィリエイト広告（楽天アフィリエイト）を利用しています。」が出ます。
- `<head>` に AdSense の審査タグを直書きしてあります。
- 本番の `tools/check-adsense.sh utsudake` で確認済み（問題なし）。

## 本番に出すとき（やること）

0. **このリポジトリ（roomhair/offensebaseball）を非公開にする**（GitHub の Settings → Danger Zone → Change visibility → Make private）。
   開発用の参考画像と開発履歴が公開状態のため。非公開にすると GitHub Actions は月2000分（iOS ビルドは10倍で数えるので月10回前後）になり、
   1. の自動同期を使うなら、このリポジトリを読めるトークンが要る
1. `site/sync-utsudake.yml` を、本番（`roomhair/baseball-statsquiz`）の `.github/workflows/` に置く
   （「Sync highschool」と同じトークンの書き方に合わせる）。手で置くなら
   `python3 tools/build_site.py` のあと `site/utsudake/` を丸ごと本番の `utsudake/` にコピー
2. 本番の `index.html` の `<ol class="index">` に足す（番号は空いているものに）

```html
<li class="index__item">
  <a class="index__link" href="utsudake/">
    <span class="index__no">04</span>
    <span class="index__mark" aria-hidden="true">
      <!-- バット。小さく出しても形が残るように、線は太めに -->
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor"
           stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 25l14-14a3.2 3.2 0 0 1 4.5 4.5L11.5 29.5"/>
        <circle cx="9" cy="10" r="3"/>
      </svg>
    </span>
    <span class="index__name">打つだけ高校野球</span>
    <span class="index__desc">タイミングよく打つだけ。部員を育てて、夏の大会を勝ち抜く。卒業生はプロ野球へ。</span>
    <span class="index__meta">ひとりで<i>／</i>10〜30分</span>
  </a>
</li>
```

3. 本番の `sitemap.xml` に1行足す

```xml
<url>
  <loc>https://roomhaird.com/utsudake/</loc>
  <changefreq>weekly</changefreq>
  <priority>0.9</priority>
</url>
```

4. 本番の `privacy.html` の「ブラウザに保存する情報」に足す

```html
<li>「打つだけ高校野球」の進行状況・セーブデータ・設定（音量など）</li>
```

5. 公開前に決めること
   - 置き場所の名前（`utsudake` で良いか）
   - タイトル画面の「打撃テスト」ボタンを残すか（ゲーム本体にあるボタン）

## 試遊（本番と同じ形で確かめる）

`../js/ads.js` を見るので、部屋のルートに見立てたフォルダーに置いて確かめます。

```sh
mkdir -p /tmp/room/js && cp <強奪高校野球のリポジトリ>/js/ads.js /tmp/room/js/
cp -r site/utsudake /tmp/room/utsudake
cd /tmp/room && python3 -m http.server 8765
# → http://127.0.0.1:8765/utsudake/          （?adtest=1 で枠の位置だけ確認）
```
