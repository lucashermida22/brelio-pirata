"""La mochila de lona de Ana: saco, tapa y bolsillo simulados como tela en Blender, y los herrajes, la esterilla, la taza y la cuerda a mano. Lo llama galletas_ropa.py.
Ejes propios: la espalda en z = 0, el frente mira a +Z, la base en y = 0. Dentro de Blender, Z arriba y el frente a -Y."""
import math
import numpy as np
import bpy
import galletas_ropa as A
from galletas_ropa import Malla, normales, bvh, oclusion, curva, marcos, LONA, CUERO, HEBILLA, ESTERILLA, CUERDA
from ana_atrezo import suave, nz
PI = math.pi
yup = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)

def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def caja(n, w, d, h, c, corte=.03, r=.05):          # caja redondeada de malla pareja
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.name = n; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 5; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = corte * .5; bpy.ops.object.modifier_apply(modifier='b'); bpy.ops.object.modifier_apply(modifier='r')
    for f in o.data.polygons: f.use_smooth = True
    return o
def choca(o, g=.004): bpy.context.view_layer.objects.active = o; m = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = g; o.collision.cloth_friction = 18
def tela(o, pin=None, presion=0, encoge=0, rigidez=18, dobla=1.2, auto=False):
    m = o.modifiers.new('t', 'CLOTH'); s = m.settings; s.quality = 9; s.mass = .35; s.tension_stiffness = s.compression_stiffness = rigidez; s.shear_stiffness = rigidez * .5; s.bending_stiffness = dobla; s.shrink_min = encoge; s.air_damping = 3
    if presion: s.use_pressure = True; s.uniform_pressure_force = presion
    if pin: s.vertex_group_mass = pin; s.pin_stiffness = 1
    m.collision_settings.distance_min = .003; m.collision_settings.use_self_collision = auto; m.collision_settings.self_distance_min = .003; return m
def grupo(o, f, n='pin'):
    g = o.vertex_groups.new(name=n)
    for v in o.data.vertices:
        k = f(o.matrix_world @ v.co)
        if k > 0: g.add([v.index], k, 'REPLACE')
    return n
def corre(n):
    e = bpy.context.scene; e.frame_start = 1; e.frame_end = n
    for o in e.objects:
        for m in o.modifiers:
            if m.type == 'CLOTH': m.point_cache.frame_end = n
    for f in range(1, n + 1): e.frame_set(f)
def saca(o, sub=0):
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = sub
    d = bpy.context.evaluated_depsgraph_get(); q = o.evaluated_get(d); m = q.to_mesh(); m.calc_loop_triangles(); P = np.array([o.matrix_world @ v.co for v in m.vertices]); I = np.array([t.vertices for t in m.loop_triangles]); return P, I

