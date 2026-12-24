# Útiles para levantar modelos por código y guardarlos en GLB. Metros, Y arriba. Lo usan orbita/tools/cohete.py y kebab/tools/kebab.py.
import numpy as np,json,struct,sys
from PIL import Image
R=np.random.default_rng(3);pi=np.pi
nor=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
class M:  # malla de un material
    def __init__(s): s.p,s.n,s.u,s.i,s.c=[],[],[],[],0
    def pon(s,p,n,u,i): s.p.append(np.asarray(p,'f4').reshape(-1,3));s.n.append(nor(np.asarray(n,'f4').reshape(-1,3)));s.u.append(np.asarray(u,'f4').reshape(-1,2));s.i.append(np.asarray(i).reshape(-1)+s.c);s.c+=len(s.p[-1])
class Nodo(dict):
    def __init__(s,nom,pos=(0,0,0)): s.nom=nom;s.pos=pos
    def __missing__(s,k): s[k]=M();return s[k]
def rot(e,a):
    e=nor(np.array(e,float));K=np.array([[0,-e[2],e[1]],[e[2],0,-e[0]],[-e[1],e[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def rejilla(m,P,U,N=None,doble=False):
    "P [a,b,3] → triángulos; la cara va hacia dPa x dPb"
    a,b=P.shape[:2]
    if N is None: N=nor(np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)))
    k=np.arange(a*b).reshape(a,b);q=np.stack([k[:-1,:-1],k[1:,:-1],k[1:,1:],k[:-1,:-1],k[1:,1:],k[:-1,1:]],-1);m.pon(P,N,U,q)
    if doble: m.pon(P,-N,U,q.reshape(-1,3)[:,::-1])
def torno(m,perf,c=(0,0,0),n=96,eje=1,uv=None,esc=1.,M3=None):
    "perfil [(r,y)] de abajo arriba; cada tramo con su normal (aristas vivas); uv(theta,y) o repetición en metros"
    th=np.linspace(0,2*pi,n+1);A=np.eye(3) if M3 is None else M3;s0=0
    for (r0,y0),(r1,y1) in zip(perf,perf[1:]):
        L=np.hypot(r1-r0,y1-y0)
        if L<1e-6: continue
        P=np.stack([np.stack([r*np.cos(th),np.full_like(th,y),r*np.sin(th)],-1) for r,y in((r0,y0),(r1,y1))]);nr,ny=(y1-y0)/L,-(r1-r0)/L
        N=np.broadcast_to(np.stack([nr*np.cos(th),np.full_like(th,ny),nr*np.sin(th)],-1),P.shape)
        U=np.stack([np.broadcast_to(th/(2*pi),(2,n+1)),np.stack([uv(y0)*np.ones(n+1),uv(y1)*np.ones(n+1)])],-1) if uv else np.stack([np.broadcast_to(th*max(r0,r1)/esc,(2,n+1)),np.stack([np.full(n+1,s0/esc),np.full(n+1,(s0+L)/esc)])],-1)
        rejilla(m,P@A.T+np.array(c),U,N@A.T);s0+=L
def suave(perf,k=6):  # perfil redondeado: torno con normales suaves
    from scipy.interpolate import PchipInterpolator as I
    p=np.array(perf,float);t=np.arange(len(p));x=np.linspace(0,len(p)-1,(len(p)-1)*k+1);return np.stack([I(t,p[:,0])(x),I(t,p[:,1])(x)],-1)
def torno_s(m,perf,c=(0,0,0),n=96,uv=None,esc=1.,M3=None,f=None):
    th=np.linspace(0,2*pi,n+1);A=np.eye(3) if M3 is None else M3;r,y=np.asarray(perf).T;P=np.stack([r[:,None]*np.cos(th),np.repeat(y[:,None],n+1,1),r[:,None]*np.sin(th)],-1)
    if f is not None: P=f(P,th,y)
    N=nor(np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)));N[:,0]=N[:,-1]=nor(N[:,0]+N[:,-1]);l=np.concatenate([[0],np.cumsum(np.hypot(np.diff(r),np.diff(y)))])
    U=np.stack([np.broadcast_to(th/(2*pi) if uv else th*r.max()/esc,P.shape[:2]),np.broadcast_to((np.array([uv(q) for q in y]) if uv else l/esc)[:,None],P.shape[:2])],-1)
    rejilla(m,P@A.T+np.array(c),U,N@A.T)
def tubo(m,pts,r,n=12,esc=.3,tapas=True):
    P=np.array(pts,float);T=nor(np.gradient(P,axis=0));u=nor(np.cross(T[0],[.13,.92,.36]));Q=[]
    for t in T: u=nor(u-t*(u@t));Q.append((u,np.cross(t,u)))
    th=np.linspace(0,2*pi,n+1);N=np.stack([np.cos(th)[:,None]*a+np.sin(th)[:,None]*b for a,b in Q]);l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])
    G=P[:,None]+N*r;U=np.stack([np.broadcast_to(th*r/esc,G.shape[:2]),np.broadcast_to(l[:,None]/esc,G.shape[:2])],-1);rejilla(m,G.transpose(1,0,2),U.transpose(1,0,2),N.transpose(1,0,2))
    if tapas:
        for k,s in((0,-1),(-1,1)): c=np.concatenate([P[k][None],G[k]]);i=np.array([[0,j,j+1] if s>0 else [0,j+1,j] for j in range(1,n+1)]);m.pon(c,np.tile(T[k]*s,(len(c),1)),np.zeros((len(c),2)),i)
