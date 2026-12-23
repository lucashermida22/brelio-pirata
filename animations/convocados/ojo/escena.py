"""El ojo del dragon trazando rayos (Cycles). Lee piel.npz e iris.npz, que hace piel.py.
Un fotograma de dia:  RX=1920 MUE=64 python3 escena.py salida.png
El plano:             RX=1920 MUE=10 MALLA=500 python3 escena.py plano CARPETA 0,1,2..."""
import bpy, numpy as np, os, sys, math, time, json
from scipy.ndimage import map_coordinates, gaussian_filter as gf, zoom
G = lambda k, v: type(v)(os.environ.get(k, v))
T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
p = dict(np.load('piel.npz')); X0, X1, Y0, Y1, S = p['caja']; H, W = p['z'].shape
def imagen(n, a, color=False):
    a = np.atleast_3d(a); h, w = a.shape[:2]; o = np.ones((h, w, 4), np.float32)
    o[..., :3] = a[..., :3] if a.shape[2] >= 3 else a[..., :1]
    if a.shape[2] == 4: o[..., 3] = a[..., 3]
    im = bpy.data.images.new(n, w, h, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(o[::-1].ravel()); im.pack() if False else None; return im
def malla(n, x, y, z, mat, quita=None, mc=None):
    h, w = z.shape; v = np.stack([x, y, z], -1).reshape(-1, 3).astype(np.float32)
    i = np.arange(h*w).reshape(h, w); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    if quita is not None:
        m = ~quita; k = m[:-1, :-1] & m[1:, :-1] & m[1:, 1:] & m[:-1, 1:]; f = f[k.ravel()]
    me = bpy.data.meshes.new(n); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32)); me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.materials.append(mat)
    mx_ = np.stack([x, y, x*0], -1) if mc is None else mc; at = me.attributes.new('mc', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', mx_.astype(np.float32).ravel())
    o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
class M:
    def __init__(s, n):
        s.m = bpy.data.materials.new(n); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, k, **a):
        q = s.t.nodes.new(k)
        for c, v in a.items(): setattr(q, c, v)
        return q
    def l(s, a, b): s.t.links.new(a, b)
    def tex(s, im, caja):
        g = s.n('ShaderNodeAttribute', attribute_name='mc'); mp = s.n('ShaderNodeMapping'); mp.vector_type = 'TEXTURE'
        mp.inputs['Location'].default_value = (caja[0], caja[2], 0); mp.inputs['Scale'].default_value = (caja[1]-caja[0], caja[3]-caja[2], 1)
        s.l(g.outputs['Vector'], mp.inputs[0]); t = s.n('ShaderNodeTexImage', image=im, extension='EXTEND', interpolation='Cubic'); s.l(mp.outputs[0], t.inputs[0]); return t
# ---------- piel
f = max(1, int(round(S/G('MALLA', 420.)))); z = p['z']; d = p['d']
zs = gf(z, f*.45)[::f, ::f] if f > 1 else z
yy, xx = np.mgrid[0:H, 0:W][:, ::f, ::f].astype(np.float32); xx = X0+(xx+.5)/S; yy = Y1-(yy+.5)/S
A = M('piel'); caja = (X0, X1, Y0, Y1)
b = A.n('ShaderNodeBsdfPrincipled'); A.l(b.outputs[0], A.out.inputs[0])
tc = A.tex(imagen('col', np.concatenate([p['col'], np.maximum(p['moj'], p['agua']*G('AGUA', .55 if sys.argv[1] == 'plano' else 0.))[..., None]], -1)), caja); A.l(tc.outputs[0], b.inputs['Base Color'])
tr = A.tex(imagen('dat', np.stack([p['rug'], p['moj'], p['fina']], -1)), caja); sp = A.n('ShaderNodeSeparateColor'); A.l(tr.outputs[0], sp.inputs[0])
A.l(sp.outputs[0], b.inputs['Roughness'])
b.inputs['Subsurface Weight'].default_value = G('SSS', .30); b.inputs['Subsurface Radius'].default_value = (1, .36, .16); b.inputs['Subsurface Scale'].default_value = .045
b.inputs['Specular IOR Level'].default_value = .55
A.l(tc.outputs[1], b.inputs['Coat Weight']); b.inputs['Coat Roughness'].default_value = .10; b.inputs['Coat IOR'].default_value = 1.34
if f > 1:
    ba = z-gf(z, f*.9); ba = np.clip(ba, -.01, .01); th = A.tex(imagen('rel', ba*50+.5), caja); bu = A.n('ShaderNodeBump'); bu.inputs['Distance'].default_value = .02; bu.inputs['Strength'].default_value = 1
    A.l(th.outputs[0], bu.inputs['Height']); A.l(bu.outputs[0], b.inputs['Normal'])
