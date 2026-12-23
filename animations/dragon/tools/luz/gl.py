# Lee el GLB del dragón y lo posa en el segundo t, en el mundo (misma cuenta que carga.js)
import json,struct,numpy as np
TI={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
class Dragon:
    def __init__(s,f,plano,clip='cascada'):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=s.g=json.loads(b[20:20+n]);s.b=b;s.o=28+n;s.P=plano
        def lee(i):
            a=g['accessors'][i];w=g['bufferViews'][a['bufferView']];T=TI[a['componentType']];c=NC[a['type']];o=s.o+w.get('byteOffset',0)+a.get('byteOffset',0);st=w.get('byteStride',0) or c*T().nbytes;r=np.lib.stride_tricks.as_strided(np.frombuffer(b,np.uint8,offset=o)[:st*(a['count']-1)+c*T().nbytes],(a['count'],c*T().nbytes),(st,1)).copy().view(T);return r.astype(np.float32)/np.iinfo(T).max if a.get('normalized') else r
        s.lee=lee;s.partes=[];V=[];N=[];Jn=[];W=[];I=[];UV=[];v0=0
        for nd in g['nodes']:
            if 'mesh' in nd and 'skin' in nd:
                sk=g['skins'][nd['skin']]
                for p in g['meshes'][nd['mesh']]['primitives']:
                    A=p['attributes'];q=lee(A['POSITION']);V.append(q);N.append(lee(A['NORMAL']));Jn.append(lee(A['JOINTS_0']).astype(int));w=lee(A['WEIGHTS_0']).astype(np.float32);W.append(w/w.sum(1,keepdims=True));UV.append(lee(A['TEXCOORD_0']).astype(np.float32));ii=lee(p['indices']).reshape(-1,3).astype(np.int64)+v0;I.append(ii);s.partes.append(dict(v=v0,nv=len(q),mat=g['materials'][p['material']],nt=len(ii)));v0+=len(q)
        s.V,s.N,s.J,s.W,s.I,s.UV=[np.concatenate(x) for x in(V,N,Jn,W,I,UV)];s.sk=sk;s.ib=lee(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        an=[a for a in g['animations'] if a['name']==clip][0];s.ch=[(c['target']['node'],c['target']['path'],lee(an['samplers'][c['sampler']]['input'])[:,0],lee(an['samplers'][c['sampler']]['output'])) for c in an['channels']];s.padre={h:i for i,nd in enumerate(g['nodes']) for h in nd.get('children',[])}
    def pose(s,t):
        L=[[np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)] for n in s.g['nodes']];en=lambda l:(lambda x:(lambda i:np.array(l[i])*(1-x+i)+np.array(l[i+1])*(x-i))(int(x)))(min(t*s.P['fps'],len(l)-1.001))
        for n,p,T,O in s.ch:
            i=int(np.clip(np.searchsorted(T,t)-1,0,len(T)-2));k=np.clip((t-T[i])/(T[i+1]-T[i]),0,1);a,b=O[i].astype(float),O[i+1].astype(float)
            if p=='rotation': b=b if a@b>=0 else -b;v=a+(b-a)*k;L[n][1]=v/np.linalg.norm(v)
            else: L[n][0 if p=='translation' else 2]=a+(b-a)*k
        raiz=s.g['scenes'][0]['nodes'][0]; L[raiz][0]=en(s.P['dragon']['pos']);q=en(s.P['dragon']['quat']);L[raiz][1]=q/np.linalg.norm(q)
        def mat(i):
            x,y,z,w=L[i][1];R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);M=np.eye(4);M[:3,:3]=R*L[i][2];M[:3,3]=L[i][0];return M
        G={}
        def gm(i):
            if i not in G: G[i]=(gm(s.padre[i])@mat(i)) if i in s.padre else mat(i)
            return G[i]
        H=np.stack([gm(j) for j in s.sk['joints']])@s.ib;M=np.einsum('vk,vkij->vij',s.W,H[s.J]);v=np.einsum('vij,vj->vi',M[:,:3,:3],s.V)+M[:,:3,3];n=np.einsum('vij,vj->vi',M[:,:3,:3],s.N);return v.astype(np.float32),(n/np.linalg.norm(n,axis=1,keepdims=True)).astype(np.float32)