def curva(pts,n=24):
    from scipy.interpolate import CubicSpline as C
    p=np.array(pts,float);return C(np.arange(len(p)),p)(np.linspace(0,len(p)-1,n))
def caja(m,t,c=(0,0,0),r=.006,M3=None,esc=.35,k=4):
    t=np.array(t,float)/2;r=min(r,t.min()*.95);A=np.eye(3) if M3 is None else M3
    for e in range(3):
        for s in(1,-1):
            a,b=(e+1)%3,(e+2)%3
            def eje(q): h=t[q];g=np.sin(np.linspace(0,1,k)*pi/4)/np.sin(pi/4)*0;x=np.tan(np.linspace(0,pi/4,k))*r;return np.concatenate([-(h-r)-x[::-1],(h-r)+x])
            u,v=np.meshgrid(eje(a),eje(b),indexing='ij')
            if s<0:u,v=u,v[:,::-1]
            P=np.zeros(u.shape+(3,));P[...,a]=u;P[...,b]=v;P[...,e]=s*t[e];I=np.clip(P,-(t-r),t-r);N=nor(P-I);P=I+N*r
            rejilla(m,P@A.T+np.array(c),np.stack([u,v],-1)/esc,N@A.T)
hexa=lambda m,r,h,c,M3=None:torno(m,[(0,-h/2),(r*.9,-h/2),(r,-h/2+h*.12),(r,h/2-h*.12),(r*.9,h/2),(0,h/2)],c,6,esc=.12,M3=M3)
haciaY=lambda d:(lambda a,b:rot(np.cross(a,b) if np.linalg.norm(np.cross(a,b))>1e-6 else [1,0,0],np.arccos(np.clip(a@b,-1,1))))(np.array([0,1.,0]),nor(np.array(d,float)))
def glb(sal,N,MAT):
    B=bytearray();V,Ac,Im,Tx,Ma,Me,No=[],[],[],[],[],[],[];ti={};mi={}
    def vista(b,tg=None): 
        while len(B)%4:B.append(0)
        V.append(dict(buffer=0,byteOffset=len(B),byteLength=len(b),**({'target':tg} if tg else {})));B.extend(b);return len(V)-1
    def ac(x,ty,ct,tg,mm=False): Ac.append(dict(bufferView=vista(x.tobytes(),tg),componentType=ct,count=len(x) if ty!='SCALAR' else x.size,type=ty,**(dict(min=x.min(0).tolist(),max=x.max(0).tolist()) if mm else {})));return len(Ac)-1
    def tx(n):
        if n not in ti: Im.append(dict(mimeType='image/webp',name=n,bufferView=vista(open(f'm/{n}.webp','rb').read())));Tx.append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(Im)-1))));ti[n]=len(Tx)-1
        return ti[n]
    def mat(k):
        if k not in mi:
            d=MAT[k];p=dict(baseColorFactor=[*d.get('c',[1,1,1]),1],roughnessFactor=d.get('r',1),metallicFactor=d.get('m',1));m=dict(name=k,pbrMetallicRoughness=p)
            if 't' in d: p['baseColorTexture']=dict(index=tx(d['t']+'-color'));o=tx(d['t']+'-orm');p['metallicRoughnessTexture']=dict(index=o);m['occlusionTexture']=dict(index=o);m['normalTexture']=dict(index=tx(d.get('nt',d['t'])+'-normal'),scale=d['n'])
            if 'b' in d: p['baseColorTexture']=dict(index=tx(d['b'] if d['b']=='playa' else d['b']+'-color'))
            if 'e' in d: m['emissiveFactor']=d['e'];m['extensions']=dict(KHR_materials_emissive_strength=dict(emissiveStrength=30))
            Ma.append(m);mi[k]=len(Ma)-1
        return mi[k]
    tri=0
    for n in N:
        pr=[]
        for k,m in n.items():
            p,no,u,i=(np.concatenate(x) for x in(m.p,m.n,m.u,m.i));t=i.reshape(-1,3);ar=np.linalg.norm(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),axis=1);t=t[ar>1e-10]
            mal=(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])*no[t].sum(1)).sum(1)<0
            if mal.mean()>.02: print('al revés',n.nom,k,round(float(mal.mean()),3))
            t[mal]=t[mal][:,::-1];tri+=len(t);pr.append(dict(attributes=dict(POSITION=ac(p,'VEC3',5126,34962,True),NORMAL=ac(no.astype('f4'),'VEC3',5126,34962),TEXCOORD_0=ac(u,'VEC2',5126,34962)),indices=ac(t.astype('u4'),'SCALAR',5125,34963),material=mat(k)))
        Me.append(dict(name=n.nom,primitives=pr));No.append(dict(name=n.nom,mesh=len(Me)-1,translation=[float(x) for x in n.pos]))
    while len(B)%4:B.append(0)
    J=dict(asset=dict(version='2.0',generator='cohete.py'),scene=0,scenes=[dict(nodes=list(range(len(No))))],nodes=No,meshes=Me,materials=Ma,textures=Tx,images=Im,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],accessors=Ac,bufferViews=V,buffers=[dict(byteLength=len(B))],extensionsUsed=['EXT_texture_webp','KHR_materials_emissive_strength'],extensionsRequired=['EXT_texture_webp'])
    j=json.dumps(J,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(sal,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B);print(sal,tri,'triángulos',len(B)//1000,'KB')
