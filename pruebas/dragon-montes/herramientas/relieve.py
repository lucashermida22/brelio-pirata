# Relieve real (IGN) con detalle añadido por debajo de los 5 m: canales en la linea de caida, estratos y nieve que rellena.
import numpy as np,cv2,sys
from numba import njit,prange
X0,Y1,N=771000,4738000,8000          # cerca: 20x20 km a 2.5 m; fila 0 = norte
@njit(parallel=True,fastmath=True)
def lic(n,ux,uy,L,z):
    H,W=n.shape;o=np.empty_like(n)
    for y in prange(H):
        for x in range(W):
            s=n[y,x];k=1.
            for g in (-1.,1.):
                px=x+.5;py=y+.5
                for i in range(L):
                    a=min(max(int(px),0),W-1);b=min(max(int(py),0),H-1);px+=g*ux[b,a]*z;py+=g*uy[b,a]*z
                    a=int(px);b=int(py)
                    if a<0 or b<0 or a>=W or b>=H:break
                    w=1-(i+1)/(L+1);s+=n[b,a]*w;k+=w
            o[y,x]=s/k
    return o
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def un(a):a-=a.mean();a/=a.std();return a
def grueso(rng,sh,k):
    s=(sh[0]//k+4,sh[1]//k+4);a=cv2.resize(rng.standard_normal(s,np.float32),(s[1]*k,s[0]*k),interpolation=cv2.INTER_CUBIC);return a[k:k+sh[0],k:k+sh[1]].copy()
def pendiente(h,r):
    gy,gx=np.gradient(h,r);return gx,gy
def viste(h,r,semilla,fuerza=1.):
    rng=np.random.default_rng(semilla);sh=h.shape
    gx,gy=pendiente(G(h,20/r),r);s=np.sqrt(gx*gx+gy*gy);i=1/(s+1e-3);ux=(gx*i).astype('f4');uy=(gy*i).astype('f4')
    roca=sm(.55,1.15,G(s,1.5))*fuerza
    a=un(lic(rng.standard_normal(sh,np.float32),ux,uy,14,1.));b=un(lic(un(grueso(rng,sh,4)),ux,uy,16,2.5));c=un(lic(un(grueso(rng,sh,10)),ux,uy,18,5.))
    f=un(grueso(rng,sh,3))*.5+un(grueso(rng,sh,7))+un(grueso(rng,sh,16))*1.3
    yy,xx=np.mgrid[0:sh[0],0:sh[1]].astype('f4');q=h+.22*r*xx-.13*r*yy+un(grueso(rng,sh,60))*14+f*1.4;del xx,yy
    def sierra(p):t=q/p;t-=np.floor(t);return np.where(t<.72,t/.72,(1-t)/.28)-.5
    est=sierra(13.)*2.2+sierra(41.)*5.
    mod=sm(-.6,.9,un(grueso(rng,sh,90)))
    d=(.55*a+1.5*(.6-np.abs(b))+3.4*(.7-np.abs(c)))*(1.1-.5*mod)+est*(.35+.75*mod)+f*.55
    k=r/2.5;a2=a+b*.8;d*=roca*min(1,1/k**.3);del a,b,c,q,est,mod
    h2=h+d.astype('f4');del d
    # nieve: donde la ladera la aguanta, mas en los huecos
    gx,gy=pendiente(G(h2,max(.8,3/r)),r);s=np.sqrt(gx*gx+gy*gy)
    hueco=np.clip((G(h2,10/r)-h2)/2.2,-1.3,1.3)*.16+np.clip((G(h2,45/r)-h2)/12.,-1.2,1.2)*.12
    m=1.2-s*.68+hueco*(.35+.65*sm(.35,.8,s))+a2*.045*roca+f*.02+sm(2100,3100,h)*.08-(1-sm(1500,2300,h))*.32
    m=np.clip(m,0,1);n=sm(.42,.75,G(m.astype('f4'),1.2))
    h2=h2*(1-n*.8)+(G(h2,9/r)+.25)*n*.8
    return h2.astype('f4'),(np.clip(m,0,1)*255).astype('u1')
if __name__=='__main__':
    A=np.load('../A5.npy')[:,:6000];B=np.load('../B5.npy');T=np.concatenate([A,B],1);del A,B   # 735..805 km, 4710..4740
    T=np.where(T<100,0,T);G25=np.load('../G25.npy')
    # hueco de Francia: relleno con el de 25 m si tiene, si no valle bajo
    g=cv2.resize(G25[int((4750000-4740000)/25):int((4750000-4710000)/25),int(35000/25):int(105000/25)],(T.shape[1],T.shape[0]),interpolation=cv2.INTER_CUBIC) if G25.shape==(2400,4800) else 0
    T=np.where(T<100,g,T)
    c=int((X0-735000)/5);f=int((4740000-Y1)/5);C=T[f:f+N//2,c:c+N//2]
    h=cv2.warpAffine(C,np.float32([[.5,0,-.25],[0,.5,-.25]]),(N,N),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    h,m=viste(h,2.5,1);np.save('h0.npy',h);np.save('m0.npy',m)
    F=cv2.resize(T,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);F,m=viste(F,10.,2,.7);np.save('h1.npy',F);np.save('m1.npy',m)
    _,m=viste(G25.astype('f4'),25.,3,.0);np.save('h2.npy',np.maximum(G25,300));np.save('m2.npy',m)
