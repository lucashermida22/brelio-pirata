"""La moto de Álvaro: deportiva esculpida con distancias (SDF), con las ruedas aparte para que giren.
  ~/venv/bin/python tools/memes_moto.py [--vox .011]
Metros, Y arriba, mirando a +Z, suelo en Y=0, ejes en Z=±.70 a .31 de altura. Mallas: moto y rueda (centrada en su eje, X).
Color de vértice: R = zona (0 pintura, 1 plástico negro, 2 metal, 3 cristal, 4 faro, 5 piloto, 6 asiento, 7 neumático) × 16 · G = oclusión · A = 255
"""
import os, sys, argparse, numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
import fast_simplification as fs
sys.path.insert(0, os.path.dirname(__file__)); from pack import write_pack
A = argparse.ArgumentParser(); A.add_argument('--vox', type=float, default=.011); a = A.parse_args(); V = np.float32
smin = lambda p, q, k: np.minimum(p, q) - np.clip(k - np.abs(p - q), 0, None) ** 2 / (4 * k)
smax = lambda p, q, k: -smin(-p, -q, k)
class Campo:
    def __init__(s, lo, hi, h):
        s.lo = np.array(lo, V); s.h = h; s.n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1; ax = [s.lo[i] + np.arange(s.n[i], dtype=V) * h for i in range(3)]; s.x, s.y, s.z = ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]; s.ax = np.abs(s.x); s.c = {}
    def pon(s, zona, d, k=.03): d = np.broadcast_to(d, s.n).astype(V); s.c[zona] = smin(s.c[zona], d, k) if zona in s.c else d
    def quita(s, zona, d, k=.02): s.c[zona] = smax(s.c[zona], -d, k)
    def elip(s, c, r, sim=True): X = (s.ax if sim else s.x) - c[0]; k = np.sqrt((X / r[0]) ** 2 + ((s.y - c[1]) / r[1]) ** 2 + ((s.z - c[2]) / r[2]) ** 2); return (k - 1) * min(r)
    def cono(s, p, q, r0, r1, sim=True, e=(1, 1, 1)):
        p, q, e = (np.array(v, V) for v in (p, q, e)); P, Q = p / e, q / e; d = Q - P; L = float(d @ d); x, y, z = (s.ax if sim else s.x) / e[0] - P[0], s.y / e[1] - P[1], s.z / e[2] - P[2]; t = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1); return (np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)) * float(e.min())
    def caja(s, c, b, r=.01, giro=0, sim=True): Y, Z = s.y - c[1], s.z - c[2]; C, S = np.cos(giro), np.sin(giro); Y, Z = Y * C - Z * S, Y * S + Z * C; X = (s.ax if sim else s.x) - c[0]; q = [np.abs(X) - b[0] + r, np.abs(Y) - b[1] + r, np.abs(Z) - b[2] + r]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - r
    def aro(s, c, R, ry, rx): d = np.hypot(s.y - c[0], s.z - c[1]) - R; return (np.sqrt((d / ry) ** 2 + (s.x / rx) ** 2) - 1) * min(rx, ry)
    def malla(s, caras):
        Z = list(s.c); D = np.min([s.c[z] for z in Z], 0); P, F, _, _ = marching_cubes(D, 0); P = (P * s.h + s.lo).astype(V); F = F[:, ::-1]
        if len(F) > caras: P, F = fs.simplify(P, F.astype(np.int64), target_count=caras)
        en = lambda f, Q: map_coordinates(f, ((Q - s.lo) / s.h).T, order=1, mode='nearest'); e = s.h * .8; I = np.eye(3, dtype=V); N = np.stack([en(D, P + I[i] * e) - en(D, P - I[i] * e) for i in range(3)], 1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        zona = np.array(Z)[np.argmin([en(s.c[z], P) for z in Z], 0)]; ao = np.ones(len(P))
        for L, w in ((.03, .5), (.08, .45), (.2, .35)): ao -= w * np.clip(1 - en(D, P + N * L) / L, 0, 1) * .6
        c = np.zeros((len(P), 4), np.uint8); c[:, 0] = zona * 16; c[:, 1] = np.clip(ao, .1, 1) * 255; c[:, 3] = 255; return dict(position=P, normal=N, color=c, index=np.asarray(F).astype(np.uint32))
B = Campo((-.44, .08, -1.12), (.44, 1.28, 1.02), a.vox)
# pintura: depósito, carenado, colín y guardabarros
B.pon(0, B.elip((0, .86, .12), (.165, .14, .27), False)); B.pon(0, B.elip((.07, .90, .02), (.10, .09, .18)), .05)
car = np.maximum(B.elip((0, .62, .34), (.235, .30, .42), False), -B.elip((0, .60, .30), (.205, .27, .40), False)); car = smax(car, -(B.y - (.36 + .25 * np.clip(.2 - B.z, 0, 1))), .02); car = smax(car, B.z - .60 - (B.y - .6) * .35, .02); car = smax(car, -B.elip((.2, .60, .12), (.14, .10, .16)), .02); B.pon(0, car, .02)
B.pon(0, B.cono((0, .90, .66), (0, .80, .80), .135, .085, False, (1.1, .8, 1)), .05); B.pon(0, B.cono((.10, .86, .58), (.05, .82, .80), .08, .05), .04); B.pon(0, B.cono((0, .88, -.52), (0, 1.02, -.92), .10, .045, False, (1.15, .55, 1)), .04)
B.pon(0, np.maximum(np.maximum(B.aro((.31, .70), .345, .02, .075), .30 - B.y), -(B.z - .42)), .01)
# cúpula, faros, piloto y asiento
B.pon(3, np.maximum(np.maximum(B.elip((0, .93, .60), (.145, .22, .22), False), -B.elip((0, .92, .59), (.135, .21, .21), False)), np.maximum(.95 - B.y, .50 - B.z)))
B.pon(4, B.elip((.062, .855, .835), (.05, .026, .035))); B.pon(5, B.elip((0, 1.0, -.955), (.06, .018, .03), False)); B.pon(6, B.elip((0, .895, -.27), (.14, .05, .23), False)); B.pon(6, B.elip((0, .985, -.60), (.10, .035, .15), False), .02)
# plástico: motor, basculante, radiador, puños, matrícula
B.pon(1, B.caja((0, .50, .06), (.15, .17, .20), .05, .15, False)); B.pon(1, B.cono((.10, .42, -.12), (.10, .31, -.70), .045, .03)); B.pon(1, B.caja((0, .50, .36), (.15, .15, .025), .01, -.2, False)); B.pon(1, B.cono((.27, .985, .43), (.36, .965, .39), .019, .019)); B.pon(1, B.cono((0, .86, -.80), (0, .62, -1.0), .02, .02, False)); B.pon(1, B.caja((0, .62, -1.0), (.085, .06, .008), .004, -.5, False)); B.pon(1, B.cono((.13, 1.02, .55), (.24, 1.08, .50), .008, .008)); B.pon(1, B.elip((.26, 1.09, .50), (.05, .03, .014)))
# metal: horquilla, manillar, chasis, escape, estriberas, eje
B.pon(2, B.cono((.10, .31, .70), (.10, .93, .47), .027, .024)); B.pon(2, B.cono((0, .985, .45), (.28, .985, .43), .013, .013)); B.pon(2, B.cono((.13, .80, .38), (.13, .52, -.18), .03, .035), .02); B.pon(2, B.cono((0, .31, .70), (.12, .31, .70), .022, .022)); B.pon(2, B.cono((0, .31, -.70), (.13, .31, -.70), .022, .022)); B.pon(2, B.cono((.13, .37, -.22), (.25, .37, -.22), .013, .013))
B.pon(2, B.cono((.12, .28, .25), (.13, .24, -.15), .028, .03, False), .03); B.pon(2, B.cono((.13, .24, -.15), (.20, .40, -.55), .03, .05, False), .03); B.pon(2, B.cono((.20, .40, -.55), (.22, .52, -.90), .056, .06, False), .03); B.quita(2, B.cono((.22, .52, -.88), (.225, .56, -1.0), .046, .046, False), .005)
moto = B.malla(20000)
R = Campo((-.11, -.33, -.33), (.11, .33, .33), a.vox * .72); r = np.hypot(R.y, R.z); an = np.arctan2(R.z, R.y)
R.pon(7, R.aro((0, 0), .255, .055, .075)); R.quita(7, np.maximum(np.abs(r - .312) - .012, np.abs(np.sin(an * 14 + R.x * 26)) * .03 - .006), .004)
R.pon(2, np.maximum(np.abs(r - .205) - .012, np.abs(R.x) - .055), .01); R.pon(2, np.maximum(r - .045, np.abs(R.x) - .06), .02)
for k in range(5):
    t = k / 5 * 2 * np.pi; u, w = R.y * np.cos(t) + R.z * np.sin(t), -R.y * np.sin(t) + R.z * np.cos(t); R.pon(2, np.maximum(np.maximum(np.abs(np.abs(w) - .022 - u * .07) - .009, np.abs(R.x) - .028), np.maximum(-u, u - .205)), .012)
R.pon(1, np.maximum(np.abs(np.abs(R.x) - .068) - .004, np.maximum(r - .155, .095 - r) + .012 * (np.sin(an * 9) > .85)))
rueda = R.malla(6500); out = os.path.join(os.path.dirname(__file__), '../assets/memes-moto.pack'); write_pack(out, dict(moto=moto, rueda=rueda)); print({k: (len(m['position']), len(m['index'])) for k, m in dict(moto=moto, rueda=rueda).items()}, os.path.getsize(out) // 1024, 'KB')
