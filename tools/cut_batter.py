import numpy as np
from PIL import Image, ImageFilter
from collections import deque
im=Image.open('assets/batter_source.jpg').convert('RGB')
X0,Y0,X1,Y1=44,118,140,308
S=4
c=im.crop((X0,Y0,X1,Y1)).resize(((X1-X0)*S,(Y1-Y0)*S),Image.LANCZOS)
a=np.asarray(c).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
H,W=r.shape
green=(g>r+25)&(g>b+40)
orange=(r>170)&(g>90)&(g<185)&(b<120)&(r-b>90)
shadow=(r>120)&(r<215)&(g>70)&(g<150)&(b<95)&(r-b>60)&(r>g+25)
white=(r>215)&(g>205)&(b>185)&(abs(r-b)<45)&(r>=b-5)   # 白線（暖色寄りの白）
bg=green|orange|shadow|white
seen=np.zeros((H,W),bool); q=deque()
for x in range(W):
    for y in (0,H-1):
        if bg[y,x]: seen[y,x]=1; q.append((y,x))
for y in range(H):
    for x in (0,W-1):
        if bg[y,x]: seen[y,x]=1; q.append((y,x))
while q:
    y,x=q.popleft()
    for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
        yy,xx=y+dy,x+dx
        if 0<=yy<H and 0<=xx<W and not seen[yy,xx] and bg[yy,xx]: seen[yy,xx]=1; q.append((yy,xx))
from PIL import ImageDraw
poly=[(52,128),(60,123),(70,131),(97,158),(100,151),(110,149),(123,155),(131,168),(129,175),(123,177),(121,184),(129,190),(133,200),(129,209),(118,209),(110,214),(108,224),(113,236),(119,246),(117,257),(125,262),(125,273),(108,275),(104,284),(108,292),(111,303),(82,303),(84,290),(88,276),(88,266),(79,254),(70,240),(69,226),(71,210),(73,196),(79,186),(91,180),(92,172),(72,153),(51,136)]
pm=Image.new('L',(W,H),0); ImageDraw.Draw(pm).polygon([((x-X0)*S,(y-Y0)*S) for x,y in poly],fill=255)
pm=np.asarray(pm)>0
fg=pm&~seen&~green
m=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.MedianFilter(9))
# いちばん大きい連結成分だけ残す
ma=np.asarray(m)>127
lab=np.zeros((H,W),int); best=0; bestn=0; cur=0
for y0 in range(0,H,3):
    for x0 in range(0,W,3):
        if ma[y0,x0] and not lab[y0,x0]:
            cur+=1; n=0; q=deque([(y0,x0)]); lab[y0,x0]=cur
            while q:
                y,x=q.popleft(); n+=1
                for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                    yy,xx=y+dy,x+dx
                    if 0<=yy<H and 0<=xx<W and ma[yy,xx] and not lab[yy,xx]: lab[yy,xx]=cur; q.append((yy,xx))
            if n>bestn: bestn=n; best=cur
ma=lab==best
alpha=Image.fromarray((ma*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))
out=c.convert('RGBA'); out.putalpha(alpha)
out.resize((288,570),Image.LANCZOS).save('assets/batter_stance.png',optimize=True)
out.save('assets/full_bat.png')
# バットなし版：バット（ヘルメットより左上）を消し、ヘルメットに重なる部分は青で塗る
arr=np.asarray(out).copy()
yy,xx=np.mgrid[0:H,0:W]; ix=xx/S+X0; iy=yy/S+Y0
R,G,B=arr[...,0].astype(int),arr[...,1].astype(int),arr[...,2].astype(int)
tx,ty,gx,gy=55,131,106,184
L=np.hypot(gx-tx,gy-ty); ux,uy=(gx-tx)/L,(gy-ty)/L
along=(ix-tx)*ux+(iy-ty)*uy; perp=np.abs(-(ix-tx)*uy+(iy-ty)*ux)
batband=(along>-9)&(along<L-2)&(perp<9.5-3.5*np.clip(along/L,0,1))
helm=(((ix-108.5)/17)**2+((iy-165)/16.5)**2)<1
neck=batband&~helm&(ix>91)&(iy>168)
arr[batband&~helm&~neck,3]=0
import cv2
bgr=cv2.cvtColor(arr[...,:3].astype(np.uint8),cv2.COLOR_RGB2BGR)
bgr=cv2.inpaint(bgr,(neck.astype(np.uint8)*255),9,cv2.INPAINT_TELEA)
arr[...,:3]=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB); arr[neck,3]=255
tan=(R>150)&(G>115)&(B<200)&(R-B>30)
arr[tan&helm&batband,0]=45; arr[tan&helm&batband,1]=79; arr[tan&helm&batband,2]=168
Image.fromarray(arr).resize((288,570),Image.LANCZOS).save('assets/batter_nobat.png',optimize=True)
Image.fromarray(arr).save('assets/full_nobat.png')
print(out.size,bestn)
