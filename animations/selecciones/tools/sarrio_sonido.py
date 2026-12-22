#!/usr/bin/env python3
# Banda sonora de la escena «sarrio»: una sola pista en hora con la imagen (los tiempos son los de T en sarrios/escena.js).
#   python sarrio_sonido.py <tomas de sarrios> <tomas generales> [salida.mp3]
#   tomas de sarrios: jota manada silbido balido (.mp3) · tomas generales: publico_murmullo publico_ooh publico_risa publico_gol voz_gol balon red publico_uh impacto heli_cerca (.mp3)
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, resample, sosfilt

SR = 44100; TS, TG = Path(sys.argv[1]), Path(sys.argv[2]); SAL = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).resolve().parents[3] / 'media/selecciones/sarrio.mp3'
T = dict(silba=2.5, manada=3.3, carrera=7, salto=10, larguero=13, cabeza=14.9, bala=15.6, gol=16.6, topa=17.55, red=17.98, quietos=19.4, silba2=21.9, bote=22.2, despega=24.5, palomitas=26.3, bandada=29.5, madre=33.2, cae=34, hocico=36.4, luna=39.2, nada=43.6, dur=46.8)
N = int(T['dur'] * SR); mus, fx, amb = (np.zeros((N, 2)) for _ in range(3)); rng = np.random.default_rng(1077)
db = lambda x: 10 ** (x / 20)
def lee(d, n): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(d / f'{n}.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def nivel(x, o): r = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(8820) / 8820, 'same')[::441].max()); return x * db(o) / max(r, 1e-6)      # por su ventana de 200 ms más fuerte
def corta(x, a, b=None): return x[int(a * SR):None if b is None else int(b * SR)]
def filtra(x, tipo, f): return sosfilt(butter(2, f, tipo, fs=SR, output='sos'), x, axis=0)
def pon(bus, x, t, pan=0., a=.005, b=.05):
    x = x.copy(); n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR)); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    x *= np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 2 ** .5; i = int(t * SR); k = min(len(x), N - i); bus[i:i + k] += x[:k]
def curva(*p): return np.interp(np.arange(N) / SR, [q[0] for q in p], [db(q[1]) for q in p])[:, None]
def pezuna(o): t = np.arange(int(.16 * SR)) / SR; y = np.sin(2 * np.pi * (62 * t + 1.6 * (1 - np.exp(-t * 45)))) * np.exp(-t * 32) + .35 * filtra(rng.standard_normal(len(t)), 'low', 1500) * np.exp(-t * 60); return nivel(np.stack([y, y], 1), o)
def muelle(o, f=190): t = np.arange(int(.42 * SR)) / SR; y = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.5 * t) * (1 + .16 * np.sin(2 * np.pi * 23 * t))) / SR) * np.exp(-t * 7.5); return nivel(np.stack([y, y], 1), o)

# música: el final de la jota cae justo en el parón
j = lee(TS, 'jota'); d = T['quietos'] - T['manada']; pon(mus, nivel(corta(j, 20.0 - d - .15, 19.85), -14), T['manada'], a=.03, b=.03)
mus *= curva((0, 0), (T['cabeza'], 0), (T['cabeza'] + .15, -4), (T['gol'], -4), (T['gol'] + .3, 0), (T['red'], 0), (T['red'] + .1, -5), (30, -5))
# grada: murmullo hasta el parón; el silencio de después es parte del chiste
pon(amb, nivel(corta(np.concatenate([lee(TG, 'publico_murmullo')] * 3), 0, T['quietos']), -31), 0, a=.3, b=.12); pon(amb, nivel(lee(TG, 'publico_ooh'), -23), T['manada'] + .2); pon(amb, nivel(lee(TG, 'publico_ooh'), -23), T['salto'] + .5)
pon(amb, nivel(lee(TG, 'publico_risa'), -25), T['larguero'] + .7); pon(amb, nivel(corta(lee(TG, 'publico_gol'), 0, T['quietos'] - T['red']), -17), T['red'], b=.08); pon(amb, nivel(corta(lee(TG, 'voz_gol'), 0, T['quietos'] - T['red'] - .1), -15), T['red'] + .1, b=.06)
# la manada
m = lee(TS, 'manada'); m = np.concatenate([m, m[::-1]]); man = np.zeros((N, 2)); pon(man, nivel(corta(m, 0, T['quietos'] - T['manada'] + .3), -17), T['manada'] - .3, a=.8, b=.03)
fx += man * curva((0, -3), (T['carrera'], -2), (T['carrera'] + .05, 3), (T['salto'], 3), (T['salto'] + .1, -2), (T['larguero'], -5), (T['cabeza'], -13), (T['gol'], -11), (30, -11))
# el primero: tres apoyos dando botes y el silbido
for t in (0, 1, 2): [pon(fx, pezuna(-19), t + q, pan=-.5 + .25 * t) for q in (.0, .035, .07)]; t < 2 and pon(fx, muelle(-29), t + .2, pan=-.4 + .2 * t)
s = lee(TS, 'silbido'); pon(fx, nivel(corta(s, .15, 1.6), -13), T['silba']); pon(fx, nivel(corta(s, .15, 1.6), -12), T['silba2'])
for q, p in ((10.05, -.5), (10.4, .4), (10.6, .6), (10.7, -.7), (10.8, 0), (11.15, .7), (11.35, -.8), (11.7, .2)): pon(fx, muelle(-25, 170 + 60 * rng.random()), q + .28, pan=p); pon(fx, pezuna(-15), min(q + 1.72, 12.95), pan=p)
b = lee(TS, 'balido'); pon(fx, nivel(corta(b, .15, 1.1), -12), T['bala']); pon(fx, nivel(resample(corta(b, .15, 1.1), int(.95 * SR * .82)), -21), T['quietos'] + 1.45, pan=.6)
pon(fx, nivel(corta(lee(TG, 'balon'), 0), -13), T['topa']); pon(fx, nivel(corta(lee(TG, 'red'), 0, 1.3), -17), T['red'], pan=.2)
for t in (T['bote'], T['bote'] + 1): [pon(fx, pezuna(-17 - 6 * rng.random()), t + .09 * rng.random(), pan=rng.uniform(-.9, .9)) for _ in range(26)]
for p in (-.6, 0, .6): pon(fx, muelle(-24, 170 + 50 * p), T['bote'] + .2, pan=p)

