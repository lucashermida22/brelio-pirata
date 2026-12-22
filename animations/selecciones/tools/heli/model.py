"""Helicóptero EC-LOL: fuselaje, capó, deriva con fenestron, puertas, interior y todos los herrajes. Devuelve mallas numpy."""
from geo import *

WHITE, BLUE, DBLUE, RED = '#e9ecee', '#0f4fae', '#0a2f6e', '#d3172a'
BLACK, RUB, GREY, DGREY = '#101113', '#0b0b0c', '#8d9196', '#2c2e31'
PAINT, METAL, SATIN, PLAST, RUBR = (.32, 0), (.32, 1), (.48, .9), (.55, 0), (.8, 0)
ZN = 3.55

# ---------------------------------------------------------------- fuselaje
def fuselage():
    q = np.linspace(.012, np.sqrt(ZN + 6.62), 900); z = ZN - q * q; k = lambda i, sig=16: curve(q, [(np.sqrt(ZN - a[0]), a[i]) for a in K], sig)
    K = [(3.55, -.30, -.30, .0, -.30, 2.0, 2.0), (3.50, -.135, -.485, .24, -.31, 2.05, 2.05), (3.36, .02, -.625, .455, -.30, 2.1, 2.2), (3.1, .20, -.735, .625, -.27, 2.2, 2.35),
         (2.7, .45, -.80, .76, -.20, 2.35, 2.55), (2.2, .705, -.838, .835, -.12, 2.6, 2.8), (1.7, .845, -.855, .875, -.04, 2.9, 3.1), (1.0, .885, -.86, .885, 0, 3.1, 3.3), (0, .885, -.86, .885, 0, 3.1, 3.3),
         (-1.0, .88, -.835, .865, .02, 3.0, 3.1), (-1.6, .87, -.70, .80, .10, 2.8, 2.8), (-2.1, .858, -.44, .69, .24, 2.6, 2.5), (-2.6, .845, -.10, .53, .40, 2.4, 2.3), (-3.1, .83, .13, .395, .49, 2.25, 2.2), (-3.7, .81, .225, .315, .525, 2.1, 2.1),
         (-5, .785, .29, .255, .54, 2.05, 2.05), (-6.62, .765, .36, .205, .56, 2.0, 2.0)]
    top, bot, hw, ym, nu, nl = [k(i) for i in range(1, 7)]
    for a, v in ((top, -.30), (bot, -.30), (ym, -.30)):          # morro redondo exacto en la punta
        w = np.clip(q / .22, 0, 1); a[:] = v + (a - v) * w ** .0 if False else a
    hw[:] = hw * np.clip(q / .10, 0, 1) ** .35; e = np.clip(q / .16, 0, 1); mid = (top + bot) / 2; top[:] = mid + (top - mid) * e; bot[:] = mid + (bot - mid) * e; ym[:] = np.clip(ym, bot, top)
    return Loft(z, sections(z, top, bot, np.maximum(hw, 1e-4), ym, nu, nl))


def cowling():
    q = np.linspace(.02, np.sqrt(1.34 + 3.3), 620); z = 1.34 - q * q
    K = [(1.34, .82, .02), (1.24, .93, .20), (1.04, 1.07, .37), (.70, 1.25, .52), (.25, 1.40, .605), (-.4, 1.45, .625), (-1.1, 1.41, .595), (-1.8, 1.265, .50), (-2.4, 1.06, .36), (-2.9, .90, .22), (-3.3, .80, .08)]
    k = lambda i: curve(q, [(np.sqrt(1.34 - a[0]), a[i]) for a in K], 14); top, hw = k(1), np.maximum(k(2), .01); o = np.ones_like(z)
    return Loft(z, sections(z, top, .45 * o, hw, .72 * o, 2.7 * o, 3 * o, 401))


FUS, COW = fuselage(), cowling()

