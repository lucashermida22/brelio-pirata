"""La foto de ver una sola vez: el muñeco de Álvaro sentado en el baño, con el móvil tapándole la cara. Sin su careta: no sale ninguna foto suya.
python foto.py <alvaro-moto.glb> <salida.png> [tamaño 0-1] [muestras]   (pide el módulo bpy)"""
import bpy, sys, math, random
from mathutils import Vector as V
MUNECO, SALE, ESC, MUES = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1, int(sys.argv[4]) if len(sys.argv) > 4 else 160
random.seed(4); bpy.ops.wm.read_factory_settings(use_empty=True); E = bpy.context.scene; rad = math.radians

def tinte(nombre, color, asp=.5, metal=0, piel=0, brilla=0, barniz=0, tela=0):
    m = bpy.data.materials.new(nombre); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; p = b.inputs
    p['Base Color'].default_value = (*color, 1); p['Roughness'].default_value = asp; p['Metallic'].default_value = metal; p['Coat Weight'].default_value = barniz; p['Sheen Weight'].default_value = tela
    if piel: p['Subsurface Weight'].default_value = piel; p['Subsurface Radius'].default_value = (.02, .008, .004); p['Subsurface Scale'].default_value = .6
    if brilla: p['Emission Color'].default_value = (*color, 1); p['Emission Strength'].default_value = brilla
    return m
def relieve(m, escala, fuerza, tipo='ShaderNodeTexNoise', dist=.004):
    n = m.node_tree; t = n.nodes.new(tipo); t.inputs['Scale'].default_value = escala; c = n.nodes.new('ShaderNodeTexCoord'); n.links.new(c.outputs['Object'], t.inputs['Vector']); b = n.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = fuerza; b.inputs['Distance'].default_value = dist
    n.links.new(t.outputs[0], b.inputs['Height']); n.links.new(b.outputs[0], n.nodes['Principled BSDF'].inputs['Normal']); return m
def azulejo(nombre, a, b, junta, lado, alto, asp, corre=0):
    m = tinte(nombre, a, asp, barniz=.3); n = m.node_tree; t = n.nodes.new('ShaderNodeTexBrick'); u = n.nodes.new('ShaderNodeUVMap'); n.links.new(u.outputs[0], t.inputs['Vector']); t.offset = corre; t.squash = 1
    for k, v in dict(Color1=(*a, 1), Color2=(*b, 1), Mortar=(*junta, 1), Scale=1).items(): t.inputs[k].default_value = v
    t.inputs['Mortar Size'].default_value = .004; t.inputs['Mortar Smooth'].default_value = .3; t.inputs['Brick Width'].default_value = lado; t.inputs['Row Height'].default_value = alto
    bp = n.nodes.new('ShaderNodeBump'); bp.invert = True; bp.inputs['Distance'].default_value = .003; p = n.nodes['Principled BSDF']; n.links.new(t.outputs['Color'], p.inputs['Base Color']); n.links.new(t.outputs['Fac'], bp.inputs['Height']); n.links.new(bp.outputs[0], p.inputs['Normal']); return m

def pon(o, m, liso=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if liso:
        for f in o.data.polygons: f.use_smooth = True
    return o
def bola(c, r): bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, location=c); o = bpy.context.object; o.scale = r if hasattr(r, '__len__') else (r,) * 3; return o
def hueso(a, b, r0, r1):      # un tramo con las puntas redondas
    a, b = V(a), V(b); d = b - a; bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2); o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return [o, bola(a, r0), bola(b, r1)]
def tira(ps, rs): return [o for i in range(len(ps) - 1) for o in hueso(ps[i], ps[i + 1], rs[i], rs[i + 1])]
def cubo(c, m, giro=(0, 0, 0), bisel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=giro); o = bpy.context.object; o.scale = m; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bisel: q = o.modifiers.new('b', 'BEVEL'); q.width = bisel; q.segments = 5
    return o
def funde(obs, m, voxel=.006, suave=8, arruga=None):      # une las piezas en una sola piel
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = suave
    for esc, f in arruga or []:
        t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = esc; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = f; d.mid_level = .5; d.texture_coords = 'GLOBAL'
    if arruga: s = o.modifiers.new('s2', 'SMOOTH'); s.factor = .5; s.iterations = 3
    o.data.materials.clear(); o.data.materials.append(m); return o
