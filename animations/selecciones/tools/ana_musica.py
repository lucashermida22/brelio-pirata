#!/usr/bin/env python3
"""Banda sonora del especial de Ana: partitura original, voz y mezcla. Los efectos están en ana_efectos.py y los tiempos en ana/tiempos.json.

Un solo tema, una jota en re escrita aquí nota a nota (TEMA + CODA), que se va disfrazando: una flauta sobre Jaca, trompas de documental sobre los
Pirineos, pizzicato de los nobles, caja de música, marcha de juguete, ukelele de playa, batalla, cuerda ancha al galope, susurro en «Ana» y, delante
del Pilar, por fin entera: rondalla, castañuelas, metales, coro… y se corta en seco justo antes de la última nota.

  python ana_musica.py                    → media/selecciones/ana.mp3
  python ana_musica.py --jaca             → media/selecciones/jaca.mp3 (la tecla «jaca»: solo hasta la vista del pueblo, con su final)
  opciones: [--pistas /tmp/son] [--narracion …/narracion-toma.mp3] [--tomas …/audio/tomas] [--tomas-ana …/ana/sonido/tomas]

Si cambian los planos, basta con volver a lanzarlo: partes_viejas() está escrita en el reloj del primer guion (82 s) y se recoloca con
ana_reloj.nuevo(); partes_nuevas() y los efectos se cuelgan de los planos por su nombre; la voz, de «voz» en tiempos.json. En --pistas quedan
las pistas sueltas (musica, voz, ambiente, cuerpo, bestias, camara, golpes, locuras y mezcla) para remezclar.
Orquesta: FluidSynth con MuseScore General y FluidR3 (MIT), a través de musica.py. Rondalla, ukelele y castañuelas: numpy.
"""
import argparse, hashlib, os, pickle, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, maximum_filter1d
import sonido as S, musica as M
from sonido import SR, n, tt, est, mono, pa, pb, pbanda, db, momento, barrido, paneo
from musica import m, acorde, sala, AC
import ana_efectos as X
from ana_efectos import causal, sin_sub, recorta, golpe, inverso, env
from ana_reloj import T, F as FU, C as CO, FIN, VOZ, VOZ0, nuevo, voz as reloj_voz

ap = argparse.ArgumentParser()
ap.add_argument('--pistas', default='/tmp/son'); ap.add_argument('--narracion', default='/mnt/project-files/selecciones/ana/narracion-toma.mp3')
ap.add_argument('--tomas', default='/mnt/project-files/selecciones/audio/tomas'); ap.add_argument('--salida', default=None)
ap.add_argument('--tomas-ana', default=X.TOMAS); ap.add_argument('--jaca', action='store_true')
A = ap.parse_args(); S.CRUDO, X.TOMAS = A.tomas, A.tomas_ana; CACHE = os.path.join(A.pistas, 'cache'); os.makedirs(CACHE, exist_ok=True); DUR = 11.8 if A.jaca else FIN
AC.update({'Dm': ['D', 'F', 'A'], 'Bb': ['Bb', 'D', 'F'], 'C': ['C', 'E', 'G'], 'F': ['F', 'A', 'C'], 'Gm': ['G', 'Bb', 'D'], 'F#': ['F#', 'A#', 'C#'], 'D5': ['D', 'A'], 'Ddis': ['D', 'F', 'G#', 'B'], 'G7': ['G', 'B', 'D', 'F']})
def mete(y, x, t, g=1.): S.mete(y, x, max(0., t), g)
def acorde(nombre, lo, hi):                                       # el de musica.py no entiende bemoles
    pc = {(M.NOTA[x[0]] + x.count('#') - x.count('b')) % 12 for x in AC[nombre]}; return [k for k in range(lo, hi + 1) if k % 12 in pc]

def guarda(f):
    """memoria en disco: lo ya tocado no se vuelve a tocar"""
    def g(*a, **k):
        h = os.path.join(CACHE, f.__name__ + hashlib.md5(pickle.dumps((a, sorted(k.items())))).hexdigest() + '.npy')
        if os.path.exists(h): return np.load(h).astype(np.float64)
        x = f(*a, **k); np.save(h + '.tmp.npy', x.astype(np.float32)); os.replace(h + '.tmp.npy', h); return x
    return g
