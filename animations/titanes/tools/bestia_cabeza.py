# Cabeza viva de la Bestia: cara demacrada de cuatro ojos, sin labios ni nariz, con melena y cornamenta larga. Se esculpe con distancias (mitad derecha y espejo), se malla fina, se aligera y se
# guarda con color, oclusión, pelaje y tipo de material por vértice. Uso: python3 bestia_cabeza.py salida.pack [previa]
import numpy as np, json, gzip, struct, sys
from skimage.measure import marching_cubes
import fast_simplification as fs
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r):
    q=p-np.array(c); r=np.array(r); k0=np.sqrt(((q/r)**2).sum(-1)); k1=np.sqrt(((q/r**2)**2).sum(-1))+1e-9; return k0*(k0-1)/k1
def cone(p,a,b,ra,rb):
    a=np.array(a,float); b=np.array(b,float); d=b-a; t=np.clip(((p-a)@d)/(d@d),0,1); return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-ra-(rb-ra)*t
def ab(P): p=P.copy(); p[...,0]=np.abs(p[...,0]); return p
def noi(p,f,s=0.):
    q=p*f+s; i=np.floor(q); g=q-i; g=g*g*(3-2*g); o=0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                v=i+np.array([a,b,c]); h=np.sin(v@np.array([127.1,311.7,74.7]))*43758.5453; h=h-np.floor(h)
                o=o+h*(g[...,0] if a else 1-g[...,0])*(g[...,1] if b else 1-g[...,1])*(g[...,2] if c else 1-g[...,2])
    return o
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
EYE=(.043,.030,.128); ER=.0205; EY2=(.080,.073,.098); ER2=.0140
B0=np.array([0,-.062,.015])      # bisagra de la mandíbula, en coordenadas del cráneo
def arco(f,rx=.0725,rz=.092,z0=.066): return np.array([rx*np.sin(f),0,z0+rz*np.cos(f)])
def cuenca(p,E,R):      # párpados finos alrededor de un globo
    q=p-np.array(E); r=np.linalg.norm(q,axis=-1); u=q[...,0]/(R*1.06); up=R*(.36*(1-u*u)-.08+.16*u); lo=-R*(.62*(1-u*u)); a=np.minimum(up-q[...,1],q[...,1]-lo); return np.maximum(smax(np.abs(r-R-.0018)-.0022,a*.8,.003),.002-q[...,2])
def cabeza(P):
    p=ab(P); x,y,z=p[...,0],p[...,1],p[...,2]
    d=ell(p,(0,.055,-.035),(.118,.128,.145))
    d=smin(d,ell(p,(0,.012,.045),(.094,.118,.098)),.045)
    d=smin(d,cone(p,(.012,.062,.133),(.092,.092,.078),.021,.020),.022)                 # arco de las cejas, caído hacia el centro
    d=smin(d,cone(p,(.066,-.012,.112),(.106,.012,.015),.017,.020),.024)                # pómulo
    d=smin(d,ell(p,(0,-.046,.070),(.074,.036,.088)),.022)                              # maxilar
    d=smin(d,cone(p,(0,.045,.140),(0,.004,.152),.0105,.0085),.016)                     # puente de la nariz
    d=smax(d,-ell(p,(.094,-.052,.070),(.030,.036,.058)),.026)                          # mejilla comida
    d=smax(d,-ell(p,(.112,.052,.052),(.026,.040,.040)),.03)                            # sien hundida
    d=smax(d,-ell(p,(EYE[0],EYE[1]-.001,EYE[2]+.024),(.031,.024,.036)),.014); d=smax(d,-ell(p,(EY2[0]+.004,EY2[1],EY2[2]+.020),(.022,.018,.030)),.011)
    d=smax(d,-cone(p,(.0085,-.020,.182),(.0045,.004,.160),.0095,.0045),.006)           # fosas: no queda nariz
    d=smax(d,-cone(p,(0,.170,.085),(.004,.085,.158),.0045,.0028),.012)                 # frente partida
    # piel seca tirante: surcos que bajan de los ojos y pliegues de la frente
    w=ss(.055,.10,z)*(1-ss(-.02,.02,y))*ss(-.06,-.04,y); d=d+np.sin((x*1.0+y*.35)*420+noi(p,20)*3)*.0011*w
    w2=ss(.05,.09,z)*ss(.085,.105,y)*(1-ss(.15,.18,y)); d=d+np.sin(y*330+noi(p,16)*3.5+x*60)*.0016*w2
    for E,R in ((EYE,ER),(EY2,ER2)):
        r=np.hypot(x-E[0],y-E[1]); d=d+np.sin(r*560+noi(p,30)*2)*.0010*(1-ss(.006,.026,np.abs(r-R*1.75)))*ss(.05,.08,z); d=smin(d,cuenca(p,E,R),.006)
    # tendones que quedan de la mejilla
    for a,b,r in (((.090,-.012,.082),(.084,-.074,.068),.0052),((.099,-.004,.050),(.090,-.078,.036),.0062),((.080,-.018,.104),(.076,-.070,.094),.0034)): d=smin(d,cone(p,a,b,r,r*.72),.012)
    d=smax(d,-ell(p,(0,-.092,.060),(.056,.034,.088)),.007); d=smax(d,np.where(z>.015,-.0735-y,-.19-y),.007)
    return d+(noi(p,60)-.5)*.0014+(noi(p,150)-.5)*.0007
