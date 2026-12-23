"""Fotografía plantas escaneadas (modelos con licencia CC0) desde varios lados, en láminas para verlas de lejos: color con lo que tapa, y normal con hueco.
   python3 planta.py pino <carpeta de los .bin de motor/webgpu/arboles/assets> <salida>      python3 planta.py mata <carpeta con los glTF de Poly Haven> <salida>"""
import sys, json, glob, os, math, numpy as np, numba as nb
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, label
MAS = 4      # se pinta a cuatro veces el tamaño y se promedia
lin = lambda x: (np.asarray(x, np.float32) / 255) ** 2.2

@nb.njit
def pinta(P, N, U, C, T, A, H, W, tex, alf, z, col, nor, hue):      # P en puntos de imagen, z hacia la cámara
    s = tex.shape[1]
    for t in range(len(T)):
        a, b, c = T[t]; x0, y0, x1, y1, x2, y2 = P[a, 0], P[a, 1], P[b, 0], P[b, 1], P[c, 0], P[c, 1]; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-9: continue
        l = A[t]
        for y in range(max(0, int(min(y0, y1, y2))), min(H, int(max(y0, y1, y2)) + 2)):
            for x in range(max(0, int(min(x0, x1, x2))), min(W, int(max(x0, x1, x2)) + 2)):
                px, py = x + .5, y + .5; w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / ar; w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / ar; w0 = 1 - w1 - w2
                if w0 < 0 or w1 < 0 or w2 < 0: continue
                d = P[a, 2] * w0 + P[b, 2] * w1 + P[c, 2] * w2
                if d <= z[y, x]: continue
                u = U[a, 0] * w0 + U[b, 0] * w1 + U[c, 0] * w2; v = U[a, 1] * w0 + U[b, 1] * w1 + U[c, 1] * w2; i = int((v % 1) * s) % s; j = int((u % 1) * s) % s
                if alf[l, i, j] < .4: continue
                z[y, x] = d; col[y, x] = tex[l, i, j]; nor[y, x] = N[a] * w0 + N[b] * w1 + N[c] * w2; hue[y, x] = C[a] * w0 + C[b] * w1 + C[c] * w2

def foto(m, giro, W, H, alto, ancho):      # m: P, N, U, C, T, A, tex, alf
    c, s = math.cos(giro), math.sin(giro); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], np.float32); P = m['P'] @ R.T; N = m['N'] @ R.T; w, h = W * MAS, H * MAS
    Q = np.stack([(P[:, 0] / ancho + .5) * w, (1 - P[:, 1] / alto) * h, P[:, 2]], 1).astype(np.float32); z = np.full((h, w), -1e9, np.float32); col = np.zeros((h, w, 3), np.float32); nor = np.zeros((h, w, 3), np.float32); hue = np.zeros((h, w), np.float32)
    pinta(Q, N.astype(np.float32), m['U'], m['C'], m['T'], m['A'], h, w, m['tex'], m['alf'], z, col, nor, hue); l, _ = label(gaussian_filter((z > -1e8).astype(np.float32), 2) > .05); t = np.bincount(l.ravel()); t[0] = 0; hay = ((l == t.argmax()) & (z > -1e8)).astype(np.float32); f = z.copy(); f[hay < .5] = np.nan
    den = gaussian_filter(hay, 10); med = gaussian_filter(np.nan_to_num(f), 10) / np.maximum(den, 1e-3); hue = hue * np.clip(1 + (np.nan_to_num(f) - med) / (.10 * ancho), .25, 1.25)      # lo que queda metido entre ramas, más oscuro
    # normal: la de la copa entera, abombada, con un poco de la de cada rama; la de las ramas sola es ruido
    nor[nor[..., 2] < 0] *= -1; X = (np.arange(w) + .5) / w * 2 - 1; ra = np.sqrt((hay * X ** 2).sum(1) / np.maximum(hay.sum(1), 1)); ra = gaussian_filter(ra, 60) * 1.7 + .02; x = np.clip(X / ra[:, None], -.98, .98); y = (np.arange(h)[::-1, None] / h - .45) * 1.1 + .35; nor = nor * .45 + np.dstack([x, np.broadcast_to(y, x.shape), np.sqrt(1 - x * x)]); q = lambda x: x.reshape(H, MAS, W, MAS, -1).mean((1, 3)); al = q(hay)[..., 0]; k = np.maximum(al, 1e-4)[..., None]; col, nor, hue = q(col * hay[..., None]) / k, q(nor * hay[..., None]) / k, q(hue * hay) / k
    i = distance_transform_edt(al < .02, return_distances=False, return_indices=True); return [x[i[0], i[1]] for x in (col, nor, hue)] + [al]

