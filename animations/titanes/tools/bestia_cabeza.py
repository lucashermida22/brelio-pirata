# Cabeza viva de la Bestia: carnero y lobo. Se esculpe con distancias (mitad derecha y espejo), se malla fina, se aligera y se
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
EYE=(.064,.050,.112); ER=.0245
def cabeza(P):
    p=ab(P); x,y,z=p[...,0],p[...,1],p[...,2]
    d=ell(p,(0,.045,-.035),(.128,.122,.155))
    d=smin(d,ell(p,(.085,-.045,.015),(.05,.085,.085)),.05)
    d=smin(d,cone(p,(0,.062,.10),(0,.026,.325),.05,.031),.045)
    d=smin(d,cone(p,(.032,-.022,.11),(.021,-.026,.325),.054,.036),.035)
    d=smin(d,cone(p,(.054,-.058,.10),(.028,-.056,.332),.024,.0185),.02)
    d=smin(d,cone(p,(.026,.088,.150),(.116,.082,.068),.024,.027),.022)
    d=smin(d,cone(p,(.078,.008,.115),(.118,-.004,.02),.021,.028),.028)
    d=smin(d,cone(p,(.028,.045,.2),(.022,.018,.31),.012,.008),.018)            # venas/hueso del morro
    # frente: ceño partido
    d=smax(d,-cone(p,(0,.128,.10),(0,.085,.172),.006,.007),.018)
    # arrugas del gruñido y del ceño
    w=ss(.15,.19,z)*(1-ss(.30,.335,z))*ss(-.055,-.03,y); d=d+np.sin((z*1.05-y*.75-x*.5)*215+noi(p,18)*3.2)*.0024*w
    w2=ss(.10,.13,z)*(1-ss(.17,.19,z))*ss(.07,.085,y)*(1-ss(.045,.07,x)); d=d+np.sin(x*330+noi(p,20)*2)*.0017*w2
    w3=(1-ss(.012,.045,np.abs(np.hypot(x-EYE[0],y-EYE[1])-.043)))*ss(.07,.1,z); d=d+np.sin(np.hypot(x-EYE[0],y-EYE[1])*620)*.0011*w3
    # ojo: cuenca, párpados
    d=smax(d,-ell(p,(.068,.050,.134),(.028,.0185,.03)),.012)
    q=p-np.array(EYE); r=np.linalg.norm(q,axis=-1); u=(q[...,0]*.93-q[...,2]*.12)/.026; up=.0135*(1-u*u)-.004-u*.004; lo=-.0085*(1-u*u)-u*.0035
    ab_=np.minimum(up-q[...,1],q[...,1]-lo); lid=smax(np.abs(r-ER-.0022)-.0026,ab_*.8,.003); lid=np.maximum(lid,.004-z+EYE[2]-.012); d=smin(d,lid,.007)
    # trufa y ollares
    d=smin(d,ell(p,(0,.010,.347),(.034,.024,.026)),.008); d=smax(d,-cone(p,(.016,.006,.378),(.026,.012,.350),.0085,.004),.006); d=smax(d,-cone(p,(0,.0,.379),(0,-.07,.362),.0028,.0035),.006)
    # oreja caída bajo el cuerno
    a=np.array([.118,-.02,-.055]); b=np.array([.232,-.098,-.085]); t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1); c=a+t[...,None]*(b-a); e=p-c; wd=.030*np.sin(np.pi*(.18+.82*t))**.8+.003; nrm=np.array([.35,.30,.89]); nrm/=np.linalg.norm(nrm); dn=(e@nrm); rest=np.linalg.norm(e-dn[...,None]*nrm,axis=-1); er=np.sqrt((rest/wd)**2+((dn+rest*rest*9)/(.009))**2); er=(er-1)*.008; d=smin(d,er,.02)
    # boca: bóveda del paladar y plano de los labios
    d=smax(d,-ell(p,(0,-.082,.175),(.043,.040,.165)),.007); d=smax(d,np.where(z>.03,-.0775-y-.006*np.sin(z*40+.6),-.19-y),.008)
    d=d+(noi(p,60)-.5)*.0012
    return d