def torno(perfil, c, m, sx=1, sy=1, n=64):
    vs, fs = [], []
    for r, z in perfil: vs += [(c[0] + r * sx * math.cos(2 * math.pi * i / n), c[1] + r * sy * math.sin(2 * math.pi * i / n), c[2] + z) for i in range(n)]
    for j in range(len(perfil) - 1): fs += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    k = bpy.data.meshes.new('t'); k.from_pydata(vs, [], fs); o = bpy.data.objects.new('t', k); E.collection.objects.link(o); pon(o, m); q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = 1; return o
def plano(c, w, h, giro, m):
    bpy.ops.mesh.primitive_plane_add(size=1, location=c, rotation=giro); o = bpy.context.object; o.scale = (w, h, 1)
    for l in o.data.uv_layers[0].data: l.uv = (l.uv[0] * w, l.uv[1] * h)
    o.data.materials.append(m); return o

PIEL = relieve(tinte('piel', (.62, .34, .22), .48, piel=.25), 260, .12, dist=.001); VAQ = relieve(tinte('vaquero', (.022, .023, .027), .88, tela=.3), 500, .4, dist=.0015)
LOZA = tinte('loza', (.86, .87, .86), .1, barniz=.6); BLANCO = tinte('papel', (.9, .89, .87), .95); GOMA = tinte('goma', (.88, .88, .86), .6); NEGRO = tinte('negro', (.012, .012, .016), .22, barniz=.6); CROMO = tinte('cromo', (.8, .8, .82), .12, 1); ROJO = tinte('rojo', (.6, .04, .03), .5); LONA = relieve(tinte('lona', (.7, .06, .05), .85), 500, .3, dist=.001)

# el baño
pared = azulejo('pared', (.62, .78, .76), (.56, .73, .72), (.8, .8, .77), .15, .15, .14); plano((0, .62, 1.3), 2.6, 2.6, (rad(90), 0, 0), pared); plano((-.82, -1, 1.3), 4, 2.6, (rad(90), 0, rad(90)), pared); plano((.95, -1, 1.3), 4, 2.6, (rad(90), 0, rad(-90)), pared)
plano((0, -1, 0), 4, 4, (0, 0, 0), azulejo('suelo', (.78, .76, .72), (.17, .18, .2), (.35, .34, .32), .2, .2, .22)); plano((0, -1, 2.55), 4, 4, (rad(180), 0, 0), tinte('techo', (.85, .84, .8), .9)); cubo((0, .605, 1.52), (2.6, .02, .05), bisel=.006).data.materials.append(tinte('cenefa', (.08, .3, .32), .2, barniz=.5))
# el váter
torno([(.11, 0), (.125, .02), (.11, .1), (.115, .2), (.17, .32), (.2, .385), (.2, .4), (.15, .4)], (0, .02, 0), LOZA, 1, 1.25); torno([(.13, .4), (.205, .4), (.215, .415), (.205, .43), (.14, .43), (.13, .4)], (0, .0, 0), LOZA, 1, 1.25)
pon(cubo((0, .47, .62), (.46, .2, .42), bisel=.03), LOZA); pon(cubo((0, .47, .845), (.49, .23, .035), bisel=.014), LOZA); torno([(0, .012), (.028, .012), (.03, 0)], (0, .47, .862), CROMO); pon(cubo((0, .33, .62), (.38, .03, .42), bisel=.014), LOZA)
# encima de la cisterna, un pato de goma y papel de repuesto
AM = tinte('pato', (.95, .68, .03), .3, barniz=.4); funde([bola((-.15, .46, .9), (.055, .04, .036)), bola((-.18, .45, .955), .032), bola((-.105, .465, .915), (.022, .02, .02))], AM, .003, 3); bola((-.187, .418, .95), (.012, .016, .006)).data.materials.append(ROJO); [pon(bola((-.18 + d, .423, .965), .005), NEGRO) for d in (-.014, .014)]
def rollo(c, giro, r=.056):
    o = torno([(.02, -.05), (r, -.05), (r, .05), (.02, .05), (.02, -.05)], (0, 0, 0), BLANCO); o.modifiers.clear(); q = o.modifiers.new('b', 'BEVEL'); q.width = .004; q.segments = 3; o.location = c; o.rotation_euler = giro; return o