def pinos(d):
    for nom in ('abeto', 'abeto-joven'):
        J = json.load(open(f'{d}/{nom}.json')); n = J['lado']; a = np.asarray(Image.open(f'{d}/{nom}-color.webp').convert('RGB')).reshape(J['capas'], n, 2 * n, 3); tex = lin(a[:, :, :n]); alf = a[:, :, n:, 1].astype(np.float32) / 255
        for x in J['arboles']:
            b = open(f"{d}/{x['nombre']}.bin", 'rb').read(); m = x['mallas'][0]; V = np.frombuffer(b, np.uint8, m['v'][1] * 24, m['v'][0]).reshape(-1, 24); T = np.frombuffer(b, np.uint32, m['i'][1], m['i'][0]).reshape(-1, 3).astype(np.int64)
            P = V[:, :12].copy().view(np.float32); P = P * (x['alto'] / P[:, 1].max()); N = V[:, 12:16].copy().view(np.int8)[:, :3] / 127.; U = V[:, 16:20].copy().view(np.uint16) / 65535.; E = V[:, 20:24]; A = E[T[:, 0], 0].astype(np.int64); U = np.where((E[:, :1] == J['corteza']), U * 8, U)
            yield x['nombre'], x['alto'], dict(P=P, N=N, U=U.astype(np.float32), C=(np.clip(E[:, 3] / 255 * 1.25, 0, 1) ** .8).astype(np.float32), T=T, A=A, tex=tex, alf=alf)

def gltf(f):
    d = os.path.dirname(f); g = json.load(open(f)); B = open(f"{d}/{g['buffers'][0]['uri']}", 'rb').read(); a = os.path.basename(d); TI = {5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NU = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def acc(i): x = g['accessors'][i]; v = g['bufferViews'][x['bufferView']]; n = NU[x['type']]; return np.frombuffer(B, TI[x['componentType']], x['count'] * n, v.get('byteOffset', 0) + x.get('byteOffset', 0)).reshape(-1, n)
    tex = lin(Image.open(glob.glob(f'{d}/textures/*diff*')[0]).convert('RGB'))[None]; alf = np.asarray(Image.open(glob.glob(f'{d}/*lpha*.img')[0]).convert('L').resize(tex.shape[1:3]), np.float32) / 255; tex = np.concatenate([tex, tex]); alf = np.stack([alf, np.ones_like(alf)])
    for nodo in g['nodes']:
        L = [[], [], [], [], []]; o = 0
        for p in g['meshes'][nodo['mesh']]['primitives']:
            P = acc(p['attributes']['POSITION']); T = acc(p['indices']).reshape(-1, 3).astype(np.int64); op = 'alphaMode' not in g['materials'][p['material']]; L[0].append(P); L[1].append(acc(p['attributes']['NORMAL'])); L[2].append(acc(p['attributes']['TEXCOORD_0'])); L[3].append(T + o); L[4].append(np.full(len(T), int(op))); o += len(P)
        P, N, U, T, A = [np.concatenate(x) for x in L]; P = P - [np.median(P[:, 0]), max(P[:, 1].min(), 0), np.median(P[:, 2])]; r = P / [np.percentile(abs(P[:, 0]), 98), np.percentile(P[:, 1], 99), np.percentile(abs(P[:, 2]), 98)]
        yield f"{a} {nodo['name']}", P[:, 1].max(), dict(P=P.astype(np.float32), N=N, U=U.astype(np.float32), C=np.clip(.25 + .75 * np.hypot(np.hypot(r[:, 0], r[:, 2]), r[:, 1] * .8), 0, 1).astype(np.float32), T=T, A=A.astype(np.int64), tex=tex, alf=alf)

que, d, sal = sys.argv[1:4]
if que == 'pino': W, H, plan, L = 256, 512, [('abeto-1', 3), ('abeto-2', 3), ('abeto-joven-2', 1), ('abeto-joven-1', 1)], list(pinos(d))
else: W, H, plan, L = 256, 192, [('bush_a', 1), ('bush_b', 1), ('bush_c', 1), ('bush_d', 1), ('bush_e', 1), ('large', 2), ('medium', 1)], [x for f in sorted(glob.glob(f'{d}/*/*_1k.gltf')) if 'shrub' not in f for x in gltf(f)]
col, nor = [], []; info = []
for nom, k in plan:
    n, alto, m = next(x for x in L if nom in x[0]); an = np.percentile(np.hypot(m['P'][:, 0], m['P'][:, 2]), 96) * 2.3
    for i in range(k):
        e = max(alto * 1.01, an * H / W); c, q, h, a = foto(m, i * 2.1 + .4, W, H, e, e * W / H); info.append((n, round(float(alto), 2), round(float(a.mean()), 3))); q = q / np.maximum(np.linalg.norm(q, axis=2, keepdims=True), 1e-3)
        col.append(np.dstack([np.clip(c, 0, 1) ** (1 / 2.2), a])); nor.append(np.dstack([q[..., :2] * .5 + .5, np.clip(h, 0, 1)]))
Image.fromarray(np.uint8(np.hstack(col) * 255 + .5), 'RGBA').save(f'{sal}-color.webp', quality=88, alpha_quality=90, method=5, exact=True); Image.fromarray(np.uint8(np.hstack(nor) * 255 + .5)).save(f'{sal}-normal.webp', quality=86, method=5); print(*info, sep='\n')
