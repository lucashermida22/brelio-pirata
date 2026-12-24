import json,struct,sys,io,numpy as np,cv2
from PIL import Image
b=open('/mnt/project-files/lerelio-trailer/dragon/cascada/dragon.glb','rb');b.read(12);n,_=struct.unpack('<II',b.read(8));j=json.loads(b.read(n));b.read(8);b=b.read()
for i in range(6):
    v=j['bufferViews'][j['images'][i]['bufferView']];o=v.get('byteOffset',0);im=np.array(Image.open(io.BytesIO(b[o:o+v['byteLength']])).convert('RGBA'))
    if im.shape[0]!=4096:im=cv2.resize(im,(4096,4096),interpolation=cv2.INTER_CUBIC)
    im.tofile(f'd{i}.bin')
R='/home/user/m/tx/'
def lee(f):return cv2.imread(R+f)[:,:,::-1].astype('f4')/255
d=lee('marble_cliff_01_diff.jpg').mean(-1);d=d/cv2.GaussianBlur(np.tile(d,(3,3)),(0,0),180)[2048:4096,2048:4096]
nn=lee('marble_cliff_01_nor_gl.jpg');d2=lee('rock_boulder_dry_diff.jpg').mean(-1);d2/=d2.mean()
np.dstack([nn[...,0],nn[...,1],np.clip(d*.5,0,1),np.clip(d2*.5,0,1)]).__mul__(255).round().astype('u1').tofile('roca.bin')
s=lee('snow_field_aerial_nor_gl.jpg');np.dstack([s[...,0],s[...,1],s[...,2],s[...,2]*0+1]).__mul__(255).round().astype('u1').tofile('nieve.bin')
h=cv2.imread('/home/user/m/hdr/tm1.hdr',-1)[:,:,::-1];H,W=h.shape[:2]
th=(np.arange(H)+.5)/H*np.pi;ph=((np.arange(W)+.5)/W-.5)*2*np.pi;sa=(np.sin(th)*(np.pi/H)*(2*np.pi/W))[:,None].astype('f4')
D=np.stack([np.sin(th)[:,None]*np.cos(ph)[None],np.repeat(np.cos(th)[:,None],W,1),np.sin(th)[:,None]*np.sin(ph)[None]],-1).astype('f4')
L=h.mean(-1);iy,ix=np.unravel_index(L.argmax(),L.shape);sd=D[iy,ix];ang=D@sd;tope=150.;exc=np.maximum(h-tope,0)*(ang>.985)[...,None]
E=(exc*sa[...,None]).sum((0,1));h=np.minimum(h,tope);up=D[...,1:2]>0
print('sol',sd,'elev',np.degrees(np.arcsin(sd[1])),'az',np.degrees(np.arctan2(sd[2],sd[0])),'E',E,'cielo E',(h*sa[...,None]*np.maximum(D[...,1:2],0)).sum((0,1)),'media',(h*sa[...,None]*up).sum((0,1))/6.2832)
hz=(np.abs(D[...,1])<.06);print('horizonte',h[hz].mean(0))
np.dstack([h,np.ones((H,W),'f4')]).astype('f4').tofile('cielo.bin');print(W,H)
