# El puesto de la escena 9 → GLB: asador, mostrador, comida, pizarra, toldo y playa. Metros, Y arriba, suelo en 0, Jordi en el origen mirando a -Z.
from modelo import *
R=np.random.default_rng(21);N=[]
def nodo(n,p=(0,0,0)): x=Nodo(n,list(p));N.append(x);return x
pu=nodo('Puesto');IN,NE,AZ,BL=pu['inox'],pu['negro'],pu['azulejo'],pu['blanco'];OX,OZ=.42,-.60
# mostrador
caja(IN,(4.2,.035,1.06),(.3,.9025,-.81),.010,esc=1.);caja(IN,(4.2,.05,.012),(.3,.885,-.276),.005,esc=1.)
def pared(m,x0,x1,y0,y1,z,e=1.2): m.pon([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[[0,0,1]]*4,[[x0/e,-y0/e],[x1/e,-y0/e],[x1/e,-y1/e],[x0/e,-y1/e]],[0,1,2,0,2,3])
pared(AZ,-1.8,2.4,0,.88,-.30)
# pared del fondo con el hueco a la playa: x -0,95..2,3, y 1,08..2,16
z=-1.42;pared(AZ,-3,-.95,.9,3.2,z);pared(AZ,-.95,3.2,.9,1.08,z);pared(AZ,-.95,3.2,2.16,3.2,z);pared(AZ,2.3,3.2,1.08,2.16,z)
for c,t in(((.675,1.075,-1.48),(3.35,.035,.22)),((.675,2.165,-1.48),(3.35,.05,.16)),((-.955,1.62,-1.48),(.05,1.1,.16)),((2.305,1.62,-1.48),(.05,1.1,.16))): caja(BL,t,c,.006)
# toldo de rayas por fuera, con faldón
x=np.linspace(-1.3,2.8,60);t=np.linspace(0,1,14);X,T=np.meshgrid(x,t,indexing='ij');P=np.stack([X,2.30-.46*T-.03*np.sin(T*pi)*(1+.2*np.sin(X*9)),-1.5-.75*T],-1);rejilla(pu['lona'],P,np.stack([X*1.0,T],-1),doble=True)
P=np.stack([X,1.84-(.12+.022*np.cos(X*2*pi*4))*T,-2.25+.02*np.sin(X*11)*T],-1);rejilla(pu['lona'],P,np.stack([X*1.0,T],-1),doble=True)
# asador: base, plato, pantalla con quemadores, techo y motor
caja(IN,(.62,.05,.52),(OX,.945,-.72),.012);torno_s(IN,suave([(0,.972),(.23,.972),(.25,.978),(.262,1.0),(.268,1.002)],4),(OX,0,OZ),80,esc=.5)
caja(IN,(.56,.82,.05),(OX,1.38,-.955),.008,esc=.8)
for s in(1,-1): caja(IN,(.012,.82,.20),(OX+s*.30,1.38,-.875),.004,rot([0,1,0],-s*.42),esc=.8)
caja(IN,(.66,.045,.50),(OX,1.80,-.74),.012,esc=.8);caja(IN,(.16,.11,.16),(OX,1.875,-.62),.012);torno(IN,[(.0,.96),(.011,.96),(.011,1.80),(0,1.80)],(OX,0,OZ),16,esc=.3)
for k in range(3):
    y=1.13+k*.235;caja(NE,(.47,.205,.012),(OX,y,-.926),.004)
    pared(pu['brasa'],OX-.215,OX+.215,y-.085,y+.085,-.9185,.43)
    for q in np.linspace(-.2,.2,11): tubo(NE,[[OX+q,y-.09,-.912],[OX+q,y+.09,-.912]],.0022,6)
    for q in(-.045,0,.045): tubo(IN,[[OX-.225,y+q,-.909],[OX+.225,y+q,-.909]],.002,6)
for k in range(3): torno_s(NE,suave([(0,.028),(.016,.028),(.02,.02),(.02,0)][::-1],4),(OX-.2+k*.09,.945,-.455),24,M3=haciaY([0,0,1]))
# carne: gira sobre su eje. La carta va clavada
ca=nodo('Carne',(OX,0,OZ))
def forma(P,th,y):
    rg=np.random.default_rng(4);p=np.zeros(P.shape[:2]);Y=y[:,None]
    for _ in range(60): k,f,a,b=rg.integers(1,9),rg.uniform(3,30),rg.uniform(0,6.28),rg.uniform(0,6.28);p+=np.sin(th*k+a+np.sin(Y*f+b))/(k+1)
    p=p/p.std()*.0045
    for _ in range(20): t0,w=rg.uniform(0,6.28),rg.uniform(.12,.3);p-=.0075*np.exp(-((np.angle(np.exp(1j*(th-t0))))/w)**2)*np.clip(np.sin((Y-1.0)*rg.uniform(3,7)+rg.uniform(0,6)),0,1)
    p+=.0035*np.abs(np.sin(Y*118+1.2*np.sin(th*3)+.8*np.sin(th*7+2)))   # capas
    e=nor(P*[1,0,1]);return P+e*p[...,None]*(np.hypot(P[...,0],P[...,2])>.05)[...,None]
y=np.linspace(1.0,1.6,230);torno_s(ca['carne'],np.concatenate([[(.012,.998),(.10,.998)],np.stack([.148+.026*np.sin((y-1.0)/.6*2.0)+.004,y],-1),[(.12,1.612),(.06,1.622),(.012,1.624)]]),(0,0,0),420,uv=lambda q:(1.62-q)/.63,f=forma)
torno_s(ca['tomate'],suave([(0,1.60),(.04,1.605),(.062,1.635),(.055,1.67),(.02,1.685),(.011,1.68)],6),(0,0,0),40);torno_s(ca['pimiento'],suave([(.0,1.672),(.025,1.676),(.037,1.70),(.03,1.73),(.011,1.742)],6),(0,0,0),30)
# comida en cubetas de acero
def cubeta(x,z,w,l,h=.075):
    y0=.92;caja(IN,(w,.006,l),(x,y0+.012,z),.002)
    for s in(1,-1): caja(IN,(w,h,.006),(x,y0+h/2,z+s*l/2),.002);caja(IN,(.006,h,l),(x+s*w/2,y0+h/2,z),.002);caja(IN,(w+.024,.004,.016),(x,y0+h,z+s*(l/2+.004)),.0015);caja(IN,(.016,.004,l+.024),(x+s*(w/2+.004),y0+h,z),.0015)
def hebras(m,x,z,w,l,n,la,an,h=.03,riz=1.):
    for _ in range(n):
        c=np.array([x+R.uniform(-.5,.5)*(w-.05),0,z+R.uniform(-.5,.5)*(l-.05)]);c[1]=.965+h*(1-(2*(c[0]-x)/w)**2*.7-(2*(c[2]-z)/l)**2*.7)+R.uniform(-.012,.014);t=np.linspace(-.5,.5,7);k=R.uniform(.5,2.4)*riz
        L=la*R.uniform(.6,1.2);q=np.stack([np.sin(t*k)/k*L,(1-np.cos(t*k))/k*L*.6*R.choice([-1,1])+R.normal(0,.12)*t*L,t*0],-1);A=rot([0,1,0],R.uniform(0,6.28))@rot([1,0,0],R.normal(0,.5));wv=np.stack([0*t,np.sin(t*9+R.uniform(0,6))*.0022,np.full(7,an/2)],-1)
        P=np.stack([(q+wv)@A.T+c,(q-wv*[1,1,1]+[0,.001,0])@A.T+c],1);rejilla(m,P,np.zeros((7,2,2))+.5,doble=True)
cubeta(1.00,-.52,.20,.30);hebras(pu['lechuga'],1.0,-.52,.2,.3,420,.055,.012);cubeta(1.24,-.52,.20,.30);hebras(pu['lombarda'],1.24,-.52,.2,.3,480,.05,.004,riz=1.6);cubeta(1.48,-.52,.2,.3)
for _ in range(150): caja(pu['tomate'],R.uniform(.010,.018,3),(1.48+R.uniform(-.08,.08),.955+R.uniform(0,.045),-.52+R.uniform(-.12,.12)),.003,rot(R.normal(size=3),R.uniform(0,3)),k=2)
cubeta(1.05,-.86,.22,.26)
for _ in range(60): r=R.uniform(.013,.03);c=np.array([1.05+R.uniform(-.08,.08),.96+R.uniform(0,.045),-.86+R.uniform(-.1,.1)]);A=rot(R.normal(size=3),R.uniform(0,1.3));th=np.linspace(0,2*pi,22);tubo(pu['cebolla'],np.stack([r*np.cos(th),.002*np.sin(3*th),r*np.sin(th)],-1)@A.T+c,.0026,6,tapas=False)
# botes de salsa
for x,z,m in((.79,-.80,'rojo'),(.865,-.86,'crema'),(.80,-.93,'verde')): torno_s(pu[m],suave([(0,.921),(.026,.921),(.031,.93),(.031,1.04),(.03,1.06),(.022,1.072)],5),(x,0,z),32);torno_s(pu[m],suave([(.024,1.07),(.023,1.085),(.011,1.093),(.006,1.125),(.003,1.14),(0,1.141)],5),(x,0,z),24)
# pila de panes
for k in range(7): torno_s(pu['pan'],suave([(0,0),(.07,0),(.088,.006),(.088,.011),(.07,.017),(0,.019)],4),(1.42+R.uniform(-.008,.008),.921+k*.0165,-.93+R.uniform(-.008,.008)),40,f=lambda P,th,y:P+np.stack([0*P[...,0],.003*np.sin(th*3+P[...,0]*40)*np.ones_like(P[...,0]),0*P[...,0]],-1))
# pizarra colgada del hueco, a la derecha
A=rot([0,1,0],-.16)@rot([1,0,0],-.05);c=np.array([1.20,1.54,-1.30]);w,h=.42,.56
P=np.array([[-w/2,-h/2,.008],[w/2,-h/2,.008],[w/2,h/2,.008],[-w/2,h/2,.008]])@A.T+c;pu['pizarra'].pon(P,np.tile(A@np.array([0,0,1.]),(4,1)),[[0,1],[1,1],[1,0],[0,0]],[0,1,2,0,2,3])
for t,o in(((w+.05,.03,.022),(0,h/2+.01,0)),((w+.05,.03,.022),(0,-h/2-.01,0)),((.03,h+.05,.022),(w/2+.01,0,0)),((.03,h+.05,.022),(-w/2-.01,0,0))): caja(pu['madera'],t,c+A@np.array(o),.004,A)
for s in(1,-1): tubo(NE,[c+A@np.array([s*.16,h/2+.02,0]),[c[0]+s*.12,2.16,-1.42]],.003,6)
# farol del techo y salero
torno_s(pu['blanco'],suave([(.02,2.22),(.06,2.19),(.15,2.09),(.17,2.05)][::-1],6),(-.35,0,-.75),40);torno_s(pu['bombilla'],suave([(0,2.05),(.03,2.065),(.036,2.09),(.02,2.13)],6),(-.35,0,-.75),24);tubo(NE,[[-.35,2.22,-.75],[-.35,3,-.75]],.004,6)
# playa: la foto en un arco lejano y sombrillas de verdad
pl=nodo('Playa');a=np.radians(np.linspace(-49.4,49.4,60));e=np.radians(np.linspace(-13.1,42.6,40));A_,E_=np.meshgrid(a,e,indexing='ij');D=70;P=np.stack([D*np.sin(A_+.07),1.75+D*np.tan(E_*.96)*1.0,-D*np.cos(A_+.07)],-1)
pl['playa'].pon(P,-P*[1,0,1],np.stack([(A_-a[0])/(a[-1]-a[0]),1-(E_-e[0])/(e[-1]-e[0])],-1),(lambda k:np.stack([k[:-1,:-1],k[1:,:-1],k[1:,1:],k[:-1,:-1],k[1:,1:],k[:-1,1:]],-1))(np.arange(2400).reshape(60,40)))
for x,z,m,g in((3.4,-11,'rojo',.10),(6.6,-15,'azul',-.06),(-1.2,-17,'crema',.05),(10.2,-19,'rojo',.08),(1.6,-23,'azul',-.1),(-4.4,-14,'rojo',.07)):
    M3=rot([0,0,1],g);b=np.array([x,.0,z]);tubo(pl['blanco'],[b,b+M3@np.array([0,2.3,0])],.022,8)
    for k in range(8):
        th=np.linspace(k*pi/4,(k+1)*pi/4,5);r=np.linspace(.02,1.15,8);G,H=np.meshgrid(r,th,indexing='ij');P=np.stack([G*np.cos(H),2.3-.36*G**1.5+.02*np.cos((H-k*pi/4)*8)*G,G*np.sin(H)],-1)@M3.T+b;rejilla(pl[m if k%2 else 'blanco'],P,np.zeros((8,5,2)),doble=True)
# lonchas que caen al cortar
for k in range(8):
    l=nodo(f'Loncha{k+1}');u,v=np.meshgrid(np.linspace(-.5,.5,12),np.linspace(-.5,.5,5),indexing='ij');w,h=R.uniform(.022,.034),R.uniform(.05,.09);P=np.stack([v*w*(1-.5*np.abs(u*2)**3),u*h,.012*np.cos(u*2.6)+.003*np.sin(u*17+k)+.002*np.sin(v*9)],-1);rejilla(l['carne'],P,np.stack([.1*k+v*.04,.3+u*.12],-1),doble=True)
c=lambda r,g,b,ro=.5,m=0:dict(c=[r,g,b],r=ro,m=m)
MAT={'inox':dict(t='inox',n=.5),'azulejo':dict(t='azulejo',n=1),'carne':dict(t='carne',n=1),'lona':dict(b='lona',r=.8,m=0),'pizarra':dict(b='pizarra',r=.75,m=0),'playa':dict(b='playa',r=1,m=0),'brasa':dict(c=[.02,.01,.01],e=[1,.17,.025],r=.8,m=0),'bombilla':dict(c=[1,1,1],e=[1,.7,.35],r=.5,m=0),
 'negro':c(.02,.02,.022,.55),'blanco':c(.78,.77,.73,.45),'lechuga':c(.20,.42,.05,.4),'lombarda':c(.22,.03,.16,.35),'tomate':c(.55,.035,.015,.22),'pimiento':c(.08,.24,.02,.25),'cebolla':c(.75,.66,.62,.3),'rojo':c(.62,.025,.015,.35),'crema':c(.80,.74,.55,.4),'verde':c(.12,.30,.05,.35),'azul':c(.02,.16,.42,.6),'pan':c(.62,.42,.21,.8),'madera':c(.28,.15,.07,.6)}
glb(sys.argv[1],N,MAT)
