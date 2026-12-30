"""
Cheetah print ink map (pattern-cheetah.jpg) from Sydni's leopard print (leopard-plan-with-purpose.jpg).
Every spot is lifted from her artwork (only spots wholly inside the print's own circle), turned / flipped,
and scattered on a sheet that wraps (seamless when repeated). 8-bit grey: 0 = ground, ~128 = rosette rim
and centre, 255 = spot. Run from product-studio/: python3 tools/build_cheetah_pattern.py (needs numpy,
scipy, Pillow; seeded, so it rebuilds the same file).
"""
A='src/design-library/assets/'
from PIL import Image
import numpy as np
from scipy import ndimage
rng=np.random.default_rng(7)
im=np.asarray(Image.open(A+'leopard-plan-with-purpose.jpg').convert('RGB')).astype(float)/255
L=0.2126*im[...,0]+0.7152*im[...,1]+0.0722*im[...,2]
H,W=L.shape
yy,xx=np.mgrid[0:H,0:W]
inside=((xx-470)**2+(yy-322)**2) < 455**2
def ink(L): return np.where(L>=0.62,0,np.where(L>=0.42,(0.62-L)/0.2*0.5,np.where(L>=0.1,0.5+(0.42-L)/0.32*0.5,1)))
V=ink(L)*inside
mask=ndimage.binary_dilation(V>0.25,iterations=3)
lab,n=ndimage.label(mask)
stamps=[]
for i,sl in enumerate(ndimage.find_objects(lab),1):
  m=lab[sl]==i
  ys,xs=sl
  if ys.start<=1 or xs.start<=1 or ys.stop>=H-1 or xs.stop>=W-1: continue
  if m.mean()>0.8 and m.sum()>400: continue
  if (inside[sl][m]==0).any(): continue
  p=V[sl]*m
  if m.sum()<6: continue
  stamps.append((p,m.sum()))
big=[s for s in stamps if s[1]>1500]; small=[s for s in stamps if s[1]<=1500]
print(len(stamps),len(big),len(small))
CW,CH=1856,2560
C=np.zeros((CH,CW)); occ=np.zeros((CH,CW),bool)
def place(p,gap):
  h,w=p.shape
  pad=ndimage.binary_dilation(np.pad(p>0.05,gap),iterations=gap)
  for _ in range(300):
    y,x=rng.integers(0,CH),rng.integers(0,CW)
    ys=(np.arange(h+2*gap)+y)%CH; xs=(np.arange(w+2*gap)+x)%CW
    if (occ[np.ix_(ys,xs)] & pad).any(): continue
    pp=np.pad(p,gap)
    C[np.ix_(ys,xs)]=np.maximum(C[np.ix_(ys,xs)],pp)
    occ[np.ix_(ys,xs)] |= pad
    return True
  return False
target=(V[inside]>0.25).mean(); print('target',round(target,3))
k=0;fails=0
while (C>0.25).mean()<target and fails<60:
  p,_=big[rng.integers(len(big))]
  if rng.random()<0.5: p=p[:,::-1]
  if rng.random()<0.5: p=p[::-1,:]
  if rng.random()<0.5: p=p.T
  if not place(p,7): fails+=1
  k+=1
ns=int(len(small)*CW*CH/(inside.sum()))
for _ in range(ns):
  p,_=small[rng.integers(len(small))]; place(p,3)
print('coverage',round((C>0.25).mean(),3),k,ns)
out=(np.clip(C,0,1)*255).round().astype(np.uint8)
Image.fromarray(out,'L').save(A+'pattern-cheetah.jpg',quality=90,optimize=True)
Image.open(A+'pattern-cheetah.jpg').crop((0,0,CW,CW)).resize((160,160),Image.LANCZOS).save(A+'thumbs/pattern-cheetah.jpg',quality=90)
