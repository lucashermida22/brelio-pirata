# Junta la escena en montes.pak: cabecera de 256 B (u32), y detrás las piezas alineadas a 256.
import sys,json,struct,numpy as np,cv2,etcpak
from concurrent.futures import ThreadPoolExecutor
d,sal=sys.argv[1:3];cv2.setNumThreads(1);j=json.load(open(d+'/t.json'))
def niveles(im,bc):
    r=[]
    while im.shape[0]>=(4 if bc else 1):
        if bc:                                     # por franjas, para usar todos los núcleos
            H=im.shape[0];k=max(4,H//8)
            with ThreadPoolExecutor(4) as e:r+=list(e.map(lambda y:etcpak.compress_bc7(np.ascontiguousarray(im[y:y+k]).tobytes(),im.shape[1],min(k,H-y)),range(0,H,k)))
        else:r.append(im.tobytes())
        im=cv2.resize(im,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) if im.shape[0]>1 else im[:0]
    return b''.join(r)
def e5(x):
    m=np.maximum(x.max(-1),1e-9);e=np.maximum(-16,np.floor(np.log2(m)))+16;q=2.**(e-24);up=np.floor(m/q+.5)==512;e=np.where(up,e+1,e);q=2.**(e-24)
    v=np.clip(np.floor(x/q[...,None]+.5),0,511).astype('u4');return (v[...,0]|(v[...,1]<<9)|(v[...,2]<<18)|(e.astype('u4')<<27)).tobytes()
im=lambda f,w:np.fromfile(f,'u1').reshape(w,w,4)
ci=np.fromfile('cielo.bin','f4').reshape(2048,4096,4)[...,:3]
S=[open(d+'/tv.bin','rb').read(),niveles(im('roca.bin',2048),1),niveles(im('nieve.bin',2048),1),niveles(im('orto.bin',8192),1),e5(ci)]
off=[];o=256
for s in S:off.append(o);o=(o+len(s)+255)//256*256
h=struct.pack('<4I',0x544e4f4d,j['nv'],j['nr'],j['nc'])+struct.pack('<5I',*off)+struct.pack('<3f',j['cx'],j['cy'],j['alt'])
with open(sal,'wb') as g:
    g.write(h.ljust(256,b'\0'))
    for s,a in zip(S,off):g.seek(a);g.write(s)
    g.truncate(o)
print(o/1e6,'MB',off)
