"""Portadores del ataúd (huevo «dep»): tres hombres de negocios de Microsoft Rocketbox (MIT) con traje negro,
guantes blancos, sombrero blanco, gafas de sol y clavel. Escribe assets/dep.pack y assets/dep-{0,1,2}{c,n}.webp.
Uso: ~/venv/bin/python dep_people.py <carpeta Microsoft-Rocketbox>
"""
import bpy, os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack, to_yup, to_yup_points

RB = os.path.join(sys.argv[1], 'Assets/Avatars/Professions')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets')
MEN = [('01', 'm005'), ('03', 'm020'), ('05', 'm016')]
# materiales (van en el rojo del color de vértice, ×16)
SUIT, SKIN, SHIRT, TIE, SHOE, GLOVE, FELT, RIBBON, LENS, FRAME, PETAL, LEAF, EYE = range(13)

KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
for s in 'LR':
    KEEP += [f'{s} {b}' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger1', 'Finger11',
             'Finger2', 'Finger21', 'Finger3', 'Finger31', 'Finger4', 'Finger41', 'Thigh', 'Calf', 'Foot', 'Toe0')]

def owner(name, parents):
    """Hueso conservado que se queda con los pesos de `name`."""
    n = name
    while n:
        k = n.replace('Bip01 ', '')
        if k in KEEP: return KEEP.index(k)
        n = parents.get(n)
    return 0

def load(num, tag):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{RB}/Business_Male_{num}/Export/Business_Male_{num}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    parents = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
    # to_yup conjuga; aquí solo interesan las posiciones: ejes del mundo en todos los huesos
    bind = np.tile(np.eye(4), (len(KEEP), 1, 1))
    for i, k in enumerate(KEEP): bind[i, :3, 3] = to_yup_points(np.array(arm.matrix_world @ arm.data.bones['Bip01 ' + k].head_local))
    me = ob.data
    P = to_yup_points(np.array([list(ob.matrix_world @ v.co) for v in me.vertices]))
    gi = {g.index: owner(g.name, parents) for g in ob.vertex_groups}
    W = np.zeros((len(P), len(KEEP)))
    for v in me.vertices:
        for g in v.groups: W[v.index, gi[g.group]] += g.weight
    uvl = me.uv_layers[0].data
    faces, uvs, mats = [], [], []
    for p in me.polygons:
        if p.material_index == 2: continue                       # tiras de pelo con alfa: van debajo del sombrero
        l = list(p.loop_indices); v = list(p.vertices)
        for a in range(1, len(v) - 1):
            faces.append([v[0], v[a], v[a + 1]]); uvs.append([list(uvl[l[0]].uv), list(uvl[l[a]].uv), list(uvl[l[a + 1]].uv)]); mats.append(p.material_index)
    return P, W, np.array(faces), np.array(uvs), np.array(mats), bind

def tex(num, tag, k): return Image.open(f'{RB}/Business_Male_{num}/Textures/{tag}_{k}.tga').convert('RGB')

def classify(P, F, UV, M, body):
    """Material de cada triángulo por su isla de UV y el color original."""
    H = body.shape[0]; c = UV.mean(1); u, v = c[:, 0] % 1, c[:, 1] % 1
    pts = np.concatenate([UV, c[:, None]], 1) % 1
    col = body[np.clip(((1 - pts[..., 1]) * H).astype(int), 0, H - 1), np.clip((pts[..., 0] * H).astype(int), 0, H - 1)].astype(float).mean(1)
    lum = col @ [.3, .59, .11]; pur = np.minimum(col[:, 0], col[:, 2]) - col[:, 1]
    y = P[F].mean(1)[:, 1]; ids = np.full(len(F), SUIT)
    ids[(lum > 74) | (pur > 18)] = SHIRT
    ids[(u > .35) & (u < .62) & (v < .17) & (y > 1.0)] = TIE
    ids[(y < .11) & (((u > .17) & (u < .4)) | ((u > .58) & (u < .84))) & (v < .32)] = SHOE
    ids[((u < .26) | (u > .74)) & (v < .185) & (y < 1.2) & (y > .7)] = GLOVE
    ids[M == 1] = SKIN
    return ids

