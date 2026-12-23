#!/usr/bin/env python3
"""El eco del valle, calculado con su forma: se lanzan rayos desde donde está el dragón, rebotan en la roca, el agua y el prado, y se apunta cuándo, desde dónde y con cuánta fuerza vuelven a la cámara.
  python3 eco.py [--valle /mnt/project-files/lerelio-trailer/valle] [--rayos 400000]      escribe assets/eco-ns.mp3 y assets/eco-eo.mp3 (norte y sur, este y oeste)
Tres bandas (graves, medios, agudos), cada una con lo que absorben la roca y el aire. Lo directo no entra: eso lo pone el motor."""
import argparse, json, os, subprocess
import numpy as np, soundfile as sf
from numba import njit, prange
from scipy import signal
ap = argparse.ArgumentParser(); ap.add_argument('--valle', default='/mnt/project-files/lerelio-trailer/valle'); ap.add_argument('--rayos', type=int, default=400000); A = ap.parse_args()
J = json.load(open(f'{A.valle}/valle.json')); N = J['n']; X0, Z0, X1, Z1 = J['caja']; CEL = (X1 - X0) / N; H = np.fromfile(f'{A.valle}/relieve.bin', np.float32).reshape(N, N)
# relieve.bin es roca desnuda: el agua del lago la tapa
H = np.maximum(H, J['lago']); C = 343.; DUR = 3.6; DT = .002; NT = int(DUR / DT)
ABS = np.array([.10, .16, .30]); AIRE = np.array([.0006, .0045, .024]) / 4.343      # por rebote y por metro (de dB a potencia)

@njit(fastmath=True, inline='always')
def alt(x, z):
    u = (x - X0) / CEL - .5; v = (z - Z0) / CEL - .5; u = min(max(u, 0.), N - 1.001); v = min(max(v, 0.), N - 1.001); i = int(v); j = int(u); u -= j; v -= i
    return (H[i, j] * (1 - u) + H[i, j + 1] * u) * (1 - v) + (H[i + 1, j] * (1 - u) + H[i + 1, j + 1] * u) * v
@njit(fastmath=True)
def choca(x, y, z, a, b, c, tope):
    """distancia hasta el suelo, o -1 si se va al cielo"""
    t = .6; s = .5
    while t < tope:
        px, py, pz = x + a * t, y + b * t, z + c * t
        if px < X0 or px > X1 or pz < Z0 or pz > Z1 or py > 420: return -1.
        h = py - alt(px, pz)
        if h < 0:
            lo, hi = t - s, t
            for _ in range(7):
                m = (lo + hi) / 2
                if y + b * m - alt(x + a * m, z + c * m) < 0: hi = m
                else: lo = m
            return hi
        s = min(4., max(.5, h * .25)); t += s
    return -1.
