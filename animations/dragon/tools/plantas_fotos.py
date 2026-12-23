#!/usr/bin/env python3
"""Fotografía las plantas del valle para la hoja que lee motor/plantas.js (color, volumen y sombra propia de cada una).
  python3 plantas_fotos.py MODELOS SALIDA        necesita bpy y numpy; MODELOS: carpetas de Poly Haven (CC0) en glTF 1k, con su mapa de recorte en alpha.png:
  fir_sapling_medium, fern_02, shrub_02, grass_medium_01, grass_medium_02. Las cuatro cortinas colgantes se generan aquí.
Escribe plantas-c.webp (color y recorte), plantas-n.webp (normal x, y hacia el lector, y oclusión) y plantas.json (hueco y medida en metros de cada foto)."""
import sys, json, math, os, numpy as np, bpy
from mathutils import Vector, Matrix
from PIL import Image
PH, OUT = sys.argv[1:3]; ANCHO, ALTO = 2048, 3072; r = np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.use_denoising = False; S.render.film_transparent = True; S.cycles.transparent_max_bounces = 32; S.cycles.max_bounces = 0
S.view_settings.view_transform = 'Raw'; vl = S.view_layers[0]; vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
S.world = bpy.data.worlds.new('w'); S.world.light_settings.distance = 1.2
S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'

def lee(f):
    import OpenImageIO as oi
    i = oi.ImageInput.open(f); out = {}
    while True:
        sp = i.spec(); a = i.read_image(oi.FLOAT)
        for k, n in enumerate(sp.channelnames): out[(sp.getattribute('name') or '') + '|' + n] = a[..., k]
        if not i.seek_subimage(i.current_subimage() + 1, 0): break
    return out
def canal(E, pase, letras): return np.stack([next(v for k, v in E.items() if pase in k and k.endswith('.' + l)) for l in letras], -1)

def puntos(o): P = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', P); m = np.array(o.matrix_world); return P.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]

HC = np.zeros((ALTO, ANCHO, 4), np.float32); HN = np.zeros((ALTO, ANCHO, 3), np.float32); HN[...] = (.5, .5, 1.); FICHA = []
def foto(objs, x, y, w, h, clase, elev=0., giro=0., tono=(1, 1, 1), alto=None, cen=None):
    """Encuadra objs en el hueco (x, y, w, h). Mira desde -Y, subida elev grados. alto y cen fijan el encuadre."""
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o not in objs
    e = math.radians(elev); g = math.radians(giro); at = Vector((math.sin(g) * math.cos(e), -math.cos(g) * math.cos(e), math.sin(e))); R = at.to_track_quat('Z', 'Y').to_matrix(); bpy.context.view_layer.update()
    P = np.concatenate([puntos(o) for o in objs]); Q = P @ np.array(R); lo, hi = Q.min(0), Q.max(0)
    H = max(hi[1] - lo[1], (hi[0] - lo[0]) * h / w) * 1.03; c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 5]
    if clase == 'colgante': c[1] = hi[1] - H / 2 + H * .01
    elif clase != 'roseta': c[1] = lo[1] + H / 2 - H * .01
    co.matrix_world = Matrix.Translation(R @ Vector(c)) @ R.to_4x4(); cam.ortho_scale = H * max(w / h, 1.); cam.clip_end = 60; S.render.resolution_x, S.render.resolution_y = w, h; S.render.filepath = '/tmp/pf.exr'; bpy.ops.render.render(write_still=True)
    E = lee('/tmp/pf.exr'); a = canal(E, 'Combined', 'A')[..., 0]; k = np.maximum(a, 1e-3)[..., None]; col = canal(E, 'DiffCol' if any('DiffCol' in q for q in E) else 'Diffuse Color', 'RGB') / k * np.array(tono); N = canal(E, 'Normal', 'XYZ') @ np.array(R); N *= np.sign(N[..., 2:] + 1e-6); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-6
    ao = (canal(E, 'AO' if any('.AO.' in q for q in E) else 'Ambient Occlusion', 'RGB') / k)[..., 0]
    # el color se extiende por fuera del recorte: así no salen bordes negros al encoger la hoja
    from scipy.ndimage import distance_transform_edt as edt
    ij = edt(a < .5, return_distances=False, return_indices=True) if (a >= .5).any() else None; col = col[ij[0], ij[1]]; N = N[ij[0], ij[1]]; ao = ao[ij[0], ij[1]]
    HC[y:y + h, x:x + w, :3] = np.clip(col, 0, 1); HC[y:y + h, x:x + w, 3] = np.clip(a, 0, 1); HN[y:y + h, x:x + w] = np.stack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, np.clip(ao, 0, 1)], -1)
    FICHA.append(dict(clase=clase, uv=[x / ANCHO, y / ALTO, (x + w) / ANCHO, (y + h) / ALTO], w=round(float(H * w / h), 3), h=round(float(H), 3))); m = a > .5; print(clase, FICHA[-1]['w'], FICHA[-1]['h'], 'lleno', round(float(m.mean()), 2), 'color', col[m].mean(0).round(3), 'ao', ao[m].mean().round(2), flush=True)

