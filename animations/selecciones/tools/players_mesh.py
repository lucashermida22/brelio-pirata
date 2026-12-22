"""Paso 2: cuerpo de futbolista (Sports_Male_03, Rocketbox, MIT) con uv2 hacia el atlas de la equipación, seis cabezas, texturas de piel/pliegues.
Zonas (color.r): 0 piel · 1 camiseta delante · 2 detrás · 3 manga derecha · 4 manga izquierda · 5 pantalón delante · 6 detrás · 7 medias · 8 botas"""
import numpy as np
from PIL import Image
from players_rig import Rig, KEEP

HEADS = [('a02', 'Professions/Sports_Male_02', 'm301'), ('a03', 'Professions/Sports_Male_03', 'm300'), ('a04', 'Professions/Sports_Male_04', 'm026'), ('m01', 'Adults/Male_Adult_01', 'm002'), ('m12', 'Adults/Male_Adult_12', 'm007'), ('m16', 'Adults/Male_Adult_16', 'm019')]

# ---- sopa de triángulos: cada esquina = [pos3 nrm3 uv2 pesos42] ----
def soup(ex, rig, k):
    d = np.load(f'{ex}/{k}.npz'); W = np.zeros((len(d['pos']), len(KEEP)))
    for j, n in enumerate(d['wn']): W[:, rig.to[str(n).replace('Bip01 ', '')]] += d['wt'][:, j]
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    return np.concatenate([d['pos'], d['nrm'], d['uv'], W], 1).reshape(-1, 3, 8 + len(KEEP)), d['mat'][::3], [str(m) for m in d['mats']]

def weldnormals(T):                  # normales medias por posición (sin costuras entre piezas)
    P = T[..., :3].reshape(-1, 3); _, i = np.unique(np.round(P * 5e3).astype(int), axis=0, return_inverse=True); i = i.ravel()
    F = np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]); N = np.zeros((i.max() + 1, 3))
    for c in range(3): np.add.at(N, i[c::3], F)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); T[..., 3:6] = N[i].reshape(-1, 3, 3)

def tess(T):                         # un nivel de triángulos PN (Vlachos 2001): redondea siluetas
    def mid(a, b):
        m = (a + b) / 2; d = b[:, :3] - a[:, :3]; w0 = (d * a[:, 3:6]).sum(1, keepdims=True); w1 = -(d * b[:, 3:6]).sum(1, keepdims=True)
        m[:, :3] -= (w0 * a[:, 3:6] + w1 * b[:, 3:6]) / 8 * 1.0; m[:, 3:6] /= np.maximum(np.linalg.norm(m[:, 3:6], axis=1, keepdims=True), 1e-9); return m
    a, b, c = T[:, 0], T[:, 1], T[:, 2]; x, y, z = mid(a, b), mid(b, c), mid(c, a)
    return np.concatenate([np.stack(q, 1) for q in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))])

def split(T, f):                     # corta por f(esquina)=0; devuelve (lado negativo, lado positivo)
    neg, pos = [], []; V = f(T); V = np.where(abs(V) < 1e-6, 0, V); lo, hi = V.max(1) <= 0, V.min(1) >= 0; neg += list(T[lo]); pos += list(T[hi & ~lo])
    for t, v in zip(T[~lo & ~hi], V[~lo & ~hi]):
        A, C = [], []
        for i in range(3):
            j = (i + 1) % 3
            if v[i] <= 0: A.append(t[i])
            if v[i] >= 0: C.append(t[i])
            if v[i] * v[j] < 0: k = v[i] / (v[i] - v[j]); m = t[i] * (1 - k) + t[j] * k; A.append(m); C.append(m)
        for poly, L in ((A, neg), (C, pos)):
            for i in range(1, len(poly) - 1): L.append(np.stack([poly[0], poly[i], poly[i + 1]]))
    E = np.zeros((0,) + T.shape[1:]); return np.array(neg) if neg else E, np.array(pos) if pos else E

