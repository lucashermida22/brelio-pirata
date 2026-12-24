import numpy as np
P=np.load('P.npy',mmap_mode='r');R_=np.hypot(P[:,0,0],P[:,0,2]);A_=np.degrees(np.arctan2(P[2000,:,0],-P[2000,:,2]))%360
_d=(A_-210)%360;_d[0]=0;Y=np.array(P[...,1])
def alto(x,z):
    "altura del suelo en x este, z sur (metros desde el centro)"
    x=np.asarray(x,float);z=np.asarray(z,float);r=np.hypot(x,z);a=(np.degrees(np.arctan2(x,-z))-210)%360
    i=np.clip(np.searchsorted(R_,r)-1,0,len(R_)-2);f=np.clip((r-R_[i])/(R_[i+1]-R_[i]),0,1);j=np.clip(np.searchsorted(_d,a,'right')-1,0,len(_d)-1);k=(j+1)%len(_d);dj=(_d[k]-_d[j])%360;g=(a-_d[j])/np.where(dj==0,1,dj)
    return (Y[i,j]*(1-g)+Y[i,k]*g)*(1-f)+(Y[i+1,j]*(1-g)+Y[i+1,k]*g)*f
if __name__=='__main__':
    import cv2
    n=1000;S=3500;q=(np.arange(n)+.5)/n*2*S-S;X,Z=np.meshgrid(q,q);H=alto(X,Z);s=2*S/n
    gy,gx=np.gradient(H,s);N=np.stack([-gx,np.ones_like(gx),-gy],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
    el=np.radians(12.876);out=[]
    for az in(335,):
        a=np.radians(az);L=np.array([np.sin(a)*np.cos(el),np.sin(el),-np.cos(a)*np.cos(el)]);d=N@L
        so=np.zeros_like(H,bool)
        for t in np.arange(8,4000,10.):so|=alto(X+L[0]*t,Z+L[2]*t)>H+L[1]*t
        c=np.where(so,.15,.25+.75*np.clip(d,0,1));im=np.repeat((c*255)[...,None],3,2).astype('u1').copy()
        for h in range(-1200,800,100):
            m=((H>h)!=(np.roll(H,1,0)>h))|((H>h)!=(np.roll(H,1,1)>h));im[m]=(im[m]*.5+np.array([200,120,0] if h!=0 else [0,0,255])*.5).astype('u1')
        for g in(210,240,270):
            b=np.radians(g);cv2.line(im,(500,500),(int(500+np.sin(b)*500),int(500-np.cos(b)*500)),(0,200,0),1)
        for t in range(-3000,3001,1000):cv2.putText(im,str(t),(int((t+S)/s),12),0,.4,(0,255,255));cv2.putText(im,str(t),(0,int((t+S)/s)),0,.4,(0,255,255))
        cv2.imwrite('/tmp/v/mapa.png',im)
