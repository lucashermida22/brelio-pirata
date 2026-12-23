# Texturas del cohete: chapa pintada y gastada, cinta americana, lámina dorada y acero. Todo por código.
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw,ImageFont
R=np.random.default_rng(8)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ruido(h,w,cy,cx,oct=5,g=.5):
    "ruido de varias escalas, continuo en horizontal"
    o=np.zeros((h,w),'f4');a=1;t=0
    for _ in range(oct):
        if cy*2>h or cx*2>w: break
        r=R.random((cy+4,cx)).astype('f4');r=np.concatenate([r[:,-2:],r,r[:,:2]],1)
        y=np.arange(h)/h*cy+1.5;x=np.arange(w)/w*cx+2
        F=nd.zoom(r,1,order=1)
        yy=nd.map_coordinates(nd.spline_filter(F,3),np.meshgrid(np.linspace(1.5,cy+1.5,min(h,cy*8)),np.linspace(2,cx+2,min(w,cx*8),endpoint=False),indexing='ij'),order=3,prefilter=False) if False else None
        i=np.floor(y).astype(int);f=y-i;f=(f*f*(3-2*f))[:,None];j=np.floor(x).astype(int);k=x-j;k=(k*k*(3-2*k))[None]
        A=r[i][:,j]*(1-k)+r[i][:,j+1]*k;B=r[i+1][:,j]*(1-k)+r[i+1][:,j+1]*k
        o+=a*(A*(1-f)+B*f).astype('f4');t+=a;a*=g;cy*=2;cx*=2
    return o/t