def ao(meshes, n=56, R=.4):          # oclusión por vértice en la pose de reposo
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    P = np.concatenate([m[..., :3].reshape(-1, 3) for m in meshes]); tree = BVHTree.FromPolygons([tuple(p) for p in P], [(i, i + 1, i + 2) for i in range(0, len(P), 3)])
    g = (np.arange(n) + .5) / n; ph = np.arange(n) * 2.399963; r = np.sqrt(g); H = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - g)], 1)
    def f(P, N):
        out = np.zeros(len(P))
        for i, (p, m) in enumerate(zip(P, N)):
            t = np.cross(m, [0, 1, 0] if abs(m[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); b = np.cross(m, t); D = H[:, :1] * t + H[:, 1:2] * b + H[:, 2:] * m; o = Vector(p + m * .004); s = 0
            for d in D:
                h = tree.ray_cast(o, Vector(d), R)
                if h[0] is not None: s += 1 - (h[3] / R) ** 1.5 * .8
            out[i] = 1 - s / n
        return out
    return f

def index(T, uv2, reg, occ=None, aux=0):  # esquinas → vértices únicos con 4 pesos
    V = T.reshape(-1, T.shape[-1]); W = V[:, 8:]; J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True)
    key = np.concatenate([np.round(V[:, :3] * 2e4), np.round(V[:, 3:6] * 300), np.round(V[:, 6:8] * 16384), np.round(uv2 * 8), reg[:, None]], 1).astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    o = np.argsort(first); rank = np.empty_like(o); rank[o] = np.arange(len(o)); first = first[o]; I = rank[inv].reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    P, N = V[first, :3], V[first, 3:6]; N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); a = occ(P, N) if occ else np.ones(len(P)); w = w[first]; w[w < .004] = 0
    col = np.stack([reg[first] * 16, np.clip(a, 0, 1) * 255, np.full(len(P), aux), np.full(len(P), 255)], 1).astype(np.uint8)
    return dict(position=P, normal=N, uv=V[first, 6:8], uv2=uv2[first], color=col, joints=J[first], weights=w, index=I.ravel())

def shirtx(x): a = np.maximum(abs(x) - 130, 0); return np.sign(x) * (abs(x) + .0079 * a * a)   # centro sin deformar, costado estirado hasta el borde del atlas

def proxy(parts, tris, inset=.004):  # malla ligera solo para la sombra: suelda, reduce con el modificador de Blender (conserva pesos) y la mete un poco hacia dentro
    import bpy
    V, F, J, W, o = [], [], [], [], 0
    for m in parts: V.append(m['position']); F.append(m['index'].reshape(-1, 3) + o); J.append(m['joints']); W.append(m['weights']); o += len(m['position'])
    V, F, J, W = map(np.concatenate, (V, F, J, W)); _, a, inv = np.unique(np.round(V * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); V, J, W, F = V[a], J[a], W[a] / 255., inv.reshape(-1)[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; me = bpy.data.meshes.new('p'); me.from_pydata(V.tolist(), [], F.tolist()); me.validate(); ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob); G = [ob.vertex_groups.new(name=str(k)) for k in range(int(J.max()) + 1)]
    for v in range(len(V)):
        for k in range(4):
            if W[v, k] > 0: G[J[v, k]].add([v], float(W[v, k]), 'ADD')
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tris / len(F); d.use_collapse_triangulate = True; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n = len(e.vertices); j, w = np.zeros((n, 4), np.uint8), np.zeros((n, 4)); P, N = np.zeros((n, 3)), np.zeros((n, 3))
    for v in e.vertices:
        P[v.index], N[v.index] = v.co, v.normal; g = sorted(((x.weight, x.group) for x in v.groups), reverse=True)[:4]
        for k, (a, b) in enumerate(g): w[v.index, k], j[v.index, k] = a, b
    w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); ix = np.array([t.vertices for t in e.loop_triangles]).reshape(-1).astype(np.uint32)
    return dict(position=(P - N * inset).astype(np.float32), normal=N.astype(np.float32), joints=j, weights=w.astype(np.uint8), index=ix)

def tuck(m):                         # mete la base del cuello por dentro de la camiseta (sin tocar el pack guardado)
    P = m['position'].copy(); k = np.clip((1.512 - P[:, 1]) / .028, 0, 1); k = k * k * (3 - 2 * k); P[:, 2] -= k * np.clip(P[:, 2] - .0, 0, 1) * .30; P[:, 0] *= 1 - k * .05; return {**m, 'position': P}