def paint(body, head, ids, UV):
    """Atlas 2048x1024: cuerpo a la izquierda (todo de luto) y cabeza a la derecha."""
    S = 1024; b = np.asarray(body.resize((S, S), Image.LANCZOS)).astype(np.float32); L = b @ np.array([.3, .59, .11], np.float32)
    mask = Image.new('L', (S, S), 255); d = ImageDraw.Draw(mask)
    for i in np.where(ids != SKIN)[0]: d.polygon([((x % 1.0001) * S, (1 - y % 1.0001) * S) for x, y in UV[i]], fill=int(ids[i]))
    m = np.asarray(mask); near = ndimage.distance_transform_edt(m == 255, return_distances=False, return_indices=True); m = m[near[0], near[1]]
    out = np.zeros((S, S, 3), np.float32)
    def rel(k, sig=60):
        w = (m == k).astype(np.float32); lo = ndimage.gaussian_filter(L * w, sig) / np.maximum(ndimage.gaussian_filter(w, sig), 1e-3)
        return np.clip(L / np.maximum(lo, 4), 0, 2.2)
    for k, base, amt in ((SUIT, (29, 29, 32), .75), (SHIRT, (226, 227, 232), .5), (TIE, (17, 17, 20), .3), (SHOE, (15, 14, 14), .8), (GLOVE, (232, 232, 228), .35)):
        r = 1 + (rel(k) - 1) * amt; w = m == k; out[w] = (np.array(base, np.float32) * r[..., None])[w]
    A = Image.new('RGB', (2 * S, S)); A.paste(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), (0, 0)); A.paste(head.resize((S, S), Image.LANCZOS), (S, 0))
    return A

# ---- complementos (se funden en la malla de cada uno, rígidos a un hueso) ----
class Bag:
    def __init__(s): s.P, s.F, s.I, s.J, s.n = [], [], [], [], 0
    def add(s, P, F, mat, joint, flip=False):
        P = np.asarray(P, float); F = np.asarray(F, int)
        if flip: F = F[:, ::-1]
        s.P.append(P); s.F.append(F + s.n); s.I.append(np.full(len(P), mat)); s.J.append(np.full(len(P), joint)); s.n += len(P)

def grid(R, C, closed=True):
    F = []
    for r in range(R - 1):
        for c in range(C if closed else C - 1):
            a, b = r * C + c, r * C + (c + 1) % C; F += [[a, a + C, b], [b, a + C, b + C]]
    return F