CU=np.array([[.074,.118,.018],[.135,.150,-.030],[.212,.160,-.062],[.268,.205,-.058],[.288,.285,-.020],[.262,.368,.036],[.214,.428,.092]])
def espiral(q):
    q=np.atleast_1d(q)*(len(CU)-1); i=np.minimum(len(CU)-2,np.floor(q).astype(int)); f=(q-i)[:,None]; g=lambda k:CU[np.clip(i+k,0,len(CU)-1)]; a,b,c,d=g(-1),g(0),g(1),g(2)
    return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f**2+(3*b-a-3*c+d)*f**3)
def cuerno(P):
    p=ab(P); sh=p.shape[:-1]; f=p.reshape(-1,3); Q=np.linspace(0,1,90); C=espiral(Q); best=np.full(len(f),9.); bq=np.zeros(len(f)); ba=np.zeros(len(f))
    for i in range(89):
        a,b=C[i],C[i+1]; d=b-a; t=np.clip(((f-a)@d)/(d@d),0,1); e=f-a-t[:,None]*d; r=np.linalg.norm(e,axis=1); q=(Q[i]+t/89); rad=.040*(1-q)**.62+.0016; v=r-rad; m=v<best; best[m]=v[m]; bq[m]=q[m]; ba[m]=np.arctan2(e[m]@np.array([1.,0,0]),e[m]@np.cross(d/np.linalg.norm(d),[1,0,0]))
    s=(bq**.9)*30+noi(f,20)*.4; rg=(s-np.floor(s)); ring=np.where(rg<.22,rg/.22,1-(rg-.22)/.78)
    d=best-.0042*ring*(1-bq)**.7+.0026+np.abs(np.cos(ba*1.5+bq*5))*.0034*(1-bq)+(noi(f,90)-.5)*.0014
    return smin(d,cone(f,(.046,.095,.010),(.080,.122,.014),.040,.036),.014).reshape(sh)
def diente(p,f,y0,sg,l,w,g,rx,rz,z0):      # paleta: caja redondeada que sigue el arco
    c=arco(f,rx,rz,z0); n=np.array([np.sin(f)/rx,0,np.cos(f)/rz]); n/=np.linalg.norm(n); t=np.array([n[2],0,-n[0]]); e=p-c; u=np.abs(e@t); v=e@n; h=(p[...,1]-y0)*sg; k=np.clip(h/l,0,1); W=w*(.80+.26*k); q=np.stack([u-W+.003,np.abs(v+.002*k*k*3)-g*(1-.45*k)+.0025,np.abs(h-l*.5+.004)-l*.5-.004+.003],-1); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-.003
AR=[(.115,.036,.0092),(.345,.034,.0086),(.57,.040,.0082),(.79,.033,.0084),(1.01,.032,.0088),(1.23,.030,.0088),(1.45,.027,.0086)]
def dientes(P,sup=True):
    p=ab(P); d=np.full(p.shape[:-1],9.)
    for i,(f,l,w) in enumerate(AR):
        if sup: d=np.minimum(d,diente(p,f,-.064,-1,l,w,.0072,.0725,.092,.066))
        else: d=np.minimum(d,diente(p,f*.985,-.0385,1,l*.86,w*.93,.0068,.0700,.088,.050))
    return d
