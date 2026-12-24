"""Baja el relieve y el color de un sitio real y los deja en rejillas centradas en su origen.
   python3 baja.py <lugar> <carpeta> <nivel> <que>     nivel 0..2;  que: alto | color
Relieve: USGS 3DEP (dominio público). Color: Copernicus Sentinel-2, nivel 2A (uso libre citando «Contains modified Copernicus Sentinel data»)."""
import sys, math, json, os, re, urllib.request
import numpy as np
from concurrent.futures import ThreadPoolExecutor as T
from dem import lee, une, B
import rasterio.warp as rw
from rasterio.enums import Resampling as R

LUGARES = {
    # centro del cuadrado fino, no el origen de la zona: ese lo elige quien lo usa
    'monumento': dict(epsg=32612, E=581500, N=4097500, niveles=[(4, 3072), (16, 3072), (64, 3072)],
        fino=['UT_WestEast_B22', 'AZ_NavajoNation_D22'], hoja='12',
        s2=['12/S/WG', '12/S/WF'], lejos=['12/S/VG', '12/S/VF', '12/S/XG', '12/S/XF'],
        fechas=['2023/6/S2B_{t}_20230608_0', '2023/6/S2A_{t}_20230623_0', '2023/6/S2B_{t}_20230628_0', '2024/6/S2A_{t}_20240617_0', '2025/6/S2B_{t}_20250617_0', '2025/6/S2C_{t}_20250612_0', '2025/6/S2B_{t}_20250627_0'], sol=(128.5, 69.6),
        agujas=[(580565, 4094107, 11, 1866)]),      # el pulgar de West Mitten: el relieve de 10 m lo aplana (este, norte, radio y cota de la punta)
    'yosemite': dict(epsg=32611, E=267600, N=4179400, niveles=[(4, 3072), (16, 3072), (64, 3072)],
        fino=[], hoja='11', roca=dict(choque=8, juntas=((46, 7), (19, 3)), capas=0), repisas=(2050, 2350), s2=['11/S/KB'], lejos=['11/S/KC', '11/S/LB', '11/S/LC', '10/S/GH', '10/S/GG'], fechas=None, sol=(130., 68.)),
}
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'

def grados(L, m, n):
    w, s, e, no = rw.transform_bounds(f"EPSG:{L['epsg']}", 'EPSG:4326', L['E'] - m * n / 2, L['N'] - m * n / 2, L['E'] + m * n / 2, L['N'] + m * n / 2)
    return [B + f'13/TIFF/current/n{a}w{b:03d}/USGS_13_n{a}w{b:03d}.tif' for a in range(math.floor(s) + 1, math.floor(no) + 2) for b in range(-math.ceil(e) + 1, -math.floor(w) + 1)]

def alto(L, i):
    m, n = L['niveles'][i]; f = []
    if i == 0:
        for p in L['fino']:
            for x in range(int((L['E'] - m * n / 2) // 1e4), int((L['E'] + m * n / 2) // 1e4) + 1):
                for y in range(int((L['N'] - m * n / 2) // 1e4) + 1, int((L['N'] + m * n / 2) // 1e4) + 2):
                    f.append(f"{B}1m/Projects/{p}/TIFF/USGS_1M_{L['hoja']}_x{x}y{y}_{p}.tif")
    a = (L['epsg'], L['E'], L['N'], m, n)
    with T(6) as t: hs = list(t.map(lambda s: une([s], *a), f)); gs = list(t.map(lambda s: une([s], *a, rs=R.cubic if m < 10 else R.average), grados(L, m, n)))
    g = None
    for x in gs:
        if x is not None: g = x if g is None else np.where(np.isnan(g), x, g)
    h = None
    for x in hs:
        if x is not None: h = x if h is None else np.where(np.isnan(h), x, h)
    if h is None: return g
    # el láser y el relieve de 10 m se funden en 200 m para que no haya escalón
    from scipy.ndimage import distance_transform_edt as d
    k = np.clip(d(~np.isnan(h)) * m / 200, 0, 1).astype('f4'); return np.where(np.isnan(h), g, np.nan_to_num(h) * k + g * (1 - k))

def fechas(L):
    if L['fechas']: return L['fechas']
    sale = []
    for y in (2023, 2024, 2025):
        for mes in (7, 8, 9):
            x = urllib.request.urlopen(f"{S2}?list-type=2&delimiter=/&prefix=sentinel-s2-l2a-cogs/{L['s2'][0]}/{y}/{mes}/", timeout=60).read().decode()
            for p in re.findall('<Prefix>([^<]+)</Prefix>', x)[1:]:
                n = p.split('/')[-2]
                try: j = json.load(urllib.request.urlopen(S2 + p + n + '.json', timeout=30))['properties']
                except Exception: continue
                if j['eo:cloud_cover'] < 1.5 and j.get('s2:nodata_pixel_percentage', 0) < 60: sale.append((j['eo:cloud_cover'], f"{y}/{mes}/{n[:3]}_{{t}}_{n.split('_')[2]}_{n.split('_')[3]}", j['view:sun_azimuth'], j['view:sun_elevation']))
    sale.sort(); print(sale[:9]); return [x[1] for x in sale[:6]]

def color(L, i):
    m, n = L['niveles'][i]; fe = fechas(L); fe = fe if i == 0 else fe[:3]; te = L['s2'] + (L['lejos'] if i else []); sale = []
    def una(a):
        b, f = a; o = None
        for t in te:
            y, mes, nom = f.split('/'); nom = nom.format(t=t.replace('/', ''))
            x = une([f'/vsicurl/{S2}sentinel-s2-l2a-cogs/{t}/{y}/{mes}/{nom}_L2A/{b}.tif'], L['epsg'], L['E'], L['N'], m, n, rs=R.cubic if m < 10 else R.average)
            if x is None: continue
            x[x <= 0] = np.nan; o = x if o is None else np.where(np.isnan(o), x, o)
        return o
    with T(8) as t: r = list(t.map(una, [(b, f) for b in ('B04', 'B03', 'B02', 'B08') for f in fe]))
    k = len(fe)
    for q in range(4):
        v = [x for x in r[q * k:q * k + k] if x is not None]; o = np.empty((n, n), 'f4')
        for y in range(0, n, 512): o[y:y + 512] = np.nanmedian(np.stack([x[y:y + 512] for x in v]), 0)
        sale.append(o / 1e4)
    return np.stack(sale, -1)

if __name__ == '__main__':
    q, sal, i, que = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; os.makedirs(sal, exist_ok=True)
    a = (alto if que == 'alto' else color)(LUGARES[q], i); print(que, i, a.shape, float(np.isnan(a).mean()), np.nanpercentile(a, [1, 50, 99])); np.save(f'{sal}/{que}{i}.npy', a.astype('f4'))
