"""El tiburón de montaña: esculpido con distancias (SDF) y empaquetado para el motor.
  ~/venv/bin/python tools/memes_tiburon.py [--vox .03] [--ver /tmp/tib.png]      (numpy, scipy, scikit-image, fast-simplification)
Metros, Y arriba, mirando a +Z, origen a la altura de la cadera. Mallas: cuerpo (con cola), mandibula (gira sobre PIV) y aleta.
Color de vértice: R = zona (0 piel, 1 encía, 2 diente, 3 garra, 4 ojo, 5 roca) × 16 · G = oclusión · B = vientre claro · A = 255
"""
import sys, os, argparse, numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
import fast_simplification as fs
sys.path.insert(0, os.path.dirname(__file__)); from pack import write_pack
A = argparse.ArgumentParser(); A.add_argument('--vox', type=float, default=.03); A.add_argument('--ver'); a = A.parse_args()
V = np.float32; PIV = np.array([0, 3.56, .55]); rng = np.random.default_rng(4)

class Campo:
    def __init__(s, lo, hi, h):
        s.lo = np.array(lo, V); s.h = h; s.n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
        ax = [s.lo[i] + np.arange(s.n[i], dtype=V) * h for i in range(3)]
        s.X, s.Y, s.Z = ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]; s.d = np.full(s.n, 9, V)
    def elip(s, c, r):
        x, y, z = (s.X - c[0]) / r[0], (s.Y - c[1]) / r[1], (s.Z - c[2]) / r[2]; k = np.sqrt(x * x + y * y + z * z); return (k - 1) * min(r) * (.5 + .5 * np.clip(max(r) / min(r) / np.maximum(k, .3), 0, 1.4))
    def cono(s, p, q, r0, r1, e=(1, 1, 1)):            # cápsula cónica, aplastable por ejes
        p, q, e = np.array(p, V), np.array(q, V), np.array(e, V); P, Q = p / e, q / e; d = Q - P; L = float(d @ d); x, y, z = s.X / e[0] - P[0], s.Y / e[1] - P[1], s.Z / e[2] - P[2]
        t = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1); return (np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)) * float(e.min())
    def une(s, b, k=.12): h = np.clip(k - np.abs(s.d - b), 0, None) / k; s.d = np.minimum(s.d, b) - h * h * k * .25
    def quita(s, b, k=.08): h = np.clip(k - np.abs(s.d + b), 0, None) / k; s.d = np.maximum(s.d, -b) + h * h * k * .25
    def en(s, P, f=None): return map_coordinates(s.d if f is None else f, ((P - s.lo) / s.h).T, order=1, mode='nearest')
    def malla(s, caras):
        P, F, _, _ = marching_cubes(s.d, 0); P = P * s.h + s.lo; F = F[:, ::-1]
        if len(F) > caras: P, F = fs.simplify(P.astype(V), F.astype(np.int64), target_count=caras)
        P = np.asarray(P, V); F = np.asarray(F); e = s.h * .7; N = np.stack([s.en(P + np.eye(3, dtype=V)[i] * e) - s.en(P - np.eye(3, dtype=V)[i] * e) for i in range(3)], 1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        ao = np.ones(len(P)); 
        for L, w in ((.08, .5), (.2, .45), (.45, .4), (.9, .3)): ao -= w * np.clip(1 - s.en(P + N * L) / L, 0, 1) * .55
        return P, F, N, np.clip(ao, .12, 1)

def gira(P, piv, ang):  # alrededor de X
    c, s = np.cos(ang), np.sin(ang); Q = P - piv; return np.stack([Q[:, 0], Q[:, 1] * c - Q[:, 2] * s, Q[:, 1] * s + Q[:, 2] * c], 1) + piv
def cuerno(p, q, r, curva=(0, 0, 0), seg=9, tr=6, punta=.04):   # diente, garra o púa curva
    p, q, k = map(lambda v: np.array(v, float), (p, q, curva)); t = np.linspace(0, 1, tr + 1); C = p + (q - p) * t[:, None] + k * (t * (1 - t) * 4)[:, None]; T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    u = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); R = r * np.sqrt(np.clip(1 - t, 0, 1)) * (1 - .25 * t) + r * punta; P = []; N = []
    for i in range(tr + 1):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u)
        for j in range(seg): n = np.cos(j / seg * 2 * np.pi) * u + np.sin(j / seg * 2 * np.pi) * w; P.append(C[i] + n * R[i]); N.append(n)
    P.append(C[-1]); N.append(T[-1]); F = []
    for i in range(tr):
        for j in range(seg): b, c = i * seg + j, i * seg + (j + 1) % seg; F += [[b, c, b + seg], [c, c + seg, b + seg]]
    for j in range(seg): F.append([tr * seg + j, tr * seg + (j + 1) % seg, len(P) - 1])
    P, F = np.array(P), np.array(F); e = P[F]; vol = np.einsum('ij,ij->', e[:, 0] - P.mean(0), np.cross(e[:, 1] - P.mean(0), e[:, 2] - P.mean(0))); return P, (F if vol > 0 else F[:, ::-1]), np.array(N)
