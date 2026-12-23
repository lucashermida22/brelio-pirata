#!/usr/bin/env python3
"""Cuece el valle del tráiler: relieve con estratos y erosión de agua, lago, cascadas, prado y saliente.
  python3 valle.py SALIDA [--n 2048]
Metros, Y arriba. Caja 1200 x 1200 m centrada en (0, -250): la cámara mira hacia -Z y la cascada grande cierra el fondo.
"""
import sys, json, os, numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt, map_coordinates
OUT = sys.argv[1]; N = int(sys.argv[sys.argv.index('--n') + 1]) if '--n' in sys.argv else 2048
L = 1200.; X0, Z0 = -600., -850.; rng = np.random.default_rng(11)

def malla(n): x = X0 + (np.arange(n) + .5) * L / n; z = Z0 + (np.arange(n) + .5) * L / n; return np.meshgrid(x, z)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
class Ruido:
    def __init__(s, sem): r = np.random.default_rng(sem); s.p = r.permutation(512); a = r.random(512) * 2 * np.pi; s.g = np.stack([np.cos(a), np.sin(a)], 1)
    def __call__(s, x, y):
        xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
        def e(i, j): h = s.p[(s.p[(xi + i) % 512] + yi + j) % 512]; g = s.g[h]; return g[..., 0] * (fx - i) + g[..., 1] * (fy - j)
        u = fx ** 3 * (fx * (fx * 6 - 15) + 10); v = fy ** 3 * (fy * (fy * 6 - 15) + 10)
        return 1.5 * ((e(0, 0) * (1 - u) + e(1, 0) * u) * (1 - v) + (e(0, 1) * (1 - u) + e(1, 1) * u) * v)
def fbm(r, x, y, o=6, g=.5): s = 0; a = 1; f = 1
def fbm(r, x, y, o=6, g=.5):
    s, a, f = 0, 1, 1
    for i in range(o): s = s + a * r(x * f + i * 17.3, y * f - i * 9.1); a *= g; f *= 2.03
    return s
def cresta(r, x, y, o=6, g=.5):
    s, a, f, w = 0, 1, 1, 1
    for i in range(o): n = 1 - np.abs(r(x * f + i * 31.7, y * f + i * 11.9)); n = n * n * w; s = s + a * n; w = np.clip(n * 1.6, 0, 1); a *= g; f *= 2.07
    return s

AZ, EL = np.radians(-66.), np.radians(23.); SOL = np.array([np.sin(AZ) * np.cos(EL), np.sin(EL), -np.cos(AZ) * np.cos(EL)]); SH = np.cos(EL)      # hacia el sol
# cascadas: borde (x, z), hacia dónde cae, ancho, y a qué altura nace
LAGO = 0.
CAS = [dict(nombre='grande', x=-18., z=-430., dx=.05, dz=1., ancho=26., y=182.),
       dict(nombre='izquierda', x=-172., z=-262., dx=.92, dz=.40, ancho=9., y=128.),
       dict(nombre='izquierda fina', x=-196., z=-150., dx=.98, dz=.2, ancho=4., y=96.),
       dict(nombre='derecha', x=168., z=-322., dx=-.86, dz=.52, ancho=11., y=146.),
       dict(nombre='derecha fina', x=206., z=-196., dx=-.98, dz=.18, ancho=4.5, y=104.)]
PRADO = dict(x=112., z=-66., ax=44., az=30., y=2.2); SALIENTE = dict(x=-96., z=64., dx=.55, dz=-.835, ancho=15., largo=30., y=58.)