def mochila():
    limpia(); W, D, H = .33, .20, .46
    saco = caja('saco', W, D, H, (0, -D / 2, H / 2), .026, .055); grupo(saco, lambda p: 1. if p.y > -.012 else .55 * float(p.z < .03)); tela(saco, 'pin', 2.6, -.085, 14, .5)
    for c, r in (((-.07, -.13, .12), .075), ((.08, -.12, .10), .07), ((.02, -.13, .27), .085), ((-.08, -.11, .36), .07), ((.09, -.10, .35), .065)):      # lo que lleva dentro
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=c); choca(bpy.context.object, .006)
    corre(34); P, I = saca(saco); P0 = P.copy()
    m = bpy.data.meshes.new('fijo'); m.from_pydata([tuple(p) for p in P], [], [tuple(map(int, t)) for t in I]); limpia(); fijo = bpy.data.objects.new('fijo', m) if False else None
    def pon(P, I, n):
        m = bpy.data.meshes.new(n); m.from_pydata([tuple(p) for p in P], [], [tuple(map(int, t)) for t in I]); m.update(); o = bpy.data.objects.new(n, m); bpy.context.collection.objects.link(o); return o
    choca(pon(P, I, 'saco'), .005)
    # tapa: una hoja que cae por delante; dos correas la sujetan
    alto = P[:, 2].max(); bpy.ops.mesh.primitive_grid_add(x_subdivisions=46, y_subdivisions=52, size=1); t = bpy.context.object; t.scale = (W * 1.14, .40, 1); t.location = (0, -.175, alto + .03); bpy.ops.object.transform_apply(location=True, scale=True)
    for v in t.data.vertices:      # esquinas redondeadas
        x, y = abs(v.co.x) / (W * .57), (-v.co.y - .20) / .175
        if y > 0: v.co.x *= 1 - .18 * y ** 3
    grupo(t, lambda p: 1. if p.y > .005 else 0.); tela(t, 'pin', 0, -.03, 16, 2.2, True); corre(46); Pt, It = saca(t)
    # bolsillo de delante, abierto por arriba para la lata
    limpia(); choca(pon(P, I, 'saco'), .003); zf = np.quantile(P[(np.abs(P[:, 0]) < .08) & (np.abs(P[:, 2] - .16) < .08)][:, 1], .02); zl = zf - .006 - .035      # centro de la lata
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.0965, depth=.070, location=(0, zl, .165), rotation=(PI / 2, 0, 0)); choca(bpy.context.object, .003)
    na, nb = 61, 33; aa, bb = np.meshgrid(np.linspace(-1, 1, na), np.linspace(0, 1, nb)); x = .128 * np.sign(np.sin(aa * PI / 2)) * np.abs(np.sin(aa * PI / 2)) ** .72; y = zf + .010 - (zf + .010 - (zl - .046)) * np.cos(aa * PI / 2) ** .40 * suave(0, .16, bb + .02); G = np.stack([x, y, .040 + .135 * bb - .012 * (1 - aa ** 2) * bb], -1).reshape(-1, 3); g = (np.arange(nb - 1)[:, None] * na + np.arange(na - 1)[None]).ravel(); Ig = np.stack([g, g + 1, g + na + 1, g, g + na + 1, g + na], 1).reshape(-1, 3)
    bo = pon(G, Ig, 'bolsillo'); grupo(bo, lambda p: 1. if abs(p.x) > .1265 or p.z < .042 else 0.); tela(bo, 'pin', 0, -.02, 16, .9); corre(30); Pb, Ib = saca(bo)
    lados = []
    for s in (-1, 1):          # bolsillos de los lados
        limpia(); choca(pon(P, I, 'saco'), .003); xs = np.abs(P[np.abs(P[:, 2] - .12) < .05][:, 0]).max(); o = caja('l', .075, .13, .17, (s * (xs + .012), -.095, .125), .022, .032); grupo(o, lambda p: 1. if abs(p.x) < xs - .012 else 0.); tela(o, 'pin', 3., -.07, 14, .5); corre(26); lados.append(saca(o))
    M = Malla()
    def mete(P, I, pieza, dato): q = yup(P); M.mete(q, I, np.stack([q[:, 0], q[:, 1]], 1), pieza, dato)
    mete(P, I, LONA, 0.); mete(Pt, It, LONA, .2); mete(Pb, Ib, LONA, .4)
    for q, i in lados: mete(q, i, LONA, 0.)
    S = yup(P); T_ = yup(Pt); B = yup(Pb); sup = np.concatenate([S, T_ + [0, .001, 0], B]); arb = [bvh(yup(P), I), bvh(yup(Pt), It), bvh(yup(Pb), Ib)] + [bvh(yup(q), i) for q, i in lados]
    from mathutils import Vector
    def frente(x, y):          # lo que haya más adelante en esa vertical
        z = [h[0].z for h in (a.ray_cast(Vector((x, y, 1.)), Vector((0, 0, -1.))) for a in arb) if h[0] is not None]; return max(z) if z else .0
    def cinta(L, an, gr, pieza, dato=0., lado=None):
        L = np.asarray(L, float); T = nz(np.gradient(L, axis=0)); X = np.tile([1., 0, 0], (len(L), 1)) if lado is None else np.tile(lado, (len(L), 1)); N = nz(np.cross(X, T)); X = nz(np.cross(T, N)); a = np.linspace(0, 2 * PI, 17); e = 2 / 5; cx = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e; cy = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e; W_ = L[:, None] + X[:, None] * (cx * an)[None, :, None] + N[:, None] * (cy * gr)[None, :, None]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; M.rejilla(W_, np.stack([np.tile(cx * an, (len(L), 1)), np.tile(s[:, None], (1, 17))], -1), pieza, dato, True)
    def aro(c, w, h, r, dato=0.):          # hebilla: rectángulo redondeado de alambre
        t = np.linspace(0, 2 * PI, 49); e = 2 / 6; L = np.stack([c[0] + np.sign(np.sin(t)) * np.abs(np.sin(t)) ** e * w, c[1] + np.sign(np.cos(t)) * np.abs(np.cos(t)) ** e * h, np.full_like(t, c[2])], 1); tubo(L, r, HEBILLA)
    def tubo(L, r, pieza, dato=0., k=10): 
        L = np.asarray(L, float); T = nz(np.gradient(L, axis=0)); n = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); N = []
        for t in T: n = nz(n - t * n.dot(t)); N.append(n)
        N = np.array(N); B_ = np.cross(T, N); a = np.linspace(0, 2 * PI, k + 1); R = np.broadcast_to(r, len(L)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; M.rejilla(L[:, None] + (N[:, None] * np.cos(a)[None, :, None] + B_[:, None] * np.sin(a)[None, :, None]) * R[:, None, None], np.stack([np.tile(a / (2 * PI), (len(L), 1)), np.tile(s[:, None], (1, k + 1))], -1), pieza, dato, True)
    # correas de cuero con hebilla: por encima de la tapa y por delante
    for x in (-.095, .095):
        ys = np.linspace(alto - .02, .200, 40); zz = np.array([frente(x, y) for y in ys]); zz = np.maximum(zz, np.convolve(np.pad(zz, 4, 'edge'), np.ones(9) / 9, 'valid')) + .005; arriba = np.array([[x, arb[1].ray_cast(Vector((x, 1., z)), Vector((0, -1., 0)))[0].y + .005, z] for z in np.linspace(.03, zz[0] - .03, 14)]); L = curva(np.concatenate([arriba[::3], np.stack([np.full(40, x), ys, zz], 1)[3::4]]), 90)
        cinta(L, .0125, .0018, CUERO, .3); yb = .262; z = frente(x, yb) + .0095; aro((x, yb, z), .0175, .0155, .0019); tubo([[x, yb - .0155, z], [x, yb, z + .0025], [x, yb + .0150, z + .001]], .0013, HEBILLA); cinta([[x, yb + .024, z - .004 + k * .0003] for k in range(3)], .0150, .0002, CUERO, .3); y1 = np.linspace(.246, .238, 4); cinta([[x + .0, y, frente(x, y) + .0085] for y in np.linspace(yb - .020, yb - .030, 5)], .0155, .0022, CUERO, .3)
    # asa y ribete
    tubo(curva([[-.035, alto - .010, .004], [-.030, alto + .030, -.004], [0, alto + .042, -.006], [.030, alto + .030, -.004], [.035, alto - .010, .004]], 30), .0065, CUERO, .5)
    # esterilla enrollada encima, con dos cinchas
    c = (0, arb[1].ray_cast(Vector((0, 1., .10)), Vector((0, -1, 0)))[0].y + .062, .095); vu = 5.2; th = np.linspace(0, vu * 2 * PI, 210); r = .010 + .0088 * th / (2 * PI) + .0008 * np.sin(th * 7); r = np.r_[r]; xs = np.linspace(-.205, .205, 28); tt, xx = np.meshgrid(th, xs); rr = np.tile(r, (28, 1)); ex = np.abs(xx) / .205
    out = np.stack([xx + .004 * np.sin(tt * .7) * ex ** 6, c[1] + np.cos(tt) * rr * (1 - .03 * ex), c[2] + np.sin(tt) * rr], -1); M.rejilla(out, np.stack([tt * .012, xx], -1), ESTERILLA, (tt / th[-1]).ravel(), True); rin = rr - .0074; M.rejilla(np.stack([xx + .004 * np.sin(tt * .7) * ex ** 6, c[1] + np.cos(tt) * rin, c[2] + np.sin(tt) * rin], -1)[:, ::-1], np.stack([tt * .012, xx], -1)[:, ::-1], ESTERILLA, (tt / th[-1]).ravel())
    for q in (0, -1):          # cantos de la espiral
        P1 = np.stack([out[q], np.stack([np.full(210, xs[q]) + .004 * np.sin(th * .7), c[1] + np.cos(th) * (r - .0074), c[2] + np.sin(th) * (r - .0074)], -1)]); P1 = P1 if q else P1[::-1]; M.rejilla(P1, np.stack([np.tile(th * .012, (2, 1)), np.array([[0.] * 210, [.0074] * 210])], -1), ESTERILLA, 1.)
    R = r[-1] + .0025
    for x in (-.11, .11): a = np.linspace(0, 2 * PI, 61); cinta(np.stack([np.full(61, x), c[1] + np.cos(a) * R, c[2] + np.sin(a) * R], 1)[::-1], .0125, .0016, CUERO, .3); aro((x, c[1] + .002, c[2] + R + .003), .0175, .0150, .0018)
    # rollo de cuerda colgado a un lado
    L = []; nv = 7
    for k in range(nv * 60 + 1): a = k / 60 * 2 * PI; v = k / (nv * 60); L.append([.222 + .012 * math.sin(a * .37 + 1) + .010 * (v - .5), .235 + math.cos(a) * (.098 + .006 * math.sin(a * .21)), .095 + math.sin(a) * (.052 + .012 * math.sin(a * .31 + 2))])
    tubo(L, .0052, CUERDA, .3, 9); a = np.linspace(0, 5 * 2 * PI, 160); tubo(np.stack([.222 + np.cos(a) * .022, .275 + a / a[-1] * .036, .095 + np.sin(a) * .060], 1), .0052, CUERDA, .3, 9)
    cinta(curva([[.150, .345, .085], [.185, .352, .090], [.222, .338, .095], [.226, .318, .095], [.215, .322, .093], [.180, .336, .088], [.150, .330, .083]], 40), .0110, .0018, CUERO, .3, (0, 0, 1.))
    P, U, C, I = M.todo(); N = normales(P, I); C[:, 3] = 255 * oclusion(P, N, [bvh(P, I)], 28, .12); print('mochila', len(P), len(I), 'alto', alto, 'lata z', -zl)
    return dict(position=P, normal=N, uv=U, color=C, index=I.ravel(), lata=-zl)
