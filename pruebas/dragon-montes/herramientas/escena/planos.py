import numpy as np
from guion_util import *
Z=lambda c,t:DR.local(c,t,True)
def une(a,b,k):return DR.mezcla(a,b,k)
# 1. abre: pasa por encima de la cámara y se va hacia el pico
_pa=curva((0,[9,7,-14]),(.8,[1.5,5.4,0]),(2.4,[-27,-3,26]),(4,[-68,-4,36]),(6,[-116,8,14]))
def abre(t):
    s=t+.85;p=_pa(s);v=_pa(s+.05)-_pa(max(s-.05,0));yaw=np.degrees(np.arctan2(v[0],-v[2]));cab=np.degrees(np.arctan2(v[1],np.hypot(v[0],v[2])))
    c=np.array([-3,-.8,4])+az(228)*(1.5*t+1.95*t**2)+[0,1.15*max(t-1,0)**1.5,0];k=.75*ss(.9,2.6,t)
    m=c+az(228)*60+[0,curva((0,10),(1.2,7),(5,1.5))(t),0];m=m*(1-k)+(c+(p-c)/np.linalg.norm(p-c)*60)*k
    return dict(cam=c,mira=m,fov=54,pos=p,giro=(yaw,cab,curva((0,0),(1,8),(2.4,52),(5,38))(t)),postura=une(Z('vuela',s*.95+.3),Z('planea',s),ss(1.5,2.6,s)*.7),foco=40+(np.linalg.norm(p-c)-40)*ss(.8,1.6,t),lente=.02,expo=1.35)
PLANOS=dict(abre=(5,abre))
def rumbo(P,t,h=.08):
    v=P(t+h)-P(t-h);return np.degrees(np.arctan2(v[0],-v[2])),np.degrees(np.arctan2(v[1],np.hypot(v[0],v[2])))
# 2. roza: rasa la nieve al sol, con la sombra corriendo debajo
from scipy.ndimage import gaussian_filter1d as gf
RH=249.;_o=np.array([-1859.,0,1450.]);_s=np.arange(-90,260,2.);_g=_o+az(RH)*_s[:,None];_y=gf(alto(_g[:,0],_g[:,2]),6)
suelo=lambda s:np.interp(s,_s,_y)
def Pr(t):s=24*t-20;p=_o+az(RH)*s;p[1]=suelo(s)+curva((0,11),(1.6,6),(3,5),(5,9))(t);return p
def roza(t,cam=(18,-14,3.5,8)):
    p=Pr(t);y,c=rumbo(Pr,t);a,l,h,ad=cam
    q=p+az(RH)*(a-3*t)+az(RH+90)*l;q[1]=max(float(alto(q[0],q[2]))+1.2,p[1]+h-2)
    return dict(cam=q,mira=p+az(RH)*1.5+[0,-1.2,0],fov=50,pos=p,giro=(y,c,5*np.sin(t*1.3)-4),postura=une(Z('vuela',t*.9),Z('planea',t),.25+.6*ss(1,2.2,t)),lente=.03)
PLANOS['roza']=(4.5,roza)
def roza(t):
    p=Pr(t);y,c=rumbo(Pr,t);k=ss(.4,3.6,t);a,l,h=[(1-k)*u+k*v for u,v in zip((29,-4,2.5),(22,-20,16))]
    q=p+az(RH)*a+az(RH+90)*l;q[1]=max(float(alto(q[0],q[2]))+1.2,p[1]+h-2)
    m=p+az(RH)*(2-2*k)+az(RH-90)*1.6*k+[0,-1.5+1.1*k,0]
    return dict(cam=q,mira=m,fov=57,pos=p,giro=(y,c,5*np.sin(t*1.3)-10),postura=une(Z('vuela',t*.9),Z('planea',t),.25+.6*ss(1,2.2,t)),lente=.02,expo=1.3)
