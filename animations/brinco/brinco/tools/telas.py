"""Cuece la lana (16 rebanadas de rizos de verdad, hilo a hilo) y los tejidos. python3 telas.py -> ../assets/lana.webp, telas.webp"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
r = np.random.default_rng(11); T = 2 * np.pi

# ---------- lana: 24 cm de lado, 16 alturas ----------
N, H, LADO = 384, 16, .24
gx_, gy_ = 6, 6; sit = np.stack(np.meshgrid(np.arange(gx_), np.arange(gy_)), -1).reshape(-1, 2) + r.uniform(-.34, .34, (gx_ * gy_, 2)); sit[:, 0] += .5 * (np.round(sit[:, 1]) % 2); sit = sit / [gx_, gy_] * LADO
nm, nf, ns = len(sit), 330, 380
s = np.linspace(0, 1, ns)[None, None]; R = LADO / gx_ * .80
def az(a, b, *t): return r.uniform(a, b, t)
a, q = az(0, T, nm, nf, 1), np.sqrt(az(0, 1, nm, nf, 1)); x0, y0 = q * R * np.cos(a), q * R * 1.05 * np.sin(a)
# cada mechón nace ancho, se tumba hacia donde está peinado, se junta y acaba en una punta que se riza
largo_ = az(.030, .062, nm, 1, 1); ladeo = az(-.022, .022, nm, 1, 1); junta = np.clip(s, 0, 1) ** 1.5 * az(.58, .86, nm, 1, 1)
sg = np.sign(az(-1, 1, nm, 1, 1)); vu, fa, am = az(.7, 1.5, nm, 1, 1) * sg, az(0, T, nm, 1, 1), az(.006, .015, nm, 1, 1) * s ** 1.4
v2, f2, a2 = az(1.5, 6, nm, nf, 1), az(0, T, nm, nf, 1), az(.0008, .0042, nm, nf, 1) * (.25 + s)
corta = az(.75, 1.12, nm, nf, 1); s1 = s * corta
X = x0 * (1 - junta) + ladeo * s1 + am * np.cos(vu * T * s + fa + x0 * 30) + a2 * np.cos(v2 * T * s + f2); Y = y0 * (1 - junta) + largo_ * s1 ** 1.3 + am * np.sin(vu * T * s + fa + x0 * 30) + a2 * np.sin(v2 * T * s + f2 * 1.7)
alto = az(.66, .98, nm, 1, 1) * (1 - .34 * q ** 2) * az(.85, 1.06, nm, nf, 1); Z = alto * np.sin(np.clip(s1, 0, 1.2) * np.pi * .60) + a2 * 5 * np.sin(v2 * T * s + 1)
suelto = az(0, 1, nm, nf, 1) > .90; Z = np.where(suelto, s * az(.7, 1.05, nm, nf, 1), Z); X = np.where(suelto, x0 * 1.3 + a2 * 2.2 * np.cos(v2 * T * s + f2) + ladeo * s, X); Y = np.where(suelto, y0 * 1.3 + .03 * s + a2 * 2.2 * np.sin(v2 * T * s + f2), Y)
bajo = az(0, 1, nm, nf, 1) > .80; Z = np.where(bajo, Z * .55, Z); X = np.where(bajo, x0 * 1.6 + a2 * 2.5 * np.cos(v2 * T * s + f2), X); Y = np.where(bajo, y0 * 1.6 + .02 * s + a2 * 2.5 * np.sin(v2 * T * s + f2), Y)      # borra: lo que rellena entre mechones
X, Y = X + sit[:, :1, None], Y + sit[:, 1:, None]; dx, dy, dz = np.gradient(X, axis=2), np.gradient(Y, axis=2), np.gradient(Z * .07, axis=2); l = np.sqrt(dx ** 2 + dy ** 2 + dz ** 2) + 1e-9
paso = np.hypot(dx, dy) / LADO * N; peso = np.clip(np.maximum(paso, np.abs(np.gradient(Z, axis=2)) * H), .12, 1.4)      # cuánta tinta deja cada trocito
tono = np.clip(.5 + az(-.10, .10, nm, 1, 1) + az(-.22, .22, nm, nf, 1) + .16 * (s - .5), 0, 1) * np.ones_like(X)
fx, fy, k = (X / LADO * N).ravel(), (Y / LADO * N).ravel(), np.clip(Z * H, 0, H - .01).astype(int).ravel(); ix, iy = np.floor(fx).astype(int), np.floor(fy).astype(int); fx -= ix; fy -= iy; ac = np.zeros((4, H * N * N), np.float32)
for ox, oy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
    i = k * N * N + ((iy + oy) % N) * N + (ix + ox) % N; w = w * peso.ravel()
    for c, x in enumerate((np.ones_like(fx), (dx / l).ravel(), (dy / l).ravel(), tono.ravel())): ac[c] += np.bincount(i, w * x, minlength=H * N * N).astype(np.float32)
ac = ac.reshape(4, H, N, N); d = ac[0]; al = 1 - np.exp(-d * 1.5); q = np.maximum(d, 1e-4)
def tapa(x, w):      # rellena lo vacío con lo de al lado, para que las copias pequeñas no se ensucien
    b = lambda a: gaussian_filter(a, (0, 3, 3), mode='wrap'); f = b(x * w) / np.maximum(b(w), 1e-4); return np.where(w > .02, x, f)
L = np.stack([tapa(ac[1] / q, d) * .5 + .5, tapa(ac[2] / q, d) * .5 + .5, tapa(ac[3] / q, d), al], -1); print('cubre por altura', np.round(al.mean((1, 2)), 2))
A = np.zeros((4 * N, 4 * N, 4), np.uint8)
for i in range(H): A[i // 4 * N:(i // 4 + 1) * N, i % 4 * N:(i % 4 + 1) * N] = np.clip(L[i] * 255, 0, 255)
A[..., :3] = np.where(A[..., 3:] > 0, A[..., :3], 128)
Image.fromarray(A).save('../assets/lana.webp', quality=62, alpha_quality=55, method=4, exact=True)

C = np.zeros((N, N)); 
for i in range(H): w = np.clip(L[i, ..., 3] * 1.6, 0, 1); C = C * (1 - w) + w * (.4 + L[i, ..., 2]) * (.18 + .82 * (i / 15) ** .9) * (.5 + .5 * np.sqrt(np.clip(1 - (L[i, ..., 1] * 2 - 1) ** 2 * .9, 0, 1)))
Image.fromarray(np.tile(np.clip(C * 255, 0, 255).astype(np.uint8), (2, 2))).save('/tmp/w/l.png')
import sys; sys.exit() if 'lana' in sys.argv else 0
# ---------- tejidos: normal xy, hueco y tono ----------
M = 512; y, x = (np.mgrid[0:M, 0:M] + .5) / M
def ruido(f, s=0):      # ruido que casa por los bordes
    z = np.random.default_rng(s + 100).normal(size=(M, M)); z = gaussian_filter(z, M / f / 2.5, mode='wrap'); return z / z.std()
def capa(h, fuerza, tono): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * fuerza; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * fuerza; n = np.sqrt(gx ** 2 + gy ** 2 + 1); hh = (h - h.min()) / np.ptp(h); return np.stack([-gx / n * .5 + .5, -gy / n * .5 + .5, hh, np.clip(.5 + tono, 0, 1)], -1)
# punto: 8 x 8 puntos de media, cada uno dos lágrimas de hilo inclinadas
def punto():
    h = np.zeros((M, M)); t = np.zeros((M, M)); C = 8; u, v = x * C, y * C
    for lado in (-1, 1):
        for oy in (-1, 0, 1):
            cu = np.floor(u) + .5 + lado * .235; cv = np.floor(v) + .5 + oy; a = u - cu; b = v - cv; an = .42 * lado; p = a * np.cos(an) + b * np.sin(an) * .9; k = -a * np.sin(an) + b * np.cos(an)
            e = (p / .27) ** 2 + (k / .74) ** 2; z = np.sqrt(np.clip(1 - e, 0, 1)) * (1 - .35 * np.clip(k + .1, 0, 1)); hilos = .09 * np.sin((p * 1.1 + k * lado * -.55) * 46); z = np.where(z > 0, z + hilos * z, 0); gana = z > h; h = np.where(gana, z, h); t = np.where(gana, hilos, t)
    f = gaussian_filter(r.normal(size=(M, M)), (2.2, .7), mode='wrap') * .8; return capa(h + .05 * f, 11, t * .9 + f * .12 - .1 * (h < .2))
def lona(): c = 64; u, v = x * c, y * c; s_ = (np.floor(u) + np.floor(v)) % 2; a = np.abs(np.sin(np.pi * u)) ** .6; b = np.abs(np.sin(np.pi * v)) ** .6; h = np.where(s_ > 0, a * (.55 + .45 * b), b * (.55 + .45 * a)); return capa(h + .1 * ruido(120, 1) * .5, 3.2, .05 * ruido(12, 2) + .06 * ruido(200, 3) + .08 * (h - .6))
def cuero():
    p = np.random.default_rng(5).random((900, 2)); from scipy.spatial import cKDTree; q3 = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d_, _ = cKDTree(q3).query(np.stack([x.ravel(), y.ravel()], 1), k=2); h = np.clip((d_[:, 1] - d_[:, 0]).reshape(M, M) * 38, 0, 1) ** .7; return capa(h + .12 * ruido(90, 4) * .5, 3., .07 * ruido(6, 5) + .05 * ruido(40, 6) + .12 * (h - .7))
def fieltro():
    h = sum(gaussian_filter(np.random.default_rng(20 + i).normal(size=(M, M)), sg, mode='wrap') * k for i, (sg, k) in enumerate((((4, .8), 2.4), ((.8, 4), 2.4), ((1.5, 1.5), 1.6), ((8, 8), 5)))); return capa(h, 2., .07 * h / h.std())
def piel(): h = ruido(110, 7) * .6 + ruido(50, 8) * .4; return capa(h, .5, .02 * ruido(9, 9))
def pelo(): h = gaussian_filter(np.random.default_rng(30).normal(size=(M, M)), (60, 1.1), mode='wrap'); h /= h.std(); h2 = gaussian_filter(np.random.default_rng(31).normal(size=(M, M)), (90, 6), mode='wrap'); h2 /= h2.std(); return capa(h + 1.6 * h2, .8, .09 * h + .09 * h2)
B = np.concatenate([np.concatenate([f() for f in l], 1) for l in ((punto, lona, cuero), (fieltro, piel, pelo))]); Image.fromarray(np.clip(B * 255, 0, 255).astype(np.uint8)).save('../assets/telas.webp', quality=78, alpha_quality=70, method=4, exact=True)

# ---------- dibujo de la manta, un punto de media por color ----------
W, Hh = 112, 72; m = np.zeros((Hh, W), int); jj, ii = np.mgrid[0:Hh, 0:W]; e = np.abs(ii - W / 2 + .5)      # 0 azul, 1 crema, 2 azul claro, 3 rojo
bor = np.minimum(np.minimum(jj, Hh - 1 - jj), np.minimum(ii, W - 1 - ii)); m[(bor == 3) | (bor == 4)] = 1; m[(bor == 7) & ((ii + jj) % 2 == 0)] = 1; m[bor < 2] = 2
def monte(cx, base, alto, sg):      # el pico nevado, a cada lado; de pie visto de costado
    for i in range(W):
        for j in range(Hh):
            u = (j - cx); v_ = (i - base) * sg
            p1 = alto - abs(u - 5) * 1.25; p2 = alto * .72 - abs(u + 9) * 1.2; h = max(p1, p2)
            if 0 <= v_ <= h: m[j, i] = 1
            if 0 <= v_ <= h - 5: m[j, i] = 0
            if 0 <= v_ < 2 and abs(u) < 27: m[j, i] = 1
for base, sg in ((13, 1), (W - 14, -1)): monte(Hh / 2, base, 21, sg)
for i in (46, 65):
    m[10:-10, i] = np.where(np.arange(Hh - 20) % 4 < 2, 1, 3)
for j in range(12, Hh - 12, 8): m[j:j + 3, W // 2 - 1:W // 2 + 1] = 1; m[j + 1, W // 2 - 2:W // 2 + 2] = 1
pal = np.array([[38, 66, 110], [236, 226, 204], [74, 112, 160], [176, 48, 44]], np.uint8); Image.fromarray(pal[m]).save('../assets/manta.png')