def trae(a):
    b = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{a}/{a}.gltf'); l = sorted((o for o in bpy.data.objects if o not in b and o.type == 'MESH'), key=lambda o: o.name)
    if os.path.exists(f'{PH}/{a}/alpha.png'):       # el recorte viene aparte: el color del glTF es jpg
        im = bpy.data.images.load(f'{PH}/{a}/alpha.png'); im.colorspace_settings.name = 'Non-Color'
        for m in {q for o in l for q in o.data.materials}: t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = im; t.links.new(n.outputs['Color'], next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Alpha'])
    return l
def tira(l):
    for o in l: bpy.data.objects.remove(o)
def suma(o, x=0., y=0., g=0., s=1.):       # copia movida
    n = o.copy(); S.collection.objects.link(n); n.matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(g, 4, 'Z') @ Matrix.Scale(s, 4); return n

# ---- cortinas que cuelgan: tallos con hojas, musgo largo y juncia ----
def malla(V, F, C, nombre):
    m = bpy.data.meshes.new(nombre); m.from_pydata(V.tolist(), [], F.tolist()); m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    t = bpy.data.materials.new(nombre); t.use_nodes = True; n = t.node_tree; c = n.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; b = next(q for q in n.nodes if q.type == 'BSDF_PRINCIPLED'); n.links.new(c.outputs['Color'], b.inputs['Base Color']); m.materials.append(t); o = bpy.data.objects.new(nombre, m); S.collection.objects.link(o); return o
def cinta(P, a, V, F, C, c0, c1):          # tira a lo largo de P, de ancho a
    n = len(P); i = sum(len(v) for v in V); d = np.gradient(P, axis=0); l = np.cross(d, [0, 1, 0]); l /= np.linalg.norm(l, axis=1, keepdims=True) + 1e-6; V.append(np.concatenate([P - l * a[:, None], P + l * a[:, None]])); k = np.arange(n - 1); F.append(np.stack([i + k, i + k + 1, i + n + k + 1, i + n + k], 1)); t = np.linspace(0, 1, n)[:, None]; q = c0 * (1 - t) + c1 * t; C.append(np.concatenate([q, q]))
HOJA = np.array([[0, 0, 0], [-.42, -.35, .10], [-.30, -.75, .06], [0, -1.05, -.08], [.30, -.75, .06], [.42, -.35, .10], [0, -.5, -.05]])
def cortina(tipo):
    V, F, C = [], [], []; W = 2.2
    n = {'hiedra': 46, 'suelta': 15, 'musgo': 340, 'juncia': 230}[tipo]; ys = r.random(n)
    for j in range(n):
        x = (r.beta(1.4, 1.4) - .5) * W * .92; y = ys[j] * -.35; z0 = -abs(.55 * math.sin(x * 2.3 + n) + .35 * math.sin(x * 7.1)) - .25 * r.random(); L = {'hiedra': 1. + 3.3 * r.random() ** 1.4 * (1 - abs(x) / W * 1.2), 'suelta': 1.6 + 2.7 * r.random(), 'musgo': .5 + 3.4 * r.random() ** 1.8 * (.45 + .55 * math.sin(x * 5.1 + 1) ** 2), 'juncia': 1. + 1.5 * r.random()}[tipo]; m = 14; t = np.linspace(0, 1, m); f = r.random(3) * 6.28
        if tipo == 'juncia': s = (r.random() - .5) * 1.5; P = np.stack([x + s * t ** .7 * .8, y - .5 * np.sin(np.minimum(t * 2.4, 3.1)) * r.random(), z0 * .6 + .16 * np.sin(t * 3.) - L * t ** 1.7], 1); g = np.array([.055, .085, .018]) * (.6 + .9 * r.random()); g = g if r.random() > .22 else np.array([.20, .15, .06]); cinta(P, .011 * (1 - t ** 3) + .002, V, F, C, g * .7, g * 1.3); continue
        P = np.stack([x + .10 * np.sin(t * 5 + f[0]) * t + .03 * np.sin(t * 17 + f[1]), y - .12 * np.sin(t * 4 + f[2]) * t, z0 - L * t], 1)
        if tipo == 'musgo': g = np.array([.070, .085, .022]) * (.5 + 1.1 * r.random()); cinta(P, (.006 + .016 * r.random()) * (1 - t ** 2) + .002, V, F, C, g * .55, g * 1.35); continue
        cinta(P, np.full(m, .006), V, F, C, np.array([.05, .038, .02]), np.array([.05, .06, .02])); q = np.arange(.06, L, .052 if tipo == 'hiedra' else .085)
        for a in q:
            p = np.array([np.interp(a / L, t, P[:, k]) for k in range(3)]); s = (.052 + .05 * r.random()) * (1.1 - .5 * a / L); an = (1 if r.random() > .5 else -1) * (.5 + .7 * r.random()); gi = (r.random() - .5) * 1.3; ca, sa = math.cos(an), math.sin(an); H = HOJA * s; H = np.stack([H[:, 0] * ca - H[:, 1] * sa, H[:, 2] - .03 - H[:, 0] * gi * .5, H[:, 0] * sa + H[:, 1] * ca], 1) + p; g = np.array([.045, .085, .018]) * (.55 + 1. * r.random()) * (1.25 if a / L > .85 else 1.); g = g * np.array([1.5, 1.05, .7]) if r.random() < .12 else g
            i = sum(map(len, V)); V.append(H); F.append(np.array([[i + 6, i + b, i + (b + 1) % 6, i + (b + 1) % 6] for b in range(6)])); C.append(np.repeat(g[None], 7, 0) * np.array([.7, .9, 1, 1.1, 1, .9, .65])[:, None])
    V = np.concatenate(V); C = np.concatenate(C); F = [tuple(dict.fromkeys(f)) for f in np.concatenate(F).tolist()]
    class L_(list):
        def tolist(s): return list(s)
    return malla(V, L_(F), C, tipo)

ab = trae('fir_sapling_medium'); print([(o.name, [round(v, 1) for v in o.dimensions]) for o in ab])
for i in range(6): o = ab[i % len(ab)]; m = [suma(o, 0, 0, i * 2.39 + k * 1.9, 1 - k * .07) for k in range(3)]; foto(m, i * 341, 0, 341, 512, 'abeto', 6, 0, (.62, .85, .75)); tira(m)
tira(ab)
he = trae('fern_02')
for i, (o, g) in enumerate(zip(he, (0, 40, 200, 90))): foto([o], i * 512, 512, 512, 512, 'helecho', 24, g, (.9, 1.05, .8))
for i, (o, g) in enumerate(zip(he, (0, 40, 200, 90))): foto([o], i * 512, 2560, 512, 512, 'roseta', 62, g + 30, (.9, 1.05, .8))
tira(he); ar = trae('shrub_02')
for i in (0, 1): m = [suma(ar[(k + i) % 4], r.normal() * .3, r.normal() * .3, k * 2.4, .75 + .4 * r.random()) for k in range(9)]; foto(m, i * 512, 1024, 512, 512, 'arbusto', 12, 0, (.55, .8, .5)); tira(m)
tira(ar)

hi = trae('grass_medium_01') + trae('grass_medium_02')
for i in (0, 1):
    m = []
    for k in range(26): o = hi[r.integers(len(hi) - 5 if i == 0 else 0, len(hi))] if r.random() < .75 else hi[8 + r.integers(3)]; a = r.random() * 6.28; d = r.random() ** .7 * .42; m.append(suma(o, math.cos(a) * d, math.sin(a) * d, r.random() * 6.28, 1.1 + .7 * r.random()))
    foto(m, 1024 + i * 512, 1024, 512, 512, 'hierba', 14, 0, (.85, 1., .7)); tira(m)
tira(hi)
for i, t in enumerate(('hiedra', 'suelta', 'musgo', 'juncia')): o = cortina(t); foto([o], i * 512, 1536, 512, 1024, 'colgante', 0, 0); tira([o])
c = np.concatenate([HC[..., :3] ** (1 / 2.2), HC[..., 3:]], -1); Image.fromarray(np.uint8(c * 255 + .5), 'RGBA').save(f'{OUT}/plantas-c.webp', quality=82, alpha_quality=70, method=6, exact=True); Image.fromarray(np.uint8(np.clip(HN, 0, 1) * 255 + .5)).save(f'{OUT}/plantas-n.webp', quality=78, method=6)
json.dump(FICHA, open(f'{OUT}/plantas.json', 'w'), indent=0); print([os.path.getsize(f'{OUT}/plantas-{x}.webp') >> 10 for x in 'cn'], 'KB')
