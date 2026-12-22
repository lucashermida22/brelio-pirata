# Texturas del escenario: todas en bucle, hechas con numpy. Color + normal (xy) con la rugosidad en el azul.
import numpy as np, cv2, os, sys
O=os.environ.get('OUT','/home/claude/fondo-repo/animations/titanes/assets/'); R=np.random.RandomState
def fft_noise(n,beta,seed,ax=1.,ay=1.):
    w=R(seed).normal(size=(n,n)); fy=np.fft.fftfreq(n)[:,None]*n*ay; fx=np.fft.fftfreq(n)[None]*n*ax; f=np.sqrt(fx*fx+fy*fy); f[0,0]=1; a=np.fft.ifft2(np.fft.fft2(w)*f**(-beta/2)).real; a-=a.mean(); a/=a.std(); return a
def band(n,lo,hi,seed,ax=1.,ay=1.):
    w=R(seed).normal(size=(n,n)); fy=np.fft.fftfreq(n)[:,None]*n*ay; fx=np.fft.fftfreq(n)[None]*n*ax; f=np.sqrt(fx*fx+fy*fy); m=np.exp(-((np.log(np.maximum(f,.1))-np.log((lo*hi)**.5))/(np.log(hi/lo)/2+1e-6))**2); m[0,0]=0; a=np.fft.ifft2(np.fft.fft2(w)*m).real; return a/a.std()
def blur(a,s):
    n=a.shape[0]; fy=np.fft.fftfreq(n)[:,None]; fx=np.fft.fftfreq(n)[None]; return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*s)**2*(fx*fx+fy*fy))).real
