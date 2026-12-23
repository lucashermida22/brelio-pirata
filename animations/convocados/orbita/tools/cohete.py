# El cohete, la caja de herramientas, el rollo y las tuercas de la escena 8 → GLB. Metros, Y arriba, origen = origen de la escena.
import numpy as np,json,struct,sys
from PIL import Image
R=np.random.default_rng(3);pi=np.pi;EJE=np.array([-1.55,0,-.1]);RA=.8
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
def cil(th,y,r=RA): th=np.radians(th);return np.array([r*np.cos(th),y,r*np.sin(th)])+EJE
def marco(th): t=np.radians(th);n=np.array([np.cos(t),0,np.sin(t)]);return np.stack([np.array([np.sin(t),0,-np.cos(t)]),np.array([0,1.,0]),n],1)  # columnas: derecha visto desde fuera, arriba, fuera
def tira(m,th,y,largo,ang=0,ancho=.05,cap=0,ruge=1.,txt=False,sup=None,k=0,suelta=0):
    "cinta pegada al cilindro (o a sup(x,y) → punto, normal), con puntas rasgadas y arrugas"
    na=max(8,int(largo/.006));nb=9;a=np.linspace(-.5,.5,na);b=np.linspace(-.5,.5,nb);rg=np.random.default_rng(int(abs(th*77+y*991+largo*313+ang*7+k*13)))
    f0,f1=rg.normal(0,.0035,nb),rg.normal(0,.0035,nb);X=np.empty((na,nb));
    for j in range(nb): X[:,j]=np.linspace(-largo/2+f0[j]-.004*(j%2),largo/2+f1[j]+.004*(j%2),na)
    Y=np.broadcast_to(b*ancho,(na,nb))+0;w=np.zeros((na,nb))
    for _ in range(int(3+largo*26*ruge)): x0,d,am,an=rg.uniform(-.5,.5)*largo,rg.uniform(.002,.007),rg.uniform(.0006,.0032)*ruge,rg.normal(0,.55);w+=am*np.exp(-(((X-x0)+Y*np.tan(an))/d)**2)*(.35+.65*np.clip(np.sin(b*3+rg.uniform(0,6)),0,1))
    esq=np.maximum(0,(np.abs(X)/largo*2-.8)/.2)*np.maximum(0,(b/.5))*rg.uniform(0,.007);h=.0014+cap*.0011+w+esq
    if suelta: q=np.clip((X/largo+.5-(1-suelta))/suelta,0,1);h=h+q**2*largo*suelta*.55
    c,s=np.cos(np.radians(ang)),np.sin(np.radians(ang));x=X*c-Y*s;yy=X*s+Y*c
    if sup is None: t=np.radians(th)-x/RA;n=np.stack([np.cos(t),np.zeros_like(t),np.sin(t)],-1);P=n*(RA+h)[...,None]+EJE;P[...,1]=y+yy
    else: P,n=sup(x,yy);P=P+n*h[...,None]
    G=(X/ancho/4+rg.uniform(0,1)) if not txt else X/largo+.5
    rejilla(m,P,np.stack([G,.5-Y/ancho*(1 if txt else .98)],-1),doble=bool(suelta))

vC=lambda y:(2.3-y)/3.8
N=[];co=Nodo('Cohete');N.append(co);C,AC,CI,OR,NE,VI=co['casco'],co['acero'],co['cinta'],co['oro'],co['negro'],co['vidrio']
# cuerpo, morro y falda. Hueco de la chapa suelta: se pinta como placa oscura encima
torno(C,[(.8,-.74),(.8,1.15)],EJE,160,uv=vC);torno_s(C,suave([(.8,1.15),(.775,1.35),(.69,1.62),(.53,1.88),(.31,2.1),(.05,2.22)],8),EJE,160,uv=vC)
torno_s(AC,suave([(.05,2.21),(.05,2.26),(.03,2.3),(.012,2.34),(.012,2.62),(.0,2.63)],4),EJE,24,esc=.3)
for y,h in((1.13,.05),(.79,.035),(-.44,.03),(-.74,.06)): torno(AC,[(.8,y-h/2-.012),(.816,y-h/2),(.816,y+h/2),(.8,y+h/2+.012)],EJE,160,esc=.4)
for y in(1.13,-.74):
    for t in np.arange(0,360,9): hexa(AC,.011,.012,cil(t,y,.822),haciaY(cil(t,0,1)-EJE))
