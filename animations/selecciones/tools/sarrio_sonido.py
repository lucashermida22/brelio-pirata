#!/usr/bin/env python3
# Banda sonora de la escena «sarrio»: una sola pista en hora con la imagen (los tiempos son los de T en sarrios/escena.js).
#   python sarrio_sonido.py <tomas de sarrios> <tomas generales> [salida.mp3]
#   tomas de sarrios: jota manada silbido balido (.mp3) · tomas generales: publico_murmullo publico_ooh publico_risa publico_gol voz_gol balon red (.mp3)
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample

SR = 44100; TS, TG = Path(sys.argv[1]), Path(sys.argv[2]); SAL = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).resolve().parents[3] / 'media/selecciones/sarrio.mp3'
T = dict(silba=2.5, manada=3.3, carrera=7, salto=10, larguero=13, cabeza=14.9, bala=15.6, gol=16.6, topa=17.55, red=17.98, quietos=19.4, silba2=21.9, bote=22.2, dur=23.9)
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

x = mus + fx + amb; pico = np.abs(x).max(); x = np.tanh(x * 1.15) / 1.15; x *= db(-1.2) / max(np.abs(x).max(), db(-1.2)); print(f'pico antes de limitar {20 * np.log10(pico):.1f} dB')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', str(SAL)], input=x.astype(np.float32).tobytes(), check=True); print(SAL, SAL.stat().st_size // 1024, 'KB')