@guarda
def toca(notas, prog, bpm, seg, banco='ms', expr=None, semilla=1, **k):
    """musica.toca con entrada en falso: el sinte se reutiliza y sus primeras muestras arrastran la nota anterior, así que se tiran.
    Todo en bloques de 64 muestras y siempre a 60 ppm (negra = segundo)"""
    P = 160 * 441; N = -(-(n(seg) + P) // (64 * 441)) * 64 * 441; p = P / SR
    return M.toca([(t + p, d, q, v) for t, d, q, v in notas], prog, bpm, N / SR, banco, expr=[(0, expr[0][1])] + [(t + p, v) for t, v in expr] if expr else None, semilla=semilla, **k)[P:P + n(seg)]

# ---------- el tema ----------
def frase(s):
    """«compás.tiempo dur nota»: tiempos en negras desde el primer compás (la anacrusa va en negativo)"""
    r = []
    for x in s.split('|'): t, d, k = x.split(); r.append((eval(t), eval(d), m(k)))
    return r
TEMA = frase('-1 1 A4|0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1 F#5|6 1/3 F#5|6+1/3 1/3 G5|6+2/3 1/3 F#5|7 1 E5|8 1 D5|9 2 E5|11 1 A4|'
             '12 1.5 C#5|13.5 .5 D5|14 1 E5|15 2 G5|17 1 E5|18 1/3 E5|18+1/3 1/3 F#5|18+2/3 1/3 E5|19 1 D5|20 1 C#5|21 2.6 D5')
CODA = frase('0 1.5 B5|1.5 .5 C#6|2 1 D6|3 2 A5|5 1 F#5|6 1/3 E5|6+1/3 1/3 F#5|6+2/3 1/3 E5|7 1 D5|8 1 C#5|9 3 D5')
CORTO = frase('-1 1 A4|0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1 F#5|6 1/3 E5|6+1/3 1/3 F#5|6+2/3 1/3 E5|7 1 D5|8 1 C#5|9 2 D5')     # el tema en cuatro compases
TERCERA = {74: 69, 76: 73, 78: 74, 79: 76, 81: 78, 83: 79, 85: 81, 86: 83, 73: 69, 69: 64}                              # segunda voz de la rondalla, por terceras
def menor(mel): return [(t, d, k - (1 if k % 12 in (6, 1, 11) and k != 73 else 0)) for t, d, k in mel]                  # re mayor → re menor (la sensible se queda)
def pon(mel, q, t0=0., tr=0, vel=100, liga=.94, desde=-9, hasta=99):
    """melodía en negras → notas en segundos"""
    return [(t0 + t * q, d * q * liga, k + tr, vel + (9 if t % 3 == 0 else 0)) for t, d, k in mel if desde <= t < hasta]

# ---------- orquesta ----------
#         (programa, banco, desafinación, ganancia)…, adelanto del ataque
INST = {
    'cuerda': ([(48, 'ms', -5, 1), (48, 'fl', 6, .8), (48, 'ms', 4, .8)], .018), 'cuerda_lenta': ([(49, 'ms', -5, 1), (49, 'fl', 5, .7), (48, 'ms', 3, .6)], .03),
    'chelos': ([(42, 'ms', 0, .8), (48, 'ms', -4, 1), (43, 'fl', 3, .6)], .01), 'bajos': ([(43, 'ms', 0, 1), (48, 'fl', 0, .8)], .008), 'tremolo': ([(44, 'ms', -4, 1), (44, 'fl', 5, .8)], .015),
    'pizz': ([(45, 'ms', -3, 1), (45, 'fl', 3, .7)], .005), 'violin': ([(40, 'ms', -3, .8), (40, 'fl', 4, .5), (48, 'ms', 0, .9)], .02), 'chelo': ([(42, 'ms', 0, 1), (42, 'fl', 3, .6)], .02),
    'trompas': ([(60, 'ms', -5, 1), (60, 'fl', 5, .9), (60, 'ms', 7, .8), (61, 'ms', 0, .35)], .012), 'trompetas': ([(56, 'ms', -3, 1), (56, 'fl', 5, .7), (61, 'fl', 0, .5)], .006),
    'trombones': ([(57, 'ms', -4, 1), (57, 'fl', 5, .8), (58, 'ms', 0, .4)], .008), 'tuba': ([(58, 'ms', 0, 1), (58, 'fl', 3, .6)], .008), 'sordina': ([(59, 'ms', 0, 1), (59, 'fl', 0, .6)], .006),
    'coro': ([(52, 'ms', -7, 1), (52, 'fl', 8, .8), (52, 'ms', 5, .8), (53, 'fl', -4, .5)], .036), 'coro_u': ([(53, 'ms', -5, 1), (53, 'fl', 6, .8)], .036),
    'timbal': ([(47, 'ms', 0, 1), (47, 'fl', 0, .5)], .008), 'taiko': ([(116, 'ms', 0, 1), (116, 'fl', -8, .8)], .008), 'flautin': ([(72, 'ms', 0, 1), (72, 'fl', 4, .5)], .02), 'flauta': ([(73, 'ms', 0, 1), (73, 'fl', 4, .5)], .015),
    'oboe': ([(68, 'ms', 0, 1)], .01), 'clarinete': ([(71, 'ms', 0, 1), (71, 'fl', 4, .5)], .01), 'fagot': ([(70, 'ms', 0, 1), (70, 'fl', -4, .5)], .01), 'caja_musica': ([(10, 'ms', 6, .7), (10, 'fl', 0, 1)], .004), 'celesta': ([(8, 'ms', 0, 1)], .004),
    'glock': ([(9, 'ms', 0, 1), (9, 'fl', 3, .4)], .006), 'xilofono': ([(13, 'ms', 0, 1), (13, 'fl', 0, .5)], .004), 'campanas': ([(14, 'ms', 0, 1), (14, 'fl', 3, .5)], .003), 'arpa': ([(46, 'ms', 0, 1), (46, 'fl', 3, .6)], .004), 'organo': ([(19, 'ms', 0, 1)], .02),
}
class Parte:
    """un trozo de música con su sala: se toca entero, se nivela cada pista (LUFS de su mejor momento) y se corta donde toque"""
    def __init__(s, t0, t1, nivel, cola=2.2, seg=2.4, mz=.3, semilla=1):
        s.t0, s.t1, s.nivel, s.cola, s.seg, s.mz, s.sem = t0, t1, nivel, cola, seg, mz, semilla; s.p = []; s.N = n(t1 - t0 + cola)
    def toca(s, inst, notas, niv, pan=0., expr=None, azar=.006, eco=1., corta=False):
        """notas con el tiempo del reloj u; niv en dB relativos entre pistas"""
        capas, ad = INST[inst]; no = [(max(0, t - s.t0 - ad), d, k, v) for t, d, k, v in notas]; ex = [(max(0, t - s.t0), v) for t, v in expr] if expr else None
        s.p.append(('m', capas, no, ex, niv, pan, 0 if inst in ('timbal', 'taiko') else azar, eco)); return s
    def bate(s, notas, niv, pan=0., eco=1.):
        s.p.append(('b', None, [(max(0, t - s.t0 - .004), 1.5, k, v) for t, k, v in notas], None, niv, pan, 0, eco)); return s
    def pon(s, x, t, niv, eco=1.):
        """audio ya hecho (rondalla, castañuelas…) en el segundo u"""
        y = np.zeros((s.N, 2)); mete(y, x, max(0, t - s.t0)); s.p.append(('a', y, None, None, niv, 0, 0, eco)); return s
    def _pista(s, i, q):
        tipo, capas, no, ex, niv, pan, azar, _ = q; seg = s.N / SR
        if tipo == 'a': x = capas
        else:
            if tipo == 'b': x = toca(no, 48, 60, seg, 'ms', bat=True, semilla=i)
            else: x = sum(toca(no, pr, 60, seg, b, expr=ex, azar=azar, desafina=dz, semilla=s.sem * 100 + i * 7 + j) * g for j, (pr, b, dz, g) in enumerate(capas))
            a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; x = (x * .45 + est(x.mean(1)) * .55) * np.array([np.cos(a), np.sin(a)]) * 1.41
        return x * db(niv - momento(x))
    def suena(s, ex):
        R = list(ex.map(lambda a: s._pista(*a), enumerate(s.p))); seco = np.zeros((s.N, 2)); cerca = np.zeros((s.N, 2))
        for q, x in zip(s.p, R): seco += x * q[-1]; cerca += x * (1 - q[-1])
        y = sala(seco, s.seg, s.mz, s.sem, pre=.022) + cerca; y = y - pbanda(y, 230, 430, 1) * .18 + pb(y, 6000, 1) * .25; return y
# ---------- cuerda pulsada (Karplus-Strong) ----------
def pulsa(f, seg, brillo=.6, t60=1.6, pua=.13, r=None):
    r = r or np.random.default_rng(1); P = SR / f; s = .5 * (1 - brillo) ** 1.3; N = int(P - s); fr = P - s - N; L = n(seg); e = np.zeros(L); k = min(int(P) + 1, L)
    e[:k] = r.uniform(-1, 1, k); e = signal.lfilter([1 - .55 * (1 - brillo)], [1, -.55 * (1 - brillo)], e); d = max(1, int(P * pua)); e[d:] -= e[:-d].copy() * .9
    a = np.zeros(N + 3); a[0] = 1; a[N:N + 3] -= 10 ** (-3 / (f * t60)) * np.convolve([1 - s, s], [1 - fr, fr]); return signal.lfilter([1], a, e)
def caja(x, picos):
    """la madera: resonancias sumadas a la cuerda"""
    y = x.copy()
    for f, g in picos: y += pbanda(x, f * .86, f * 1.16, 1) * g
    return y
CAJAS = dict(bandurria=((420, .7), (900, .8), (2600, .5)), laud=((230, .9), (520, .7), (1500, .4)), guitarra=((105, 1.), (215, .9), (430, .4)), uke=((290, .9), (560, .8), (1200, .4)))
def toque(f, seg, vel, tipo, r):
    """una pulsación; bandurria y laúd llevan cuerdas dobles de acero"""
    b, t60 = dict(bandurria=(.93, 1.3), laud=(.88, 1.9), guitarra=(.74, 1.7), uke=(.6, .75))[tipo]; b = min(.98, b * (.82 + .2 * vel)); y = np.zeros(n(seg))
    for c in ((-1, 1) if tipo in ('bandurria', 'laud') else (0,)):
        x = pulsa(f * 2 ** (c * 3.5 / 1200), seg, b, t60, r.uniform(.09, .16), r); i = n(r.uniform(0, .003)) if c > 0 else 0; y[i:] += x[:len(y) - i]
    k = min(n(.006), len(y)); y[-k:] *= np.linspace(1, 0, k); y[:12] *= np.linspace(0, 1, 12); return y * vel
@guarda
def punteo(notas, seg, tipo, pan=0., trem=14.5, semilla=1):
    """notas (t, dur, midi, vel 0..127): las largas se tremolan con la púa, como se toca la bandurria"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + 1.2), 2))
    for t, d, k, v in notas:
        f = 440 * 2 ** ((k - 69) / 12); g = v / 110; j = max(1, int(round(d * trem))) if trem and d > .2 else 1; p = d / j
        for i in range(j):
            cola = .35 if i == j - 1 else .012; x = toque(f, p + cola, g * (1 if i == 0 else r.uniform(.5, .68) + .1 * (i % 2 == 0)), tipo, r)
            if i == j - 1: x *= np.interp(np.arange(len(x)) / SR, [0, p, p + cola], [1, .8, 0])
            mete(y, paneo(x, pan), max(0, t + i * p + r.normal(0, .0025 if i else .001)))
    return caja(y, CAJAS[tipo])
@guarda
def rasgueo(golpes, seg, tipo='guitarra', pan=0., semilla=1, paso=.0075):
    """golpes (t, [midis], vel, dirección, dura): la mano cruza las cuerdas una a una"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + 1), 2))
    for t, ks, v, di, d in golpes:
        for i, k in enumerate(ks if di > 0 else ks[::-1]):
            x = toque(440 * 2 ** ((k - 69) / 12), d + .05, v * r.uniform(.75, 1) * (1 if di > 0 else .8), tipo, r); x *= np.interp(np.arange(len(x)) / SR, [0, d, d + .05], [1, .7, 0]); mete(y, paneo(x, pan), max(0, t + i * paso * r.uniform(.8, 1.2)))
    return caja(y, CAJAS[tipo])
def guit(nombre):
    """postura de guitarra: seis notas del acorde"""
    base = {'D': [38, 45, 50, 57, 62, 66], 'A7': [40, 45, 52, 55, 61, 64], 'G': [43, 47, 50, 55, 59, 67], 'Bm': [42, 47, 54, 59, 62, 66], 'Em': [40, 47, 52, 55, 59, 64], 'F#m': [42, 49, 54, 57, 61, 66], 'Dm': [38, 45, 50, 57, 62, 65]}; return base[nombre]
@guarda
def castanuelas(golpes, seg, semilla=3):
    """dos pares (macho y hembra): madera seca, 1,2 y 2,6 kHz"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + .3), 2))
    for i, (t, v) in enumerate(golpes):
        k = i % 2; x = tt(.09); f = (1230, 1480)[k] * r.uniform(.985, 1.015); s = np.zeros(len(x))
        for h, a, tau in ((1, 1, .011), (2.13, .8, .008), (3.4, .45, .005), (4.9, .25, .003)): s += a * np.sin(2 * np.pi * f * h * x + r.uniform(0, 6)) * np.exp(-x / tau)
        s += pbanda(r.standard_normal(len(x)), 1500, 9000) * np.exp(-x / .0035) * .9; mete(y, paneo(s * v, (-.35, .3)[k]), max(0, t + r.normal(0, .0015)))
    return y
def palmas(ts, seg, semilla=5, gente=70, desorden=.016):
    """una grada dando palmas a compás"""
    r = np.random.default_rng(semilla); y = np.zeros((n(seg + .5), 2))
    for t, v in ts:
        for _ in range(gente):
            x = tt(.035); s = pbanda(r.standard_normal(len(x)), r.uniform(600, 1100), r.uniform(1900, 4200)) * np.exp(-x / r.uniform(.004, .009)); mete(y, paneo(s, r.uniform(-1, 1)), max(0, t + r.normal(0, desorden)), v * r.uniform(.15, 1))
    return y

# ---------- la partitura ----------
def redoble(t0, t1, k, v0, v1, paso=.055, p=1.7):
    N = max(2, int((t1 - t0) / paso)); return [(t0 + (t1 - t0) * i / N, .09, k, v0 + (v1 - v0) * (i / N) ** p) for i in range(N)]
def ostinato(cs, t0, bar, lo=38, vel=88, dibujo=(0, 0, 1, 0, 2, 1)):
    """seis corcheas por compás en la cuerda grave: raíz, quinta, octava"""
    r = []
    for i, c in enumerate(cs):
        b = min(k for k in range(lo, lo + 12) if k % 12 == m(AC[c][0] + '3') % 12); q = [b, b + (6 if c == 'Ddis' else 7), b + 12]
        r += [(t0 + (i + j / 6) * bar, bar / 6 * .8, q[d], vel + (20 if j == 0 else 11 if j == 3 else 0)) for j, d in enumerate(dibujo)]
    return r
def colchon(cs, t0, bar, lo, hi, vel=88, liga=.98): return [(t0 + i * bar, bar * liga, k, vel) for i, c in enumerate(cs) for k in acorde(c, lo, hi)]
def raices(cs, t0, bar, lo=33, vel=100, d=.9): return [(t0 + i * bar, bar * d, min(k for k in range(lo, lo + 12) if k % 12 == m(AC[c][0] + '3') % 12), vel) for i, c in enumerate(cs)]

def partes_viejas():
    """[(Parte, automatización, LUFS de su mejor momento)], en segundos del primer guion"""
    P = []
    # 13,12 – 16,4 · el castillo: la misma cabeza, en si menor y con monjes
    b = .83; q = b / 3; t0 = 13.12; cs = ['Bm', 'G', 'Em', 'F#']; p = Parte(t0, 16.4, -16, 1.2, 3.6, .42, 3); mel = frase('0 1.5 B3|1.5 .5 C#4|2 1 D4|3 2 F#4|5 1 D4|6 1/3 D4|6+1/3 1/3 E4|6+2/3 1/3 D4|7 1 C#4|8 1 B3|9 2.8 C#4')
    p.toca('trompas', pon(mel, q, t0, 0, 100), -17, -.2); p.toca('coro', pon(mel, q, t0, 0, 96) + colchon(cs, t0, b, 42, 55, 88), -17, .1); p.toca('organo', raices(cs, t0, b, 35, 90, .98) + raices(cs, t0, b, 47, 84, .98), -23)
    p.toca('chelos', ostinato(cs, t0, b, 40, 80), -20, .35); p.toca('bajos', raices(cs, t0, b, 28), -20, .2); p.toca('campanas', [(t0, 2, 59, 115), (t0, 2, 47, 110), (t0 + 2 * b, 2, 64, 80)], -20, -.3)
    p.toca('timbal', [(t0, .8, 47 - 12, 124), (t0 + b, .6, 43, 80), (t0 + 2 * b, .6, 40, 84), (t0 + 3 * b, .6, 42, 88), (t0 + 3.67 * b, .2, 42, 70)], -16); p.bate([(t0, 57, 104)], -23); p.pon(golpe(0, .4, .9, 2), t0, -14, .2)
    P.append((p, ((13., 1), (16.2, 1), (16.42, .12), (17, 0)), -15))

    # 16,44 – 20,2 · doce nobles que no hacen caso: pizzicato con fagot
    q = 3.76 / 12; b = 3 * q; t0 = 16.44; p = Parte(t0 - .35, 20.2, -20, .5, 1.1, .2, 4)
    p.toca('pizz', pon(TEMA, q, t0, 0, 100, .5, -1, 11), -20, -.25); p.toca('pizz', [(t0 + (i + z / 3) * b, .1, k, 74) for i, c in enumerate(('D', 'D', 'D')) for z in (1, 2) for k in acorde(c, 57, 67)], -25, .3)
    p.toca('fagot', [(t0 + i * b, .16, k, 104) for i, k in enumerate((38, 45, 38))] + [(t0 + 9 * q, .2, 45, 104), (19.78, .13, 46, 92), (19.95, .22, 45, 100)], -21, .35); p.toca('clarinete', pon(TEMA, q, t0, 0, 70, .4, 3, 9), -27, .1)
    p.toca('xilofono', [(t0 + 8 * q, .1, 74, 84), (t0 + 9 * q, .1, 76, 84)], -28, .5)
    P.append((p, ((16, 1), (20.12, 1), (20.3, 0)), -19))

    # 20,2 – 22,55 · cuenta la leyenda: la cabeza del tema, oscura, y se corta antes de la campana
    q = .33; t0 = 20.62; p = Parte(20.15, 22.55, -20, .3, 2.6, .4, 5); e = [(20.15, 50), (21.3, 75), (22.5, 124)]
    p.toca('tremolo', [(20.15, 2.4, k, 84) for k in (38, 45, 50, 53)], -21, -.2, e); p.toca('coro_u', [(20.15, 2.4, k, 84) for k in (50, 57)] + [(21.3, 1.25, 65, 90), (21.9, .65, 68, 100)], -21, .2, e)
    p.toca('clarinete', pon(menor(CORTO), q, t0, -12, 86, .95, -1, 5), -22, .2); p.toca('fagot', pon(menor(CORTO), q, t0, -24, 86, .95, -1, 5), -23, -.2); p.toca('timbal', redoble(21.5, 22.52, 38, 30, 116), -18); p.pon(inverso(.8), 21.75, -25, .2)
    P.append((p, ((20, 1), (22.53, 1), (22.55, 0)), -18.5))

    # 25,25 – 28,7 · Petronila, un añito: caja de música que se queda sin cuerda
    t0 = 25.27; q0 = .262; tiempo = lambda t: t0 + (t * q0 if t <= 6 else 6 * q0 + (t - 6) * q0 + .021 * (t - 6) ** 2); mel = [x for x in TEMA if 0 <= x[0] < 11]
    p = Parte(25.2, 28.75, -21, .8, 1.3, .22, 6); p.toca('caja_musica', [(tiempo(t), .5, k + 5, 92 + 8 * (t % 3 == 0)) for t, d, k in mel], -20, .1, azar=.004)
    p.toca('caja_musica', [(tiempo(i * 3 + z), .4, k, 60) for i, (r, c) in enumerate(((67, (71, 74)), (67, (71, 74)), (67, (71, 74)), (62, (72, 78)))) for z, ks in ((0, (r,)), (1, c), (2, c)) for k in ks], -26, -.15, azar=.004); p.toca('celesta', [(tiempo(t), .4, k + 17, 60) for t, d, k in mel], -31, .3)
    P.append((p, ((25, 1), (28.55, 1), (28.95, 0)), -20))

    # 28,85 – 29,87 · redoble y metales: la corona cae (el golpe es de los efectos)
    p = Parte(28.8, 29.87, -19, .4, 1.8, .3, 7); e = [(28.8, 60), (29.86, 124)]; p.toca('trompas', [(28.95, .9, k, 96) for k in (57, 62, 66)], -19, -.2, e); p.toca('trombones', [(28.95, .9, k, 92) for k in (38, 50)], -21, .3, e)
    p.bate([(28.85 + i * .05, 38, 26 + 62 * (i / 20) ** 1.6) for i in range(20)], -22, .1); p.toca('timbal', redoble(28.9, 29.85, 45, 40, 118), -18); P.append((p, ((28, 1), (29.85, 1), (29.88, 0)), -18.5))

    # 31,02 y 35,5 · la playa
    def playa(p, t, corto=False):
        u = [57 + 12, 62, 66, 69]; a = [67, 61, 64, 69]; g = [(0, u, 1, 1, .16), (.17, u, .55, 1, .07), (.25, u, .8, -1, .1), (.36, a, .9, 1, .07), (.44, a, .6, -1, .06), (.52, u, 1.1, 1, .5)]
        if corto: g = [(0, u, 1, 1, .1), (.12, u, .6, -1, .07), (.21, a, .8, 1, .08), (.31, a, .6, -1, .06), (.40, u, 1.1, 1, .45)]
        p.pon(rasgueo([(z, k, v, d, s) for z, k, v, d, s in g], 1.1, 'uke', -.1, 4, .006), t, -19, .2); w = ((0, 74), (.17, 76), (.25, 78), (.36, 81), (.52, 86)) if not corto else ((0, 74), (.12, 76), (.21, 78), (.31, 81), (.40, 86)); r = tt(.5)
        for i, (z, k) in enumerate(w):                                 # y alguien silba el tema
            d = (w[i + 1][0] - z if i < 4 else .3) ; x = tt(d); f = 440 * 2 ** ((k - 69 + 12) / 12); s = np.sin(2 * np.pi * np.cumsum(f * (1 - .05 * np.exp(-x / .02) + .006 * np.sin(2 * np.pi * 6 * x))) / SR) * np.minimum(1, x / .015) * np.minimum(1, (d - x) / .03); s += pbanda(np.random.default_rng(i).standard_normal(len(x)), f * .9, f * 1.1) * .12; p.pon(paneo(s, .2), t + z, -25, .5)
    p = Parte(31.0, 31.72, -16, .3, .9, .14, 8); playa(p, 31.02); P.append((p, ((30, 1), (31.66, 1), (31.8, 0)), -15.5))
    p = Parte(35.4, 36.1, -17, .3, .9, .14, 9); playa(p, 35.50, True); P.append((p, ((35, 1), (36.12, 1), (36.28, 0)), -16.5))

    # 33,38 · ¡JAIME!: todo a la vez; la cabeza del tema en los metales y freno en seco antes de «Jaume»
    t0 = 33.38; q = .2; p = Parte(t0, 34.55, -11, 1., 3., .34, 11); D = lambda ks, v=120, d=1.15: [(t0, d, k, v) for k in ks]; h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2.9 A5')
    p.toca('trompetas', pon(h, q, t0, 0, 118), -15.5, -.25); p.toca('trompas', pon(h, q, t0, -12, 118), -14.5, -.1); p.toca('trombones', D((38, 45, 50, 54), 118), -17, .35); p.toca('tuba', D((26, 38)), -19, .2); p.toca('coro', D((50, 57, 62, 66), 122, .58) + [(t0 + .6, .58, k, 124) for k in (50, 57, 62, 66, 69, 74)], -14.5)
    p.toca('cuerda', D((62, 66, 69, 74, 78, 81), 118), -18, -.4); p.toca('chelos', ostinato(['D', 'D'], t0, .6, 38, 100), -18.5, .4); p.toca('organo', D((38, 50, 57, 62), 110), -22); p.toca('timbal', [(t0, .5, 38, 127), (t0 + .3, .2, 38, 90), (t0 + .4, .2, 38, 96), (t0 + .5, .2, 45, 100), (t0 + .6, .55, 38, 122)], -12)
    p.toca('taiko', [(t0, .8, 33, 127), (t0, .8, 38, 127), (t0 + .3, .3, 38, 88), (t0 + .6, .5, 36, 118), (t0 + .9, .2, 38, 90), (t0 + 1.0, .2, 38, 100)], -13); p.bate([(t0, 49, 127), (t0, 57, 127), (t0, 36, 127), (t0 + .6, 49, 104)], -15); p.pon(golpe(0, .9, 1.3, 3, 2.6), t0, -9.5, .12)
    P.append((p, ((33, 1), (34.5, 1), (34.62, .28), (35.4, 0)), -8.8))

    # 36,15 – 38,95 · el rey de cinco años: marcha de juguete en sol
    b = .70; q = b / 3; t0 = 36.18; p = Parte(36.1, 39.0, -20, .3, 1., .16, 12); mel = [x for x in CORTO if x[0] >= 0]
    p.toca('flautin', pon(mel, q, t0, 5 + 12, 100, .7), -20.5, .15, azar=.004); p.toca('glock', pon(mel, q, t0, 17, 90, .6), -26, -.2); p.toca('fagot', [(t0 + (i + z) * b, .11, k, 100) for i, (k1, k2) in enumerate(((43, 38), (43, 38), (38, 45))) for z, k in ((0, k1), (.5, k2))] + [(t0 + 3 * b, .12, 43, 108), (t0 + 3.5 * b, .12, 38, 100), (38.95, .16, 31 + 12, 118)], -22, -.3)
    p.toca('pizz', [(t0 + (i + z) * b, .1, k, 80) for i, c in enumerate(('G', 'G', 'D', 'G')) for z in (1 / 3, 5 / 6) for k in acorde(c, 59, 71)], -26, .3)
    ta = [(t0 + (i + z / 6) * b, 38, v) for i in range(4) for z, v in ((0, 84), (1, 40), (2, 52), (3, 74), (4, 44), (4.5, 40), (5, 58))]; p.bate([x for x in ta if x[0] < 38.8] + [(38.95, 38, 96)], -26, .25); p.bate([(38.95, 49, 60)], -29); p.toca('tuba', [(38.95, .18, 31, 110)], -24)
    P.append((p, ((36, 1), (39.08, 1), (39.3, 0)), -19))

    # 40,15 – 43,38 · el mapa: golpe en Mallorca (41,2), golpe en Valencia (42,6) y corte seco a punto de llegar a la nota
    b = .7; p = Parte(40.1, 43.38, -17, .2, 1.8, .26, 13); cs = ['Dm', 'D', 'D', 'G']; T = [40.5, 41.2, 41.9, 42.6]; dr = []
    for i, t in enumerate(T): bb = .7 if i < 3 else .78; dr += [(t + z * bb, .3, 38, v) for z, v in ((0, 104), (1 / 3, 70), (.5, 92), (2 / 3, 72), (5 / 6, 84))]
    p.toca('taiko', [(40.15, .3, 38, 92), (40.27, .3, 38, 70), (40.383, .3, 38, 82)] + dr, -16); p.toca('chelos', ostinato(['D', 'D', 'D'], 40.5, .7, 38, 88) + ostinato(['G'], 42.6, .78, 38, 98), -19, .3); p.toca('bajos', ostinato(['D', 'D', 'D'], 40.5, .7, 26, 88) + ostinato(['G'], 42.6, .78, 26, 98), -20, .3)
    h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2.6 A5'); h2 = frase('0 1.5 G5|1.5 .5 A5|2 1 B5'); p.toca('trompas', pon(h, .7 / 3, 41.2, -12, 110) + pon(h2, .26, 42.6, -12, 116), -16.5, -.2); p.toca('trompetas', pon(h, .7 / 3, 41.2, -12, 96, desde=0) + pon(h2, .26, 42.6, 0, 112), -20, -.35)
    p.toca('trombones', [(41.2, .5, k, 118) for k in (38, 45, 50, 54)] + [(42.6, .7, k, 118) for k in (43, 50, 55, 59)], -18, .35); p.toca('coro', [(42.6, .8, k, 110) for k in (55, 59, 62, 67)], -20); p.toca('timbal', [(41.2, .5, 38, 124), (42.6, .5, 43, 124)] + redoble(42.95, 43.38, 45, 60, 122, .045), -15); p.bate([(41.2, 49, 100), (42.6, 49, 108), (42.6, 57, 100)] + [(42.95 + i * .043, 38, 40 + 80 * (i / 10)) for i in range(10)], -20)
    p.pon(golpe(0, .5, .8, 4, 1.4), 41.2, -14, .15); p.pon(golpe(0, .5, .9, 5, 1.2), 42.6, -13, .15); P.append((p, ((40, 1), (43.372, 1), (43.382, 0)), -13.8))

    # 46,0 – 48,75 · batalla en menor hasta el virotazo; suspense; 49,95 ¡zas! y vuelve en mayor, riéndose, hasta el corte de 52,2
    b = .6; q = .2; t0 = 46.95; p = Parte(46., 52.2, -17, .25, 1.7, .24, 14); cs = ['Dm', 'Bb', 'Gm']
    p.toca('taiko', [(46.0 + i * .1583, .3, 38, 62 + 7 * i) for i in range(6)] + [(t0 + (i + z) * b, .3, k, v) for i in range(3) for z, k, v in ((0, 36, 118), (1 / 3, 38, 78), (.5, 38, 100), (2 / 3, 38, 80), (5 / 6, 38, 90))] + [(49.95 + (i + z) * .5625, .3, k, v) for i in range(3) for z, k, v in ((0, 36, 118), (.5, 38, 96), (5 / 6, 38, 84))], -16)
    p.toca('chelos', [(46.0, .9, 38, 90)] + ostinato(cs, t0, b, 38, 98, (0, 0, 0, 1, 0, 1)) + ostinato(['D', 'D', 'A'], 49.95, .5625, 38, 92), -18, .35); p.toca('bajos', [(46.0, .9, 26, 90)] + ostinato(cs, t0, b, 26, 98, (0, 0, 0, 1, 0, 1)) + ostinato(['D', 'D', 'A'], 49.95, .5625, 26, 92), -19, .3)
    p.toca('trompas', pon(menor(TEMA), q, t0, -12, 112, desde=-1, hasta=9) + pon(CORTO, .1875, 49.95, -12, 114, desde=0), -16, -.15); p.toca('trompetas', pon(menor(TEMA), q, t0, 0, 96, desde=3, hasta=9) + pon(CORTO, .1875, 49.95, 0, 108, desde=0), -17.5, -.3); p.toca('trombones', [(t0 + i * b, .3, k, 108) for i, c in enumerate(cs) for k in acorde(c, 45, 57)] + [(49.95 + i * .5625, .3, k, 108) for i, c in enumerate(('D', 'D', 'A', 'D')) for k in acorde(c, 45, 57)], -19, .35)
    p.toca('cuerda', [(t0 + (i + j / 12) * b, .045, k, 84 + 12 * (j % 3 == 0)) for i, c in enumerate(cs) for j in range(12) for k in acorde(c, 69, 78)[-2:]], -22, -.4); p.toca('tremolo', [(48.78, 1.14, k, 92) for k in (56, 62, 65, 71)], -21, 0, [(46, 110), (48.7, 60), (49.9, 127)])
    p.toca('timbal', [(t0 + i * b, .5, k, 112) for i, k in enumerate((38, 46, 43))] + redoble(48.95, 49.9, 44, 24, 90) + [(49.95, .5, 38, 122), (50.51, .3, 45, 96), (51.075, .3, 45, 100), (51.6375, .3, 38, 118), (51.92, .15, 45, 108)], -15); p.bate([(t0, 49, 104), (49.95, 49, 108), (49.95, 57, 96), (51.6375, 49, 96)] + [(49.95 + (i + z) * .5625, 38, v) for i in range(3) for z, v in ((0, 74), (1 / 3, 50), (.5, 66), (5 / 6, 62))], -21)
    p.toca('coro', [(t0 + i * b, b, k, 104) for i, c in enumerate(cs) for k in acorde(c, 57, 69)], -21); p.toca('flautin', pon(CORTO, .1875, 49.95, 12, 96, .7, desde=0), -25, .4); p.toca('trombones', [(51.92, .12, k, 112) for k in (45, 52, 55, 61)] + [(52.06, .13, k, 118) for k in (38, 50, 54, 57)], -18, .3); p.pon(golpe(0, .5, .8, 6, 1.4), 49.95, -14, .15)
    P.append((p, ((45.9, 1), (48.735, 1), (48.75, .8), (48.95, .55), (49.7, .8), (49.94, 1), (52.17, 1), (52.2, 0)), -14))

    # 53,65 – 59,6 · el imperio: cuatro islas a golpes y el pez a ritmo de jota
    p = Parte(53.6, 59.45, -17, 1., 2., .28, 15); H = [(54.5, 'G', 43, .85), (55.4, 'A', 45, .75), (56.2, 'Bm', 47, .46), (56.7, 'A7', 49, .46)]; pr = [(53.72, 'D', 38, .7)] + H
    p.toca('tremolo', [(t, d, k, 86) for t, c, r, d in pr for k in acorde(c, 57, 71)], -22, -.2, [(53.6, 50), (54.4, 100), (54.6, 90), (57.2, 124)]); p.toca('trombones', [(t, d * .8, k, 118) for t, c, r, d in H for k in [r] + acorde(c, 50, 62)], -16.5, .3); p.toca('trompas', [(t, d * .9, k, 112) for t, c, r, d in H for k in acorde(c, 57, 71)[-3:]], -17, -.2)
    p.toca('trompetas', [(t, d * .7, k, 110) for (t, c, r, d), k in zip(H, (74, 76, 78, 79))], -20, -.35); p.toca('coro', [(t, d, k, 110) for t, c, r, d in H for k in acorde(c, 57, 73)], -20); p.toca('timbal', [(t, .4, r - 5 if r > 45 else r, 122) for t, c, r, d in H] + redoble(53.8, 54.46, 38, 24, 84) + redoble(54.95, 55.37, 43, 40, 90) + redoble(55.8, 56.17, 45, 50, 96) + redoble(56.9, 57.18, 45, 70, 112), -15)
    p.toca('taiko', [(t, .5, 36, 122) for t, *_ in H] + [(57.2, .4, 38, 100)], -15); p.bate([(t, 49, 104) for t, *_ in H], -20); p.toca('chelos', [(53.72 + i * .13, .1, 38, 80 + 3 * i) for i in range(6)] + [(t + i * .15, .12, r, 90) for t, c, r, d in H for i in range(int(d / .15))], -20, .35)
    for i, (t, *_ ) in enumerate(H): p.pon(golpe(0, .5, .75, 20 + i, 1.), t, -15, .15)
    b = .7; q = b / 3; t0 = 57.2; mel = pon(CORTO, q, t0, 0, 100, .8, desde=0); p.toca('xilofono', mel, -23, .3); p.toca('pizz', mel + pon(CORTO, q, t0, -12, 90, .8, desde=0), -22, -.2); p.toca('fagot', [(t0 + i * b, .14, k, 100) for i, k in enumerate((38, 45, 45, 38))], -23, .2); p.toca('flauta', pon(CORTO, q, t0, 12, 86, .7, desde=0), -26, -.4)
    p.pon(rasgueo([(i * b + z * q, guit(c), v, d, .12) for i, c in enumerate(('D', 'D', 'A7')) for z, v, d in ((0, .9, 1), (1, .6, 1), (1.5, .5, -1), (2, .8, 1))] + [(3 * b, guit('D'), 1.1, 1, .5)], 3, 'guitarra', .35, 7), t0, -23, .4); p.pon(castanuelas([(i * b + z * q, v) for i in range(3) for z, v in ((0, 1), (1, .5), (1 + 1 / 3, .5), (1 + 2 / 3, .6), (2, .8))] + [(3 * b, 1)], 3), t0, -26, .4)
    P.append((p, ((53, 1), (59.5, 1), (60., 0)), -14.5))

    # 66,0 – 68,9 · Ana
    t0 = 66.0; p = Parte(65.95, 68.85, -20, .25, 3.4, .42, 18); e = [(65.95, 92), (66.5, 112), (67.8, 96), (68.8, 50)]
    p.toca('cuerda_lenta', [(t0, 2.8, k, 84) for k in (50, 57, 62, 66, 69)], -20, -.2, e); p.toca('chelo', [(t0, 2.8, 38, 84), (t0, 2.8, 45, 80)], -22, .3, e); p.toca('coro_u', [(t0, 2.8, k, 80) for k in (54, 62, 66, 69)], -23, .1, e)
    p.toca('arpa', [(t0 + i * .055, 2, k, 88 - 2 * i) for i, k in enumerate((38, 45, 50, 54, 57, 62, 66, 69, 74, 78, 81, 86))], -20, .25, azar=.002); q = .36; h = frase('0 1.5 D5|1.5 .5 E5|2 1 F#5|3 2 A5|5 1.6 F#5')
    p.toca('caja_musica', pon(h, q, 66.36, 0, 84), -24, -.1); p.toca('violin', pon(h, q, 66.36, 0, 76, 1.), -23, -.3, e); p.toca('celesta', [(66.0 + i * .11, .5, k, 60) for i, k in enumerate((86, 90, 93, 98))], -29, .4)
    P.append((p, ((65, 1), (68.6, 1), (68.88, 0)), -18.5))

    return P
def partes_nuevas():
    """lo que se escribe directamente en el reloj de ahora: cuelga de los planos por su nombre"""
    P = []; tapia, vista, tr = T['jaca'] + 1.2, FU['jaca'], T['foco'] - .1
    # Jaca · una flauta sola mientras sube la cámara; la nota alta del tema cae justo cuando se ve el pueblo, y ahí entra todo lo demás, bajito
    q = (vista - tapia) / 3; fin = 11.8 if A.jaca else tr; p = Parte(tapia - q - .3, fin + .1, -18, .5, 3.6, .42, 1); mel = pon(CORTO if A.jaca else TEMA, q, tapia, 0, 84, 1., hasta=9)
    if A.jaca: mel += [(tapia + 9 * q, fin - tapia - 9 * q, 74, 84)]
    e = [(tapia - 1, 62), (vista - .1, 88), (vista, 108), (vista + 1.4, 98)] + ([(tapia + 9 * q, 90), (11.7, 30)] if A.jaca else [(fin, 112)]); g = [(vista, k) for k in (50, 57, 62, 66)]; ac = [('D', vista, 2 * q), ('Bm', vista + 2 * q, fin - vista - 2 * q)]
    if A.jaca: ac = [('D', vista, 3 * q), ('Em', vista + 3 * q, q), ('A7', vista + 4 * q, 2 * q), ('D', vista + 6 * q, fin - vista - 6 * q)]
    p.toca('flauta', mel, -19.5, -.1, e); p.toca('violin', [x for x in mel if x[0] >= vista - .01], -20.5, -.4, e); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in mel if t >= vista - .01], -22.5, .25, e)
    p.toca('cuerda_lenta', [(tapia - .2, vista - tapia + .25, k, 60) for k in (50, 57)] + [(t, d, k, 84) for c, t, d in ac for k in acorde(c, 50, 69)], -21, .1, e); p.toca('bajos', [(t, d, k, 78) for c, t, d in ac for k in [min(k for k in range(33, 45) if k % 12 == m(AC[c][0] + '3') % 12)]], -23, .2, e)
    p.toca('arpa', [(vista - .22 + i * .045, 2, k, 78) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81))], -24, .4, azar=.002); p.toca('coro_u', [(t, d, k, 76) for c, t, d in ac for k in acorde(c, 57, 69)], -26, 0, e)
    P.append((p, ((0, 1), (fin - .9, 1), (fin, 0)) if A.jaca else ((0, 1), (fin - .02, 1), (fin + .05, 0)), -18.5))
    if A.jaca: return P

    # tiembla el suelo: se corta la música, tambores que aprietan el paso, y el salto se queda colgado de cuatro voces
    s0, h0, pam = T['salto'], T['hierba'], FU['hierba']; calla = h0 - .3; p = Parte(tr, calla, -18, .1, 3.2, .4, 1); e = [(tr, 40), (s0 - .1, 120), (s0 + .05, 46), (s0 + 1.3, 74), (calla, 127)]
    p.toca('bajos', [(tr, calla - tr, 26, 84), (tr, calla - tr, 38, 84), (tr + .6, s0 - tr - .6, 33, 84)], -18, .1, e); p.toca('tremolo', [(tr + .3, s0 - tr - .3, k, 84) for k in (50, 57)] + [(s0 - 1.2, 1.2, 63, 92)], -22, -.3, e)
    p.toca('taiko', [(tr, .8, 33, 112), (tr + .62, .6, 36, 90)] + [(s0 - a, .5, 38, v) for a, v in ((1.25, 58), (.84, 72), (.52, 84), (.30, 96), (.14, 106), (0, 124))], -16.5); p.toca('coro_u', [(s0 + .1, calla - s0 - .1, k, 80) for k in (50, 57)] + [(s0 + .7, calla - s0 - .7, 62, 86), (s0 + 1.2, calla - s0 - 1.2, 68, 94)], -22, 0, e)
    p.toca('violin', [(s0 + .1, calla - s0 - .1, 81, 72), (s0 + 1., calla - s0 - 1., 87, 80)], -26, -.4, e); P.append((p, ((0, 1), (calla - .004, 1), (calla, 0)), -18))

    # PAAAM · re y la, sin tercera, en todo lo que tenga tubos; se apaga deprisa y deja sola la hierba
    p = Parte(pam, pam + 2.2, -8, 2.2, 3.4, .3, 40); e = [(pam, 127), (pam + .35, 118), (pam + 1.1, 84), (pam + 1.9, 20), (pam + 2.2, 0)]; L = lambda ks, v=124: [(pam, 2.1, k, v) for k in ks]
    p.toca('trombones', L((38, 45, 50, 57)), -13, .3, e); p.toca('tuba', L((26, 38)), -14, .1, e); p.toca('trompas', L((50, 57, 62, 69)), -14, -.3, e); p.toca('trompetas', L((62, 69), 116), -19, -.1, e); p.toca('bajos', L((26, 38)), -15, .2, e); p.toca('chelos', L((38, 45, 50)), -17, .4, e); p.toca('organo', L((26, 38, 45), 112), -18, 0, e)
    p.toca('coro', L((50, 57, 62, 69, 74), 120), -17, 0, e); p.toca('timbal', [(pam, 1.6, 38, 127), (pam, 1.6, 45, 110)], -13); p.toca('taiko', [(pam, 1.2, 33, 127), (pam, 1.2, 38, 127), (pam + .55, .6, 33, 70)], -12); p.bate([(pam, 49, 127), (pam, 57, 120), (pam, 36, 127)], -19); p.brama = .5
    P.append((p, ((0, 1), (pam + .9, 1), (pam + 1.5, .34), (pam + 2.1, .10), (pam + 2.9, 0)), -7.4))

    # la cámara se levanta de la hierba (crece sin tema) y se abre el valle: ocho compases enteros en las trompas
    sube, t0, F_ = h0 + 1.5, h0 + 3.8, nuevo(13.12); b = (F_ - t0) / 8; q = b / 3; cs = ['D', 'F#m', 'G', 'A', 'A7', 'Em', 'A7', 'G']; p = Parte(sube, F_, -14, 1.2, 3.2, .36, 2); e = [(sube, 24), (t0 - .5, 84), (t0 - .06, 124), (t0, 112), (F_, 124)]
    p.toca('tremolo', [(sube, t0 - sube - .03, k, 88) for k in (50, 57)] + [(sube + .9, t0 - sube - .93, k, 92) for k in (62, 64)] + [(t0 - .8, .77, k, 100) for k in (69, 73)], -18, -.2, e); p.toca('coro_u', [(sube + .5, t0 - sube - .53, k, 86) for k in (57, 64)], -22, .1, e)
    mel = pon(TEMA, q, t0, -12, 108); sis = [(i, c) for i, c in enumerate(cs)]
    p.toca('trompas', mel, -14.5, -.2); p.toca('trombones', [x for x in mel if x[0] > t0 + 3 * b - .01] + raices(cs, t0, b, 38, 84), -22, .35); p.toca('violin', [(t, d, k + 12, 92) for t, d, k, v in mel if t > t0 + 4 * b - .01] + [(t0, 3 * b, 81, 82), (t0 + 3 * b, b, 81, 88), (t0 + 3 * b, b, 85, 88)], -21, -.55)
    p.toca('bajos', ostinato(cs, t0, b, 26), -20, .3); p.toca('chelos', ostinato(cs, t0, b, 38), -18.5, .35); p.toca('cuerda', ostinato(cs, t0, b, 50, 78, (1, 2, 1, 2, 1, 2)), -23, -.1); p.toca('coro', colchon(cs, t0, b, 50, 62, 96), -19.5, 0, [(sube, 0), (t0, 100), (t0 + 2 * b, 84), (t0 + 6 * b, 104), (F_, 127)])
    p.toca('timbal', redoble(t0 - .75, t0 - .03, 45, 40, 118) + [(t0 + i * b, .8, k, v) for i, k, v in ((0, 38, 126), (1, 42, 92), (2, 43, 96), (3, 45, 104), (4, 45, 100), (5, 40, 100), (6, 45, 104))] + [(t0 + (i + 5 / 6) * b, .2, 45, 82) for i in range(6)] + redoble(t0 + 7 * b, F_ - .03, 43, 60, 118), -15, .1)
    p.toca('taiko', [(t0 + (i + z) * b, .5, 36, v) for i in range(8) for z, v in ((0, 118), (.5, 86), (5 / 6, 76))], -16); p.bate([(t0, 49, 122), (t0, 57, 110), (t0 + 4 * b, 49, 90)], -19.5); p.pon(golpe(0, .6, 1.1, 81), t0, -12.5, .15); p.pon(inverso(1.), F_ - 1., -24, .3)
    P.append((p, ((0, 1), (F_ - .03, 1), (F_ + .3, 0)), -12.6))

    # «Y entonces llega él» · crece hasta el casco y, en vez de estallar, se encoge: una sola nota, y ni eso
    tk, (c1, c2, c3), grito = T['cresta'], CO['cresta'], FU['cresta']; c = c1 + .16; p = Parte(tk, c3, -16, .15, 2.6, .35, 10); e = [(tk, 26), (c1 - .4, 88), (c, 125), (c + .12, 56), (c2, 44), (c3 - .12, 10), (c3, 0)]
    p.toca('tremolo', [(tk + .1, c - tk - .1, k, 90) for k in (46, 53, 58, 62, 65)] + [(c, c2 - c, k, 90) for k in (48, 55, 64)], -18, -.1, e); p.toca('coro', [(tk + .1, c - tk - .1, k, 92) for k in (58, 62, 65)], -18.5, .1, e); p.toca('trombones', [(tk + .5, c - tk - .5, 46, 92), (tk + 1.1, c - tk - 1.1, 53, 100)], -20, .3, e)
    p.toca('timbal', redoble(tk + .3, c - .02, 45, 16, 118, p=2.2) + [(c, 1., 36, 118)], -17); p.toca('violin', [(c, c3 - c, 93, 84), (c2, c3 - c2, 92, 80)], -22, -.2, e, azar=0); p.pon(inverso(1.5), c - 1.5, -19, .3); P.append((p, ((0, 1), (c3 - .02, 1), (c3 + .05, 0)), -15))

    # el último galope, en fa y con toda la cuerda; el quinto compás gira a la dominante de casa y El Pilar se abre en re mayor
    tg, ve, para, quieto, tA = T['galope'] + .05, FU['pilar'], T['pilar'] + 2.1, T['pilar'] + 2.9, T['ana']; b = (ve - tg) / 5; q = b / 3; cs = ['F', 'Dm', 'Bb', 'C', 'A7']; p = Parte(tg - .1, tA, -14, .3, 3.2, .38, 16)
    mel = pon(TEMA, q, tg, 3, 100, 1., 0, 9) + [(tg + 9 * q, 2 * q, 79, 100), (tg + 11 * q, q, 76, 98), (tg + 12 * q, q, 76, 104), (tg + 13 * q, q, 79, 108), (tg + 14 * q, q, 85, 114), (ve, 2.3, 86, 112)]; e = [(tg, 104), (ve - .4, 118), (ve, 125), (para, 82), (quieto, 44), (tA - .12, 0)]
    p.toca('cuerda', mel, -14, -.35, e); p.toca('violin', mel, -17, -.2, e); p.toca('violin', [(t, d, k - 12, v) for t, d, k, v in mel], -17, -.1, e); p.toca('trompas', colchon(cs, tg, b, 53, 65, 92) + pon(frase('0 1.5 D4|1.5 .5 E4|2 1 F#4|3 3 A4'), .40, ve, 0, 116), -18, .1, e)
    p.toca('chelo', [(tg + i * b, b, k, 96) for i, k in enumerate((45, 50, 46, 48, 49))] + [(ve, 2.3, 50, 96)], -19, .4, e); p.toca('bajos', raices(cs, tg, b, 29, 92, .96) + [(ve, 2.3, 26, 110), (ve, 2.3, 38, 100)], -18, .3, e); p.toca('chelos', ostinato(cs, tg, b, 41, 82, (0, 1, 1, 2, 1, 1)), -21, .45, e)
    p.toca('coro', colchon(cs[3:], tg + 3 * b, b, 55, 67, 84) + [(ve, 2.3, k, 112) for k in (50, 57, 62, 66, 69, 74)], -17.5, 0, e); p.toca('trompetas', [(ve, 1.5, k, 96) for k in (69, 74, 78)], -22, -.25, e); p.toca('arpa', [(tg + (i + j / 6) * b, .5, (acorde(c, 53, 84) * 2)[j], 78) for i, c in enumerate(cs) for j in range(6)] + [(ve - .3 + i * .03, 2, k, 96) for i, k in enumerate((50, 54, 57, 62, 66, 69, 74, 78, 81, 86))], -25, .5, e)
    p.toca('timbal', [(tg, .8, 41, 92), (tg + 2 * b, .6, 46, 80), (tg + 3 * b, .6, 48, 86)] + redoble(tg + 4 * b, ve - .02, 45, 30, 116) + [(ve, 1.4, 38, 118)], -18); p.toca('campanas', [(ve, 2.5, 62, 112), (ve, 2.5, 74, 100)], -23, .2); p.bate([(ve, 49, 104), (ve, 57, 90)], -23); p.pon(golpe(0, .4, .9, 82), ve, -15, .2)
    P.append((p, ((0, .8), (tg, 1), (tA - .3, 1), (tA - .02, 0)), -13.4))

    # cae la corona: redoble de circo, y la rondalla arranca debajo de la voz
    cae, tF, te = FU['corona'], T['final'], T['foso']; p = Parte(T['corona'], cae, -20, .3, 1.8, .3, 7); p.toca('timbal', redoble(T['corona'] + .05, cae - .01, 45, 24, 116), -18); p.bate([(T['corona'] + .05 + i * .045, 38, 20 + 70 * (i / 18) ** 1.8) for i in range(int((cae - T['corona'] - .06) / .045))], -21, .1)
    p.toca('tremolo', [(T['corona'] + .05, cae - T['corona'] - .06, k, 84) for k in (57, 61, 64)], -23, -.2, [(T['corona'], 30), (cae, 118)]); P.append((p, ((0, 1), (cae - .012, 1), (cae, 0)), -18.5))

    # la jota entera, y sin final: dos compases de arranque, cinco de tema y coda a todo trapo… y el último acorde no llega nunca
    b0, b = (tF - cae) / 2, (te - tF) / 5; q0, q = b0 / 3, b / 3; t0 = cae; p = Parte(t0, te, -13, .1, 2.7, .27, 19); D_ = te - t0 + .05; cs = ['D', 'D', 'G', 'D', 'A7']; ln = [38, 45, 43, 42, 45]
    mel = pon(TEMA, q, tF, 0, 114, desde=-1, hasta=6) + pon(CODA, q, tF + 2 * b, 0, 118, hasta=9); mel[0] = (tF - q0, q0 * .94, 69, 104); rel = lambda ns: [(t - t0, d, k, v) for t, d, k, v in ns]; seg2 = lambda ns: [(t, d, TERCERA.get(k, k - 5), v - 8) for t, d, k, v in ns]
    comp = [(t0 + i * b0, q0, c, .62) for i, c in enumerate(('D', 'A7'))] + [(tF + i * b, q, c, 1.) for i, c in enumerate(cs)]                                                                                                # (cuándo, negra, acorde, fuerza)
    p.pon(punteo(rel(mel), D_, 'bandurria', -.55, 14.5, 1), t0, -14.8, .6); p.pon(punteo(rel(seg2(mel)), D_, 'bandurria', .5, 15.2, 2), t0, -18.5, .6); p.pon(punteo(rel([(t, d, k - 12, v) for t, d, k, v in mel]), D_, 'laud', .15, 13.6, 3), t0, -18, .6)
    for pan, sem, niv in ((-.8, 11, -18.5), (.8, 12, -18.5), (0, 13, -20.5)): p.pon(rasgueo([(t - t0 + z * q_, guit(c)[(0 if z == 0 else 2):], f * v, d, s) for t, q_, c, f in comp for z, v, d, s in ((0, 1, 1, .2), (1, .7, 1, .07), (1 + 1 / 3, .55, -1, .07), (1 + 2 / 3, .6, 1, .07), (2, .85, 1, .16))], D_, 'guitarra', pan, sem), t0, niv, .5)
    p.pon(castanuelas([(t - t0 + z * q_, v * f) for t, q_, c, f in comp for z, v in (((0, 1), (1, .5), (1 + 1 / 3, .5), (1 + 2 / 3, .62), (2, .85)) if c != 'A7' or f < 1 else [(0, 1)] + [(.5 + j / 5, .45 + .05 * j) for j in range(12)])], D_), t0, -17.5, .5); p.pon(palmas([(t - t0 + z * q_, v * f) for t, q_, c, f in comp for z, v in ((0, 1), (2, .55))], D_, gente=26), t0, -20, .6)
    p.toca('trompetas', [(cae, .3, k, 104) for k in (69, 74, 78)] + mel[1:], -14.5, -.25); p.toca('trompas', [(cae, .4, k, 104) for k in (57, 62, 66)] + [(t, d, k - 12, v) for t, d, k, v in mel[1:]], -17, -.05); p.toca('cuerda', [(t, d, k + 12 if k < 81 else k, v) for t, d, k, v in mel[1:]], -18, -.5)
    p.toca('cuerda', [(t + z * q_, q_ * .7, k, 92 * (.8 if f < 1 else 1)) for t, q_, c, f in comp for z in (1, 2) for k in acorde(c, 55, 70)], -23.5, .3); p.toca('trombones', [(cae, .3, k, 108) for k in (45, 50, 54)] + [(tF + i * b, q * (1.6 if i < 4 else 2.7), k, 114) for i, c in enumerate(cs) for k in acorde(c, 45, 58)], -19, .35)
    p.toca('tuba', [(tF + i * b, q * 1.5, k - 12 if k > 40 else k, 114) for i, k in enumerate(ln)], -19, .2); p.toca('chelos', [(cae, .5, 38, 104), (cae + b0, .5, 45, 90)] + [(tF + (i + z / 3) * b, q * .85, k + o, v) for i, k in enumerate(ln) for z, o, v in ((0, 0, 114), (1, 7 if k in (38, 43, 45) else 0, 86), (2, 12 if k < 45 else 0, 92))], -18.5, .4)
    p.toca('coro', [(tF + i * b, b * .98, k, 118) for i, c in enumerate(cs) for k in acorde(c, 50, 74)], -17, 0, [(t0, 90), (tF, 110), (te - b, 118), (te, 127)]); p.toca('timbal', [(cae, .6, 38, 118)] + redoble(tF - b0 * .9, tF - .04, 45, 44, 116) + [(tF + i * b, .5, k, 122) for i, k in enumerate((38, 38, 43, 38, 45))] + [(tF + (i + 2 / 3) * b, .25, 45, 90) for i in range(4)] + redoble(te - b * .8, te, 45, 70, 126), -14.5, .1)
    p.toca('taiko', [(cae, .6, 36, 116)] + [(tF + (i + z) * b, .4, k, v) for i in range(5) for z, k, v in ((0, 36, 120), (.5, 38, 80))], -15.5); p.bate([(cae, 49, 108), (tF, 49, 124), (tF, 57, 114), (tF + 2 * b, 49, 112), (te - b, 57, 104)] + [(tF + (i + z / 3) * b, 38, v) for i in range(4) for z, v in ((0, 72), (1, 46), (4 / 3, 40), (5 / 3, 44), (2, 62))] + [(te - b + i * b / 14, 38, 56 + 5 * i) for i in range(14)], -19)
    p.toca('campanas', [(tF, 2, 74, 112), (tF, 2, 62, 112), (tF + 2 * b, 2, 79, 104), (tF + 3 * b, 2, 69, 104)], -20, .3); p.toca('glock', [(t, d, k + 12, v - 10) for t, d, k, v in mel[1:]], -25, -.3); p.toca('flautin', [(t, d * .8, k + 12, v - 10) for t, d, k, v in mel if t >= tF + 2 * b - .01], -23, .5)
    p.jota = True; P.append((p, ((0, 1), (te - .003, 1), (te, 0)), -10.8)); return P

def repisa(x, f, d):
    """sube o baja d dB lo que queda por encima de f"""
    return x + causal(x, 'highpass', f) * (db(d) - 1)
def musica():
    y = np.zeros((n(DUR), 2)); R = [(p, a, l, 0.) for p, a, l in partes_nuevas()] + ([] if A.jaca else [(p, a, l, nuevo(p.t0) - p.t0) for p, a, l in partes_viejas()])
    with ThreadPoolExecutor(3) as ex:
        for p, auto, nivel, va in R:
            jota = getattr(p, 'jota', False); x = sin_sub(p.suena(ex)); x = x + causal(x, 'bandpass', [70, 190]) * .35
            if jota: x = repisa(repisa(x + causal(x, 'bandpass', [110, 330]) * .45, 2600, -3.5), 7500, -4)
            if getattr(p, 'brama', 0): c = x / np.abs(x).max(); x = x + pa(np.tanh(c * 5), 2600) * np.abs(x).max() * .5 * p.brama      # el metal, pasado de vueltas
            x = recorta(x, p.t0, *auto); g = nivel - momento(x)
            if jota: x = S.limita(x * db(g), -3.2, 7); g = 0                                            # los picos del parche se doman aquí
            mete(y, x, p.t0 + va, db(g))
    return y

# ---------- voz y mezcla ----------
FRASES = (  # principio y fin de cada frase en el primer guion, y a qué altura va (dB sobre la normal)
    (5.40, 7.95, 0), (8.25, 9.55, 0), (9.65, 11.85, 0), (12.08, 12.75, -1), (13.05, 14.40, .5), (14.55, 16.15, 0), (16.38, 19.85, 0), (20.15, 22.6, -.5), (22.98, 24.95, -1), (25.22, 28.62, 0), (28.85, 30.1, 0), (30.22, 30.95, 0), (30.96, 31.45, -.5), (31.75, 33.1, 0), (33.34, 34.45, 3.6), (34.5, 35.03, -.5), (35.04, 35.95, -1), (36.15, 39.05, 0), (39.12, 39.58, 0), (39.59, 39.95, -1),
    (40.13, 41.8, 0), (41.84, 43.15, 0), (43.3, 44.02, 0), (44.1, 46.85, 0), (46.95, 49.06, .5), (49.07, 51.18, 0), (51.2, 52.05, -.5), (52.18, 52.89, -.5), (52.9, 53.68, -.5), (53.78, 59.65, 0), (59.88, 61.75, 0), (61.76, 62.98, -.5), (63.5, 64.02, -1), (64.2, 65.05, -1), (65.94, 66.35, -1.5), (66.58, 68.8, 0), (69.86, 71.45, 3.4))
FRASES = [(reloj_voz(a), reloj_voz(a) + b - a, d) for a, b, d in FRASES] if not A.jaca else []
def nivel_voz(x):
    """altura de una frase: percentil 90 de su RMS de 40 ms"""
    k = n(.04); e = np.sqrt(np.convolve(mono(x) ** 2, np.ones(k) / k, 'same')[::200]); return 20 * np.log10(np.percentile(e[e > e.max() * .03], 90) + 1e-9)
def voz():
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', A.narracion, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True); v = np.frombuffer(r.stdout, np.float32).astype(np.float64); v = pb(v, 80); v = v + pbanda(v, 2400, 5600, 1) * .22 - pbanda(v, 220, 420, 1) * .10
    x = np.zeros(n(DUR)); t = np.arange(len(x)) / SR; pts = []
    for a, b, s in VOZ: c = v[n(a):n(b)].copy(); k = n(.010); c[:k] *= np.linspace(0, 1, k); c[-k:] *= np.linspace(1, 0, k); i = n(a + s); x[i:i + len(c)] += c[:len(x) - i]          # cada trozo, a su sitio y sin estirar
    for a, b, d in FRASES: g = np.clip(-17 + d - nivel_voz(x[n(a):n(b)]), -12, 11); pts += [(a + .02, g), (b - .02, g)]
    tp, gp = zip(*pts); x = x * db(np.interp(t, tp, gp))
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 12, 'low', fs=SR, output='sos'), x ** 2).clip(1e-12)); L = 20 * np.log10(e); red = np.maximum(0, L + 17) * .45; x = x * db(-red)                   # compresor suave 1,8:1
    y = est(x); s = S.reverb(y * .5, .8, .10, 300, 5000, .018)[:len(y)] - y * .5; y = y + s; return y * db(-11 - momento(y))

def presencia(x, k=.12):
    """energía de 300 a 4000 Hz, suavizada"""
    b = signal.sosfiltfilt(signal.butter(4, [300, 4000], 'band', fs=SR, output='sos'), x, axis=0); w = n(k); return np.convolve((b ** 2).mean(1), np.hanning(w) / np.hanning(w).sum(), 'same')
# (segundo, cuánto dura, cuánto se libra de agacharse): el ataque de los golpes que coinciden con la voz, y la música justo antes de callarse
ASOMA = [(nuevo(a), d, q) for a, d, q in ((13.09, .045, .8), (22.46, .09, 1), (22.69, .22, 1), (29.89, .08, .6), (33.36, .13, 1), (34.38, .10, .8), (35.49, .05, .5), (39.79, .05, .5), (41.19, .05, .7), (42.59, .05, .7), (43.14, .24, 1), (48.74, .06, .7), (49.94, .06, .7), (51.97, .23, 1), (54.49, .05, .7), (55.39, .05, .7), (56.19, .05, .7), (56.69, .05, .7), (57.99, .05, .5), (59.29, .05, .5), (66.30, .24, .85))]
ASOMA += [(T['salto'] - .08, .12, 1), (T['cresta'] + 1.42, .7, 1), (FU['pilar'] - .01, .05, .5), (FU['pilar'] + .33, .13, .8), (FU['corona'] - .005, .11, 1), (T['final'] - .02, .3, 1)]
def agacha(cama, v, margen=9.3, fondo=-26):
    """lo que suene bajo la voz queda margen dB por debajo de la frase entre 300 y 4000 Hz; los graves y los agudos bajan mucho menos"""
    N = len(v); t = np.arange(N) / SR; pv = presencia(v, .05); obj = np.full(N, 1.0); hay = np.zeros(N, bool)
    for a, b, d_ in FRASES:
        q = pv[n(a):n(b)]; on = np.flatnonzero(q > q.max() * .012); i, j = n(a) + on[0] - n(.03), n(a) + on[-1] + n(.05); u = 10 * np.log10(np.mean(q[on])); obj[i:j] = u - margen - (1.5 if d_ > 3 else 0); hay[i:j] = True
    c = 10 * np.log10(presencia(cama, .10) + 1e-12); c = maximum_filter1d(c, n(.06)); g = np.where(hay, np.clip(obj - c, fondo, 0), 0.)
    g = np.minimum(g, .6 * minimum_filter1d(g, n(.46)))                                                   # en los huecos cortos entre frases la música no sube del todo: que no bombee
    h = n(.13); g = minimum_filter1d(g, h); k = np.hanning(h); g = np.convolve(np.pad(g, h, 'edge'), k / k.sum(), 'same')[h:-h]
    asoma = np.zeros(N)
    for a, d, q in ASOMA: asoma = np.maximum(asoma, q * np.interp(t, [a - .012, a, a + d, a + d + .045], [0, 1, 1, 0])); graves = np.convolve(np.pad(maximum_filter1d(asoma, n(.22)), h, 'edge'), k / k.sum(), 'same')[h:-h]
    g = g * (1 - asoma)
    g2 = np.maximum(g * .42, -8) * (1 - .6 * graves); f = lambda x: (lambda q: q * db(g)[:, None] + (x - q) * db(g2)[:, None])(pbanda(x, 260, 4600)); return f, g

def pico_real(x):
    return 20 * np.log10(max(np.abs(signal.resample_poly(x[i:i + SR * 5], 4, 1, axis=0)).max() for i in range(0, len(x), SR * 5)) + 1e-9)
def main():
    import soundfile as sf
    mus, E = musica(), X.capas(A.jaca); fx = sum(E.values()); sale = lambda k, x: sf.write(os.path.join(A.pistas, k + '.wav'), x.astype(np.float32), SR, subtype='FLOAT')
    e = 10 * np.log10(presencia(fx, .06) + 1e-9); fuerte = signal.sosfiltfilt(signal.butter(1, 6, 'low', fs=SR, output='sos'), np.clip((e + 27) / 12, 0, 1)); mus = mus * db(-3.0 * np.clip(fuerte, 0, 1))[:, None]     # la música se aparta un poco de los golpes
    if A.jaca: k, v = (lambda x: x), np.zeros_like(mus)
    else: v = voz(); k, g = agacha(mus + fx, v)
    cama = k(mus + fx)
    if not A.jaca:                                                                                                                     # los tres silencios: antes del golpe, antes de ¡JAIME! (solo queda el aire) y el corte al foso
        a, b = n(T['hierba'] - .3), n(FU['hierba'] - .003); k_ = n(.006)
        for x in [cama, v]: x[a - k_:a] *= np.linspace(1, 0, k_)[:, None]; x[a:b] = 0
    mz = S.limita((cama + v) * db(3 if A.jaca else 0), -1.9, 5);      # sola, la de Jaca sube un poco
    mz[-n(.02):] *= np.linspace(1, 0, n(.02))[:, None]; assert len(mz) == n(DUR)
    for q, x in E.items(): sale(q, k(x))
    sale('musica', k(mus)); sale('voz', v); sale('cama', cama); sale('mezcla', mz)
    fin = A.salida or os.path.join(S.MEDIA, 'jaca.mp3' if A.jaca else 'ana.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', '-metadata', 'title=' + ('Jaca' if A.jaca else 'Ana de Aragón'), fin], input=mz.astype(np.float32).tobytes(), check=True)
    print(fin, os.path.getsize(fin) // 1024, 'KB ·', round(S.lufs(mz), 1), 'LUFS · pico real', round(pico_real(mz), 2), 'dBTP')
if __name__ == '__main__': main()