def arruga(P,th,y):
    p=np.zeros(P.shape[:2]);rg=np.random.default_rng(5)
    for _ in range(70): k,f,a=rg.integers(3,40),rg.uniform(4,40),rg.uniform(0,6.28);p+=np.abs(np.sin(th*k/2+y[:,None]*f+a))/k**.55
    p=(p-p.mean())/p.std()*.007;e=nor(P*[1,0,1]);return P+e*p[...,None]*np.clip(np.minimum(y-y.min(),y.max()-y)/.04,0,1)[:,None,None]
torno_s(OR,[(.775,y) for y in np.linspace(-1.22,-.765,40)],EJE,300,esc=.45,f=arruga)
torno(AC,[(.60,-1.38),(.79,-1.30),(.79,-1.21),(.76,-1.21)],EJE,120,esc=.4);torno(NE,[(0,-1.36),(.62,-1.36)][::-1],EJE,60)
torno_s(AC,suave([(.52,-2.05),(.47,-1.9),(.36,-1.65),(.22,-1.46),(.2,-1.36)],6),EJE,90,esc=.4);torno_s(NE,suave([(.19,-1.38),(.21,-1.46),(.345,-1.65),(.455,-1.9),(.505,-2.05)],6),EJE,90)
torno(AC,[(.505,-2.05),(.52,-2.05)][::-1],EJE,90)
for y in(-1.55,-1.72,-1.88): r=np.interp(y,[-2.05,-1.9,-1.65,-1.46],[.52,.47,.36,.22]);th=np.linspace(0,2*pi,61);tubo(AC,np.stack([r*np.cos(th),np.full(61,y),r*np.sin(th)],-1)+EJE,.012,8,tapas=False)
# aletas: chapa gruesa con canto; la de delante a la derecha queda en cuadro
for q,t in enumerate((52,142,232,322)):
    F=marco(t);pf=np.array([(.79,-.52),(1.02,-.86),(1.32,-1.36),(1.30,-1.62),(1.17,-1.62),(.79,-1.28)])  # radio, y
    for s in(1,-1):
        P=np.array([[*(F[:,2]*r+F[:,0]*s*(.016 if 0<k<5 else .02))[[0]],y,(F[:,2]*r+F[:,0]*s*.016)[2]] for k,(r,y) in enumerate(pf)])+EJE
        i=np.array([[0,k,k+1] for k in range(1,5)]);i=i if s<0 else i[:,::-1];nn=np.cross(P[i[0][1]]-P[i[0][0]],P[i[0][2]]-P[i[0][0]]);
        if nn@F[:,0]*s<0: i=i[:,::-1]
        C.pon(P,np.tile(F[:,0]*s,(6,1)),[[.115+(r-.79)*.2+q*.25,vC(1.0+(y+1.62)*.3)] for r,y in pf],i)
    tubo(AC,[F[:,2]*r+[0,y,0]+EJE for r,y in np.concatenate([np.linspace(pf[k],pf[k+1],8,endpoint=False) for k in range(4)]+[pf[4:5]])],.019,10)
    for k in range(6): a=pf[0]*(1-k/5)+pf[5]*(k/5);[hexa(AC,.009,.012,F[:,2]*(a[0]+.05)+[0,a[1]-.03,0]+EJE+F[:,0]*s*.02,haciaY(F[:,0]*s)) for s in(1,-1)]
# ojo de buey
F=marco(66);c=cil(66,.42);A=np.stack([F[:,0],F[:,2],-F[:,1]],1)
torno_s(AC,suave([(.185,-.03),(.187,.02),(.178,.036),(.158,.038),(.147,.03),(.140,.01),(.138,-.02)],5),c,72,esc=.3,M3=A);torno_s(NE,[(.0,-.035),(.139,-.02)][::-1],c,60,M3=A)
torno_s(VI,suave([(.140,.006),(.10,.016),(.05,.021),(.001,.022)],4),c,60,M3=A)
for t in np.arange(0,2*pi,2*pi/12): hexa(AC,.0095,.014,c+A@np.array([.168*np.cos(t),.042,.168*np.sin(t)]),A)
# asidero del pie: barra paralela a Z en (-0,68 -0,95 0,05), y dos asideros más
def asa(p,q,al,n0,r=.0125):
    p,q,n0=map(np.array,(p,q,n0));tubo(AC,curva([p,p+n0*al*.6,p+n0*al+(q-p)*.08,(p+q)/2+n0*al,q+n0*al-(q-p)*.08,q+n0*al*.6,q],40),r,12)
    for k in(p,q): torno(AC,[(.0,-.004),(.03,-.004),(.03,.006),(.024,.010),(0,.010)],k,20,esc=.2,M3=haciaY(n0))