PLANOS['roza']=(4.5,roza)
# 3. quieto: el tiempo se para, la cámara lo rodea y vuelve a andar para el rugido
Q0,Q1,QF=2.0,8.5,12.3;QH=60.
CU=DR.rama('cuello1')
def tau(t):   # el tiempo del dragón: frena, se para y arranca
    f=lambda x:0 if x<=0 else x*x/2/.4 if x<.4 else x-.2
    return t if t<Q0-.4 else Q0-.4+(lambda u:u-u*u/2/.4 if u<.4 else .2)(t-Q0+.4)+f(t-Q1)
MA=DR.rama('mandibula');CAB=DR.nom.index('cabeza');MAN=DR.nom.index('mandibula')
def _dr(t):   # sitio y postura del dragón, y dónde lleva la boca
    s=tau(t);g=t-Q1;p=az(QH)*14*(s-1.8)+[0,4+.6*np.sin(s*1.5),0];giro=(QH,2*np.cos(s*1.5),4*np.sin(s))
    P=une(Z('vuela',s*.95+.1),Z('planea',s),.15);ru=ss(.25,1.0,g)
    if ru>0:
        r=DR.local('ruge',min(max(g,0)+.6,2.4),False);P=DR.mezcla(P,r,ru*.22,CU);P=DR.mezcla(P,r,ru,MA)
    W=DR.mundo(P);b=(W[CAB][:3,3]+W[MAN][:3,3])/2+[0,0,1.1];return p,giro,P,p+rot(*giro)@b
def quieto(t):
    p,giro,P,boca=_dr(t);g=t-Q1;k=ss(Q0-.5,Q1+.5,t);k=.6*k+.4*min(max((t-Q0+.6)/(Q1-Q0+1.0),0),1)
    a=150+270*k;d=curva((0,30),(Q0,28),(4.5,30),(Q1,22),(Q1+2,15))(min(t,Q1+2));h=curva((0,-2),(Q0,0),(4.5,9),(6.5,5),(Q1,-.5),(QF,-.5))(min(t,Q1+2))
    q=p+az(QH)*1.5+az(a)*d;q[1]+=h
    fin=_dr(QF)[3]                  # la cámara acaba donde llegará la boca
    c=ss(.8,2.5,g);q=q*(1-c)+(fin+az(QH)*.3+[0,-.1,0])*c
    m=p+az(QH)*(1.0+3*ss(Q1,Q1+1.5,t))+[0,.6-1.2*ss(2.5,4.5,t)*(1-ss(5,7,t)),0];c2=ss(.4,1.8,g);m=m*(1-c2)+(boca-az(QH)*2*1)*c2
    return dict(cam=q,mira=m,fov=curva((0,46),(Q1,46),(Q1+2,40),(QF,52))(t),pos=p,giro=giro,postura=P,lente=.03,foco=max(.6,(boca-q)@(m-q)/np.linalg.norm(m-q)) if g>.8 else None)
PLANOS['quieto']=(QF,quieto)

# 4. aspectos: el mismo giro con el tiempo parado, más despacio, para enseñar el dragón en malla, a tinta y de oro. U segundos de vídeo -> segundo del plano
UA,UB,US=2.4,8.4,10.4;_r=1-((US-(UB-UA))/(US-.9))
def _paso(u):return 1-(1-_r)*ss(0,.9,u)*(1-ss(US-.9,US,u))
_u=np.linspace(0,US,2081);_th=UA+np.r_[0,np.cumsum([(_paso(a)+_paso(b))/2 for a,b in zip(_u[:-1],_u[1:])])]*(US/2080)
def aspectos(u):return quieto(np.interp(u,_u,_th) if 0<=u<=US else (UA+u if u<0 else _th[-1]+u-US))
PLANOS['aspectos']=(US,aspectos)
# 5. fuego: el final del rugido otra vez, con la llamarada; empieza en la imagen F0 de «quieto»
F0=(Q1+2.6)*FPS
def fuego(t):
    s=F0/FPS+t;e=quieto(s);b=_dr(s)[3];c=quieto(QF)['cam'];h=az(QH);d=c+h*6-b;d/=np.linalg.norm(d);e['fuego']=(b-h*.55,d,max(t-.1,0));return e
PLANOS['fuego']=(QF-F0/FPS,fuego)
if __name__=='__main__':print(_th[-1],F0,PLANOS['fuego'][0]*FPS)
