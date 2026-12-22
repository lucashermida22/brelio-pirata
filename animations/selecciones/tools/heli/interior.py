"""Interior del helicóptero: suelo, asientos, cuadro con pantallas y material de la tele. (y lo que brilla, aparte)"""
from model import *

FL = -.655

def half_width(z, y):
    k = np.interp(-z, -FUS.z, np.arange(FUS.K)); c = FUS.G[int(k), FUS.M // 2:]; j = np.argsort(c[:, 1]); return np.interp(y, c[j, 1], c[j, 0])

def seat(m, M, col='#23272e'):
    s = Mesh(); s.join(rbox(.225, .055, .23, .045, 3, col=col, rm=(.62, 0)), T(0, .29, 0)); s.join(rbox(.215, .33, .05, .045, 3, col=col, rm=(.62, 0)), T(0, .62, -.245) @ R('x', -9)); s.join(rbox(.13, .10, .045, .04, 3, col=col, rm=(.62, 0)), T(0, 1.04, -.315) @ R('x', -9))
    for x in (-.19, .19): s.join(rbox(.035, .30, .065, .03, 3, col='#1a1d22', rm=(.6, 0)), T(x, .60, -.225) @ R('x', -9)); s.join(rbox(.012, .125, .15, .008, col='#5b6067', rm=SATIN), T(x, .125, -.03))
    for x in (-.09, .09): s.join(tube(spline([(x * 1.0, .95, -.245), (x * 1.05, .62, -.185), (x * 1.5, .36, -.14)], 8), .02, 6, col='#b3121f', rm=(.7, 0)), S(1, 1, 1))
    m.join(s, M)

def interior():
    m, g = Mesh(), Mesh()
    # suelo antideslizante y mamparo
    zz = np.linspace(3.0, -1.6, 40); rows = []
    for z in zz: w = half_width(z, FL) - .035; rows.append([(x * w, FL, z) for x in np.linspace(-1, 1, 7)])
    P = np.array(rows).reshape(-1, 3); m.add(P, np.broadcast_to([0, 1., 0], P.shape), grid_idx(40, 7), '#3b3e43', (.85, .1))
    if (vnormals(P, grid_idx(40, 7))[:, 1].mean()) < 0: m.I[-1] = m.I[-1][:, ::-1]
    c = FUS.G[int(np.interp(1.55, -FUS.z, np.arange(FUS.K)))][::10, :2] * .945; Q = np.concatenate([np.stack([c[:, 0], c[:, 1], np.full(len(c), -1.55)], 1), [[0, .1, -1.55]]]); j = np.arange(len(c) - 1); I = np.stack([j, j + 1, np.full(len(j), len(c))], 1)
    if vnormals(Q, I)[:, 2].mean() < 0: I = I[:, ::-1]
    m.add(Q, np.broadcast_to([0, 0, 1.], Q.shape), I, '#6a7076', (.7, 0))
    for y in (-.35, .05, .42): m.join(rbox(.52, .012, .02, .006, col='#9aa0a7', rm=SATIN), T(0, y, -1.525))
    for x, y, cc in ((-.38, .24, '#c81d2c'), (-.10, .24, '#e6e8ea'), (.2, .24, '#e6e8ea'), (.44, .22, '#e0b020'), (-.3, -.16, '#e6e8ea'), (.3, -.16, '#1f5fb5')): m.join(rbox(.115, .12, .06, .02, col=cc, rm=(.5, 0)), T(x, y, -1.46))
    for sg in (1, -1): seat(m, T(sg * .37, FL, 1.42))
    # cuadro de mandos
    m.join(rbox(.56, .16, .10, .05, 3, col='#1b1d20', rm=(.75, 0)), T(0, -.15, 2.36) @ R('x', -16)); m.join(rbox(.60, .018, .17, .015, 2, col='#121315', rm=(.8, 0)), T(0, .03, 2.40) @ R('x', 6)); m.join(rbox(.135, .20, .36, .03, col='#1b1d20', rm=(.75, 0)), T(0, -.46, 2.02)); m.join(rbox(.10, .16, .10, .03, col='#1b1d20', rm=(.75, 0)), T(0, -.40, 2.34))
    M0 = T(0, -.15, 2.36) @ R('x', -16)
    def quad(M, w, h, col, k, uv=(0, 0, 0, 0)): P = np.array([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], float); q = P @ M[:3, :3].T + M[:3, 3]; g.add(q, np.broadcast_to(M[:3, 2], (4, 3)), [[0, 1, 2], [0, 2, 3]], col, (k, 0), [(uv[0], uv[3]), (uv[2], uv[3]), (uv[2], uv[1]), (uv[0], uv[1])])
    for i, x in enumerate((-.42, -.21, .0, .21, .42)):      # pantallas (uv → atlas de pantallas en el shader)
        m.join(rbox(.098, .125, .012, .01, col='#0b0c0e', rm=(.4, .2)), M0 @ T(x, .005, -.100)); quad(M0 @ T(x, .012, -.1135) @ R('y', 180), .082, .102, '#ffffff', 2.2, (i, 0, i + 1, 1))
    for i in range(5):
        for x in (-.075, 0, .075): m.join(cyl(.010, .02, 10, col='#c9ccd0' if (i + int(x * 40)) % 3 else '#c2202d', rm=(.4, .3)), T(x, -.252, 1.78 + i * .10)); 
    quad(T(0, -.258, 2.24) @ R('x', -90), .10, .035, '#38ff9a', 1.2, (5, 0, 6, 1))
    for sg in (1, -1):
        m.join(tube(spline([(sg * .37, FL, 1.98), (sg * .37, FL + .22, 1.94), (sg * .37, FL + .44, 1.84), (sg * .37, FL + .55, 1.86)], 12), [.014] * 9 + [.02, .024, .02], 8, col='#141517', rm=(.55, 0))); m.join(tube(spline([(sg * .62, FL + .05, 1.35), (sg * .62, FL + .24, 1.62), (sg * .62, FL + .30, 1.74)], 8), [.014] * 5 + [.02] * 3, 8, col='#141517', rm=(.55, 0)))
        for x in (-.09, .09): m.join(rbox(.045, .06, .012, .01, col='#5b6067', rm=SATIN), T(sg * .37 + x, FL + .12, 2.36) @ R('x', -25))
    m.join(rbox(.13, .035, .30, .02, col='#1b1d20', rm=(.7, 0)), T(0, .79, 1.62) @ R('x', 7))
    # techo de cabina: tiras de luz y asideros
    for sg in (1, -1): quad(T(sg * .34, .815, .1) @ R('x', 90), .018, .62, '#cfe2ff', 5.0, (6, 0, 7, 1)); m.join(rbox(.035, .012, .66, .01, col='#9aa0a7', rm=PLAST), T(sg * .34, .828, .1)); m.join(tube(spline([(sg * .60, .70, .8), (sg * .60, .62, .7), (sg * .60, .62, -.2), (sg * .60, .70, -.3)], 14), .013, 6, col='#e3c21a', rm=PLAST))
    quad(T(0, -.38, -1.49), .11, .055, '#ffffff', 2.0, (4, 0, 5, 1)); 
    # trastero de la tele: cajas de material con cantoneras, monitores, nevera, pértiga de sonido y un balón en su red
    def case(M, w, h, d, col):
        m.join(rbox(w, h, d, .012, 2, col=col, rm=(.55, .05)), M)
        for sx in (1, -1):
            for sy in (1, -1): m.join(rbox(.012, .012, d + .003, .005, col='#b9bfc5', rm=METAL), M @ T(sx * (w - .006), sy * (h - .006), 0))
            for sz in (1, -1): m.join(rbox(.012, h + .003, .012, .005, col='#b9bfc5', rm=METAL), M @ T(sx * (w - .006), 0, sz * (d - .006))); [m.join(sphere(.021, 10, 8, col='#d5d9dd', rm=METAL), M @ T(sx * (w - .012), sy * (h - .012), sz * (d - .012))) for sy in (1, -1)]
            m.join(rbox(.004, .024, .05, .003, col='#8d949b', rm=METAL), M @ T(sx * (w + .003), h * .35, 0))
    case(T(.02, -.435, -.98), .42, .215, .30, '#17191d'); case(T(-.10, -.07, -1.02), .28, .145, .25, '#1f3f86'); case(T(.30, -.115, -1.05), .10, .10, .20, '#17191d')
    m.join(rbox(.17, .115, .02, .012, col='#0b0c0e', rm=(.4, .2)), T(-.10, .20, -.86) @ R('x', -8)); quad(T(-.10, .20, -.836) @ R('x', -8), .152, .098, '#ffffff', 2.4, (3, 0, 4, 1)); m.join(rbox(.06, .03, .05, .01, col='#2a2d32', rm=PLAST), T(-.10, .085, -.88))
    # nevera de playa: azul, tapa blanca y asa
    N0 = T(.16, -.50, -.34) @ R('y', 8); m.join(rbox(.20, .135, .14, .03, 3, col='#1668c7', rm=(.35, 0)), N0); m.join(rbox(.208, .035, .148, .022, 3, col='#eef1f4', rm=(.35, 0)), N0 @ T(0, .150, 0)); m.join(tube(spline([(-.205, .07, 0), (-.215, .22, 0), (0, .235, 0), (.215, .22, 0), (.205, .07, 0)], 18), .010, 8, col='#eef1f4', rm=PLAST), N0); m.join(rbox(.10, .045, .004, .003, col='#f2c230', rm=(.4, 0)), N0 @ T(0, 0, .141))
    # pértiga con el micro de peluche
    m.join(tube([(-.44, -.60, -1.30), (-.36, .34, -.30)], .009, 8, col='#17191d', rm=(.4, .3))); f = sphere(1, 26, 18).data(); q = f['P'] * [.050, .050, .125]; q *= (1 + .10 * np.sin(q[:, :1] * 260) * np.cos(q[:, 1:2] * 240 + q[:, 2:] * 170)); m.join(Mesh().add(q, None, f['I'], '#6d7076', (1, 0)), T(-.345, .40, -.22) @ R('x', -20))
    # balón de pachanga
    B = np.array([-.26, -.50, -.30]); s = sphere(.112, 34, 22).data(); d = s['N']; ph = (1 + 5 ** .5) / 2; V = np.array([(0, a, b * ph) for a in (1, -1) for b in (1, -1)] + [(a, b * ph, 0) for a in (1, -1) for b in (1, -1)] + [(b * ph, 0, a) for a in (1, -1) for b in (1, -1)]) / np.hypot(1, ph); dt = (d @ (V @ R('x', 20)[:3, :3].T).T).max(1); m.add(s['P'] + B, d, s['I'], np.where((dt > .93)[:, None], srgb('#16181b'), srgb('#e8eaec')), (.45, 0))
    return m, g

def gear():
    """cascos y la cámara de hombro; coordenadas propias, el origen es el centro de la cabeza (mira a +Z)"""
    def helmet(col, stripe):
        h = Mesh(); s = sphere(.142, 28, 18).data(); p = s['P'] * [.94, 1.02, 1.10]; n = s['N'] / [.94, 1.02, 1.10]; n /= np.linalg.norm(n, axis=1, keepdims=True); face = (p[s['I']].mean(1)[:, 2] > .055) & (p[s['I']].mean(1)[:, 1] < .035); neck = p[s['I']].mean(1)[:, 1] < -.092; c = np.broadcast_to(srgb(col), p.shape).copy(); c[np.abs(p[:, 0]) < .020] = srgb(stripe)
        h.add(p, n, s['I'][~face & ~neck], c, (.22, 0)); h.join(tube(spline([(-.105, .035, .078), (-.07, .045, .125), (0, .05, .150), (.07, .045, .125), (.105, .035, .078)], 14), .008, 6, col=BLACK, rm=RUBR))
        v = Mesh().add(p * 1.02, n, s['I'][(p[s['I']].mean(1)[:, 2] > .05) & (p[s['I']].mean(1)[:, 1] < .045) & (p[s['I']].mean(1)[:, 1] > -.035)], '#0b0f16', (.04, .5)); h.join(v)
        for x in (-.128, .128): h.join(cyl(.045, .03, 22, bev=.008, col='#26292e', rm=PLAST), T(x, -.02, -.01) @ R('z', 90))
        h.join(tube(spline([(.128, -.04, .03), (.10, -.085, .11), (.03, -.095, .145)], 10), .005, 6, col=BLACK, rm=PLAST)); h.join(rbox(.018, .010, .010, .006, col=BLACK, rm=RUBR), T(.02, -.095, .146)); return h
    cam = Mesh(); k = '#1e2125'; cam.join(rbox(.055, .085, .15, .014, col=k, rm=(.5, .1))); cam.join(rbox(.05, .06, .05, .012, col='#2b2f35', rm=(.55, 0)), T(0, -.01, -.19)); cam.join(lathe([(0, -.1), (.045, -.1), (.048, -.02), (.052, 0), (.052, .06), (.058, .065), (.058, .15), (.064, .155), (.066, .21), (.058, .212), (.052, .19), (0, .185)], 28, col='#141619', rm=(.4, .2)), T(0, .01, .16) @ R('x', 90)); cam.join(lathe([(.052, .190), (.03, .200), (0, .203)], 24, col='#22356b', rm=(.02, .6)), T(0, .01, .16) @ R('x', 90))
    cam.join(rbox(.014, .012, .12, .008, col=k, rm=(.5, .1)), T(0, .125, 0)); [cam.join(rbox(.012, .02, .012, .006, col=k, rm=(.5, .1)), T(0, .10, z)) for z in (-.09, .09)]; cam.join(rbox(.03, .028, .06, .012, col='#121315', rm=PLAST), T(.085, .05, .02)); cam.join(rbox(.004, .03, .055, .003, col='#d3172a', rm=PLAST), T(.0565, .02, -.05)); cam.join(tube([(0, .14, .05), (0, .16, .22)], .012, 8, col='#33373c', rm=RUBR))
    return helmet, cam
