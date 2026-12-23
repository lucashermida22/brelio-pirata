#!/usr/bin/env python3
"""Prepara la zona Sierra con datos públicos del valle de Yosemite (fuentes y licencias en CREDITOS.md).
  pip install rasterio numpy scipy pillow
  python3 yosemite.py TRABAJO SALIDA      descarga a TRABAJO y deja los .webp en SALIDA; al final escribe la tabla `nivel` del río
"""
import math, os, sys
import numpy as np, rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from scipy import ndimage as nd
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES', GDAL_HTTP_USERAGENT='terrain-tools')
W, O = sys.argv[1:3]; os.makedirs(W, exist_ok=True); os.makedirs(O, exist_ok=True)
E0, N0, COTA, LADO, LEJOS = 267600, 4179400, 1200, 8192, 32768      # origen UTM 11N, altura cero, metros de cada mapa
USGS = '/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/'
CHM = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/'
S2 = '/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/'

def lee(u, lado, res, modo, nada=None):
    n = lado // res
    with rasterio.open(u) as d, WarpedVRT(d, crs='EPSG:32611', transform=from_origin(E0 - lado / 2, N0 + lado / 2, res, res), width=n, height=n, resampling=modo, **({} if nada is None else {'nodata': nada})) as v: return v.read()
def une(urls, lado, res, modo, vale):      # la primera tesela que tenga dato en cada punto
    o = None
    for u in urls:
        a = lee(u, lado, res, modo); m = vale(a)
        if o is None: o, ya = a.copy(), m
        else: k = m & ~ya; o[:, k] = a[:, k]; ya |= m
    return o
def guardado(n, hace):
    f = f'{W}/{n}.npy'
    if not os.path.exists(f): np.save(f, hace())
    return np.load(f)
alt = lambda a: a[0] > -100
dem = guardado('dem2', lambda: une([f'{USGS}1m/Projects/CA_YosemiteNP_2019_D19/TIFF/USGS_1M_11_{t}_CA_YosemiteNP_2019_D19.tif' for t in ('x26y418', 'x26y419', 'x27y418', 'x27y419')], LADO, 2, Resampling.average, alt)[0])
chm = guardado('chm', lambda: np.max([np.where(a == 255, 0, a) for a in (lee(f'{CHM}{q}.tif', LADO, 2, Resampling.average)[0] for q in ('023010303', '023010321'))], 0))
s2 = guardado('s2', lambda: lee(f'{S2}10/S/GG/2023/7/S2A_10SGG_20230725_0_L2A/TCI.tif', LADO, 8, Resampling.cubic))
demL = guardado('demL', lambda: lee(f'{USGS}13/TIFF/current/n38w120/USGS_13_n38w120.tif', LEJOS, 32, Resampling.average)[0])
s2L = guardado('s2L', lambda: une([f'{S2}{t}_20230725_0_L2A/TCI.tif' for t in ('10/S/GG/2023/7/S2A_10SGG', '11/S/KC/2023/7/S2A_11SKC', '11/S/KB/2023/7/S2A_11SKB')], LEJOS, 32, Resampling.average, lambda a: a.max(0) > 0))

def guarda16(h, base, n): q = np.round((h - base) * 20).astype(int); assert q.min() >= 0 and q.max() < 65536; Image.fromarray(np.stack([q >> 8, q & 255, 0 * q], -1).astype('u1')).save(f'{O}/{n}.webp', lossless=True, quality=100, method=4)
guarda16(demL - COTA, -900, 'lejos'); Image.fromarray(np.uint8(np.sqrt(np.moveaxis(s2L, 0, 2) / 255.) * 255)).save(f'{O}/sueloL.webp', quality=80, method=6)

h = dem - COTA; c = chm.astype('f4'); s = np.moveaxis(s2, 0, 2).astype('f4') / 255.
n=4096; X=(np.arange(n)+.5)*2-4096
# río: el agua sale plana en la medida. Se sigue el fondo del valle de oeste a este, y su nivel es una tabla por x
g=nd.minimum_filter(h[::2,::2],3); niv=np.array([g[:,max(0,i-4):i+4].min() for i in range(0,2048+1,16)]); niv=nd.gaussian_filter1d(np.maximum.accumulate(niv),1.)
nx=np.interp(X,np.linspace(-4096,4096,129),niv); d=h-nx[None,:]
gy,gx=np.gradient(nd.gaussian_filter(h,1.),2.); m=(d<.95)&(np.hypot(gx,gy)<.09)&(nd.uniform_filter(c,3)<5); m=nd.binary_opening(m,iterations=2); lb,k=nd.label(nd.binary_dilation(m,iterations=3)); t=nd.sum(m,lb,range(1,k+1)); bu=np.isin(lb,1+np.flatnonzero(t>1500)); m&=bu
dist=nd.distance_transform_edt(m)*2; h=np.where(m,nx[None,:]-np.minimum(.05+dist*.16,2.2),h)
c[nd.binary_dilation(m,iterations=1)]=0
# base a 4 m con 16 bits + detalle a 2 m con 8
b=h.reshape(2048,2,2048,2).mean((1,3)); q=np.round((b+100)*20).astype(int); assert q.min()>=0 and q.max()<65536
Image.fromarray(np.stack([q>>8,q&255,0*q],-1).astype('u1')).save(f'{O}/alto.webp',lossless=True,quality=100,method=4)
up=nd.zoom(q/20.-100,2,order=1,mode='nearest',grid_mode=True); r=h-up; e=np.sign(r)*np.sqrt(np.minimum(np.abs(r),16)/16)
Image.fromarray(np.uint8(np.round(e*127+128))).save(f'{O}/fino.webp',quality=72,method=4)
# árboles: lo más alto de cada 4 m
cp=c.reshape(2048,2,2048,2).max((1,3)); ve=np.clip(((s[...,1]-s[...,0])/(s[...,1]+s[...,0]+.02)-.0)*7,0,1)*np.clip((.34-s.mean(2))*9,0,1); ve=np.clip(nd.zoom(ve,2,order=1),0,1); rn=nd.gaussian_filter(np.random.default_rng(3).standard_normal((2048,2048)),1.6); rn/=rn.std(); cp=np.maximum(cp,np.where(rn<ve*4.2-1.1,2.5+ve*4+rn.clip(-1,1),0)*(h[::2,::2]-nx[None,::2]>1.5))
# matorral y roble bajo: verde visto desde el satélite donde no se midió copa
# color del suelo sin árboles ni sombras: se tapa lo verde y lo negro con lo que hay al lado, y se quita la luz del día de la foto
lum=s.mean(2); verde=(s[...,1]>s[...,0]*1.02)|(lum<.17); cc=nd.zoom(cp,.5,order=1)[:1024,:1024]; malo=verde|(cc>4)
w=np.where(malo,.0008,1.)[...,None]; ac=0; pe=0
for sg,p in ((1,1),(4,.05),(14,.004),(50,.0004)): k=np.stack([nd.gaussian_filter((s*w)[...,i],sg) for i in range(3)],-1); z=nd.gaussian_filter(w[...,0],sg)[...,None]; ac=ac+k*p; pe=pe+z*p
suelo=ac/pe; Lm=suelo.mean(2,keepdims=True); suelo*=np.clip(Lm,.25,.72)/Lm; Lm=suelo.mean(2,keepdims=True); suelo=suelo*.35+.65*Lm*np.array([1.07,1.,.88])
Image.fromarray(np.uint8(np.sqrt(np.clip(suelo,0,1))*255)).save(f'{O}/suelo.webp',quality=82,method=6)
print('nivel:', (np.round(niv + .3, 2)).tolist())
