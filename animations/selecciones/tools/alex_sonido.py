#!/usr/bin/env python3
# Banda sonora de la escena «alex»: una sola pista en hora con la imagen (los tiempos son los de T en alex/alex.js).
#   python alex_sonido.py <tomas> [salida.mp3]     tomas: fiesta chill amb splash sorbo scratch teclas elefante tai vol gol patos (.mp3)
# El público, los petardos y el locutor salen de las tiras del proyecto (media/selecciones/*.mp3 + audio/mapa.js).
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100; RAIZ = Path(__file__).resolve().parents[3]; MEDIA = RAIZ / 'media/selecciones'
TOMAS = Path(sys.argv[1]); SAL = Path(sys.argv[2]) if len(sys.argv) > 2 else MEDIA / 'alex.mp3'
P = 60 / 128; T = dict(sale=.7, alex=4.6, codigo=7.4, gol=9.6, salto=10.8, cafe=12.2, fiesta=14.6, freno=14.6 + 16 * P, vuelve=14.6 + 16 * P + .95, dur=14.6 + 16 * P + 2.2)
bt = lambda b: T['fiesta'] + b * P
rng = np.random.default_rng(66); N = int(T['dur'] * SR); mus, fx, voz = (np.zeros((N, 2)) for _ in range(3))

def lee(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(np.float64)
db = lambda x: 10 ** (x / 20)
def filtra(x, tipo, f, n=2): return sosfilt(butter(n, f, tipo, fs=SR, output='sos'), x, axis=0)
def rampa(x, a=.005, b=.02):
    x = x.copy(); n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if n: x[:n] *= np.linspace(0, 1, n)[:, None]
    if m: x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    return x
def pon(bus, x, t, g=0., pan=0., a=.005, b=.03):
    x = rampa(x, a, b) * db(g); x = x * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 2 ** .5; i = int(round(t * SR)); j = max(0, -i); n = min(len(x) - j, N - max(i, 0))
    if n > 0: bus[max(i, 0):max(i, 0) + n] += x[j:j + n]
def nivel(x, objetivo):                                             # iguala por la ventana de 200 ms más fuerte
    h = SR // 5; e = np.sqrt(np.add.reduceat((x ** 2).mean(1), np.arange(0, len(x), h)) / h); return x * db(objetivo) / e.max()
def desde(x, umbral=-34):                                           # quita el silencio de delante
    a = np.abs(x).max(1); return x[max(0, int(np.argmax(a > a.max() * db(umbral))) - int(.004 * SR)):]
def corre(x, ritmo):                                                # reproduce x a velocidad variable (un valor por muestra de salida)
    p = np.cumsum(ritmo) - ritmo[0]; p = p[p < len(x) - 1]; k = np.arange(len(x)); return np.stack([np.interp(p, k, x[:, c]) for c in (0, 1)], 1)
def curva(n, *pts): t, v = zip(*pts); return np.interp(np.arange(n) / SR, t, v)
def eco(x, seg=1.1, g=.2):
    n = int(seg * SR); h = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.5 / seg)[:, None]; h = filtra(h, 'low', 5200); h /= np.sqrt((h ** 2).sum(0)); y = np.concatenate([x, np.zeros((n - 1, 2))]); return y + g * np.stack([fftconvolve(x[:, c], h[:, c])[:len(y)] for c in (0, 1)], 1)

toma = {k: lee(TOMAS / f'{k}.mp3') for k in 'fiesta chill amb splash sorbo scratch teclas elefante tai vol gol patos'.split()}
MAPA = json.loads(re.search(r'MAPA = (\{.*\});', (RAIZ / 'animations/selecciones/audio/mapa.js').read_text(), re.S)[1]); tiras = {}
def suelto(k):                                                      # un sonido de las tiras del proyecto, contando desde el clic de sincronía
    s = MAPA['sonidos'][k]
    if s['tira'] not in tiras: x = lee(MEDIA / (s['tira'] + '.mp3')); tiras[s['tira']] = (x, int(np.argmax(np.abs(x[:int(.3 * SR), 0]))) - int(MAPA['marca'] * SR))
    x, d = tiras[s['tira']]; i = int(s['ini'] * SR) + d; return x[i:i + int(s['dur'] * SR)].copy()
tele = lambda x: np.tanh(filtra(filtra(x, 'high', 420), 'low', 3400) * 2.2) * .6