def base(n):
    X, Z = malla(n); r1, r2, r3, r4 = Ruido(1), Ruido(2), Ruido(3), Ruido(4)
    wx = X + 34 * fbm(r1, X / 210, Z / 210, 4) ; wz = Z + 34 * fbm(r2, X / 210 + 5, Z / 210 + 3, 4)
    # planta del valle: distancia al suelo del valle (anfiteatro alargado que se abre hacia la cámara)
    eje = 14 * np.sin(wz / 150.); media = 128 + 62 * smooth(-330, -120, wz) - 20 * smooth(-60, 160, wz) + 40 * smooth(150, 350, wz)
    fondo = -426 - 24 * np.abs((wx + 18) / 100.) ** 1.5
    d = np.maximum(np.abs(wx - eje) - media, (fondo - wz)); d = np.where((np.abs(wx - eje) > media) & (fondo > wz), np.hypot(np.abs(wx - eje) - media, fondo - wz), d)   # >0 dentro de la pared
    # contrafuertes: canales verticales que recortan la pared
    d = d + 15 * fbm(r3, X / 62, Z / 62, 5, .55) + 5 * cresta(r4, X / 30, Z / 30, 4) - 4
    alto = 176 + 46 * fbm(r4, X / 260, Z / 260, 3) + 20 * smooth(-100, -420, Z)
    # pared en tres escalones, con repisas
    p = .50 * smooth(0, 17, d) + .06 * smooth(14, 40, d) + .30 * smooth(33, 49, d) + .14 * smooth(56, 95, d)
    H = alto * p
    # sierras de detrás, con cresta afilada
    lejos = smooth(70, 330, d); H = H + lejos * (250 * cresta(r1, X / 330 + 2, Z / 330, 7, .5) - 105)
    # garganta por la que entra el sol de la tarde, de atrás a la izquierda
    s = (X + 10) * SOL[0] / SH + (Z + 335) * SOL[2] / SH; b = (X + 10) * SOL[2] / SH - (Z + 335) * SOL[0] / SH + 14 * fbm(r2, X / 90, Z / 90, 4)
    G = np.clip(s - 75, 0, None) * .29 + 5 + 16 * fbm(r3, X / 110 + 9, Z / 110, 6) + 20 * smooth(30, 95, np.abs(b)) ; k = smooth(128, 74, np.abs(b)) * smooth(40, 110, s); H = H * (1 - k) + np.minimum(H, G) * k
    # dos collados estrechos para que un haz llegue al prado y otro al saliente
    for x, y, z, w, s0 in ((PRADO['x'], PRADO['y'], PRADO['z'], 24., 120.), (SALIENTE['x'] + 6, SALIENTE['y'], SALIENTE['z'] - 6, 13., 24.)):
        s = (X - x) * SOL[0] / SH + (Z - z) * SOL[2] / SH; b = (X - x) * SOL[2] / SH - (Z - z) * SOL[0] / SH; T = y + s * SOL[1] / SH - 9 + 7 * fbm(r3, X / 45 + 3, Z / 45, 4) + 26 * np.clip(np.abs(b) / w - .8, 0, None) ** 1.5; k = smooth(s0, s0 + 16, s) * smooth(w * 3.2, w * 2.2, np.abs(b)); H = H * (1 - k) + np.minimum(H, T) * k
    # suelo del valle: pedrera al pie, orillas y cubeta del lago
    dentro = np.clip(-d, 0, None); pie = 21 * np.exp(-dentro / 15) * (.75 + .5 * fbm(r2, X / 40, Z / 40, 4))
    suelo = pie + 2.6 + 2.2 * fbm(r3, X / 55, Z / 55, 5) - 13.5 * smooth(18, 62, dentro + 14 * fbm(r1, X / 80, Z / 80, 3)) * smooth(170, 60, Z)
    H = np.where(d > 0, np.maximum(H + pie * np.exp(-d / 6), suelo), suelo)
    return X, Z, H, d