oP = malla('piel', xx, yy, zs, A.m, quita=d[::f, ::f] < -.10)
# ---------- cornea con la lagrima subida a los bordes
g = 3 if S > 700 else 2
dc = d[::g, ::g]; yc, xc = np.mgrid[0:H, 0:W][:, ::g, ::g].astype(np.float32); xc = X0+(xc+.5)/S; yc = Y1-(yc+.5)/S
rr = np.hypot(xc, yc); zc = np.sqrt(np.maximum(1-rr*rr, .02)); zc += .085*np.clip(1-(rr/.80)**2, 0, 1)**1.5
def ruido(x, y):
    r = np.random.default_rng(3); o = 0
    for k in range(26):
        an = r.uniform(0, 6.28); fr = r.uniform(5, 26); o = o+np.sin((x*np.cos(an)+y*np.sin(an))*fr+r.uniform(0, 6.28))/fr
    return o
zc += .0016*ruido(xc, yc)                                        # la pelicula de lagrima no es un cristal perfecto
men = np.clip(1+dc/.055, 0, 1.6); bajo = np.clip(.5-yc*1.6, .25, 1.); zc += .055*bajo*men**2.6
C = M('cornea'); gl = C.n('ShaderNodeBsdfPrincipled'); gl.inputs['Base Color'].default_value = (1, 1, 1, 1); gl.inputs['Transmission Weight'].default_value = 1; gl.inputs['Roughness'].default_value = .012; gl.inputs['IOR'].default_value = 1.376
lp = C.n('ShaderNodeLightPath'); tr_ = C.n('ShaderNodeBsdfTransparent'); mx = C.n('ShaderNodeMixShader'); C.l(lp.outputs['Is Shadow Ray'], mx.inputs[0]); C.l(gl.outputs[0], mx.inputs[1]); C.l(tr_.outputs[0], mx.inputs[2]); C.l(mx.outputs[0], C.out.inputs[0])
oC = malla('cornea', xc, yc, zc, C.m, quita=dc > .035)
zc0 = np.sqrt(np.maximum(1-rr*rr, .02))+.085*np.clip(1-(rr/.80)**2, 0, 1)**1.5+.0016*ruido(xc, yc)
# ---------- iris con relieve, detras; y el fondo negro
q = dict(np.load('iris.npz')); n = q['h'].shape[0]; R = float(q['R']); k = 2
yi, xi = np.mgrid[0:n, 0:n][:, ::k, ::k].astype(np.float32); xi = ((xi+.5)/n*2-1)*R; yi = (1-(yi+.5)/n*2)*R; ri = np.hypot(xi, yi)
zi = .70-.10*(1-np.clip(ri/.9, 0, 1)**2)+gf(q['h'], 2)[::k, ::k]*.8; zi = np.minimum(zi, np.sqrt(np.maximum(1-ri**2, 0))-.045)
I = M('iris'); bi = I.n('ShaderNodeBsdfPrincipled'); ti = I.tex(imagen('iris', np.concatenate([q['col'], q['alfa'][..., None]], -1)), (-R, R, -R, R))
I.l(ti.outputs[0], bi.inputs['Base Color']); I.l(ti.outputs[1], bi.inputs['Alpha']); bi.inputs['Roughness'].default_value = .42; bi.inputs['Specular IOR Level'].default_value = .25
bi.inputs['Subsurface Weight'].default_value = .25; bi.inputs['Subsurface Radius'].default_value = (1, .5, .2); bi.inputs['Subsurface Scale'].default_value = .03
hi = I.tex(imagen('irel', np.clip(q['h']*4+.5, 0, 1)), (-R, R, -R, R)); bu = I.n('ShaderNodeBump'); bu.inputs['Distance'].default_value = .25; bu.inputs['Strength'].default_value = .5; I.l(hi.outputs[0], bu.inputs['Height']); I.l(bu.outputs[0], bi.inputs['Normal']); I.l(bi.outputs[0], I.out.inputs[0])
oI = malla('iris', xi, yi, zi, I.m)
K = M('negro'); kb = K.n('ShaderNodeBsdfDiffuse'); kb.inputs[0].default_value = (.002, .002, .002, 1); K.l(kb.outputs[0], K.out.inputs[0])
g2 = np.linspace(-.8, .8, 81); a, b2 = np.meshgrid(g2, g2[::-1]); malla('fondo', a, b2, a*0+.42, K.m, quita=(a/.74)**2+(b2/.62)**2 > 1)
# ---------- luz
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.abspath(f"hdri/{G('HDR','sterkspruit_falls')}.hdr")); m = t.nodes.new('ShaderNodeMapping'); c = t.nodes.new('ShaderNodeTexCoord')
m.vector_type = 'POINT'; m.inputs['Rotation'].default_value = (math.radians(90), 0, math.radians(0)); mz = t.nodes.new('ShaderNodeMapping'); mz.inputs['Rotation'].default_value = (0, 0, math.radians(G('GIRO', 0.)))
t.links.new(c.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], mz.inputs[0]); t.links.new(mz.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = G('AMB', 1.5)
def foco(pos, energia, col, tam):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = energia; l.color = col; l.size = tam; l.shape = 'DISK'; o = bpy.data.objects.new('l', l); o.location = pos; sc.collection.objects.link(o)
    from mathutils import Vector; o.rotation_euler = (Vector((0, 0, .5))-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
if G('SOL', 1.): foco((-5.5, 6.5, 7.5), 1100*G('SOL', 1.), (1, .93, .82), .9)
# ---------- camara
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co
from mathutils import Vector
an = G('ANCHO', 3.3); D = 11.; cd.sensor_width = 36; cd.lens = 36*(D-.7)/an; az, el = math.radians(G('AZ', -13.)), math.radians(G('EL', 3.)); ob = Vector((G('OX', .05), G('OY', .02), .7))
co.location = ob+Vector((math.sin(az)*math.cos(el), math.sin(el), math.cos(az)*math.cos(el)))*(D-.7); 
from mathutils import Matrix
zz = (co.location-ob).normalized(); xx_ = Vector((0, 1, 0)).cross(zz).normalized(); yy_ = zz.cross(xx_); rl = math.radians(G('ROLL', -4.))
co.rotation_euler = (Matrix((xx_, yy_, zz)).transposed() @ Matrix.Rotation(rl, 3, 'Z')).to_euler()
cd.dof.use_dof = True; cd.dof.focus_distance = D-.7-.18; cd.dof.aperture_fstop = cd.lens/1000/(2*G('LENTE', .085)); cd.clip_start = .1
# ---------- render
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'
if G('GPU', ''):   # GPU=METAL en el Mac, OPTIX en un PC con Nvidia
    pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = G('GPU', ''); pf.get_devices()
    for q_ in pf.devices: q_.use = q_.type != 'CPU'
    cy.device = 'GPU'
cy = sc.cycles; cy.samples = G('MUE', 48); cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
sc.render.use_persistent_data = True; cy.max_bounces = 7; cy.transmission_bounces = 6; cy.sample_clamp_indirect = 4; cy.caustics_refractive = True; cy.caustics_reflective = False
rx = G('RX', 960); sc.render.resolution_x = rx; sc.render.resolution_y = rx*9//16; sc.render.threads_mode = 'AUTO'
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = G('ASPECTO', 'AgX - Medium High Contrast'); sc.view_settings.exposure = G('EXP', .55 if sys.argv[1] == 'plano' else 0.)

# ---------- lo que se mueve
from piel import parpados
def pon(o, x, y, z): o.data.vertices.foreach_set('co', np.stack([x, y, z], -1).astype(np.float32).ravel()); o.data.update()
base = p['base']; muestra = lambda x, y: map_coordinates(base, [(Y1-y)*S-.5, (x-X0)*S-.5], order=1, mode='nearest')
u0, l0 = parpados(xx.astype(np.float64)); medio = l0+.22*(u0-l0); base0 = base[::f, ::f]; SV = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))
def baja(y, u, l, m, c):   # c = 0 abierto, 1 cerrado
    cae = lambda t: (1-np.clip(t, 0, 1))**2*(1+2*np.clip(t, 0, 1))
    return y-(u-m)*c*cae((y-u)/1.35)*(y > m)*np.where(y < u, 1, 1)+(m-l)*c*cae((l-y)/.7)*(y <= m)
