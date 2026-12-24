import json,numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw
import geo
r=np.radians;W,H=geo.W,geo.HH;S,ga=geo.texel()
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
C=np.load('dia_20261014_1.npy').astype('f4')
hay=C.sum(-1)>0
# sin dato (esquinas del horizonte): el vecino mas cercano, suavizado
i=nd.distance_transform_edt(~hay,return_distances=False,return_indices=True);C=C[i[0],i[1]]
for c in range(3): C[...,c]=np.where(hay,C[...,c],nd.gaussian_filter(C[...,c],(3,40)))
# quita el velo azul del aire (el aire lo pone el sombreador); mas en los bordes de la pasada
for c,(o) in enumerate((.018,.036,.074)): C[...,c]=np.maximum(C[...,c]-o,.002)/(1-o)
L=C@np.array([.3,.5,.2],'f4');mx,mn=C.max(-1),C.min(-1)
nube=sst(.10,.55,mn)*sst(.35,.75,mn/np.maximum(mx,.01))
def uv(P):
    x=P@geo.E;y=P@geo.N;z=P@geo.P;az=np.degrees(np.arctan2(x,y))%360
    g=np.arccos(np.clip(z,-1,1));de=np.degrees(np.arctan2((geo.RT+geo.H)-geo.RT*np.cos(g),geo.RT*np.sin(g)))
    return (az-(geo.AZ0-geo.DA))/(2*geo.DA)*W,(de-geo.D0)/(geo.D1-geo.D0)*H
# mar: tierra de Natural Earth
G=100;im=Image.new('L',(60*G,40*G),0);d=ImageDraw.Draw(im)   # rejilla de longitud -35..25 y latitud 22..62
for f in json.load(open('land.json'))['features']:
    g=f['geometry']
    for p in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]):
        for k,an in enumerate(p):
            a=np.array(an)
            if a[:,0].max()<-35 or a[:,0].min()>25 or a[:,1].max()<22 or a[:,1].min()>62: continue
            d.polygon([((x+35)*G,(62-y)*G) for x,y in a.tolist()],fill=0 if k else 255)
la,lo=np.degrees(np.arcsin(S[...,2])),np.degrees(np.arctan2(S[...,1],S[...,0]))
tierra=nd.map_coordinates(np.asarray(im,'f4')/255,[(62-la)*G,(lo+35)*G],order=1,mode='nearest')
mar=(1-tierra)*(1-nube)
# relieve de nubes y sombras largas con el sol del atardecer
AZS,EL=293.,9.
az=r(AZS);s0=np.cos(az)*geo.N+np.sin(az)*geo.E   # hacia el sol, en horizontal
Sh=S[1::2,1::2];h=nd.gaussian_filter(nube,1)[1::2,1::2]*(.35+.65*nd.gaussian_filter(nube,(6,10))[1::2,1::2])*7.+np.clip(nd.gaussian_filter(L-nd.gaussian_filter(L,(8,8)),.8)[1::2,1::2]*6,-1,1)*.6*sst(.0,.4,nube[1::2,1::2])
t=s0-(Sh@s0)[...,None]*Sh;t/=np.linalg.norm(t,axis=-1,keepdims=True)
Q=Sh+t*(2/geo.RT);x1,y1=uv(Q/np.linalg.norm(Q,axis=-1,keepdims=True));x0,y0=uv(Sh);dx,dy=(x1-x0)/4,(y1-y0)/4  # px (media resolucion) por km
yy,xx=np.mgrid[0:H//2,0:W//2].astype('f4');som=np.zeros_like(h);te=np.tan(r(EL))
for km in (1,1.6,2.4,3.4,4.6,6,8,10.5,14,18,23,29,36):
    q=nd.map_coordinates(h,[yy+dy*km,xx+dx*km],order=1,mode='nearest');som=np.maximum(som,sst(.0,.8,q-h-km*te))
a=nd.map_coordinates(h,[yy+dy*1.2,xx+dx*1.2],order=1,mode='nearest');b=nd.map_coordinates(h,[yy-dy*1.2,xx-dx*1.2],order=1,mode='nearest')
rel=np.clip(np.sin(r(EL))+ (b-a)/2.4*np.cos(r(EL))*.9,0.02,1.2)*(1-.88*som)   # cara al sol = mas luz
up=lambda q:np.asarray(Image.fromarray(q.astype('f4')).resize((W,H),Image.BICUBIC))
rel=np.clip(up(rel),0,1);print('rel',np.percentile(rel,[1,50,90,99]))
R=np.load('noche.npy');R=np.sort(np.where(np.isnan(R),0,R),0)[-2];R=np.maximum(R-nd.minimum_filter(nd.gaussian_filter(R,2),(61,61))-.18,0)
R=R*(1.6)-nd.gaussian_filter(R,1.6)*.6;luz=np.clip(np.maximum(up(R),0)/60,0,1)**.4
luz*=1-.8*nube
Image.fromarray((np.sqrt(np.clip(C,0,1))*255+.5).astype('u1')).save('tierra-dia.webp',quality=88,method=4)
Image.fromarray((np.stack([luz,rel,mar],-1)*255+.5).astype('u1')).save('tierra-luz.webp',quality=90,method=4)
for n in('dia','luz'): Image.open(f'tierra-{n}.webp').resize((1366,683)).save(f'mira-{n}.jpg')
