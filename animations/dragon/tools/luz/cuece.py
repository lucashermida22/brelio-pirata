#!/usr/bin/env python3
"""Cuece la luz indirecta del plano: sondas, reflejos y luz propia del dragón. Todo con rayos (embree) y en la unidad del motor propio (ESOL ya dividida por pi).
  python3 cuece.py VALLE(dir con valle.pack y valle.json) dragon.glb plano.json ruido.npy SALIDA [--cielo panorama.npy | carpeta con cielo.webp y sierra.webp] [roca,sondas,reflejos,dragon]
Con «roca» hace falta --web valle.pack (el recortado, VAL2): le cambia la luz por vértice y lo deja en SALIDA/valle.pack.
Se relanza entero cuando cambian valle, dragón o cámara."""
import sys,json,struct,gzip,time,os,numpy as np
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lee import valle; from cielo import panorama,de_fotos; from gl import Dragon
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
a=sys.argv[1:]; X=a.pop(a.index('--cielo')+1) if '--cielo' in a else None; a=[x for x in a if x!='--cielo']; WEB=a.pop(a.index('--web')+1) if '--web' in a else None; a=[x for x in a if x!='--web']; DV,DG,PL,RU,OUT=a[:5]; QUE=(a[5] if len(a)>5 else 'roca,sondas,reflejos,dragon').split(',')
P=json.load(open(PL)); J=json.load(open(DV+'/valle.json')); SOL=np.array(J['sol']['dir']); SOL/=np.linalg.norm(SOL); ESOL=np.array([10.,7.,4.2]); T0=time.time(); dice=lambda *x:print(f'{time.time()-T0:5.0f} s',*x,flush=True)
CI=(de_fotos(X) if os.path.isdir(X) else np.load(X)) if X else panorama(SOL,256,np.load(RU))
CI=np.minimum(CI,12.)      # el disco del sol va aparte, como luz directa
def cielo(d):
    h,w,_=CI.shape; u=(np.arctan2(d[:,2],d[:,0])/(2*np.pi)+.5)*w; v=np.arccos(np.clip(d[:,1],-1,1))/np.pi*h; return CI[np.minimum(v.astype(int),h-1),u.astype(int)%w]
C,V,N,I,VB=valle(DV); mu=VB[:,16]/255.; hu=VB[:,17]/255.
ALB=np.array([.21,.194,.172])*(1-.4*hu[:,None]); k=np.clip(mu*1.35+(N[:,1]-.42)*.9-.25,0,1)[:,None]; ALB=(ALB+(np.array([.05,.066,.016])-ALB)*k).astype(np.float32)
Ei=((VB[:,12:15]/255.)**2*C['lmax']).astype(np.float32); G={}
# cortinas de agua: láminas que dejan pasar parte y devuelven luz por las dos caras
CA=[]
for c in J['cascadas']:
    la=np.array([c['dz'],0,-c['dx']]); o=np.array([c['x'],0,c['z']])+np.array([c['dx'],0,c['dz']])*(3 if c['ancho']>20 else 2); w=c['ancho']/2; CA+=[(o-la*w,o+la*w,c['y'])]
def escena(extra=None):
    s=rs.EmbreeScene(); TriangleMesh(s,V,I); return s
def ini():
    G['s']=escena(); v=[];t=[]
    for a,b,y in CA: n=len(v); v+=[a,b,b+[0,y,0],a+[0,y,0]]; t+=[[n,n+1,n+2],[n,n+2,n+3]]
    G['c']=rs.EmbreeScene(); TriangleMesh(G['c'],np.array(v,np.float32),np.array(t,np.int32))
f32=lambda x:np.ascontiguousarray(x,np.float32)
def lejos(O,D): return G['s'].run(f32(O),f32(D),query='DISTANCE')
def sol(O): return (G['s'].run(f32(O),np.repeat(f32(SOL)[None],len(O),0))<0).astype(np.float32)
def luz_roca(O,D,q):
    """Radiancia de la roca en el triángulo q que toca el rayo."""
    t=I[q]; c=V[t].mean(1); L=(G['B'][t]).mean(1); return L