tubo(AC,[[-.68,-.95,z] for z in np.linspace(-.17,.27,20)],.014,14)
for z in(-.13,.23):
    b=np.array([EJE[0]+np.sqrt(.775**2-(z+.1)**2),-.95,z]);tubo(AC,curva([b,b*[.5,1,1]+[-.34,0,0],[-.68,-.95,z]],8),.011,10);torno(AC,[(0,-.004),(.028,-.004),(.028,.008),(0,.008)],b,20,M3=haciaY([1,0,.2]))
asa(cil(38,.60),cil(38,.94),.055,cil(38,0,1)-EJE);asa(cil(100,-.32),cil(100,.0),.055,cil(100,0,1)-EJE)
# tuberías y cables
for t,r in((112,.02),(116,.013)): tubo(AC,[cil(t,y,.83) for y in np.linspace(-.72,1.1,30)],r,12);[caja(AC,(.10,.022,.03),cil(114,y,.822),.004,marco(114)) for y in(-.6,-.2,.2,.6,1.)]
tubo(NE,curva([cil(24,.33,.79),cil(27,.42,.86),cil(33,.47,.845),cil(41,.45,.825),cil(47,.56,.82),cil(46,.7,.82),cil(40,.80,.83)],60),.007,8)
tubo(co['rojo'],curva([cil(22,.33,.79),cil(24,.45,.88),cil(30,.52,.86),cil(39,.49,.83),cil(45,.6,.82),cil(44,.72,.82),cil(39,.80,.83)],60),.005,8)
# hueco bajo la chapa: marco, fondo negro y tripas
Fh=marco(20);ch=cil(20,.14)
P=np.array([[np.radians(20)-x/RA,y] for x in np.linspace(-.13,.13,9) for y in(-.01,.29)]).reshape(9,2,2);G=np.stack([.8015*np.cos(P[...,0]),P[...,1],.8015*np.sin(P[...,0])],-1)+EJE;rejilla(NE,G,np.zeros((9,2,2)))
for k in range(7): x=-.10+k*.033;tubo([co['rojo'],NE,co['oro'],AC][k%4],curva([cil(20-np.degrees(x/RA),.0,.803),cil(20-np.degrees((x+.02*(-1)**k)/RA),.09,.812+.004*k),cil(20-np.degrees((x-.02)/RA),.19,.816),cil(20-np.degrees(x/RA),.285,.803)],16),.006,8)
# propulsores de giro y antena
for t in(58,238):
    F=marco(t);caja(AC,(.17,.12,.10),cil(t,.955,.84),.012,F)
    for dx,dy in((1,0),(-1,0),(0,1)): d=F@np.array([dx,dy,0.]);torno_s(AC,suave([(.012,0),(.016,.02),(.03,.055)],4),cil(t,.955,.86)+d*np.array([.085 if dx else .06]*3),20,esc=.2,M3=haciaY(d));torno_s(NE,suave([(.029,.054),(.014,.02),(.0,.004)],4),cil(t,.955,.86)+d*(.085 if dx else .06),20,M3=haciaY(d))