def tube(path, rad, seg=6, flat=1.0):
    path = np.asarray(path, float); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); V = []
    for p, t in zip(path, T):
        a = np.cross(t, [0, 1, 0]); a = a / np.linalg.norm(a) if np.linalg.norm(a) > .1 else np.array([1., 0, 0]); b = np.cross(a, t)
        V += [p + rad * (math.cos(q) * a * flat + math.sin(q) * b) for q in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    return np.array(V), grid(len(path), seg)

def hat(bag, P, mats_head, joint):
    y0 = 1.742                                                    # línea del sombrero en la frente
    H = P[mats_head]; ring = H[(H[:, 1] > y0 - .03) & (H[:, 1] < y0 + .012)]
    rx = np.percentile(np.abs(ring[:, 0]), 90) + .004; zf, zb = np.percentile(ring[:, 2], 97), np.percentile(ring[:, 2], 3)
    cz = (zf + zb) / 2; rz = (zf - zb) / 2 + .004; rx = min(rx, .088); rz = min(rz, .112)
    ti, ro = math.radians(5), math.radians(3.5)
    Rm = np.array([[math.cos(ro), -math.sin(ro), 0], [math.sin(ro), math.cos(ro), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, math.cos(ti), -math.sin(ti)], [0, math.sin(ti), math.cos(ti)]])
    org = np.array([0, y0, cz]); N = 60; th = np.linspace(0, 2 * math.pi, N, endpoint=False); fx, fz = np.sin(th), np.cos(th)   # 0 = frente
    def brim(w, y): return [np.stack([fx * (rx + w), y + (w / .055) * (-.013 * np.maximum(fz, 0) ** 2 + .013 * np.maximum(-fz, 0) ** 2 + .009 * fx ** 2), fz * (rz + w * 1.08)], 1)]
    def crown(h, k):
        t = h / .122; pin = 1 - .2 * max(0, t - .3) ** 1.2 * np.exp(-((np.abs(np.arctan2(fx, fz)) - .72) / .42) ** 2) * k ** .5
        r = (1 - .13 * t) * k * pin; X, Z = fx * rx * r, fz * rz * r
        top = .012 * np.maximum(fz, 0) * t - (0 if k > .97 else 1) * .034 * np.exp(-(X / .026) ** 2) * (1 - (Z / (rz * 1.05)) ** 4) * (1 - k * .3)
        return [np.stack([X, h + top, Z], 1)]
    def put(rings, mat): V = np.concatenate(rings) @ Rm.T + org; bag.add(V, grid(len(rings), N), mat, joint, True)
    put(brim(-.006, -.004) + brim(.02, -.004) + brim(.046, -.003) + brim(.0525, -.0015) + brim(.0525, .001) + brim(.046, .003) + brim(.02, .0025) + brim(.003, .003) + crown(.012, 1.03) + crown(.034, 1.0), FELT)
    put(crown(.034, 1.0) + crown(.05, 1.0) + crown(.075, 1.) + crown(.098, 1.) + crown(.113, .985) + crown(.121, .93) + crown(.125, .84) + crown(.126, .7) + crown(.126, .5) + crown(.126, .28) + crown(.126, .02), FELT)
    b = [r * np.array([1.012, 1, 1.012]) for r in crown(.003, 1.035) + crown(.006, 1.045) + crown(.031, 1.025) + crown(.035, 1.0)]; put(b, RIBBON)
    # lazo a su izquierda
    bow = []
    for s in (-1, 1): bow.append(np.array([[0, .008, 0], [0, .029, 0], [.004, .033, s * .024], [.004, .004, s * .024]]) + [rx * 1.055, 0, .0])
    for q in bow: bag.add(q @ Rm.T + org, [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]], RIBBON, joint)
    # el pelo que quedaría fuera de la copa se mete dentro
    inv = (P - org) @ Rm; e = np.sqrt((inv[:, 0] / rx) ** 2 + (inv[:, 2] / rz) ** 2)
    up = mats_head & (inv[:, 1] > -.012); lim = .93 - .25 * np.clip((inv[:, 1] - .03) / .07, 0, 1); k = np.where(e > lim, lim / np.maximum(e, 1e-6), 1)
    inv[up, 0] *= k[up]; inv[up, 2] *= k[up]; inv[up, 1] = np.minimum(inv[up, 1], .082)
    # justo bajo el ala, transición suave
    lo = mats_head & (inv[:, 1] <= -.012) & (inv[:, 1] > -.05) & (inv[:, 2] < .05); lm = 1.02 + .25 * np.clip((-inv[:, 1] - .012) / .04, 0, 1); k = np.where(e > lm, lm / np.maximum(e, 1e-6), 1)
    inv[lo, 0] *= k[lo]; inv[lo, 2] *= k[lo]
    P[up | lo] = (inv @ Rm.T + org)[up | lo]