def radiancia(O,D,agua=True):
    q=G['s'].run(f32(O),f32(D)); d=np.where(q>=0,1e9,1e9)
    if (q>=0).any(): m=q>=0; t=I[q[m]]; a,b,c=V[t[:,0]],V[t[:,1]],V[t[:,2]]; n=np.cross(b-a,c-a); dd=((a-O[m])*n).sum(1)/np.where(np.abs((D[m]*n).sum(1))<1e-9,1e-9,(D[m]*n).sum(1)); d[m]=np.maximum(dd,0); dentro=np.zeros(len(q),bool); dentro[m]=(n*D[m]).sum(1)>0
    else: dentro=np.zeros(len(q),bool)
    L=cielo(D).astype(np.float64); m=q>=0; L[m]=luz_roca(O[m],D[m],q[m])
    # lago: refleja (Fresnel) y devuelve un poco de color propio
    dl=np.where(D[:,1]<-1e-4,-O[:,1]/np.minimum(D[:,1],-1e-4),1e9); w=(dl<d)&(O[:,1]>.05); 
    if w.any():
        Oi=O[w]+D[w]*dl[w,None]+[0,.05,0]; Ri=D[w]*[1,-1,1]; F=(.02+.98*(1-np.abs(D[w,1]))**5)[:,None]; qr=G['s'].run(f32(Oi),f32(Ri)); Lr=cielo(Ri).astype(np.float64); mm=qr>=0; Lr[mm]=luz_roca(None,None,qr[mm]); so=sol(Oi)[:,None]; L[w]=Lr*F+(1-F)*np.array([.03,.07,.07])*(np.array([.55,.68,.85])+ESOL*so*SOL[1]); d[w]=dl[w]; dentro[w]=False
    if agua:
        qa=G['c'].run(f32(O),f32(D),query='DISTANCE'); w=qa<np.minimum(d,1e8)
        if w.any():
            p=O[w]+D[w]*(qa[w,None]-.1); so=sol(p)[:,None]; mu_=(D[w]@SOL)[:,None]; g=.62; fa=(1-g*g)/(1+g*g-2*g*mu_)**1.5*.25; al=.72; L[w]=L[w]*(1-al)+al*(ESOL*so*(fa*.75+.12)+G['amb'])      # agua blanca: lo del sol según el ángulo y el ambiente medio
    return L.astype(np.float32),dentro
def esfera(n,r):
    i=np.arange(n)+.5; y=1-2*i/n; f=i*2.399963+r.random()*6.283; s=np.sqrt(1-y*y); return np.stack([np.cos(f)*s,y,np.sin(f)*s],1)
def giro(r): q=r.normal(size=4); q/=np.linalg.norm(q); x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def haz(f,L,n=4):
    with Pool(n,ini) as p: return p.map(f,L,chunksize=1)
def so_t(a): return sol(V[a[0]:a[1]]+N[a[0]:a[1]]*.35)
G['amb']=np.array([.62,.66,.72]); so=np.concatenate(haz(so_t,[(i,min(i+40000,len(V))) for i in range(0,len(V),40000)])); G['B']=((Ei+so[:,None]*np.clip(N@SOL,0,1)[:,None]*ESOL)*ALB).astype(np.float32); dice('sol en la roca',so.mean().round(3))
def recibe_t(a):
    """Media de lo que llega a cada punto, con peso coseno: difuso = albedo x esto."""
    r=np.random.default_rng(a[0]+7); X=PUN[a[0]:a[1]]; n=NOR[a[0]:a[1]]; k=NR; T=np.where(np.abs(n[:,1:2])>.9,[1.,0,0],[0,1.,0]); A=np.cross(T,n); A/=np.linalg.norm(A,axis=1,keepdims=True); B=np.cross(n,A); u=(np.arange(k)[None]+r.random((len(X),k)))/k; w=((np.arange(k)*.61803399)[None]+r.random((len(X),1)))%1*2*np.pi; R=np.sqrt(u)
    d=A[:,None]*(R*np.cos(w))[...,None]+B[:,None]*(R*np.sin(w))[...,None]+n[:,None]*np.sqrt(1-u)[...,None]; L,_=radiancia(np.repeat(X+n*.15,k,0),d.reshape(-1,3)); return np.minimum(L,20).reshape(-1,k,3).mean(1)
def alisa(E,t,n,veces=2):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); w=np.clip((n[e[:,0]]*n[e[:,1]]).sum(1),0,1)**4
    for _ in range(veces):
        s=E.astype(np.float64); k=np.ones(len(E))
        for i,j in ((0,1),(1,0)):
            for q in range(3): s[:,q]+=np.bincount(e[:,i],E[e[:,j],q]*w,len(E))
            k+=np.bincount(e[:,i],w,len(E))
        E=(s/k[:,None]).astype(np.float32)
    return E