def color(n, zona, ao=1., vientre=0.): c = np.zeros((n, 4)); c[:, 0] = np.asarray(zona) * 16; c[:, 1] = np.clip(np.asarray(ao), 0, 1) * 255; c[:, 2] = np.clip(np.asarray(vientre), 0, 1) * 255; c[:, 3] = 255; return c
def suma(L):
    P, N, C, F, o = [], [], [], [], 0
    for p, f, n, c in L: P.append(p); N.append(n); C.append(c); F.append(f + o); o += len(p)
    return dict(position=np.concatenate(P), normal=np.concatenate(N), color=np.concatenate(C).astype(np.uint8), index=np.concatenate(F).astype(np.uint32))
sm = lambda x, p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((x - p) / (q - p), 0, 1))

# ---------- cuerpo ----------
B = Campo((-2.75, -5.3, -3.1), (2.75, 5.5, 3.3), a.vox)
for c, r, k in [((0, 0, 0), (.95, 1.0, .9), .1), ((0, 1.05, .12), (1.12, 1.1, 1.0), .5), ((0, 2.15, .12), (1.32, 1.05, 1.02), .5), ((0, 2.9, .12), (1.0, .7, .8), .4)]: B.une(B.elip(c, r), k)
B.une(B.cono((0, 0, 0), (0, -2.6, -.25), .92, .5), .4); B.une(B.cono((0, -2.6, -.25), (0, -4.5, -.1), .5, .2, (1, 1, 1.1)), .3)     # cola
B.une(np.maximum(B.cono((0, -4.0, -.15), (0, -5.05, -1.3), .3, .05, (.35, 1, 1)), -9), .15); B.une(B.cono((0, -4.1, 0), (0, -4.95, 1.0), .28, .05, (.35, 1, 1)), .15)
for s in (-1, 1):                                       # hombros, pecho, brazos agarrando la roca
    B.une(B.elip((s * 1.22, 2.55, .12), (.62, .62, .6)), .35); B.une(B.elip((s * .52, 2.2, .86), (.62, .5, .34)), .25)
    E1, W = (s * 1.98, 1.62, .78), (s * 1.55, 1.12, 1.92); B.une(B.cono((s * 1.35, 2.5, .15), E1, .47, .36), .22); B.une(B.elip((s * 1.72, 2.12, .55), (.42, .5, .42)), .2); B.une(B.cono(E1, W, .38, .24), .15); B.une(B.elip((s * 1.86, 1.5, 1.15), (.34, .36, .46)), .2)
    B.une(B.elip((W[0], W[1] - .04, W[2] + .16), (.36, .2, .34)), .12)
    for i, (dx, l) in enumerate(((-.30, .40), (-.10, .52), (.11, .52), (.31, .42))): b = np.array([W[0] + dx, W[1] + .0, W[2] + .34]); m = b + [dx * .25, .06, l * .55]; q = m + [dx * .1, -.2, l * .42]; B.une(B.cono(b, m, .13, .115), .06); B.une(B.cono(m, q, .115, .085), .04)
    B.une(B.cono((W[0] - s * .3, W[1], W[2] + .05), (W[0] - s * .52, W[1] - .1, W[2] + .36), .13, .09), .06)
# cuello y cabeza
B.une(B.cono((0, 2.85, .1), (0, 3.65, .38), .86, .76), .3); B.une(B.elip((0, 4.0, .72), (.82, .60, .86)), .3)
B.une(B.cono((0, 4.02, 1.0), (0, 3.93, 2.62), .70, .27, (1, .74, 1)), .22); B.une(B.elip((0, 4.0, 2.72), (.27, .17, .34)), .14)      # morro
for s in (-1, 1):
    B.une(B.cono((s * .42, 4.36, .55), (s * .47, 4.33, 1.42), .17, .13), .12); B.une(B.cono((s * .2, 4.2, 1.6), (s * .13, 4.1, 2.5), .13, .08), .14)   # cejas y caña
    B.une(B.elip((s * .62, 3.78, .75), (.26, .36, .5)), .18)                                                    # carrillo
    B.une(B.cono((s * .57, 3.78, 1.0), (s * .24, 3.76, 2.48), .14, .10), .1)                                     # labio de arriba
