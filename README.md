# 打つだけ高校野球（offensebaseball）

高校野球部の監督として部員を育て、夏の県予選・全国大会を勝ち抜くブラウザゲーム。
攻撃のみ操作（打つ／バント／盗塁）、守備は自動進行。卒業生はドラフトでプロ入りし、毎年のプロ成績を追跡できる。

## 構成
- `src/data.js` 名前・球団などのデータ、ランク変換、成績計算（打率・出塁率・長打率・OPS）
- `src/engine.js` 試合エンジン（1球ごとの判定、打球判定、走塁、守備自動処理、盗塁、バント、タイブレーク）
- `src/season.js` 年度進行、トーナメント、練習試合の成長、引退・評価・ドラフト、プロ成績生成、セーブ
- `src/field.js` Canvasのフィールド描画・ドット絵、効果音・BGM（WebAudio）
- `src/ui.js` 画面と画面遷移
- `tools/build.py` 1ファイルにまとめて `dist/index.html` を生成
- `tools/sim.js` バランス検証（`node tools/sim.js match|career|pro`）
- `tools/e2e.js` ブラウザ動作確認（Playwright）

## ビルド
```
python3 tools/build.py
```
