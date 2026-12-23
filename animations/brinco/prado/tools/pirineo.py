"""El relieve del fondo: valle del Aragón, de Villanúa a Canfranc, con Collarada, Aspe y Bisaurín. python3 pirineo.py -> ../assets/pirineo.webp
1024 × 1024 puntos de 28,07 m, norte arriba. Alto en metros = 500 + (rojo · 256 + verde) / 20. La senda sale del punto (460, 711).
Fuente y licencia, en ../CREDITOS.md."""
import concurrent.futures as cf, io, math, pathlib, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
Z, X0, Y0, NX, NY = 12, 2039, 1507, 6, 5
def baja(a):
    x, y = a; i = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png", timeout=60).read())).convert("RGB")).astype(np.float32); return a, i[..., 0] * 256 + i[..., 1] + i[..., 2] / 256 - 32768
H = np.zeros((NY * 256, NX * 256), np.float32)
with cf.ThreadPoolExecutor(8) as e:
    for (x, y), h in e.map(baja, [(X0 + i, Y0 + j) for i in range(NX) for j in range(NY)]): H[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = h
a = np.clip((gaussian_filter(H[60:1084, 240:1264], .6) - 500) * 20, 0, 65535).astype(np.uint16)
Image.fromarray(np.dstack([a >> 8, a & 255, 0 * a]).astype(np.uint8)).save(pathlib.Path(__file__).parent.parent / "assets/pirineo.webp", lossless=True, quality=100, method=6)