st=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1))
sat=lambda v:np.clip(v,0,1)
def lerp(a,b,k): return a+(np.asarray(b,float)-a)*k[...,None]
def save(name,col,h,rough,k,q=(82,86),size=None):      # h en píxeles de altura
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))/2*k; n=1/np.sqrt(gx*gx+gy*gy+1); nm=np.stack([sat(rough),.5+.5*gy*n,.5-.5*gx*n],-1)      # BGR: rugosidad, y (arriba +), x
    c=sat(col); a=cv2.cvtColor((c*255).astype(np.float32),cv2.COLOR_RGB2BGR)
    if size: a=cv2.resize(a,(size,size),interpolation=cv2.INTER_AREA); nm=cv2.resize(nm.astype(np.float32),(size,size),interpolation=cv2.INTER_AREA)
    cv2.imwrite(O+f'esc-{name}-c.webp',np.round(a).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q[0]]); cv2.imwrite(O+f'esc-{name}-n.webp',np.round(nm*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q[1]]); print(name,os.path.getsize(O+f'esc-{name}-c.webp')//1024,os.path.getsize(O+f'esc-{name}-n.webp')//1024)
def blocks(n,rows,cols,seed,jit=.28,gap=3.2,wob=2.2,rvar=.0):
    """aparejo: distancia al borde, identificador y coordenadas locales de cada sillar"""
    r=R(seed); y,x=np.mgrid[0:n,0:n].astype(float); x=x+wob*band(n,3,14,seed+1); y=y+wob*band(n,3,14,seed+2); hy=np.ones(rows)+r.uniform(-rvar,rvar,rows); hy=hy/hy.sum()*n; ys=np.r_[0,np.cumsum(hy)]; y=y%n; row=np.clip(np.searchsorted(ys,y,'right')-1,0,rows-1); d=np.zeros((n,n)); idn=np.zeros((n,n),int); u=np.zeros((n,n)); v=(y-ys[row])/hy[row]
    for i in range(rows):
        m=row==i; c=cols+(r.randint(-1,2) if cols>4 else 0); w=1+r.uniform(-jit,jit,c); w=w/w.sum()*n; xs=np.r_[0,np.cumsum(w)]; off=r.uniform(0,n); xx=(x[m]+off)%n; j=np.clip(np.searchsorted(xs,xx,'right')-1,0,c-1); a=xx-xs[j]; b=xs[j+1]-xx; yy=y[m]-ys[i]; d[m]=np.minimum(np.minimum(a,b),np.minimum(yy,hy[i]-yy)); idn[m]=i*64+j; u[m]=a/(xs[j+1]-xs[j])
    return d-gap/2,idn,u,v
def rid(idn,seed): t=R(seed).uniform(0,1,8192); return t[idn%8192]
hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in(0,2,4)])
def sillar(name,n,rows,cols,seed,base,moss=1.,paving=False):
    d,idn,u,v=blocks(n,rows,cols,seed,gap=4 if not paving else 5,rvar=.12 if not paving else .05); a=rid(idn,1); b=rid(idn,2); c_=rid(idn,3)
    big=fft_noise(n,2.4,seed+5); mid=band(n,8,40,seed+6); fine=band(n,60,300,seed+7); pits=band(n,30,120,seed+8); chis=band(n,30,160,seed+9,ax=.35,ay=1.6)
    er=5+3.5*sat(.5+.5*mid)+4*(c_>.82); edge=st(0,er,d+1.6*fine*.6-(mid>1.2)*3); inside=d>0
    h=edge*(9+5*(a-.5)) + edge*((u-.5)*(b-.5)*7+(v-.5)*(c_-.5)*6) + edge*(1.6*mid+.55*fine+.5*chis) - edge*3.2*st(1.35,2.2,pits) - (1-edge)*(.5*fine)
    crack=np.abs(fft_noise(n,2.9,seed+11)+.25*mid*.3); ck=st(.022,.0,crack)*(rid(idn,4)>.55); h-=ck*4*edge
    if paving: h=edge*(5+2*(a-.5))+edge*(.8*mid+.35*fine)-edge*2*st(1.5,2.3,pits)-ck*3*edge-edge*2.2*np.exp(-((v-.5)/.35)**2)*(c_>.4)
    ao=sat(.62+(h-blur(h,9))*.055); col=np.ones((n,n,3))*hx(base); col*=(.72+.5*a)[...,None]; col=lerp(col,col*np.array([1.12,.96,.82]),sat(b*1.5-.6)); col=lerp(col,col*np.array([.88,.95,1.06]),sat(1-b*2.2)*.7)
    col*=(1+.085*fine+.10*mid+.10*big)[...,None]; col=lerp(col,col*.45,st(.4,1.9,big+.4*mid)*.55); col=lerp(col,hx('2a221c')*np.ones(3),(1-edge)*.82); col=lerp(col,hx('cfc4b0')*np.ones(3),sat(np.clip(h-blur(h,3),0,3)*.33)*.35*edge)
    li=band(n,10,60,seed+20)+.7*big; col=lerp(col,hx('8f8b6c')*np.ones(3),st(1.5,2.3,li)*.55*edge)
    mo=st(.55,1.7,-big*.9+.5*mid+1.3*(1-edge)-.25)*moss; col=lerp(col,hx('46502a')*(.75+.35*sat(.5+.4*fine))[...,None],mo*.75); h+=mo*(1.2+.9*fine)
    col*=(.45+.62*ao)[...,None]; ro=.80-.16*edge+.08*fine*.5+.14*mo-.10*sat(big)*edge; save(name,col,h,ro,.34 if not paving else .3)