@njit(fastmath=True, parallel=True)
def rayos(n, S, L, hilos):
    y = np.zeros((hilos, 4, 3, NT))
    for w in prange(hilos):
        np.random.seed(w + 1)
        for _ in range(n // hilos):
            k = np.random.randint(len(S)); x, yy, z = S[k]; lx, ly, lz = L[k]; b = np.random.uniform(-1, 1); f = np.random.uniform(0, 2 * np.pi); r = np.sqrt(1 - b * b); a = r * np.cos(f); c = r * np.sin(f); rec = 0.; e = np.ones(3)
            for reb in range(24):
                t = choca(x, yy, z, a, b, c, 1500.)
                if t < 0: break
                x += a * t; yy += b * t; z += c * t; rec += t; d = 1.2; nx = alt(x - d, z) - alt(x + d, z); nz = alt(x, z - d) - alt(x, z + d); ny = 2 * d; q = np.sqrt(nx * nx + ny * ny + nz * nz); nx /= q; ny /= q; nz /= q
                x += nx * .4; yy += ny * .4; z += nz * .4; e *= 1 - ABS
                vx, vy, vz = lx - x, ly - yy, lz - z; D = np.sqrt(vx * vx + vy * vy + vz * vz); vx /= D; vy /= D; vz /= D; co = vx * nx + vy * ny + vz * nz
                i = int((rec + D) / C / DT)
                if i >= NT: break
                if co > 0 and D > 3 and choca(x, yy, z, vx, vy, vz, D - 1.) < 0:
                    p = co / (np.pi * D * D); ux, uz = -vx, -vz; g = (max(0., -uz), max(0., ux), max(0., uz), max(0., -ux)); s = g[0] + g[1] + g[2] + g[3] + 1e-6
                    for m in range(4):
                        for h in range(3): y[w, m, h, i] += e[h] * np.exp(-AIRE[h] * (rec + D)) * p * g[m] / s
                # la mitad rebota como en un espejo rugoso, la otra mitad en cualquier dirección
                b2 = np.random.uniform(-1, 1); f = np.random.uniform(0, 2 * np.pi); r = np.sqrt(1 - b2 * b2); ra, rb, rc = nx + r * np.cos(f), ny + b2, nz + r * np.sin(f)
                if np.random.random() < .5: o = 2 * (a * nx + b * ny + c * nz); ra, rb, rc = a - o * nx + .25 * ra, b - o * ny + .25 * rb, c - o * nz + .25 * rc
                q = np.sqrt(ra * ra + rb * rb + rc * rc) + 1e-9; a, b, c = ra / q, rb / q, rc / q
    return y.sum(0) / n
aqui = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(f'{aqui}/../assets/rutas.json')); j = [int(x * R['fps']) for x in (3.6, 4.4, 5.2, 6., 6.8, 7.6, 8.4)]
S = np.array([R['sitios']['cuerpo'][i] for i in j]); L = np.array([R['camara']['pos'][i] for i in j]); E = rayos(A.rayos, S, L, 32)
# de energía a sonido: ruido con esa envolvente en cada banda. Un rayo lleva 1/n de lo que sale en todas direcciones; a 1 m lo directo sería 1/(4π)
SR = 48000; r = np.random.default_rng(8); n = int(DUR * SR); tt = np.arange(n) / SR; cortes = [(40, 500), (500, 3000), (3000, 15000)]; Y = []
for m in range(4):
    y = np.zeros(n)
    for h, (a, b) in enumerate(cortes):
        w = signal.sosfiltfilt(signal.butter(2, [a, b], 'band', fs=SR, output='sos'), r.standard_normal(n)); w /= w.std(); y += w * np.sqrt(np.repeat(E[m, h], int(DT * SR))[:n] * 4 * np.pi / (DT * SR)) * np.sqrt((b - a) / 15000)
    y *= np.clip((DUR - tt) / .4, 0, 1); Y.append(y)
Y = np.array(Y); e = (Y ** 2).sum(0); c = 10 * np.log10(np.cumsum(e[::-1])[::-1] / e.sum() + 1e-12); f = lambda x: float(np.argmax(c < x) / SR); en = 10 * np.log10(e.sum()); Y *= 10 ** (-en / 20)
print('primer rebote %.3f s · baja 5 dB en %.2f s, 35 dB en %.2f s · RT60 ≈ %.2f s · eco frente a lo directo a 1 m: %.1f dB (se guarda a 0)' % (np.argmax(e > e.max() * 1e-3) / SR, f(-5), f(-35), 2 * (f(-35) - f(-5)), en), 'por lado N E S O', (10 * np.log10((Y ** 2).sum(1))).round(1))
pk = np.abs(Y).max(); print('pico', pk); k = min(1, .9 / pk)
for a, i in (('ns', (0, 2)), ('eo', (1, 3))):
    sf.write('/tmp/eco.wav', Y[list(i)].T * k, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/eco.wav', '-c:a', 'libmp3lame', '-b:a', '128k', f'{aqui}/../assets/eco-{a}.mp3'], check=True)
