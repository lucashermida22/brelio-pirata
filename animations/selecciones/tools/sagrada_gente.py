"""Gaudí para «la última piedra es nuestro balón»: anciano de barba blanca, traje oscuro gastado y polvo de obra.
Parte de Male_Adult_03 (versión facial) y de dos movimientos de Microsoft Rocketbox (MIT); barba, pelo, gestos, ropa envejecida y casi todas las poses son de aquí.
No copia ninguna foto de Gaudí. El pavo capataz se hace aparte, en sagrada_pavo.py.
Escribe assets/sagrada-gaudi.pack y assets/sagrada-gaudi-{c,n}.webp.
uso: python sagrada_gente.py <Microsoft-Rocketbox> <carpeta de trabajo> [clips]      (con «clips» no rehace las texturas)
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
from pack import write_pack
import players_rig as G, players_clips as K
from players_rig import IX, KEEP, loop, resample, mixR, rot
from players_clips import keys, st, Pose
RB, EX = sys.argv[1] + '/Assets/', sys.argv[2]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
AV = RB + 'Avatars/Adults/Male_Adult_03/'; CLIPS = ['static/m_idle_breathe_01', 'xy/m_run_funny_02']
C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float); TAU = 2 * np.pi
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

# ---- gestos: mezcla de las formas ARKit del avatar ----
LR = lambda n, k: {n + 'Left': k, n + 'Right': k}
GESTOS = {'llanto': {'BrowInnerUp': 1., **LR('EyeSquint', .8), **LR('CheekSquint', .7), **LR('MouthFrown', 1.), **LR('MouthStretch', .5), 'JawOpen': .22, **LR('MouthUpperUp', .35), **LR('MouthLowerDown', .45), **LR('NoseSneer', .3), 'MouthShrugLower': .5},
          'alegria': {'JawOpen': .62, **LR('MouthSmile', .9), **LR('MouthUpperUp', .4), **LR('CheekSquint', .8), **LR('EyeSquint', .45), 'BrowInnerUp': .5, **LR('BrowOuterUp', .4)},
          'fuerza': {**LR('BrowDown', 1.), **LR('EyeSquint', .8), **LR('NoseSneer', .9), **LR('MouthStretch', .7), **LR('MouthUpperUp', .6), **LR('MouthLowerDown', .6), 'JawOpen': .07, **LR('CheekSquint', .6)},
          'horror': {**LR('EyeWide', 1.), 'BrowInnerUp': 1., **LR('BrowOuterUp', .9), 'JawOpen': .85, 'MouthFunnel': .35, **LR('MouthFrown', .4)},
          'parpado': LR('EyeBlink', 1.)}

def extrae():
    import bpy
    def carga(p): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=p); return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm = carga(AV + 'Export/Male_Adult_03_facial.fbx'); me = next(o for o in bpy.data.objects if o.type == 'MESH'); m = me.data; m.calc_loop_triangles(); W = np.array(me.matrix_world)
    yup = lambda q: np.stack([q[..., 0], q[..., 2], -q[..., 1]], -1); kb = m.shape_keys.key_blocks; n = len(m.vertices)
    co = lambda k: np.array([v.co[:] for v in k.data]) @ W[:3, :3].T; base = co(kb['Basis']); forma = {k.name.split('_', 2)[2]: yup(co(k) - base) for k in kb if k.name.startswith('AK_')}
    L = np.array([t.loops for t in m.loop_triangles]).ravel(); vi = np.array([l.vertex_index for l in m.loops])[L]; no = yup(np.array([c.vector for c in m.corner_normals]) @ np.linalg.inv(W[:3, :3])); uv = np.array([u.uv for u in m.uv_layers[0].data]); uv[:, 1] = 1 - uv[:, 1]
    wt = np.zeros((n, len(me.vertex_groups)), np.float32)
    for v in m.vertices:
        for g in v.groups: wt[v.index, g.group] = g.weight
    B = arm.data.bones; bn = [b.name for b in B]
    np.savez_compressed(f'{EX}/gaudi.npz', pos=yup(base + W[:3, 3]), vi=vi, nrm=nrm(no[L]), uv=uv[L], wt=wt, wn=np.array([g.name for g in me.vertex_groups]), mat=np.repeat([t.material_index for t in m.loop_triangles], 3), bones=np.array(bn),
                        bind=np.array([C @ np.array(arm.matrix_world @ b.matrix_local) @ np.linalg.inv(C) for b in B]), parent=np.array([bn.index(b.parent.name) if b.parent else -1 for b in B]), **{'g_' + g: sum(forma[k] * v for k, v in F.items()) for g, F in GESTOS.items()})
    for c in CLIPS:
        d, k = c.split('/'); arm = carga(f'{RB}Animations/all_animations_max_motextr_{d}/{k}.max.fbx'); sc = bpy.context.scene; f0, f1 = map(int, arm.animation_data.action.frame_range); pb = [b for b in arm.pose.bones if 'Nub' not in b.name]; out = []
        for f in range(f0, f1 + 1): sc.frame_set(f); out.append([np.array(arm.matrix_world @ b.matrix) for b in pb])
        np.savez_compressed(f'{EX}/{k}.npz', bones=np.array([b.name for b in pb]), world=np.einsum('ij,fbjk,kl->fbil', C, np.array(out), np.linalg.inv(C))); print(k, len(out))

# ---- texturas: atlas de 2048×1280 = cuerpo (0,0) · cabeza (1024,0) · pestañas y mechones (0,1024) ----
AW, AH = 2048, 1280
s_ = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
def barba_uv(u, v):                 # dónde nace la barba, en la textura de la cabeza (0–1)
    x = np.abs(u - .5); sup = np.interp(x, [0, .055, .075, .12, .17, .205, .22], [.366, .372, .400, .410, .385, .330, .315]); inf = np.interp(x, [0, .1, .17, .22], [.515, .505, .47, .41])
    boca = s_(1.12, .85, np.hypot(x / .056, (v - .407) / .0165)); return s_(sup - .008, sup + .012, v) * s_(inf + .015, inf - .015, v) * s_(.232, .215, x) * (1 - boca)
def ruido(n, seed, esc):             # ruido suave 0–1 de n×n
    r = np.random.default_rng(seed).random((esc, esc)); return np.asarray(Image.fromarray((r * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC), np.float32) / 255
def texturas():
    ab = lambda n, m='RGB': Image.open(f'{AV}Textures/m004_{n}.tga').convert(m); N = 1024
    # ropa: tweed casi negro, camisa hueso y polvo de piedra en puños, rodillas y bajos
    b = np.asarray(ab('body_color').resize((N, N), Image.LANCZOS), np.float32) / 255; l = b @ [.3, .59, .11]; r, g, z = b[..., 0], b[..., 1], b[..., 2]; piel = s_(.30, .42, r) * s_(1.12, 1.25, r / (z + .01)) * (np.arange(N)[:, None] > .82 * N)
    rojo = s_(1.7, 2.3, r / (g + .02)) * s_(.10, .20, r) * (1 - piel); med = np.asarray(Image.fromarray((l * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
    traje = np.stack([l * .30 + med * .08 + .010] * 3, -1) * [1.0, .93, .84]; traje = traje * (.8 + .4 * ruido(N, 3, 24))[..., None]; camisa = np.clip(.42 + 2.1 * l, 0, .86)[..., None] * np.array([1., .965, .89])
    polvo = np.clip(ruido(N, 5, 10) * .5 + ruido(N, 6, 60) * .35 + ruido(N, 7, 256) * .3 - .60, 0, 1) * .75; traje = traje * (1 - polvo[..., None]) + np.array([.40, .37, .32]) * polvo[..., None]
    b2 = traje * (1 - rojo[..., None]) + camisa * rojo[..., None]; b2 = b2 * (1 - piel[..., None]) + (b * [.98, .93, .90]) * piel[..., None]
    # cara: más vieja (surcos marcados, manchas, ojos irritados); debajo de la barba, blanco
    H = np.asarray(ab('head_color').resize((N, N), Image.LANCZOS), np.float32) / 255; bl = np.asarray(ab('head_color').resize((N, N), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255; v, u = np.mgrid[0:N, 0:N] / N; cara = s_(.62, .58, v)
    h = H + (H - bl) * .9 * cara[..., None]; mancha = s_(.70, .82, ruido(N, 11, 130)) * .13 * s_(.30, .12, np.abs(u - .5)) * cara; h = h * (1 - mancha[..., None] * [.45, .75, .9]); gris = (h @ [.3, .59, .11])[..., None]
    sat = (H.max(-1) - H.min(-1)) / (H.max(-1) + .01); pelo = np.asarray(Image.fromarray((s_(.36, .24, sat) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255 * (v < .46) * (np.abs(u - .5) > .10); pelo = np.clip(pelo * 1.6, 0, 1)
    h = h * (1 - pelo[..., None]) + np.clip(gris * 1.25 + .06, 0, .92) * np.array([1., .985, .95]) * pelo[..., None]; oj = np.minimum(np.hypot((u - .435) / .05, (v - .283) / .03), np.hypot((u - .565) / .05, (v - .283) / .03)); h = h * (1 - .20 * s_(1.3, .7, oj)[..., None] * [0, .55, .5])
    ba = barba_uv(u, v)[..., None] * .82; h = h * (1 - ba) + (np.array([.70, .68, .64]) * (.55 + .75 * gris)) * ba
    o = np.asarray(ab('opacity_color', 'RGBA').resize((512, 256), Image.LANCZOS), np.float32) / 255; lo = (o[..., :3] @ [.3, .59, .11])[..., None]; o3 = np.clip(lo * 1.5 + .22, 0, .93) * np.array([1., .98, .94])
    A = np.zeros((AH, AW, 4), np.float32); A[..., 3] = 1; A[:N, :N, :3] = b2; A[:N, N:, :3] = h; A[N:, :512, :3] = o3; A[N:, :512, 3] = np.clip(o[..., 3] * 1.3, 0, 1); Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/sagrada-gaudi-c.webp', quality=84, alpha_quality=80, method=6)
    B = Image.new('RGB', (AW, AH), (128, 128, 255)); B.paste(ab('body_normal').resize((N, N), Image.LANCZOS), (0, 0)); B.paste(ab('head_normal').resize((N, N), Image.LANCZOS), (N, 0)); B.resize((AW // 2, AH // 2), Image.LANCZOS).save(f'{OUT}/sagrada-gaudi-n.webp', quality=82, method=6)

# ---- mallas ----
def normales(p, f):
    n = np.zeros_like(p); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return nrm(n)
def mallas(rig):
    d = np.load(f'{EX}/gaudi.npz'); P, vi, mt, uv = d['pos'], d['vi'], d['mat'], d['uv'] % 1.00001; W = np.zeros((len(P), len(KEEP)))
    for i, n in enumerate(d['wn']): W[:, rig.to[str(n).replace(G.B, '')]] += d['wt'][:, i]
    D = {g: d['g_' + g] for g in GESTOS}; F = vi.reshape(-1, 3); fm = mt[::3]; M = {}; fp = F[fm == 1]; n0 = normales(P, fp); dN = {g: normales(P + D[g], fp) - n0 for g in GESTOS}
    at = np.where(mt[:, None] == 0, uv * [1024, 1024], np.where(mt[:, None] == 1, uv * 1024 + [1024, 0], uv * [512, 256] + [0, 1024])) / [AW, AH]
    def parte(sel, morf):
        L = np.isin(mt, sel); key = np.concatenate([vi[L, None], np.round(at[L] * 16384), np.round(d['nrm'][L] * 40)], 1); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); q = np.flatnonzero(L)[f]; v = vi[q]; j = np.argsort(-W[v], 1)[:, :4]; col = np.zeros((len(q), 4), np.uint8); col[:, 0] = mt[q] * 100; col[:, 3] = 255
        return dict(position=P[v], normal=d['nrm'][q], uv=at[q], color=col, joints=j, weights=np.take_along_axis(W[v], j, 1), index=inv.ravel()), v
    M['ropa'], _ = parte([0], False); M['cara'], v = parte([1, 2], True); tri = np.zeros(3, int)
    for i, g in enumerate(GESTOS): M[f'cara_{i}'] = dict(position=D[g][v], index=tri); M[f'cara_n{i}'] = dict(position=dN[g][v] * (mt[0] == mt[0]), index=tri)
    # ---- pelo: tiras que nacen de la piel, la siguen sin meterse dentro y caen ----
    import bpy  # trae mathutils
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    bv = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(map(int, t)) for t in fp]); U = np.zeros((len(P), 2)); U[vi[mt == 1]] = uv[mt == 1]; T3 = P[fp]; area = np.linalg.norm(np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]), axis=1); rng = np.random.default_rng(1852)
    uvf = uv[mt == 1].reshape(-1, 3, 2); H = np.asarray(Image.open(f'{AV}Textures/m004_head_color.tga').convert('RGB').resize((512, 512), Image.BOX), np.float32) / 255; sat = (H.max(-1) - H.min(-1)) / (H.max(-1) + .01)
    def raices(n, peso):              # puntos al azar sobre la cara, con separación mínima
        ok = area * (uvf[..., 1].max(1) < .62); t = rng.choice(len(fp), n * 14, p=ok / ok.sum()); a, b = rng.random((2, len(t))); k = a + b > 1; a[k], b[k] = 1 - a[k], 1 - b[k]; w = np.stack([1 - a - b, a, b], 1); q = (T3[t] * w[..., None]).sum(1); u = (uvf[t] * w[..., None]).sum(1); s = rng.random(len(t)) < peso(u, q); q, u, t, w = q[s], u[s], t[s], w[s]; r = .0028; keep = []; ar = cKDTree(q); fuera = np.zeros(len(q), bool)
        for i in range(len(q)):
            if fuera[i]: continue
            keep.append(i); fuera[ar.query_ball_point(q[i], r)] = True
            if len(keep) >= n: break
        return q[keep], u[keep], fp[t[keep]], w[keep]
    pos, nor, tuv, col, jo, we, idx, dl, vn = [], [], [], [], [], [], [], {g: [] for g in GESTOS}, 0
    def tiras(n, peso, rumbo, largo, ancho, alza, cae, cols, seg=5, barba=True):
        nonlocal vn
        for q, u, t, w in zip(*raices(n, peso)):
            nn = nrm((n0[t] * w[:, None]).sum(0)); dr = nrm(rumbo(q, u, nn) + rng.normal(0, .13, 3)); dr = nrm(dr - nn * (dr @ nn)); L = largo(q, u) * rng.uniform(.75, 1.2); an = ancho * rng.uniform(.75, 1.25); c = rng.choice(cols); p = q - nn * .0012; v = nrm(dr + nn * alza * rng.uniform(.7, 1.3)); fl = rng.random() < .5; tono = rng.uniform(.35, .85); fase = rng.random(); Wj = (W[t] * w[:, None]).sum(0); j = np.argsort(-Wj)[:4]; tuerce = rng.normal(0, .35); De = {g: (D[g][t] * w[:, None]).sum(0) for g in GESTOS}
            for i in range(seg + 1):
                k = i / seg; lado = nrm(np.cross(v, nn)); lado = nrm(lado + nn * tuerce * k * .5); a = an * (.75 + .35 * np.sin(k * np.pi)) * (1 - .25 * k)
                for s in (-1, 1): pos.append(p + lado * s * a * .5); nor.append(nrm(nn * .8 + v * .12 + lado * s * .45 + np.cross(lado, v) * .15)); x = (c + (.96 if (s > 0) != fl else .04)) / 8; tuv.append((x, (.703 + .294 * k) if barba else .69 * k)); col.append((k * 255, fase * 255, tono * 255, 255 * (.45 + .55 * min(1, k * 2.2)))); jo.append(j); we.append(Wj[j]); [dl[g].append(De[g]) for g in GESTOS]
                if i < seg: e = vn + i * 2; idx.extend([e, e + 1, e + 2, e + 1, e + 3, e + 2])
                p = p + v * L / seg; v = nrm(v + np.array([0, -1., 0]) * cae * (k + .3) + rng.normal(0, .05, 3)); co, no, _, dist = bv.find_nearest(Vector(p)); co, no = np.array(co), np.array(no); al = (p - co) @ no; mi = .0025 + .006 * min(1, k * 2)
                if al < mi: p = p + no * (mi - al); v = nrm(v - no * min(0, v @ no))
            vn += (seg + 1) * 2
    x_ = lambda u: abs(u[0] - .5); arr = np.array
    bigote = lambda u, q: s_(.062, .05, np.abs(u[:, 0] - .5)) * s_(.368, .374, u[:, 1]) * s_(.396, .390, u[:, 1])
    tiras(860, lambda u, q: barba_uv(u[:, 0], u[:, 1]) * (1 - bigote(u, q)), lambda q, u, n: arr([np.sign(q[0]) * (.10 + 1.2 * max(0, .10 - x_(u)) * (u[1] < .43)) - q[0] * 1.5, -1., .10]), lambda q, u: np.interp(u[1], [.32, .40, .45, .50], [.016, .030, .052, .046]) * (1.15 if x_(u) < .09 else 1.), .0105, .48, .20, [1, 2, 3, 4, 5])
    tiras(190, bigote, lambda q, u, n: arr([np.sign(q[0] + 1e-4) * (.45 + 7 * x_(u)), -.75, .1]), lambda q, u: .017 + .20 * x_(u), .0085, .42, .22, [0, 1, 2, 3])
    cuero = lambda u, q: s_(.40, .28, sat[(u[:, 1] * 511).astype(int), (u[:, 0] * 511).astype(int)]) * (u[:, 1] < .42) * (np.abs(u[:, 0] - .5) > .11) * (q[:, 1] > P[fp].max((0, 1))[1] - .235)
    yT = P[fp].max((0, 1))[1]; alto = lambda u, q: s_(yT - .050, yT - .020, q[:, 1]) * s_(.075, .035, q[:, 2]) * .9
    tiras(900, lambda u, q: np.maximum(cuero(u, q), alto(u, q)), lambda q, u, n: arr([q[0] * 4.5, -.30 - .5 * (abs(q[0]) > .06), -1.]), lambda q, u: .040, .0125, .20, .10, [1, 2, 3, 4, 5, 6], seg=4)
    M['pelo'] = dict(position=arr(pos), normal=arr(nor), uv=arr(tuv), color=np.clip(arr(col), 0, 255), joints=arr(jo), weights=arr(we), index=arr(idx))
    for i, g in enumerate(GESTOS): M[f'pelo_{i}'] = dict(position=arr(dl[g]), index=tri)
    return M

# ---- movimientos ----
FPS = 24
def clips(rig):
    K.find_curl(rig); Cl, info = {}, {}; B = rig.bind; R0, T0 = rig.clip(f'{EX}/m_idle_breathe_01.npz'); F0 = len(R0) - 1; pie = {S: B[IX[f'{S} Foot']] for S in 'LR'}; UP = np.array([0, 1., 0])
    def pon(n, p, lp=True, g=None, **q):    # g: gesto por fotograma [llanto, alegría, fuerza, horror, párpado]
        F = len(p.R); Cl[n] = dict(fps=FPS, loop=lp, world=rig.fk(p.R, p.T)); g = np.zeros((F, 5)) if g is None else np.broadcast_to(np.stack([np.broadcast_to(np.asarray(x, float), (F,)) for x in g], 1), (F, 5)); info[n] = dict(dur=round(F / FPS, 4), loop=lp, gesto=[[round(float(x), 2) for x in f] for f in g], **q)
    def base(n, chepa=.13, abre=0.):        # de pie, viejo: algo encorvado y con la cabeza adelantada
        R, T = resample(R0[:F0], T0[:F0], n); p = Pose(rig, R, T); u = np.arange(n) / n; f = {S: (p.p(f'{S} Foot') + [s * abre, 0, 0], p.r(f'{S} Foot')) for S, s in (('L', 1), ('R', -1))}; p.turn('Spine', [1, 0, 0], chepa * .4); p.turn('Spine2', [1, 0, 0], chepa); p.turn('Neck', [1, 0, 0], chepa * .5); p.turn('Head', [1, 0, 0], -chepa * 1.5); return p, u, f
    def pies(p, f, rod=(.14, .1, 1.)):
        for S, s in (('L', 1), ('R', -1)): p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', f[S][0], np.array([s * rod[0], rod[1], rod[2]])); p.setr(f'{S} Foot', f[S][1])
    mano = lambda p, S, tg, codo: p.limb(f'{S} UpperArm', f'{S} Forearm', f'{S} Hand', tg, np.asarray(codo, float)); s3 = lambda *a: np.stack(np.broadcast_arrays(*[np.asarray(x, float) for x in a]), 1); parp = lambda u, *a: sum(np.exp(-((u - x) / .018) ** 2) for x in a)
    lados = (('L', 1), ('R', -1))
    # espera: se frota las manos mirando arriba, nervioso
    p, u, f = base(96); p.turn('Head', [1, 0, 0], -.20 + .03 * np.sin(TAU * u)); p.turn('Head', [0, 1, 0], .12 * np.sin(TAU * u))
    for S, s in lados: w = .018 * np.sin(TAU * 4 * u) * s; mano(p, S, s3(s * .045 + 0 * u, 1.13 + w, .30 + .4 * w), [s * .9, -.8, 0]); p.hand(S, s3(-s * .75, .55 + 0 * u, .35), [-s * .5, -.2, -.8 * s]); p.curl(S, .55, .4)
    pon('espera', p, g=[.15, 0, 0, .12, parp(u, .2, .55, .86)])
    # salta: botes de alegría con los puños al cielo, llorando
    n = 40; p, u, f = base(n, .02, .04); ph = (u * 2) % 1; air = np.clip((ph - .26) / .52, 0, 1); hop = 4 * air * (1 - air) * .27; ag = keys(ph, (0, .10), (.12, .17), (.26, 0.), (.78, 0.), (.90, .13), (1, .10)); k = np.where(u < .5, 1, -1); a = np.sin(np.pi * air); p.T[:, 1] += hop - ag; p.up(); p.turn('Spine', [1, 0, 0], ag * 1.3 - .16 * a); p.turn('Spine1', [0, 0, 1], .10 * k * a); p.turn('Head', [1, 0, 0], -.32 - ag * .8)
    for S, s in lados:
        q = f[S][0] + s3(s * .03, hop + a * .07 * (1 + 1.4 * (k == s)), -a * (.05 + .20 * (k == s))); p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', q, np.array([s * .3, 0, 1.])); p.setr(f'{S} Foot', rot([1, 0, 0], a * .8) @ f[S][1]); b = keys(ph, (0, 0.), (.12, -.12), (.38, 1.), (.7, .85), (1, 0.)); mano(p, S, p.p(f'{S} UpperArm') + s3(s * (.20 + .06 * b), .33 + .16 * b, .10 - .10 * b), [s, -.3, .15]); p.hand(S, s3(s * .12, 1 + 0 * b, .1), [-s * .4, 0, .85]); p.curl(S, 1.15, .75)
    pon('salta', p, g=[.45, .95, 0, 0, .15])
    # llora: se tapa la cara, solloza y se seca con la manga
    n = 72; p, u, f = base(n, .20); so = np.maximum(0, np.sin(TAU * 6 * u)) ** 2 * (.55 + .45 * np.sin(TAU * u)); p.turn('Spine', [1, 0, 0], .12 + .045 * so); p.turn('Head', [1, 0, 0], .20 - .06 * so); h = p.p('Head'); ab = st(u, .55, .66) * (1 - st(u, .86, .97))
    for S, s in lados:
        p.turn(f'{S} Clavicle', [0, 0, 1], s * (.12 + .12 * so)); hr = p.r('Head') @ B[IX['Head'], :3, :3].T; en = lambda v: p.p('Head') + (hr @ np.asarray(v, float)[..., None])[..., 0]; x = ab * (S == 'L'); mano(p, S, en(s3(s * (.062 + .10 * x), -.005 - .16 * x, .165 + .10 * x)), [s * .8, -1., .3]); p.hand(S, (hr @ s3(-s * .22, 1 + 0 * x, -.10)[..., None])[..., 0], (hr @ s3(-s * .25, 0 * x, -1)[..., None])[..., 0]); p.curl(S, .30, .15)
    pon('llora', p, g=[1., 0, 0, 0, .45 + .3 * so])
    # abraza: el balón está fijo en el muro, a 1,20 m del suelo y .43 delante; a él le tiran de atrás y no suelta
    BAL = np.array([0, 1.20, .43]); n = 48; p, u, f = base(n, .06); ti = .5 + .5 * np.sin(TAU * 2 * u + .7 * np.sin(TAU * u)); p.T[:, 2] += -.16 - .055 * ti; p.T[:, 1] -= .13 + .03 * ti; p.T[:, 0] += .025 * np.sin(TAU * u); p.up(); p.turn('Pelvis', [1, 0, 0], .30); p.turn('Spine1', [1, 0, 0], .30 - .10 * ti); p.turn('Spine2', [1, 0, 0], .10); p.turn('Neck', [1, 0, 0], -.05); p.turn('Head', [1, 0, 0], -.25); p.turn('Head', [0, 1, 0], .95); p.turn('Head', [0, 0, 1], -.10 + .05 * np.sin(TAU * 4 * u))
    f = {'L': (B[IX['L Foot'], :3, 3] + [.05, 0, .20], f['L'][1]), 'R': (B[IX['R Foot'], :3, 3] + [-.05, 0, -.14], f['R'][1])}; pies(p, f)
    for S, s in lados: p.turn(f'{S} Clavicle', [0, 1, 0], -s * .35); mano(p, S, BAL + s3(-s * .015, (.055 if s > 0 else -.075) + .004 * np.sin(TAU * 12 * u), .165 + 0 * u), [s * 1.2, -.35 if s > 0 else -.8, .1]); p.hand(S, [-s * 1., .1, -.12], [0, -s * .05, -1]); p.curl(S, .45, .3)
    pon('abraza', p, g=[.35, 0, .85, 0, .1 + .2 * ti])
    # tira: el mismo balón, a tirones: un pie contra el muro, el culo atrás y los brazos estirados
    n = 48; p, u, f = base(n, .02); ph = (u * 2) % 1; ti = keys(ph, (0, 0.), (.30, 1.), (.52, .85), (.62, .95), (.80, .1), (1, 0.)); p.T[:, 2] += -.20 - .15 * ti; p.T[:, 1] -= .20 + .05 * ti; p.T[:, 0] += .03 * np.sin(TAU * u); p.up(); p.turn('Pelvis', [1, 0, 0], .12 - .22 * ti); p.turn('Spine1', [1, 0, 0], .34 - .30 * ti); p.turn('Neck', [1, 0, 0], .10); p.turn('Head', [1, 0, 0], -.20 - .35 * ti); p.turn('Head', [0, 1, 0], .30 * np.sin(TAU * u)); p.turn('Head', [0, 0, 1], .05 * np.sin(TAU * 12 * u) * ti)
    p.limb('L Thigh', 'L Calf', 'L Foot', s3(.10 + 0 * u, .55, .30), np.array([.5, .6, .7])); p.setr('L Foot', rot([1, 0, 0], -1.15) @ pie['L'][:3, :3]); p.limb('R Thigh', 'R Calf', 'R Foot', B[IX['R Foot'], :3, 3] + [-.02, 0, -.04], np.array([-.25, .1, 1.])); p.setr('R Foot', f['R'][1])
    for S, s in lados: p.turn(f'{S} Clavicle', [0, 1, 0], -s * .30); mano(p, S, BAL + s3(s * .118 + .004 * np.sin(TAU * 12 * u), -.01, .02 + 0 * u), [s * 1., -.8, -.1]); p.hand(S, [-s * .30, .05, 1.], [-s * 1., 0, -.1]); p.curl(S, .40, .25)
    pon('tira', p, g=[.15, 0, .55 + .45 * ti, 0, .15 + .55 * ti])
    # vacio: sigue abrazado a la nada; abre los brazos, se mira las manos, mira el hueco y se las lleva a la cabeza
    n = 84; p, u, f = base(n, .10); t = np.arange(n) / FPS; q = 1 - st(t, .3, 1.0); p.T[:, 2] -= .12 * q; p.T[:, 1] -= .08 * q; p.up(); p.turn('Pelvis', [1, 0, 0], .22 * q); p.turn('Spine1', [1, 0, 0], .2 * q); p.turn('Head', [1, 0, 0], keys(t, (0, -.15), (.8, .42), (1.5, .45), (1.95, -.18), (3.5, -.28))); pies(p, f); h0 = np.array([0, 1.20, .43])
    for S, s in lados:
        sien = p.p('Head') + [s * .115, .135, .035]; aire = np.broadcast_to(np.array([s * .20, 1.12, .40]), (n, 3)); k1, k2 = st(t, .35, 1.0)[:, None], st(t, 1.9, 2.5)[:, None]; mano(p, S, (h0 + [-s * .015, .05 * s, .16]) * (1 - k1) + aire * k1 * (1 - k2) + sien * k1 * k2, s3(s * 1.2, -.7 + .6 * k2[:, 0], .1)); d = nrm(np.array([-s, .1, -.1]) * (1 - k1) + np.array([-s * .1, .1, 1.]) * k1 * (1 - k2) + np.array([-s * .35, 1., -.25]) * k2); pa = nrm(np.array([0, 0, -1.]) * (1 - k1) + np.array([-s * .2, 1., 0]) * k1 * (1 - k2) + np.array([-s, 0, -.15]) * k2); p.hand(S, d, pa); p.curl(S, .35, .2)
    pon('vacio', p, False, g=[.1 + .25 * st(t, 1.4, 2.), 0, .5 * q, st(t, 1.7, 2.2), parp(t / 3.5, .30, .36)])
    # manos: manos a la cabeza, sin creérselo
    n = 60; p, u, f = base(n, .05); p.turn('Spine', [0, 1, 0], .10 * np.sin(TAU * u)); p.turn('Head', [1, 0, 0], -.22); p.turn('Head', [0, 1, 0], .22 * np.sin(TAU * u))
    for S, s in lados: hr = p.r('Head') @ B[IX['Head'], :3, :3].T; mano(p, S, p.p('Head') + (hr @ np.array([s * .115, .135, .035])), [s * 1.2, -.05, .1]); p.hand(S, hr @ np.array([-s * .35, 1., -.25]), hr @ np.array([-s, 0, -.15])); p.curl(S, .30, .15)
    pon('manos', p, g=[.30, 0, 0, .95, parp(u, .4)])
    # corre: carrera torpona, sin avanzar (v = velocidad en m/s)
    R, T = rig.clip(f'{EX}/m_run_funny_02.npz'); d = T[-1, 2] - T[0, 2]; F = len(R) - 1; T = T[:-1].copy(); T[:, 2] -= T[0, 2] + d * np.arange(F) / F; T[:, 0] -= T[:, 0].mean(); m = round(F * FPS / 30); R, T = resample(R[:-1], T, m); p = Pose(rig, R, T); p.turn('Spine1', [1, 0, 0], .08); pon('corre', p, g=[0, .15, .5, .1, 0], v=round(float(d / F * 30), 3))
    # chilena: de espaldas a la portería (la portería queda en −Z). Golpea con la derecha en t = .92 y cae de espaldas
    n = 60; p, u, f = base(n, .0); t = np.arange(n) / FPS; gi = keys(t, (0, 0), (.30, -.12), (.52, .20), (.75, 1.05), (.92, 1.58), (1.10, 1.80), (1.32, 1.62), (1.6, 1.571), (2.5, 1.571)); y = keys(t, (0, .93), (.30, .66), (.46, .95), (.72, 1.34), (.92, 1.44), (1.08, 1.22), (1.32, .24), (1.42, .19), (1.52, .215), (1.7, .165), (2.5, .165)); z = keys(t, (0, 0), (.3, .02), (.92, -.32), (1.32, -.62), (2.5, -.66)); p.T[:] = s3(0 * t, y, z); p.up(); p.turn('Pelvis', [1, 0, 0], -gi); Q = rot([1, 0, 0], -gi); lo = lambda *v: (Q @ s3(*v)[..., None])[..., 0]; hu = keys(t, (0, .1), (.3, .55), (.52, -.10), (.80, .10), (.92, .50), (1.1, .30), (1.35, .22), (1.6, .05), (2.5, .05)); p.turn('Spine', [1, 0, 0], hu * .6); p.turn('Spine1', [1, 0, 0], hu * .4); p.turn('Neck', [1, 0, 0], keys(t, (0, 0), (.9, .28), (1.35, .45), (1.7, .05), (2.5, .1)))
    pr = {'R': ((0, [-.10, -.83, 0]), (.30, [-.11, -.57, .02]), (.50, [-.11, -.80, -.08]), (.70, [-.12, -.62, .10]), (.82, [-.11, -.38, .60]), (.92, [-.09, .10, .84]), (1.02, [-.07, .40, .70]), (1.20, [-.09, .05, .72]), (1.40, [-.14, -.60, .40]), (1.62, [-.16, -.80, .04]), (2.5, [-.16, -.81, .02])), 'L': ((0, [.10, -.83, 0]), (.30, [.11, -.57, .02]), (.46, [.11, -.70, .15]), (.64, [.12, -.16, .66]), (.76, [.12, -.10, .74]), (.92, [.13, -.52, .38]), (1.10, [.14, -.66, .22]), (1.40, [.17, -.62, .34]), (1.62, [.19, -.56, .43]), (2.5, [.19, -.56, .43]))}
    suelo = st(t, 1.36, 1.6)
    for S, s in lados: p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', p.p('Pelvis') + lo(*keys(t, *pr[S]).T), lo(s * .15 + 0 * t, .25 + 0 * t, 1 + 0 * t)); pt = keys(t, (0, 0), (.30, -.1), (.55, .9), (.92, .75), (1.3, .5), (1.6, .25), (2.5, .2)) * (1 if S == 'R' else .7); p.setr(f'{S} Foot', Q @ rot([1, 0, 0], pt) @ pie[S][:3, :3])
    bz = lambda s: keys(t, (0, [s * .16, -.44, .08]), (.30, [s * .22, -.30, -.34]), (.55, [s * .22, .34, .28]), (.80, [s * .48, .10, -.02]), (.95, [s * .50, .02, -.12]), (1.20, [s * .40, -.14, -.30]), (1.34, [s * .42, -.22, -.12]), (1.6, [s * .46, .04, -.06]), (2.5, [s * .46, .06, -.06]))
    for S, s in lados: mano(p, S, p.p(f'{S} UpperArm') + lo(*bz(s).T), lo(s * .8 + 0 * t, -.5 + 0 * t, -.5 + 0 * t)); p.hand(S, lo(s * .8 + 0 * t, .1 + 0 * t, -.15 + 0 * t), lo(0 * t, -.2 * s + 0 * t, 0 * t - 1), st(t, .6, .9)); p.curl(S, .25, .1)
    i = int(round(.92 * FPS)); emp = p.p('R Toe0')[i] * .6 + p.p('R Foot')[i] * .4; pon('chilena', p, False, g=[0, st(t, 1.6, 2.), keys(t, (0, .3), (.8, 1), (1.4, .9), (1.7, 0), (2.5, 0)), 0, parp(t / 2.5, .56)], golpe=.92, balon=[round(float(x), 3) for x in emp + [0, .13, -.06]])
    # rodillas: de rodillas en el césped, brazos al cielo, el gol de su vida
    n = 60; p, u, f = base(n, -.05); p.T[:, 1] = .505 + .012 * np.sin(TAU * 3 * u); p.T[:, 2] = -.05; p.up(); p.turn('Pelvis', [1, 0, 0], -.16); p.turn('Spine1', [1, 0, 0], -.22 + .05 * np.sin(TAU * 3 * u)); p.turn('Head', [1, 0, 0], -.42)
    for S, s in lados:
        p.limb(f'{S} Thigh', f'{S} Calf', f'{S} Foot', s3(s * .15 + 0 * u, .095, -.40), np.array([s * .35, -.3, 1.])); p.setr(f'{S} Foot', rot([1, 0, 0], 1.25) @ pie[S][:3, :3]); mano(p, S, p.p(f'{S} UpperArm') + s3(s * (.30 + .03 * np.sin(TAU * 3 * u)), .42 + .03 * np.sin(TAU * 3 * u + .5), -.02), [s, -.2, -.3]); p.hand(S, s3(s * .30 + 0 * u, 1, -.05), [-s * .5, .1, .8]); p.curl(S, .12, .05)
    pon('rodillas', p, g=[.55, .95, 0, 0, .5])
    # protesta: brazos abiertos, «¿pero qué casco?»
    n = 60; p, u, f = base(n, .10, .03); q = np.abs(np.sin(TAU * 2 * u)); p.turn('Spine', [1, 0, 0], .08 + .05 * q); p.turn('Head', [0, 1, 0], .14 * np.sin(TAU * 2 * u)); p.turn('Head', [1, 0, 0], -.08); pies(p, f)
    for S, s in lados: p.turn(f'{S} Clavicle', [0, 0, 1], s * .16 * q); mano(p, S, s3(s * (.33 + .05 * q), 1.10 + .09 * q, .30), [s * .7, -1, -.4]); p.hand(S, s3(s * .55, .15 + .15 * q, .8), [-s * .1, 1., .1]); p.curl(S, .22, .05)
    pon('protesta', p, g=[.55 * (1 - q * .5), 0, .25, .6 * q, parp(u, .13, .63)])
    ab = nrm(np.array([0, 0, 1.])); return Cl, dict(clips=info, balon=BAL.tolist(), cabeza=[round(float(x), 4) for x in B[IX['Head']][:3, 3]], mano={S: [round(float(x), 4) for x in B[IX[f'{S} Hand']][:3, 3]] for S in 'LR'})

if __name__ == '__main__':
    os.makedirs(EX, exist_ok=True)
    if not os.path.exists(f'{EX}/gaudi.npz') or not os.path.exists(f'{EX}/m_run_funny_02.npz'): extrae()
    if len(sys.argv) < 4: texturas()
    rig = G.Rig(f'{EX}/gaudi.npz'); M = mallas(rig); Cl, ex = clips(rig); ex['gestos'] = list(GESTOS); [m.update(nq=127) for m in M.values()]; write_pack(f'{OUT}/sagrada-gaudi.pack', M, dict(names=KEEP, bind=rig.bind), Cl, ex); print('alto', M['ropa']['position'][:, 1].min().round(3), M['cara']['position'][:, 1].max().round(3), 'golpe', ex['clips']['chilena']['balon'])