B.quita(B.cono((0, 3.36, .5), (0, 3.52, 2.9), .52, .26, (1, .62, 1)), .06); B.quita(B.elip((0, 3.55, .9), (.42, .2, .55)), .1)      # paladar y garganta
for s in (-1, 1):
    B.quita(B.elip((s * .66, 4.17, 1.3), (.15, .12, .18)), .06); B.quita(B.elip((s * .15, 4.04, 2.92), (.05, .035, .08)), .03)   # cuencas y narices
    for i in range(5): B.quita(B.elip((s * (.88 - i * .012), 3.42 - i * .06, .52 - i * .17), (.16, .30, .035)), .04)            # branquias
for x, y, r in ((0, 3.2, .35), (0, 1.7, .28), (0, 1.25, .25), (0, .8, .25)): B.quita(B.elip((x, y, 1.2), (.05, .25, .08)), .1)
# aleta dorsal y púas de roca
def aleta(C, base, alto, largo, atras, g=.17):
    X, Y, Z = C.X, (C.Y - base[1]) / alto, (C.Z - base[2]); y = np.clip(Y, 0, 1); fr = largo * .5 * (1 - y) ** .72 - atras * y ** 1.25; bk = -largo * .5 * (1 - y) ** 1.9 - atras * y ** .9 * .86; mid, half = (fr + bk) / 2, np.maximum((fr - bk) / 2, .02)
    e = np.maximum(np.abs(Z - mid) - half, (np.abs(Y - .5) - .5) * alto); w = g * (1 - y * .72) * np.sqrt(np.clip(1 - ((Z - mid) / half) ** 2, 0, 1)); return np.maximum(e * .8, np.abs(X) - w - .012)
B.une(aleta(B, (0, 2.75, -.72), 2.35, 1.75, .95), .12)
# rugosidad de la piel: bultos grandes que el sombreador remata con escamas
r3 = lambda s, k: gaussian_filter(rng.standard_normal(B.n).astype(V), s) * k
nz = r3(.16 / a.vox, 1); nz /= nz.std(); n2 = r3(.06 / a.vox, 1); n2 /= n2.std(); B.d += -.022 * nz - .009 * np.abs(n2)
P, F, N, ao = B.malla(26000)
fr = N[:, 2]; vi = sm(fr, .1, .75) * sm(-np.abs(P[:, 0]), -1.0, -.45) * (P[:, 1] < 3.55) * sm(P[:, 1], -4.8, -3.5) + sm(-N[:, 1], .1, .6) * (P[:, 1] > 3.4) * sm(P[:, 2], .4, .9); vi = vi * (P[:, 2] > -.55)
boca = (np.abs(P[:, 0]) < .575 - np.clip(P[:, 2] - 1, 0, 9) * .215) & (P[:, 2] < 2.62) & (P[:, 1] < 3.86) & (P[:, 1] > 3.2) & (P[:, 2] > .55) & (N[:, 1] < -.35); zona = np.where(boca, 1, 0)
en_al = (np.abs(P[:, 0]) < .24) & (P[:, 2] < -.72) & (P[:, 1] > 2.9); zona = np.where(en_al, 5, zona)
L = [(P, F, N, color(len(P), zona, ao, vi))]
def dientes(lado, y, zs, ancho, largo, abajo, incl):    # fila que sigue la mandíbula
    o = []
    for i, z in enumerate(zs):
        x = ancho(z); l = largo * (.62 + .6 * rng.random()) * (1.25 if i % 4 == 1 else 1); r = l * .26; p = np.array([lado * x, y(z), z]); q = p + np.array([lado * l * .10, -l if abajo else l, l * incl]); g = cuerno(p, q, r, (0, 0, .04), 8, 4, .03); o.append((*g, color(len(g[0]), 2, np.repeat(np.r_[.45, .75, 1, 1, 1], 8).tolist() + [1])))
    return o
for s in (-1, 1): L += dientes(s, lambda z: 3.75 + .02 * (z - 1), np.linspace(1.0, 2.5, 13), lambda z: .56 - (z - 1.0) * .21, .27, True, .12); L += dientes(s, lambda z: 3.78, np.linspace(1.2, 2.3, 8), lambda z: .42 - (z - 1.2) * .17, .17, True, -.1)
L += dientes(1, lambda z: 3.77, [2.62, 2.66], lambda z: (z - 2.64) * 5, .3, True, .1)
for s in (-1, 1):                                       # ojos y garras
    from math import pi
    u, v = np.meshgrid(np.linspace(0, 2 * pi, 17), np.linspace(0, pi, 10)); n = np.stack([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)], -1).reshape(-1, 3); f = np.array([[i * 17 + j, i * 17 + j + 1, i * 17 + j + 17] for i in range(9) for j in range(16)] + [[i * 17 + j + 1, i * 17 + j + 18, i * 17 + j + 17] for i in range(9) for j in range(16)]); L.append((n * .115 + [s * .60, 4.165, 1.31], f, n, color(len(n), 4)))
    W = (s * 1.55, 1.12, 1.92)
    for dx, l in ((-.30, .40), (-.10, .52), (.11, .52), (.31, .42)): b = np.array([W[0] + dx * 1.35, W[1] - .12, W[2] + .34 + l * .93]); g = cuerno(b, b + [dx * .1, -.2, .24], .08, (0, .07, .02)); L.append((*g, color(len(g[0]), 3)))
    b = np.array([W[0] - s * .52, W[1] - .1, W[2] + .36]); g = cuerno(b, b + [-s * .05, -.16, .2], .075, (0, .05, .02)); L.append((*g, color(len(g[0]), 3)))
