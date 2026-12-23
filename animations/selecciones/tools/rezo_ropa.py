"""Ropa de sagrada/rezo.js: caída de la tela (simulación de Blender), textura del punto y luz cocida en los vértices. La llama sagrada_rezo.py."""
import numpy as np
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def cae(V, F, fijo, choca, crece=.04, pasos=45, rigidez=8, dobla=2., masa=.25, sep=.004, rest=None):
    """V, F: tela ya colocada; fijo: peso 0..1 de sujeción; choca: [(V, F)] cuerpos contra los que cae"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.frame_start, s.frame_end = 1, pasos; s.gravity = (0, 0, -9.8); a = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], -1)
    def obj(n, V, F): m = bpy.data.meshes.new(n); m.from_pydata(a(np.asarray(V)).tolist(), [], [list(dict.fromkeys(map(int, f))) for f in F]); m.update(); o = bpy.data.objects.new(n, m); s.collection.objects.link(o); return o
    for i, (v, f) in enumerate(choca): o = obj(f'c{i}', v, f); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .002; o.collision.thickness_inner = .02; o.collision.cloth_friction = 12
    o = obj('tela', V, F); g = o.vertex_groups.new(name='f'); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(fijo) if w > 0]; k = o.modifiers.new('t', 'CLOTH'); c = k.settings; c.quality = 9; c.mass = masa; c.tension_stiffness = c.compression_stiffness = rigidez; c.shear_stiffness = rigidez * .6; c.bending_stiffness = dobla; c.air_damping = 3; c.tension_damping = c.compression_damping = c.shear_damping = 12; c.vertex_group_mass = 'f'; c.shrink_min = -crece; q = k.collision_settings; q.distance_min = sep; q.collision_quality = 4; q.use_self_collision = True; q.self_distance_min = .003; k.point_cache.frame_end = pasos
    for f in range(1, pasos + 1): s.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p = np.empty(len(V) * 3); e.vertices.foreach_get('co', p); p = p.reshape(-1, 3); return np.stack([p[:, 0], p[:, 2], -p[:, 1]], -1)
def arbol(L):
    import bpy; from mathutils.bvhtree import BVHTree
    v, f, n = [], [], 0
    for V, F in L: v.append(np.asarray(V)); f.append(np.asarray(F) + n); n += len(V)
    return BVHTree.FromPolygons(np.concatenate(v).tolist(), [list(dict.fromkeys(map(int, q))) for a in f for q in a])
def saca(V, T, sep):
    """empuja fuera del cuerpo lo que quede a menos de «sep»"""
    V = V.copy()
    for i, p in enumerate(V.tolist()):
        q, n, _, d = T.find_nearest(p, .08)
        if q is None: continue
        s = (np.array(p) - q) @ np.array(n)
        if s < sep: V[i] += np.array(n) * (sep - s)
    return V
def esfera(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); t = np.pi * (1 + 5 ** .5) * i; return np.stack([np.cos(t) * np.sin(f), np.cos(f), np.sin(t) * np.sin(f)], -1)
def luz(P, N, T, luces, n=150, lejos=1.2, grueso=None):
    """para cada vértice: cuánto ve de cada foco ancho (luces: direcciones), oclusión general y luz que atraviesa la carne"""
    D = esfera(n); W = [np.maximum(D @ nrm(np.array(l)), 0) ** 3 for l in luces]; o = np.zeros((len(P), len(luces) + 2)); C = N @ D.T; Dl = D.tolist(); k = nrm(np.array(luces[0])); kl = k.tolist()
    for i in range(len(P)):
        p = (P[i] + N[i] * .0007).tolist(); v = np.zeros(n)
        for j in np.flatnonzero(C[i] > .02): v[j] = T.ray_cast(p, Dl[j], lejos)[0] is None
        for m, w in enumerate(W): a = w * (C[i] > .02); s = a.sum(); o[i, m] = (a * v).sum() / s if s > 1e-6 else 0
        a = np.maximum(C[i], 0); o[i, -2] = (a * v).sum() / a.sum()
        if grueso:      # sale por el otro lado hacia la luz: cuánta carne hay hasta allí
            q = (P[i] - N[i] * .0008).tolist(); r = T.ray_cast(q, kl, .08); e = r[3] if r[0] is not None else .0; 
            if r[0] is not None: r2 = T.ray_cast((np.array(r[0]) + k * .0008).tolist(), kl, lejos); e = e if r2[0] is None else 1
            o[i, -1] = np.exp(-e / grueso)
    return o
def punto(n=512, m=4, r=.24, semilla=3):
    """azulejo de punto liso, m x m puntadas: normal (rg), hueco entre hilos (b)"""
    rng = np.random.default_rng(semilla); q = n / m; ss_ = 2; N = n * ss_; Q = N / m; z = np.full((N, N), -9.); t = np.linspace(-np.pi, np.pi, 520); vx = [(rng.normal(0, .025), rng.normal(0, .03), rng.uniform(.93, 1.07), rng.random() * 6) for _ in range(m * m)]
    for a in range(m):
        for b in range(m):      # cada puntada es una V: dos hebras que salen del mismo hueco y se meten bajo la puntada siguiente
            jx, jy, gr, fa = vx[a * m + b]
            for lado in (-1, 1):
                e = np.linspace(0, 1, 420); x = (a + .5 + lado * (.085 + .33 * np.clip(e / .72, 0, 1) ** 1.15 + .02 * np.sin(e * np.pi * 2)) + jx) * Q; y = (b + 1.25 - 1.95 * e + jy) * Q; h = .34 * np.sin(np.pi * np.clip(e * 1.15 + .10, 0, 1)) ** .8 - .50 * e ** 2.5 - .02; tx, ty = np.gradient(x), np.gradient(y); l = np.hypot(tx, ty) + 1e-9; nx, ny = -ty / l, tx / l; s = np.cumsum(l) / Q; w = np.linspace(-1, 1, 75) * r * gr * lado
                for u in w:
                    c = np.sqrt(max(1 - (u / (r * gr)) ** 2, 0)); f = np.arcsin(np.clip(u / (r * gr), -1, 1)); hilo = .030 * np.sin((s * 3.1 + f / np.pi * 1.6) * 2 * np.pi + fa) + .014 * np.sin((s * 7.3 + f * 3.2) * 2 * np.pi + fa * 3) + .010 * np.sin((s * 2.2 - f * 6.1) * 2 * np.pi); al = h + (r * c + hilo) * 1.; X = np.round(x + nx * u * Q).astype(int) % N; Y = np.round(y + ny * u * Q).astype(int) % N; np.maximum.at(z, (Y, X), al)
    from scipy.ndimage import gaussian_filter as gf, grey_closing
    z = np.where(z < -5, -.55, z); z = grey_closing(z, 3, mode='wrap')
    pel = np.zeros((N, N))      # pelillos sueltos
    for _ in range(170): x0, y0, an, cu = rng.random() * N, rng.random() * N, rng.random() * 6.3, rng.normal(0, .02); k = np.arange(int(rng.uniform(40, 170))); g = an + cu * k; X = (x0 + np.cumsum(np.cos(g))).astype(int) % N; Y = (y0 + np.cumsum(np.sin(g))).astype(int) % N; pel[Y, X] = 1
    pel = gf(pel, .8, mode='wrap'); z = gf(z, 1.0, mode='wrap') + .055 * pel; z = z.reshape(n, ss_, n, ss_).mean((1, 3)); dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2 * q; dy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / 2 * q; k = .62; nn = nrm(np.stack([-dx * k, dy * k, np.ones_like(z)], -1)); hu = np.clip((z - gf(z, q * .30, mode='wrap')) * 1.1 + .62, 0, 1) * np.clip((z + .55) / .75, .12, 1); return np.concatenate([nn[..., :2] * .5 + .5, hu[..., None]], -1), z