# ---- fuera del estadio ----
def veloz(x, k): return resample(x, int(len(x) / k))      # cinta más rápida (y aguda) o más lenta (y grave)
def eco(x, seg, g=.5): n = int(seg * SR); h = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 5 / seg)[:, None]; h /= np.sqrt((h ** 2).sum(0)); return np.stack([fftconvolve(np.pad(x[:, c], (0, n)), h[:, c])[:len(x) + n] for c in (0, 1)], 1) * g + np.pad(x, ((0, n), (0, 0)))
def silba(d, f0, f1, o): t = np.arange(int(d * SR)) / SR; y = np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .5; return nivel(np.stack([y, y], 1), o)
# el tercer bote ya no baja: la jota vuelve pasada de vueltas y aguanta hasta que asoma la madre
jv = nivel(veloz(j, 1.16), -14); d2 = T['cae'] - T['despega'] - .15; pon(mus, corta(jv, 1.2, 1.2 + d2), T['despega'] + .1, a=.02, b=.03)
for _ in range(20): pon(fx, pezuna(-15 - 6 * rng.random()), T['despega'] + .2 * rng.random(), pan=rng.uniform(-.9, .9))
for i in range(16): pon(fx, silba(.7 + .4 * rng.random(), 260 + 200 * rng.random(), 1100 + 900 * rng.random(), -33), T['despega'] + .25 + .055 * i, pan=rng.uniform(-.9, .9))
for i in range(42): pon(fx, muelle(-31 + 5 * rng.random(), 230 + 260 * rng.random()), T['palomitas'] + .05 + 2.7 * i / 42 + .05 * rng.random(), pan=rng.uniform(-.8, .8), b=.1)
ba = corta(b, .15, 1.1)
for t, k, o, p in ((26.9, 1.25, -21, -.6), (27.7, 1.1, -20, .5), (28.4, 1.35, -21, 0), (30.3, 1.15, -18, -.6), (30.9, 1.3, -20, .1), (31.6, 1.05, -18, .6), (32.3, 1.25, -20, -.3)): pon(fx, nivel(veloz(ba, k), o), t, pan=p)
h = lee(TG, 'heli_cerca'); pon(fx, nivel(corta(np.concatenate([h] * 4), 0, T['madre'] - T['bandada']), -25), T['bandada'], a=.05, b=.05)
# la madre: silencio, pisotón, temblor y un balido de trescientos metros
gp = nivel(filtra(eco(veloz(lee(TG, 'impacto'), .5), 2.2, .8), 'low', 900), -10); pon(fx, gp, T['cae'], b=.8); pon(amb, nivel(lee(TG, 'publico_ooh'), -20), T['cae'] + .25)
pon(fx, nivel(eco(veloz(ba, .36), 1.8, .5), -13), T['cae'] + .55, b=.6); pon(fx, nivel(eco(veloz(ba, .30), 1.6, .4), -12), T['hocico'] + .75, b=.5); pon(amb, nivel(lee(TG, 'publico_uh'), -20), T['hocico'] + .4)
t = np.arange(int(5 * SR)) / SR; y = np.sin(2 * np.pi * 41 * t) * (.6 + .4 * np.sin(2 * np.pi * 5.3 * t)); pon(fx, nivel(np.stack([y, y], 1), -23), T['cae'] + .2, a=.4, b=1.2)
# en la Luna: la jota lentísima y con mucho eco, y las pezuñas al galope
pon(mus, nivel(filtra(eco(corta(veloz(j, .62), 1.0, 1.0 + T['nada'] - T['luna'] - .1), 2.6, .9), 'low', 3200), -16)[:int((T['nada'] - T['luna']) * SR)], T['luna'], a=.05, b=.03)
for i in range(int((T['nada'] - T['luna']) / .3125)): [pon(fx, pezuna(-24), T['luna'] + .625 * .5 * i + q) for q in (.0, .05, .16, .2) if T['luna'] + .3125 * i + q < T['nada'] - .2]
# y aquí no ha pasado nada
pon(amb, nivel(corta(np.concatenate([lee(TG, 'publico_murmullo')] * 2), 2, 5.1), -30), T['nada'], a=.02, b=.4); pon(fx, nivel(ba, -16), T['nada'] + 1.9)

x = mus + fx + amb; pico = np.abs(x).max(); x = np.tanh(x * 1.15) / 1.15; x *= db(-1.2) / max(np.abs(x).max(), db(-1.2)); print(f'pico antes de limitar {20 * np.log10(pico):.1f} dB')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', str(SAL)], input=x.astype(np.float32).tobytes(), check=True); print(SAL, SAL.stat().st_size // 1024, 'KB')
