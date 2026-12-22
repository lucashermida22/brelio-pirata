"""Monta el helicóptero completo: geometría + oclusión horneada en vértices + texturas → assets/heli.pack y .webp
RB=…/Microsoft-Rocketbox/Assets python crew.py /tmp && python build.py [--sin-texturas]"""
import sys, os, json, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np
from interior import *
OUTD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')

SEAT = {'piloto': (np.array([-.37, FL + .47, 1.36]), 0), 'camara': (np.array([.50, FL + .15, .66]), 90), 'productora': (np.array([-.50, FL + .15, .80]), -90)}

def crew(path):
    z = np.load(path); body, extra = Mesh(), Mesh(); helmet, cam = gear()
    for n, (p, a) in SEAT.items():
        P, N, U, I = [z[f'{n}_{k}'] for k in 'PNUI']; hd = z[n + '_head']; M = T(*p) @ R('y', a)
        up = (P[:, 1] > hd[1] + .12) & (np.hypot(P[:, 0] - hd[0], P[:, 2] - hd[2]) < .17); I = I[~up[I].any(1)]             # gorra y pelo: van dentro del casco
        fl = P.copy(); u, inv = np.unique(I, return_inverse=True); q = P[u] @ M[:3, :3].T + M[:3, 3]; nn = N[u] @ M[:3, :3].T; body.add(q, nn, inv.reshape(-1, 3), rm=(1, 0), uv=U[u])
        hs = R('x', 4) @ T(0, 0, 0); extra.join(helmet('#e9edf0' if n != 'productora' else '#d3172a', '#0f4fae' if n != 'productora' else '#ffffff'), M @ T(hd[0], hd[1] + .085, hd[2] + .025) @ hs @ S(.98))
        if n == 'camara': extra.join(cam, M @ T(hd[0] - .10, hd[1] + .035, hd[2] + .17) @ R('y', -3))
        if n != 'piloto':                                # arnés y línea de vida
            extra.join(tube(spline([M[:3, :3] @ np.array(v) + M[:3, 3] for v in ((0, .30, -.13), (0, .34, -.32), (.05, .15, -.50), (-.25, .60, -.30), (-.35, 1.24, -.10))], 24), .007, 6, col='#e3a21a', rm=(.7, 0)))
    return body, extra

def far_mesh():
    """versión lejana (~10k triángulos): mismas curvas, rejilla gorda y sin gomas ni remates"""
    import model as MO
    LOD['k'] = .4; MO.OUT = {k: v[::5] for k, v in OUT.items()}; dw, gr, fo = dict(DW), dict(GRILL), MO.FINO
    for k in 'LR': DW[k] = dw[k][::5]; GRILL[k] = gr[k][::4]
    p, g, i, t = build_shell(.30, OUT=MO.OUT, trims=False); m = Mesh(); build_fin(p, m, .16); k = Mesh(); y0 = -1.5
    for sg in (1, -1):
        k.join(tube(spline([(sg * 1.02, y0 + .34, 2.50), (sg * 1.02, y0 + .02, 2.02), (sg * 1.02, y0, .2), (sg * 1.02, y0, -1.55)], 8), .046, 12, caps=False, col='#3a3e44', rm=(.5, .35)))
        for z in (1.18, -.92): k.join(tube(spline([(0, -.875, z), (sg * .74, -1.0, z), (sg * 1.02, y0, z)], 7), .04, 12, caps=False, col=WHITE, rm=PAINT))
        k.join(wing((sg * .18, .60, -5.42), (sg * 1.32, .60, -5.42), .52, .46, .13, 2, k=7, col=WHITE, rm=PAINT)); k.join(wing((sg * 1.335, .08, -5.42), (sg * 1.335, 1.16, -5.5), .45, .40, .11, 2, axis='y', k=7, col=BLUE, rm=PAINT)); k.join(cyl(.14, .6, 24, col='#8a7a6c', rm=METAL), T(sg * .42, 1.32, -1.62) @ R('x', -62) @ R('z', -sg * 27))
    k.join(cyl(.09, .6, 20, col='#6f757c', rm=METAL), T(0, 1.75, 0)); LOD['k'] = 1.
    for q in 'LR': DW[q] = dw[q]; GRILL[q] = gr[q]
    return p, g, k

def bake_ao(parts, samples=48, dist=1.2):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist; mat = bpy.data.materials.new('m'); obs = []
    for n, (d, bakeit) in parts.items():
        me = bpy.data.meshes.new(n); P, I = d['P'], d['I']; me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f').ravel()); me.loops.add(I.size); me.loops.foreach_set('vertex_index', I.ravel().astype('i')); me.polygons.add(len(I)); me.polygons.foreach_set('loop_start', np.arange(0, I.size, 3, 'i')); me.polygons.foreach_set('loop_total', np.full(len(I), 3, 'i')); me.update(); me.normals_split_custom_set_from_vertices(d['N'].astype('f'))
        me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color_index = 0; o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); me.materials.append(mat)
        if bakeit: obs.append(o)
    sc.render.bake.target = 'VERTEX_COLORS'; sc.cycles.bake_type = 'AO'; out = {}
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.bake(type='AO')
    for o in obs: a = np.empty(len(o.data.vertices) * 4, 'f'); o.data.color_attributes['AO'].data.foreach_get('color', a); out[o.name] = a.reshape(-1, 4)[:, 0]
    return out

