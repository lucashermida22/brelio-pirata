# De la foto aérea (PNOA) saca solo lo que sirve: el dibujo fino de la roca, sin sus sombras, y su tinte.
import cv2,numpy as np
o=cv2.imread('/home/user/m/orto/todo.png')[:,:,::-1].astype('f4')/255;o=o**2.2+.004
B=lambda a,s:cv2.GaussianBlur(a,(0,0),s) if s<8 else cv2.resize(cv2.GaussianBlur(cv2.resize(a,None,fx=1/8,fy=1/8,interpolation=cv2.INTER_AREA),(0,0),s/8),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR)
l=np.log(o@np.float32([.25,.6,.15]));m=B(l,26);d=l-m;s=np.sqrt(B(d*d,40))+.10;d=np.clip(d/s,-2.6,2.6)
c=B(o,2.5);c/=c@np.float32([.25,.6,.15])[:,None][:,0:1] if 0 else (c@np.float32([.25,.6,.15]))[...,None]
g=np.clip((c[...,1]-np.maximum(c[...,0],c[...,2]))*6,0,1)+np.clip((c[...,2]-c[...,0])*2.5,0,1);g=np.clip(g,0,1)[...,None]   # hierba y azul de las sombras: a gris cálido
c=c*(1-g)+np.float32([1.04,.99,.93])*g
np.dstack([np.clip(c*.5,0,1),d/5.2+.5]).__mul__(255).round().astype('u1').tofile('orto.bin')
np.save('orto_d.npy',(d*100).astype('i2'))