def espiral(q): a=1.9-q*5.6; R=.150-q*.078; return np.stack([.098+.135*q**.8+.034*q,.048+np.sin(a)*R,-.03-np.cos(a)*R],-1)
def cuerno(P):
    p=ab(P); sh=p.shape[:-1]; f=p.reshape(-1,3); Q=np.linspace(0,1,120); C=espiral(Q); best=np.full(len(f),9.); bq=np.zeros(len(f)); ba=np.zeros(len(f))
    for i in range(119):
        a,b=C[i],C[i+1]; d=b-a; t=np.clip(((f-a)@d)/(d@d),0,1); e=f-a-t[:,None]*d; r=np.linalg.norm(e,axis=1); q=(Q[i]+t/119); rad=.052*(1-q)**.72*(1-.0*q)+.0025; v=r-rad; m=v<best; best[m]=v[m]; bq[m]=q[m]; ba[m]=np.arctan2(e[m]@np.array([1.,0,0]),e[m]@np.cross(d/np.linalg.norm(d),[1,0,0]))
    s=(bq**.85)*26+noi(f,20)*.35; rg=(s-np.floor(s)); ring=np.where(rg<.22,rg/.22,1-(rg-.22)/.78)
    d=best-.0052*ring*(1-bq*.6)+.0035+np.abs(np.cos(ba*1.5))*.003*(1-bq)+(noi(f*np.array([1,1,1]),90)-.5)*.0014
    base=cone(f,(.05,.075,-.045),(.104,.172,.0),.056,.05); d=smin(d,base,.012); return d.reshape(sh)
def dientes(P,sup=True):
    p=ab(P); d=np.full(p.shape[:-1],9.)
    if sup: L=[(.0085,.343,.020,.0075),(.0235,.336,.024,.0082),(.036,.312,.072,.0135),(.0445,.274,.026,.0095),(.0485,.246,.030,.0105),(.0515,.214,.034,.0118),(.053,.178,.032,.0125),(.0535,.142,.026,.012)]; y0,sg=-.058,-1
    else: L=[(.0075,.266,.018,.0068),(.0195,.262,.022,.0075),(.031,.246,.060,.0125),(.036,.212,.022,.009),(.0395,.184,.026,.010),(.0425,.154,.028,.011),(.0445,.12,.026,.0115)]; y0,sg=-.030,1
    for tx,tz,l,r in L:
        big=l>.05; m=(tx*1.0,y0+sg*l*.45,tz+(.004 if big else .002)); e=(tx*(.97 if sup else 1.03),y0+sg*l,tz-(.010 if big else .001)); d=np.minimum(d,smin(cone(p,(tx,y0-sg*.012,tz),m,r*.92,r*.80),cone(p,m,e,r*.80,.0012),.004))
    return d
def ojo(P): p=ab(P); return np.linalg.norm(p-np.array(EYE),axis=-1)-ER
def mandibula(P):
    p=ab(P); x,y,z=p[...,0],p[...,1],p[...,2]
    d=cone(p,(.062,-.022,-.005),(.030,-.044,.258),.036,.022); d=smin(d,cone(p,(0,-.058,.09),(0,-.052,.262),.046,.030),.03); d=smin(d,cone(p,(.066,.0,-.02),(.07,.045,-.015),.026,.02),.03)
    d=smax(d,-ell(p,(0,-.006,.135),(.034,.034,.135)),.008); d=smax(d,np.where(z>.035,y+.012+.004*np.sin(z*46),y-.06),.008); d=smin(d,ell(p,(0,-.078,.252),(.018,.016,.016)),.02); return d+(noi(p,60)-.5)*.0012