@njit(parallel=False, cache=True, fastmath=True)
def erosiona(H, gotas, sem, inercia, cap, dep, ero, evap, radio, pasos, cel):
    np.random.seed(sem); n = H.shape[0]; R = radio; k = np.zeros((2 * R + 1, 2 * R + 1)); s = 0.
    for i in range(-R, R + 1):
        for j in range(-R, R + 1): w = max(0., R - np.sqrt(i * i + j * j)); k[i + R, j + R] = w; s += w
    k /= s; F = np.zeros_like(H)
    for g in range(gotas):
        x = np.random.random() * (n - 3) + 1; y = np.random.random() * (n - 3) + 1; dx = dy = 0.; v = 1.; agua = 1.; sed = 0.
        for _ in range(pasos):
            i = int(y); j = int(x); u = x - j; w = y - i; a = H[i, j]; b = H[i, j + 1]; c = H[i + 1, j]; d = H[i + 1, j + 1]
            gx = (b - a) * (1 - w) + (d - c) * w; gy = (c - a) * (1 - u) + (d - b) * u; h = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w
            dx = dx * inercia - gx * (1 - inercia); dy = dy * inercia - gy * (1 - inercia); l = np.sqrt(dx * dx + dy * dy)
            if l < 1e-9: break
            dx /= l; dy /= l; nx = x + dx; ny = y + dy
            if nx < 1 or ny < 1 or nx >= n - 2 or ny >= n - 2: break
            i2 = int(ny); j2 = int(nx); u2 = nx - j2; w2 = ny - i2; h2 = H[i2, j2] * (1 - u2) * (1 - w2) + H[i2, j2 + 1] * u2 * (1 - w2) + H[i2 + 1, j2] * (1 - u2) * w2 + H[i2 + 1, j2 + 1] * u2 * w2; dh = h2 - h
            F[i, j] += agua; C = max(-dh / cel, .01) * v * agua * cap
            if sed > C or dh > 0:
                q = min(dh, sed) if dh > 0 else (sed - C) * dep; sed -= q; H[i, j] += q * (1 - u) * (1 - w); H[i, j + 1] += q * u * (1 - w); H[i + 1, j] += q * (1 - u) * w; H[i + 1, j + 1] += q * u * w
            else:
                q = min((C - sed) * ero, -dh)
                for m in range(-R, R + 1):
                    for o in range(-R, R + 1):
                        if 0 <= i + m < n and 0 <= j + o < n: H[i + m, j + o] -= q * k[m + R, o + R]
                sed += q
            v = np.sqrt(max(v * v - dh * 9.8 / 10, .01)); v = min(v, 6.); agua *= 1 - evap; x = nx; y = ny
            if h2 < -1.5: break
    return F

@njit(parallel=True, cache=True, fastmath=True)
def cielo(H, cel, dirs, pasos):
    """Parte del cielo que ve cada punto, buscando el horizonte en varias direcciones."""
    n = H.shape[0]; O = np.zeros((n, n), np.float32)
    for i in prange(n):
        for j in range(n):
            s = 0.
            for a in range(dirs):
                t = 2 * np.pi * (a + .5 * ((i * 7 + j * 3) % 5) / 5) / dirs; c = np.cos(t); q = np.sin(t); m = 0.; r = 1.5
                for _ in range(pasos):
                    y = int(i + q * r); x = int(j + c * r)
                    if x < 0 or y < 0 or x >= n or y >= n: break
                    m = max(m, (H[y, x] - H[i, j]) / (r * cel)); r *= 1.32
                s += 1 / (1 + m * m)
            O[i, j] = s / dirs
    return O

def estratos(H, X, Z, r, k=1.):
    """Bancos de roca: aplana y recorta por alturas, solo donde hay pendiente."""
    cel = X[0, 1] - X[0, 0]; gy, gx = np.gradient(gaussian_filter(H, 2), cel); p = smooth(.7, 1.8, np.hypot(gx, gy)); y = H + 9 * fbm(r, X / 120, Z / 120, 4) + .10 * X - .05 * Z
    for paso, f in ((14., .50), (4.7, .42)): q = y / paso; i = np.floor(q); t = q - i; t2 = smooth(.12, .88, t); H = H + k * f * p * paso * (t2 - t); y = y + k * f * p * paso * (t2 - t)
    return H

