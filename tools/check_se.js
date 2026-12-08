// 効果音ver.1.0／2.0を OfflineAudioContext で鳴らし、各音の最大音量・長さ・エラーを確認する（耳での確認の代わりの機械的なチェック）  node tools/check_se.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file:///home/user/offensebaseball/dist/index.html');await p.waitForTimeout(1500);
const r=await p.evaluate(async()=>{
 const names=['click','ball','strike','foul','hit','out','cheer','hr','score','win','lose','up','draft'];const out={};
 for(const ver of [1,2]){ for(const n of names){
  const A=BB.Audio; const sr=44100; const oc=new OfflineAudioContext(2,sr*6,sr);
  A.ctx=oc; A.seGain=oc.createGain(); A.bgmGain=oc.createGain(); A.seGain.gain.value=1; A.settings.se=70; A.settings.seVer=ver;
  const lim=oc.createDynamicsCompressor(); A.seGain.connect(oc.destination);
  A._last={}; A._long=0;
  try{ A.se(n); }catch(e){ out[ver+n]='ERR '+e.message; continue; }
  const buf=await oc.startRendering(); const d=buf.getChannelData(0); let pk=0,ss=0,last=0;
  for(let i=0;i<d.length;i++){const a=Math.abs(d[i]); if(a>pk)pk=a; ss+=d[i]*d[i]; if(a>0.003) last=i;}
  out[ver+n]={peak:+pk.toFixed(2),rms:+Math.sqrt(ss/d.length).toFixed(3),tail:+(last/sr).toFixed(2)};
 }}
 return out;});
for(const k in r) console.log(k, JSON.stringify(r[k]));
console.log(errs);await b.close()})();
