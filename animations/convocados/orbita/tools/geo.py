import numpy as np
RT=6371.;H=400.;LA,LO,AZ0=39.5,7.0,280.
DA=50.;D0=np.degrees(np.arccos(RT/(RT+H)));D1=59.;W,HH=4096,2048
r=np.radians
def xyz(la,lo): la,lo=r(la),r(lo);return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
P=xyz(LA,LO);E=np.array([-np.sin(r(LO)),np.cos(r(LO)),0]);N=np.cross(P,E)
def texel():
    "direccion unitaria (centro de la Tierra) de cada texel"
    az=r(AZ0-DA+2*DA*(np.arange(W)+.5)/W);v=(np.arange(HH)+.5)/HH
    de=r(D0+(D1-D0)*v)   # bajo la horizontal
    na=np.pi/2-de; s=np.clip((RT+H)/RT*np.sin(na),0,1);ga=np.arcsin(s)-na
    c,s=np.cos(ga)[:,None,None],np.sin(ga)[:,None,None]
    return (c*P+s*(np.cos(az)[None,:,None]*N+np.sin(az)[None,:,None]*E)).astype('f4'),ga