def pane(zt, sg):   # (z, t) con t<.06 en metros o fracción de arco si es mayor
    a = np.array(zt, float); s = FUS.s_of_z(a[:, 0]); per = np.interp(s, FUS.s, FUS.per); t = np.where(a[:, 1] < .06, a[:, 1], a[:, 1] * per); return np.stack([s, sg * t], 1)

OUT = {}   # contornos en la carta del fuselaje
for sg, n in ((1, 'L'), (-1, 'R')):
    side = lambda p, r: FUS.side(fillet(p, r, .02), sg)
    OUT['ws' + n] = fillet(pane([(3.375, .03), (3.29, .30), (3.08, .395), (2.80, .335), (2.12, .240), (1.98, .03)], sg), [.05, .12, .10, .5, .10, .05], .02)
    OUT['cw' + n] = side([(2.70, -.17), (2.33, .36), (2.03, .575), (1.44, .60), (1.44, -.20)], [.05, .4, .10, .07, .07])
    OUT['do' + n] = side([(1.22, .655), (-.60, .655), (-.60, -.68), (1.22, -.68)], .11)
    OUT['rw' + n] = side([(-.80, .50), (-1.40, .47), (-1.52, .0), (-.80, -.10)], [.08, .08, .10, .08])
    OUT['ch' + n] = side([(3.26, -.375), (2.80, -.36), (2.78, -.60), (3.05, -.63)], [.05, .06, .07, .07])
    OUT['rf' + n] = fillet(pane([(1.83, .05), (1.83, .205), (1.38, .215), (1.38, .05)], sg) + np.array([0, sg * .06]), .05, .02)
DW = {n: FUS.side(fillet([(1.00, .53), (-.38, .53), (-.38, -.12), (1.00, -.12)], .10, .02), sg) for sg, n in ((1, 'L'), (-1, 'R'))}
GRILL = {n: COW.side(fillet([(.90, 1.07), (.86, .955), (.12, .955), (.12, 1.20), (.50, 1.20)], [.03, .03, .03, .04, .05], .015), sg) for sg, n in ((1, 'L'), (-1, 'R'))}

# atlas 4096x2048 (px por metro y desplazamiento de cada carta)
PX = 330.; AW, AH = 4096, 2048
uv_fus = lambda st: np.stack([(st[..., 0] * PX + 12) / AW, (st[..., 1] * PX + AH / 2) / AH], -1)
CS = .74
def uv_cow(st, half): t = np.abs(st[..., 1]); return np.stack([(st[..., 0] * PX * CS + 2310) / AW, ((AH - 16 - (t * PX * CS)) if half > 0 else (16 + t * PX * CS)) / AH], -1)
def uv_fin(zy, sg): return np.stack([(3490 + (-6.28 - zy[..., 0]) * 325) / AW, ((1.6 if sg < 0 else 4.65) * 325 - 40 - (zy[..., 1] - 1.0) * 325 + (30 if sg > 0 else 0)) / AH], -1)

def strip(L, o, depth, col=RUB, rm=RUBR, lift=.0):
    """Canto de un hueco: banda hacia dentro siguiendo la normal, con un labio de goma."""
    P, N = L.at(o); n = len(o); m = Mesh(); a = P + N * lift; b = P - N * depth; Q = np.concatenate([a, b]); I = grid_idx(2, n, True); c = P.mean(0); nn = vnormals(Q, I)
    if ((c - Q) * nn).sum() < 0: I = I[:, ::-1]
    m.add(Q, None, I, col, rm); return m

def bead(L, o, r=.007, lift=.001, col=RUB, rm=(.45, 0)):
    P, N = L.at(o); p = (P + N * lift)[::2]; p = np.concatenate([p, p[:2]]); return tube(p, r, 5, caps=False, col=col, rm=rm)

