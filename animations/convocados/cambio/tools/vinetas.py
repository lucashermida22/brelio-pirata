import numpy as np,json,sys
from PIL import Image,ImageFilter,ImageDraw,ImageFont
from scipy.ndimage import map_coordinates,gaussian_filter
W,H=960,540;CAM=json.load(open('c1/camara.json'))['fotogramas']
rng=np.random.default_rng(3)
L=lambda p:Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS)
f=lambda im:np.asarray(im,np.float32)/255
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
class E:
    def __init__(s,i):
        c=CAM[i];s.cut=L(f'c1/a{i}.png');s.fon=L(f'c0/cutre/{i:04d}.png');s.real=L(f'c1/b{i}.png')
        k=np.asarray(Image.open(f'c1/m{i}.png').resize((W,H),0));s.mc=np.abs(f(s.cut)-f(s.fon)).max(-1)>.03;s.drag=k[...,0]>127;s.agua=k[...,1]>127;s.roca=k[...,2]>127
        d=np.asarray(Image.open(f'c1/p{i}.png'))[::2,::2].astype(np.float32)/64;d[d>1000]=900;s.d=d
        o=np.array(c['pos']);z=np.array(c['mira'])-o;z/=np.linalg.norm(z);x=np.cross(z,[0,1,0]);x/=np.linalg.norm(x);y=np.cross(x,z);t=np.tan(np.radians(c['fov']/2))
        r=(z[None,None]+((xx+.5)/W*2-1)[...,None]*t*W/H*x+(1-(yy+.5)/H*2)[...,None]*t*y).astype(np.float32);r/=np.linalg.norm(r,axis=-1,keepdims=True);s.ray=r
        s.c=(np.array(c['pecho'])*.6+np.array(c['cabeza'])*.4-o).astype(np.float32);s.R=np.linalg.norm(r*d[...,None]-s.c,axis=-1)
        q=c['pantalla']['pecho'];h=c['pantalla']['cabeza'];s.p=(q[0]/2*.6+h[0]/2*.4,q[1]/2*.6+h[1]/2*.4)
def hud(im,a=1):
    m=Image.open('marcador.png').resize((W,H),Image.LANCZOS);im=im.convert('RGBA');im.alpha_composite(m);return im.convert('RGB')
def toma(a,dx,dy):return np.stack([map_coordinates(a[...,k],[np.clip(yy+dy,0,H-1),np.clip(xx+dx,0,W-1)],order=1) for k in range(3)],-1)
def cromo(a,dx,dy,q=.35):return np.stack([map_coordinates(a[...,k],[np.clip(yy+dy*(1+(k-1)*q),0,H-1),np.clip(xx+dx*(1+(k-1)*q),0,W-1)],order=1) for k in range(3)],-1)
def luz(a,g):   # suma de luz sin quemar los colores de golpe
    g=g+.9*np.stack([gaussian_filter(g[...,k],9) for k in range(3)],-1)+.8*np.stack([gaussian_filter(g[...,k],34) for k in range(3)],-1);return 1-(1-np.clip(a,0,1))*np.exp(-g)
S=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype('u1'))
st=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ruido(e,s=30,sem=1):
    n=gaussian_filter(np.random.default_rng(sem).normal(size=(H,W)).astype(np.float32),s/3);return n/n.std()