def glasses(bag, P, mats_head, joint):
    H = P[mats_head]; ey = 1.684; hw = .0285
    def outline(s, n=28, k=1.0):
        q = np.linspace(0, 2 * math.pi, n, endpoint=False); c, d = np.cos(q), np.sin(q); e = 2 / 3.4
        x = np.sign(c) * np.abs(c) ** e * hw * k; y = np.sign(d) * np.abs(d) ** e * .0215 * k
        x = x * (1 + .13 * np.clip(y / .0215, -1, 1)) ; y = y + .0035 * (x / hw)           # más ancha arriba y la punta alta (wayfarer)
        return np.stack([s * (.0345 + x), ey + y], 1)
    def zf(x, zc): return zc - 3.0 * x ** 2
    pts = np.concatenate([outline(1), outline(1, k=.6)]); zc = 0
    for s in (-1, 1):
        for x, y in pts:
            near = H[(np.abs(H[:, 0] - s * x) < .011) & (np.abs(H[:, 1] - y) < .011)]
            if len(near): zc = max(zc, near[:, 2].max() + 3.0 * x * x)
    zc = min(zc + .0015, .152); print('   gafas zc', round(zc, 4))
    for s in (-1, 1):
        rings = [np.array([[x, y, zf(x, zc) + .0022 * (1 - k * k)] for x, y in outline(s, k=k)]) for k in (1, .66, .33, .01)]
        bag.add(np.concatenate(rings), grid(4, 28), LENS, joint, s > 0)
        o = outline(s, k=1.03); o = np.concatenate([o, o[:1]]); V, F = tube([[x, y, zf(x, zc)] for x, y in o], .0026, 6, 1.0); bag.add(V, F, FRAME, joint)
        ear = H[(np.abs(H[:, 1] - (ey + .008)) < .015) & (np.abs(H[:, 2] - .035) < .02)]; ex = np.percentile(np.abs(ear[:, 0]), 85) + .003
        x0 = .0345 + hw * 1.12; path = [[s * x0, ey + .013, zf(x0, zc)], [s * (x0 + .006), ey + .013, zf(x0, zc) - .008], [s * max(ex, x0 + .004), ey + .011, .045], [s * (ex + .002), ey + .008, .012], [s * ex, ey - .006, -.008]]
        V, F = tube(path, .0034, 6, .5); bag.add(V, F, FRAME, joint)
    V, F = tube([[x, ey + .009 + .003 * (1 - (x / .008) ** 2), zc + .001] for x in np.linspace(-.0085, .0085, 5)], .0026); bag.add(V, F, FRAME, joint)

def flower(bag, P, suit, joint, rng):
    x, y = .088, 1.335; q = P[suit]; near = q[(np.abs(q[:, 0] - x) < .03) & (np.abs(q[:, 1] - y) < .04) & (q[:, 2] > 0)]; z = near[:, 2].max() + .004
    ax = np.array([.35, .28, .9]); ax /= np.linalg.norm(ax); a = np.cross([0, 1, 0], ax); a /= np.linalg.norm(a); b = np.cross(ax, a); c0 = np.array([x, y, z])
    for li, (r, h, n) in enumerate(((.026, .004, 30), (.022, .012, 26), (.017, .018, 22), (.011, .022, 16))):
        th = np.linspace(0, 2 * math.pi, n, endpoint=False) + li; w = rng.uniform(.82, 1.12, n); u = rng.uniform(-.004, .004, n)
        rings = [c0 + ax * .002 + 0 * th[:, None] * a, c0 + (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b) * r * .55 + ax * h * .7, c0 + (np.cos(th) * w)[:, None] * a * r + (np.sin(th) * w)[:, None] * b * r + (h + u)[:, None] * ax]
        V = np.concatenate(rings); F = np.array(grid(3, n)); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]).sum(0); bag.add(V, F, PETAL, joint, fn @ ax < 0)
    s0, s1 = c0 - b * .01, c0 - b * .05 - ax * .002; V, F = tube(np.linspace(s0, s1, 4), .0022, 5); bag.add(V, F, LEAF, joint)
    for s in (-1, 1): bag.add([c0 - b * .012, c0 - b * .03 + a * s * .02 + ax * .004, c0 - b * .045 + a * s * .012, c0 - b * .03], [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]], LEAF, joint)

