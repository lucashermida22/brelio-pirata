import rasterio,numpy as np,sys,time
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling as R
from rasterio.transform import from_origin
B='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/'
def lee(src,epsg,E,N,m,n,rs=R.average,band=1,dtype='float32'):
    """n×n celdas de m metros centradas en E,N; fila 0 al norte. NaN donde no hay."""
    t=from_origin(E-m*n/2,N+m*n/2,m,m)
    with rasterio.open(src) as d:
        with WarpedVRT(d,crs=f'EPSG:{epsg}',transform=t,width=n,height=n,resampling=rs,dtype=dtype,nodata=-9999,src_nodata=d.nodata) as v:
            a=v.read(band).astype('f4')
    a[a<=-9000]=np.nan;return a
def une(srcs,*a,**k):
    o=None
    for s in srcs:
        try:x=lee(s,*a,**k)
        except Exception as e: print('falta',s.split('/')[-1],str(e)[:80]);continue
        o=x if o is None else np.where(np.isnan(o),x,o)
    return o