# foco de obra sujeto con cinta: la luz sale de (-0,72 0,98 0,86) hacia Lucas
tubo(AC,curva([cil(52,.86),cil(52,.93,.95),[-.86,.99,.80]],16),.012,10);L=np.array([-.80,.985,.84]);d=nor(np.array([.15,.1,.1])-L);A=haciaY(d)
torno_s(AC,suave([(.0,-.10),(.035,-.095),(.05,-.05),(.075,.0),(.08,.03)],5),L,32,esc=.2,M3=A);torno(co['foco'],[(.076,.024),(.0,.024)],L,32,M3=A)
# cinta: parches con sentido (cada uno tapa algo) y de más
def cruz(t,y,l=.24,a=20,n=5,k=0): [tira(CI,t+R.uniform(-1.5,1.5),y+(j-(n-1)/2)*.042+R.uniform(-.008,.008),l*R.uniform(.8,1.2),a+R.uniform(-7,7),cap=j,k=k+j) for j in range(n)]
cruz(84,-.17,.40,4,6);cruz(80,-.17,.34,82,4,20);cruz(49,.22,.20,-38,3,30);cruz(50,.23,.22,50,2,40);cruz(97,.60,.30,12,4,50);tira(CI,72,.60,.42,-8,k=61);tira(CI,60,.245,.30,14,k=62)
cruz(33,-.30,.26,8,4,70);tira(CI,36,-.29,.3,75,cap=4,k=75);cruz(58,-.62,.22,-12,2,80);cruz(108,.18,.26,-6,5,90)
[tira(CI,52,.90+q*.03,.18,8*q,cap=q+1,k=100+q) for q in range(3)];tira(CI,24,.80,.34,3,k=111);tira(CI,70,.235,.16,-4,cap=2,k=113,suelta=.35)
tira(co['cinta-texto'],64,-.36,.36,-5,.075,cap=5,txt=True,ruge=.45)
F=marco(52)
for q in range(4): # vendaje de la aleta
    y=-.98-q*.045;r0,r1=.80,np.interp(-y,[.86,1.36],[1.02,1.32])+.018
    for s in(1,-1): tira(CI,0,0,r1-r0,-8,cap=q,k=130+q+s,sup=lambda x,yy,s=s,y=y,r0=r0,r1=r1:((F[:,2]*((r0+r1)/2+x)[...,None]+F[:,0]*s*.019+EJE)+np.stack([0*yy,y+yy,0*yy],-1),np.broadcast_to(F[:,0]*s,x.shape+(3,))))
# la chapa que salta: origen en su centro
cp=cil(20,.14,.808);Ch=Nodo('Chapa',cp.tolist());N.append(Ch);x=np.linspace(-.155,.155,16);yy=np.linspace(-.165,.165,14);X,Y=np.meshgrid(x,yy,indexing='ij')
def sup(x,y,r=.808): t=np.radians(20)-x/RA;n=np.stack([np.cos(t),0*t,np.sin(t)],-1);p=n*r;p[...,1]=y+.14;return p+EJE-cp,n
for r,s in((.8095,1),(.8065,-1)):
    P,n=sup(X,Y,r);U=np.stack([.62-X/5.03,vC(1.0+Y)],-1);rejilla(Ch['casco'],P if s>0 else P[:,::-1],U if s>0 else U[:,::-1],n*s if s>0 else -n[:,::-1])