if 'roca' in QUE:
    EsN=so[:,None]*np.clip(N@SOL,0,1)[:,None]*ESOL; PUN,NOR,NR=V,N,12
    for i in range(3):      # cada vuelta añade un rebote; el promedio de los rayos por arista basta para la siguiente
        E=alisa(np.concatenate(haz(recibe_t,[(j,min(j+5000,len(V))) for j in range(0,len(V),5000)])),I,N); G['B']=((E+EsN)*ALB).astype(np.float32); dice('rebote',i+1,'luz p5/50/95',np.percentile(E,[5,50,95],axis=0).round(2).tolist())
    NR=48; E=alisa(np.concatenate(haz(recibe_t,[(j,min(j+2000,len(V))) for j in range(0,len(V),2000)])),I,N); L8=np.round(np.sqrt(np.clip(E/C['lmax'],0,1))*255).astype(np.uint8)
    # el valle entero con su luz nueva: de aquí sale el recorte (recorta.py) y el glb de otros motores (color_1)
    b=bytearray(gzip.open(DV+'/valle.pack').read()); n=struct.unpack('<I',b[4:8])[0]; X_=VB.copy(); X_[:,12:15]=L8; b[8+n:8+n+X_.size]=X_.tobytes()
    with gzip.GzipFile(OUT+'/valle-entero.pack','wb',7,mtime=0) as f: f.write(bytes(b))
    if os.path.exists(DV+'/valle.glb'):
        g=bytearray(open(DV+'/valle.glb','rb').read()); n=struct.unpack('<I',g[12:16])[0]; j=json.loads(g[20:20+n]); q=j['bufferViews'][3]; assert q['byteLength']==len(V)*4; o=28+n+q['byteOffset']; g[o:o+q['byteLength']]=np.concatenate([L8,np.full((len(V),1),255,np.uint8)],1).tobytes(); open(OUT+'/valle.glb','wb').write(g)
    if WEB is None: sys.exit(dice('sin --web: solo el valle entero'))
    b=gzip.open(WEB).read(); n=struct.unpack('<I',b[4:8])[0]; W=json.loads(b[8:8+n]); nv=W['nv']; o=8+n; co=np.frombuffer(b,np.uint8,nv*6,o).reshape(6,nv); pw=np.stack([np.cumsum(co[2*k].astype(np.int64)|co[2*k+1].astype(np.int64)<<8)&65535 for k in range(3)],1)
    cl=lambda p:p[:,0].astype(np.int64)<<32|p[:,1].astype(np.int64)<<16|p[:,2].astype(np.int64)
    pf=VB[:,:6].copy().view(np.uint16).reshape(-1,3); kf=cl(pf); od=np.argsort(kf); kw=cl(pw); at=np.minimum(np.searchsorted(kf[od],kw),len(od)-1); ix=od[at]; bien=(kf[ix]==kw).mean(); dice('vértices de la web hallados en la malla entera',round(float(bien),4)); assert bien>.999
    zz=np.frombuffer(b,np.uint8,W['ni']*4,o+nv*16).reshape(4,-1).T.copy().view(np.uint32).ravel().astype(np.int64); iw=np.cumsum((zz>>1)^-(zz&1)).reshape(-1,3); assert iw.min()==0 and iw.max()==nv-1
    Ew=E[ix]; l8=np.round(np.sqrt(np.clip(Ew/W['lmax'],0,1))*255).astype(np.uint8); l0=np.cumsum(np.frombuffer(b,np.uint8,nv*3,o+nv*8).reshape(3,nv).astype(np.int64),1)&255; dice('antes',np.percentile((l0/255.)**2*W['lmax'],[5,50,95],axis=1).round(2).tolist(),'ahora',np.percentile(Ew,[5,50,95],axis=0).round(2).tolist())
    b=bytearray(b); b[o+nv*8:o+nv*11]=np.diff(l8.T.astype(np.int16),axis=1,prepend=0).astype(np.uint8).tobytes()
    with gzip.GzipFile(OUT+'/valle.pack','wb',9,mtime=0) as f: f.write(bytes(b))
    dice('valle.pack',os.path.getsize(OUT+'/valle.pack')/1e6,'MB')