def clean_ao(d, a):
    """los vértices del borde quedan pegados al canto y salen negros: se les pone la media de sus vecinos de chapa"""
    I, n = d['I'], len(a); e = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); bad = np.zeros(n, bool); bad[u[c == 1].ravel()] = True; a = a.copy()
    for k in range(4):
        ok = ~bad; s, w = np.zeros(n), np.zeros(n)
        for i, j in ((0, 1), (1, 0)): m = ok[u[:, j]]; np.add.at(s, u[m, i], a[u[m, j]]); np.add.at(w, u[m, i], 1)
        mean = s / np.maximum(w, 1); f = bad & (w > 0); a[f] = mean[f]; bad = (w > 0) & ~f & (a < mean * (.75 if k else .8)) if k < 2 else bad & ~f
    return a

def pack_mesh(d, ao=None, uv='U', flag=None):
    m = dict(position=d['P'], normal=d['N'], index=d['I'], color=np.concatenate([d['C'], np.full((len(d['P']), 1), 255.) if ao is None else np.clip(ao, 0, 1)[:, None] * 255], 1).round()); m['uv'] = d['U'] if uv == 'U' else d['R']
    if flag is not None: m['uv2'] = np.stack([flag, np.zeros(len(flag))], 1)
    return m

def main():
    t0 = time.time(); paint, glass, inner, trim = build_shell(); mech = build_mech(); build_fin(paint, mech); mech.join(trim);
    it, glow = interior(); body, extra = crew('/tmp/crew.npz'); it.join(inner); it.join(extra); hb, tb, ball, sl = hub(), cyl(.118, .07, 32, bev=.01, col='#aeb4ba', rm=METAL), gyro_ball(), searchlight()
    # yugo del foco
    mech.join(cyl(.07, .09, 24, bev=.012, col='#1d1f22', rm=PLAST), T(-.60, -.83, 1.62)); mech.join(rbox(.19, .016, .035, .01, col='#24272b', rm=(.45, .4)), T(-.60, -.875, 1.62)); [mech.join(rbox(.012, .10, .035, .01, col='#24272b', rm=(.45, .4)), T(-.60 + s * .185, -.965, 1.62)) for s in (1, -1)]
    D = {k: v.data() for k, v in dict(paint=paint, glass=glass, mech=mech, cabin=it, crew=body, hub=hb, tail=tb, ball=ball, light=sl).items()}
    ao = bake_ao({k: (D[k], True) for k in ('paint', 'mech', 'cabin', 'crew')}); print('ao', {k: (round(float(v.min()), 2), round(float(v.mean()), 2)) for k, v in ao.items()}, round(time.time() - t0, 1), 's')
    ao['paint'] = clean_ao(D['paint'], ao['paint'])
    G = glow.data(); g = pack_mesh(G); g['uv2'] = G['R']
    meshes = dict(paint=pack_mesh(D['paint'], ao['paint']), glass=pack_mesh(D['glass']), mech=pack_mesh(D['mech'], ao['mech'], 'R'), cabin=pack_mesh(D['cabin'], ao['cabin'], 'R'), crew=pack_mesh(D['crew'], ao['crew']), hub=pack_mesh(D['hub'], None, 'R'), tail=pack_mesh(D['tail'], None, 'R'), ball=pack_mesh(D['ball'], None, 'R'), light=pack_mesh(D['light'], None, 'R'), glow=g)
    fp, fg, fk = far_mesh(); meshes['farPaint'] = pack_mesh(fp.data()); meshes['farGlass'] = pack_mesh(fg.data()); meshes['farMech'] = pack_mesh(fk.data(), None, 'R')
    for k in ('paint', 'crew', 'farPaint'): meshes[k]['color'][:, :3] = 255
    for k in ('glass', 'farGlass'): meshes[k].pop('color')
    from pack import write_pack
    write_pack(os.path.join(OUTD, 'heli.pack'), meshes, extras=dict(tail=[0, float(FC[1]), float(FC[0])], ball=[0, -.985, 2.70], light=[-.60, -.985, 1.62], rotor=[0, 1.95, 0], R=5.2, floor=FL, navL=[1.41, .60, -5.46], navR=[-1.41, .60, -5.46], strobeT=[0, 2.66, -7.8], strobeB=[0, -.94, -.05], tailLight=[0, 1.5, -7.99]))
    from PIL import Image; Image.open('/tmp/crew.png').save(os.path.join(OUTD, 'heli_crew.webp'), quality=80, method=6)
    print('tri', {k: len(np.asarray(m['index']).ravel()) // 3 for k, m in meshes.items()}, 'total', sum(len(np.asarray(m['index']).ravel()) // 3 for k, m in meshes.items() if not k.startswith('far')), round(time.time() - t0, 1), 's')
    if '--sin-texturas' not in sys.argv: import textures; textures.bake(OUTD)
    return D, ao, G

if __name__ == '__main__': main()