def tejas(n=1024,rows=12,cols=16):
    y,x=np.mgrid[0:n,0:n].astype(float); x+=1.6*band(n,2,9,31); y+=2.2*band(n,2,10,32); H=n/rows; W=n/cols; r=np.floor(y/H).astype(int)%rows; xs=x+(r%2)*W/2; c=np.floor(xs/W).astype(int)%cols; idn=r*64+c; a=rid(idn,1); b=rid(idn,2); u=(xs/W)%1; y2=(y+(b-.5)*9)%n; v=((y2/H)%1)
    arch=np.sqrt(sat(1-(2*u-1)**2*.92)); lipc=1-.5*(1-(1-(2*u-1)**2)); h=arch*15+v*13+(a-.5)*3; low=st(.0,.05,v)*st(1.,.985,v); round_=st(0,.12,1-v-(np.abs(2*u-1)**2.6)*.30); h=h*(.25+.75*round_)
    fine=band(n,60,300,33); mid=band(n,8,40,34); big=fft_noise(n,2.3,35); h+=.45*fine+.8*mid; gap=st(.10,.0,np.minimum(u,1-u)); h-=gap*7; brk=(rid(idn,5)>.93)*st(.45,.75,v+.15*mid); h-=brk*9
    ao=sat(.6+(h-blur(h,10))*.045); col=lerp(np.ones((n,n,3))*hx('8c3f26'),hx('b8603a')*np.ones(3),a); col=lerp(col,hx('5f2c22')*np.ones(3),(b>.72)*.8); col=lerp(col,hx('a98663')*np.ones(3),(rid(idn,6)>.9)*.6); col*=(1+.09*fine+.1*mid)[...,None]; col=lerp(col,hx('2c211b')*np.ones(3),sat(gap+(1-round_)*.9)*.8); col=lerp(col,col*.42,st(.2,1.8,big)*.55); col=lerp(col,hx('5a5a34')*np.ones(3),st(1.1,2.1,-big+.6*mid)*.6)
    col*=(.38+.72*ao)[...,None]; save('teja',col,h,.72+.1*mid*.5-.1*round_,.24)
def yeso(n=1024):
    big=fft_noise(n,2.5,41); mid=band(n,6,30,42); fine=band(n,60,320,43); tro=band(n,14,60,44,ax=1.8,ay=.6); h=.9*mid+.6*tro+.35*fine; crack=np.abs(fft_noise(n,2.7,45)); cr=st(.028,.004,crack)*st(-.2,.9,big); fall=st(1.25,1.45,big+.35*mid); d,idn,u,v=blocks(n,20,7,46,gap=5); br=st(0,4,d); h=h*(1-fall)+fall*(-9+br*4+fine*.6)-cr*3.5
    col=np.ones((n,n,3))*hx('d2c2a2'); col*=(1+.045*fine+.06*mid+.07*big)[...,None]; dirt=st(.0,2.2,-big+.4*mid); col=lerp(col,hx('8a7350')*np.ones(3),dirt*.5); run=st(.4,2.,band(n,10,60,47,ax=1.,ay=.05)); col=lerp(col,hx('6e5b41')*np.ones(3),run*.35); brick=lerp(np.ones((n,n,3))*hx('8d5a40'),hx('a8745200'[:6])*np.ones(3),rid(idn,3)); brick=lerp(brick,hx('9c917c')*np.ones(3),1-br); col=lerp(col,brick,fall); col=lerp(col,hx('4a3b2a')*np.ones(3),cr*.75)
    ed=sat(np.abs(blur(fall,3)-fall)*2); col=lerp(col,hx('5a4833')*np.ones(3),ed*.5); save('yeso',col,h,.88-.05*fine*.3,.34,(80,82))
def madera(n=512):
    g=band(n,10,130,51,ax=1.,ay=.035); g2=band(n,3,20,52,ax=1.,ay=.05); fine=band(n,60,250,53); w=fft_noise(n,2.4,54); h=1.5*g+1.2*g2+.3*fine; ck=st(1.4,2.2,-band(n,8,60,55,ax=1.,ay=.02)); h-=ck*7; col=np.ones((n,n,3))*hx('553823'); col*=(1+.17*g+.12*g2+.05*fine)[...,None]; col=lerp(col,hx('7d6a57')*np.ones(3),st(.2,1.8,w)*.45); col=lerp(col,hx('170e08')*np.ones(3),ck*.9); save('madera',col,h,.78+.04*g,.34)
