# ユーザー提供のスイング連続画像（assets/ref/swing_sheet.jpg）から打者を切り抜く
import numpy as np, cv2, json, sys
from PIL import Image, ImageFilter
from collections import deque
S=4
out={}
P=[(2,64,271,699),(278,64,547,699),(553,64,822,699),(829,64,1097,699),(1104,64,1374,699)]
for i in range(1,6):
    im=Image.open('assets/ref/swing_sheet.jpg').convert('RGB').crop(P[i-1]).convert('RGB'); W,H=im.size
    big=im.resize((W*S,H*S),Image.LANCZOS); a=np.asarray(big).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
    yy,xx=np.mgrid[0:H*S,0:W*S]/S
    green=(g>r+12)&(g>b+20)
    orange=(r>110)&(r-g>55)&(r-g<130)&(g-b>40)
    cream=((r>195)&(g>180)&(b>140)&(r>=b-3)&(yy>420))|((r>185)&(g>185)&(b>170)&(np.abs(r-b)<30)&(yy>460))
    shadow=(r>80)&(r<220)&(g>40)&(g<150)&(b<115)&(r-g>40)&(g-b>25)
    region=(yy>140)&(yy<600)&(xx<W-26)&~((xx>125)&(xx<190)&(yy<240))
    if i==3: region&=~(((xx-243)**2+(yy-240)**2)<15**2)
    fg=(region&~(green|orange|cream|shadow)).astype(np.uint8)*255
    fg=cv2.morphologyEx(fg,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    n,lab,st,_=cv2.connectedComponentsWithStats(fg)
    k=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); m=(lab==k).astype(np.uint8)*255
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    # 穴埋め（体の内側の小さな穴）
    inv=(255-m).astype(np.uint8); n2,l2,s2,_=cv2.connectedComponentsWithStats(inv)
    for j in range(1,n2):
        if s2[j,cv2.CC_STAT_AREA]<2500 and s2[j,cv2.CC_STAT_LEFT]>0 and s2[j,cv2.CC_STAT_TOP]>0: m[l2==j]=255
    alpha=Image.fromarray(m).filter(ImageFilter.GaussianBlur(1.0))
    o=big.convert('RGBA'); o.putalpha(alpha); bb=o.getbbox(); o=o.crop(bb)
    out['g%d'%i]=dict(x0=bb[0]/S,y0=bb[1]/S,w=(bb[2]-bb[0])/S,h=(bb[3]-bb[1])/S)
    o.resize((o.width//2,o.height//2),Image.LANCZOS).save('assets/batter_g%d.png'%i,optimize=True)
print(json.dumps(out)); json.dump(out,open('assets/batter_gen_meta.json','w'))
