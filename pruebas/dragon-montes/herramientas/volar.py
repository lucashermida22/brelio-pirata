# el vuelo de main.blood (fn marco), para verlo en la nube
from g import *
def vuela(t,ini=0.):
    a=R(az-1.33*t);vi=np.array([np.sin(a),0,-np.cos(a)]);la=np.array([np.cos(a),0,np.sin(a)]);b=R(az+75);dr=np.array([np.sin(b),0,-np.cos(b)])*14*t+[0,1.2*np.sin(.7*t),0]
    return dict(cam=dr-vi*(50-.8*t)+[0,6,0],mira=dr+[0,2.2,0]+la*1.2,sol=az+95,yaw=az+75,roll=-16+3*np.sin(.5*t),f=(6+t*18)%89,fov=40),dr
def marco(t,**k):
    p,dr=vuela(t);j=json.load(open('b3/t.json'));M,_=marcos(**{**{q:j[q] for q in('alt','cx','cy')},**p,'n':1,**k});M=M[0];M[31],M[35],M[39]=dr;return M
