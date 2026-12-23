import sys,glob,h5py,numpy as np
from scipy.spatial import cKDTree as K
from PIL import Image
import geo
geo.W//=2;geo.HH//=2
S,_=geo.texel();sh=S.shape[:2];S=S.reshape(-1,3);R=[]
for day in sys.argv[1:]:
    p,v=[],[]
    for g in sorted(glob.glob(f'v/GDNBO*d{day}*')):
        t=g.split('_t')[1][:7];s=glob.glob(f'v/SVDNB*d{day}_t{t}*')[0]
        a=h5py.File(g,'r')['All_Data/VIIRS-DNB-GEO_All'];la=a['Latitude_TC'][:];lo=a['Longitude_TC'][:]
        x=h5py.File(s,'r')['All_Data/VIIRS-DNB-SDR_All/Radiance'][:];ok=(x>-1)&(la>-90)
        q=geo.xyz(la[ok],lo[ok]);m=q@geo.P>.92;p.append(q[m]);v.append(x[ok][m]*1e9)
    p=np.concatenate(p);v=np.concatenate(v);d,i=K(p).query(S,k=4,workers=2)
    w=np.exp(-(d/(d[:,2:3]*.8+1e-9))**2);w/=w.sum(1,keepdims=True);r=(v[i]*w).sum(1);r[d[:,0]*6371>4]=np.nan
    print(day,np.nanpercentile(r,[1,10,50,90,99,99.9]),flush=True);R.append(r.astype('f4'))
R=np.stack(R);np.save('noche.npy',R.reshape(-1,*sh))