def roof_y(z, x):
    k = int(np.interp(-z, -FUS.z, np.arange(FUS.K))); c = FUS.G[k, FUS.M // 2:]; j = int(np.argmax(c[:, 0])); return np.interp(abs(x), c[:j + 1, 0], c[:j + 1, 1], right=-9)

def shell_mesh(L, Q, t, uvf, off=0., flip=False):
    Q, t = compact(Q, t); P, N = L.at(Q); P = P + N * off; I = L.orient(Q, t)
    return (P, -N if flip else N, I[:, ::-1] if flip else I, uvf(Q))

def build_shell(h=.064, doors=True, OUT=OUT, trims=True):
    """pintado (atlas), cristal, interior (cara de dentro)"""
    paint, glass, inner, trim = Mesh(), Mesh(), Mesh(), Mesh()
    names = list(OUT); fine = lambda s: np.interp(s, [0, .25, .8, 3, 6.5, 9], [.35, .5, .8, 1, 1.2, 1.5])
    Q, t, lab = FUS.tri(h, [OUT[n] for n in names], fine=fine)
    paint.add(*[x for x in shell_mesh(FUS, Q, t[lab < 0], uv_fus)][:3], uv=shell_mesh(FUS, Q, t[lab < 0], uv_fus)[3], rm=PAINT)
    Qi, ti, li = FUS.tri(.13, [OUT[n][::2] for n in names], fine=fine); zc = FUS.at(Qi)[0][:, 2]; ins = (li < 0) & (zc[ti].min(1) > -1.70) & (zc[ti].max(1) < 3.4); P, N, I, _ = shell_mesh(FUS, Qi, ti[ins], uv_fus, -.05, True)
    c = np.where(P[:, 2:3] > 1.3, srgb('#33373c'), srgb('#7c8288')); inner.add(P, N, I, c, (.75, 0))
    for i, n in enumerate(names):
        if n[:2] == 'do' and trims: trim.join(strip(FUS, OUT[n], .085, '#55595e', (.5, .3))); trim.join(bead(FUS, OUT[n], .008)); continue
        P, N, I, u = shell_mesh(FUS, Q, t[lab == i], uv_fus, -.006); glass.add(P, N, I, (255, 255, 255), (.03, 0), u)
        if not trims: continue
        trim.join(strip(FUS, OUT[n], .05)); trim.join(bead(FUS, OUT[n], .0075 if n[:2] != 'ws' else .009))
    # puertas correderas: el trozo de fuselaje, corrido hacia atrás y hacia fuera
    if doors:
        for sg, n in ((1, 'L'), (-1, 'R')):
            sh = np.array([sg * .075, 0, -1.83]); big = OUT['do' + n]; c = big.mean(0); o = c + (big - c) * .992
            Q2, t2, l2 = FUS.tri(h * .92, [o, DW[n]], s0=FUS.s_of_z(1.3), s1=FUS.s_of_z(-.7)); body = l2 == 0; win = l2 == 1; cen = Q2[t2].mean(1); body |= MPath(o).contains_points(cen) & ~MPath(DW[n]).contains_points(cen)
            P, N, I, u = shell_mesh(FUS, Q2, t2[body & ~win], uv_fus); paint.add(P + sh, N, I, uv=u, rm=PAINT)
            P, N, I, u = shell_mesh(FUS, Q2, t2[body & ~win], uv_fus, -.045, True); inner.add(P + sh, N, I, srgb('#686d73'), (.7, 0))
            P, N, I, u = shell_mesh(FUS, Q2, t2[win], uv_fus, -.006); glass.add(P + sh, N, I, (255, 255, 255), (.03, 0), u)
            m = Mesh(); e = strip(FUS, o, .045, '#3a3d41', (.5, .2)).data(); m.add(e['P'], -e['N'], e['I'][:, ::-1], '#3a3d41', (.5, .2)); m.join(strip(FUS, DW[n], .045)); m.join(bead(FUS, DW[n])); trim.join(m, T(*sh))
    # capó: dos mitades con su sitio en el atlas
    Q, t, lab = COW.tri(h * .92, [GRILL['L'], GRILL['R']], fine=lambda s: np.interp(s, [0, .3, 1], [.5, .8, 1]), half=1)
    P0, _ = COW.at(Q); vis = P0[:, 1] > np.array([roof_y(z, x) for x, _, z in P0]) - .035
    for sg in (1, -1):
        f = (Q[t].mean(1)[:, 1] * sg > 0) & vis[t].any(1); P, N, I, u = shell_mesh(COW, Q, t[f & (lab < 0)], lambda q: uv_cow(q, sg)); paint.add(P, N, I, uv=u, rm=PAINT)
        P, N, I, u = shell_mesh(COW, Q, t[f & (lab >= 0)], lambda q: uv_cow(q, sg), -.035); paint.add(P, N, I, uv=u, rm=(.6, .5))
    for n in 'LR': trim.join(strip(COW, GRILL[n], .036, '#3c4046', (.4, .8))); trim.join(bead(COW, GRILL[n], .006, col='#9aa0a6', rm=METAL))
    return paint, glass, inner, trim

# ---------------------------------------------------------------- deriva + fenestron
FC, FR = np.array([-7.26, .86]), .50       # centro (z,y) y radio del conducto
FINP = [(-6.28, .775), (-6.52, .90), (-6.74, 1.28), (-7.02, 1.72), (-7.50, 2.48), (-7.62, 2.56), (-8.02, 2.56), (-8.05, 2.48), (-7.93, 1.95), (-7.90, 1.45), (-8.02, .98), (-7.97, .56), (-7.66, .20), (-7.25, .10), (-6.85, .19), (-6.52, .315), (-6.28, .35)]
FINO = fillet(FINP, [.02, .25, .5, .5, .12, .05, .05, .10, .5, .4, .3, .3, .35, .5, .4, .4, .02], .02)
a_ = np.linspace(0, 2 * np.pi, 150, endpoint=False); FINH = FC + FR * np.stack([np.cos(a_), np.sin(a_)], 1)

def fin_half(zy):
    """semiespesor y normal en el plano (z,y)"""
    def T_(q):
        d = cKDTree(np.concatenate([FINO[(FINO[:, 0] < -6.33)]])).query(q)[0]; dh = np.linalg.norm(q - FC, axis=1) - FR
        up = np.clip((q[:, 1] - 1.35) / 1.2, 0, 1); full = .20 - .10 * up ** .7; w = .26 - .10 * up; e = np.clip(d / w, 0, 1); x = full * np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1)) * (.92 + .08 * e)
        l = np.clip(dh / .085, 0, 1); return np.maximum(x * (1 - .0 * l) - .075 * (1 - np.sqrt(np.clip(1 - (1 - l) ** 2, 0, 1))), .004)
    return T_

