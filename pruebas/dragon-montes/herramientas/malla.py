# Malla en abanico alrededor del dragon: triangulos del tamaño que se ve, sin cambios de detalle ni costuras.
import numpy as np,sys,json
from numba import njit,prange
cx,cy,alt,az,abre,paso,sal=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3]),np.radians(float(sys.argv[4])),np.radians(float(sys.argv[5])),float(sys.argv[6]),sys.argv[7]
# capas: h, m, x de la primera columna, y de la primera fila (norte), res
K=[(np.load('h0.npy',mmap_mode='r'),np.load('m0.npy',mmap_mode='r'),771000,4738000,2.5),(np.load('h1.npy',mmap_mode='r'),np.load('m1.npy',mmap_mode='r'),735000,4740000,10.),(np.load('h2.npy',mmap_mode='r'),np.load('m2.npy',mmap_mode='r'),700000,4750000,25.)]
dth=paso/1000
na=int(abre/dth);nb=int((2*np.pi-abre)/(dth*7));th=np.concatenate([az-abre/2+np.arange(na)*dth,az+abre/2+np.arange(nb)*(2*np.pi-abre)/nb])
r=[15.]
while r[-1]<42000:r.append(r[-1]+(max(2.1*paso,r[-1]*dth*1.7) if r[-1]>350 else 6*paso))
r=np.array(r);print(len(th),len(r),len(th)*len(r)/1e6,'M')
@njit(parallel=True,fastmath=True)
def pon(h,m,x0,y1,res,X,Y,H,M,W,bor):
    n1,n0=h.shape
    for i in prange(X.shape[0]):
        for j in range(X.shape[1]):
            u=(X[i,j]-x0)/res-.5;v=(y1-Y[i,j])/res-.5
            d=min(u,v,n0-2-u,n1-2-v)*res
            if d<=0:continue
            w=min(d/bor,1.);w=w*w*(3-2*w);a=int(u);b=int(v);fu=u-a;fv=v-b
            z=(h[b,a]*(1-fu)+h[b,a+1]*fu)*(1-fv)+(h[b+1,a]*(1-fu)+h[b+1,a+1]*fu)*fv
            q=(m[b,a]*(1-fu)+m[b,a+1]*fu)*(1-fv)+(m[b+1,a]*(1-fu)+m[b+1,a+1]*fu)*fv
            H[i,j]=H[i,j]*(1-w)+z*w;M[i,j]=M[i,j]*(1-w)+q*w
S,C=np.sin(th),np.cos(th);X=cx+r[:,None]*S[None];Y=cy+r[:,None]*C[None]   # azimut: 0 norte, 90 este
H=np.full(X.shape,300.);M=np.full(X.shape,255.)
for h,m,x0,y1,res in K[::-1]:pon(np.asarray(h),np.asarray(m),x0,y1,res,X,Y,H,M,W=0,bor=1200.)
D=np.load('orto_d.npy',mmap_mode='r')
@njit(parallel=True,fastmath=True)
def fino(D,X,Y,H,M):
    for i in prange(X.shape[0]):
        for j in range(X.shape[1]):
            u=(X[i,j]-781000)/.75-.5;v=(4732944-Y[i,j])/.75-.5
            if u<2 or v<2 or u>8188 or v>8188:continue
            a=int(u);b=int(v);fu=u-a;fv=v-b;d=((D[b,a]*(1-fu)+D[b,a+1]*fu)*(1-fv)+(D[b+1,a]*(1-fu)+D[b+1,a+1]*fu)*fv)*.01
            w=min(min(u,v,8190-u,8190-v)/500,1.);k=1-min(max((M[i,j]/255-.35)/.3,0.),1.);H[i,j]+=w*d*(.18+.85*k)
fino(np.asarray(D),X,Y,H,M)
@njit(fastmath=True)
def az3(a,b,c,k):
    h=(a*374761393+b*668265263+c*2147483647+k*1274126177)&0xffffffff;h=((h^(h>>13))*1274126177)&0xffffffff;h=((h^(h>>16))*2246822519)&0xffffffff;return ((h^(h>>13))&0xffffff)/16777216.
@njit(parallel=True,fastmath=True)
def caras(X,Y,H,M,r,tam,amp):
    # roca partida: cada celda es un plano con su inclinación, a varios tamaños
    for i in prange(X.shape[0]):
        if r[i]>9000 or r[i]<200:continue
        for j in range(X.shape[1]):
            k=1-min(max((M[i,j]/255-.42)/.3,0.),1.)
            if k<=0:continue
            s=0.;h0=H[i,j]
            for e in range(len(tam)):
                T=tam[e]
                if T<r[i]*.0025:continue
                x=X[i,j]/T+e*31.7;y=Y[i,j]/T;z=h0/(T*1.5);a=int(np.floor(x));b=int(np.floor(y));c=int(np.floor(z));d1=9e9;v=0.;d2=9e9
                for q in range(27):
                    A=a+q%3-1;B=b+(q//3)%3-1;C=c+q//9-1
                    dx=x-A-az3(A,B,C,1);dy=y-B-az3(A,B,C,2);dz=z-C-az3(A,B,C,3);d=dx*dx+dy*dy+dz*dz
                    if d<d1:d2=d1;d1=d;v=dx*(az3(A,B,C,4)-.5)*2+dy*(az3(A,B,C,5)-.5)*2+(az3(A,B,C,6)-.5)*.9
                    elif d<d2:d2=d
                g=np.sqrt(d2)-np.sqrt(d1);s+=T*amp[e]*(v-.35*max(0.,1-g/.10))
            H[i,j]+=s*k
caras(X,Y,H,M,r,np.array([34.,13.,5.2,2.4]),np.array([.17,.2,.22,.2]))
P=np.stack([X-cx,H-alt-(r[:,None]**2)/(2*6371000*1.16),-(Y-cy)],-1).astype('f4')
du=np.roll(P,-1,1)-np.roll(P,1,1);dv=np.empty_like(P);dv[1:-1]=P[2:]-P[:-2];dv[0]=P[1]-P[0];dv[-1]=P[-1]-P[-2]
n=np.cross(du,dv);n*=np.sign(n[...,1:2]);n/=np.linalg.norm(n,axis=-1,keepdims=True)
# vertice de 16 B: posicion y un entero con normal (x,z a 12 bits) y nieve (8 bits)
q=np.clip(np.rint((n[...,[0,2]]*.5+.5)*4095),0,4095).astype('u4');e=q[...,0]|(q[...,1]<<12)|(np.clip(np.rint(M),0,255).astype('u4')<<24)
V=np.empty(P.shape[:2]+(4,),'u4');V[...,:3]=P.view('u4').reshape(P.shape);V[...,3]=e;V.tofile(sal+'/tv.bin')
nr,nc=P.shape[:2];i=(np.arange(nr-1)[:,None]*nc+np.arange(nc)[None]).astype('u4');j=(np.arange(nr-1)[:,None]*nc+(np.arange(nc)+1)[None]%nc).astype('u4')
np.stack([i,j,i+nc,j,j+nc,i+nc],-1).tofile(sal+'/ti.bin')
k=np.abs(X[0]-cx)+np.abs(Y[0]-cy);print('suelo bajo el dragon',H[0].mean(),'aire',alt-H[0].mean())
json.dump(dict(nr=nr,nc=nc,nv=nr*nc,nt=2*(nr-1)*nc,cx=cx,cy=cy,alt=alt),open(sal+'/t.json','w'))
