#!/usr/bin/env python3
"""Cierra la mano derecha de Alex sobre su taza: busca los giros de los 15 huesos de los dedos que apoyan la piel en la taza sin atravesarla y los suma al clip.
  python3 agarra_taza.py alex-poza.glb SALIDA.glb      # sin salida, solo mide. Vale mientras la mano no se mueva respecto a la taza, los primeros 5 s
Hay que volver a pasarlo si se rehace el glb desde su origen."""
import sys
import json,struct,numpy as np
T={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8};C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=bytearray(b[28+n:]);s.N=s.j['nodes'];s.i={x['name']:i for i,x in enumerate(s.N)}
        s.pa=[-1]*len(s.N)
        for i,x in enumerate(s.N):
            for c in x.get('children',[]):s.pa[c]=i
        s.an=s.j['animations'][0];s.ch={(c['target']['node'],c['target']['path']):s.an['samplers'][c['sampler']] for c in s.an['channels']}
    def a(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);c=C[a['type']];return np.ndarray((a['count'],c),T[a['componentType']],s.b,o,(v.get('byteStride') or c*np.dtype(T[a['componentType']]).itemsize,np.dtype(T[a['componentType']]).itemsize))
    def trs(s,n,t,otros={}):
        r=[]
        for p,d in(('translation',[0,0,0]),('rotation',[0,0,0,1]),('scale',[1,1,1])):
            if (n,p) in otros:r.append(np.asarray(otros[n,p],float));continue
            k=s.ch.get((n,p))
            if k:
                x=s.a(k['input'])[:,0];y=s.a(k['output']);r.append(y[np.abs(x-t).argmin()].astype(float))
            else:r.append(np.array(s.N[n].get(p,d),float))
        return r
    def glob(s,t,otros={}):
        M={}
        def m(n):
            if n in M:return M[n]
            tr,q,e=s.trs(n,t,otros);L=np.eye(4);L[:3,:3]=R(q)*e;L[:3,3]=tr;M[n]=L if s.pa[n]<0 else m(s.pa[n])@L;return M[n]
        return [m(i) for i in range(len(s.N))]
    def piel(s,p,W):
        k=s.j['skins'][0];ib=s.a(k['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);J=np.array([W[n]@ib[i] for i,n in enumerate(k['joints'])]);at=p['attributes'];w=s.a(at['WEIGHTS_0']).astype(float)
        if s.j['accessors'][at['WEIGHTS_0']]['componentType']==5123:w=w/65535
        w/=w.sum(1,keepdims=True);j=s.a(at['JOINTS_0']);v=np.c_[s.a(at['POSITION']),np.ones(len(w))];return np.einsum('ni,nijk,nk->nj',w,J[j],v)[:,:3],j,w
def R(q):x,y,z,w=np.asarray(q)/np.linalg.norm(q);return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Q
g=G(sys.argv[1]);np.set_printoptions(precision=3,suppress=True)
ps=g.j['meshes'][0]['primitives'];I=g.i;t=2.4;W=g.glob(t);inv=np.linalg.inv
for n in range(5):
    for k in(1,2,3):
        c=g.ch[(I[f'Finger{n}{k}_R'],'rotation')];y=g.a(c['output']);assert np.ptp(y[:150],0).max()<1e-3 or print('varía',n,k,np.ptp(y[:150],0),np.ptp(y,0))
# vértices de piel que mandan los dedos, en ejes de la taza
P,j,w=g.piel(ps[3],W);jn=g.j['skins'][0]['joints'];nom=np.array([g.N[x]['name'] for x in jn]);H=inv(W[I['Taza']])
TZ=lambda P:(np.c_[P,np.ones(len(P))]@H.T)[:,:3]
dd=[np.array([i for i,x in enumerate(nom) if x in(f'Finger{n}{k}_R' for k in(1,2,3))]) for n in range(5)]
sel=[np.where((w*np.isin(j,d)).sum(1)>.5)[0] for d in dd];A=TZ(P)
for n,s in enumerate(sel):
    q=A[s];r=np.hypot(q[:,0],q[:,2]);print(n,len(s),'r',r.min(),r.max(),'y',q[:,1].min(),q[:,1].max(),'dentro',((r<.04)&(q[:,1]>0)&(q[:,1]<.09)).sum(), 'extremo',q[np.argmax(q[:,0])])
sk=g.j['skins'][0];IB=g.a(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);V=np.c_[g.a(ps[3]['attributes']['POSITION']),np.ones(len(P))].astype(float)
Wh=H@W[I['Hand_R']]; jpos={x:k for k,x in enumerate(jn)}
obj={1:.073,2:.053,3:.034,4:.015}; R0=.0402
base={(n,k):g.trs(I[f'Finger{n}{k}_R'],t) for n in range(5) for k in(1,2,3)}
def dedo(n,x):
    M=Wh; G_=[]
    for k in(1,2,3):
        tr,q,e=base[n,k];L=np.eye(4);L[:3,:3]=R(q)@Q.from_rotvec(x[3*(k-1):3*k]).as_matrix();L[:3,3]=tr;M=M@L;G_.append(M)
    return G_
sal={}
for n in range(5):
    s=sel[n]; Js=np.stack([H@W[x]@IB[k] for k,x in enumerate(jn)])
    def pts(x):
        J=Js.copy()
        for k,m in zip((1,2,3),dedo(n,x)):c=jpos[I[f'Finger{n}{k}_R']];J[c]=m@IB[c]
        return np.einsum('ni,nijk,nk->nj',w[s],J[j[s]],V[s])[:,:3]
    # tramo de cada yema y falange
    p0=pts(np.zeros(9)); lab=np.array([[int(nom[a][7]) if nom[a].startswith(f'Finger{n}') and nom[a].endswith('_R') else 0 for a in r] for r in j[s]]); fal=lab[np.arange(len(s)),w[s].argmax(1)]
    def res(x):
        p=pts(x);r=np.hypot(p[:,0],p[:,2]);en=(p[:,1]>-.002)&(p[:,1]<.092);pen=np.maximum(0,R0-r)*en
        o=[pen*400/np.sqrt(len(s))*4]
        for k in(1,2,3) if n else(2,3):
            q=p[fal==k];rr=r[fal==k];o.append([(np.sort(rr)[:12].mean()-R0-.0006)*150*(1 if k>1 else .3)])
            if n:o.append([(q[:,1].mean()-obj[n])*(120 if k>1 else 20)])
            else:
                ang=np.arctan2(q[:,2].mean(),q[:,0].mean());o.append([(ang-(-2.05 if k==2 else -1.35))*1.2,(q[:,1].mean()-(.062 if k==2 else .056))*60])
        x=x.reshape(3,3);o+= [x[0]*(.25 if n else .1),x[1]*(.5 if n else .25),x[2]*(.5 if n else .25)]
        return np.concatenate([np.ravel(a) for a in o])
    m=min((least_squares(res,np.r_[z,np.zeros(6)]) for z in ([np.zeros(3)] if n else [np.zeros(3),*(np.eye(3)*.7),*(-np.eye(3)*.7),*(np.eye(3)*1.2),*(-np.eye(3)*1.2)])),key=lambda m:m.cost)
    p=pts(m.x);r=np.hypot(p[:,0],p[:,2]);print(n,'coste',round(m.cost,4),'giros',np.degrees(m.x).round(0),'r min',r[(p[:,1]>0)&(p[:,1]<.09)].min(),'y',p[:,1].min(),p[:,1].max(),'extremo',p[np.argmax(p[:,0])]);sal[n]=m.x
if len(sys.argv)>2:
    hecho=set()
    for n in sal:
        for k in(1,2,3):
            c=g.ch[(I[f'Finger{n}{k}_R'],'rotation')]['output'];assert c not in hecho;hecho.add(c);y=g.a(c);y[:]=(Q.from_quat(y)*Q.from_rotvec(sal[n][3*k-3:3*k])).as_quat()
    b=open(sys.argv[1],'rb').read();h=struct.unpack('<I',b[12:16])[0];o=b[:28+h]+bytes(g.b);assert len(o)==len(b);open(sys.argv[2],'wb').write(o)