# ---- las consolas
P8=[0,0,0,252,252,252,188,188,188,124,124,124,0,88,248,60,188,252,164,228,252,0,168,0,184,248,24,0,88,0,248,56,0,168,16,0,136,20,0,228,92,16,172,124,0,248,184,0,80,48,0,252,224,168]
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]],np.float32)/16-.5
def ocho(im):
    w,h=192,108;a=np.asarray(im.resize((w,h),Image.BOX),np.float32);a=np.clip(a+np.tile(B,(27,48))[...,None]*34,0,255).astype('u1')
    p=Image.new('P',(1,1));p.putpalette(P8+P8[:3]*(256-len(P8)//3));return Image.fromarray(a).quantize(palette=p,dither=0).convert('RGB').resize((W,H),0)
def uno(im):    # 320x180, 15 bits con trama
    a=np.asarray(im.resize((320,180),Image.BOX),np.float32);a=np.clip(a*.86+np.tile(B,(45,80))[...,None]*14,0,255);a=(a//12*12).astype('u1');return Image.fromarray(a).resize((W,H),0)
def dos(e):     # texturas borrosas, luz plana, colores subidos, bordes limpios
    r=e.real.resize((480,270),Image.LANCZOS).filter(ImageFilter.MedianFilter(7));r=r.resize((W,H),Image.BICUBIC);a=f(r)**.62;m=a.mean(-1,keepdims=True);a=m+(a-m)*1.9
    a=np.round(a*14)/14*.6+a*.4;t=np.array([.35,.6,.95],np.float32);a=np.where(e.agua[...,None],a*.55+t*.45*(.5+a),a);t=np.array([.3,.62,.2],np.float32);a=np.where(e.drag[...,None],a*.75+t*.3*(.3+a),a);return S(a)
def cinco(e):
    a=f(e.real)**.8;m=a.mean(-1,keepdims=True);a=m+(a-m)*1.35;return S(a).filter(ImageFilter.UnsharpMask(2,130,2))
def campo(e,sem,k=1.):  # distancia al dragón, en píxeles, mellada por el relieve del fondo
    cx,cy=e.p;n=np.hypot(xx-cx,yy-cy);d=np.log(np.clip(gaussian_filter(e.d,2),5,300));return n*(1+k*(.16*np.clip(d-np.log(25),-1,1.6)))+k*ruido(e,36,sem)*7
def generaciones(e,radios,imgs,cen,sem=2,cols=((1.,.6,.2),(.35,.75,1.),(1.,.4,.8))):
    out=f(imgs[0]);g=np.zeros((H,W,3),np.float32);cx,cy=e.p;ux,uy=xx-cx,yy-cy;n=np.hypot(ux,uy)+1e-3;D=campo(e,sem)
    for i,(r,im) in enumerate(zip(radios,imgs[1:])):
        d=D-r;emp=np.exp(-(d/34)**2)*34;out=cromo(out,-ux/n*emp,-uy/n*emp,.3);b=cromo(f(im),-ux/n*emp*.6,-uy/n*emp*.6,.2);out=np.where(d[...,None]<0,b,out)
        c=np.array(cols[i%3],np.float32);l=(np.exp(-np.abs(d)/3.2)*1.5+np.exp(-np.maximum(-d,0)/30)*(d<0)*.42)[...,None]*c;g*=(1-np.exp(-np.maximum(d,0)/1))[...,None] if False else 1;g+=l
    o=luz(out,g);m=gaussian_filter(e.mc.astype(np.float32),.6)[...,None] if cen is e.cut else gaussian_filter(e.drag.astype(np.float32),.7)[...,None];return S(o*(1-m)+f(cen if cen is not e.cut else uno(e.cut))*m)
# ---- la onda de choque
def bola(e,r):  # camino del rayo por dentro de la esfera, hasta lo que haya delante
    b=e.ray@e.c;c=(e.c@e.c)-r*r;k=b*b-c;ok=k>0;q=np.sqrt(np.maximum(k,0));a=np.maximum(b-q,0);z=np.minimum(b+q,e.d);return np.where(ok,np.maximum(z-a,0),0),ok,b,q
def choque(e,r,an,ecos=2,fuerza=80,real=True,ext=None):
    cx,cy=e.p;ux,uy=xx-cx,yy-cy;n=np.hypot(ux,uy)+1e-3;D=campo(e,5,.35 if not real else 1.);d=D-r
    q=lambda c,a:np.exp(-((d-c)/a)**2)
    emp=(q(0,an)-.55*q(-an*1.5,an*.8))*fuerza
    for i in range(1,ecos+1):emp+=(q(-an*2.9*i,an*.75)-.5*q(-an*2.9*i-an,an*.6))*fuerza*.5/i
    dx,dy=-ux/n*emp,-uy/n*emp;fuera,dentro=f(hud(e.cut)),f(e.real if real else e.fon)
    a=cromo(fuera,dx,dy,.4);b=cromo(dentro,dx,dy,.4);k=st(6,-6,d)[...,None];o=a*(1-k)+b*k
    # volumen: el frente se ve como un tubo de cristal, con luz arriba y sombra debajo
    lado=(-(uy/n)*.8-(ux/n)*.35);perfil=(d/an)*np.exp(-(d/an)**2)*2.3;br=perfil*lado
    for i in range(1,ecos+1):x=(d+an*2.9*i)/(an*.75);br+=x*np.exp(-x*x)*2.3*lado*.45/i
    o=o*(1+.75*br[...,None]);o=o*(1-.42*(q(an*1.5,an*.7))[...,None])
    tras=np.exp(-np.maximum(-d,0)/(an*3.5))*(d<0);o*=1+(.8 if real else .3)*tras[...,None]*np.array([1.,.8,.55],np.float32)
    g=np.exp(-np.abs(d)/2.6)[...,None]*np.array([1.,.75,.45],np.float32)*1.1+(np.maximum(br,0)**2)[...,None]*np.array([.6,.8,1.],np.float32)*.5
    o=luz(o,g);m=gaussian_filter(e.drag.astype(np.float32),.7)[...,None]*(1 if ext is None else st(ext+25,ext-25,n)[...,None])
    re=f(e.real);
    if ext is not None:
        re=re*(1+1.3*np.exp(-np.abs(n-ext)/60))[...,None]*np.array([1.05,1.,.92],np.float32)
    return S(o*(1-m)+np.clip(re,0,1)*m)
def aspira(e):  # todo se encoge hacia el pecho, justo antes
    cx,cy=e.p;ux,uy=xx-cx,yy-cy;n=np.hypot(ux,uy)+1e-3;k=70*np.exp(-(n/210)**2)*np.minimum(n/50,1);o=cromo(f(hud(e.cut)),ux/n*k,uy/n*k,.25)
    o*=(.42+.58*np.exp(-(n/330)**2))[...,None];an=np.exp(-((n-150)/14)**2)*.3+np.exp(-((n-235)/18)**2)*.16;g=(np.exp(-(n/26)**2)*3)[...,None]*np.array([1.,.75,.4])+an[...,None]*np.array([.6,.8,1.]);return S(luz(o,g.astype(np.float32)))
if __name__=='__main__':
    a,b=E(1),E(2);V={}
    V['1-1']=ocho(hud(a.cut));V['1-2']=generaciones(a,[255],[ocho(hud(a.cut)),uno(a.fon)],a.cut)
    V['1-3']=generaciones(b,[620,430,265],[ocho(hud(b.cut)),uno(b.fon),dos(b),b.real],b.real,4);V['1-4']=b.real
    V['2-1']=aspira(a);V['2-2']=choque(a,215,34,1,70,False,460);V['2-3']=choque(b,430,46,3,95);V['2-4']=b.real
    for k,v in V.items():v.save(f'v{k}.jpg',quality=94)
    c=Image.new('RGB',(1920,1620))
    for i,k in enumerate(['1-1','1-2','1-3','2-1','2-2','2-3']):c.paste(V[k],(960*(i%2),540*(i//2)))
    c.save('v.jpg')