b=[(-.155,q) for q in yy]+[(q,.165) for q in x]+[(.155,q) for q in yy[::-1]]+[(q,-.165) for q in x[::-1]];tubo(Ch['acero'],sup(np.array(b)[:,0],np.array(b)[:,1])[0],.0028,6,tapas=False)
s2=lambda x,y:sup(x,y,.810)
for q,(px,py,l,a) in enumerate([(-.09,.10,.22,42),(.10,.11,.20,-40),(-.10,-.11,.2,-44),(.09,-.11,.22,38),(0,.02,.36,3),(.0,-.025,.34,-6)]): tira(Ch['cinta'],0,0,l,a,cap=q%3,k=200+q,sup=lambda x,y,px=px,py=py:s2(x+px,y+py),suelta=.25 if q in(1,3) else 0)
# rollo: eje X, centro en el origen, 11 cm
Ro=Nodo('Rollo');N.append(Ro);A=haciaY([1,0,0]);torno(Ro['cinta-canto'],[(.040,-.024),(.055,-.024)][::-1],(0,0,0),64,esc=.05,M3=A);torno(Ro['cinta-canto'],[(.055,.024),(.040,.024)],(0,0,0),64,esc=.05,M3=A)
torno(Ro['cinta'],[(.055,-.024),(.055,.024)],(0,0,0),64,esc=.2,M3=A);torno(Ro['carton'],[(.0375,.0245),(.0375,-.0245)],(0,0,0),48,esc=.1,M3=A);[torno(Ro['carton'],[(.0375,s*.0245),(.0405,s*.0245)][::-s],(0,0,0),48,esc=.1,M3=A) for s in(1,-1)]
# caja de herramientas, abierta y flotando
Ca=Nodo('Caja',[-1.22,-.72,1.05]);N.append(Ca);a=Ca['acero-azul'];w,h,l,e=.40,.17,.20,.006
caja(a,(w,e,l),(0,-h/2,0),.002);[caja(a,(w,h,e),(0,0,s*l/2),.002) for s in(1,-1)];[caja(a,(e,h,l),(s*w/2,0,0),.002) for s in(1,-1)]
T=rot([1,0,0],-1.95);[caja(a,t,np.array([0,h/2,-l/2])+T@np.array(c),.002,T) for t,c in(((w,e,l),(0,.03,l/2)),((w,.03,e),(0,.015,0)),((w,.03,e),(0,.015,l)))]
[caja(Ca['acero'],(.05,.05,.01),(x,.03,l/2+.006),.003) for x in(-.11,.11)];tubo(Ca['negro'],curva([(-.06,-.02,l/2+.004),(-.055,-.02,l/2+.035),(0,-.02,l/2+.04),(.055,-.02,l/2+.035),(.06,-.02,l/2+.004)],20),.006,8)
def llave(nd,M3,c,l=.24): caja(nd['acero'],(.022,l,.007),c,.003,M3);[torno(nd['acero'],[(.013,-.005),(.025,-.005),(.025,.005),(.013,.005),(.013,-.005)],np.array(c)+M3@np.array([0,s*l/2,0]),24,esc=.12,M3=M3@haciaY([0,0,1])) for s in(1,-1)]
def destor(nd,M3,c,mat): torno_s(nd[mat],suave([(0,-.05),(.013,-.048),(.016,-.02),(.012,.03),(.015,.05),(.006,.058)],4),c,20,M3=M3);torno(nd['acero'],[(.0035,.055),(.0035,.17),(.001,.18)],c,10,M3=M3)
llave(Ca,rot([0,0,1],.5)@rot([1,0,0],.3),(-.09,.06,0));llave(Ca,rot([0,0,1],-.8),(.05,.03,.03),.2);destor(Ca,rot([0,0,1],.25)@rot([1,0,0],.2),(.12,.06,-.02),'rojo');destor(Ca,rot([0,0,1],-.35)@rot([1,0,0],-.25),(-.02,.07,.04),'negro')
torno(Ca['cinta'],[(.055,-.024),(.055,.024)],(-.14,-.02,.03),40,esc=.2,M3=haciaY([.3,1,.3]));torno(Ca['cinta-canto'],[(.055,.024),(.038,.024)],(-.14,-.02,.03),40,esc=.05,M3=haciaY([.3,1,.3]));torno(Ca['carton'],[(.038,.024),(.038,-.024)],(-.14,-.02,.03),40,esc=.1,M3=haciaY([.3,1,.3]))
# sueltos
for k in range(3):
    t=Nodo(f'Tuerca{k+1}');N.append(t);r,q=.017,.009
    th=np.linspace(0,2*pi,7);torno(t['acero'],[(q,-.007),(r*.93,-.007),(r,-.005),(r,.005),(r*.93,.007),(q,.007),(q,-.007)],(0,0,0),6,esc=.12)
for k in range(3): t=Nodo(f'Tornillo{k+1}');N.append(t);hexa(t['acero'],.012,.009,(0,.024,0));torno(t['acero'],[(0,-.026)]+[(.0062 if j%2 else .0052,-.024+j*.0025) for j in range(18)],(0,0,0),14,esc=.12)
t=Nodo('Llave');N.append(t);llave(t,np.eye(3),(0,0,0),.2)

# ---- a GLB
MAT={'casco':dict(t='casco',n=1),'acero':dict(t='acero',n=.7),'acero-azul':dict(c=[.05,.12,.30],r=.42,m=.15),'cinta':dict(t='cinta',n=1,d=1),'cinta-texto':dict(t='cinta-texto',nt='cinta',n=.7),'oro':dict(t='oro',n=1),
 'negro':dict(c=[.02,.02,.022],r=.6,m=0),'rojo':dict(c=[.5,.03,.02],r=.4,m=0),'vidrio':dict(c=[.012,.016,.022],r=.05,m=0),'foco':dict(c=[1,1,1],e=[1,.96,.88],r=.4,m=0),'carton':dict(c=[.35,.23,.13],r=.85,m=0),'cinta-canto':dict(c=[.30,.30,.32],r=.6,m=.1)}
def glb(sal,lado=None):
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
glb(sys.argv[1])
