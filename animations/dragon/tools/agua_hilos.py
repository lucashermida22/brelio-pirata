#!/usr/bin/env python3
"""Teje hilos.webp, la textura de agua blanca que se repite, con recortes de una foto (r = hilos, g y b = relieve).

La foto: «Gfp-georgia-high-falls-state-park-streams-of-water.jpg», Wikimedia Commons, dominio público.
Uso: python3 agua_hilos.py foto.jpg hilos.webp   (numpy, scipy y pillow; cerca de un minuto)
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
from PIL import ImageDraw
g0=Image.open(sys.argv[1]).convert('RGB').rotate(-52,resample=Image.BICUBIC,expand=True);mk=Image.new('L',g0.size,0);D=ImageDraw.Draw(mk)
for p in ([(500,480),(560,520),(600,640),(635,900),(645,1040),(515,955),(495,700)],[(615,420),(790,470),(800,620),(855,850),(845,960),(780,1070),(700,1040),(690,850),(630,680)],[(865,520),(935,480),(972,640),(985,830),(1025,1030),(935,1045),(912,830),(865,710)]): D.polygon([(x*1.644,y*1.644) for x,y in p],fill=255)
g0=g0.rotate(-11,resample=Image.BICUBIC,expand=True);mk=mk.rotate(-11,expand=True)
im=np.asarray(g0).astype(np.float32)/255
G=(im**2.2)@np.array([.25,.5,.25],np.float32);sat=(im.max(2)-im.min(2))/(im.max(2)+.02)
fino=np.sqrt(gf((G-gf(G,3))**2,14))/(gf(G,14)+.02)      # la roca es lisa
agua=np.asarray(mk)>128
T=np.clip(G/np.quantile(G[agua],.985),0,1)**.55;m0=T[agua].mean();T=np.clip(m0+(T-gf(T,45))*1.05+(gf(T,45)-m0)*.25,0,1)
P=112
from scipy.ndimage import uniform_filter
ok=np.argwhere(uniform_filter(agua.astype(np.float32),P)>.97);ok=ok[(ok[:,0]>P)&(ok[:,1]>P)&(ok[:,0]<G.shape[0]-P)&(ok[:,1]<G.shape[1]-P)]-P//2;print('sitios',len(ok))
rg=np.random.default_rng(4);N=1024;O=44;S=P-O
nT=-(-N//S);S=N/nT
uso=[];out=np.zeros((N,N),np.float32);has=np.zeros((N,N),bool)
def cut(e): # camino mínimo vertical
    h,w=e.shape;c=e.copy()
    for i in range(1,h):
        l=np.pad(c[i-1],1,constant_values=1e9);c[i]+=np.minimum(np.minimum(l[:-2],l[1:-1]),l[2:])
    m=np.zeros((h,w),np.float32);j=int(c[-1].argmin())
    for i in range(h-1,-1,-1):
        m[i,j:]=1
        if i: a=max(j-1,0);j=a+int(c[i-1,a:j+2].argmin())
    return m
for a in range(nT):
  for b in range(nT):
    ys=(np.arange(P)+int(a*S))%N;xs=(np.arange(P)+int(b*S))%N;ix=np.ix_(ys,xs);o=out[ix];h=has[ix].astype(np.float32);best=(1e18,None,None)
    for _ in rg.integers(0,len(ok),1500):
        y,x=ok[_];rep=sum(1 for u,v in uso if abs(u-y)<34 and abs(v-x)<34);q=T[y:y+P,x:x+P]
        if h.any(): e=(((q-o)**2*h)[::2,::2]).sum()
        else: e=abs(q.mean()-.6)
        e=(e+1)*(1+.6*rep)
        if e<best[0]: best=(e,q,(y,x))
    uso.append(best[2]);q=best[1];e=(q-o)**2;m=np.ones((P,P),np.float32);k=O
    if h[:,:4].min()>0 : m[:,:k]=np.minimum(m[:,:k],cut(e[:,:k]))
    if h[:,-4:].min()>0: m[:,-k:]=np.minimum(m[:,-k:],cut(e[:,-k:][:,::-1])[:,::-1])
    if h[:4].min()>0: m[:k]=np.minimum(m[:k],cut(e[:k].T).T)
    if h[-4:].min()>0: m[-k:]=np.minimum(m[-k:],cut(e[-k:][::-1].T).T[::-1])
    m=np.where(h>0,gf(m,1.2),1);out[ix]=o*(1-m)+q*m;has[ix]=True
# iguala lo ancho para que no se note la repetición
lo=gf(out,60,mode='wrap');out=np.clip(out-(lo-lo.mean())*.75,0,1)
hh=gf(out,1.,mode='wrap')*.7+gf(out,4,mode='wrap')*1.6
dx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*3;dy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*3
n=np.stack([-dx,-dy,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
Image.fromarray((np.dstack([out,n[...,0]*.5+.5,n[...,1]*.5+.5])*255).astype(np.uint8)).save(sys.argv[2],quality=88,method=6)