def adoquin(n=1024):
    k=26; r=R(61); P=np.array([((i+.5+(j%2)*.5+r.uniform(-.2,.2))/k,(j+.5+r.uniform(-.18,.18))/k) for j in range(k) for i in range(k)])*n; best=np.full((n,n),1e9); sec=np.full((n,n),1e9); idn=np.zeros((n,n),int); y,x=np.mgrid[0:n,0:n].astype(float); x+=2*band(n,6,30,62); y+=2*band(n,6,30,63)
    cell=n/k
    for m,(px,py) in enumerate(P):
        dx=(x-px+n/2)%n-n/2; dy=(y-py+n/2)%n-n/2
        d=(np.abs(dx)**2.6+np.abs(dy*1.08)**2.6)**(1/2.6); a=d<best; sec=np.where(a,best,np.minimum(sec,d)); idn[a]=m; best=np.where(a,d,best)
    e=(sec-best); edge=st(1,11,e); a=rid(idn,1); fine=band(n,60,300,64); mid=band(n,8,40,65); big=fft_noise(n,2.3,66); dome=np.sqrt(sat(1-(best/(cell*.72))**2)); h=edge*(4+9*dome+(a-.5)*5)+.5*fine*edge+.6*mid; ao=sat(.6+(h-blur(h,8))*.05); col=np.ones((n,n,3))*hx('6d6258')*(.65+.6*a)[...,None]; col=lerp(col,col*np.array([1.15,.95,.8]),rid(idn,2)); col*=(1+.07*fine+.08*mid)[...,None]; mud=st(-.1,1.5,big+.5*mid+1.1*(1-edge)-.5); col=lerp(col,hx('3d2d20')*(1+.12*fine)[...,None],mud*.85); h=h*(1-.55*mud)+mud*3; col*=(.42+.66*ao)[...,None]; save('adoquin',col,h,.62-.12*edge+.2*mud,.3)
def campo(n=1024):
    big=fft_noise(n,2.2,71); mid=band(n,6,40,72); fine=band(n,60,330,73); bl=band(n,50,240,74,ax=1.4,ay=.55); g=st(-.5,.7,big+.5*mid); h=(1-g)*(1.6*mid+.7*fine-2*st(1,2,band(n,14,50,75)))+g*(2.4*bl+1.2*fine+2); peb=st(1.7,2.2,band(n,26,70,76))*(1-g); h+=peb*6; col=np.ones((n,n,3))*hx('4a3524')*(1+.14*mid+.1*fine)[...,None]; gr=lerp(np.ones((n,n,3))*hx('3d3a20'),hx('6b5c34')*np.ones(3),sat(.45+.28*bl+.15*fine)); col=lerp(col,gr,g*.92); col=lerp(col,hx('877a6a')*np.ones(3),peb); ao=sat(.62+(h-blur(h,6))*.09); col*=(.45+.62*ao)[...,None]; save('campo',col,h,.9-.1*peb,.36,(78,80))
def nubes(n=512):
    b=fft_noise(n,3.3,81); c=np.zeros((n,n))
    def wor(k,s):
        r=R(s); P=r.uniform(0,n,(k*k,2)); y,x=np.mgrid[0:n,0:n]; best=np.full((n,n),1e9)
        for px,py in P: best=np.minimum(best,((x-px+n/2)%n-n/2)**2+((y-py+n/2)%n-n/2)**2)
        return 1-sat(np.sqrt(best)/(n/k*1.05))
    w=wor(5,1)*.55+wor(10,2)*.28+wor(21,3)*.17; z=lambda a:sat(.5+a*.19); d=wor(14,4)*.5+wor(30,5)*.3+.2*z(band(n,30,150,82)); w=(w-w.min())/np.ptp(w); d=(d-d.min())/np.ptp(d); r=sat(z(b)*.62+w*.5-.06); wi=z(fft_noise(n,3.0,83,ax=.32,ay=1.7)); cv2.imwrite(O+'esc-ruido.webp',(np.stack([wi,d,r],-1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88]); print('ruido',os.path.getsize(O+'esc-ruido.webp')//1024)
if __name__=='__main__':
    t=sys.argv[1:] or 'muro losa teja yeso madera adoquin campo nubes'.split()
    for k in t:
        if k=='muro': sillar('muro',1024,14,7,100,'9a8a76')
        elif k=='losa': sillar('losa',1024,7,5,200,'8d8071',moss=.35,paving=True)
        else: globals()[{'teja':'tejas'}.get(k,k)]()
