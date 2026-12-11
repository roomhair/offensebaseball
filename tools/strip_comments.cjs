// 公開用のビルド（ブラウザ版のサイト・iOSアプリ）から、JavaScript と CSS のコメントを取り除く。
//   node tools/strip_comments.cjs <ファイル>...   （.html は中の <script>・<style> を、.css はファイル全体を、その場で書き換える）
// ・JavaScript は TypeScript のコンパイラ（removeComments）で処理する。文字列や正規表現の中の「//」「/*」を壊さない。
//   ESNext のまま出力するので、書き方の変換（古いブラウザ向けの書き換えなど）はしない。
// ・<script type="application/ld+json"> などの、JavaScript でないものは触らない。
// ・処理のあとで、すべてのスクリプトが構文として正しいかを確かめ、だめならエラーで止まる。
const fs = require('fs');
const path = require('path');
let ts;
// TypeScript を探す順：この場所から → アプリ（app/node_modules。iOS のビルド機ではここにだけ入っている）→ 全体に入れたもの
for (const f of [() => require('typescript'), () => require(path.join(__dirname, '..', 'app', 'node_modules', 'typescript')),
  () => require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'typescript'))]) { try { ts = f(); break; } catch (e) { } }
if (!ts) { console.error('TypeScript が見つかりません（app で npm ci するか、npm i -g typescript）'); process.exit(1); }

function stripJs(code) {
  return ts.transpileModule(code, {
    compilerOptions: { allowJs: true, removeComments: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.None, alwaysStrict: false, noImplicitUseStrict: true },
    reportDiagnostics: false,
  }).outputText;
}
function stripCss(css) {
  if (/["'][^"'\n]*\/\*/.test(css)) throw new Error('CSS の文字列の中に /* があるので、安全に消せません');
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}
function checkJs(code, where) {
  try { new Function(code); } catch (e) { throw new Error(where + ' の構文が壊れました: ' + e.message); }
}

for (const file of process.argv.slice(2)) {
  let text = fs.readFileSync(file, 'utf8');
  const before = text.length;
  if (file.endsWith('.css')) text = stripCss(text);
  else {
    let n = 0;
    text = text.replace(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g, (all, attrs, body) => {
      attrs = attrs || '';
      if (/\bsrc=/.test(attrs) || (/\btype=/.test(attrs) && !/type=["'](text|application)\/javascript["']/.test(attrs))) return all;
      const js = stripJs(body);
      checkJs(js, file + ' の ' + (++n) + '番目の <script>');
      return '<script' + attrs + '>\n' + js + '</script>';
    });
    text = text.replace(/<style(\s[^>]*)?>([\s\S]*?)<\/style>/g, (all, attrs, body) => '<style' + (attrs || '') + '>' + stripCss(body) + '</style>');
    text = text.replace(/<!--(?!\s*\[)[\s\S]*?-->\n?/g, '');   // HTML のコメント
  }
  fs.writeFileSync(file, text);
  console.log('コメントを除去: ' + file + '（' + Math.round(before / 1024) + 'KB → ' + Math.round(text.length / 1024) + 'KB）');
}
