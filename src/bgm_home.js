// 画面ごとのBGM（mp3は bgm/ フォルダーに別ファイルで置き、ページから読み込む＝ページ本体の容量を使わない）：title＝タイトル、home＝ホームなど、pre＝大会の試合前、final＝県予選決勝の試合前、game＝試合中
(function (BB) { BB.BGM_FILE = {
  title: 'bgm/title.mp3', home: 'bgm/home.mp3', pre: 'bgm/pre.mp3', final: 'bgm/final.mp3', game: 'bgm/game.mp3', nat: 'bgm/nat.mp3', wld: 'bgm/wld.mp3', spc: 'bgm/spc.mp3', vic: 'bgm/vic.mp3', end: 'bgm/end.mp3', lose: 'bgm/lose.mp3', champ: 'bgm/champ.mp3'
};
  // 曲のつなぎ目：頭と最後の無音・小さい音を除いた「くり返し区間」（秒）。3つ目は重ねる秒数（ホームの曲は最後が約4秒かけて小さくなるので、小さくなり始める所で切って、長めに重ねる）。iPhoneの<audio>でも、最後の手前から頭へ飛ばして間を空けない
  BB.BGM_LOOP = {"champ": [0.12, 117.5, 0.3], "lose": [1.6, 120.57], "end": [1.1, 178.8], "vic": [0.03, 177.25], "final": [0.2, 176.97], "game": [0.0, 127.842], "nat": [0.03, 144.03], "wld": [1.06, 175.95], "spc": [0.14, 174.6], "home": [0.3, 173.45, 0.3], "pre": [0.05, 167.274], "title": [0.3, 175.121]}; })(globalThis.BB = globalThis.BB || {});
