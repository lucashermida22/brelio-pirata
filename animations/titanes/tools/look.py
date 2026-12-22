import sys; sys.path.insert(0,'/home/claude/tit')
from rd import *
names=sys.argv[1]; mode=sys.argv[2] if len(sys.argv)>2 else 'full'
O='/home/claude/tit/out/'; sc=scene(1700,900,14)
for i,n in enumerate(names):
    z=np.load(O+n+'.npz'); P=z['P']; I=z['I'].reshape(-1,3); off=np.array([i*(1.75 if mode=='full' else .62),0,0]); 
    for s,c,g in z['g']:
        t=I[s//3:(s+c)//3]; col={1:(.85,.8,.68),2:(.12,.08,.05),3:(.9,.9,.88)}.get(int(g),(.6,.4,.3)); o=mesh(n+str(g)+str(s),P+off,np.c_[t,t[:,2]],col,rough=.3 if g==3 else .55)
        if g==0:
            m=o.data; uv=m.uv_layers.new(); L=np.empty(len(m.loops),int); m.loops.foreach_get('vertex_index',L); u=z['U'][L].copy(); u[:,1]=1-u[:,1]; uv.data.foreach_set('uv',u.ravel().astype(np.float32)); nt=m.materials[0].node_tree; im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(O+f'titan-{n}-c.webp'); nt.links.new(im.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
w=len(names)
if mode=='full': shot(sc,'/home/claude/tit/v.jpg',((w-1)*.87,1.0,12),((w-1)*.87,.98,0),ortho=1.78*w)
else: shot(sc,'/home/claude/tit/v.jpg',((w-1)*.31+.4,1.72,6),((w-1)*.31,1.68,0),ortho=.64*w)