def sonda_t(a):
    r=np.random.default_rng(a[0]); X=PUN[a[0]:a[1]]; n=NR; out=np.zeros((len(X),12),np.float32); mal=np.zeros(len(X),np.float32); D=np.concatenate([esfera(n,r)@giro(r).T for _ in X]); L,de=radiancia(np.repeat(X,n,0),D); L=L.reshape(-1,n,3); D=D.reshape(-1,n,3); out[:,:3]=L.mean(1); 
    for k in range(3): out[:,3+k*3:6+k*3]=(L*D[:,:,k:k+1]).mean(1)
    return out,de.reshape(-1,n).mean(1)
if 'sondas' in QUE:
    LO=np.array([-80.,1.,-476.]); PASO=np.array([4.,5.,4.]); DIM=np.array([30,38,66]); NR=384; g=np.stack(np.meshgrid(*[np.arange(n) for n in DIM],indexing='ij'),-1).reshape(-1,3); PUN=LO+g*PASO; r=haz(sonda_t,[(i,min(i+500,len(PUN))) for i in range(0,len(PUN),500)]); S=np.concatenate([x[0] for x in r]).reshape(*DIM,12); mal=np.concatenate([x[1] for x in r]).reshape(*DIM)>.2; dice('sondas',len(PUN),'dentro de la roca',mal.mean().round(3))
    ok=~mal; Z=np.where(ok[...,None],S,0).astype(np.float64); w=ok.astype(np.float64)      # las de dentro de la roca copian a sus vecinas de fuera
    for _ in range(12):
        Zs=np.zeros_like(Z); ws=np.zeros_like(w)
        for ax in range(3):
            for d in (-1,1):
                q=np.roll(Z*w[...,None],d,ax); u=np.roll(w,d,ax); sl=[slice(None)]*3; sl[ax]=0 if d==1 else -1; q[tuple(sl)]=0; u[tuple(sl)]=0; Zs+=q; ws+=u
        nu=(w==0)&(ws>0); Z[nu]=Zs[nu]/ws[nu][:,None]; w[nu]=1
    Z[w==0]=S[ok].mean(0); np.save(OUT+'/sondas.npy',Z.astype(np.float32)); F=Z.transpose(2,1,0,3).astype(np.float16)      # z,y,x: listo para subir
    q=np.ascontiguousarray(F).view(np.uint16).reshape(-1,12); bl=b''.join((np.diff(q[:,k].astype(np.int32),prepend=0)&65535).astype('<u2').view(np.uint8).reshape(-1,2)[:,j].tobytes() for k in range(12) for j in (0,1)); c=json.dumps(dict(dim=DIM.tolist(),lo=LO.tolist(),paso=PASO.tolist())).encode(); c+=b' '*(-len(c)%4)
    with gzip.GzipFile(OUT+'/sondas.pack','wb',9,mtime=0) as f: f.write(b'SON1'+struct.pack('<I',len(c))+c+bl)
    dice('sondas.pack',os.path.getsize(OUT+'/sondas.pack')/1e6,'MB; en la ruta',[np.round(Z[tuple(np.clip(((np.array(P['dragon']['pos'][int(t*30)])-LO)/PASO).round().astype(int),0,DIM-1))][:3],2).tolist() for t in (2,4.4,6.2,8,11)])
en=lambda l,t:(lambda x:(lambda i:np.array(l[i])*(1-x+i)+np.array(l[i+1])*(x-i))(int(x)))(min(t*P['fps'],len(l)-1.001))
def pano_t(a):
    t,j0,j1=a; r=np.random.default_rng(int(t*100)+j0); W,H=PW,PW//2; n=PS; jj,ii,_=np.meshgrid(np.arange(j0,j1),np.arange(W),np.arange(n),indexing='ij'); u=((ii+r.random(ii.shape))/W-.5)*2*np.pi; v=(jj+r.random(ii.shape))/H*np.pi; D=np.stack([np.cos(u)*np.sin(v),np.cos(v),np.sin(u)*np.sin(v)],-1).reshape(-1,3); O=np.repeat(en(P['dragon']['pos'],t)[None],len(D),0); L,_=radiancia(O,D); return L.reshape(j1-j0,W,n,3).mean(2)