rollo((.13, .47, .915), (0, 0, 0)); rollo((.13, .47, 1.018), (0, 0, .4))
# el rollo de la pared, con una tira que llega al suelo
pon(cubo((-.75, -.1, .86), (.13, .02, .03), bisel=.006), CROMO); rollo((-.67, -.1, .8), (rad(90), 0, 0), .062); hu = hueso((-.67, -.17, .8), (-.67, -.03, .8), .011, .011); [pon(o, CROMO) for o in hu]
def papel(pts, ancho):
    vs = [(p[0], p[1] + s * ancho / 2, p[2]) for p in pts for s in (-1, 1)]; k = bpy.data.meshes.new('p'); k.from_pydata(vs, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]); o = bpy.data.objects.new('p', k); E.collection.objects.link(o); pon(o, BLANCO); q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = 2; return o
papel([(-.608, -.1, .8), (-.606, -.1, .7), (-.6, -.1, .5), (-.61, -.1, .3), (-.6, -.1, .12), (-.585, -.1, .03), (-.55, -.1, .006), (-.48, -.105, .03), (-.43, -.11, .008), (-.36, -.12, .006), (-.33, -.12, .035), (-.3, -.125, .007), (-.24, -.13, .005)], .098)
# desatascador y ambientador
torno([(.075, 0), (.08, .02), (.065, .06), (.03, .085), (.014, .1)], (.62, .35, 0), ROJO); [pon(o, tinte('madera', (.5, .28, .12), .5)) for o in hueso((.62, .35, .09), (.66, .4, .62), .012, .012)]
torno([(0, 0), (.036, 0), (.036, .17), (.03, .19), (.018, .2), (.018, .225), (0, .225)], (.42, .3, 0), tinte('bote', (.35, .2, .6), .3, barniz=.4)); torno([(.0365, .05), (.0367, .06), (.0367, .13), (.0365, .14)], (.42, .3, 0), tinte('etiqueta', (.9, .85, .4), .5))

# el muñeco
for s in (-1, 1): funde(tira([(s * .1, .02, .5), (s * .17, -.22, .53), (s * .215, -.42, .535)], [.092, .08, .062]) + tira([(s * .215, -.43, .525), (s * .205, -.4, .36), (s * .19, -.36, .1)], [.06, .062, .04]) + [bola((s * .217, -.455, .54), (.05, .045, .05)), bola((s * .205, -.345, .37), (.05, .045, .09))], PIEL, .006, 10)
# de cintura para arriba, el muñeco de Álvaro (convocados/personajes, alvaro-moto.glb), sin su careta y con los brazos cambiados de sitio
SITIO = V((0, -.18, -.375)); bpy.ops.import_scene.gltf(filepath=MUNECO); E.render.fps = 30; E.frame_set(15); A = bpy.data.objects['alvaro-moto']; A.location = SITIO; bpy.context.view_layer.update()
for x in list(bpy.data.objects):
    if x.name.startswith('Icosphere'): bpy.data.objects.remove(x)
from mathutils import Matrix
H = {b.name: b.matrix_basis.copy() for b in A.pose.bones}; A.animation_data_clear()
for b in A.pose.bones: b.matrix_basis = H[b.name]
bpy.context.view_layer.update()
def brazo(lado, donde, giro, codo):      # la muñeca va a donde, con el codo hacia ese lado; la mano gira desde como agarraba el manillar
    P = A.pose.bones; mundo = lambda n: A.matrix_world @ P[n + lado].matrix; S, C, W = (mundo(n).translation for n in ('UpperArm_', 'Forearm_', 'Hand_')); mano = mundo('Hand_').to_3x3(); a, b, d = (C - S).length, (W - C).length, donde - S; l = min(d.length, a + b - .002); u = d.normalized()
    x = (a * a - b * b + l * l) / (2 * l); v = (codo - u * codo.dot(u)).normalized(); C2 = S + u * x + v * math.sqrt(max(0, a * a - x * x)); W2 = S + u * l
    def gira(n, de, a_, pos): m = (de.rotation_difference(a_).to_matrix() @ mundo(n).to_3x3()).to_4x4(); m.translation = pos; P[n + lado].matrix = A.matrix_world.inverted() @ m; bpy.context.view_layer.update()
    gira('UpperArm_', C - S, C2 - S, S); de = mundo('Hand_').translation - mundo('Forearm_').translation; gira('Forearm_', de, W2 - C2, C2); m = (giro @ mano).to_4x4(); m.translation = W2; P['Hand_' + lado].matrix = A.matrix_world.inverted() @ m; bpy.context.view_layer.update()