def normal(h,mm):  # h y mm en las mismas unidades por píxel
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2/mm;gy=np.gradient(h,axis=0)/mm
    n=np.stack([-gx,gy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
def guarda(n,a,q=90): Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(f'm/{n}.webp',quality=q,method=4)
lin=lambda c:np.array(c,'f4')
def srgb(x): return np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)

def casco():
    W,H=4096,3072;Y0,Y1=-1.5,2.3;mm=2*np.pi*800/W;PX=W/(2*np.pi*.8);PY=H/(Y1-Y0)   # u=0 en +X, crece hacia +Z
    alt=np.zeros((H,W),'f4');junta=np.zeros((H,W),'f4');tono=np.zeros((H,W),'f4');fy=lambda y:int((Y1-y)*PY)
    filas=[-1.5,-1.1,-.72,-.42,-.06,.3,.62,.76,1.15,1.6,2.3];rem=[]
    for a,b in zip(filas,filas[1:]):
        ya,yb=fy(b),fy(a);n=int(R.integers(5,9));x=np.sort((np.arange(n)/n+R.uniform(-.03,.03,n))*W).astype(int);junta[max(yb-2,0):yb+2]=1
        for i in range(n):
            x0,x1=x[i],x[(i+1)%n]+(W if i==n-1 else 0);k=np.arange(x0,x1)%W;tono[ya:yb,k]=R.uniform(-1,1);alt[ya:yb,k]+=R.uniform(0,.5)
            junta[ya:yb,np.arange(x0-2,x0+2)%W]=1
            for yy in np.arange(ya+18,yb-10,42): rem+= [(yy,x0+16),(yy,x0-16)]
            for xx in np.arange(x0+30,x1-20,42): rem+= [(ya+15,xx),(yb-15,xx)]
    gy,gx=np.mgrid[-8:9,-8:9];r=np.hypot(gy,gx);dom=np.sqrt(np.clip(1-(r/6.2)**2,0,1))*1.6;anillo=np.exp(-((r-7)/1.2)**2)
    sr=np.zeros((H,W),'f4');rr=np.zeros((H,W),'f4')
    for y,x in rem:
        y=int(y);
        if y<9 or y>H-10: continue
        k=(np.arange(-8,9)+int(x))%W;alt[np.ix_(range(y-8,y+9),k)]+=dom;sr[np.ix_(range(y-8,y+9),k)]=np.maximum(sr[np.ix_(range(y-8,y+9),k)],anillo);rr[y,int(x)%W]=1
    n1=ruido(H,W,6,8,6);n2=ruido(H,W,40,54,5,.6);n3=ruido(H,W,300,400,3);chorro=ruido(H,W,5,420,4,.6)
    alt-=junta*1.4;alt+=(n1-.5)*7+(nd.gaussian_filter(n2,3)-.5)*1.6      # abolladuras suaves
    cerca=nd.gaussian_filter(junta,9)*3+nd.gaussian_filter(rr,7)*60
    des=sst(.585,.635,n2*.62+n3*.25+cerca*.17+(n1-.5)*.35)                # pintura saltada
    ray=np.zeros((H,W),'f4');im=Image.fromarray(ray);d=ImageDraw.Draw(im)
    for _ in range(420):
        x,y=R.uniform(0,W),R.uniform(0,H);a=R.normal(0,.5)+(np.pi/2 if R.random()<.35 else 0);l=R.exponential(110);d.line([x,y,x+np.cos(a)*l,y+np.sin(a)*l],fill=float(R.uniform(.3,1)),width=int(R.integers(1,3)))
    ray=nd.gaussian_filter(np.asarray(im),.6)
    yv=np.linspace(Y1,Y0,H)[:,None].astype('f4')
    pint=np.empty((H,W,3),'f4');pint[:]=lin([.70,.69,.65]);pint*=(1+tono*.09)[...,None]
    def banda(a,b,c,dur=.004): 
        m=(sst(a-dur,a+dur,yv)*(1-sst(b-dur,b+dur,yv)))*np.ones((1,W),'f4');pint[:]=pint*(1-m[...,None])+lin(c)*m[...,None]
    banda(.63,.755,[.75,.16,.02]);banda(.765,.80,[.03,.03,.035]);banda(-.45,-.42,[.03,.03,.035]);banda(1.62,2.3,[.75,.16,.02])
    # letras de plantilla. El aviso está puesto del revés
    cap=Image.new('L',(W,H),0)
    def pon(txt,tam,th,y,giro=0):
        f=ImageFont.truetype('m/stencil.ttf',tam);b=f.getbbox(txt);t=Image.new('L',(b[2]+8,b[3]+8),0);ImageDraw.Draw(t).text((4,4),txt,font=f,fill=255);t=t.rotate(giro,expand=True)
        t=t.transpose(Image.FLIP_LEFT_RIGHT);cap.paste(255,(int(th/360*W-t.width/2),fy(y)-t.height//2),t)     # u crece hacia la izquierda visto desde fuera
    pon('LERELIO 1',235,86,.12);pon('ESTE LADO ARRIBA',74,74,-.60,180);pon('NO PISAR',56,112,-.30)
    f=Image.new('L',(150,190),0);dd=ImageDraw.Draw(f);dd.polygon([(75,190),(0,100),(45,100),(45,0),(105,0),(105,100),(150,100)],fill=255)   # flecha hacia abajo
    for th in (43,105): cap.paste(255,(int(th/360*W-75),fy(-.60)-95),f)
    c=np.asarray(cap,'f4')/255*(1-sst(.52,.7,n3*.5+n2*.5)*.8);pint=pint*(1-c[...,None])+lin([.028,.028,.032])*c[...,None]
    suc=np.clip(sst(.38,.72,chorro)*.6+sst(.15,.9,cerca)*.6+sst(.45,.75,n2)*.35,0,1)*(.4+1.1*n1);quem=sst(-.3,-1.4,yv)*.75*(.6+.8*n1)
    oxi=sst(.57,.77,chorro*.55+n2*.3+cerca*.10)*.8
    pint*=(1-suc*.68)[...,None]*lin([1,.93,.83])**(suc[...,None]*1.6);pint=pint*(1-oxi[...,None]*.7)+lin([.20,.075,.025])*oxi[...,None]*.7
    met=lin([.60,.59,.57])*(.75+.4*n3)[...,None]*(1-suc*.45)[...,None]
    m=np.clip(des+ray*.75,0,1);col=pint*(1-m[...,None])+met*m[...,None];col*=(1-quem)[...,None];osc=np.clip(1-junta*.8-sr*.35,0,1);col*=osc[...,None]
    alt-=des*.35+ray*.25
    ru=np.clip((.42+.25*(n2-.5)+suc*.35+oxi*.3)*(1-m)+(.30+.3*n3)*m+quem*.3,.12,1);me=m*(1-oxi)*(1-junta)*(1-quem*.6)
    guarda('casco-color',srgb(col));guarda('casco-orm',np.stack([osc,ru,me],-1));guarda('casco-normal',normal(nd.gaussian_filter(alt,.7),mm),92)

def cinta():
    W,H=2048,512;n1=ruido(H,W,3,14,6,.55);n2=ruido(H,W,2,60,4)
    arr=1-np.abs(ruido(H,W,4,26,4,.6)*2-1);arr=arr**6                       # arrugas: crestas
    ar2=(1-np.abs(ruido(H,W,2,70,3,.6)*2-1))**9
    y,x=np.mgrid[0:H,0:W];hilo=(np.sin(x*.55)*.5+.5)**4*.5+(np.sin(y*.55)*.5+.5)**4*.5
    alt=n1*40+arr*26+ar2*13+hilo*.8
    suc=sst(.5,.8,n2)*.35
    def saca(n,txt):
        c=np.empty((H,W,3),'f4');c[:]=lin([.60,.61,.63]);c*=(.82+.36*n1-suc*.5)[...,None]
        ru=np.clip(.26+.22*n2+suc*.6,.1,1)
        if txt:
            t=Image.new('L',(W,H),0);f=ImageFont.truetype('m/rotulador.ttf',285);b=f.getbbox(txt);ImageDraw.Draw(t).text(((W-b[2])/2,(H-b[3]-b[1])/2),txt,font=f,fill=255)
            k=(np.asarray(t.transpose(Image.FLIP_LEFT_RIGHT) if False else t,'f4')/255)[...,None]*.94;c=c*(1-k)+lin([.012,.012,.02])*k;ru=ru*(1-k[...,0])+.5*k[...,0]
            me=.4*(1-k[...,0])
        else: me=np.full((H,W),.4,'f4')
        guarda(n+'-color',srgb(c));guarda(n+'-orm',np.stack([np.ones_like(ru),ru,me],-1))
    saca('cinta',None);saca('cinta-texto','PROVISIONAL');guarda('cinta-normal',normal(nd.gaussian_filter(alt,1),1.0*8),92)

def oro():
    N=1024;a=np.zeros((N,N),'f4')
    for c in (5,11,23,47): r=ruido(N,N,c,c,1);a+=np.abs(r-.5)*2/c*60
    p=R.random((90,2))*N;y,x=np.mgrid[0:N,0:N].astype('f4');from scipy.spatial import cKDTree as K
    q=np.concatenate([p+[i*N,j*N] for i in(-1,0,1) for j in(-1,0,1)]);d,_=K(q).query(np.stack([y,x],-1).reshape(-1,2),k=2);f=(d[:,1]-d[:,0]).reshape(N,N);a+=d[:,0].reshape(N,N)*.35
    guarda('oro-normal',normal(nd.gaussian_filter(a,1.2),3.2),92);v=ruido(N,N,8,8,4)
    guarda('oro-color',srgb(lin([.86,.52,.13])*(.75+.4*v)[...,None]));guarda('oro-orm',np.stack([sst(0,14,f)*.4+.6,.2+.18*v,np.ones_like(v)],-1))
def acero():
    N=1024;v=ruido(N,N,6,6,6,.6);c=ruido(N,N,3,200,3);im=Image.new('F',(N,N));d=ImageDraw.Draw(im)
    for _ in range(260): x,y=R.uniform(0,N,2);t=R.uniform(0,6.28);l=R.exponential(60);d.line([x,y,x+np.cos(t)*l,y+np.sin(t)*l],fill=float(R.uniform(.2,1)))
    r=np.asarray(im);ox=sst(.58,.75,v)
    guarda('acero-color',srgb((lin([.42,.42,.42])*(.7+.5*c)[...,None])*(1-ox*.6)[...,None]+lin([.16,.06,.02])*(ox*.5)[...,None]))
    guarda('acero-orm',np.stack([np.ones_like(v),np.clip(.34+.3*(v-.4)+ox*.35-r*.1,.1,1),1-ox*.8],-1));guarda('acero-normal',normal(nd.gaussian_filter(v*5-r*.6,.7),3.),92)
import sys
if __name__=="__main__":
    for f in (sys.argv[1:] or ["casco","cinta","oro","acero"]): globals()[f]()
