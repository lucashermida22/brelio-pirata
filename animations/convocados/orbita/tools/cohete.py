# El cohete, la caja de herramientas, el rollo y las tuercas de la escena 8 → GLB. Metros, Y arriba, origen = origen de la escena.
from modelo import *
EJE=np.array([-1.55,0,-.1]);RA=.8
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
# por dentro: un depósito forrado de papel dorado, en un eje de acero. Es lo que queda a la vista al desarmarse, y encaja con el kebab de la escena siguiente
CORTES=[(-32,128),(128,232),(232,328)]   # grados de las tres planchas del cuerpo; la primera es la que se ve
for y0,y1 in((-.70,1.10),): torno(AC,[(.782,y1),(.782,y0)],EJE,160,esc=.4)
for t in(128,232,328): F=marco(t);[caja(AC,(.012,1.84,.034),cil(t+s*.45,.205,.786),.002,F) for s in(1,-1)]
torno(AC,[(.0,1.125),(.79,1.125)],EJE,120,esc=.4);torno(NE,[(.79,-.72),(.0,-.72)],EJE,120)
De=Nodo('Deposito',[float(EJE[0]),.2,float(EJE[2])]);N.append(De)
def lonchas(P,th,y): P=arruga(P,th,y);e=nor(P*[1,0,1]);return P+e*(.010*np.sin(y[:,None]*46+1.6*np.sin(th*3+y[:,None]*5))+.007*np.sin(y[:,None]*83+th*2))[...,None]
torno_s(De['oro'],suave([(.05,-.79),(.30,-.775),(.375,-.70),(.41,-.45),(.455,0),(.49,.42),(.485,.64),(.42,.735),(.05,.76)],16),(0,0,0),260,esc=.45,f=lonchas)
torno(De['acero'],[(0,-.95),(.032,-.95),(.032,.93),(0,.93)],(0,0,0),30,esc=.3);[torno_s(De['acero'],suave([(.0,y-.03),(.13,y-.025),(.14,y),(.13,y+.025),(0,y+.03)],5),(0,0,0),48,esc=.3) for y in(-.80,.775)]
def reparte(co):
    "cada trozo suelto del cohete se va con su parte: Morro, Cuerpo1 a 3 o Cola"
    from scipy.sparse import coo_matrix as cm;from scipy.sparse.csgraph import connected_components as cc
    par={k:Nodo(k) for k in('Morro','Cuerpo1','Cuerpo2','Cuerpo3','Cola')}
    def plancha(c): t=np.degrees(np.arctan2(c[:,2]-EJE[2],c[:,0]-EJE[0]));return np.select([(t-a)%360<b-a for a,b in CORTES],[1,2,3],1)
    for k,m in co.items():
        p,n,u,i=(np.concatenate(x) for x in(m.p,m.n,m.u,m.i));t=i.reshape(-1,3);q=len(p);l=cc(cm((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(q,q)),False)[1]
        c=p[t].mean(1);cu=np.maximum(np.bincount(l),1);g=np.stack([np.bincount(l,p[:,e]) for e in range(3)],1)/cu[:,None];lo=np.full(len(cu),9.);hi=-lo;np.minimum.at(lo,l,p[:,0]);np.maximum.at(hi,l,p[:,0]);ancho=(hi-lo)[l[t[:,0]]]
        G=g[l[t[:,0]]];w=np.where(G[:,1]>1.12,0,np.where(G[:,1]<-.715,4,plancha(np.where((ancho>1.2)[:,None],c,G))))
        for z,d in enumerate(par.values()):
            f=t[w==z]
            if len(f): v,j=np.unique(f,return_inverse=True);d[k].pon(p[v],n[v],u[v],j)
    return list(par.values())
N[:1]=reparte(co)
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

MAT={'casco':dict(t='casco',n=1),'acero':dict(t='acero',n=.7),'acero-azul':dict(c=[.05,.12,.30],r=.42,m=.15),'cinta':dict(t='cinta',n=1,d=1),'cinta-texto':dict(t='cinta-texto',nt='cinta',n=.7),'oro':dict(t='oro',n=1),
 'negro':dict(c=[.02,.02,.022],r=.6,m=0),'rojo':dict(c=[.5,.03,.02],r=.4,m=0),'vidrio':dict(c=[.012,.016,.022],r=.05,m=0),'foco':dict(c=[1,1,1],e=[1,.96,.88],r=.4,m=0),'carton':dict(c=[.35,.23,.13],r=.85,m=0),'cinta-canto':dict(c=[.30,.30,.32],r=.6,m=.1)}
glb(sys.argv[1],N,MAT)