def pref(L,W,rug,n=1):   # desenfoque GGX aproximado (n = v = r), sobre una versión reducida
    H=W//2; f=max(1,L.shape[1]//128); S_=L[:L.shape[0]//f*f].reshape(L.shape[0]//f,f,L.shape[1]//f,f,3).mean((1,3)); h,w=S_.shape[:2]; d=lambda h,w:(lambda U,Q:np.stack([np.cos(U)*np.sin(Q),np.cos(Q),np.sin(U)*np.sin(Q)],-1))(*np.meshgrid(((np.arange(w)+.5)/w-.5)*2*np.pi,(np.arange(h)+.5)/h*np.pi)); A=d(H,W).reshape(-1,3).astype(np.float32); B=d(h,w).reshape(-1,3).astype(np.float32); sa=np.repeat(np.sin((np.arange(h)+.5)/h*np.pi),w).astype(np.float32); out=np.zeros((len(A),3),np.float32); a2=rug**4
    for i in range(0,len(A),1024): c=np.clip(A[i:i+1024]@B.T,-1,1); nh2=(1+c)/2; wt=np.where(c>0,a2/(nh2*(a2-1)+1)**2*c,0)*sa; out[i:i+1024]=wt@S_.reshape(-1,3)/wt.sum(1,keepdims=True)
    return out.reshape(H,W,3)
def rgbe(x): m=np.maximum(x.max(-1),1e-9); e=np.clip(np.floor(np.log2(m))+1,-15,16); k=2.**(e-9); q=np.clip(np.round(x/k[...,None]),0,511).astype(np.uint32); return (q[...,0]|q[...,1]<<9|q[...,2]<<18|((e+15).astype(np.uint32)<<27)).astype('<u4')
if 'reflejos' in QUE:
    TS=[0.,3.4,5.,6.5,8.,9.5,11.5]; PW=512; PS=12; tr=[(t,j,j+16) for t in TS for j in range(0,256,16)]; r=haz(pano_t,tr); bl=b''; niv=[]
    for i,t in enumerate(TS):
        L=np.concatenate(r[i*16:(i+1)*16]); 
        if t==6.5: np.save(OUT+'/pano.npy',L)
        for k in range(6): W=PW>>k; X=L if k==0 else pref(L,W,[0,.18,.34,.52,.74,1.][k]); q=rgbe(X).ravel(); bl+=b''.join((q.view(np.uint8).reshape(-1,4)[:,j]).tobytes() for j in range(4)); niv.append(W)
    c=json.dumps(dict(ancho=PW,niveles=6,rug=[0,.18,.34,.52,.74,1.],t=TS)).encode(); c+=b' '*(-len(c)%4)
    with gzip.GzipFile(OUT+'/reflejos.pack','wb',9,mtime=0) as f: f.write(b'REF1'+struct.pack('<I',len(c))+c+bl)
    dice('reflejos.pack',os.path.getsize(OUT+'/reflejos.pack')/1e6,'MB')
def drag_t(t):
    r=np.random.default_rng(int(t*1000)); D=DR; v,n=D.pose(t); s=rs.EmbreeScene(); TriangleMesh(s,v,D.I.astype(np.int32)); ntc=D.partes[0]['nt']; nvc=D.partes[0]['nv']; fn=np.cross(v[D.I[:,1]]-v[D.I[:,0]],v[D.I[:,2]]-v[D.I[:,0]]); fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-9); cen=v[D.I].mean(1)
    # sol en cada triángulo: valle y propio
    side=np.where((fn@SOL)>0,1,-1)[:,None]; ta=s.run(f32(cen+fn*side*.03),np.repeat(f32(SOL)[None],len(cen),0))<0; sv=sol(cen+fn*side*.1)*ta; sv=(sv*np.abs(fn@SOL))[:,None]*ESOL; Z=SOND; am=tri(Z,cen); d=DIRSOL=fn@SOL
    k=NRD; out=np.zeros((len(v),8),np.float32); U=r.random((len(v),2)); 
    def lado(ix,sg):
        nn=n[ix]*sg; T=np.where(np.abs(nn[:,1:2])>.9,[1.,0,0],[0,1.,0]); A=np.cross(T,nn); A/=np.linalg.norm(A,axis=1,keepdims=True); B=np.cross(nn,A); i=np.arange(k); u=((i+.5)/k)[None]+0*U[ix,:1]; w=(i*.61803399)[None]+U[ix,1:2]; w=w%1*2*np.pi; R=np.sqrt(u); d=A[:,None]*(R*np.cos(w))[...,None]+B[:,None]*(R*np.sin(w))[...,None]+nn[:,None]*np.sqrt(1-u)[...,None]; O=np.repeat(v[ix]+nn*.03,k,0); d=d.reshape(-1,3); q=s.run(f32(O),f32(d)); to=q>=0; q0=np.maximum(q,0); ds=(fn[q0]*d).sum(1); ala=q0>=ntc
        # lo que tapa: cuerpo (difuso) o ala (difuso por su cara y sol que la atraviesa por la otra)
        lit=(ds*DIRSOL[q0])<0; alb=np.where(ala[:,None],[.16,.05,.022],[.052,.043,.026]); tr=np.array([.30,.062,.013]); L=alb*(am[q0]+sv[q0]*(lit|~ala)[:,None]*((ds<0)|ala)[:,None])+np.where(ala[:,None],tr,0)*(sv[q0]*(~lit)[:,None]+am[q0]*.6); L=np.where(to[:,None],L,0); return (~to).reshape(-1,k).mean(1),L.reshape(-1,k,3).mean(1)
    ix=np.arange(len(v)); ao,re=lado(ix,1); out[:,0]=ao; out[:,2:5]=re; out[:,1]=ao; out[:,5:8]=re; w=np.arange(nvc,len(v)); ao,re=lado(w,-1); out[w,1]=ao; out[w,5:8]=re; out[:,2:]=np.sqrt(out[:,2:]); return out.astype(np.float32)