for i in range(34):                                     # crin de púas de piedra, de la frente a la espalda
    t = i / 33; z = .95 - 1.62 * t + .1 * rng.standard_normal(); y = 4.52 - .06 * t if t < .4 else 4.5 - (t - .4) * 1.9; x = rng.uniform(-.34, .34) * (1 + t * .8); l = .26 + .34 * rng.random(); p = np.array([x, y - .16 - abs(x) * .25, z]); g = cuerno(p, p + [x * .5, l * (1 - .5 * t), -l * (.55 + .8 * t)], .085 + .05 * rng.random(), (0, .06, 0), 6, 4, .05); L.append((*g, color(len(g[0]), 5, np.repeat([.45, .7, .9, 1, 1], 6).tolist() + [1])))
for s in (-1, 1):
    for i in range(12): t = rng.random(); p = np.array([s * (1.0 + .55 * t), 3.0 - .5 * t + .05, -.15 - .3 * rng.random()]); l = .18 + .25 * rng.random(); g = cuerno(p, p + [s * l * .5, l * .8, -l * .6], .09, (0, .04, 0), 6, 4, .05); L.append((*g, color(len(g[0]), 5)))
cuerpo = suma(L)

# ---------- mandíbula de abajo (se esculpe cerrada y la abre el sombreador) ----------
M = Campo((-1, 2.7, .1), (1, 3.95, 2.9), a.vox * .8)
M.d = M.cono((0, 3.50, .62), (0, 3.44, 2.42), .56, .24, (1, .5, 1)); 
for s in (-1, 1): M.une(M.cono((s * .54, 3.6, .7), (s * .22, 3.56, 2.35), .12, .085), .1)
M.quita(M.cono((0, 3.72, .7), (0, 3.66, 2.3), .44, .17, (1, .5, 1)), .06); M.une(M.cono((0, 3.5, .8), (0, 3.60, 1.95), .22, .15, (1.2, .5, 1)), .05); M.d -= .006 * np.abs(gaussian_filter(rng.standard_normal(M.n).astype(V), 3) * 12)
P, F, N, ao = M.malla(6000); dentro = (N[:, 1] > .2) & (np.abs(P[:, 0]) < .5 - (P[:, 2] - .7) * .16); L = [(P, F, N, color(len(P), np.where(dentro, 1, 0), ao, sm(-N[:, 1], -.2, .5)))]
for s in (-1, 1): L += dientes(s, lambda z: 3.6, np.linspace(.98, 2.36, 13), lambda z: .52 - (z - .98) * .2, .24, False, .1)
L += dientes(1, lambda z: 3.58, [2.44, 2.5], lambda z: (z - 2.47) * 4, .26, False, .1); mand = suma(L)

# ---------- la aleta que surca el césped ----------
Q = Campo((-.6, -1.0, -2.3), (.6, 2.6, 1.9), a.vox)
Q.d = aleta(Q, (0, 0, 0), 2.1, 2.3, 1.0, .19); Q.une(Q.cono((0, -.55, 1.5), (0, -.5, -1.6), .5, .35, (1, .8, 1)), .3)
for y, z, r in ((1.55, -1.32, .13), (.95, -1.1, .17), (.5, -1.12, .12)): Q.quita(Q.elip((0, y, z), (.5, r, r * 1.2)), .03)      # mordiscos en el borde
nz = gaussian_filter(rng.standard_normal(Q.n).astype(V), .1 / a.vox); Q.d -= .012 * nz / nz.std(); P, F, N, ao = Q.malla(5000); ale = suma([(P, F, N, color(len(P), 5, ao, 0))])

out = os.path.join(os.path.dirname(__file__), '../assets/memes-tiburon.pack'); write_pack(out, dict(cuerpo=cuerpo, mandibula=mand, aleta=ale), extras=dict(piv=PIV.tolist()))
print({k: (len(m['position']), len(m['index']) // (3 if m['index'].ndim == 1 else 1)) for k, m in dict(cuerpo=cuerpo, mandibula=mand, aleta=ale).items()}, os.path.getsize(out) // 1024, 'KB')
