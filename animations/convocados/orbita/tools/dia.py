import sys,glob,h5py,numpy as np
from scipy.spatial import cKDTree as K
from PIL import Image
import geo
day=sys.argv[1];red=int(sys.argv[2]) if len(sys.argv)>2 else 1
geo.W//=red;geo.HH//=red
S,ga=geo.texel();sh=S.shape[:2];S=S.reshape(-1,3)
def lee(f,b):
    h=h5py.File(f,'r')[f'All_Data/VIIRS-{b}-SDR_All'];x=h['Reflectance'][:];fa=h['ReflectanceFactors'][:2];return np.where(x>65500,np.nan,x*fa[0]+fa[1]).astype('f4')
gm=sorted(glob.glob(f'v/GMTCO*d{day}*'));gs=lambda p:sorted(glob.glob(f'v/{p}*d{day}*'))
LAT,LON=[],[];
for f in gm:
    h=h5py.File(f,'r')['All_Data/VIIRS-MOD-GEO-TC_All'];LAT.append(h['Latitude'][:]);LON.append(h['Longitude'][:]);
    print(f[-60:-40],LAT[-1].min(),LAT[-1].max(),LON[-1].min(),LON[-1].max())
def rep(P,V,k):
    ok=np.isfinite(V).all(-1)&np.isfinite(P).all(-1)&((P@geo.P)>.92);t=K(P[ok]);V=V[ok]
    d,i=t.query(S,k=k,workers=4);h=d[:,k//2:k//2+1]*.75+1e-9;w=np.exp(-(d/h)**2);w/=w.sum(1,keepdims=True)
    return (V[i]*w[...,None]).sum(1),d[:,0]*geo.RT
M=np.stack([np.concatenate([lee(f,b).ravel() for f in gs('SVM0'+b[1])]) for b in('M5','M4','M3')],-1)
PM=np.concatenate([np.where((a.ravel()>-90)[:,None],geo.xyz(a.ravel(),o.ravel()),np.nan) for a,o in zip(LAT,LON)]).astype('f4')
C,d=rep(PM,M,6)
# I1: cada pixel M son 2x2 pixeles I; se interpola dentro de cada barrido (16 filas)
PI,VI=[],[]
for f,a,o in zip(gs('SVI01'),LAT,LON):
    p=np.where((a>-90)[...,None],geo.xyz(a,o),np.nan).astype('f4');n=p.shape[0]//16;p=p.reshape(n,16,-1,3)
    y=(np.arange(32)-.5)/2;y0=np.clip(np.floor(y),0,14).astype(int);fy=(y-y0)[None,:,None,None]
    q=p[:,y0]*(1-fy)+p[:,y0+1]*fy;m=q.shape[2]
    x=np.arange(2*m)/2;x0=np.clip(np.floor(x),0,m-2).astype(int);fx=(x-x0)[None,None,:,None]
    q=(q[:,:,x0]*(1-fx)+q[:,:,x0+1]*fx).reshape(-1,3);PI.append(q.astype('f4'));VI.append(lee(f,'I1').ravel()[:len(q)])
I,_=rep(np.concatenate(PI),np.concatenate(VI)[:,None],6)
r_=C[:,:1];C=C*np.clip(I/np.maximum(r_,.01),.4,2.5)
C[d>6]=0
C=C.reshape(*sh,3);np.save(f'dia_{day}_{red}.npy',C.astype('f2'))
Image.fromarray((np.clip(C*1.15,0,1)**(1/2.2)*255).astype('u1')).save(f'dia_{day}_{red}.jpg',quality=92)