# ---- 0 · el partido se para como una cinta y la tele hace nieve ----
g = nivel(suelto('publico_rugido'), -17); n = int(.95 * SR); g = corre(g, curva(n, (0, 1), (.12, .95), (.9, .02))); pon(fx, g * curva(len(g), (0, 1), (.6, .8), (.95, 0))[:, None], 0)
n = int(.5 * SR); r = filtra(rng.standard_normal((n, 2)), 'band', [900, 7000]) * np.repeat(rng.random(n // 900 + 1) > .45, 900)[:n, None]; pon(fx, nivel(r, -27), .32, b=.2)
t = np.arange(int(.22 * SR)) / SR; z = np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .22], [1500, 70])) / SR); pon(fx, np.stack([z, z], 1) * .10, .30)

# ---- 1 · de relax ----
n = int(13.2 * SR); a = nivel(toma['amb'][:n], -31); pon(fx, a, .75, a=.5, b=1.6); pon(fx, nivel(toma['amb'][n:n + 2 * SR], -31), T['freno'] + .08, a=.05, b=.5)
c = toma['chill'][:int(11.6 * SR)]; e = curva(len(c), (0, .0), (.25, 1), (.85, 1), (1.2, .55), (3.2, .55), (3.7, 1), (8.3, 1), (8.7, .5), (9.7, .35), (11.2, 0)); pon(mus, nivel(c, -17) * e[:, None], .95)
pon(voz, eco(nivel(desde(toma['tai']), -15), 1.2, .10), 1.72)
k = nivel(desde(toma['teclas']), -23)[:int(2.05 * SR)]; pon(fx, k, T['codigo'] + .15, pan=.12, b=.06)

# ---- 2 · gol ----
pon(fx, nivel(tele(suelto('publico_gol')), -18)[:int(3.3 * SR)], T['gol'] - .10, b=1.8); pon(fx, nivel(tele(suelto('voz_gol')), -17)[:int(1.9 * SR)], T['gol'] - .05, b=.7)
sp = nivel(desde(toma['splash']), -13); pon(voz, eco(nivel(desde(toma['gol']), -13), .7, .10), T['salto'] - .12)
pon(fx, sp, T['salto'] + .02, -3, -.1, b=.4); pon(fx, corre(sp, np.full(int(1.4 * SR), 1.25)), T['salto'] + .50, -7, .2, b=.4)

# ---- 3 · cafetera: sorbo cada vez más rápido y subida ----
n = int(2.2 * SR); s = desde(toma['sorbo'], -20); s = corre(s, curva(n, (0, .85), (1.4, 1.35), (2.2, 2.3))); pon(fx, nivel(s, -15) * curva(len(s), (0, .5), (1.2, .9), (2.1, 1))[:, None], T['fiesta'] - .06 - len(s) / SR, b=.02)
n = int(2.35 * SR); t = np.arange(n) / SR; f = 110 * 2 ** (3 * (t / t[-1]) ** 1.6); w = np.cumsum(f) / SR; z = sum(((w * d + q) % 1 * 2 - 1) for d, q in [(1, 0), (1.006, .3), (.994, .6), (2.003, .1)]) / 4; z = np.stack([z, np.roll(z, 400)], 1); u = filtra(rng.standard_normal((n, 2)), 'high', 1500) * .5
pon(mus, (filtra(z, 'low', 6000) * .11 + u * .07) * (t / t[-1])[:, None] ** 1.8, T['fiesta'] - 2.35 - .04, b=.03)
for i, q in enumerate([-4, -3, -2, -1.5, -1, -.75, -.5, -.25]): m = int(.09 * SR); x = filtra(rng.standard_normal((m, 2)), 'band', [500, 6000]) * np.exp(-np.arange(m) / SR * 38)[:, None]; pon(mus, nivel(x, -25 + i * .9), bt(q))

