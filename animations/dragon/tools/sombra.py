#!/usr/bin/env python3
"""Mapa de sombra del sol con TODA la montaña (también la que la cámara no ve).  python3 sombra.py CARPETA_VALLE SALIDA"""
import sys, json, struct, gzip, os, numpy as np
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
D, OUT = sys.argv[1:3]; N = 2048
b = gzip.open(f'{D}/valle.pack').read(); n = struct.unpack('<I', b[4:8])[0]; C = json.loads(b[8:8 + n]); nv, ni = C['nv'], C['ni']; o = 8 + n; V = np.frombuffer(b, np.uint8, nv * 20, o).reshape(nv, 20)[:, :6].copy().view(np.uint16).reshape(nv, 3) / 65535. * np.array(C['s']) + np.array(C['lo']); I = np.frombuffer(b, np.uint32, ni, o + nv * 20).reshape(-1, 3).astype(np.int32); s = rs.EmbreeScene(); TriangleMesh(s, V.astype(np.float32), I)
L = np.array(json.load(open(f'{D}/valle.json'))['sol']['dir']); L /= np.linalg.norm(L); X = np.cross([0, 1, 0], L); X /= np.linalg.norm(X); Y = np.cross(L, X)
c = np.array([[x, y, z] for x in (-230, 190) for y in (-5, 230) for z in (-475, 60)]); x0, x1 = (c @ X).min(), (c @ X).max(); y0, y1 = (c @ Y).min(), (c @ Y).max(); z0, z1 = (c @ L).min() - 40, (V @ L).max() + 5; print(x1 - x0, y1 - y0, z1 - z0)
u = (np.arange(N) + .5) / N; out = np.zeros((N, N), np.uint16)
for j in range(0, N, 256):
    U, W = np.meshgrid(u, u[j:j + 256]); O = (x0 + U.ravel() * (x1 - x0))[:, None] * X + (y0 + W.ravel() * (y1 - y0))[:, None] * Y + z1 * L; q = s.run(O.astype(np.float32), np.repeat(-L[None], len(O), 0).astype(np.float32), query='DISTANCE'); d = np.where(q > 1e6, z1 - z0, q); out[j:j + 256] = np.round(np.clip(1 - d / (z1 - z0), 0, 1) * 65535).reshape(-1, N)      # 1 = pegado al sol
h = json.dumps(dict(n=N, X=X.tolist(), Y=Y.tolist(), L=L.tolist(), x=[x0, x1], y=[y0, y1], z=[z0, z1]), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); d = np.diff(out.astype(np.int32), axis=1, prepend=0).astype(np.int16); d = ((d.astype(np.int32) << 1) ^ (d.astype(np.int32) >> 31)).astype(np.uint16)
with gzip.open(f'{OUT}/sombra.pack', 'wb', 9) as f: f.write(b'SOM1' + struct.pack('<I', len(h)) + h + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes())
print(os.path.getsize(f'{OUT}/sombra.pack') / 1e6)