def parpado(ab):
    c = 1-ab; y2 = baja(yy, u0, l0, medio, c)
    borde = np.maximum(u0-l0, 0) > .02
    z2 = zs-base0+muestra(xx, y2)+c*(.04+.10*np.clip(1-(xx**2+y2**2)/.72, 0, 1)**1.2)*np.exp(-(np.maximum(d[::f, ::f], 0)/.9)**2)
    pon(oP, xx, y2, z2)
    uc, lc = parpados(xc.astype(np.float64)); mm = lc+.22*(uc-lc); uc, lc = uc-(uc-mm)*c, lc+(mm-lc)*c
    dd = np.where(ab > .995, dc, np.maximum(np.maximum(yc-uc, lc-yc)*.85, dc)); men = np.clip(1+dd/.055, 0, 1.6)
    pon(oC, xc, yc, zc0+.055*np.clip(.5-yc*1.6, .25, 1.)*men**2.6-.16*c*np.clip(dd/.05, 0, 1))
def pupila(an, gx, gy):
    pon(oI, xi*(1+(an-1)*np.exp(-(np.abs(xi)/.22)**1.5))+gx, yi+gy, zi)
def giro_camara(ancho, ox, oy, az, el):
    ob = Vector((ox, oy, .7)); cd.lens = 36*(D-.7)/ancho; cd.dof.aperture_fstop = cd.lens/1000/(2*G('LENTE', .085)); a, e_ = math.radians(az), math.radians(el)
    co.location = ob+Vector((math.sin(a)*math.cos(e_), math.sin(e_), math.cos(a)*math.cos(e_)))*(D-.7); zz = (co.location-ob).normalized(); X = Vector((0, 1, 0)).cross(zz).normalized(); Y = zz.cross(X)
    co.rotation_euler = (Matrix((X, Y, zz)).transposed() @ Matrix.Rotation(math.radians(-4), 3, 'Z')).to_euler()