def normals(P, F, weld):
    """Normales suaves por posición soldada (las costuras de UV no se notan)."""
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros((weld.max() + 1, 3))
    for k in range(3): np.add.at(N, weld[F[:, k]], fn)
    N = N[weld]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def main():
    meshes = {}; bind = None; rng = np.random.default_rng(7)
    for i, (num, tag) in enumerate(MEN):
        P, W, F, UV, M, b = load(num, tag); bind = b if bind is None else bind
        body = tex(num, tag, 'body_color'); ids = classify(P, F, UV, M, np.asarray(body)); print(num, {int(k): int((ids == k).sum()) for k in np.unique(ids)})
        headv = np.zeros(len(P), bool); headv[F[M == 1]] = True; suitv = np.zeros(len(P), bool); suitv[F[ids == SUIT]] = True
        N0 = normals(P, F, np.arange(len(P))); g = np.zeros(len(P), bool); g[F[ids == GLOVE]] = True; P[g] += N0[g] * .0013
        bag = Bag(); hat(bag, P, headv & (P[:, 1] > 1.6), KEEP.index('Head')); glasses(bag, P, headv, KEEP.index('Head')); flower(bag, P, suitv, KEEP.index('Spine2'), rng)
        A = paint(body, tex(num, tag, 'head_color'), ids, UV); A.save(f'{OUT}/dep-{i}c.webp', quality=82, method=6)
        nb, nh = tex(num, tag, 'body_normal').resize((1024, 1024), Image.LANCZOS), tex(num, tag, 'head_normal').resize((1024, 1024), Image.LANCZOS)
        A = Image.new('RGB', (2048, 1024)); A.paste(nb, (0, 0)); A.paste(nh, (1024, 0)); A.save(f'{OUT}/dep-{i}n.webp', quality=72, method=6)
        # vértices únicos (posición, uv, material)
        uv = UV % 1.00001; uv = np.stack([(uv[..., 0] + (M == 1)[:, None]) / 2, 1 - uv[..., 1]], -1).reshape(-1, 2); vi = F.ravel(); mi = np.repeat(ids, 3)
        key = np.concatenate([vi[:, None], np.round(uv * 8192), mi[:, None]], 1); _, first, invx = np.unique(key, axis=0, return_index=True, return_inverse=True); invx = invx.ravel()
        VP, VU, VM, VW = P[vi[first]], uv[first], mi[first], W[vi[first]]; FF = invx.reshape(-1, 3)
        _, weld = np.unique(np.round(VP * 20000), axis=0, return_inverse=True); NN = normals(VP, FF, weld.ravel())
        j = np.argsort(-VW, 1)[:, :4]; w = np.take_along_axis(VW, j, 1)
        BP, BF, BI, BJ = np.concatenate(bag.P), np.concatenate(bag.F), np.concatenate(bag.I), np.concatenate(bag.J)
        _, wb = np.unique(np.round(BP * 20000), axis=0, return_inverse=True); BN = normals(BP, BF, wb.ravel())
        nb_ = len(BP); bj = np.zeros((nb_, 4), int); bj[:, 0] = BJ; bw = np.zeros((nb_, 4)); bw[:, 0] = 1
        col = np.zeros((len(VP) + nb_, 4), np.uint8); col[:, 0] = np.concatenate([VM, BI]) * 16; col[:, 3] = 255
        meshes[f'man{i}'] = dict(position=np.concatenate([VP, BP]), normal=np.concatenate([NN, BN]), uv=np.concatenate([VU, np.zeros((nb_, 2))]), color=col,
            joints=np.concatenate([j, bj]), weights=np.concatenate([w, bw]), index=np.concatenate([FF, BF + len(VP)]))
    write_pack(f'{OUT}/dep.pack', meshes, dict(names=KEEP, bind=bind), {'reposo': dict(world=bind[None], loop=False)}, {'mats': 'SUIT SKIN SHIRT TIE SHOE GLOVE FELT RIBBON LENS FRAME PETAL LEAF EYE'.split()})

main()
