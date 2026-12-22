"""Aficionados de primer plano del plano de calle: cuatro personas de Microsoft Rocketbox (MIT) con bufanda y bandera de capa modeladas aquí.
Escribe assets/gente.pack y assets/gente_{c,n}.webp.  uso: python gente_build.py <Microsoft-Rocketbox> <carpeta temporal>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
import players_extract as X, players_rig as G
from pack import write_pack

RB, TMP = sys.argv[1:3]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); IX = G.IX
AV = {'g0': 'Avatars/Adults/Male_Adult_17', 'g1': 'Avatars/Adults/Male_Adult_01', 'g2': 'Avatars/Adults/Female_Adult_02', 'g3': 'Avatars/Adults/Female_Adult_05'}
TAG = {'g0': 'm022', 'g1': 'm002', 'g2': 'f002', 'g3': 'f005'}
WALK = {'g0': 'm_walk_neutral', 'g1': 'm_walk_cool_01', 'g2': 'f_walk_neutral', 'g3': 'f_walk_stroll_01'}
CHEER = {'g1': ('m_cheer_05', 20, 140, 12), 'g2': ('f_cheer_04', 20, 90, 12)}
# mangas en la textura (y0, y1); el torso ocupa siempre la columna central
SLEEVE = {'g0': (.42, .86), 'g1': (.42, .63), 'g2': (.28, .52), 'g3': (.27, .53)}
PIEL, ROPA, PANT, BUFANDA, CAPA = range(5)
S = 512

def weld_normals(P, F):
    _, w = np.unique(np.round(P * 20000), axis=0, return_inverse=True); w = w.ravel()
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(N, w[F[:, k]], fn)
    N = N[w]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def top4(W): j = np.argsort(-W, 1)[:, :4]; return j, np.take_along_axis(W, j, 1)

def surf(P, o, d, rad):
    """Distancia a la que la piel queda más lejos de `o` en la dirección horizontal `d`."""
    v = P - o; t = v @ d; perp = np.linalg.norm(v - t[:, None] * d, axis=1); k = perp < rad; return t[k].max() if k.any() else 0

def body(k, i):
    d = np.load(f'{TMP}/{k}.npz'); rig = G.Rig(f'{TMP}/{k}.npz'); sel = np.repeat(d['mat'].reshape(-1, 3)[:, 0] != 2, 3)      # fuera las tiras de pelo con alfa
    P, uv, mat, vi = d['pos'][sel], d['uv'][sel] % 1.00001, d['mat'][sel], d['vi'][sel]; W = np.zeros((len(P), len(G.KEEP)))
    for c, n in enumerate(d['wn']): W[:, rig.to[n.replace(G.B, '')]] += d['wt'][sel][:, c]
    x, y = uv[:, 0], uv[:, 1]; part = np.full(len(P), PIEL); b = mat == 0; a0, a1 = SLEEVE[k]
    tri = lambda q: np.repeat(np.median(q.reshape(-1, 3), 1), 3); x, y = tri(x), tri(y); alto = tri(P[:, 1])
    part[b & (alto < 1.02)] = PANT; part[b & (x > .31) & (x < .69) & (y < .9) & (alto > .62)] = ROPA; part[b & ((x < .31) | (x > .69)) & (y > a0) & (y < a1) & (alto > .7)] = ROPA
    U = np.stack([(i + np.clip(uv[:, 0], .001, .999)) / 4, (mat + np.clip(uv[:, 1], .001, .999)) / 2], 1)
    key = np.concatenate([vi[:, None], np.round(U * 8192), part[:, None]], 1); _, f, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); F = inv.reshape(-1, 3)
    nr = d['nrm'][sel][f]; j, w = top4(W[f]); m = dict(P=P[f], N=nr, U=np.round(U[f] * 8192) / 8192, K=part[f], j=j, w=w, F=F)
    print(k, 'triángulos', len(F), {int(q): int((part == q).sum() // 3) for q in np.unique(part)}); return rig, m

def strip(rows, cols, V, U, k, weights):
    F = []
    for r in range(rows - 1):
        for c in range(cols - 1): a = r * cols + c; F += [[a, a + cols, a + 1], [a + 1, a + cols, a + cols + 1]]
    F = np.array(F); return dict(P=V, N=weld_normals(V, F), U=U, K=np.full(len(V), k), F=F, j=np.argsort(-weights, 1)[:, :4], w=np.take_along_axis(weights, np.argsort(-weights, 1)[:, :4], 1))

def W_(n, **k):
    w = np.zeros((n, len(G.KEEP)))
    for q, v in k.items(): w[:, IX[q]] = v
    return w

def scarf(rig, m):
    """Bufanda: vuelta al cuello y dos caídas por delante."""
    P = m['P']; nk = rig.bind[IX['Neck'], :3, 3]; R, C = 34, 9; V, U = [], []
    for r in range(R):                                    # anillo
        th = r / (R - 1) * 2 * np.pi; dr = np.array([np.sin(th), 0, np.cos(th)]); y = nk[1] + .035 - .03 * np.cos(th) + .006 * np.sin(th * 3); o = np.array([0, y, nk[2] + .01])
        rad = min(max(surf(P, o, dr, .035), .055), .105) + .012 + .006 * np.sin(th * 5 + 1)
        for c in range(C): a = c / (C - 1) * 2 * np.pi; V.append(o + dr * (rad + .017 + .020 * np.cos(a)) + np.array([0, .040 * np.sin(a), 0])); U.append([r / (R - 1) * 3, c / (C - 1)])
    ring = strip(R, C, np.array(V), np.array(U), BUFANDA, W_(R * C, Neck=.55, Spine2=.45)); parts = [ring]
    for s, L in ((-1, .46), (1, .38)):                    # caídas
        V, U, n, c = [], [], 12, 5
        for r in range(n):
            y = nk[1] - .01 - r / (n - 1) * L; x0 = s * (.045 + .02 * r / (n - 1))
            for q in range(c): x = x0 + (q / (c - 1) - .5) * .12; o = np.array([x, y, nk[2]]); z = surf(P, o, np.array([0, 0, 1.]), .03); V.append([x, y, nk[2] + max(z, .06) + .016 + .008 * np.sin(q * 1.7 + r * .8)]); U.append([r / (n - 1) * L / .19 + 3, q / (c - 1)])
        V = np.array(V); V[:, 2] = np.maximum.accumulate(V[:, 2].reshape(n, c), 0).ravel() if n else V[:, 2]
        t = np.repeat(np.arange(n) / (n - 1), c); w = W_(n * c); w[:, IX['Spine2']] = 1 - t * .5; w[:, IX['Spine1']] = t * .5; parts.append(strip(n, c, V, np.array(U), BUFANDA, w))
    return parts

def cape(rig, m):
    """Bandera a modo de capa: de hombro a hombro, hasta la corva, separada del cuerpo; las esquinas de arriba se anudan delante del cuello."""
    P = m['P']; b = rig.bind; sl, sr = b[IX['L UpperArm'], :3, 3], b[IX['R UpperArm'], :3, 3]; nk = b[IX['Neck'], :3, 3]; R, C = 13, 17; V, U = [], []; hw = abs(sl[0] - sr[0]) / 2 + .10; sg = np.sign(sl[0])
    for r in range(R):
        t = r / (R - 1)
        for c in range(C):
            u = c / (C - 1) * 2 - 1; a = abs(u); x = u * hw * (1 + .10 * t); yt = nk[1] + .035 - .10 * a ** 1.6; y = yt - t * (1.02 - .1 * a)
            back = nk[2] - .13 - .05 * np.sqrt(t) + .085 * a ** 2.2 + .022 * np.sin(u * 9 + .6) * t ** .6 - .02 * t
            if r < 7: back = min(back, nk[2] - surf(P, np.array([x, y, nk[2]]), np.array([0, 0, -1.]), .05) - .02)
            if r == 0: back = nk[2] + .015 + .02 * a; y += .03 * (1 - a)      # el borde de arriba monta sobre los hombros
            V.append([x, y, back]); U.append([(u * sg * -1 + 1) / 2, t])
    t = np.repeat(np.arange(R) / (R - 1), C); w = W_(R * C); w[:, IX['Spine2']] = np.clip(1 - t * 1.4, .1, 1); w[:, IX['Spine1']] = np.clip(t * 1.4, 0, .5); w[:, IX['Pelvis']] = np.clip(t * 1.4 - .5, 0, .8)
    return strip(R, C, np.array(V), np.array(U), CAPA, w)

def merge(ps):
    o, n = [], 0
    for p in ps: o.append(p['F'] + n); n += len(p['P'])
    c = lambda k: np.concatenate([p[k] for p in ps]); K = np.zeros((n, 4), np.uint8); K[:, 0] = c('K') * 16; K[:, 3] = 255
    return dict(position=c('P'), normal=c('N'), uv=c('U'), color=K, joints=c('j'), weights=c('w'), index=np.concatenate(o))

def textures():
    out = {}
    for kind, q in (('color', 80), ('normal', 74)):
        A = Image.new('RGB', (4 * S, 2 * S))
        for i, k in enumerate(AV):
            for r, part in enumerate(('body', 'head')): A.paste(Image.open(f'{RB}/Assets/{AV[k]}/Textures/{TAG[k]}_{part}_{kind}.tga').convert('RGB').resize((S, S), Image.LANCZOS), (i * S, r * S))
        A.save(f'{OUT}/gente_{kind[0]}.webp', quality=q, method=6); out[kind] = A
    # luminancia media del torso de cada uno, para teñir la ropa sin apagarla
    a = np.asarray(out['color']).astype(np.float32) / 255; a = np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]
    return [round(float(np.median(a[int(.12 * S):int(.40 * S), i * S + int(.38 * S):i * S + int(.62 * S)])), 4) for i in range(4)]

if __name__ == '__main__':
    X.AV.clear(); X.AV.update(AV); jobs = sorted({f'xy/{v}' for v in WALK.values()}) + [v[0] for v in CHEER.values()]
    with ProcessPoolExecutor(4) as ex: a = ex.map(X.avatar, [k for k in AV if not os.path.exists(f'{TMP}/{k}.npz')]); c = ex.map(X.clip, [j for j in jobs if not os.path.exists(f'{TMP}/{j.split("/")[-1]}.npz')]); print(list(a), list(c))
    meshes, clips, info, bind0 = {}, {}, {}, None
    for i, k in enumerate(AV):
        rig, m = body(k, i); bind0 = rig.bind if bind0 is None else bind0; sc, cp = scarf(rig, m), cape(rig, m); meshes[k] = merge([m, *sc, cp])
        # cada uno conserva su esqueleto: se guarda mundo·inv(ligadura propia)·ligadura común
        fix = lambda W: W @ np.linalg.inv(rig.bind)[None] @ bind0[None]; pie = [IX['L Toe0'], IX['R Toe0']]
        R, T = rig.clip(f'{TMP}/{WALK[k]}.npz'); n = len(R) - 1; dz = T[-1, 2] - T[0, 2]; T = T[:-1].copy(); T[:, 2] -= dz * np.arange(n) / n; T[:, [0, 2]] -= T[:, [0, 2]].mean(0); W = rig.fk(R[:-1], T); W[:, :, 1, 3] -= W[:, pie, 1, 3].min() - rig.bind[pie, 1, 3].min()
        clips[k + 'anda'] = dict(fps=30, loop=True, world=fix(W)); info[k + 'anda'] = dict(dur=n / 30, v=round(float(dz / n * 30), 3))
        if k in CHEER:
            nm, a, n, x = CHEER[k]; R, T = rig.clip(f'{TMP}/{nm}.npz'); n = min(n, len(R) - a); R, T = G.loop(R, T, a, n, x); R, T = G.resample(R, T, round(n * 20 / 30)); W = rig.fk(R, T); W[:, :, 1, 3] -= W[:, pie, 1, 3].min(1).mean() - rig.bind[pie, 1, 3].min(); clips[k + 'salta'] = dict(fps=20, loop=True, world=fix(W)); info[k + 'salta'] = dict(dur=n / 30)
    L = textures(); print('luz de la ropa', L); write_pack(f'{OUT}/gente.pack', meshes, dict(names=G.KEEP, bind=bind0), clips, dict(clips=info, ropa=L)); print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in ('gente.pack', 'gente_c.webp', 'gente_n.webp')})
