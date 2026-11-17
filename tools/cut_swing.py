# 参考画像（打者の各ポーズ）から打者だけを切り抜く
import sys, json, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
from collections import deque
U='assets/ref/'
CFG={
 'c5':dict(f='c528b280-image.jpg',poly=[(24,8),(76,6),(82,30),(100,60),(162,78),(168,92),(100,84),(66,92),(64,128),(62,150),(50,176),(18,176),(24,145),(32,120),(20,92),(24,40)],foot=(36,176),bat=(92,72,164,88,6)),
 'c1':dict(f='f3f00bb3-image.jpg',poly=[(38,14),(100,10),(106,44),(135,62),(200,94),(203,108),(190,109),(130,88),(100,95),(80,112),(92,160),(102,192),(97,198),(72,234),(36,234),(40,205),(55,165),(38,120),(40,58)],foot=(57,232),noball=(172,76,200,95),bat=(124,72,201,103,6.5)),
 'fo':dict(f='0cf9aee7-image.jpg',poly=[(34,70),(62,58),(80,28),(103,4),(124,8),(128,44),(120,80),(116,110),(118,170),(124,173),(124,187),(100,190),(92,216),(66,216),(74,190),(84,150),(80,112),(80,88),(40,90)],foot=(78,214)),
}
S=4
meta={}
for k,c in CFG.items():
    im=Image.open(U+c['f']).convert('RGB'); W,H=im.size
    big=im.resize((W*S,H*S),Image.LANCZOS); a=np.asarray(big).astype(int)
    r,g,b=a[...,0],a[...,1],a[...,2]
    green=(g>r+25)&(g>b+40)
    orange=(r>170)&(g>90)&(g<185)&(b<120)&(r-b>90)
    shadow=(r>100)&(r<215)&(g>98)&(g<150)&(b<95)&(r-b>55)&(r>g+20)
    white=(r>210)&(g>200)&(b>175)&(r>=b-5)&(np.abs(r-g)<40)
    bg=green|orange|shadow|white
    batm=np.zeros(r.shape,bool)
    if 'bat' in c:
        x0,y0,x1,y1,hw=c['bat']; YY,XX=np.mgrid[0:r.shape[0],0:r.shape[1]]/S
        L=np.hypot(x1-x0,y1-y0); ux,uy=(x1-x0)/L,(y1-y0)/L
        al=(XX-x0)*ux+(YY-y0)*uy; pp=np.abs(-(XX-x0)*uy+(YY-y0)*ux)
        batm=(al>-2)&(al<L+1.5)&(pp<hw)
        batm&=~((g>r+12)&(g>b+15))   # 芝は除く
        bg=bg&~batm
    pm=Image.new('L',(W*S,H*S),0); ImageDraw.Draw(pm).polygon([(x*S,y*S) for x,y in c['poly']],fill=255)
    pm=np.asarray(pm)>0
    # 多角形の外は背景。外側から背景色をたどって消す
    seen=~pm; q=deque(zip(*np.nonzero(seen)))
    Hh,Ww=r.shape
    # 境界の画素だけ起点にする
    edge=pm&(cv2.dilate((~pm).astype(np.uint8),np.ones((3,3),np.uint8))>0)&bg
    q=deque(zip(*np.nonzero(edge))); seen=seen|edge
    while q:
        y,x=q.popleft()
        for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
            yy,xx=y+dy,x+dx
            if 0<=yy<Hh and 0<=xx<Ww and not seen[yy,xx] and bg[yy,xx]: seen[yy,xx]=1; q.append((yy,xx))
    if 'noball' in c:
        x0,y0,x1,y1=[v*S for v in c['noball']]
        ball=np.zeros_like(fg); ball[y0:y1,x0:x1]=1
        fg&=~(ball&((r>200)&(g>200)&(b>190)|(np.abs(r-g)<20)&(np.abs(g-b)<20)&(r>120)))
    linegreen=(g>r+12)&(g>b+15)
    cream=(r>190)&(g>170)&(b>130)&(r>=b+15)
    yy=np.mgrid[0:a.shape[0],0:a.shape[1]][0]/S
    low=yy>c['foot'][1]-0.5*(c['foot'][1]-c['poly'][1][1])
    fg&=~((green|linegreen|((orange|cream|shadow)&low))&~batm)
    n,lab,st,_=cv2.connectedComponentsWithStats(m)
    big_i=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); m=(lab==big_i).astype(np.uint8)*255
    m[(fg&batm)]=255  # バットは必ず残す
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    alpha=Image.fromarray(m).filter(ImageFilter.GaussianBlur(1.1))
    out=big.convert('RGBA'); out.putalpha(alpha)
    bb=out.getbbox(); out=out.crop(bb)
    ys=np.nonzero(m)[0]; top=ys.min()/S
    fx,fy=c['foot']
    meta[k]=dict(x0=bb[0]/S-fx,y0=bb[1]/S-fy,w=(bb[2]-bb[0])/S,h=(bb[3]-bb[1])/S,height=fy-top)
    o2=out.resize((out.width*3//8,out.height*3//8),Image.LANCZOS); o2.save('assets/batter_%s.png'%k,optimize=True)
    pv=Image.new('RGBA',out.size,(255,0,255,255)); pv.alpha_composite(out); pv.convert('RGB').save('assets/ref/prev_%s.png'%k)
print(json.dumps(meta))
json.dump(meta,open('assets/batter_swing_meta.json','w'))