def build_fin(paint, mech, h=.045):
    global FINO
    f = fin_half(None); zz, yy = np.meshgrid(np.arange(-8.1, -6.25, h * .87), np.arange(.05, 2.6, h)); zz = zz + (np.arange(zz.shape[0]) % 2)[:, None] * h * .43
    P = np.stack([zz.ravel(), yy.ravel()], 1); rings = [FC + (FR + .085 * r) * np.stack([np.cos(a_), np.sin(a_)], 1) for r in (0, .06, .2, .45, 1)]
    ins = [FINO + (FINO.mean(0) * 0)]; tr = cKDTree(np.concatenate([FINO] + rings)); inside = MPath(FINO).contains_points(P) & (np.linalg.norm(P - FC, axis=1) > FR); P = P[inside]
    # anillos paralelos al borde para que el canto quede redondo
    d = np.roll(FINO, -1, 0) - np.roll(FINO, 1, 0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True); n *= 1 if MPath(FINO).contains_points((FINO + n * .02)[:1])[0] else -1
    rim = [FINO + n * k for k in (.004, .013, .03)]; rim = [r[MPath(FINO).contains_points(r)] for r in rim]; allr = np.concatenate([FINO] + rim + rings); P = P[cKDTree(allr).query(P)[0] > h * .55]; Q = np.concatenate([P, allr])
    t = Delaunay(Q + np.random.default_rng(2).uniform(-1, 1, Q.shape) * 1e-5).simplices; c = Q[t].mean(1); t = t[MPath(FINO).contains_points(c) & (np.linalg.norm(c - FC, axis=1) > FR * .9995)]; Q, t = compact(Q, t)
    x = f(Q); e = 1e-3; gx = (f(Q + [e, 0]) - f(Q - [e, 0])) / (2 * e); gy = (f(Q + [0, e]) - f(Q - [0, e])) / (2 * e); g = np.stack([gx, gy], 1); gl = np.linalg.norm(g, axis=1, keepdims=True); g *= np.minimum(1, 6 / np.maximum(gl, 1e-9)); N = np.stack([np.ones(len(Q)), -g[:, 1], -g[:, 0]], 1); N /= np.linalg.norm(N, axis=1, keepdims=True)
    for sg in (1, -1):
        P3 = np.stack([sg * x, Q[:, 1], Q[:, 0]], 1); n3 = N * [sg, 1, 1]; w = (np.cross(P3[t[:, 1]] - P3[t[:, 0]], P3[t[:, 2]] - P3[t[:, 0]]) * n3[t[:, 0]]).sum(); paint.add(P3, n3, t if w > 0 else t[:, ::-1], uv=uv_fin(Q, sg), rm=PAINT)
    # conducto, estátor y rotor de cola
    hx = .13; prof = [(FR, -hx), (FR - .012, -.05), (FR - .012, .05), (FR, hx)]; du = lathe(prof, 96, col='#c9ced2', rm=(.4, .2)); d = du.data(); M = T(0, FC[1], FC[0]) @ R('z', 90)
    m = Mesh().add(d['P'], -d['N'], d['I'][:, ::-1], '#c2c7cc', (.42, .2)); mech.join(m, M)
    for i in range(11):
        an = i * 360 / 11 + 7; st = wing((0, .10, .045), (0, .492, .035), .085, .07, .16, 2, axis='z', col='#777d84', rm=SATIN); mech.join(st, T(0, FC[1], FC[0]) @ R('x', an) @ T(-.055, 0, 0) @ R('y', 24))
    mech.join(lathe([(0, -.13), (.06, -.125), (.105, -.09), (.115, 0), (.115, .06), (.09, .10), (.04, .122), (0, .125)], 32, col='#e2e5e8', rm=PAINT), T(0, FC[1], FC[0]) @ R('z', 90))
    # sensor de la «cola»: patín, luz blanca y antena VOR
    mech.join(tube(spline([(0, .13, -7.0), (0, -.03, -7.35), (0, -.09, -7.62)], 12), [.022] * 11 + [.014], 10, col=DGREY, rm=METAL)); mech.join(rbox(.03, .025, .05, .012, col='#23262a', rm=PLAST), T(0, 1.5, -7.935))