def body(ex, rig):
    T, mat, _ = soup(ex, rig, 'a03'); T = T[mat == 0]; u, v = T[..., 6], T[..., 7]; box = lambda a, b, c, d: (u.min(1) > a) & (u.max(1) < b) & (v.min(1) > c) & (v.max(1) < d)
    torso, mD, mI = box(.355, .645, .04, .89), box(.26, .40, .30, .60), box(.60, .74, .31, .61); hD, hI = box(.655, .68, .07, .31), box(.32, .348, .07, .31); pD, pI = box(.005, .28, .045, .2045), box(.72, .995, .045, .2045); iD, iI = box(.29, .316, .02, .30), box(.684, .708, .02, .30)
    sD, sI = box(.005, .26, .33, .54), box(.74, .995, .33, .54); arms = box(0, .27, .61, .991) & (T[..., 1].min(1) > .8) | box(.73, 1, .61, .991) & (T[..., 1].min(1) > .8); thigh = box(.005, .28, .2045, .31) | box(.72, .995, .2045, .31)
    done = torso | mD | mI | hD | hI | pD | pI | iD | iI | sD | sI | arms | thigh; boots = ~done; assert T[boots][..., 1].max() < .2, T[boots][..., 1].max()
    cloth = torso | mD | mI | pD | pI; C = T[cloth].copy(); weldnormals(C); parts = {}; tag = np.concatenate([np.full(m.sum(), i) for i, m in enumerate((torso, mD, mI, pD, pI))]); order = np.concatenate([np.where(m)[0] for m in (torso, mD, mI, pD, pI)]); C = T[order].copy(); weldnormals(C)
    leg = lambda q: q[..., 1] < .885
    C2 = [tess(C[tag == i]) for i in range(5)]
    A = []                           # (triángulos, uv2 en píxeles locales de la zona, zona)
    def add(t, f, z):
        if len(t): q = t.reshape(-1, t.shape[-1]); A.append((t, f(q[:, 6], q[:, 7], q), z))
    K = 1450; back, front = split(C2[0], lambda t: t[..., 7] - .475)
    add(front, lambda u, v, q: np.stack([256 + shirtx((u - .499) * K), (v - .475) * 1488], 1), 1); add(back, lambda u, v, q: np.stack([256 - shirtx((u - .499) * K), (.475 - v) * 1408], 1), 2)
    add(C2[1], lambda u, v, q: np.stack([128 + (v - .45) * 1441, (.395 - u) * 1954], 1), 3); add(C2[2], lambda u, v, q: np.stack([128 - (v - .4585) * 1441, (u - .605) * 1939], 1), 4)
    sy = lambda v: (v - .0515) / .1525 * 256; X = .192
    for i, us in ((3, .141), (4, .859)):
        s = 1 if i == 3 else -1; b, f = split(C2[i], lambda t: s * (t[..., 6] - us)); add(f, lambda u, v, q: np.stack([128 + q[:, 0] / X * 128, sy(v)], 1), 5); add(b, lambda u, v, q: np.stack([128 - q[:, 0] / X * 128, sy(v)], 1), 6)
    for m, z in ((hD, 3), (hI, 4)): add(T[m], lambda u, v, q: np.stack([np.full(len(u), 20.), np.full(len(u), 244.)], 1), z)
    for m in (iD, iI): add(T[m], lambda u, v, q: np.stack([128 + q[:, 0] / X * 128, np.full(len(u), 236.)], 1), 5)
    for m, c in ((sD, .147), (sI, .853)): add(tess(T[m]), lambda u, v, q: np.stack([64 + (u - c) / .2454 * 256, (v - .332) / .2042 * 192], 1), 7)
    add(T[boots], lambda u, v, q: np.stack([u * 256, v * 192], 1), 8); add(T[arms | thigh], lambda u, v, q: np.zeros((len(u), 2)), 0)
    TT = np.concatenate([a[0] for a in A]); return TT, np.concatenate([a[1] for a in A]), np.concatenate([np.full(len(a[0]) * 3, a[2]) for a in A])

def heads(ex, rig):
    out = []
    for k, _, _ in HEADS:
        T, mat, names = soup(ex, rig, k); h = T[mat == 1]; hair = T[mat == 2] if len(names) > 2 else None; out.append((h, hair))
    return out

# ---- texturas ----
def tga(root, d, f, s=None, mode='RGB'):
    im = Image.open(f'{root}/Assets/Avatars/{d}/Textures/{f}.tga').convert(mode); return im.resize((s, s), Image.LANCZOS) if s else im

def blur(a, s):
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a, s, mode='nearest')

