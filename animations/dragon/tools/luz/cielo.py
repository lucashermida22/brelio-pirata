# El cielo del motor propio (fórmula CIELO), en coma flotante. panorama(sol) -> 512x1024x3, u=atan2(z,x)/2pi+.5, v=acos(y)/pi
import numpy as np
from scipy.ndimage import map_coordinates
def panorama(sol,h,R):
    n=R.shape[1]; w=2*h
    u=(np.arange(w)+.5)/w; v=(np.arange(h)+.5)/h; U,Vv=np.meshgrid(u,v); a=(U-.5)*2*np.pi; b=Vv*np.pi; d=np.stack([np.cos(a)*np.sin(b),np.cos(b),np.sin(a)*np.sin(b)],-1); y=np.maximum(d[...,1],0)[...,None]; mu=np.clip(d@sol,0,1)[...,None]
    def fbm(x,z):
        r=0;w_=.5
        for i in range(5): r=r+w_*map_coordinates(R[2],[np.mod(x,1)*n-.5,np.mod(z,1)*n-.5,np.full(x.shape,np.mod(.13*i,1)*n-.5)],order=1,mode='grid-wrap'); x,z=1.6*x-1.2*z,1.2*x+1.6*z; w_*=.5
        return r
    sm=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1)); C=lambda *c:np.array(c)
    c=C(.30,.52,1.02)*(.55+.45*y)+C(.62,.55,.46)*(1-y)**3.5+C(1.5,1.02,.58)*mu**7+C(5,3.6,2.2)*mu**60+C(60,44,28)*mu**1400
    k=.21/(y[...,0]+.16); qx=d[...,0]*k; qz=d[...,2]*k; g=fbm(qx*1.7,qz*1.7)*.35; f=fbm(qx+g,qz+g); f2=fbm(qx+sol[0]*.035+g,qz+sol[2]*.035+g); m=sm(.43,.68,f)*sm(.02,.2,y[...,0]); luz=np.exp(-np.maximum(0,f2-.4)*7)[...,None]
    nu=C(.62,.7,.86)*(.5+.4*y)+C(2.3,1.62,1.)*luz*(.35+1.6*mu**5); c=c+(nu-c)*(m*.85)[...,None]; s=np.clip(-d[...,1:2]*12,0,1); return (c+(C(.16,.19,.2)-c)*s).astype(np.float32)

def de_fotos(assets,h=256):
    """El cielo que pinta hoy el motor: cielo.webp y sierra.webp (../cielo.py)."""
    from PIL import Image
    w=2*h; F=np.asarray(Image.open(assets+'/cielo.webp').convert('RGB').resize((w,h//2),Image.BOX))/255.; M=np.asarray(Image.open(assets+'/sierra.webp').convert('RGBA'))/255.
    j,i=np.meshgrid(np.arange(h),np.arange(w),indexing='ij'); a=((i+.5)/w*2-1)*180; e=90-(j+.5)/h*180; c=F[np.minimum(j,h//2-1),i]**2*6
    x=np.mod((a-105)/360,1)*2.25; y=(21-e)/25; m=(x>0)&(x<1)&(y>0)&(y<1); r=M[np.clip(y*M.shape[0],0,M.shape[0]-1).astype(int),np.clip(x*M.shape[1],0,M.shape[1]-1).astype(int)]; al=(r[...,3]*m)[...,None]; c=c+(r[...,:3]**2*4-c)*al
    s=np.clip(-np.sin(np.radians(e))*12-.4,0,1)[...,None]; return (c+(np.array([.16,.19,.2])-c)*s).astype(np.float32)
