# 振り終わり：体はイラストそのもの。イラストのバットを切り出し、握りを中心に回して頭の後ろへ寝かせる
import sys, numpy as np
from PIL import Image
S=4; X0,Y0=44,118
full=Image.open(sys.argv[1]).convert('RGBA'); nob=Image.open(sys.argv[2]).convert('RGBA')
A=np.asarray(full).astype(int); N=np.asarray(nob).astype(int)
bat=(A[...,3]>30)&(N[...,3]<30)                     # バットだけの画素
yy,xx=np.mgrid[0:A.shape[0],0:A.shape[1]]
bat|=(np.abs(A[...,:3]-N[...,:3]).sum(-1)>60)&(A[...,3]>30)&(yy<(186-Y0)*S)
b=np.zeros_like(A); b[bat]=A[bat]
bimg=Image.fromarray(b.astype('uint8'),'RGBA')
def P(x,y): return (int(round((x-X0)*S)),int(round((y-Y0)*S)))
grip=P(106,184); ang=float(sys.argv[5])
NX0=-10; OW=(140-NX0)*S; OH=A.shape[0]
out=Image.new('RGBA',(OW,OH),(0,0,0,0)); off=(X0-NX0)*S
big=Image.new('RGBA',(OW,OH),(0,0,0,0)); big.paste(bimg,(off,0))
big=big.rotate(ang,center=(grip[0]+off,grip[1]),resample=Image.BICUBIC)
out.alpha_composite(big)
out.alpha_composite(nob,(off,0))
out.resize((OW*3//4,OH*3//4),Image.LANCZOS).save(sys.argv[3],optimize=True)
bg=Image.new('RGBA',out.size,(230,140,70,255)); bg.alpha_composite(out); bg.convert('RGB').save(sys.argv[4])
print(OW,OH)