brazo('L', V((.092, -.375, 1.17)), Matrix.Rotation(rad(-12), 3, 'X') @ Matrix.Rotation(rad(90), 3, 'Y'), V((1, .1, -1))); brazo('R', V((-.36, -.34, .99)), Matrix.Rotation(rad(20), 3, 'Z') @ Matrix.Rotation(rad(-90), 3, 'Y'), V((-1, .3, -1))); bpy.context.view_layer.update()
# la mano libre, con el pulgar arriba: esa va aparte, en lugar de la suya
P = A.pose.bones; w = (A.matrix_world @ P['Hand_R'].matrix).translation; P['Hand_R'].scale = (.001,) * 3; bpy.context.view_layer.update(); o = w + V((.004, -.035, .05))
funde([bola(o, (.034, .04, .038))] + tira([w + V((-.006, .02, -.03)), o], [.03, .031]) + [q for i in range(4) for q in tira([o + V((-.028, -.012, .026 - i * .018)), o + V((-.016, -.048, .026 - i * .018)), o + V((.022, -.046, .026 - i * .018))], [.012, .0115, .0105])] + tira([o + V((.008, -.01, .02)), o + V((.014, -.022, .062)), o + V((.006, -.016, .094))], [.0155, .013, .0105]), PIEL, .003, 4)
mu = bpy.data.objects['malla']; fuera = {i for i, m in enumerate(mu.data.materials) if m.name.split('.')[0] in ('pantalon', 'cuero', 'metal', 'suela', 'careta', 'carton', 'goma')}; CAMISA = next(m for m in mu.data.materials if m.name.startswith('camisa'))
import bmesh
g = bmesh.new(); g.from_mesh(mu.data); bmesh.ops.delete(g, geom=[f for f in g.faces if f.material_index in fuera], context='FACES'); g.to_mesh(mu.data); g.free()
# los faldones de la camisa, por fuera y bien largos: tapan todo el regazo
GRANA = relieve(tinte('faldon', (.125, .015, .034), .8, tela=.3), 700, .25, dist=.001)
funde(tira([(0, .07, .8), (0, .07, .66)], [.15, .165]) + [bola((0, .02, .625), (.19, .19, .06)), bola((-.105, -.13, .605), (.095, .13, .032)), bola((.105, -.13, .605), (.095, .13, .032)), bola((0, -.13, .585), (.1, .125, .04))], GRANA, .005, 8, [(.06, .03), (.025, .01)])
M = (.012, -.47, 1.205); pon(cubo(M, (.1, .011, .205), (0, rad(-5), 0), .009), tinte('movil', (.03, .05, .09), .18, .5, barniz=.8)); pon(cubo((M[0] + .022, M[1] - .008, M[2] + .068), (.04, .006, .05), (0, rad(-5), 0), .006), NEGRO)
for z in (.08, .057): torno([(0, 0), (.0085, 0), (.0095, -.002)], (0, 0, 0), CROMO).matrix_world = Matrix.Translation((M[0] + .028, M[1] - .0118, M[2] + z)) @ Matrix.Rotation(rad(90), 4, 'X')
bola((M[0] + .008, M[1] - .012, M[2] + .08), (.005, .002, .005)).data.materials.append(tinte('flash', (1, .97, .9), brilla=900))
# los pantalones por los tobillos, con el cinturón
pie = []
for s in (-1, 1):
    for z, r, d in ((.075, .088, .0), (.115, .082, .012), (.155, .09, -.008), (.195, .078, .008)): bpy.ops.mesh.primitive_torus_add(location=(s * .19 + d, -.36 + d, z), rotation=(rad(random.uniform(-14, 14)), rad(random.uniform(-14, 14)), 0), major_radius=r * .82, minor_radius=.036); pie.append(bpy.context.object)
