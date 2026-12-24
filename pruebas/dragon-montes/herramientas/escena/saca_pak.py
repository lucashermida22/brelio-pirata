import struct,numpy as np,texture2ddecoder as td,json
from concurrent.futures import ThreadPoolExecutor
p=np.fromfile('../m/dragon.pak','u1');H=struct.unpack('<30I',p[:120].tobytes())
o=H[13:];nv,ni,nh,nf=H[1:5]
p[o[0]:o[0]+nv*64].tofile('vb.bin');p[o[1]:o[1]+ni*4].tofile('ib.bin');p[o[2]:o[2]+nf*nh*48].tofile('h.bin')
def bc7(b,w,f):
    a=np.frombuffer(td.decode_bc7(b[:w*w].tobytes(),w,w),'u1').reshape(w,w,4)[...,[2,1,0,3]];a.tofile(f)
m=np.fromfile('../m/montes.pak','u1');M=struct.unpack('<9I',m[:36].tobytes());cx,cy,alt=struct.unpack('<3f',m[36:48].tobytes())
jobs=[(p[o[3+k]:],4096,f'd{k}.bin') for k in range(6)]+[(m[M[5]:],2048,'roca.bin'),(m[M[6]:],2048,'nieve.bin'),(m[M[7]:],8192,'orto.bin')]
with ThreadPoolExecutor(4) as e:list(e.map(lambda j:bc7(*j),jobs))
e5=m[M[8]:M[8]+4096*2048*4].view('<u4').reshape(2048,4096);q=2.**((e5>>27).astype('f4')-24)
c=np.ones((2048,4096,4),'f4')
for k in range(3):c[...,k]=((e5>>(9*k))&511)*q
c.tofile('cielo.bin')
v,nr,nc,ov=M[1:5];T=m[ov:ov+v*16];T.tofile('tv.bin')
i=(np.arange(nr-1)[:,None]*nc+np.arange(nc)[None]).astype('u4');j=(np.arange(nr-1)[:,None]*nc+(np.arange(nc)+1)[None]%nc).astype('u4')
np.stack([i,j,i+nc,j,j+nc,i+nc],-1).tofile('ti.bin')
json.dump(dict(cx=cx,cy=cy,alt=alt,nr=nr,nc=nc),open('t.json','w'))
P=T.view('f4').reshape(nr,nc,4)[...,:3]
r=np.hypot(P[:,0,0],P[:,0,2]);az=np.degrees(np.arctan2(P[2000,:,0],-P[2000,:,2]))%360
d=np.diff(az);print('radios',r[::300]);print('paso grados',d[:3],'fino hasta',az[0],az[np.argmax(np.abs(d)>d[0]*2)])
print('suelo',P[0,0,1])
np.save('P.npy',P)