def tail_blades():
    m = Mesh()
    for a in (0, 31, 72, 108, 149, 180, 211, 252, 288, 329):       # reparto irregular, como el de verdad
        m.join(wing((0, .11, .04), (0, .484, .035), .078, .062, .11, 2, axis='z', col='#3b3f45', rm=(.4, .3)), R('x', a) @ T(.045, 0, 0) @ R('y', -30))
    m.join(cyl(.118, .07, 32, bev=.01, col='#aeb4ba', rm=METAL), T(.045, 0, 0) @ R('z', 90)); return m

# ---------------------------------------------------------------- herrajes exteriores
def light_pod(r, col): return sphere(r, 14, 8, 0, 90, col=col, rm=(.08, 0))

def build_mech():
    m = Mesh(); y0 = -1.50; sk = '#3a3e44'
    # patines
    for sg in (1, -1):
        p = spline([(sg * 1.02, y0 + .34, 2.50), (sg * 1.02, y0 + .15, 2.33), (sg * 1.02, y0 + .02, 2.02), (sg * 1.02, y0, 1.6), (sg * 1.02, y0, .2), (sg * 1.02, y0, -1.55)], 46); m.join(tube(p, .046, 16, col=sk, rm=(.5, .35)))
        m.join(sphere(.046, 14, 8, col='#1c1e21', rm=PLAST), T(*p[-1])); m.join(sphere(.046, 14, 8, col='#1c1e21', rm=PLAST), T(*p[0]))
        for z in (1.55, .95, .1, -.75, -1.3): m.join(cyl(.0525, .10, 16, bev=.004, col='#22252a', rm=(.6, .5)), T(sg * 1.02, y0, z) @ R('x', 90))
        m.join(rbox(.095, .012, .95, .008, col='#24262a', rm=(.9, .1)), T(sg * 1.05, y0 + .30, .72))            # estribo largo
        for k in range(18): m.join(tube([(-.085, 0, 0), (.085, 0, 0)], .005, 4, col='#7b8087', rm=METAL), T(sg * 1.05, y0 + .313, -.15 + k * .1))
        for z in (1.45, .02): m.join(tube(spline([(sg * 1.05, y0 + .29, z), (sg * 1.05, y0 + .12, z), (sg * 1.02, y0 + .04, z)], 6), .014, 8, col=sk, rm=(.5, .4)))
        for z, dz in ((1.18, 0), (-.92, 0)):                                    # travesaños arqueados con carenado
            q = spline([(0, -.875, z), (sg * .42, -.885, z), (sg * .74, -1.0, z), (sg * .95, -1.27, z), (sg * 1.02, y0 + .02, z)], 22); a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
            m.join(tube(q, .04, 14, col=WHITE, rm=PAINT)); m.join(cyl(.056, .09, 14, bev=.01, col='#22252a', rm=(.5, .5)), T(sg * 1.018, y0 + .055, z) @ R('z', -sg * 8))
            m.join(rbox(.07, .035, .085, .02, col='#26292e', rm=PLAST), T(sg * .43, -.862, z))
        # agarradera y manillas
        m.join(tube(spline([(sg * .868, .30, 1.30), (sg * .915, .28, 1.30), (sg * .92, .0, 1.30), (sg * .915, -.28, 1.30), (sg * .884, -.30, 1.30)], 16), .011, 8, col='#e3c21a', rm=PLAST))
        for z, y, x in ((1.52, -.36, .885), (-.80, -.32, .955)): m.join(rbox(.012, .02, .075, .009, col='#1b1d20', rm=PLAST), T(sg * x, y, z))
        P, N = FUS.at(FUS.side([(z, .715) for z in np.linspace(1.15, -2.45, 40)], sg)); m.join(tube(P + N * .012, .016, 8, col='#4b4f55', rm=SATIN, sect=[(-1, -.7), (1, -.7), (1, .7), (-1, .7)]))
        # luces de posición en el estabilizador, con su placa
        z = -5.42; m.join(wing((sg * .18, .60, z), (sg * 1.32, .60, z), .52, .46, .13, 3, sweep=.03, col=WHITE, rm=PAINT))
        fin = wing((sg * 1.335, .08, z - .02), (sg * 1.335, .60, z + .10), .40, .60, .11, 4, axis='y', col=BLUE, rm=PAINT); m.join(fin); m.join(wing((sg * 1.335, .60, z + .10), (sg * 1.335, 1.16, z - .10), .60, .36, .11, 4, axis='y', col=BLUE, rm=PAINT))
        m.join(rbox(.02, .022, .045, .012, col='#1a1c1f', rm=PLAST), T(sg * 1.37, .60, z - .05)); m.join(light_pod(.022, '#ff2a1c' if sg > 0 else '#22e06a'), T(sg * 1.388, .60, z - .04) @ R('z', -sg * 90) @ S(1, 1.2, 1.6))
        # limpiaparabrisas
        P, N = FUS.at(pane([(3.33, .16)], sg)); P2, N2 = FUS.at(pane([(2.62, .10)], sg)); p, q = P[0] + N[0] * .02, P2[0] + N2[0] * .022; m.join(cyl(.022, .05, 12, bev=.005, col=BLACK, rm=PLAST), T(*p)); m.join(tube([p + N[0] * .02, (p + q) / 2 + N2[0] * .05, q], [.008, .007, .005], 8, col=BLACK, rm=PLAST))
        bl = [FUS.at(pane([(zz, ff)], sg)) for zz, ff in ((3.02, .13), (2.75, .115), (2.45, .10), (2.2, .09))]; bp = spline([b[0][0] + b[1][0] * .012 for b in bl], 14); m.join(tube(bp, .007, 6, col='#08090a', rm=RUBR))
        # tubos de escape
        ex = Mesh(); L = .62; rr = .135; ex.join(lathe([(rr * .98, 0), (rr, .10), (rr, L - .05), (rr + .008, L), (rr - .004, L + .004), (rr - .012, L - .03), (rr - .016, .05), (rr * .5, .03), (0, .03)], 36, col='#8a7a6c', rm=(.36, 1)))
        d = ex.data(); y = d['P'][:, 1] / L; inn = np.hypot(d['P'][:, 0], d['P'][:, 2]) < rr - .010; c = np.array([srgb('#b9b4ac') * (1 - k) + srgb('#6b4a35') * k for k in np.clip(y, 0, 1) ** 1.5]); c = np.where((y > .80)[:, None], c * .55 + srgb('#3c4f78') * .35, c); c[inn] = srgb('#0c0a09'); d['C'][:] = c
        e2 = Mesh().add(d['P'], d['N'], d['I'], c, np.where(inn[:, None], (.9, .2), (.34, 1.))); m.join(e2, T(sg * .30, 1.17, -1.38) @ R('y', 0) @ R('x', -62) @ R('z', -sg * 27))
        m.join(lathe([(.150, 0), (.172, .02), (.172, .05), (.150, .07)], 32, col='#4a4d52', rm=SATIN), T(sg * .30, 1.17, -1.38) @ R('x', -62) @ R('z', -sg * 27) @ T(0, .16, 0))
        m.join(cyl(.03, .05, 14, bev=.006, col='#777777', rm=METAL), T(sg * .30, 1.02, 1.02) @ R('x', 90))
    # cizallas cortacables, sonda pitot, antenas
    m.join(wing((0, .74, 2.02), (0, 1.04, 2.16), .24, .10, .10, 3, axis='y', col=BLACK, rm=PLAST)); m.join(wing((0, -.80, 2.44), (0, -1.06, 2.62), .20, .08, .10, 3, axis='y', col=BLACK, rm=PLAST))
    for x in (-.17, .17): m.join(tube(spline([(x, -.62, 3.18), (x, -.71, 3.26), (x, -.725, 3.38), (x, -.725, 3.50)], 12), .009, 8, col='#6d7278', rm=METAL))
    for x, y, z, h in ((.0, -.865, .55, .20), (.24, -.86, -.35, .16), (-.22, -.86, -.35, .16)): m.join(wing((x, y, z), (x, y - h, z - .10), .20, .09, .12, 3, axis='y', col=WHITE, rm=PAINT))
    for z, y, h in ((-3.55, .80, .26), (-4.45, .78, .20)): m.join(wing((0, y, z), (0, y + h, z - .14), .20, .10, .12, 3, axis='y', col=WHITE, rm=PAINT))
    m.join(lathe([(.08, 0), (.075, .012), (.05, .03), (0, .035)], 24, col='#dfe3e6', rm=PLAST), T(0, .785, -4.0)); m.join(tube(spline([(.0, 2.55, -7.8), (0, 2.80, -7.92), (0, 3.02, -8.10)], 8), [.008] * 7 + [.003], 6, col=BLACK, rm=PLAST))
    m.join(rbox(.05, .035, .05, .02, col='#26292e', rm=PLAST), T(0, 2.585, -7.8)); m.join(sphere(.05, 18, 10, 0, 90, col='#ff3a24', rm=(.06, 0)), T(0, 2.61, -7.8)); m.join(rbox(.05, .02, .05, .015, col='#26292e', rm=PLAST), T(0, -.875, -.05)); m.join(sphere(.05, 18, 10, 0, 90, col='#ff3a24', rm=(.06, 0)), T(0, -.89, -.05) @ R('x', 180))
    # mástil, plato cíclico y cubo
    m.join(lathe([(.40, 1.36), (.33, 1.44), (.24, 1.50), (.19, 1.55), (.17, 1.56), (.17, 1.50)], 48, col=WHITE, rm=PAINT)); m.join(cyl(.065, .75, 24, col='#b9bec4', rm=METAL), T(0, 1.72, 0))
    # torre de cámara giroestabilizada bajo el morro
    m.join(cyl(.10, .10, 28, bev=.02, col='#1d1f22', rm=PLAST), T(0, -.80, 2.70)); m.join(rbox(.20, .03, .06, .02, col='#24272b', rm=(.45, .4)), T(0, -.865, 2.70))
    for sg in (1, -1): m.join(rbox(.022, .13, .055, .018, col='#24272b', rm=(.45, .4)), T(sg * .195, -.985, 2.70))
    return m

