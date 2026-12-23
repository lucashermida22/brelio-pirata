#!/usr/bin/env python3
"""Deja solo la roca que ve la cámara del plano (y su borde), y prepara texturas y relieve para la web.
  python3 recorta.py CARPETA_VALLE plano.json SALIDA"""
import sys, json, struct, gzip, os, numpy as np
from PIL import Image
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
D, PL, OUT = sys.argv[1:4]; b = gzip.open(f'{D}/valle.pack').read(); n = struct.unpack('<I', b[4:8])[0]; C = json.loads(b[8:8 + n]); nv, ni = C['nv'], C['ni']; o = 8 + n; VB = np.frombuffer(b, np.uint8, nv * 20, o).reshape(nv, 20); I = np.frombuffer(b, np.uint32, ni, o + nv * 20).reshape(-1, 3).astype(np.int32)
V = VB[:, :6].copy().view(np.uint16).reshape(nv, 3) / 65535. * np.array(C['s']) + np.array(C['lo']); s = rs.EmbreeScene(); TriangleMesh(s, V.astype(np.float32), I); P = json.load(open(PL)); r = np.random.default_rng(1); vis = np.zeros(len(I), bool); W, H = 1100, 460
for k in range(0, len(P['camara']['pos']), 12):
    p, t = np.array(P['camara']['pos'][k]), np.array(P['camara']['target'][k]); f = t - p; f /= np.linalg.norm(f); x = np.cross(f, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, f); a = np.tan(np.radians(P['camara']['fov'][k] / 2)) * 1.08; X, Y = np.meshgrid(np.arange(W), np.arange(H)); X = ((X + r.random(X.shape)) / W * 2 - 1) * a * 2.4; Y = (1 - (Y + r.random(Y.shape)) / H * 2) * a
    d = (f + X[..., None] * x + Y[..., None] * y).reshape(-1, 3); h = s.run(np.repeat(p[None], len(d), 0).astype(np.float32), d.astype(np.float32)); vis[h[h >= 0]] = True
    q = d.copy(); m = q[:, 1] < -.01; tt = -p[1] / q[m, 1]; O = p + q[m] * tt[:, None]; q = q[m]; q[:, 1] *= -1; h = s.run(O.astype(np.float32), q.astype(np.float32)); vis[h[h >= 0]] = True      # y lo que se refleja en el lago
print('visibles', vis.sum()); v = np.zeros(nv, bool); v[I[vis]] = True
for _ in range(3): c = v[I].any(1); v[I[c]] = True
q = v[I].all(1); out = []; Vs = []; base = 0; tr = []
for t in C['trozos']:
    a, e = t['i'] // 3, (t['i'] + t['n']) // 3; J = I[a:e][q[a:e]]
    if not len(J): continue
    u, inv = np.unique(J.ravel(), return_inverse=True); prim = np.full(len(u), len(inv)); np.minimum.at(prim, inv.ravel(), np.arange(len(inv))); od = np.argsort(prim); rk = np.empty(len(u), int); rk[od] = np.arange(len(u)); J = rk[inv.ravel()] + base; pv = V[u]; tr.append(dict(i=sum(len(x) for x in out), n=len(J), lo=pv.min(0).round(1).tolist(), hi=pv.max(0).round(1).tolist())); out.append(J.astype(np.uint32)); Vs.append(VB[u[od]]); base += len(u)
I2 = np.concatenate(out); V2 = np.concatenate(Vs); print(len(V2), 'vértices', len(I2) // 3, 'triángulos', len(tr), 'trozos')
# columnas separadas y diferencias: comprime mucho mejor
def dif(a): d = np.diff(a.astype(np.int64), axis=0, prepend=0); return d
pos = dif(V2[:, :6].copy().view(np.uint16).reshape(-1, 3)).astype(np.uint16); nor = V2[:, [9, 11]]; luz = dif(V2[:, 12:16]).astype(np.uint8); mas = dif(V2[:, 16:20]).astype(np.uint8); d = np.diff(I2.astype(np.int64), prepend=0).astype(np.int32); zz = ((d << 1) ^ (d >> 31)).astype(np.uint32)
bl = b''.join(pos[:, k].astype('<u2').view(np.uint8).reshape(-1, 2)[:, j].tobytes() for k in range(3) for j in (0, 1)) + b''.join(nor[:, k].tobytes() for k in (0, 1)) + b''.join(luz[:, k].tobytes() for k in range(4)) + b''.join(mas[:, k].tobytes() for k in range(4)) + b''.join(zz.view(np.uint8).reshape(-1, 4)[:, j].tobytes() for j in range(4))
J = json.load(open(f'{D}/valle.json')); R = np.fromfile(f'{D}/relieve.bin', np.float32).reshape(J['n'], J['n']); R = R[:J['n'], :J['n']].reshape(256, 8, 256, 8).min((1, 3)); rq = np.round((R + 20) / 620 * 65535).astype(np.uint16)
cab = dict(nv=len(V2), ni=len(I2), lo=C['lo'], s=C['s'], lmax=C['lmax'], trozos=tr, caja=J['caja'], relieve=256, cascadas=J['cascadas'], sol=J['sol']['dir']); c = json.dumps(cab, separators=(',', ':'), ensure_ascii=False).encode(); c += b' ' * (-len(c) % 4)
with gzip.open(f'{OUT}/valle.pack', 'wb', 9) as f: f.write(b'VAL2' + struct.pack('<I', len(c)) + c + bl + rq.tobytes())
print(os.path.getsize(f'{OUT}/valle.pack') / 1e6, 'MB')