def ojo(P): p=ab(P); return np.minimum(np.linalg.norm(p-np.array(EYE),axis=-1)-ER,np.linalg.norm(p-np.array(EY2),axis=-1)-ER2)
def mandibula(P):
    p=ab(P); x,y,z=p[...,0],p[...,1],p[...,2]; d=np.full(x.shape,9.)
    A=[arco(f,.069,.086,.050)+np.array([0,-.056,0]) for f in np.linspace(0,1.5,7)]
    for a,b in zip(A,A[1:]): d=smin(d,cone(p,a,b,.0225,.0205),.01)
    d=smin(d,cone(p,A[-1],(.083,-.028,-.004),.0205,.018),.02); d=smin(d,cone(p,(.083,-.028,-.004),(.080,.036,-.012),.018,.014),.02); d=smin(d,ell(p,(0,-.078,.118),(.030,.020,.022)),.02)      # mentón
    for a,b,r in (((.082,-.040,.030),(.080,.004,.036),.0055),((.078,-.046,.058),(.078,-.012,.060),.0042)): d=smin(d,cone(p,a,b,r,r*.5),.010)
    return d+np.sin(x*380+noi(p,20)*3)*.0009*ss(.05,.09,z)+(noi(p,60)-.5)*.0014
def lengua(P):
    p=ab(P); d=smin(ell(p,(0,-.050,.050),(.036,.016,.070)),ell(p,(0,-.040,.098),(.026,.011,.034)),.02); return smax(d,-cone(p,(0,-.030,.0),(0,-.026,.13),.003,.003),.008)+(noi(p,160)-.5)*.0016
def malla(f,lo,hi,h,n):
    ax=[np.arange(l,u,h) for l,u in zip(lo,hi)]; out=np.zeros([len(a) for a in ax],np.float32)
    Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i in range(0,len(ax[0]),12):
        X=ax[0][i:i+12]; G=np.zeros((len(X),)+Y.shape+(3,)); G[...,0]=X[:,None,None]; G[...,1]=Y; G[...,2]=Z; out[i:i+12]=f(G)
    V,F,_,_=marching_cubes(out,0,spacing=(h,)*3); V=V+np.array(lo)
    if len(F)>n: V,F=fs.simplify(V.astype(np.float32),F.astype(np.int32),1-n/len(F))
    for _ in range(2): V=V-(f(V.astype(float))[:,None]*grad(f,V)).astype(np.float32)*.9
    N=grad(f,V); a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]
    if (np.cross(b-a,c-a)*N[F[:,0]]).sum()<0: F=F[:,::-1]
    return V,N,F
def grad(f,V):
    V=V.astype(float); e=.0012; g=np.stack([f(V+np.eye(3)[k]*e)-f(V-np.eye(3)[k]*e) for k in range(3)],-1); return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
def ao(full,V,N):
    a=0
    for s in range(1,7): r=s*.0085; a=a+np.maximum(0,r-full(V+N*r))/r/s*.55
    return np.clip(1-a*.9,.05,1)