# ---- 4 · fiesta: el tema entra en su golpe ----
F = toma['fiesta']; b0 = filtra(F.mean(1), 'low', 140, 4); i0 = int(14.90 * SR); v = np.abs(b0[i0:i0 + int(.25 * SR)]); golpe = i0 + int(np.argmax(v > .3 * v.max())) - int(.004 * SR); print('golpe del tema en', round(golpe / SR, 3))
gan = db(-13.5) / np.sqrt((F[golpe:golpe + int(16 * P * SR)] ** 2).mean()); n = int((T['freno'] - T['fiesta']) * SR); pon(mus, F[golpe:golpe + n] * gan, T['fiesta'], a=.001, b=.004)
f = F[golpe + n:golpe + n + int(.6 * SR)] * gan; f = corre(f, curva(int(.24 * SR), (0, 1), (.24, .05))); pon(mus, f, T['freno'], b=.05)
pon(voz, eco(nivel(desde(toma['patos']), -12), .8, .12), T['fiesta'] - .22)
pon(fx, sp, bt(1.35) - .02, -1, .35, b=.4); pon(fx, corre(sp, np.full(int(1.6 * SR), 1.12)), bt(2.1) - .02, -2, -.35, b=.4); pon(fx, nivel(suelto('pato'), -17), bt(2.9), pan=-.3)
pon(fx, nivel(desde(toma['elefante'], -14), -17)[:int(1.3 * SR)], bt(3) + .02, pan=.4, b=.2); pon(fx, nivel(desde(toma['elefante'], -14), -19)[:int(1.3 * SR)], bt(13) + .02, pan=-.3, b=.2)
pon(fx, nivel(suelto('publico_gol'), -22), bt(0), b=1); pon(fx, nivel(suelto('campeones'), -23), bt(7), b=.05)
for i, (b, pa) in enumerate([(.1, -.6), (1, 0), (2.6, -.7), (4, .2), (6.1, .6), (8, 0), (9.6, .5), (11.2, -.3), (13.4, .4)]): pon(fx, nivel(suelto('petardo%d' % (1 + i % 4)), -23), bt(b) + .05, pan=pa, b=.6)
for b in range(4, 16): pon(fx, sp[:int(.35 * SR)], bt(b) + .1, -15, .5 * (-1) ** b, b=.2)

# ---- 5 · frenazo, disculpa y vuelta ----
corta = int((T['freno'] + .03) * SR); m = int(.05 * SR); cae = np.concatenate([np.linspace(1, 0, m), np.zeros(max(0, N - corta - m))])[:N - corta]; fx[corta:] *= .25 + .75 * cae[:, None]
pon(fx, nivel(desde(toma['scratch'], -22), -13)[:int(.95 * SR)], T['freno'] - .02, b=.35)
v = desde(toma['vol']); a = np.sqrt((filtra(v, 'high', 100) ** 2).mean(1)); h = SR // 50; e = np.sqrt(np.add.reduceat(a ** 2, np.arange(0, len(a), h)) / h) > db(-31); huecos = [(i, i + 1) for i in range(len(e)) if not e[i]]; tr = []
for i, _ in huecos: tr[-1].append(i) if tr and tr[-1][-1] == i - 1 else tr.append([i])
tr = [q for q in tr if 15 < q[0] < len(e) - 25]; q = max(tr, key=len); i, j = (q[0] + 2) * h, (q[-1] - 1) * h; v = nivel(v, -14); print('«ejem» hasta', round(i / SR, 2), '· frase desde', round(j / SR, 2), 'de', round(len(v) / SR, 2))
pon(voz, v[:i], T['freno'] + .42, b=.05); pon(voz, v[j:], T['vuelve'] - .02, a=.01)
g = nivel(suelto('publico_rugido')[2 * SR:], -17); n = int(.95 * SR); g = corre(g, curva(n, (0, .08), (.8, 1), (.95, 1))); pon(fx, g * curva(len(g), (0, 0), (.9, 1))[:, None], T['dur'] - .95, b=.01)

# ---- mezcla: la voz agacha lo demás, limitador y fichero ----
e = np.sqrt(np.convolve((voz ** 2).mean(1), np.ones(int(.05 * SR)) / int(.05 * SR), 'same')); k = int(.08 * SR); e = np.convolve(np.clip(e / db(-22), 0, 1), np.hanning(k) / np.hanning(k).sum(), 'same')[:, None]
x = (mus * (1 - .42 * e) + fx * (1 - .30 * e) + voz) * db(1.0); pico = np.abs(x).max(1); h = int(.004 * SR); from_ = np.lib.stride_tricks.sliding_window_view(np.pad(pico, (h, h)), 2 * h + 1)[:, ::8].max(1); g = np.minimum(1, db(-1.5) / np.maximum(from_, 1e-9)); g = np.convolve(np.pad(g, (h, h), 'edge'), np.ones(2 * h + 1) / (2 * h + 1), 'valid')
x = np.clip(x * g[:, None], -db(-1), db(-1)); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', str(SAL)], input=x.astype(np.float32).tobytes(), check=True)
h = SR // 2; print('dB cada medio segundo', np.round(20 * np.log10(np.sqrt(np.add.reduceat((x ** 2).mean(1), np.arange(0, N, h)) / h) + 1e-6)).astype(int).tolist()); print(SAL, SAL.stat().st_size // 1024, 'KB', round(N / SR, 2), 's · limitador', round(20 * float(np.log10(g.min())), 1), 'dB')
