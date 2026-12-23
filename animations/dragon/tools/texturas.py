import sys,numpy as np
from PIL import Image
O=sys.argv[1];T=sys.argv[2]+'/'
import glob
def g(n,m): return Image.open(glob.glob(f'{T}{n}_{m}_2k.*')[0])
L=['marble_cliff_02','cliff_side','rock_face_03','aerial_rocks_02']
for i,n in enumerate(L):
    c=np.array(g(n,'Diffuse').convert('RGB'));h=np.array(g(n,'Displacement')).astype(float);h=h[...,0] if h.ndim>2 else h;h=np.clip((h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1)),0,1)*255
    nn=np.array(g(n,'nor_gl').convert('RGB'));r=np.array(g(n,'Rough').convert('L'))
    Image.fromarray(c).save(f'{O}/roca{i}-c.webp',quality=82,method=5)
    Image.fromarray(np.stack([nn[...,0],nn[...,1],h.astype(np.uint8)],-1)).save(f'{O}/roca{i}-n.webp',quality=86,method=5)
    print(n,c.reshape(-1,3).mean(0).round(1),r.mean())
