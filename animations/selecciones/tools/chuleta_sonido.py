# Sonido de la chuleta de atajos (app/chuleta): python chuleta_sonido.py <carpeta de tomas> <salida.mp3>
# Tomas (ElevenLabs): musica.mp3, voz.mp3 («¡Toma! La chuleta. Y no me la pierdas»), cartas.mp3. Los golpes son síntesis propia.
# Los tiempos son los de GUION, en app/chuleta/escena.js: si cambian allí, se cambian aquí y se vuelve a hacer, con otro nombre de fichero (los medios se guardan en caché para siempre).
import subprocess, sys
import numpy as np
SR, DUR = 44100, 38.0
SUELO, CARETA, VOZ, LANZA, CARTAS, PASO = .55, 1.77, 2.55, 3.45, 3.86, .11
de, a = sys.argv[1], sys.argv[2]
N = int(SR * DUR); az = np.random.default_rng(7); mez = np.zeros((N, 2))
def lee(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{de}/{f}.mp3', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
def pon(x, t, g=1., pan=0.):
    if x.ndim == 1: x = np.stack([x * min(1, 1 - pan), x * min(1, 1 + pan)], 1)
    i = int(t * SR); n = min(len(x), N - i); mez[i:i + n] += x[:n] * g
T = lambda d: np.arange(int(d * SR)) / SR
def tono(f, t): return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR)
def ruido(d, lo, hi):
    n = int(d * SR); F = np.fft.rfft(az.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); F[(f < lo) | (f > hi)] = 0; x = np.fft.irfft(F, n); return x / np.abs(x).max()
def bombazo(k=1.): t = T(1.6); return (np.tanh(2.4 * tono(38 + 95 * np.exp(-t * 16), t) * np.exp(-t * 3.2)) * .8 + ruido(1.6, 60, 5000) * np.exp(-t * 13) * .55) * k
def raja(): t = T(.28); return ruido(.28, 1500, 12000) * np.exp(-t * 9) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 85 * t)))      # cartón que se arranca
def zas(d=.22): t = T(d); return ruido(d, 900, 9000) * np.sin(np.pi * t / d) ** 2
def naipe(): t = T(.09); return ruido(.09, 1800, 14000) * np.exp(-t * 70) + .5 * tono(210 * np.exp(-t * 9), t) * np.exp(-t * 48)
# música: entra con el golpe contra el suelo, se aparta de la voz y se queda de fondo mientras se lee
m = lee('musica'); tm = np.arange(len(m)) / SR + SUELO
niv = np.interp(tm, [0, 1.35, 1.6, 1.78, 2.4, 2.6, 4.4, 4.7, 4.9, 6.5, 7.2, 30, 36.5], [.62, .62, .12, .66, .66, .27, .27, .5, .24, .24, .34, .30, 0]); pon(m * niv[:, None], SUELO)
t = T(SUELO); pon(tono(1500 - 1150 * (t / SUELO) ** 1.4, t) * np.linspace(.15, 1, len(t)) * .16 + ruido(SUELO, 500, 5000) * (t / SUELO) ** 2 * .30, 0)
pon(bombazo(), SUELO, .85)
t = T(.6); pon(ruido(.6, 200, 7000) * (t / .6) ** 3, CARETA - .62, .28); pon(raja(), CARETA - .13, .55, -.3); pon(bombazo(.8), CARETA + .03, .8)
v = lee('voz'); v /= np.abs(v).max(); pon(v[:int(2.0 * SR)], VOZ, .95); pon(v[int(2.25 * SR):], VOZ + 2.35, .95)
pon(zas(.34), LANZA, .55)
c = lee('cartas'); c /= np.abs(c).max(); pon(c[int(.7 * SR):int(1.9 * SR)] * np.linspace(1, .1, int(1.9 * SR) - int(.7 * SR))[:, None], LANZA + .05, .22)
for i in range(5): pon(zas(.16), CARTAS + i * PASO - .13, .22, (i - 2) * .3); pon(naipe(), CARTAS + i * PASO, .75, (i - 2) * .3)
mez = np.tanh(mez * 1.05); mez *= .89 / np.abs(mez).max()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', a], input=mez.astype(np.float32).tobytes(), check=True)
