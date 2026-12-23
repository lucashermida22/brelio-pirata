#!/usr/bin/env python3
"""Planta el valle: solo donde la cámara del plano llega a ver, y con las reglas de un sitio húmedo de verdad.
  python3 siembra.py CARPETA_VALLE plano.json plantas.json SALIDA      necesita numpy, scipy y embreex
Escribe plantas.pack (gzip): 'PLA1', largo de la cabecera, cabecera JSON y 16 bytes por planta:
  0 posición u16 x3 (dentro de lo, s)   6 tamaño u8 (multiplica la medida de su foto: 4^(v/255*2-1))   7 foto u8 (bit 7: espejo)
  8 giro u8 (hacia dónde mira la pared, solo colgantes y rosetas)   9 azar u8   10 inclinación u8   11 libre   12 luz indirecta u8 x3 (raíz, 0-1 -> 0-lmax)   15 cielo abierto u8
Van agrupadas en manchas (cabecera: i, n, lo, hi) para no pintar las que caen fuera de la imagen."""
import sys, json, struct, gzip, os, numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
D, PL, FO, OUT = sys.argv[1:5]; r = np.random.default_rng(8); FO = json.load(open(FO)); J = json.load(open(f'{D}/valle.json')); K = json.load(open(PL))['camara']
b = open(f'{D}/valle.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; G = json.loads(b[20:20 + n]); B = b[28 + n:]; bv = G['bufferViews']; nv = bv[0]['byteLength'] // 12
V = np.frombuffer(B, np.float32, nv * 3).reshape(-1, 3); N = np.frombuffer(B, np.float32, nv * 3, bv[1]['byteOffset']).reshape(-1, 3); C = np.frombuffer(B, np.uint8, nv * 4, bv[2]['byteOffset']).reshape(-1, 4); LZ = np.frombuffer(B, np.uint8, nv * 4, bv[3]['byteOffset']).reshape(-1, 4)
I = np.concatenate([np.frombuffer(B, np.uint32, G['accessors'][m['primitives'][0]['indices']]['count'], bv[4]['byteOffset'] + G['accessors'][m['primitives'][0]['indices']]['byteOffset']).reshape(-1, 3) + G['accessors'][m['primitives'][0]['attributes']['POSITION']]['byteOffset'] // 12 for m in G['meshes']]).astype(np.int32)
if os.path.exists(f'{D}/acantilados.npz'):      # las paredes escaneadas también llevan plantas
    q = np.load(f'{D}/acantilados.npz'); u = np.full((len(q['V']), 1), 255, np.uint8); I = np.concatenate([I, q['I'] + len(V)]); V = np.concatenate([V, q['V']]); N = np.concatenate([N, q['N']]); C = np.concatenate([C, np.c_[q['C'], u]]); LZ = np.concatenate([LZ, np.c_[q['L'], u]])
es = rs.EmbreeScene(); TriangleMesh(es, V, I); choca = lambda o, d: es.run(o.astype(np.float32), d.astype(np.float32), query='DISTANCE')
# qué triángulos se ven y a qué distancia mínima
cerca = np.full(len(I), 1e9, np.float32); W, H = 960, 402; yy, xx = np.mgrid[0:H, 0:W]
for f in range(0, len(K['pos']), 8):
    p, t = np.array(K['pos'][f]), np.array(K['target'][f]); z = t - p; z /= np.linalg.norm(z); x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, z); h = np.tan(np.radians(K['fov'][f] / 2)) * 1.06
    d = z + x * (((xx.ravel() + r.random(W * H)) / W * 2 - 1) * h * 2.39)[:, None] + y * ((1 - (yy.ravel() + r.random(W * H)) / H * 2) * h)[:, None]; d /= np.linalg.norm(d, axis=1, keepdims=True); R = es.run(np.repeat(p[None], len(d), 0).astype(np.float32), d.astype(np.float32), output=True); k = R['primID'] >= 0; np.minimum.at(cerca, R['primID'][k], R['tfar'][k])
T = np.flatnonzero(cerca < 1e8); A = V[I[T]]; area = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) / 2; print('visto', len(T), int(area.sum()), 'm2', flush=True)
n = J['n']; x0, z0, x1, z1 = J['caja']; cel = (x1 - x0) / n; Hh = gaussian_filter(np.fromfile(f'{D}/relieve.bin', np.float32).reshape(n, n), 5); gz, gx = np.gradient(Hh, cel); en = lambda M, p: map_coordinates(M, [(p[:, 2] - z0) / cel - .5, (p[:, 0] - x0) / cel - .5], order=1, mode='nearest')
rui = [gaussian_filter(np.random.default_rng(s).standard_normal((512, 512)), g, mode='wrap') for s, g in ((1, 9), (2, 3), (3, 20))]; rui = [q / q.std() for q in rui]
mancha = lambda p, k, m: map_coordinates(rui[k], [(p[:, 2] + p[:, 1] * .7) / m * 9 % 512, (p[:, 0] + p[:, 1] * .4) / m * 9 % 512], order=1, mode='wrap')     # motas de unos m metros

def prueba(m2, dmin, dmax):      # puntos al azar sobre lo visto, uno cada m2 metros
    k = (cerca[T] >= dmin) & (cerca[T] < dmax); a = area * k; c = r.choice(len(T), int(a.sum() / m2), p=a / a.sum()); u, v = r.random((2, len(c))); s = u + v > 1; u[s], v[s] = 1 - u[s], 1 - v[s]; w = np.stack([1 - u - v, u, v], 1)[..., None]; i = I[T[c]]
    p = (V[i] * w).sum(1); q = (N[i] * w).sum(1); q /= np.linalg.norm(q, axis=1, keepdims=True); g = -np.stack([en(gx, p), en(gz, p)], 1); inc = np.linalg.norm(g, axis=1); fuera = g / (inc[:, None] + 1e-6); x, z = p[:, 0], p[:, 2]; agua = np.zeros(len(p), bool)
    for c_ in J['cascadas']: a_ = (x - c_['x']) * c_['dx'] + (z - c_['z']) * c_['dz']; b_ = (x - c_['x']) * -c_['dz'] + (z - c_['z']) * c_['dx']; agua |= (np.abs(b_) < c_['ancho'] * .56 + .5) & (a_ > -60) & (a_ < 30)
    cueva = (np.abs(x + 18) < 24) & (np.abs(p[:, 1] - 74) < 28) & (z < -431)
    hum = np.max([np.clip(1.35 - np.hypot(x - c_['x'], z - c_['z']) / (c_['ancho'] * 2.2 + 18), 0, 1) for c_ in J['cascadas']], 0); return dict(p=p, q=q, inc=inc, fuera=fuera, d=cerca[T[c]], hum=hum, luz=(LZ[i][..., :3] * w).sum(1), cielo=(C[i][..., 2] * w[..., 0]).sum(1), verde=(C[i][..., 0] * w[..., 0]).sum(1) / 255, bien=~agua & ~cueva & (p[:, 1] > .7))
S = []; fotos = lambda c: np.array([i for i, f in enumerate(FO) if f['clase'] == c])
def planta(P, k, clase, tam, hunde=0., cual=None, mira=None):
    k = np.flatnonzero(k & P['bien']); f = fotos(clase); f = f if cual is None else f[cual]; g = P['fuera'][k] if mira is None else mira[k]; S.append(dict(p=P['p'][k] - [0, 1, 0] * np.broadcast_to(hunde, len(P['p']))[k][:, None], f=r.choice(f, len(k)), e=np.broadcast_to(tam, len(P['p']))[k], g=np.arctan2(g[:, 1], g[:, 0]), luz=P['luz'][k], cielo=P['cielo'][k])); print(clase, len(k), flush=True)
def separa(P, k, dist):            # que no nazcan una encima de otra
    from scipy.spatial import cKDTree
    j = np.flatnonzero(k & P['bien']); t = cKDTree(P['p'][j]); v = np.ones(len(j), bool); dd = np.broadcast_to(dist, len(P['p']))[j]
    for a, l in enumerate(t.query_ball_point(P['p'][j], dd)):
        if v[a]: l = np.array(l); v[l[l > a]] = False
    o = np.zeros(len(P['p']), bool); o[j[v]] = True; return o
azar = lambda P: r.random(len(P['p']))
# abetos: tierra con poca cuesta, en grupos; en las repisas altas, pequeños y sueltos
P = prueba(3.2, 40, 900); arr = P['q'][:, 1]; m = mancha(P['p'], 0, 60) * .5 + mancha(P['p'], 1, 18) * .5; cu = P['inc']; alto = np.where(cu > 1.1, .26 + .5 * azar(P) ** 1.5, .42 + 1.35 * azar(P) ** 1.7 + .25 * np.clip(m, -1, 1.5)) * np.where(P['d'] < 170, .8, 1.); k = (arr > .52) & (P['p'][:, 1] > 1.6) & (P['p'][:, 1] < 330) & (azar(P) < np.clip(.42 + m * .45 - np.clip(cu - 1.2, 0, 3) * .12, 0, 1)); prado = np.hypot((P['p'][:, 0] - J['prado']['x']) / 50, (P['p'][:, 2] - J['prado']['z']) / 34) < 1; k &= ~prado; k = separa(P, k, 3.4 * alto + .5); planta(P, k, 'abeto', alto, .25 * alto)
# arbustos y matas grandes: rompen el borde de las laderas lejanas
P = prueba(3.5, 60, 520); arr = P['q'][:, 1]; m = mancha(P['p'], 1, 14); e = 1.0 + 1.5 * azar(P) * np.clip(P['d'] / 200, .5, 1.3); k = (arr > .38) & (azar(P) < np.clip(.10 + m * .32, 0, .8)); k = separa(P, k, e * .9); planta(P, k, 'arbusto', e, .2)
# helechos, hierba y rosetas: solo cerca, donde llegan a verse
P = prueba(.55, 40, 175); arr = P['q'][:, 1]; m = mancha(P['p'], 1, 7); k = (arr > .42) & (azar(P) < np.clip(.16 + m * .30 + P['hum'] * .15, 0, .9)); e = 1.5 + 1.5 * azar(P); planta(P, k, 'helecho', e, .1)
k = (arr > .5) & (azar(P) < np.clip(.14 - m * .22, 0, .7)); planta(P, k, 'hierba', 1.1 + 1.1 * azar(P), .08)
k = (arr < .42) & (arr > -.3) & (azar(P) < np.clip(-.02 + mancha(P['p'], 0, 22) * .10 + P['hum'] * .12, 0, .5)); planta(P, k, 'roseta', 1.3 + 1.6 * azar(P))
# colgantes: del labio de una repisa que da al vacío
P = prueba(.30, 40, 340); f3 = np.stack([P['fuera'][:, 0], np.zeros(len(P['p'])), P['fuera'][:, 1]], 1); k = (P['q'][:, 1] > .28) & (P['inc'] > .9) & P['bien']; j = np.flatnonzero(k); vac = np.zeros(len(P['p'])); vac[j] = choca(P['p'][j] + f3[j] * 1.1 + [0, .5, 0], np.repeat([[0, -1., 0]], len(j), 0)); m = mancha(P['p'], 0, 26); k = (vac > 3.) & (azar(P) < np.clip(-.12 + m * .42 + P['hum'] * .25, 0, .9) * np.clip(.35 + mancha(P['p'], 1, 6) * .9, 0, 1)); e = np.clip(vac / 5.5, .55, 1.25) * (.45 + .95 * azar(P) ** 1.6) * np.clip(P['d'] / 150, 1, 1.9); k = separa(P, k, e * 1.15); P['p'] = P['p'] + f3 * .45 + [0, .25, 0]
hu = azar(P) < .55 + .3 * P['hum']; planta(P, k & hu, 'colgante', e, 0., [0, 1, 2]); planta(P, k & ~hu, 'colgante', e * .8, 0., [3])

q = {a: np.concatenate([s[a] for s in S]) for a in S[0]}; n = len(q['f']); lo, hi = q['p'].min(0) - .1, q['p'].max(0) + .1; col = np.array([FO[i]['clase'] == 'colgante' for i in q['f']]); al = np.array([FO[i]['h'] for i in q['f']]) * q['e']
# por manchas de 60 m, y dentro de cada una de la foto más grande a la más pequeña
man = np.floor((q['p'] - lo) / [60, 60, 60]).astype(int); cla = man @ [1, 64, 4096]; o = np.lexsort((-al, cla)); X = np.zeros((n, 16), np.uint8); X[:, :6] = np.round((q['p'] - lo) / (hi - lo) * 65535).astype('<u2').view(np.uint8).reshape(n, 6); X[:, 6] = np.round(np.clip((np.log(q['e']) / np.log(4) + 1) / 2, 0, 1) * 255); X[:, 7] = q['f'] + 128 * (r.random(n) < .5); X[:, 8] = np.round(q['g'] / (2 * np.pi) * 256).astype(int) % 256; X[:, 9] = r.integers(0, 256, n); X[:, 10] = np.clip(128 + r.normal(0, 26, n), 0, 255); X[:, 12:15] = np.clip(q['luz'], 0, 255); X[:, 15] = np.clip(q['cielo'], 0, 255); X = X[o]; cs = cla[o]; ini = np.flatnonzero(np.r_[True, cs[1:] != cs[:-1]]); tr = []
for a, z in zip(ini, np.r_[ini[1:], n]): p = q['p'][o[a:z]]; g = al[o[a:z]].max(); tr.append(dict(i=int(a), n=int(z - a), lo=(p.min(0) - g).round(1).tolist(), hi=(p.max(0) + g).round(1).tolist()))
c = json.dumps(dict(n=n, lo=lo.tolist(), s=(hi - lo).tolist(), lmax=6., fotos=[[*f['uv'], f['w'], f['h'], ['abeto', 'arbusto', 'helecho', 'hierba', 'roseta', 'colgante'].index(f['clase']), 0] for f in FO], manchas=tr), separators=(',', ':')).encode(); c += b' ' * (-len(c) % 4)
with gzip.open(f'{OUT}/plantas.pack', 'wb', 9) as f: f.write(b'PLA1' + struct.pack('<I', len(c)) + c + X.tobytes())
print(n, 'plantas', len(tr), 'manchas', os.path.getsize(f'{OUT}/plantas.pack') >> 10, 'KB')