if __name__ == '__main__':
    n0 = N // 2; X, Z, H, d = base(n0); cel = L / n0; print('base', H.min(), H.max(), flush=True)
    H = estratos(H, X, Z, Ruido(9)); H = H.astype(np.float64); F = erosiona(H, 260000, 3, .06, 3.2, .28, .30, .014, 3, 90, cel); print('erosión 1', flush=True)
    H = zoom(H, 2, order=3, mode='nearest', grid_mode=True); F = zoom(F, 2, order=1, mode='nearest', grid_mode=True); X, Z = malla(N); cel = L / N; r = Ruido(21); gy, gx = np.gradient(gaussian_filter(H, 3), cel); pen = np.hypot(gx, gy); roca = smooth(.55, 1.4, pen)
    H += roca * (3.4 * (cresta(r, X / 21, Z / 21, 5, .52) - .9) + .9 * fbm(Ruido(22), X / 5, Z / 5, 3)) + (1 - roca) * .35 * fbm(Ruido(23), X / 9, Z / 9, 4); H = estratos(H, X, Z, Ruido(9), .55)
    H = H.astype(np.float64); F2 = erosiona(H, 420000, 5, .05, 2.4, .30, .26, .02, 2, 70, cel); F = F + F2; print('erosión 2', flush=True)
    H = np.maximum(H, gaussian_filter(H, 4) - 5); H = np.maximum(H, -14.)
    # cauces y pozas de las cascadas: el agua llega por un canal, salta desde un labio limpio y cae en su poza
    for c in CAS:
        l = np.hypot(c['dx'], c['dz']); dx, dz = c['dx'] / l, c['dz'] / l; c['dx'], c['dz'] = dx, dz; a = (X - c['x']) * dx + (Z - c['z']) * dz; b = (X - c['x']) * -dz + (Z - c['z']) * dx; w = c['ancho'] / 2; onda = smooth(-6, -90, a) * 34 * fbm(Ruido(60 + int(abs(c['x']))), a / 75., b * 0 + .5, 3); an = 1 + .7 * smooth(-10, -80, a) * (.5 + fbm(Ruido(61), a / 22., b * 0 + .3, 3)); bo = 4 * fbm(Ruido(62), X / 13, Z / 13, 4) * smooth(-5, -25, a)
        canal = smooth(w * 2.4 * an + 6, w * .85 * an, np.abs(b + onda) + bo) * smooth(2.5, -1.5, a) * smooth(-190, -60, a); lecho = c['y'] + np.clip(-a, 0, None) * .055 + .5 * np.sin(a / 3.1) * .4; H = H * (1 - canal) + np.where(H > lecho, lecho, np.maximum(H, lecho - .4)) * canal
        # pared del salto: detrás del agua, casi vertical y algo cóncava
        h = smooth(w * 2.0 + 5, w * .95, np.abs(b)); caida = smooth(-1.5, 1.2, a); fuera_ = smooth(60, 16, a); obj = np.minimum(H, c['y'] - (c['y'] - 6) * smooth(-1., 5.5 + .5 * np.sin(b * .9), a)); H = H * (1 - h * caida * fuera_) + obj * h * caida * fuera_
        i, j = int((c['z'] + dz * 14 - Z0) / cel), int((c['x'] + dx * 14 - X0) / cel); c['pie'] = [c['x'] + dx * 9, 0., c['z'] + dz * 9]
        # arroyo hasta el lago
        poza = smooth(w * 1.5 + 9, w * .7, np.hypot(a - 11, b * .8)); H = H * (1 - poza) + np.minimum(H, -2.2) * poza
        ar = smooth(w * 1.2 + 5, w * .5, np.abs(b + 3 * np.sin(a / 13))) * smooth(4, 10, a) * smooth(190, 140, a) * (H < 40); H = H * (1 - ar) + np.minimum(H, -1.1) * ar
    # prado junto al lago
    q = np.hypot((X - PRADO['x']) / PRADO['ax'], (Z - PRADO['z']) / PRADO['az']) + .06 * fbm(Ruido(31), X / 24, Z / 24, 3); k = smooth(1.42, 1.02, q); H = H * (1 - k) + (PRADO['y'] + .16 * fbm(Ruido(32), X / 17, Z / 17, 3)) * k
    # el prado llega hasta la pared por una lengua de tierra
    k = smooth(26, 14, np.abs(Z - PRADO['z'] - 4 + 7 * fbm(Ruido(33), X / 30, Z / 30, 3))) * smooth(PRADO['x'], PRADO['x'] + 20, X) * (H < 3); H = H * (1 - k) + np.maximum(H, 2.3 + .5 * fbm(Ruido(34), X / 15, Z / 15, 4)) * k
    # saliente de roca
    s = SALIENTE; a = (X - s['x']) * s['dx'] + (Z - s['z']) * s['dz']; b = (X - s['x']) * -s['dz'] + (Z - s['z']) * s['dx']; nb = 1.6 * fbm(Ruido(41), X / 9, Z / 9, 4); k = smooth(s['ancho'] / 2 + 2.6, s['ancho'] / 2 + .4, np.abs(b) + nb) * smooth(s['largo'] / 2 + 2.2, s['largo'] / 2, a + nb) * smooth(-s['largo'] * 2.4, -s['largo'] * .6, a); H = H * (1 - k) + (s['y'] + .35 * fbm(Ruido(42), X / 8, Z / 8, 4) + np.clip(-a - 14, 0, None) * .30) * k
    H = np.where((H < 1) & (H > -1), H, H); H = H.astype(np.float32)
    gy, gx = np.gradient(gaussian_filter(H, 1.2), cel); pen = np.hypot(gx, gy); O = cielo(gaussian_filter(H, .8), cel, 16, 22); print('cielo', flush=True)
    ag = np.zeros_like(H, bool)
    for c in CAS: ag |= np.hypot(X - c['pie'][0], Z - c['pie'][2]) < c['ancho'] * .7 + 6
    dc = distance_transform_edt(~ag) * cel; dl = distance_transform_edt(H > LAGO) * cel; fl = np.clip(np.log1p(gaussian_filter(F, 1)) / 5.5, 0, 1); hum = np.clip(np.exp(-dc / 38) + np.exp(-dl / 5) * .9 + smooth(.55, .9, fl) * .5, 0, 1)
    verde = smooth(1.25, .55, pen + .35 * fbm(Ruido(51), X / 14, Z / 14, 4)) * (1 - .7 * smooth(230, 330, H)); prado = verde * smooth(.5, .28, pen)
    M = np.stack([verde, hum, np.clip(O, 0, 1), fl], -1); os.makedirs(OUT, exist_ok=True); H.tofile(f'{OUT}/relieve.bin'); np.round(M * 255).astype(np.uint8).tofile(f'{OUT}/materiales.bin')
    J = dict(n=N, caja=[X0, Z0, X0 + L, Z0 + L], lago=LAGO, cascadas=CAS, prado=PRADO, saliente=SALIENTE, sol=dict(dir=SOL.tolist(), color=[1., .74, .47], lux=1.)); json.dump(J, open(f'{OUT}/valle.json', 'w'), indent=1, ensure_ascii=False); print('listo', H.min(), H.max())
    from PIL import Image
    s = SOL; nl = np.stack([-gx, np.ones_like(gx), -gy], -1); nl /= np.linalg.norm(nl, axis=-1, keepdims=True); sh = np.clip(nl @ s, 0, 1) * .8 + .3 * O; C = np.stack([.55 - .25 * verde, .5 - .08 * verde, .42 - .26 * verde], -1) * sh[..., None] * 1.7; C[H < LAGO] = [.1, .25, .3]; Image.fromarray((np.clip(C, 0, 1) ** .45 * 255).astype(np.uint8)).resize((1100, 1100)).save('/tmp/valle.jpg', quality=88)
