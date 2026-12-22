# Lee la malla base de MakeHuman (CC0), aplica deformadores y pose, y la lleva al esqueleto de 17 huesos de la animación
import numpy as np, json, os
D='/home/claude/mh/mh/makehuman/data/'
def load():
    V=[];VT=[];F=[];FT=[];G=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': VT.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f':
            q=[x.split('/') for x in s[1:]]; F.append([int(x[0])-1 for x in q]+([int(q[0][0])-1] if len(q)==3 else [])); FT.append([int(x[1])-1 for x in q]+([int(q[0][1])-1] if len(q)==3 else [])); G.append(g)
    return np.array(V),np.array(VT),np.array(F),np.array(FT),np.array(G)
V0,VT,F,FT,G=load()
SK=json.load(open(D+'rigs/default.mhskel')); WJ=json.load(open(D+'rigs/default_weights.mhw'))['weights']
_t={}
def target(name):
    if name not in _t:
        d=np.zeros_like(V0)
        for l in open(D+'targets/'+name+'.target'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
        _t[name]=d
    return _t[name]
def morph(t):
    V=V0.copy()
    for k,w in t.items():
        ks=[k.replace('*/','l-') ] if '*' not in k else [k.replace('*','l'),k.replace('*','r')]
        if '@' in k: ks=[k.replace('@','left'),k.replace('@','right')]
        for x in ks: V+=target(x)*w
    return V
BN=list(SK['bones']); 
def joints(V): return {k:V[v].mean(0) for k,v in SK['joints'].items()}
W=np.zeros((len(V0),len(BN)))
for i,b in enumerate(BN):
    for v,w in WJ.get(b,[]): W[v,i]=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def rotm(ax,a):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def pose(V,rots):      # rots: hueso -> matriz en el mundo, aplicada en su articulación y heredada por sus hijos
    J=joints(V); M={}
    def get(b):
        if b in M: return M[b]
        B=SK['bones'][b]; P=np.eye(4) if not B['parent'] else get(B['parent']); 
        if b in rots:
            h=J[B['head']]; R=np.eye(4); R[:3,:3]=rots[b]; R[:3,3]=h-rots[b]@h; P=P@R
        M[b]=P; return P
    A=np.stack([get(b) for b in BN]); H=np.c_[V,np.ones(len(V))]
    return np.einsum('vb,bij,vj->vi',W,A,H)[:,:3]
MAP={}
for b in BN:
    s=b.split('.')[0]; L='L' if b.endswith('.L') else 'R'
    if s in('root','pelvis','spine05'): t='hips'
    elif s in('spine04','spine03'): t='spine'
    elif s in('spine02','spine01','breast','clavicle','shoulder01'): t='chest'
    elif s in('neck01','neck02','neck03'): t='neck'
    elif s.startswith('upperarm'): t='ua'+L
    elif s.startswith('lowerarm'): t='fa'+L
    elif s=='wrist' or s.startswith('metacarpal') or s.startswith('finger'): t='ha'+L
    elif s.startswith('upperleg'): t='th'+L
    elif s.startswith('lowerleg'): t='sh'+L
    elif s=='foot' or s.startswith('toe'): t='ft'+L
    else: t='head'
    MAP[b]=t
OUT=['hips','spine','chest','neck','head','uaL','faL','haL','uaR','faR','haR','thL','shL','ftL','thR','shR','ftR']
WO=np.zeros((len(V0),17))
for i,b in enumerate(BN): WO[:,OUT.index(MAP[b])]+=W[:,i]
JO=np.array([[0,.95,0],[0,1.08,0],[0,1.24,0],[0,1.47,0],[0,1.58,0],[.19,1.4,0],[.47,1.4,0],[.73,1.4,0],[-.19,1.4,0],[-.47,1.4,0],[-.73,1.4,0],[.1,.9,0],[.112,.48,0],[.112,.09,0],[-.1,.9,0],[-.112,.48,0],[-.112,.09,0]])
def frame(a,b):      # base con y a lo largo del hueso
    y=b-a; n=np.linalg.norm(y); y=y/n; z=np.array([0,0,1.]) if abs(y[2])<.8 else np.array([0,1.,0]); x=np.cross(y,z); x/=np.linalg.norm(x); z=np.cross(x,y); return np.stack([x,y,z],1),n
def retarget(V,rad,k=.1):
    """cada hueso de MakeHuman se lleva a su sitio; rad = grosor por hueso"""
    h=lambda b:J[SK['bones'][b]['head']]; t=lambda b:J[SK['bones'][b]['tail']]
    J=joints(V)
    src={'hips':(h('root')*0+np.array([0,(h('upperleg01.L')[1]*.5+h('spine04')[1]*.5),h('spine05')[2]]),h('spine04')),'spine':(h('spine04'),h('spine02')),'chest':(h('spine02'),h('neck01')),'neck':(h('neck01'),h('head')),'head':(h('head'),h('head')+np.array([0,1.,0]))}
    dst={'hips':(JO[0],JO[1]),'spine':(JO[1],JO[2]),'chest':(JO[2],JO[3]),'neck':(JO[3],JO[4]),'head':(JO[4],JO[4]+np.array([0,.1,0]))}
    for S,o in(('L',5),('R',8)):
        q=.13 if S=='L' else -.13
        src['ua'+S]=(h('upperarm01.'+S),h('lowerarm01.'+S)); src['fa'+S]=(h('lowerarm01.'+S),h('wrist.'+S)); src['ha'+S]=(h('wrist.'+S),h('finger3-1.'+S)); dst['ua'+S]=(JO[o],JO[o+1]); dst['fa'+S]=(JO[o+1],JO[o+2]); 
        n=np.linalg.norm(src['ha'+S][1]-src['ha'+S][0])*k*rad.get('ha',1); dst['ha'+S]=(JO[o+2],JO[o+2]+np.array([n*np.sign(q),0,0]))
        a=11 if S=='L' else 14
        src['th'+S]=(h('upperleg01.'+S),h('lowerleg01.'+S)); src['sh'+S]=(h('lowerleg01.'+S),h('foot.'+S)); fa=h('foot.'+S); src['ft'+S]=(fa,fa-np.array([0,1.,0])); dst['th'+S]=(JO[a],JO[a+1]); dst['sh'+S]=(JO[a+1],JO[a+2]); ank=(fa[1]-V[F[G=='body'].ravel()][:,1].min())*k; dst['ft'+S]=(JO[a+2],JO[a+2]-np.array([0,.09/ank*.1,0]))
    A=[]
    for n in OUT:
        b=n if n in rad else n[:2] if n[:2] in rad else None; r=rad[b] if b else 1.; r=np.array(r if hasattr(r,'__len__') else (r,r),float)
        Fs,ls=frame(*src[n]); Fd,ld=frame(*dst[n]); s=ld/ls
        if n=='head': s=k*(rad['head'][2] if hasattr(rad.get('head',1),'__len__') and len(rad['head'])>2 else r[0])
        M=Fd@np.diag([k*r[0],s,k*r[1]])@Fs.T; T=np.eye(4); T[:3,:3]=M; T[:3,3]=dst[n][0]-M@src[n][0]; A.append(T)
    H=np.c_[V,np.ones(len(V))]
    return np.einsum('vb,bij,vj->vi',WO,np.stack(A),H)[:,:3]
