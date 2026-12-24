# Lee dragon.glb y da la postura (matrices de huesos 134x3x4) para una mezcla de clips
import json,struct,numpy as np
N=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16);T={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
class D:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=s.g=json.loads(b[20:20+n]);o0=28+n
        def lee(i):
            a=g['accessors'][i];w=g['bufferViews'][a['bufferView']];d=np.dtype(T[a['componentType']]);k=N[a['type']];o=o0+w.get('byteOffset',0)+a.get('byteOffset',0);st=w.get('byteStride') or d.itemsize*k
            return np.array([np.frombuffer(b,d,k,o+q*st) for q in range(a['count'])]) if st!=d.itemsize*k else np.frombuffer(b,d,a['count']*k,o).reshape(-1,k)
        s.lee=lee;S=g['skins'][0];s.j=S['joints'];s.ibm=lee(S['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype('f8')
        s.nom=[x.get('name','') for x in g['nodes']];nn=len(g['nodes']);s.pa=[-1]*nn
        for i,x in enumerate(g['nodes']):
            for c in x.get('children',[]):s.pa[c]=i
        s.ord=[]
        def h(i):
            s.ord.append(i);[h(c) for c in g['nodes'][i].get('children',[])]
        [h(i) for i in range(nn) if s.pa[i]<0]
        s.t0=np.array([x.get('translation',[0,0,0]) for x in g['nodes']],float);s.r0=np.array([x.get('rotation',[0,0,0,1]) for x in g['nodes']],float);s.e0=np.array([x.get('scale',[1,1,1]) for x in g['nodes']],float)
        s.clip={}
        for a in g['animations']:
            C=[(c['target']['node'],c['target']['path'],lee(a['samplers'][c['sampler']]['input'])[:,0].astype(float),lee(a['samplers'][c['sampler']]['output']).astype(float)) for c in a['channels']]
            s.clip[a['name']]=(max(c[2][-1] for c in C),C)
    def local(s,c,t,bucle=False):
        dur,C=s.clip[c];t=t%dur if bucle else min(max(t,0),dur);L=[s.t0.copy(),s.r0.copy(),s.e0.copy()]
        for n,q,K,V in C:
            i=min(max(np.searchsorted(K,t,'right')-1,0),len(K)-2) if len(K)>1 else 0
            if len(K)==1:v=V[0]
            else:
                f=min(max((t-K[i])/(K[i+1]-K[i]),0),1);A,B=V[i],V[i+1]
                if q=='rotation' and A@B<0:B=-B
                v=A+(B-A)*f
                if q=='rotation':v=v/np.linalg.norm(v)
            L[dict(translation=0,rotation=1,scale=2)[q]][n]=v
        return L
    def mezcla(s,A,B,k,solo=None):
        r=[a.copy() for a in A];m=np.ones(len(s.pa),bool) if solo is None else solo
        for q in(0,2):r[q][m]=A[q][m]+(B[q][m]-A[q][m])*k
        b=B[1]*np.where((A[1]*B[1]).sum(1,keepdims=True)<0,-1,1);x=A[1]+(b-A[1])*k;x/=np.linalg.norm(x,axis=1,keepdims=True);r[1][m]=x[m];return r
    def rama(s,nombre):
        m=np.zeros(len(s.pa),bool)
        for i in s.ord:m[i]=s.nom[i]==nombre or (s.pa[i]>=0 and m[s.pa[i]])
        return m
    def mundo(s,L):
        t,r,e=L;x,y,z,w=r.T;R=np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],1).reshape(-1,3,3)*e[:,None,:]
        M=np.zeros((len(t),4,4));M[:,:3,:3]=R;M[:,:3,3]=t;M[:,3,3]=1
        for i in s.ord:
            if s.pa[i]>=0:M[i]=M[s.pa[i]]@M[i]
        return M
    def huesos(s,M):return (M[s.j]@s.ibm)[:,:3,:].astype('f4')
if __name__=='__main__':
    d=D('/tmp/eng/animations/dragon/assets/dragon.glb');g=d.g
    print('nv',sum(g['accessors'][p['attributes']['POSITION']]['count'] for m in g['meshes'] for p in m['primitives']),len(d.j));print([ (n) for n in d.nom][:140])
    H=np.fromfile('h.bin','f4').reshape(-1,134,3,4);print(abs(d.huesos(d.mundo(d.local('vuela',10/30)))-H[10]).max())
    for c in d.clip:
        M=[d.mundo(d.local(c,t)) for t in(0,d.clip[c][0]/2)];i=[k for k,n in enumerate(d.nom) if 'cabeza' in n.lower() or 'head' in n.lower()][:1];print(c,d.clip[c][0],[np.round(m[i[0]][:3,3],2) for m in M] if i else '')
