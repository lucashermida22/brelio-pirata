import numpy as np,json,subprocess,sys,cv2
R=np.radians
def rot(y,p,r):
    y,p,r=R([y,p,r]);cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])
D=dict(w=640,h=360,n=16,cam=(0,3,-30),mira=(0,0,0),rollo=0,fov=45,foco=None,lente=.05,sol=240,yaw=0,pitch=0,roll=0,f=20,obt=.5,vel=(0,0,0),ritmo=1.,bruma=2.2e-5,alto=700,ray=1.,rebotes=5,alt=2800,tope=1.5,giro=0,semilla=1,cx=0,cy=0,orto=1.)
def marcos(**k):
    p={**D,**k};o=[];n=p['n'];v=np.array(p['vel'],float)
    for i in range(n):
        t=((i+.5)/n-.5)*p['obt']/24;M=np.zeros(56,'f4');c=np.array(p['cam'],float);a=np.array(p['mira'],float);z=a-c;d=np.linalg.norm(z);z/=d
        x=np.cross(z,[0,1,0]);x/=np.linalg.norm(x);y=np.cross(x,z);q=R(p['rollo']);x,y=x*np.cos(q)+y*np.sin(q),y*np.cos(q)-x*np.sin(q);tx=np.tan(R(p['fov'])/2);ty=tx*p['h']/p['w'];foco=p['foco'] or d
        M[0:3]=c+v*t;M[4:7]=x*tx;M[7]=p['lente'];M[8:11]=y*ty;M[12:15]=z;M[15]=foco
        el=R(12.876);az=R(p['sol']);s=np.array([np.sin(az)*np.cos(el),np.sin(el),-np.cos(az)*np.cos(el)]);M[16:19]=s;M[19]=np.cos(R(.27));M[20:23]=[4.14,3.70,2.386]
        M[24:28]=[p['bruma'],p['alto'],p['ray'],np.arctan2(s[2],s[0])-R(49.438)]
        r=rot(180-p['yaw'],p['pitch'],p['roll']);m=np.c_[r,v*t];M[28:40]=m.ravel();fr=(p['f']+t*30*p['ritmo'])%90;M[40:44]=[fr,134,407652/3,p['alt']]
        M[44:48]=[1,p['tope'],2*tx/p['w'],p['rebotes']];M[48:52]=[781000-p['cx'],-(4732944-p['cy']),1/6144,p['orto']];M[52:56]=np.array([p['w'],p['h'],i*7919+p['semilla'],i],'u4').view('f4');o.append(M)
    return np.array(o),p
def aces(x):
    A=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]]);B=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]])
    v=x@A.T;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return np.clip(v@B.T,0,1)
def revela(f,w,h,ex=1.):
    a=np.fromfile(f,'f4').reshape(h,w,4);a=a[...,:3]/a[...,3:];return (aces(a*ex)**(1/2.2)*255+.5).astype('u1')[...,::-1],a
_P=None
def motor():
    global _P
    if _P is None:_P=subprocess.Popen(['./cpu','.'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1);_P.stdout.readline()
    return _P
def saca(d,nom,ex=1.,**k):
    j=json.load(open('t.json'));M,p=marcos(**{**{q:j[q] for q in('alt','cx','cy')},**k});M.tofile(f'/tmp/{nom}.pl');P=motor();P.stdin.write(f'/tmp/{nom}.pl /tmp/{nom}.raw\n');P.stdin.flush();print(nom,P.stdout.readline().strip(),flush=True)
    im,_=revela(f'/tmp/{nom}.raw',p['w'],p['h'],ex*1.5);im=np.ascontiguousarray(im);cv2.imwrite(f'/tmp/{nom}.png',im);return im
