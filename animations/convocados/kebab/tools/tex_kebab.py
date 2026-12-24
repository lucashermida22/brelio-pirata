# Texturas de la escena 9: carne, acero, azulejo, pizarra, carta tostada y la playa.
import sys,io,json,struct,numpy as np
from texturas import ruido,sst,normal,guarda,lin,srgb,R,nd,Image,ImageDraw,ImageFont
def carne():
    W,H=4096,3072;mm=1068/W;K=W/2048   # vuelta entera x 0,6 m
    v=ruido(H,W,5,7,4);y=(np.arange(H)[:,None]+(v-.5)*170*K+(ruido(H,W,14,40,4)-.5)*90*K)
    bor=np.cumsum(R.uniform(18,58,80)*K);k=np.minimum(np.searchsorted(bor,y),79);b0=np.concatenate([[0],bor])[k];b1=bor[k];f=np.clip((y-b0)/(b1-b0),0,1).astype('f4')
    lomo=np.sin(f*np.pi)**.5;tono=R.uniform(0,1,81).astype('f4')[k]
    n2=ruido(H,W,60,70,5,.6);n3=ruido(H,W,230,330,3);fib=ruido(H,W,150,120,4,.65);gra=ruido(H,W,560,900,2,.6)
    corte=sst(.44,.70,ruido(H,W,4,18,5,.62)*.75+n2*.25)*.8       # donde ha pasado el cuchillo: más clara y lisa
    alt=lomo*5*(1-corte*.65)+n2*8*(1-corte*.5)+n3*3.2*(1-corte*.4)+fib*3+gra*1.1
    sal=alt-nd.gaussian_filter(alt,14*K);tos=np.clip(sst(-.3,3.6,sal)*(1-corte*.6)*.85+sst(.50,.70,ruido(H,W,22,28,5,.6))*.8*(1-corte*.4)+sst(.66,.8,n3)*.5,0,1)
    c=lin([.21,.078,.034])*(1-corte[...,None])+lin([.37,.185,.098])*corte[...,None];c=c*(.50+.55*fib+.40*gra+.30*(tono-.5))[...,None]
    c=c*(1-tos[...,None]*.88)+lin([.040,.014,.006])*tos[...,None]*.88;gr=sst(.60,.76,n3*.45+n2*.55)*(1-tos);c=c*(1-gr[...,None]*.4)+lin([.62,.45,.29])*gr[...,None]*.4
    esp=sst(.74,.84,gra)[...,None];c=c*(1-esp*.6)+lin([.20,.035,.010])*esp*.6   # especias
    hue=(1-sst(.0,.12,f)*sst(1,.9,f))*sst(.3,.62,ruido(H,W,30,44,4));c*=(1-.7*hue)[...,None]
    guarda('carne-color',srgb(c),88);guarda('carne-orm',np.stack([1-.6*hue,np.clip(.30+.40*n2+.25*tos-.15*gr,.12,1),np.zeros_like(f)],-1),80);guarda('carne-normal',normal(nd.gaussian_filter(alt,1.3),mm*3.4),88)
def inox():
    N=1024;c=ruido(N,N,300,3,4,.7);v=ruido(N,N,5,5,5);guarda('inox-color',srgb(lin([.56,.56,.55])*(.88+.2*c)[...,None]));guarda('inox-orm',np.stack([np.ones_like(v),np.clip(.22+.22*c+.16*(v-.5),.08,1),np.ones_like(v)],-1));guarda('inox-normal',normal(c*.9,2.),92)
def azulejo():
    N=1024;n=8;y,x=np.mgrid[0:N,0:N]/N*n;fx=np.minimum(x%1,1-x%1);fy=np.minimum(y%1,1-y%1);e=sst(.018,.05,np.minimum(fx,fy));t=R.uniform(0,1,(n,n))[y.astype(int),x.astype(int)];v=ruido(N,N,7,7,4)
    c=lin([.76,.77,.74])*(.93+.09*t)[...,None]*e[...,None]+lin([.36,.33,.28])*(1-e)[...,None];c*=(1-.16*sst(.5,.8,v))[...,None];ban=((y.astype(int)==3))[...,None];c=np.where(ban&(e[...,None]>.5),lin([.03,.16,.38]),c)
    guarda('azulejo-color',srgb(c));guarda('azulejo-orm',np.stack([.6+.4*e,.72-.6*e+.12*v,np.zeros_like(e)],-1));guarda('azulejo-normal',normal(e*5+v*3+t*.8,3.),92)
def pizarra():
    W,H=768,1024;c=np.asarray(Image.new('RGB',(W,H),(30,34,33)),'f4')/255+(ruido(H,W,5,4,5)[...,None]-.5)*.10;im=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(im);f=lambda t:ImageFont.truetype('m/rotulador.ttf',t)
    def l(t,y,s,co=(240,238,225),x=None): b=f(s).getbbox(t);d.text(((W-b[2])/2 if x is None else x,y),t,font=f(s),fill=co+(235,))
    l('SA PLATJA',40,104,(255,214,90));l('KEBAB',150,150,(255,120,90));d.line([90,345,680,338],fill=(240,238,225,200),width=5)
    for i,(a,b) in enumerate((('KEBAB','5€'),('DÜRÜM','6€'),('MIXTO','7€'),('ENSAIMADA','8€'),('KEBAB',''))): l(a,378+i*92-(20 if i==4 else 0),66,x=80);b and l(b,378+i*92,66,(150,225,255),x=590)
    l('TODO SIN PICANTE',868,46,(255,214,90));l('(PICA)',930,40)
    a=np.asarray(im,'f4')/255;k=a[...,3:]*(1-.45*sst(.5,.75,ruido(H,W,90,70,3)))[...,None];guarda('pizarra-color',c*(1-k)+a[...,:3]*k)
def lona():
    W=512;x=np.arange(W)/W;c=np.where(((x*4)%1<.5)[None,:,None],lin([.62,.035,.03]),lin([.82,.80,.74]))*np.ones((256,1,1));guarda('lona-color',srgb(c*(.9+.15*ruido(256,W,4,8,4))[...,None]))
def carta():
    d=open('carta.glb','rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);B=d[28+n:]
    m=j['materials'][1];t=j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']];ix=t.get('source',t.get('extensions',{}).get('EXT_texture_webp',{}).get('source'));v=j['bufferViews'][j['images'][ix]['bufferView']];o=v.get('byteOffset',0)
    im=Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB');a=np.asarray(im,'f4')/255;H,W=a.shape[:2];y,x=np.mgrid[0:H,0:W];b=np.minimum(np.minimum(x,W-1-x),np.minimum(y,H-1-y))/W
    q=np.clip(sst(.20,.0,b+(ruido(H,W,8,6,5)-.5)*.30)+sst(.56,.72,ruido(H,W,6,4,5))*.8,0,1)[...,None];l=a**2.2;l=l*lin([.82,.58,.34])*(1-q*.93)+lin([.02,.009,.004])*q
    guarda('carta-tostada-color',srgb(l),92);guarda('carta-tostada-orm',np.stack([np.ones((H,W)),.34+.5*q[...,0],1-q[...,0]*.9],-1))
def playa():
    im=Image.open('ph/spiaggia_di_mondello.jpg');im.crop((1500,1080,3750,2460)).save('m/playa.webp',quality=88)
for f in (sys.argv[1:]): globals()[f]()
