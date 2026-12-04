// 追加のルール確認：盗塁死でチェンジ→同じ打者が先頭／サヨナラは必要な点だけ／インフィールドフライ
globalThis.localStorage={_d:{},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=String(v)}};
for (const f of ['data','engine','batball','pitching','body','season','scout']) require('../src/'+f+'.js');
const BB=globalThis.BB;const as=(c,m)=>{console.log(c?'ok  ':'NG  ',m);if(!c)process.exitCode=1};
BB.PERFECT_HR = false;   // 完璧タイミング＝必ず本塁打の仕様をこのテストでは切る（打球の質などを調べるため）
function mk(){const S=BB.newGame('A','神奈川');while(S.phase==='preseason'){BB.startMatch(S,'practice',S.players[0].id);BB.simWhole(S.match,'smart');BB.finishMatch(S);}BB.enterTournament(S);BB.startMatch(S,'pref');const m=S.match;m.usHome=false;m.half='top';return {S,m}}
// 1) 盗塁失敗で3アウト：打席にいた打者が次の回の先頭
{const {S,m}=mk();const r=S.players[3];m.bases=[{pid:r.id,name:r.name,speed:1},null,null];m.outs=2;m.order.us=4;
 const batter=BB.currentBatter(m).id;const sp=BB.stealProb;BB.stealProb=()=>0;
 const evs=BB.userPitch(m,{inZone:false,zx:2,zy:0,type:'x',kmh:130,dur:500,hand:'R'},{act:'take'});BB.stealProb=sp;
 // steal needs stealCall
 }
{const {S,m}=mk();const r=S.players[3];m.bases=[{pid:r.id,name:r.name,speed:1},null,null];m.outs=2;m.order.us=4;m.stealCall=true;
 const batter=BB.currentBatter(m).id;const sp=BB.stealProb;BB.stealProb=()=>0;
 const evs=BB.userPitch(m,{inZone:false,zx:3,zy:0,type:'x',kmh:130,dur:500,hand:'R',mv:{dx:0,dy:0}},{act:'take'});BB.stealProb=sp;
 as(evs[0].type==='steal'&&!evs[0].success&&evs[0].change,'盗塁失敗で3アウト・チェンジ');
 as(m.half==='bottom'&&m.order.us===4,'打席にいた打者の打順は進まない(order=4)');
 // 次の回（自軍の攻撃）が来るまで相手を進める
 while(!m.finished&&BB.battingSide(m)!=='us')BB.autoPA(m);
 as(!m.finished&&BB.currentBatter(m).id===batter,'次の回の先頭打者は盗塁死のときの打者');}
// 2) サヨナラ：2塁・3塁走者がいる同点9回裏、単打 → 勝ち越しの1点まで
{let capped=0,n=0;for(let t=0;t<300;t++){const {S,m}=mk();m.usHome=true;m.half='bottom';m.inning=9;m.R.us=3;m.R.them=3;m.outs=1;const ps=S.players;m.bases=[null,{pid:ps[1].id,name:'a',speed:80},{pid:ps[2].id,name:'b',speed:80}];
 const evs=BB.userPitch(m,{inZone:true,zx:0,zy:0,type:'ストレート',kmh:130,dur:500,hand:'R',mv:{dx:0,dy:0}},{act:'swing',err:0});
 if(m.finished&&m.winner==='us'){const hr=evs.some(e=>e.hr);if(hr){continue}n++;if(m.R.us===4)capped++;}}
 as(n>0&&capped===n,'サヨナラ打：本塁打以外は勝ち越しに必要な1点だけ ('+capped+'/'+n+')');}
// 3) インフィールドフライ：満塁・一死でポップがエラーになっても打者アウト
{let err=0,iff=0;for(let t=0;t<2000;t++){const {S,m}=mk();m.usHome=false;m.half='top';m.outs=1;const ps=S.players;m.bases=[{pid:ps[1].id,name:'a',speed:50},{pid:ps[2].id,name:'b',speed:50},{pid:ps[3].id,name:'c',speed:50}];
 const evs=BB.autoPA(m);evs.forEach(e=>{if(e.type==='play'&&e.kind==='pop'){if(e.error)err++;if(/インフィールドフライ/.test(e.text))iff++}})}
 as(err===0&&iff>0,'満塁のポップでエラー出塁なし・インフィールドフライ表示 ('+iff+'件)');}