def gyro_ball(r=.165):
    """bola con óptica: el cristal frontal mira a +Z"""
    m = Mesh(); s = sphere(r, 40, 26, col='#e7eaec', rm=(.28, 0)).data(); front = s['P'][:, 2] > r * .60; c = s['C'].copy(); c[np.abs(s['P'][:, 1]) < .006] = 40; c[front] = srgb('#0d0e10'); m.add(s['P'], s['N'], s['I'], c, np.where(front[:, None], (.35, .2), (.28, 0)))
    for x, y, a in ((-.045, .02, .062), (.062, .035, .036), (.055, -.045, .028)):
        z = np.sqrt(r * r - x * x - y * y) - .012; m.join(lathe([(a, 0), (a + .006, .012), (a, .018), (a - .006, .010), (a * .6, -.004), (0, -.008)], 28, col='#17181b', rm=(.3, .6)), T(x, y, z) @ R('x', 90)); m.join(lathe([(a - .006, .008), (a * .5, .013), (0, .015)], 24, col='#1b2a52', rm=(.02, .6)), T(x, y, z) @ R('x', 90))
    return m

def searchlight():
    """Nightsun; el haz sale por +Z"""
    m = Mesh(); m.join(lathe([(0, -.20), (.07, -.195), (.12, -.16), (.15, -.08), (.158, .10), (.166, .115), (.166, .15), (.156, .155), (.150, .13)], 40, col='#1f2226', rm=(.42, .5)), R('x', 90))
    for k in range(7): m.join(lathe([(.148, 0), (.172, .002), (.172, .008), (.148, .010)], 36, col='#2a2d31', rm=(.45, .6)), R('x', 90) @ T(0, -.07 + k * .024, 0))
    m.join(cyl(.022, .10, 16, col='#dddddd', rm=METAL), R('x', 90) @ T(0, .04, 0)); return m

def hub():
    m = Mesh(); m.join(lathe([(0, 2.07), (.05, 2.065), (.085, 2.04), (.09, 2.0), (.16, 1.985), (.175, 1.95), (.16, 1.90), (.09, 1.885), (.075, 1.80), (.13, 1.79), (.14, 1.76), (.13, 1.735), (.075, 1.73), (.07, 1.6)][::-1], 40, col='#6f757c', rm=METAL))
    for i in range(4):
        g = Mesh(); g.join(rbox(.055, .028, .22, .015, col='#3c4148', rm=(.4, .8)), T(0, 1.945, .26)); g.join(cyl(.030, .10, 16, bev=.006, col='#c3c8cd', rm=METAL), T(.035, 1.945, .42)); g.join(cyl(.030, .10, 16, bev=.006, col='#c3c8cd', rm=METAL), T(-.035, 1.945, .42))
        g.join(tube([(.10, 1.77, .06), (.13, 1.92, .22)], .010, 8, col='#c3c8cd', rm=METAL)); g.join(rbox(.10, .022, .18, .02, col='#2c2f34', rm=(.5, .2)), T(0, 1.95, .62)); m.join(g, R('y', i * 90))
    return m
