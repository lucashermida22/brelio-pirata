import json,numpy as np
from scipy.interpolate import CubicSpline,PchipInterpolator
from glb import D as Dragon
from suelo import alto
R=np.radians;J=json.load(open('t.json'));DR=Dragon('/tmp/eng/animations/dragon/assets/dragon.glb');FPS=30
def curva(*k,suave=True):
    t=[q[0] for q in k];v=np.array([q[1] for q in k],float)
    if len(t)==1:return lambda x:v[0]
    f=(CubicSpline(t,v,bc_type='natural') if suave and len(t)>2 else PchipInterpolator(t,v,axis=0));return lambda x:f(min(max(x,t[0]),t[-1]))
def ss(a,b,x):x=min(max((x-a)/(b-a),0),1);return x*x*(3-2*x)
def az(a):return np.array([np.sin(R(a)),0,-np.cos(R(a))])
def rot(yaw,cab,ala):
    y,p,r=R([180-yaw,-cab,ala]);cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])
