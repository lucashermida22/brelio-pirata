#!/usr/bin/env python3
"""Texturas del escenario de «Ataque a la pachanga»: color y relieve, repetibles por los cuatro lados. Todo procedural.
Uso: python3 esc.py   →  ../assets/esc-*.webp"""
import os, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets'); r=np.random.default_rng(11)
def fb(n,m=None,b=2.2,ax=1.,ay=1.,lo=1.5):      # ruido periódico con espectro 1/f^b; ax, ay lo estiran
    m=m or n; f=np.fft.rfft2(r.standard_normal((m,n))); ky=np.fft.fftfreq(m)[:,None]*m*ay; kx=np.fft.rfftfreq(n)[None]*n*ax; k=np.sqrt(kx**2+ky**2); k[0,0]=1; a=np.fft.irfft2(f*np.where(k<lo,0,k**(-b/1.)),(m,n)); a-=a.mean(); a/=a.std()*3; return np.clip(a*.5+.5,0,1)
def st(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,k): return a+(np.asarray(b)-a)*k[...,None]
def G(h,s): return gaussian_filter(h,s,mode='wrap')
def nor(h,k): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; n=np.stack([-gx,gy,np.ones_like(h)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)*.5+.5
def save(n,c,h,k,q=80,rs=None):
    ao=np.clip(1-(G(h,10)-h)*3.2,.35,1.1); c=np.clip(c*ao[...,None],0,1)
    for s,a,qq in(('c',c,q),('n',nor(h,k),82)):
        a=(a*255).astype(np.uint8)[...,::-1]; a=cv2.resize(a,rs,interpolation=cv2.INTER_AREA) if rs else a; cv2.imwrite(f'{OUT}/esc-{n}-{s}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,qq])
    print(n,[os.path.getsize(f'{OUT}/esc-{n}-{s}.webp')//1024 for s in'cn'])
N=1024; Y,X=np.mgrid[0:N,0:N].astype(float); n1,n2,n3=fb(N),fb(N,b=1.5),fb(N,b=1.)
# --- sillería: hiladas desiguales, canto comido, desconchones, chorretones y musgo ---
rows=[0]; hs=[1.15,.9,1.05,.8,1.1,.95,1.2,.85,1.0,1.0]; hs=np.array(hs)/sum(hs)*N; H=np.zeros((N,N)); C=np.zeros((N,N,3)); wx=X+(n1-.5)*14; wy=Y+(fb(N)-.5)*14; y0=0
for i,h in enumerate(hs):
    w=r.uniform(.7,1.35,6); w=w/w.sum()*N; x0=r.uniform(0,N)
    for k in w:
        dx=(wx-x0)%N; dy=(wy-y0)%N; inn=(dx<k)&(dy<h); e=np.minimum(np.minimum(dx,k-dx),np.minimum(dy,h-dy)); tone=r.uniform(.72,1.12); hue=r.uniform(-1,1); hh=np.clip(e/11,0,1)**.55*(.75+.2*r.random())+(dx/k-.5)*r.uniform(-.09,.09)+(dy/h-.5)*r.uniform(-.09,.09)
        H=np.where(inn,hh,H); C=np.where(inn[...,None],np.array([.50+.03*hue,.445+.005*hue,.385-.02*hue])*tone,C); x0+=k
    y0+=h
jo=1-st(.12,.5,H); chip=st(.62,.74,n2)*st(.2,.5,H); H=H-.22*chip+.20*(n2-.5)+.10*(n3-.5); C=mix(C,[.30,.25,.20],jo*.8); C*=(.72+.5*n1+.25*(n3-.5))[...,None]; C=mix(C,C*1.25,chip*.6)
sr=fb(N,b=1.7,ay=5.); C=mix(C,C*np.array([.50,.46,.42]),st(.52,.75,sr)*.75); C=mix(C,[.23,.255,.13],np.clip(st(.55,.72,n1)*(.25+jo)*st(.35,.6,n3),0,1)*.75); C=mix(C,[.62,.58,.50],st(.66,.8,fb(N,b=1.8))*.3)
save('piedra',C,H,5.5,78)
# --- yeso encalado: grietas, humedad y ladrillo asomando ---
n1,n2,n3=fb(N),fb(N,b=1.6),fb(N,b=1.); hole=st(.70,.735,n2*.7+fb(N,b=2.)*.3); br=N/20; row=np.floor(Y/br); bx=(X+(row%2)*br*1.0)%(br*2); e=np.minimum(np.minimum(bx,br*2-bx),np.minimum(Y%br,br-Y%br)); brick=np.clip(e/5,0,1); hb=.25*brick
crack=np.exp(-(np.abs(fb(N,b=2.)-.5)/.0035)**2)*st(.5,.62,n1); H=np.where(hole>.5,hb,.62+.14*(n2-.5)+.08*(n3-.5)-.25*crack); H=G(H,.8); C=np.ones((N,N,3))*[.80,.72,.585]; C*=(.80+.34*n1+.14*(n3-.5))[...,None]; C=mix(C,[.46,.36,.25],st(.5,.8,fb(N,b=1.8,ay=4.))*.55); C=mix(C,[.35,.27,.2],crack*.7); C=mix(C,np.where(brick[...,None]>.5,[.46,.24,.17],[.52,.45,.37])*(.7+.5*n3[...,None]),hole)
save('yeso',C,H,5,76)
# --- madera vieja: veta a lo largo de v ---
W=512; yy,xx=np.mgrid[0:N,0:W].astype(float); g=fb(W,N,b=1.3,ay=16.); g2=fb(W,N,b=1.9,ay=6.); H=.5*g+.3*np.sin((xx/W*9+g2*5)*2*np.pi)*.5+.3; ck=np.exp(-(np.abs(fb(W,N,b=1.8,ay=22.)-.5)/.012)**2); H-=.5*ck; C=np.ones((N,W,3))*[.235,.150,.095]; C*=(.55+.75*g+.3*(g2-.5))[...,None]; C=mix(C,[.38,.30,.23],st(.6,.85,g)*.35); C=mix(C,[.04,.025,.02],ck*.8)
save('madera',C,H,3.5,76)
# --- tejas de barro: escamas solapadas ---
n1,n3=fb(N),fb(N,b=1.); nr,nc=12,10; rh=N/nr; cw=N/nc; H=np.zeros((N,N)); C=np.zeros((N,N,3)); tones=r.random((nr,nc,3))
for i in range(nr):      # la de arriba tapa a la de abajo: cada una cuelga 1,35 filas
    for k in range(nc):
        cx=(k+.5*(i%2))*cw; dx=((X-cx+N/2)%N)-N/2; dy=(Y-i*rh)%N; L=rh*1.34; hw=cw*.485; e=np.where(dy<L-hw*.75,hw-np.abs(dx),hw-np.hypot(dx,(dy-(L-hw*.75))/.75)); inn=(e>0)&(dy<L)&(np.abs(dx)<hw); hh=.25+.62*dy/L+.13*np.sqrt(np.clip(1-(dx/hw)**2,0,1)); hh=hh*np.clip(e/4,0,1)**.4+tones[i,k,1]*.05; m=inn&(hh>H); H=np.where(m,hh,H); t=tones[i,k]; C=np.where(m[...,None],np.array([.52+.16*t[0],.235+.09*t[0],.145+.05*t[2]])*(.62+.5*t[2]),C)
H+=.06*(n3-.5); C*=(.68+.55*n1)[...,None]; C=mix(C,[.10,.05,.04],(1-st(.02,.25,H))*.9); C=mix(C,[.25,.25,.12],st(.6,.78,fb(N,b=1.7))*.55); C=mix(C,[.60,.50,.42],st(.72,.85,n3)*.25)
save('tejas',C,H,6,78)
# --- empedrado ---
g=26; pts=(np.stack(np.meshgrid(np.arange(g),np.arange(g)),-1).reshape(-1,2)+r.uniform(.12,.88,(g*g,2)))*N/g; T=cKDTree(pts,boxsize=N); d,i=T.query(np.stack([X.ravel(),Y.ravel()],1)%N,k=2); d=d.reshape(N,N,2); i=i[:,0].reshape(N,N); e=(d[...,1]-d[...,0]); tn=r.random(g*g)[i]; H=np.clip(e/17,0,1)**.6*(.7+.3*tn)+.1*(n3-.5); C=np.ones((N,N,3))*[.36,.32,.285]*(.6+.7*tn)[...,None]; C=mix(C,[.16,.12,.09],1-st(.1,.45,H)); C*=(.75+.5*n1)[...,None]
save('suelo',C,H,5,74)
# --- campo: hierba seca, tierra pisada y surcos ---
n1,n2,n3=fb(N,b=1.8),fb(N,b=1.2),fb(N,b=.7); gr=st(.42,.58,n1); H=.35*n2+gr*.5*n3+.15*n1; C=mix(np.ones((N,N,3))*[.30,.215,.145],[.235,.235,.10],gr*.8); C*=(.6+.55*n3+.35*n2)[...,None]; C=mix(C,[.46,.38,.20],st(.62,.8,n3)*gr*.5)
save('campo',C,H,5,72,(768,768))