def tri(Z,p):
    from scipy.ndimage import map_coordinates
    q=((p-np.array(CS['lo']))/np.array(CS['paso'])).T; return np.stack([map_coordinates(Z[...,k],q,order=1,mode='nearest') for k in range(3)],1)
if 'dragon' in QUE:
    CS=json.loads((lambda b:b[8:8+struct.unpack('<I',b[4:8])[0]])(gzip.open(OUT+'/sondas.pack').read())); SOND=np.load(OUT+'/sondas.npy'); DR=Dragon(DG,P); NRD=48; FC=4; TS=np.arange(0,P['dur']+1e-6,1/FC); X=np.stack(haz(drag_t,[float(min(t,P['dur']-.04)) for t in TS]),1); dice('dragón, rayos',X.shape)      # vértice, tiempo, 8
    # suaviza por aristas y resume: media + K formas por vértice, movidas por una tabla pequeña en el tiempo
    e=np.concatenate([DR.I[:,[0,1]],DR.I[:,[1,2]],DR.I[:,[2,0]]]); from scipy.sparse import coo_matrix; from scipy.sparse.linalg import LinearOperator
    nv=len(X); w=np.clip((DR.N[e[:,0]]*DR.N[e[:,1]]).sum(1),0,1)**2; M=coo_matrix((np.r_[w,w,np.ones(nv)],(np.r_[e[:,0],e[:,1],np.arange(nv)],np.r_[e[:,1],e[:,0],np.arange(nv)])),(nv,nv)).tocsr(); de=np.asarray(M.sum(1)); Y=X.reshape(nv,-1).astype(np.float64)
    for _ in range(3): Y=(M@Y)/de
    K=12; Q=Y.T@Y; val,vec=np.linalg.eigh(Q); B=vec[:,::-1][:,:K]; Cf=Y@B; es=np.abs(Cf).max(0); q=np.round(Cf/es*127).astype(np.int8); rec=(q/127.*es)@B.T; er=np.abs(rec-Y); dice('error medio de oclusión',er.reshape(nv,-1,8)[...,0].mean().round(4),'p99',np.percentile(er.reshape(nv,-1,8)[...,0],99).round(3),'oclusión p5/50/95',np.percentile(Y.reshape(nv,-1,8)[...,0],[5,50,95]).round(2))
    tab=(B*es).T.reshape(K,len(TS),8).transpose(1,0,2).astype('<f4'); c=json.dumps(dict(nv=nv,k=K,nt=len(TS),fps=FC,partes=[p['nv'] for p in DR.partes])).encode(); c+=b' '*(-len(c)%4)
    with gzip.GzipFile(OUT+'/dragon-luz.pack','wb',9,mtime=0) as f: f.write(b'DRL1'+struct.pack('<I',len(c))+c+tab.tobytes()+b''.join(q[:,j].tobytes() for j in range(K)))
    np.save(OUT+'/drag.npy',Y.reshape(nv,-1,8)[:,[17,25]].astype(np.float32)); dice('dragon-luz.pack',os.path.getsize(OUT+'/dragon-luz.pack')/1e6,'MB')
