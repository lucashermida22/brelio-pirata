"""La escena del dragón, plano a plano. Todo sale de aquí: cámara, vuelo, postura y sol de cada imagen.
   python3 guion.py ver <plano> t1,t2,...    imágenes sueltas en la nube
   python3 guion.py graba guion.bin [planos]  lo que lee la app del Mac (orden «escena»); el segundo guion, aspectos.bin, lleva aspectos,fuego"""
import sys,json,numpy as np
from guion_util import *
def marco(e,w,h):
    M=np.zeros(56,'f4');c=np.array(e['cam'],float);z=np.array(e['mira'],float)-c;d=np.linalg.norm(z);z/=d;x=np.cross(z,[0,1,0]);x/=np.linalg.norm(x);y=np.cross(x,z);q=R(e.get('rollo',0));x,y=x*np.cos(q)+y*np.sin(q),y*np.cos(q)-x*np.sin(q)
    tx=np.tan(R(e['fov'])/2);ty=tx*h/w;M[0:3]=c;M[4:7]=x*tx;M[7]=e.get('lente',.05);M[8:11]=y*ty;M[12:15]=z;M[15]=e.get('foco') or (np.array(e['pos'])-c)@z
    el=R(12.876);a=R(e.get('sol',335));s=np.array([np.sin(a)*np.cos(el),np.sin(el),-np.cos(a)*np.cos(el)]);M[16:19]=s;M[19]=np.cos(R(.27));M[20:23]=e.get('luz',[4.14,3.70,2.386])
    M[24:28]=[e.get('bruma',2.2e-5),700,1,np.arctan2(s[2],s[0])-R(49.438)];M[28:40]=np.c_[rot(*e['giro']),e['pos']].ravel();M[40:44]=[0,134,407652/3,J['alt']]
    M[44:48]=[e.get('expo',1.5),1.5,2*tx/w,e.get('rebotes',5)];
    if 'fuego' in e:b,dd,f=e['fuego'];M[20:23]=b;M[23]=f;M[24:27]=dd
    M[48:52]=[781000-J['cx'],-(4732944-J['cy']),1/6144,1];return M
from planos import PLANOS   # nombre -> (duración, función t -> estado)
def estados(nombre,t,obt=.5):
    dur,f=PLANOS[nombre];h=obt/FPS/2;return f(t-h),f(t+h)
def imagen(nombre,t,n=16,w=640,h=360,nom=None,**extra):
    import g,cv2
    a,b=estados(nombre,t);a.update(extra);b.update(extra);A,B=marco(a,w,h),marco(b,w,h);H=np.stack([DR.huesos(DR.mundo(a['postura'])),DR.huesos(DR.mundo(b['postura']))]);nom=nom or f'{nombre}{t:.2f}'
    M=[]
    for i in range(n):
        k=(i+.5)/n*.999;m=A+(B-A)*k;m[40]=k;m[52:56]=np.array([w,h,i*7919+1+int(t*1000)*31,i],'u4').view('f4');M.append(m)
    np.array(M).tofile(f'/tmp/{nom}.pl');H.tofile(f'/tmp/{nom}.h');P=g.motor();P.stdin.write(f'/tmp/{nom}.pl /tmp/{nom}.raw /tmp/{nom}.h\n');P.stdin.flush();P.stdout.readline()
    im,_=g.revela(f'/tmp/{nom}.raw',w,h,a.get('expo',1.5));im=np.ascontiguousarray(im);return im
if __name__=='__main__':
    import cv2
    if sys.argv[1]=='ver':
        n=int(sys.argv[5]) if len(sys.argv)>5 else 12;s=sys.argv[4] if len(sys.argv)>4 else '640x360';w,h=map(int,s.split('x'))
        I=[imagen(sys.argv[2],float(t),n,w,h) for t in sys.argv[3].split(',')];c=3 if len(I)>4 else 2 if len(I)>1 else 1
        while len(I)%c:I.append(I[0]*0)
        cv2.imwrite(f'/tmp/v/{sys.argv[2]}.jpg',np.vstack([np.hstack(I[i:i+c]) for i in range(0,len(I),c)]),[1,92])
    else:
        N=[(k,int(round(PLANOS[k][0]*FPS))) for k in (sys.argv[3].split(',') if len(sys.argv)>3 else ('abre','roza','quieto'))];T=sum(n for _,n in N);M=np.zeros((T,2,56),'f4');H=np.zeros((T,2,134,3,4),'f4');i=0
        for k,n in N:
            for q in range(n):
                for s,e in enumerate(estados(k,q/FPS)):M[i,s]=marco(e,16,9);H[i,s]=DR.huesos(DR.mundo(e['postura']))
                i+=1
        with open(sys.argv[2],'wb') as f:f.write(np.array([0x4e495547,T,134,FPS]+[0]*12,'u4').tobytes());f.write(M.tobytes());f.write(H.tobytes())
        print(N,T,sum(n for _,n in N)/FPS)