for z, y, r in ((.12, -.4, .045), (.165, -.34, .05), (.09, -.33, .05), (.19, -.42, .03)): pie += tira([(-.19, y, z), (0, y - .035, z - .025), (.19, y, z + .01)], [r, r * .9, r])
funde(pie, VAQ, .006, 5, [(.06, .034), (.025, .014)]); CUERO = tinte('cuero', (.13, .055, .025), .45); cin = funde(tira([(-.25, -.45, .205), (-.12, -.485, .19), (.03, -.49, .165), (.16, -.475, .185), (.27, -.43, .15), (.31, -.44, .06)], [.014] * 6), CUERO, .003, 2); pon(cubo((.0, -.5, .172), (.05, .012, .042), (0, rad(10), 0), .006), tinte('hebilla', (.75, .6, .25), .2, 1))
for s in (-1, 1):
    c = s * .2; funde(tira([(c, -.36, .052), (c + s * .015, -.5, .05), (c + s * .025, -.58, .042)], [.048, .047, .042]), LONA, .004, 4); funde(tira([(c, -.35, .018), (c + s * .015, -.5, .018), (c + s * .025, -.59, .018)], [.05, .053, .047]) + [bola((c + s * .026, -.606, .034), (.044, .034, .026))], GOMA, .004, 2).scale = (1, 1, 1)
    for i in range(4): [pon(q, GOMA) for q in hueso((c + s * .01 - .024, -.45 - i * .025, .094 - i * .004), (c + s * .012 + .024, -.455 - i * .025, .094 - i * .004), .0045, .0045)]

def luz(c, tam, w, color, mira):
    l = bpy.data.lights.new('l', 'AREA'); l.size = tam; l.energy = w; l.color = color; o = bpy.data.objects.new('l', l); E.collection.objects.link(o); o.location = c; o.rotation_euler = (V(mira) - V(c)).to_track_quat('-Z', 'Y').to_euler()
luz((.1, -.7, 2.45), .5, 26, (1, .84, .64), (0, -.2, .6)); luz((-.2, -2.1, 1.7), .35, 7, (.92, .96, 1), (0, 0, .7))
W = bpy.data.worlds.new('w'); E.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.5, .56, .6, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .12
C = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', C); E.collection.objects.link(o); E.camera = o; o.location = (.12, -1.98, 1.22); o.rotation_euler = (V((-.02, -.1, .735)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.rotation_euler.rotate_axis('Z', rad(-3)); C.angle = rad(50); C.sensor_fit = 'VERTICAL'; C.angle = rad(50)
E.render.engine = 'CYCLES'; E.cycles.samples = MUES; E.cycles.use_denoising = True; E.cycles.sample_clamp_indirect = 4; E.render.resolution_x, E.render.resolution_y = 1280, 1760; E.render.resolution_percentage = int(100 * ESC); E.view_settings.view_transform = 'AgX'; E.view_settings.look = 'AgX - Medium High Contrast'; E.view_settings.exposure = .35; E.render.filepath = SALE; bpy.ops.render.render(write_still=True)
# el fogonazo del flash en el espejo, encima
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
u = world_to_camera_view(E, o, V((M[0] + .009, M[1] - .012, M[2] + .08))); im = bpy.data.images.load(SALE); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)
y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = (x - u.x * w) / w; y = (y - u.y * h) / w; d = np.hypot(x, y); g = .9 * np.exp(-(d / .022) ** 2) + .5 * np.exp(-d / .035) + .1 * np.exp(-d / .22)
for t in (.35, 1.4, 2.45): p, q = x * np.cos(t) + y * np.sin(t), -x * np.sin(t) + y * np.cos(t); g += .55 * np.exp(-np.abs(p) / .06 - (q / .0028) ** 2)
luz = g[..., None] * np.array([1, .97, .9], np.float32); a[..., :3] = 1 - (1 - np.clip(a[..., :3], 0, 1)) * (1 - np.clip(luz, 0, 1)); im.pixels.foreach_set(a.ravel()); im.filepath_raw = SALE; im.file_format = 'PNG'; im.save()