def saca(ruta):
    sc.render.image_settings.file_format = 'PNG' if ruta.endswith('png') else 'JPEG'; sc.render.image_settings.quality = 96; sc.render.filepath = os.path.abspath(ruta); bpy.ops.render.render(write_still=True)
print('montado', round(time.time()-T0, 1), flush=True)
if __name__ == '__main__' and sys.argv[1] != 'plano': saca(sys.argv[1]); print('hecho', round(time.time()-T0, 1))
if sys.argv[1] == 'plano':
    # frio de detras del agua y chispa dorada
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)
    tn = t.nodes.new('ShaderNodeMix'); tn.data_type = 'RGBA'; tn.blend_type = 'MULTIPLY'; tn.inputs[0].default_value = 1; t.links.new(e.outputs[0], tn.inputs[6]); tn.inputs[7].default_value = (.50, .78, 1.15, 1); t.links.new(tn.outputs[2], bg.inputs[0])
    foco((3.5, 7., 3.2), 1, (.55, .78, 1), 1.15); agua = bpy.data.objects[-1] if False else [o for o in bpy.data.objects if o.type == 'LIGHT'][0]
    pl = bpy.data.lights.new('chispa', 'POINT'); pl.color = (1, .56, .16); pl.shadow_soft_size = .045; ch = bpy.data.objects.new('chispa', pl); sc.collection.objects.link(ch)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.011, segments=24, ring_count=12); bo = bpy.context.object; EM = M('brasa'); em = EM.n('ShaderNodeEmission'); em.inputs[0].default_value = (1, .55, .15, 1); EM.l(em.outputs[0], EM.out.inputs[0]); bo.data.materials.append(EM.m)
    for q_ in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(bo, q_, False)
    az_ = lambda i: abs(math.sin(i*127.1+3.3)*43758.5453) % 1
    abre = lambda s: min(1.03, .10*SV(1.42, 1.6, s)*(1-SV(1.62, 1.8, s))+SV(1.86, 2.20, s)*(1+.035*math.sin((s-1.9)*9)*math.exp(-max(0, s-1.9)*4)))
    def sitio(s): k = (s-1.0)/1.9; return (-2.3+4.6*k, .95-1.75*k+.95*k*k+.05*math.sin(s*7.3), 1.75+.45*k)
    ult = None; os.makedirs(sys.argv[2], exist_ok=True)
    for i in map(int, sys.argv[3].split(',')):
        ruta = f'{sys.argv[2]}/{i:04d}.png'
        if os.path.exists(ruta): continue
        s = i/30; tt = time.time(); ab = round(min(1, max(0, abre(s))), 4)
        if ab != ult: parpado(ab); ult = ab
        con = SV(2.12, 2.75, s); an = 1.75-1.0*con+.10*SV(3.0, 3.8, s)+.02*math.sin(s*5.3); sac = SV(2.45, 2.52, s); vu = SV(3.25, 3.33, s)
        pupila(an, .035*sac-.030*vu+.002*math.sin(s*9), -.012*sac+.010*vu)
        oro = SV(.95, 1.35, s)*(1-SV(2.75, 3.15, s)); tiem = .80+.20*math.sin(s*5.1)*math.sin(s*8.7+1)
        agua.data.energy = 620*tiem*G('FRIO', 1.); bg.inputs[1].default_value = .42*(1+.25*SV(2, 3, s))*G('AMB2', 1.); pl.energy = max(1e-4, 95*oro*(1+.14*math.sin(s*31)*math.sin(s*17)))*G('ORO', 1.); ch.location = bo.location = sitio(s); em.inputs[1].default_value = 260*oro; bo.hide_render = True
        k = SV(-1.2, 4.6, s); giro_camara(3.95-.95*k, .03, .05-.03*k, -15+5*k, 5-2.5*k)
        cy.seed = i; saca(ruta); print(i, round(time.time()-tt, 1), flush=True)