def textures(root, out, S=1024):
    from scipy.ndimage import gaussian_filter
    d3, d2 = 'Professions/Sports_Male_03', 'Professions/Sports_Male_02'; c = np.array(tga(root, d3, 'm300_body_color', S)).astype(np.float32); c2 = np.array(tga(root, d2, 'm301_body_color', S)).astype(np.float32)
    n = np.array(tga(root, d3, 'm300_body_normal', S)).astype(np.float32) / 127.5 - 1; sp = np.array(tga(root, d3, 'm300_body_specular', S, 'L')).astype(np.float32); sp2 = np.array(tga(root, d2, 'm301_body_specular', S, 'L')).astype(np.float32)
    y, x = np.mgrid[0:S, 0:S] / S; nx, ny = n[..., 0], -n[..., 1]    # ny: pendiente hacia abajo de la imagen
    # fuera los vivos rojos de la raglán en el relieve (salvo cuello)
    red = (c[..., 0] > 110) & (c[..., 1] < 90) & (x > .30) & (x < .70) & (y > .28) & (y < .60) & (np.hypot((x - .499), (y - .475) * 1.2) > .062); m = np.clip(gaussian_filter(red.astype(np.float32), 4) * 5, 0, 1)
    w = 1 - m; wb = gaussian_filter(w, 9) + 1e-3; nx = nx * (1 - m) + m * gaussian_filter(nx * w, 9) / wb; ny = ny * (1 - m) + m * gaussian_filter(ny * w, 9) / wb
    # pliegues: curvatura del relieve a varias escalas → sombras en los valles y brillo en las crestas
    curv = np.gradient(nx, axis=1) + np.gradient(ny, axis=0); f = sum(k * gaussian_filter(curv, s) * s for k, s in ((1.0, 2.0), (1.5, 5.0), (1.9, 11.0))); f = np.clip(1 + np.tanh(-f * 1.0) * .42, .4, 1.3)
    cloth = ((y < .6) & (x > .355) & (x < .645)) | ((x > .255) & (x < .745) & (y > .29) & (y < .62)) | (y < .2045) | ((y > .318) & (y < .56)) | ((x > .33) & (x < .67) & (y < .90)); boot = ((x > .205) & (x < .335) | (x > .665) & (x < .795) | (x > .33) & (x < .40) & (y > .9) | (x > .6) & (x < .67) & (y > .9)) & (y > .70)
    boot &= ~((x < .262) & (y < .86) & (y > .56) & (x < .25)); g = f[..., None] * 128 * np.ones(3)
    rgb = np.where(cloth[..., None], g, np.where(boot[..., None], c2, c)); Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(f'{out}/players-body.webp', quality=86, method=6)
    s = np.where(boot, sp2, sp); nm = np.stack([nx, -ny, s / 127.5 - 1], -1); Image.fromarray(np.clip((nm + 1) * 127.5, 0, 255).astype(np.uint8)).save(f'{out}/players-body-n.webp', quality=88, method=6)
    lin = lambda a: ((a / 255) ** 2.2); arm = lin(c[int(.65 * S):int(.80 * S), int(.05 * S):int(.22 * S)]).mean((0, 1)); tones = []
    for i, (k, d, t) in enumerate(HEADS):
        h = np.array(tga(root, d, f'{t}_head_color', 1024)); Image.fromarray(h).save(f'{out}/players-head{i}.webp', quality=84, method=6); nk = lin(h[int(.66 * 1024):int(.73 * 1024), int(.36 * 1024):int(.64 * 1024)].astype(np.float32)).mean((0, 1)); tones.append((nk / arm).round(3).tolist())
        hn = np.array(tga(root, d, f'{t}_head_normal', 512)); hn[..., 2] = np.array(tga(root, d, f'{t}_head_specular', 512, 'L')); strip = hn if i == 0 else np.concatenate([strip, hn], 0)
    Image.fromarray(strip).save(f'{out}/players-heads-n.webp', quality=86, method=6)
    hr = np.concatenate([np.array(tga(root, d, f, 1024 if f == 'm300_opacity_color' else 1024, 'RGBA')) for d, f in ((d3, 'm300_opacity_color'), ('Adults/Male_Adult_01', 'm002_opacity_color'))], 0); Image.fromarray(hr).save(f'{out}/players-hair.webp', quality=80, alpha_quality=80, method=6)
    return tones