def lengua(P):
    p=ab(P); d=smin(ell(p,(0,-.036,.11),(.030,.017,.125)),ell(p,(0,-.022,.19),(.026,.0115,.055)),.02); return smax(d,-cone(p,(0,-.012,.05),(0,-.008,.24),.003,.003),.008)+(noi(p,160)-.5)*.0016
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
O=[-.30,-.23,-.26]; HI=[.30,.29,.40]
def construye():
    todo=lambda P:np.minimum.reduce([cabeza(P),cuerno(P),dientes(P)]); P_=[]
    def add(V,N,F,C,fur,mt,full,part): k=ao(full,V.astype(float),N); P_.append((V,N,F,np.clip(C,0,1),fur,np.broadcast_to(mt,len(V)).astype(float),k,part))
    V,N,F=malla(cabeza,O,HI,.0036,62000); x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]; n1=noi(V,14)[:,None]; n2=noi(V,55)[:,None]
    pelo=np.array([.115,.088,.070]); morro=np.array([.24,.185,.15]); C=pelo*(.65+.7*n1); mz=(ss(.13,.24,z)*ss(-.09,-.02,y+.02))[:,None]; C=C*(1-mz)+morro*(.6+.55*n1)*mz
    ey=np.hypot(x-EYE[0],y-EYE[1]); k=((1-ss(.022,.05,ey))*(z>.07))[:,None]; C=C*(1-k)+np.array([.045,.030,.028])*k
    nose=(ss(.332,.345,z)*ss(-.018,-.008,y))[:,None]; C=C*(1-nose)+np.array([.022,.018,.018])*nose
    inn=(ss(-.35,-.75,N[:,1])*(z>.02)*(y<-.03)*(x<.055)); enc=np.maximum(inn,(1-ss(.0,.006,np.abs(y+.072)-.004))*(z>.05)*.8)[:,None]; rug=(.5+.5*np.sin(z*300))[:,None]; C=C*(1-enc)+(np.array([.33,.085,.085])*(.65+.35*rug)*(.7+.5*n2))*enc
    lab=((1-ss(.004,.012,np.abs(y+.068)))*(z>.04)*(N[:,1]>-.5))[:,None]; C=C*(1-lab)+np.array([.05,.03,.032])*lab
    # cicatrices propias: dos surcos pálidos que cruzan el morro
    for s,o in ((1,0),(1,.022)): l=np.abs((V[:,0]-.01)*.8+(z-.235-o)*.6)/1.; m=((1-ss(.0009,.0026,l))*(y>-.03)*(z>.15)*(z<.33))[:,None]; C=C*(1-m)+np.array([.50,.33,.28])*m
    fur=np.clip(ss(.13,.02,z)*1.0+ss(.05,.09,y)*ss(.17,.1,z)*.5+ss(.03,.08,x)*ss(.20,.10,z)*.45,0,1)*(1-ss(.045,.030,ey)*(z>.06))*(1-inn)*np.where(y<-.17,.3,1); fur=np.maximum(fur,.16*(z>.1)*(1-nose[:,0])*(1-enc[:,0])*(1-lab[:,0])*(ey>.04)); fur*=ss(0,.012,cuerno(V.astype(float)))
    mt=np.maximum.reduce([nose[:,0],enc[:,0],lab[:,0]*.8,k[:,0]*.35]); add(V,N,F,C,fur,mt,todo,0)
    V,N,F=malla(cuerno,O,HI,.0036,40000); n1=noi(V,26)[:,None]; n2=noi(V*np.array([1,1,1]),110)[:,None]; hue=np.array([.40,.31,.21])*(.55+.7*n1)*(.75+.5*n2); add(V,N,F,hue,np.zeros(len(V)),2.,todo,0)
    V,N,F=malla(dientes,[-.08,-.15,.10],[.08,-.03,.37],.0022,9000); g=ss(-.062,-.10,V[:,1])[:,None]; add(V,N,F,np.array([.50,.34,.18])*(1-g)+np.array([.86,.78,.62])*g,np.zeros(len(V)),1.,todo,0)
    V,N,F=malla(ojo,[-.1,.02,.08],[.1,.08,.145],.003,4000); q=np.abs(V[:,0])-EYE[0]; m=np.stack([q,V[:,1]-EYE[1],V[:,2]-EYE[2]],-1)/ER; add(V,N,F,m*.5+.5,np.zeros(len(V)),4.,lambda P:np.minimum(cabeza(P),9),0)
    jt=lambda P:np.minimum.reduce([mandibula(P),dientes(P,False),lengua(P)]); L0,L1=[-.13,-.13,-.07],[.13,.09,.31]
    V,N,F=malla(mandibula,L0,L1,.0034,22000); x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]; n1=noi(V,16)[:,None]; C=np.array([.17,.13,.105])*(.6+.7*n1); inn=(ss(.3,.7,N[:,1])*(z>.0)*(y>-.06)); inn=np.maximum(inn,(y>-.024)*(x<.05)*(z>.03)*1.)[:,None]; C=C*(1-inn)+np.array([.32,.085,.085])*(.7+.5*n1)*inn; fur=np.clip(.2+ss(-.05,-.09,y)*.7+ss(.10,.0,z)*.6,0,1)*(1-inn[:,0]); add(V,N,F,C,fur,inn[:,0],jt,1)
    V,N,F=malla(lambda P:dientes(P,False),[-.07,-.06,.09],[.07,.05,.29],.0022,8000); g=ss(-.026,.005,V[:,1])[:,None]; add(V,N,F,np.array([.50,.34,.18])*(1-g)+np.array([.86,.78,.62])*g,np.zeros(len(V)),1.,jt,1)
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
