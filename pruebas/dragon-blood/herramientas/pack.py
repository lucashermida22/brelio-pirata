import json,struct,sys,io,numpy as np,cv2,etcpak
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
cv2.setNumThreads(1)
G,HDR,out=sys.argv[1:4]
f=open(G,'rb');f.read(12);n,_=struct.unpack('<II',f.read(8));j=json.loads(f.read(n));f.read(8);b=f.read()
def tex(i):
    v=j['bufferViews'][j['images'][i]['bufferView']];o=v.get('byteOffset',0)
    im=np.array(Image.open(io.BytesIO(b[o:o+v['byteLength']])).convert('RGBA'));s0=im.shape
    if im.shape[0]!=4096 or im.shape[1]!=4096: im=cv2.resize(im,(4096,4096),interpolation=cv2.INTER_CUBIC)
    r=[]
    while im.shape[0]>=4:
        im=np.ascontiguousarray(im);r.append(etcpak.compress_bc7(im.tobytes(),im.shape[1],im.shape[0]))
        im=cv2.resize(im,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)
    print(i,s0,len(r));return b''.join(r)
with ThreadPoolExecutor(4) as e: T=list(e.map(tex,range(6)))
h=cv2.imread(HDR,cv2.IMREAD_UNCHANGED)[:,:,::-1].astype(np.float32);H,W=h.shape[:2]
th=(np.arange(H)+.5)/H*np.pi;ph=((np.arange(W)+.5)/W-.5)*2*np.pi
sa=(np.sin(th)*(np.pi/H)*(2*np.pi/W))[:,None].astype(np.float32)
D=np.stack([np.sin(th)[:,None]*np.cos(ph)[None],np.repeat(np.cos(th)[:,None],W,1),np.sin(th)[:,None]*np.sin(ph)[None]],-1).astype(np.float32)
L=h.mean(-1);tope=max(12.,np.percentile(L,99.8));exc=np.maximum(h-tope,0)*(L>tope)[...,None]
sun=(exc*sa[...,None]).sum((0,1));dirs=(D*(exc.mean(-1)*sa)[...,None]).sum((0,1));dirs/=np.linalg.norm(dirs)
h=np.minimum(h,tope)
Y=[np.full((H,W),.282095,np.float32),.488603*D[...,1],.488603*D[...,2],.488603*D[...,0],1.092548*D[...,0]*D[...,1],1.092548*D[...,1]*D[...,2],.315392*(3*D[...,2]**2-1),1.092548*D[...,0]*D[...,2],.546274*(D[...,0]**2-D[...,1]**2)]
A=[3.141593]+[2.094395]*3+[.785398]*5
sh=np.array([[(h[...,c]*y*sa).sum()*a/np.pi for c in range(3)]+[0] for y,a in zip(Y,A)],np.float32)
print('tope',tope,'sol',dirs,sun,'media',(h*sa[...,None]).sum((0,1))/12.566)
def e5(x):
    m=np.maximum(x.max(-1),1e-9);e=np.maximum(-16,np.floor(np.log2(m)))+16;d=2.**(e-24)
    up=np.floor(m/d+.5)==512;e=np.where(up,e+1,e);d=2.**(e-24)
    q=np.clip(np.floor(x/d[...,None]+.5),0,511).astype(np.uint32);return (q[...,0]|(q[...,1]<<9)|(q[...,2]<<18)|(e.astype(np.uint32)<<27)).tobytes()
E=[];x=h;k=0
while x.shape[0]>=8:
    E.append(e5(x));x=cv2.resize(x,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);k+=1
    if k>1:
        p=np.concatenate([x[:,-8:],x,x[:,:8]],1);x=cv2.GaussianBlur(p,(0,0),1.0)[:,8:-8]
m=json.load(open('m.json'))
secs=[open('vb.bin','rb').read(),open('ib.bin','rb').read(),open('h.bin','rb').read()]+T+[b''.join(E)]
off=[];o=256
for s in secs: off.append(o);o=(o+len(s)+255)//256*256
hd=struct.pack('<13I',0x4e475244,m['nv'],m['ni'],m['nh'],m['nf'],m['fps'],m['partes'][1][0],4096,11,W,H,len(E),0)+struct.pack('<10I',*off)
hd=hd.ljust(96,b'\0')+struct.pack('<3f',*dirs)+struct.pack('<f',0)+struct.pack('<3f',*sun)+struct.pack('<f',0);hd=hd.ljust(256,b'\0')
with open(out,'wb') as g:
    g.write(hd)
    for s,a in zip(secs,off): g.seek(a);g.write(s)
    g.truncate(o)
np.save('sh.npy',sh);print(o/1e6,'MB',sh[:,:3].tolist())
Image.fromarray((np.clip(cv2.resize(h,(1600,800))*.8,0,1)**.4545*255).astype(np.uint8)).save('env.jpg')