O=[-.34,-.21,-.22]; HI=[.34,.46,.24]
def construye():
    todo=lambda P:np.minimum.reduce([cabeza(P),cuerno(P),dientes(P)]); P_=[]
    def add(V,N,F,C,fur,mt,full,part): k=ao(full,V.astype(float),N); P_.append((V,N,F,np.clip(C,0,1),fur,np.broadcast_to(mt,len(V)).astype(float),k,part))
    V,N,F=malla(cabeza,O,HI,.0036,62000); x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]; n1=noi(V,14)[:,None]; n2=noi(V,55)[:,None]
    pelo=np.array([.115,.062,.030]); piel=np.array([.46,.36,.29]); cara=np.clip(ss(.020,.055,z)*(1-ss(.115,.150,y+x*.25))*(1-ss(.092,.112,x)*(y>.0)),0,1)
    C=pelo*(.65+.7*n1); pi=piel*(.58+.55*n1)*(.80+.4*n2); venas=1-ss(.0,.045,np.abs(noi(V*np.array([1,.55,1]),44)-.5)); pi=pi*(1-.42*venas[:,None]*np.array([.7,1,1])); C=C*(1-cara[:,None])+pi*cara[:,None]
    k=0
    for E,R in ((EYE,ER),(EY2,ER2)): ey=np.hypot(x-E[0],y-E[1]); k=np.maximum(k,(1-ss(R*1.05,R*2.1,ey))*(z>.05))
    k=k[:,None]; C=C*(1-k)+np.array([.085,.030,.028])*k
    nar=((1-ss(.010,.017,np.hypot(x-.006,(y+.010)*.6)))*(z>.12))[:,None]; C=C*(1-nar)+np.array([.075,.012,.012])*nar
    enc=np.maximum((1-ss(-.056,-.040,y))*(z>.02)*(x<.098),(N[:,1]<-.5)*(z>0)*(y<-.03)*1.)[:,None]; C=C*(1-enc)+(np.array([.34,.060,.055])*(.62+.6*n2)*(.7+.5*n1))*enc      # encía y carne viva donde estaban los labios
    fur=np.clip(1-cara*1.6,0,1)*np.where(y<-.15,.4,1); fur=fur*ss(0,.012,cuerno(V.astype(float)))
    mt=np.maximum.reduce([enc[:,0],nar[:,0],k[:,0]*.55]); add(V,N,F,C,fur,mt,todo,0)
    V,N,F=malla(cuerno,O,HI,.0036,40000); y_h=V[:,1]; n1=noi(V,26)[:,None]; n2=noi(V*np.array([1,1,1]),110)[:,None]; hue=np.array([.34,.27,.19])*(.55+.7*n1)*(.75+.5*n2)*(1-.55*ss(.30,.42,y_h))[:,None]; add(V,N,F,hue,np.zeros(len(V)),2.,todo,0)
    V,N,F=malla(dientes,[-.095,-.115,.02],[.095,-.045,.18],.0017,16000); g=ss(-.066,-.084,V[:,1])[:,None]*(.75+.4*noi(V,45)[:,None]); add(V,N,F,np.array([.50,.34,.18])*(1-g)+np.array([.86,.78,.62])*g,np.zeros(len(V)),1.,todo,0)
    V,N,F=malla(ojo,[-.1,.0,.06],[.1,.1,.16],.0024,8000); ab2=np.c_[np.abs(V[:,0]),V[:,1:]]; m=np.where((np.linalg.norm(ab2-np.array(EYE),axis=1)<ER*1.3)[:,None],(ab2-np.array(EYE))/ER,(ab2-np.array(EY2))/ER2); add(V,N,F,m*.5+.5,np.zeros(len(V)),4.,lambda P:np.minimum(cabeza(P),9),0)
    jt=lambda P:np.minimum.reduce([mandibula(P),dientes(P,False),lengua(P)]); L0,L1=[-.13,-.125,-.05],[.13,.07,.17]
    V,N,F=malla(mandibula,L0,L1,.0034,22000); x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]; n1=noi(V,16)[:,None]; C=piel*(.58+.55*n1)*(.8+.4*noi(V,55)[:,None]); inn=np.maximum(ss(-.050,-.036,y)*(z>.0),(x<np.sqrt(np.maximum(0,1-((z-.05)/.075)**2))*.058)*(z>-.02)*(y>-.085)*1.)[:,None]; C=C*(1-inn)+np.array([.32,.058,.055])*(.6+.6*n1)*inn; fur=np.clip(ss(.03,-.01,z),0,1)*.9*(1-inn[:,0]); add(V,N,F,C,fur,inn[:,0],jt,1)
    V,N,F=malla(lambda P:dientes(P,False),[-.095,-.055,.0],[.095,.005,.155],.0017,14000); g=ss(-.036,-.020,V[:,1])[:,None]; add(V,N,F,np.array([.50,.34,.18])*(1-g)+np.array([.86,.78,.62])*g,np.zeros(len(V)),1.,jt,1)
    V,N,F=malla(lengua,L0,L1,.0034,6000); add(V,N,F,np.array([.40,.12,.12])*(.8+.4*noi(V,40)[:,None]),np.zeros(len(V)),1.,jt,1)
    return P_
if __name__=='__main__':
    P=construye(); blob=b''; H={'parts':[]}
    for part in (0,1):
        L=[q for q in P if q[7]==part]; o=0; V=[];N=[];F=[];C=[];M=[]
        for v,n,f,c,fu,mt,k,_ in L: V.append(v);N.append(n);F.append(f+o);o+=len(v);C.append(np.c_[c,k]);M.append(np.c_[fu,mt/4])
        V,N,F,C,M=map(np.concatenate,(V,N,F,C,M)); lo,hi=V.min(0),V.max(0); H['parts'].append(dict(n=len(V),ni=F.size,lo=lo.tolist(),hi=hi.tolist())); print(part,len(V),len(F))
        pad=lambda b:b+b'\0'*(-len(b)%4)
        blob+=F.astype('<u4').tobytes()+pad(np.round((V-lo)/(hi-lo)*65535).astype('<u2').tobytes())+pad(np.round(np.c_[N,N[:,:1]*0]*127).astype('i1').tobytes())+(np.sqrt(C)*255).round().astype('u1').tobytes()+pad((M*255).round().astype('u1').tobytes())
    h=json.dumps(H).encode(); h+=b' '*(-len(h)%4); open(sys.argv[1],'wb').write(gzip.compress(struct.pack('<I',len(h))+h+blob,9))
    np.savez('/tmp/cab.npz',**{f'{i}_{k}':v for i,q in enumerate(P) for k,v in zip('vnfcumka',q)},np_=len(P))
