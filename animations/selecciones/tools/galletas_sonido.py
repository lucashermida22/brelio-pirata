#!/usr/bin/env python3
"""Banda sonora de «No vendemos galletas» (teclas ana, nana y jaca): música, efectos y mezcla. Los tiempos se leen de galletas/tiempos.json.

Un solo tema, GALLETAS, una jota nuestra que se va disfrazando: flauta de documental, fanfarria, pizzicato de puntillas, rondalla a la carrera, juego de
mesa, isla tranquila, vals de costura y caja de música. En «ronda» suena el estribillo de la grabación que trajo Joan («Finale con tutti», La Ronda de
Boltaña), sin tocarle ni el tono ni la velocidad: dieciséis compases desde el segundo RONDA_DESDE del fichero, que empieza justo con el compás.

  python galletas_sonido.py            → media/selecciones/galletas.mp3 (entera) y galletas-jaca.mp3 (hasta «finJaca», con su acorde final)
  opciones: [--pistas /tmp/galletas] [--tomas …/ana/galletas/tomas] [--ronda otra.mp3] [--ronda-desde 191.08] [--partida otra.mp3] [--partida-desde 0]

El original completo no está en el repo. --ronda-desde es el segundo del fichero que cae al empezar la escena: para otro trozo, basta con cambiarlo.
Si cambian los tiempos, basta con volver a lanzarlo. En --pistas quedan las pistas sueltas (musica, ronda, efectos, voces, ambiente) y la mezcla.
Necesita lo mismo que ana_musica.py: numpy, scipy, soundfile, mido, FluidSynth, MuseScore General y FluidR3.
"""
import argparse, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); BASE = '/mnt/project-files/selecciones'
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--pistas', default='/tmp/galletas'); ap.add_argument('--tomas', default=f'{BASE}/ana/galletas/tomas')
RONDA_DESDE = 191.08                                                         # el compás de antes del último estribillo completo
ap.add_argument('--ronda', default=f'{BASE}/audio/originales/finale-con-tutti-original.mp3'); ap.add_argument('--ronda-desde', type=float, default=RONDA_DESDE)
ap.add_argument('--narracion', default=f'{BASE}/ana/narracion-toma.mp3')
ap.add_argument('--partida', help='otra música para la pelea, en vez de la nuestra'); ap.add_argument('--partida-desde', type=float, default=0.)
A = ap.parse_args(); sys.argv = [sys.argv[0], '--pistas', A.pistas]            # ana_musica.py lee sus opciones al importarse
import numpy as np, soundfile as sf
import sonido as S, ana_efectos as X, ana_musica as M
from sonido import SR, n, tt, est, pa, pb, pbanda, db, momento, barrido, paneo
from ana_musica import CAJAS, caja, pulsa, Parte, frase, pon, punteo, rasgueo, guit, castanuelas, palmas, redoble, ostinato, colchon, raices, acorde, mete, repisa
from ana_efectos import golpe, inverso, env, metal, din, tintin, aire, roce, terrones, toma, sin_sub, valle

J = json.load(open(os.path.join(AQUI, '..', 'galletas', 'tiempos.json'))); G = J['golpes']; FIN, JACA = J['fin'], J['finJaca']; F, CAN, EN = J['partida'], J['cancion'], J['entrada']
E0 = {k: a for k, (a, b) in J['escenas'].items()}; E1 = {k: b for k, (a, b) in J['escenas'].items()}

# ---------- tomas ----------
_T = {}
def lee(ruta):
    if ruta not in _T:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True); _T[ruta] = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return _T[ruta]
def trozo(x, a=0., b=None, ent=.003, sal=.04): return S.bordes(x[n(a):n(b) if b else None], ent, sal)
def mia(k, a=0., b=None, **q): return trozo(lee(os.path.join(A.tomas, k + '.mp3')), a, b, **q)
def otra(k, a=0., b=None, **q): return trozo(lee(f'{BASE}/{k}.mp3'), a, b, **q)
def tono(x, k):
    """la toma más aguda (k > 1) o más grave, con su velocidad"""
    i = np.arange(0, len(x) - 1, k); return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)

# ---------- el tema, en negras: cuatro versos de cuatro compases ----------
VERSOS = [frase('0 1 A4|1 2 A4|3 2 D5|5 1 D5|6 2 A4|8 2 D5|10 2 A4'), frase('0 1 D5|1 2 D5|3 2 F#5|5 1 F#5|6 1 A5|7 2 E5|9 3 C#5'),
          frase('0 1 C#5|1 2 E5|3 2 E5|5 1 F#5|6 1 G5|7 1 F#5|8 2 E5|10 2 E5'), frase('0 1 E5|1 2 E5|3 3 E5|6 1 F#5|7 1 D5|8 1 C#5|9 3 D5')]
ACORDES = [['D', 'D', 'D', 'D'], ['D', 'D', 'A7', 'A7'], ['A', 'A', 'A7', 'A'], ['A', 'A7', 'A7', 'D']]
def versos(*cuales): return [(t + 12 * i, d, k) for i, v in enumerate(cuales) for t, d, k in VERSOS[v]], [c for v in cuales for c in ACORDES[v]]
M.INST.update({'acordeon': ([(21, 'ms', -4, 1), (21, 'fl', 5, .8)], .01), 'gaita': ([(109, 'ms', 0, 1), (109, 'fl', 4, .5)], .01), 'marimba': ([(12, 'ms', 0, 1), (12, 'fl', 3, .5)], .004),
               'armonica': ([(22, 'ms', 0, 1), (22, 'fl', 5, .4)], .012), 'vibrafono': ([(11, 'ms', 0, 1)], .004), 'bajo_maquina': ([(38, 'ms', 0, 1), (87, 'fl', 0, .4)], .003), 'maquina': ([(80, 'ms', 0, 1), (80, 'fl', 7, .5)], .003), 'bajo_dedo': ([(32, 'ms', 0, 1), (32, 'fl', 0, .5)], .004)})
def rondalla(p, mel, cs, t0, q, niv=-17, gaita=False):
    """bandurria, laúd, acordeón, guitarras y castañuelas en 3/4; mel en negras"""
    seg = len(cs) * 3 * q + .3; ns = pon(mel, q, 0, 0, 108)
    p.pon(punteo(ns, seg, 'bandurria', -.45, 14.5, 1), t0, niv, .5); p.pon(punteo([(t, d, k - 12, v) for t, d, k, v in ns], seg, 'laud', .4, 13.6, 2), t0, niv - 3, .5); p.toca('acordeon', pon(mel, q, t0, 0, 100, .85), niv - 2, .15)
    for pan, sem in ((-.75, 11), (.75, 12)): p.pon(rasgueo([((i * 3 + z) * q, guit('A7' if c == 'A' else c)[(0 if z == 0 else 2):], v, d, s) for i, c in enumerate(cs) for z, v, d, s in ((0, 1, 1, .16), (1, .65, 1, .06), (1.5, .5, -1, .06), (2, .8, 1, .12))], seg, 'guitarra', pan, sem), t0, niv - 4, .5)
    p.pon(castanuelas([((i * 3 + z) * q, v) for i in range(len(cs)) for z, v in ((0, 1), (1, .5), (1.5, .55), (2, .85))], seg), t0, niv - 5, .5)
    p.toca('bajos', [(t0 + (i * 3 + z) * q, q * .8, k, v) for i, c in enumerate(cs) for z, k, v in ((0, 38 if c == 'D' else 33, 108), (2, 45 if c == 'D' else 40, 84))], niv - 3, .1)
    if gaita: p.toca('gaita', pon(mel, q, t0, 0, 96, 1.), niv - 5, -.1); p.toca('gaita', [(t0, seg - .3, k, 80) for k in (50, 57)], niv - 9, .1)

def yema(notas, seg, pan=0., semilla=1):
    """guitarra de nailon tocada con la yema: ataque redondo, y la cuerda suena hasta que se apaga. notas (t, dur, midi, vel 0..127)"""
    g = np.random.default_rng(semilla); y = np.zeros((n(seg + 1), 2))
    for t, d, k, v in notas:
        f = 440 * 2 ** ((k - 69) / 12); x = pulsa(f, d + .25, .8, float(np.interp(k, [40, 78], [6.5, 3.6])), g.uniform(.2, .3), g); x = pa(x, 900 + 14 * v, 1); x[:n(.006)] *= np.sin(np.linspace(0, np.pi / 2, n(.006))) ** 2
        x *= np.interp(np.arange(len(x)) / SR, [0, d, d + .25], [1, .8, 0]); mete(y, paneo(x / (np.sqrt((x[:n(.3)] ** 2).mean()) + 1e-9) * v / 110, pan), t)
    return caja(y, CAJAS['guitarra'])
def sum_golpes(ts, seg):
    """semillas: un huevo de percusión, flojito"""
    y = np.zeros((n(seg) + n(.2), 2)); r = np.random.default_rng(53)
    for t, v in ts: x = tt(.09); mete(y, est(pb(r.standard_normal(len(x)), 5000) * np.minimum(1, x / .02) * np.exp(-x / .025)), t, v)
    return y

# ---------- la partitura ----------
PELEA = [('Dm', '0 1.5 D5|1.5 .5 A4|2 1 F5|3 1 E5'), ('Bb', '0 2.5 D5|2.5 .5 C5|3 1 D5'), ('F', '0 1.5 C5|1.5 .5 A4|2 1 F5|3 1 G5'), ('C', '0 1 E5|1 .5 D5|1.5 .5 C5|2 2 G5'),
         ('Dm', '0 1.5 A5|1.5 .5 G5|2 1 F5|3 1 E5'), ('Bb', '0 1.5 F5|1.5 .5 D5|2 2 A#5'), ('Gm', '0 1.5 G5|1.5 .5 F5|2 1 D5|3 1 G5'), ('A', '0 1 E5|1 1 C#5|2 1 E5|3 1 A5')]     # compases de 4/4, en re menor
TRIADA = {'Dm': (38, 45, 50, 53, 57), 'Bb': (34, 41, 50, 53, 58), 'F': (41, 48, 48, 53, 57), 'C': (36, 43, 48, 52, 55), 'Gm': (31, 38, 50, 55, 58), 'A': (33, 40, 49, 52, 57)}
def pelea(a, mz, fin, li):
    """música de combate: tensión desde «listos», y desde «combate» bajo gordo que respira con el bombo, arpegio que no para, percusión grande y la melodía, que en la segunda mitad sube a metales y coro"""
    N = max(2, round((mz - a) / 1.58)); b = (mz - a) / N; q = b / 4; C = [PELEA[i % 8] for i in range(N - 1)] + [PELEA[7]]; mitad = (N + 1) // 2; seg = mz - a; p = Parte(li, fin, -14, .2, 1.6, .2, 41); K = M.M; r = np.random.default_rng(41)
    mel = [(a + (i * 4 + t) * q, d * q * .92, k, 118 if t == 0 else 106) for i, (_, f) in enumerate(C) for t, d, k in frase(f)]; una = [x for x in mel if x[0] < a + mitad * b - .01]; dos = [x for x in mel if x[0] >= a + mitad * b - .01]; H = np.zeros((n(seg) + n(1), 2)); B, L, D, V = (H.copy() for _ in range(4))
    for i, (c, _) in enumerate(C):
        t3 = TRIADA[c]
        for j, l in ((0, .7), (.75, .2), (1.5, .45), (2, .7), (2.75, .2), (3, .3), (3.5, .45)):                                       # bajo: sierra con el filtro que se abre
            d = l * q * 1.3; x = K.oscila(K.hz(t3[0]), d, 3, .006, 900 if j else 1500, 7) + .8 * est(np.sin(2 * np.pi * K.hz(t3[0]) * tt(d))); mete(B, x * K.adsr(len(x), .004, .12, .6, .03), (i * 4 + j) * q)
        for j in range(16): k = (t3[2:] + (t3[2] + 12,))[(0, 2, 1, 3, 2, 1, 3, 2)[j % 8]] + 12; x = K.oscila(K.hz(k), q * .24, 3, .008, 2600 + 3200 * (i * 16 + j) / (N * 16), 8); mete(L, x * K.adsr(len(x), .003, .05, .35, .02) * (1.2 if j % 4 == 0 else .8), (i * 4 + j / 4) * q)      # arpegio
        for j in (0, 1.5, 3) if i >= mitad else (0,): x = sum(K.oscila(K.hz(k + 12), q * .8, 5, .012, 5200, k) for k in t3[2:]); mete(V, x * K.adsr(len(x), .004, .16, .3, .05), (i * 4 + j) * q)                                      # golpes de acorde
        for j in (0, 2) if i < mitad else (0, 1, 2, 3): mete(D, K.bombo(), (i * 4 + j) * q, 1.)
        for j in (1, 3): mete(D, K.palma(), (i * 4 + j) * q, .55)
        for j in range(8): mete(D, K.plato(.09 if j % 2 else .03, .16), (i * 4 + j / 2) * q, .3 if j % 2 else .2)
    aire_ = K.bombeo(len(B), q * 2, 0, .6)
    p.pon(B * aire_, a, -20, .06); p.pon(L * aire_, a, -19.5, .25); p.pon(V * aire_, a, -19.5, .25); p.pon(D, a, -18, .1); p.pon(K.crash(), a, -20, .3); p.pon(K.crash(), a + mitad * b, -20, .3)
    p.toca('trompas', una + [(t, d, k - 12, v) for t, d, k, v in dos], -13.5, -.2); p.toca('trompetas', dos, -14, -.3); p.toca('coro', [(a + i * b, b * .98, k + 12, 112) for i, (c, _) in enumerate(C) if i >= mitad for k in TRIADA[c][2:]], -19)
    x = np.zeros_like(H)
    for t, d, k, v in mel: z = K.oscila(K.hz(k + 12), d, 5, .01, 5600, k); mete(x, z * K.adsr(len(z), .006, .2, .6, .05), t - a)
    p.pon(x, a, -17.5, .35); p.toca('chelos', [(a + (i * 4 + j / 2) * q, q * .4, TRIADA[c][0] + 12 * (j % 4 == 3), 112 if j % 4 == 0 else 90) for i, (c, _) in enumerate(C) for j in range(8)], -19, .35)
    p.toca('taiko', [(a + (i * 4 + w) * q, .3, k, v) for i in range(N) for w, k, v in ((0, 36, 124), (1.5, 36, 100), (2.5, 38, 96), (3, 36, 112), (3.5, 38, 90), (3.75, 38, 100))], -16.5)
    s0, u = li + .15, a - .03; x = tt(u - s0); w = x / (u - s0); f = 73.4 * 4 ** w; y = est(np.tanh(X.signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) + X.signal.sawtooth(2 * np.pi * np.cumsum(f * 1.505) / SR))); p.pon((pa(y, 2400) * .6 + pbanda(S.ruido(u - s0)[:len(x)], 1500, 7000) * .5) * (w ** 2)[:, None], s0, -19, .2)      # la cuenta atrás de la ronda
    p.toca('campanas', [(a - (3 - i) * q, .3, 74 if i < 3 else 81, 104) for i in range(3)], -21, 0, azar=0)
    ex = [(mz, 60), (fin, 124)]; p.toca('tremolo', [(mz, fin - mz, k, 110) for k in (45, 57, 61, 64, 67)], -17, 0, ex); p.toca('timbal', redoble(mz + .1, fin, 45, 40, 124), -16); m_ = tt(fin - mz); w = m_ / (fin - mz); p.pon(sum(K.oscila(K.hz(k), fin - mz, 5, .012, 6000, k) for k in (57, 61, 64, 69)) * (w ** 1.5)[:, None], mz, -19, .25)
    return p, ((0, 1), (fin, 1), (fin + .02, 0)), -13

RAIZ = {'Dm': 38, 'Bb': 34, 'C': 36, 'Gm': 31, 'A7': 33}; VUELTA = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'A7', 'A7']
def partes():
    """[(Parte, automatización, LUFS de su mejor momento)]"""
    P = []; g = G; e0, e1 = E0, E1
    # 1 · documental precioso, hasta que el ciervo levanta la cabeza
    a = g['aviso']; p = Parte(0, a, -22, .5, 2.8, .4, 1); q = .36; ex = [(0, 40), (1, 95), (a, 100)]
    p.toca('cuerda_lenta', [(0, a, k, 80) for k in (50, 57, 62, 66)], -22, -.2, ex); p.toca('flauta', pon(versos(1)[0], q, .25, 0, 88, hasta=6), -20, .2); p.toca('arpa', [(.25 + i * .18, 1.2, k, 72) for i, k in enumerate((50, 57, 62, 66, 69, 74, 69, 66, 62, 57, 62, 66)) if .25 + i * .18 < a - .1], -26, .4)
    P.append((p, ((0, 1), (a - .02, 1), (a + .01, 0)), -21))
    # lo mira. Lo mira mucho: puntillas y redoble
    s = g['salta']; p = Parte(g['habla'] + .9, s, -22, .2, 1.4, .22, 2); t = g['habla'] + 1.0; d = (s - .15 - t) / 6
    p.toca('pizz', [(t + i * d, .1, k, 84 + 6 * i) for i, k in enumerate((50, 53, 56, 59, 62, 65))], -21, -.2); p.toca('fagot', [(t + i * d, .12, k, 84 + 6 * i) for i, k in enumerate((38, 41, 44, 47, 50, 53))], -22, .3); p.toca('timbal', redoble(s - 1., s - .02, 45, 20, 118), -19)
    P.append((p, ((0, 1), (s - .02, 1), (s, 0)), -18))
    # 2 · entrada de superheroína; y todo se calla para la frase
    s, h, f, c = g['salta'], g['grito'], g['frase'], g['contador']; q = (f - .35 - h) / 6; b = 3 * q; p = Parte(s, f + .1, -13, .4, 2., .28, 3); mel = pon(versos(1)[0], q, h, 0, 118, desde=0, hasta=6); D = [(h, b * .9, 'D'), (h + b, b * .9, 'G')]
    p.toca('trompetas', [(s, h - s - .06, k, 108) for k in (69, 74)] + mel, -15, -.25); p.toca('trompas', [(s, h - s - .06, k, 108) for k in (57, 62)] + [(t, d, k - 12, v) for t, d, k, v in mel], -16, -.1); p.toca('trombones', [(t, d, k, 116) for t, d, c_ in D for k in acorde(c_, 43, 58)] + [(s, .4, 45, 110)], -17, .35)
    p.toca('cuerda', [(s + (h - s) * i / 9, .08, k, 100) for i, k in enumerate((62, 64, 66, 67, 69, 71, 73, 74, 76))] + [(t, d, k + 12, v) for t, d, k, v in mel], -19, -.4); p.toca('tuba', [(h, b * .8, 38, 116), (h + b, b * .8, 43, 116)], -19, .2); p.toca('coro', [(h, 2 * b, k, 112) for k in (62, 66, 69, 74)], -19)
    p.toca('timbal', redoble(s, h - .03, 45, 70, 122) + [(h, .5, 38, 126), (h + b, .5, 43, 118), (h + 2 * b - q, .3, 45, 112)], -15); p.bate([(s, 49, 104), (h, 57, 124), (h, 49, 124), (h, 36, 124), (h + b, 36, 110)] + [(h + (i + .5) * b, 38, 116) for i in (0, 1)], -16); p.toca('trompetas', [(h + 2 * b, .14, k, 122) for k in (74, 78, 81)], -17); p.toca('trombones', [(h + 2 * b, .14, k, 122) for k in (38, 50, 57)], -17)
    P.append((p, ((0, 1), (h + 2 * b + .14, 1), (f - .06, 0)), -11.5))
    # el contador: paseíllo de puntillas con la melodía, como quien ya lo ha dicho muchas veces
    fin = e1['ana']; q = (fin - f - 1.0) / 12; p = Parte(f + .9, fin + .1, -20, .5, 1.2, .2, 4); t0 = f + 1.0; mel, cs = versos(0)
    p.toca('pizz', pon(mel, q, t0, 0, 98, .5), -20, -.25); p.toca('fagot', [(t0 + i * 3 * q, .16, k, 96) for i, k in enumerate((38, 45, 38, 45))], -21, .3); p.toca('pizz', [(t0 + (i * 3 + z) * q, .1, k, 70) for i in range(4) for z in (1, 2) for k in (62, 66)], -26, .35); p.toca('xilofono', pon(mel, q, t0, 12, 78, .4), -27, .1)
    P.append((p, ((0, 1), (fin, 1), (fin + .2, 0)), -19.5))
    # 3 · se la regala: clarinete a escondidas, y al morder sube de nivel
    a, m1, cr, av, z1 = e0['regala'], g['muerde1'], g['crece1'], g['avisos'], e1['regala']; q = (m1 - .25 - a) / 8; p = Parte(a, m1, -22, .4, 1.4, .24, 5)
    p.toca('clarinete', pon(versos(1)[0], q, a + .05, -12, 84, .7, hasta=8), -20, .2); p.toca('pizz', [(a + .05 + i * q, .1, k, 78) for i, k in enumerate((38, 45, 50, 45, 38, 45, 50, 49))], -22, -.25); P.append((p, ((0, 1), (m1 - .1, 1), (m1, 0)), -20))
    p = Parte(m1 + .1, av, -18, .8, 1.8, .3, 6); esc = (62, 66, 69, 74, 78, 81, 86, 90)
    p.toca('arpa', [(cr + i * .05, 1.2, k, 92) for i, k in enumerate(esc)], -19, .2, azar=.002); p.toca('celesta', [(cr + .1 + i * .05, .8, k + 12, 84) for i, k in enumerate(esc[2:])], -22, -.2, azar=.002); p.toca('cuerda', [(cr, av - cr - .3, k, 90) for k in (62, 66, 69, 74)], -21, -.1, [(cr, 40), (cr + .6, 110), (av - .3, 60)]); p.toca('glock', pon(versos(1)[0], .16, cr + .55, 12, 92, .8, desde=1, hasta=9), -21, .3)
    P.append((p, ((0, 1), (av - .15, 1), (av, 0)), -18.5))
    # los otros también tienen preguntas: trémolo que crece hasta la estampida
    es = g['estampida']; p = Parte(av + .5, es, -19, .2, 1.8, .3, 7); ex = [(av, 24), (es - .06, 124)]; p.toca('tremolo', [(av + .6, es - av - .62, k, 92) for k in (45, 55, 61, 64)], -20, -.2, ex); p.toca('chelos', [(av + .6 + i * .12, .08, 45 if i % 2 else 46, 70 + 3 * i) for i in range(int((es - av - .65) / .12))], -20, .35, ex); p.toca('timbal', redoble(es - .9, es - .02, 45, 20, 124), -17)
    P.append((p, ((0, 1), (es - .015, 1), (es, 0)), -17.5))
    # 4 · se la llevan: la rondalla a la carrera
    ja, uh, z = g['jaca'], g['ultimaHora'], JACA; q = (ja - es) / 15; mel, cs = versos(0, 1); mel = [x for x in mel if x[0] < 15]; p = Parte(es, ja, -14, .4, 1.5, .2, 8)
    rondalla(p, mel, cs[:5], es, q, -16); p.toca('tuba', [(es + i * 3 * q, q, 38 - 12 * (i == 4), 110) for i in range(5)], -20, .2); p.toca('trompas', [(es + (i * 3 + w) * q, q * .5, k, 90) for i in range(5) for w in (1, 2) for k in (57, 62, 66)], -22, .3); p.toca('flautin', pon(mel, q, es, 12, 96, .6), -22, .4)
    p.bate([(es, 49, 116)] + [(es + (i * 3 + w) * q, 38, v) for i in range(5) for w, v in ((0, 60), (1, 80), (1.5, 50), (2, 84))], -21); p.toca('timbal', redoble(ja - .7, ja - .02, 45, 30, 116), -18); P.append((p, ((0, 1), (ja, 1), (ja + .25, 0)), -14))
    # Jaca desde arriba: la misma melodía, ancha
    q = (z - .5 - ja) / 12; mel, cs = versos(1); p = Parte(ja, z + .1, -15, 1.2, 3., .36, 9); b = 3 * q; cs = ['D', 'G', 'A7', 'A7']
    p.toca('cuerda', pon(mel, q, ja, 0, 104, 1.), -15, -.35); p.toca('violin', pon(mel, q, ja, 12, 92, 1.), -20, -.2); p.toca('trompas', pon(mel, q, ja, -12, 108, 1.), -16, .1); p.toca('chelos', ostinato(cs, ja, b, 38, 84), -20, .4); p.toca('bajos', raices(cs, ja, b, 28, 96, .96), -19, .3); p.toca('coro', colchon(cs, ja, b, 55, 69, 90), -21); p.toca('timbal', [(ja, .8, 38, 120)] + redoble(z - .7, z - .02, 45, 24, 100), -18); p.bate([(ja, 49, 112)], -20)
    p.toca('xilofono', [(uh + i * .085, .06, 81 if i % 3 else 86, 92) for i in range(10)], -23, .4, azar=0); P.append((p, ((0, 1), (z - .02, 1), (z + .12, 0)), -14))
    # 4 bis · la noticia va de boca en boca: el documental otra vez, muy serio; con el rey, fanfarria; con «¿Gratis?», se desinfla, y al gnomo le toca silencio
    a, k1, k2, k3, k4 = z, z + 4, z + 8.45, z + 10.15, z + 11.15; q = (k2 - .1 - a) / 24; b = 3 * q; mel, cs = versos(1, 3); p = Parte(a, k3 + .05, -17, .5, 2.6, .34, 45); ex = [(a, 50), (k1, 84), (k2, 124)]
    p.toca('cuerda_lenta', [(a + i * b, b, k, 84) for i, c in enumerate(cs) for k in acorde(c, 50, 70)], -20, -.2, ex); p.toca('trompas', pon(mel, q, a, -12, 96, 1.), -18, .15, ex); p.toca('flauta', pon([x for x in mel if x[0] < 12], q, a, 0, 80), -22, -.3); p.toca('bajos', raices(cs, a, b, 26, 90, .96), -21, .3, ex)
    p.toca('timbal', [(k1, .6, 38, 96)] + redoble(k1 + .9, k1 + 2.2, 38, 14, 110) + redoble(k2 - .6, k2 - .02, 45, 30, 122) + [(k2, .6, 38, 124)], -18); p.toca('chelos', ostinato(cs[4:], a + 4 * b, b, 38, 92), -21, .35)
    p.toca('trompetas', [(k2 + t, d, k, 118) for t, d in ((0, .11), (.13, .11), (.26, 1.35)) for k in (69, 74, 78)], -16, -.3); p.toca('trombones', [(k2 + t, d, k, 112) for t, d in ((0, .11), (.26, 1.35)) for k in (50, 57, 62)], -18, .35); p.toca('coro', [(k2 + .26, 1.35, k, 108) for k in (62, 66, 69, 74)], -20); p.bate([(k2, 49, 110), (k2 + .26, 57, 96)], -21)
    P.append((p, ((0, .5), (a + 6.9, .5), (a + 7.3, 1), (k3 - .02, 1), (k3 + .04, 0)), -15))        # bajo la narración, a la mitad
    p = Parte(k3, k4, -22, .1, 1.2, .2, 46); p.toca('fagot', [(k3 + .12 + i * .2, .13, k, 92) for i, k in enumerate((50, 49, 48, 47))], -21, .2); p.toca('pizz', [(k3 + .12 + i * .2, .1, k, 88) for i, k in enumerate((62, 61, 60, 59))], -22, -.2); P.append((p, ((0, 1), (k4 - .05, 1), (k4, 0)), -23))
    # 5 · todo Aragón detrás: silencio, ¡PAM! y galope en re menor
    z = E0['persecucion']; pm, ga, co = g['pam'], g['galletaaas'], g['congela']; p = Parte(z, pm, -20, .1, 2., .3, 10); ex = [(z, 40), (pm - .25, 124)]; p.toca('tremolo', [(z, pm - .22 - z, k, 90) for k in (38, 50, 57, 62)], -20, 0, ex); p.toca('timbal', redoble(z + .2, pm - .24, 38, 16, 120), -17); P.append((p, ((0, 1), (pm - .22, 1), (pm - .2, 0)), -17))
    N = round((co - pm) / .58); b = (co - pm) / N; q = b / 3; p = Parte(pm, co + .1, -12, .3, 2.2, .27, 11); low = M.menor(versos(0, 1)[0]); cs = (VUELTA * 3)[:N]; full = [(t + 24 * v, d, k) for v in range(3) for t, d, k in low if t + 24 * v < 3 * N]
    p.toca('trompas', pon(full, q, pm, -12, 116), -14.5, -.2); p.toca('trompetas', pon([x for x in full if x[0] >= 12], q, pm, 0, 110), -16.5, -.3); p.toca('trombones', [(pm + i * b, b * .45, k, 112) for i, c in enumerate(cs) for k in acorde(c, 45, 57)], -18, .35); p.toca('chelos', ostinato(cs, pm, b, 38, 100), -17, .35); p.toca('bajos', ostinato(cs, pm, b, 26, 100), -18, .3)
    p.toca('cuerda', [(pm + (i + j / 6) * b, b / 8, k, 84 + 14 * (j % 3 == 0)) for i, c in enumerate(cs) for j in range(6) for k in acorde(c, 69, 80)[:2]], -21, -.4); p.toca('coro', colchon(cs, pm, b, 57, 70, 108), -19); p.toca('taiko', [(pm + (i + w) * b, .3, k, v) for i in range(N) for w, k, v in ((0, 36, 120), (1 / 3, 38, 76), (2 / 3, 38, 92), (5 / 6, 38, 80))], -16); p.toca('timbal', [(pm + i * b, .4, {'Dm': 38, 'Bb': 46, 'C': 36, 'Gm': 43, 'A7': 45}[c], 114) for i, c in enumerate(cs)], -16); p.bate([(pm, 49, 122), (pm, 57, 118), (pm + 4 * b, 49, 104), (pm + 8 * b, 49, 108)], -19)
    ln, lf = EN['linea'], EN['lineaFin']; P.append((p, ((0, 1), (ln, 1), (lf - .3, .3), (lf + .1, 0)), -12))
    # la línea de luz cruza el prado: la misma melodía, al mismo paso, se pasa de la orquesta a la máquina recreativa
    p = Parte(pm, co + .1, -16, .1, 1., .1, 44); v = lambda t: t > ln - pm - .1; p.toca('maquina', [x for x in pon(full, q, pm, 12, 100, .7) if v(x[0] - pm)], -17, .2, azar=0); p.toca('bajo_maquina', [(pm + (i * 3 + j / 2) * q, q * .4, RAIZ[c] + 12 * (j % 2), 112 if j == 0 else 92) for i, c in enumerate(cs) for j in range(6) if v((i * 3 + j / 2) * q)], -18, 0, azar=0)
    p.bate([(pm + (i + w) * q, 42, 72 - 20 * (w > 0)) for i in range(3 * N) for w in (0, .5) if v((i + w) * q)] + [(pm + i * 3 * q, 36, 104) for i in range(N) if v(i * 3 * q)] + [(pm + (i * 3 + 2) * q, 38, 84) for i in range(N) if v((i * 3 + 2) * q)], -21); P.append((p, ((0, 0), (ln, 0), (lf - .2, 1), (co, 1), (co + .01, 0)), -15.5))
    # 6 · el tablero: un juego de mesa muy serio. A 132, en re dórico, y con la sinergia estalla en mayor
    a, si, li, z = co + .5, g['sinergia'], g['listos'], F['combate']; q = 60 / 132; p = Parte(a, si, -19, .5, 1.3, .18, 12); N = int(np.ceil((si - a) / q)); ac = ['Dm', 'Dm', 'G', 'G', 'Bb', 'Bb', 'C', 'C']; en = lambda t: t < si - .12
    p.toca('marimba', [(a + i * q / 2, .2, (acorde(ac[(i // 4) % 8], 57, 76) * 2)[(0, 2, 4, 1, 3, 2, 5, 1)[i % 8]], 84 + 14 * (i % 4 == 0)) for i in range(2 * N) if en(a + i * q / 2)], -18, -.3, azar=.002); p.toca('bajo_dedo', [(a + (i + w) * q, .2, M.m(ac[(i // 2) % 8][0] + '2') - (1 if 'Bb' == ac[(i // 2) % 8] else 0), v) for i in range(N) for w, v in ((0, 100), (.75, 76)) if en(a + (i + w) * q)], -20, .1, azar=.002)
    p.toca('vibrafono', pon(M.menor([(t, d, k) for t, d, k in versos(0, 1)[0]]), q / 2, a + 2 * q, 0, 86, .9, hasta=2 * (si - a - .4) / q - 4), -20, .3); p.bate([(a + i * q, 36, 92) for i in range(N) if i % 2 == 0 and en(a + i * q)] + [(a + (i + .5) * q, 42, 60) for i in range(N) if en(a + (i + .5) * q)] + [(a + i * q, 37, 80) for i in range(N) if i % 2 and en(a + i * q)], -22)
    P.append((p, ((0, 1), (si - .1, 1), (si, 0)), -18.5))
    b = (z - li) / 4; p = Parte(si, z, -14, .5, 2.4, .3, 13); arp = (62, 66, 69, 74, 78, 81, 86)
    p.toca('coro', [(si, li - si - .1, k, 112) for k in (57, 62, 66, 69, 74)], -16, 0, [(si, 127), (li - .2, 60)]); p.toca('trompas', [(si, 1.1, k, 110) for k in (57, 62, 66)], -17, -.2); p.toca('trompetas', [(si, .12, 69, 110), (si + .15, .12, 69, 110), (si + .3, 1., 74, 116), (si + .3, 1., 78, 112)], -17, -.3); p.toca('arpa', [(si + i * .035, 1.4, k, 96) for i, k in enumerate(arp)], -20, .3, azar=.001); p.toca('glock', [(si + .3 + i * .07, .6, k + 12, 92) for i, k in enumerate(arp[2:])], -22, .3)
    p.toca('taiko', [(li + (i + w) * b / 2, .3, k, 84 + 5 * i) for i in range(8) for w, k in ((0, 36), (.5, 38), (.75, 38))], -16); p.toca('chelos', [(li + i * b / 4, b / 6, 38 if i % 4 else 50, 80 + 2 * i) for i in range(16)], -19, .3); p.toca('trombones', [(li + 2 * b, 2 * b - .05, k, 104) for k in (45, 52, 55, 61)], -19, .3, [(li, 60), (z, 124)]); p.toca('timbal', redoble(z - .8, z - .02, 45, 30, 120), -17); p.bate([(si, 49, 114), (li, 49, 96)], -20); P.append((p, ((0, 1), (z - .01, 1), (z + .02, 0)), -14))
    # 6 bis · la partida: su propia melodía, orquesta y sintetizadores a medias; se para en seco para el grito y termina en mayor
    mz, ul, vi, vu, z = (*(F[k] for k in ('mazazo', 'ulti', 'victoria', 'vuelve')), e1['tablero']); P.append(pelea(F['combate'], mz, ul - .14, li))
    p = Parte(ul, vi, -16, .1, 2.2, .32, 42); p.toca('coro', [(ul, vi - ul - .1, k, 118) for k in (57, 62, 66, 69, 74, 78)], -15, 0, [(ul, 127), (vi - .1, 60)]); p.toca('trombones', [(ul, .3, k, 118) for k in (38, 45, 50)], -17, .3); P.append((p, ((0, 1), (vi - .06, 1), (vi, 0)), -21))
    w = .25 / 3; p = Parte(vi, z, -15, .3, 2.6, .3, 43); p.toca('trompetas', [(vi + i * w, .07, k, 116) for i in range(3) for k in (69, 74)] + [(vi + 3 * w, 1., k, 120) for k in (69, 74, 78, 81)], -15, -.25); p.toca('trompas', [(vi + 3 * w, 1., k, 112) for k in (57, 62, 66)], -17, .1); p.toca('trombones', [(vi, .35, 38, 114), (vi + 3 * w, 1., 38, 118), (vi + 3 * w, 1., 50, 112)], -17, .3); p.toca('timbal', redoble(vi, vi + 3 * w, 45, 80, 116) + [(vi + 3 * w, .6, 38, 124)], -17); p.toca('maquina', [(vi + 3 * w + i * .075, .07, k, 104) for i, k in enumerate((74, 78, 81, 86, 90, 93))], -21, .3, azar=0); p.bate([(vi + 3 * w, 49, 112)], -21); x = sum(M.M.oscila(M.M.hz(k), 1.3, 7, .012, 6500, k) for k in (62, 69, 74, 78)); p.pon(x * M.M.adsr(len(x), .004, .5, .3, .3), vi + 3 * w, -19, .3); p.pon(M.M.bombo(), vi + 3 * w, -17, .1)
    p.toca('arpa', [(vu + i * .09, 1.4, k, 88 - 3 * i) for i, k in enumerate((93, 90, 86, 81, 78, 74, 69, 66, 62, 57))], -20, .2, azar=.004); p.toca('cuerda_lenta', [(vu, z - vu - .1, k, 84) for k in (50, 57, 62, 66)], -23, -.2, [(vu, 90), (z - .1, 30)]); P.append((p, ((0, 1), (z - .3, 1), (z, 0)), -14.5))
    # 7 · campamento: una isla tranquila, guitarra de nailon y marimba, hasta que llega la factura
    a, z, al = e0['campamento'], e1['campamento'], g['cobra'] + 1.8; q = (al - a) / 8; p = Parte(a, z, -19, .5, 1.6, .22, 14); v = lambda s: [(float(x.split()[0]) * q, 1.6 * q, frase('0 1 ' + x.split()[1])[0][2], 84) for x in s.split('|')]
    p.pon(yema(v('0 D3|.5 A3|1 F#4|1.5 A3|2 G2|2.5 D4|3 B4|3.5 D4|4 D3|4.5 A3|5 F#4|5.5 A3|6 A2|6.5 E4|7 G4|7.5 E4'), al - a, -.25, 51), a, -18, .4)
    p.toca('marimba', pon(frase('.5 .5 F#5|1 .5 A5|2 .5 B5|2.5 1 D6|4 .5 A5|4.5 .5 F#5|5 .5 A5|6 .5 G5|6.5 .5 E5|7 .5 C#5'), q, a, 0, 92, .9), -19, .25); p.toca('bajo_dedo', [(a + i * 2 * q, 1.2 * q, k, 84) for i, k in enumerate((38, 43, 38, 33))], -23, 0); p.pon(sum_golpes([(i * q / 2, .5 if i % 2 else .25) for i in range(16)], al - a), a, -31, .5)
    P.append((p, ((0, 1), (al - .03, 1), (al, 0)), -18)); p = Parte(al, z, -22, .2, 1.2, .2, 47); p.toca('pizz', [(al + .45 + i * .2, .1, k, 92) for i, k in enumerate((57, 58, 57, 58, 61, 64))], -21, -.2); P.append((p, ((0, 1), (z - .02, 1), (z, 0)), -21))
    # 7 bis · la aguja: un vals de costura, una nota por puntada; al agarrar la tapa, la respiración contenida
    a, pu_, ag, ta, z = e0['insignias'], g['puntadas'], g['agarra'], g['tapa'], e1['insignias']; h = pu_[1] - pu_[0]; q = 2 * h / 3; t0 = pu_[0] - h; p = Parte(a, z, -19, .4, 1.6, .24, 48); cs = ('D', 'G', 'A7', 'D')
    B_ = {'D': (50, 57, 62, 66), 'G': (43, 59, 62, 67), 'A7': (45, 57, 61, 67)}; p.pon(yema([(i * 3 * q + w * q, (3 - w) * q, k, 86 if w == 0 else 60) for i, c in enumerate(cs) for w, ks in ((0, B_[c][:1]), (1, B_[c][1:]), (2, B_[c][1:])) for k in ks if t0 + (i * 3 + w) * q < ag - .1], ag - t0, -.2, 52), t0, -20, .4)
    p.toca('marimba', [(t, h * .8, k, 96) for t, k in zip(pu_, (69, 74, 71, 79, 76, 73, 74))], -19, .2, azar=0); p.toca('celesta', [(t, h * .8, k + 12, 84) for t, k in zip(pu_, (69, 74, 71, 79, 76, 73, 74))], -23, .3, azar=0); p.toca('glock', [(pu_[-1] + .06 * i, .5, k, 84) for i, k in enumerate((86, 90, 93))], -25, .3, azar=0)
    p.toca('tremolo', [(ag, ta - ag, k, 90) for k in (57, 61, 64, 67)], -22, 0, [(ag, 40), (ta, 118)]); p.toca('arpa', [(ta + i * .04, .9, k, 90) for i, k in enumerate((57, 61, 64, 67, 69, 73, 76, 79))], -21, .2, azar=.001); P.append((p, ((0, 1), (z - .1, 1), (z + .1, 0)), -18.5))
    # 8 · la mochila sin fondo: «¡LA LATA!», y una marcha de circo que sube medio tono con cada trasto
    sa, ll, lu = g['saca'], g['lata'], g['luz']; p = Parte(ll, lu, -16, .3, 1.4, .2, 15); p.toca('trompetas', [(ll, .3, k, 120) for k in (68, 74, 77)], -17, -.2); p.toca('trombones', [(ll, .3, k, 120) for k in (44, 50, 53)], -17, .3); p.toca('timbal', [(ll, .4, 38, 122)], -17); T = list(sa) + [sa[-1] + .8]
    for i, t in enumerate(T):
        d = (T[i + 1] - t if i < len(T) - 1 else lu - t - .25) / 4; p.toca('tuba', [(t + w * d, d * .6, k + i, 106) for w, k in ((0, 38), (2, 33))], -20, .2); p.toca('trompas', [(t + w * d, d * .5, k + i, 88) for w in (1, 3) for k in (57, 62, 66)], -22, .3); p.toca('xilofono', [(t + w * d / 2, d * .4, k + i, 96) for w, k in enumerate((74, 73, 74, 78, 81, 78, 74, 69))], -20, -.2); p.toca('flautin', [(t + w * d / 2, d * .4, k + i + 12, 88) for w, k in enumerate((74, 73, 74, 78, 81, 78, 74, 69))], -23, .4); p.bate([(t + w * d, 38 if w % 2 else 36, 84) for w in range(4)] + [(t, 49, 70)], -23)
    P.append((p, ((0, 1), (ll + .32, 1), (ll + .45, .8), (lu - .25, 1), (lu - .12, 0)), -15.5))
    # 9 · la lata: luz divina, coro… y son hilos
    ab, hi, no, z = g['abre'], g['hilos'], g['nooo'], e1['hilos']; p = Parte(lu, ab, -15, .1, 4., .5, 16); ex = [(lu, 70), (ab - .5, 124)]; b = (ab - .25 - lu) / 2
    for i, c in enumerate(('G', 'D')): p.toca('coro', [(lu + i * b, b, k, 112) for k in acorde(c, 50, 79)], -15, 0, ex); p.toca('organo', [(lu + i * b, b, k, 96) for k in acorde(c, 43, 67)], -20, 0, ex); p.toca('cuerda_lenta', [(lu + i * b, b, k, 92) for k in acorde(c, 62, 86)], -20, -.2, ex)
    p.toca('arpa', [(lu + i * .06, 2, k, 84) for i, k in enumerate((43, 50, 55, 59, 62, 67, 71, 74, 79, 83, 86))], -21, .3, azar=.002); p.toca('campanas', [(lu, 2, 67, 90), (lu + b, 1.6, 74, 96)], -22, .2); P.append((p, ((0, 1), (ab - .27, 1), (ab - .2, 0)), -14))
    p = Parte(hi, z, -18, .4, 1.6, .24, 17); w = (no - hi - .05) / 3; p.toca('sordina', [(hi + i * w, w * .9, k, 108) for i, k in enumerate((62, 61, 60))], -17, .1); p.toca('trombones', [(hi + i * w, w * .9, k, 100) for i, k in enumerate((50, 49, 48))], -19, .3); p.toca('cuerda', [(no, .9, k, 116) for k in (47, 53, 59, 62, 68)], -17, -.3); p.toca('timbal', [(no, .7, 47, 120)], -18); p.toca('trombones', [(no, .8, k, 116) for k in (35, 47, 53)], -18, .3)
    p.toca('pizz', [(z - .75, .1, 48, 92), (z - .45, .1, 43, 88), (z - .15, .1, 48, 96)], -24, 0); P.append((p, ((0, 1), (z, 1), (z + .3, 0)), -16.5))
    # 11 · la ronda es la canción, y la décima galleta va en silencio. Tras el ¡PUM!, todo flota: la melodía en caja de música, muy lejos
    pu, vl, z = g['pum'], g['vuelan'], e1['traca']; p = Parte(vl - .55, vl, -20, .1, 2., .3, 19); p.toca('arpa', [(vl - .5 + i * .031, .5, k, 60 + 3 * i) for i, k in enumerate((50, 54, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93, 98, 102, 105, 110))], -20, .3, azar=0); p.toca('tremolo', [(vl - .55, .54, k, 100) for k in (62, 66, 69, 74)], -20, 0, [(vl - .55, 20), (vl, 124)]); P.append((p, ((0, 1), (vl, 1), (vl + .3, 0)), -19))
    q = (z - vl) / 9; p = Parte(vl, z, -22, .1, 3.6, .55, 20); p.toca('caja_musica', pon(versos(1)[0], q, vl, 12, 92, 1., hasta=9), -20, .15, azar=.006); p.toca('cuerda_lenta', [(vl, z - vl, k, 76) for k in (50, 57, 62, 66, 73)], -23, -.2); p.toca('coro', [(vl, z - vl, k, 60) for k in (62, 69, 78)], -27, .2)
    P.append((p, ((0, 1), (z - .35, 1), (z + .25, 0)), -20))
    # 12 · las migas: nada. Con la última galleta, una sola nota
    t = g['toc']; p = Parte(t, FIN, -26, .01, 1., .2, 21); p.toca('pizz', [(t, .2, 50, 96), (t, .2, 62, 84)], -22, 0, azar=0); P.append((p, ((0, 1), (FIN - .1, 1), (FIN - .01, 0)), -25)); return P

def musica(jaca=False):
    y = np.zeros((n(FIN) + n(6), 2)); fin = JACA if jaca else FIN; R = [r for r in partes() if r[0].t0 < fin - .01]
    if A.partida and not jaca:                                                                 # la pelea con otra música: de «listos» al silencio antes del grito; golpes y voces no se tocan
        a, b = G['listos'], F['ulti'] - .14; R = [r for r in R if r[0].sem != 41]; x = trozo(lee(A.partida), A.partida_desde, A.partida_desde + b - a, .01, .02); mete(y, S.limita(x * db(-13 - momento(x)), -2.5, 6), a)
    if jaca:                                                                                   # la corta no sigue: acorde de remate
        u = JACA - .62; p = Parte(u, JACA, -15, .02, 1.2, .2, 40); p.toca('trompetas', [(u, .16, k, 116) for k in (69, 74, 78)], -17, -.2); p.toca('trombones', [(u, .16, k, 116) for k in (38, 50, 54, 57)], -17, .3); p.toca('timbal', [(u, .4, 38, 122)], -17); p.toca('cuerda', [(u, .18, k, 116) for k in (62, 66, 69, 74, 86)], -17, -.3); p.pon(rasgueo([(0, guit('D'), 1.1, 1, .5)], .6, 'guitarra', .1, 32), u, -17, .3); p.pon(castanuelas([(0, 1)], .3), u, -20, .3)
        R = [(q, a if q.t1 < JACA else tuple(x for x in a if x[0] < u - .1) + ((u - .05, 1), (u, 0)), l) for q, a, l in R] + [(p, ((0, 1), (JACA - .1, 1), (JACA - .005, 0)), -13)]
    with ThreadPoolExecutor(3) as ex:
        for p, auto, nivel in R:
            x = sin_sub(p.suena(ex)); x = X.recorta(x + X.causal(x, 'bandpass', [70, 190]) * .3, p.t0, *auto); x = S.limita(x * db(nivel - momento(x)), -2.5, 6); mete(y, x, p.t0)
    return y[:n(fin)]

def ronda():
    """el estribillo, en su sitio: entra con el fuego ya encendido y se corta en seco cuando toca la décima galleta"""
    y = np.zeros((n(FIN), 2)); t = CAN['entra']; x = trozo(lee(A.ronda), A.ronda_desde - .02, A.ronda_desde + CAN['sale'] - t, .02, .012); mete(y, x * db(-12.5 - momento(x)), t - .02); return y

# ---------- efectos ----------
def alerta(k=0):
    """el aviso «?»: tres maderas huecas que preguntan, y una chispa. Inventado aquí"""
    y = np.zeros((n(.9), 2)); s = 2 ** (k / 12)
    for t, f, g in ((0, 523, .8), (.085, 494, .7), (.19, 784, 1.)): x = tt(.4); z = (np.sin(2 * np.pi * f * s * x) + .35 * np.sin(2 * np.pi * f * 2.76 * s * x) * np.exp(-x / .03)) * np.exp(-x / .09); mete(y, est(z), t, g)
    mete(y, metal(((3136 * s, .3, .25), (4699 * s, .2, .18)), .6, .1), .19, .5); return S.reverb(y, .9, .2, 500, 9000)[:n(.9)]
def farfulla(silabas, f=118, sem=1):
    """el ciervo habla: gruñiditos con vocales, y sube al final porque pregunta"""
    r = np.random.default_rng(sem); y = np.zeros((n(len(silabas) * .19 + .3), 2)); VOC = dict(a=(750, 1250), e=(480, 1850), i=(300, 2250), o=(480, 850))
    for i, v in enumerate(silabas):
        d = r.uniform(.12, .16) * (1.6 if i == len(silabas) - 1 else 1); x = tt(d); u = i / max(1, len(silabas) - 1); f0 = f * (1 + .1 * np.sin(i * 2.1) + .55 * max(0, u - .6)) * (1 + (.3 * x / d if i == len(silabas) - 1 else 0)); s = X.signal.sawtooth(2 * np.pi * np.cumsum(f0 * np.ones(len(x))) / SR) + r.standard_normal(len(x)) * .12
        z = sum(pbanda(s, q * .85, q * 1.15, 1) * g for q, g in zip(VOC[v], (1, .7))) + pa(s, 260) * .5; mete(y, est(z * np.sin(np.pi * x / d) ** .6), i * .19 + r.normal(0, .008) + .01)
    return y
def hincha(seg, f0, f1, sem=1):
    """goma que se estira: el ciervo crece"""
    r = np.random.default_rng(sem); x = tt(seg); u = x / seg; f = f0 * (f1 / f0) ** u * (1 + .035 * np.sin(2 * np.pi * (9 + 14 * u) * x)); ph = 2 * np.pi * np.cumsum(f) / SR; y = np.sin(ph) + .4 * np.sin(2 * ph) + .2 * X.signal.sawtooth(ph)
    y = y * (.7 + .3 * np.sin(2 * np.pi * np.cumsum(28 + 30 * u) / SR)) + pbanda(r.standard_normal(len(x)), 900, 3500) * .25; return est(y * env(u, (0, 0), (.06, 1), (.85, .9), (1, 0)))
def pop(f=420, seg=.16): x = tt(seg); return est(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * np.minimum(1, x / .05))) / SR) * np.exp(-x / .035) * np.minimum(1, x / .001))
def moneda(k=0):
    y = np.zeros((n(.8), 2)); s = 2 ** (k / 12)
    for t, a in ((0, .7), (.055, 1)): mete(y, metal([(q * s * (1 if t == 0 else 1.335), g, u) for q, g, u in ((1865, .6, .18), (4210, .5, .14), (7350, .3, .08))], .6, .2), t, a)
    return y
def carta():
    """una carta gorda que cae en la mesa"""
    x = tt(.25); r = np.random.default_rng(5).standard_normal(len(x)); return est(barrido(210, 80, .25, .015) * np.exp(-x / .04) * 1.2 + pbanda(r, 900, 6000) * (np.exp(-x / .006) + .3 * np.exp(-((x - .03) / .02) ** 2)))
def madera(f=190, sem=1): r = np.random.default_rng(sem); x = tt(.45); y = sum(np.sin(2 * np.pi * f * h * x) * a * np.exp(-x / u) for h, a, u in ((1, 1, .07), (2.3, .6, .04), (3.9, .4, .02))) + pa(r.standard_normal(len(x)), 1800) * np.exp(-x / .008); return S.reverb(est(y), .8, .15, 150, 5000)[:n(.45)]
def cuerda_sale(seg, sem=1):
    """cuerda corriendo por el borde de la mochila"""
    x = tt(seg); r = np.random.default_rng(sem); f = 24 + 40 * x / seg; return est(pbanda(r.standard_normal(len(x)), 500, 3800) * (.35 + .65 * np.abs(np.sin(np.pi * np.cumsum(f) / SR))) * env(x / seg, (0, 0), (.1, 1), (.9, 1), (1, 0)))
def muelle(seg=.5, f=170): x = tt(seg); return est(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * x) * (1 + .2 * np.sin(2 * np.pi * 21 * x))) / SR) * np.exp(-x / .16))
def frenazo(seg=.42):
    """el disco se para: lo que sonaba se cae al fondo"""
    x = tt(seg); f = 520 * (1 - x / seg) ** 1.6 + 25; return est(np.tanh(X.signal.sawtooth(2 * np.pi * np.cumsum(f) / SR, .5) * 1.4 + .6 * X.signal.sawtooth(2 * np.pi * np.cumsum(f * 1.5) / SR, .5)) * env(x / seg, (0, 1), (.8, .8), (1, 0)))
def chicharra(seg, dibujo): y = np.zeros((n(seg), 2)); [mete(y, X.S.bordes(est(np.sin(2 * np.pi * f * tt(d))), .004, .02), t) for t, d, f in dibujo]; return y

def lonja(seg, sem=1):
    """tela larga que no se acaba: roce y chasquidos de trapo al viento"""
    x = tt(seg); r = np.random.default_rng(sem); f = 9 + 7 * x / seg; w = np.maximum(0, np.sin(2 * np.pi * np.cumsum(f) / SR)); return est((pbanda(r.standard_normal(len(x)), 300, 2600) * (.25 + w ** 3) + pa(r.standard_normal(len(x)), 240) * w ** 6 * 1.5) * env(x / seg, (0, 0), (.08, 1), (.85, .9), (1, 0)))
def ultimo_suspiro(seg=1.):
    """una gaita de boto a la que se le cae algo encima: el bordón y el puntero se desinflan"""
    x = tt(seg); u = x / seg; caida = 1 - .45 * u ** 2.2; y = 0
    for f, a, d in ((98, .5, .5), (196, .35, .25), (587, .6, .12), (591, .35, .12)): y = y + X.signal.sawtooth(2 * np.pi * np.cumsum(f * caida * (1 + .02 * u * np.sin(2 * np.pi * 7 * x))) / SR, d) * a
    return est(pbanda(y, 160, 3800, 1) * env(u, (0, 0), (.04, 1), (.5, .8), (1, 0)))
def bocina_tren(): x = tt(.75); return S.reverb(est(np.tanh(sum(X.signal.sawtooth(2 * np.pi * f * x) for f in (311, 370, 466)) * .6) * env(x, (0, 0), (.03, 1), (.6, .9), (.75, 0))), 1.4, .25, 200, 5000)
def rayo(seg):
    """un haz que sale de los ojos: zumbido que se abre"""
    x = tt(seg); u = x / seg; f = 110 * (1 + .5 * u); ph = 2 * np.pi * np.cumsum(f * (1 + .02 * np.sin(2 * np.pi * 31 * x))) / SR; y = sum(X.signal.sawtooth(ph * k) * a for k, a in ((1, 1), (1.505, .7), (4.02, .35))); y = np.tanh(y * 1.5) * (.75 + .25 * np.sign(np.sin(2 * np.pi * 27 * x))); return est((pbanda(y, 120, 5200, 1) + pbanda(np.random.default_rng(3).standard_normal(len(x)), 2500, 8000) * .35) * env(u, (0, 0), (.04, 1), (.85, .9), (1, 0)))
def cristal(sem=1):
    y = np.zeros((n(.9), 2)); r = np.random.default_rng(sem)
    for i in range(14): f = r.uniform(2300, 7800); mete(y, paneo(X.metal(((f, .5, .05), (f * 1.47, .3, .03)), .25, .15), r.uniform(-.5, .5)), 0 if i < 4 else r.exponential(.13), r.uniform(.3, 1))
    return y[:n(.9)]
def miga(sem): r = np.random.default_rng(sem); a = .44 + r.uniform(0, .06); return tono(mia('mordisco', a, a + r.uniform(.05, .11), sal=.02), r.uniform(.9, 1.7))

def partida(ef, muerde, r):
    """la pelea del tablero; cada golpe, en su segundo de tiempos.json"""
    c, ch, fa, ca, ra, pi, bo, pl, mz, ul, vi, vu = (F[k] for k in ('combate', 'choque', 'farol', 'carga', 'rayo', 'pisoton', 'bocado', 'plegado', 'mazazo', 'ulti', 'victoria', 'vuelve'))
    [ef(golpe(0, .4, .6, 90 + i, .7), t, -21 + .4 * i, p_) for i, (t, p_) in enumerate(((c - .9, -.6), (c - .8, .6), (c - .72, .3), (c - .62, .75), (c - .5, .5), (c - .4, -.4)))]; ef(aire(.5, 3000, 400, .8, .5, 90), c - 1.25, -23); ef(golpe(0, .5, 1.1, 97, 1.4), c - .2, -15, .3)      # caen los rivales; el último, el jefe
    ef(golpe(0, .6, .7, 51, 1.2), c, -16); ef(X.metal(((740, .6, .3), (1110, .4, .22), (1970, .3, .15)), .9, .3), c, -20)                              # gong de asalto
    [ef(madera(r.uniform(330, 620), i), c + .15 + i * .085 + r.normal(0, .012), -27, r.uniform(-.7, .7)) for i in range(12)]                       # galletas con patas, a la carrera
    ef(aire(.35, 400, 2600, .8, .5, 52), ch - .3, -22); ef(golpe(0, .8, 1., 52, 1.6), ch, -13); ef(X.metal(((520, .6, .12), (1430, .5, .1), (2890, .4, .07)), .4, .5), ch, -17)
    ex, sl = fa + .58, pl + .22; grandes = [ch, ex, ca + .22, ca + .36, ca + .5, ra, ra + .22, ra + .78, pi, bo, sl, mz]; t = ch - .1                                  # golpes básicos, sin tapar los grandes
    while t < ul - .25:
        if min(abs(t - k) for k in grandes) > .16: k = r.integers(3); ef(carta() if k == 0 else miga(int(t * 100)) if k == 1 else X.dardo()[:n(.4)], t, (-24 if t < mz else -28) + r.uniform(-1.5, 1), r.uniform(-.7, .7))
        t += r.uniform(.15, .27)
    for i, t in enumerate((fa, ca, ra, pi, bo, pl)): ef(din(81 + (0, 2, 4, 5, 7, 9)[i]), t - .42, -24); ef(pop(520, .09), t - .42, -24)                              # el letrero de cada habilidad
    ef(aire(.6, 400, 2400, .8, .5, 53), fa - .02, -20, .1, hasta=ex); ef(cristal(4), ex, -16, .3); ef(np.tanh(golpe(0, .9, 1., 53, 1.6) * 1.2), ex, -12, .2)                      # el gnomo tira el farol, y arde
    ef(X.S.leer('llama')[:n(1.2)], ex + .02, -18, .3, sal=.5); ef(X.S.leer('crepitar')[:n(2.6)], ex + .1, -26, .3, sal=.8)
    ef(X.caballo(ca - .7, ca + .3, lambda t: env(t, (ca - .7, 6), (ca + .2, 1.2)), lambda t: env(t, (ca - .7, -.7), (ca + .3, .2)), 2.8, .8, 54), ca - .7, -18, hasta=ca + .55); ef(toma('relincho', .28, 1.3), ca - .1, -20, -.1, sal=.2)         # el rey carga y se lleva a cinco
    for i, t in enumerate((.22, .32, .36, .42, .50)): ef(golpe(0, .7, .9, 54 + i, .9), ca + t, (-13, -17, -16.5, -16, -14)[i], -.2 + .15 * i); ef(miga(300 + i), ca + t, -20, -.2 + .15 * i)
    ef(inverso(.4, 3000), ra - .4, -22, hasta=ra); ef(rayo(.9), ra, -15.5, -.2); ef(golpe(0, .5, .6, 55, .8), ra, -18); [ef(golpe(0, .4, .8, 65 + i, .8), ra + t, -16, .3 + .2 * i) for i, t in enumerate((.22, .78))]; [ef(miga(310 + i), ra + t, -19, .3) for i, t in enumerate((.22, .78))]      # el cabezón mira fijo, y caen dos
    ef(aire(.55, 180, 1400, .5, .6, 56), pi - .55, -19, hasta=pi); ef(np.tanh(golpe(0, .6, 1.6, 56, 2.8) * 1.3), pi, -9.5); ef(terrones(1.1, 60, 56), pi + .06, -22); ef(X.toma('muralla', .6, 1.5), pi + .02, -19, sal=.3)                                  # el castillo salta y pisa
    muerde(bo, -16, 1.05); ef(hincha(.32, 150, 330, 57), bo + .24, -18.5); ef(din(86), bo + .25, -23)                                                                      # galleta para el ciervo, que crece
    ef(muelle(.26, 260), pl, -21, .3); ef(madera(310, 58), sl, -13.5, .3); ef(madera(240, 59), sl + .07, -16, .35); ef(X.metal(((880, .5, .06), (2210, .4, .05)), .25, .4), sl, -18, .3)                      # la silla se cierra encima de alguien
    ef(aire(.75, 120, 1000, .92, .6, 60), mz - .75, -18, hasta=mz); m = S.recorta(toma('mazazo'), -9, .002); ef(m, mz, -12); ef(golpe(0, .5, 1.3, 60, 1.2), mz, -11, hasta=ul - .14)
    ef(aire(.3, 700, 6000, .6, .5, 61), ul - 1.05, -21); ef(inverso(.7, 3600), ul - .84, -19, hasta=ul - .13)                                             # Ana llena la pantalla, y se calla todo
    g = mia('no_vendemos'); ef(tono(g, 1.14), ul - .06, -7, capa='voces'); ef(np.tanh(golpe(0, 1., 1.5, 61, 1.) * 1.2), ul, -17, hasta=ul + .5)
    ef(miga(320), ul + .34, -18, -.5); je = ul + .62; ef(np.tanh(golpe(0, .5, 1.5, 98, 1.6) * 1.2), je, -13, .2); [ef(miga(330 + i), je + .012 * i, -19, .2 - .1 * i) for i in range(4)]             # se rompe una galleta, y el jefe
    [ef(miga(200 + i), t, -26 - 3 * (t - je) / (vi - ul), r.uniform(-.9, .9)) for i, t in enumerate(np.sort(je + .15 + r.beta(1.6, 1.2, 34) * (vi - je)))]                       # y las demás se hacen migas
    lt = vi + .25; ef(golpe(0, .8, .8, 63, 1.8), lt, -14.5); [ef(moneda(k), lt + .2 + .1 * i, -20, -.4 + .2 * i) for i, k in enumerate((0, 4, 7, 12, 16))]; ef(tintin(), lt + .05, -20); ef(X.S.leer('confeti'), lt, -23, sal=.4)
    x = aire(1.7, 5200, 320, .35, .5, 62).mean(1)[:, None]; k = np.linspace(0, 1, len(x)); ef(x * np.stack([np.cos(k * np.pi / 2), np.sin(k * np.pi / 2)], 1), vu - .1, -19)                             # la línea de luz vuelve y lo deja todo como estaba
    for i in range(18): u = i / 17; ef(X.metal(((2350 * 2 ** (-(0, 3, 5, 7, 10)[i % 5] / 12 - i // 5 * .25), .4, .07), (4100, .12, .03)), .2, .05), vu + 1.4 * u, -28, -.9 + 1.8 * u)

def mochila():
    """lo que sale de la mochila: (segundo, sonido, LUFS, lado). Cosas de Jaca y del Alto Aragón"""
    a, b, c, d, e, f = G['saca']; m = S.recorta(toma('mazazo'), -9, .002)
    esqui = lambda t, k, pan: [(t, madera(k, int(k)), -15, pan), (t + .01, muelle(.45, k * .62), -22, pan)]
    return [(a + .02, cuerda_sale(.55, 1), -17, -.4), (a + .54, terrones(.3, 14, 74), -25, -.3), (a + .6, cuerda_sale(1.9, 9), -27, -.3),                    # la cuerda sale, toca suelo y se enrosca
            (b + .02, lonja(.6, 2), -16, -.2), (b + .5, lonja(2.5, 3), -25, -.1),                                                          # el cachirulo que no se acaba
            *esqui(c + .56, 520, -.6), *esqui(c + .75, 575, -.45), (c + .92, madera(300, 6), -18, .1), *[(c + t, pop(250 + 40 * i, .09), -19 - 3 * i, .3 + .1 * i) for i, t in enumerate((1.0, 1.26, 1.4))],      # dos esquís, el palo y la pastilla, que bota
            (d + .6, golpe(0, .3, 1.2, 70, 1.5), -12.5, .1), (d + .6, terrones(.6, 30, 71), -22, .1), (d + .86, ultimo_suspiro(1.5), -18, .15),      # el capitel, y la gaita encima
            (e + .05, bocina_tren(), -15.5, .2), (e + .02, S.bordes(X.tren()[:n(f - e)], .003, .3), -17, -.3),                                                 # el Canfranero, que se va
            (f + .74, np.tanh(golpe(0, .4, 1.7, 72, 3.) * 1.3), -9.5, 0.), (f + .74, m, -15, 0.), (f + .78, terrones(1.1, 70, 73), -21, 0.),              # un dolmen
            *[(f + 1.16 + .045 * i, madera(700 + 60 * (i % 2), 80 + i), -19, .1) for i in range(4)], (f + 1.6, silbo(), -21, .1)]                       # y un sarrio encima
def silbo(): x = tt(.28); u = x / .28; return S.reverb(est(np.sin(2 * np.pi * np.cumsum(2900 + 900 * np.sin(np.pi * u) ** .7) / SR) * np.sin(np.pi * u) ** .5 + pbanda(np.random.default_rng(6).standard_normal(len(x)), 2500, 5000) * .15 * np.sin(np.pi * u)), 1.3, .25, 800, 7000)

def insignias(ef):
    """la aguja que cose las insignias, una puntada por golpe de música, y Ana abre la tapa"""
    ag, ta = G['agarra'], G['tapa']
    for i, t in enumerate(G['puntadas']):
        g = i == 6; lado = -.35 + .11 * i; x = tt(.05); r = np.random.default_rng(400 + i)
        ef((pa(r.standard_normal(len(x)), 1400) * np.exp(-x / .007) + .7 * np.sin(2 * np.pi * (150 if g else 210) * x) * np.exp(-x / .016)) * np.minimum(1, x / .0008), t, -24 if g else -28, lado); ef(X.metal(((3900, .4, .03), (6700, .2, .02)), .12, .1), t, -32, lado)     # pinchazo en la lona
        x = tt(.4); u = x / .4; ef(pbanda(r.standard_normal(len(x)), 1500, 6500) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(60 + 70 * u) / SR)) * env(u, (0, 0), (.15, .7), (.8, 1), (1, 0)), t + .04, -23 if g else -26, lado)                                          # y el hilo que corre
    ef(din(86), G['puntadas'][-1], -21, .3); ef(roce(.12, 60, 41), ag, -23); ef(cuerda_sale(.4, 42), ag + .065, -22); ef(lonja(.55, 43), ag + .065, -16); ef(pa(golpe(0, .2, .6, 44, .5), 400), ta - .05, -17)       # agarra la tapa, la despega y bate

def carcajada(golpes=6, f=128, sem=1):
    """el rey se ríe: «ja» de pecho, cada vez más corto"""
    r = np.random.default_rng(sem); y = np.zeros((n(1.8), 2)); t = 0.
    for i in range(golpes):
        d = .15 - .008 * i; x = tt(d + .05); f0 = f * (1.16 - .05 * i) * (1 - .25 * x / d); s = X.signal.sawtooth(2 * np.pi * np.cumsum(f0) / SR); h = r.standard_normal(len(x)); v = env(x, (0, 0), (.035, .1), (.055, 1), (d, .5), (d + .05, 0)); j = env(x, (0, 0), (.015, 1), (.06, .25), (d, .15), (d + .05, 0))
        z = sum(pbanda(s, q * .85, q * 1.15, 1) * g for q, g in ((720, 1), (1180, .7), (2500, .3))) + pa(s, 240) * .6; mete(y, est(z * v + pbanda(h, 700, 3200) * j * .3), t, 1 - .07 * i); t += .185 - .006 * i
    return S.reverb(y[:n(t + .1)], 1.2, .15, 150, 5000)
def parlotea(texto, porseg, f=250, sem=1):
    """el gnomo habla: una sílaba cortita cada dos letras, a la velocidad a la que sale el texto. Voz inventada aquí, con formantes"""
    r = np.random.default_rng(sem); y = np.zeros((n(len(texto) / porseg + .2), 2)); VOC = dict(a=(820, 1400), e=(520, 2000), i=(340, 2500), o=(520, 950), u=(380, 850)); voc = 'e'
    for i in range(0, len(texto), 2):
        par = texto[i:i + 2].lower(); voc = next((c for c in par if c in VOC), voc)
        if not any(c.isalnum() for c in par): continue
        d = 2 / porseg * .92; x = tt(d); f0 = f * 2 ** ((3 * np.sin(i * .55) + r.uniform(-1.5, 1.5)) / 12) * (1 + .1 * x / d); s = X.signal.sawtooth(2 * np.pi * np.cumsum(f0) / SR); z = sum(pbanda(s, q * .85, q * 1.15, 1) * g for q, g in zip(VOC[voc], (1, .8))) + pa(s, 500) * .35
        z += pbanda(r.standard_normal(len(x)), 2500, 7000) * np.exp(-x / .006) * .25; mete(y, est(z * np.sin(np.pi * x / d) ** .5), i / porseg)
    return S.reverb(y, .5, .08, 300, 6000)[:len(y)]
def taladro(seg):
    """percutor contra la piedra: el gnomo llega con herramienta"""
    x = tt(seg); r = np.random.default_rng(91); ph = np.cumsum(np.full(len(x), 26.)) / SR % 1; return est((pbanda(r.standard_normal(len(x)), 300, 4200) * np.exp(-ph * 5) + .5 * np.sin(2 * np.pi * 95 * x) * np.exp(-ph * 3) + .22 * X.signal.sawtooth(2 * np.pi * 310 * x)) * env(x / seg, (0, 0), (.06, 1), (.9, 1), (1, 0)))
def tripa(seg=.42):
    """rugen las tripas"""
    x = tt(seg); r = np.random.default_rng(92); f = 78 + 34 * np.sin(2 * np.pi * 3.1 * x) + 12 * np.sin(2 * np.pi * 11 * x); y = np.sin(2 * np.pi * np.cumsum(f) / SR); y = np.tanh(3 * y * (.55 + .45 * np.sin(2 * np.pi * np.cumsum(19 + 9 * x) / SR))); return est(pbanda(y + .2 * r.standard_normal(len(x)), 90, 900, 1) * env(x / seg, (0, 0), (.12, 1), (.6, .7), (.75, 1), (1, 0)))
def hipo():
    """un hipo de nada"""
    x = tt(.11); f = 520 + 700 * (x / .11) ** 1.5; return est((np.sin(2 * np.pi * np.cumsum(f) / SR) + .3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * env(x, (0, 0), (.004, 1), (.06, .8), (.075, 0), (.11, 0)))
def suspiro(sem=1):
    """un «uf» de alivio"""
    r = np.random.default_rng(sem); d = r.uniform(.5, .7); x = tt(d); h = r.standard_normal(len(x)); s = X.signal.sawtooth(2 * np.pi * np.cumsum(r.uniform(110, 210) * (1 - .3 * x / d)) / SR); k = r.uniform(.9, 1.15); return est((pbanda(h, 500 * k, 1500 * k) + .25 * pbanda(s, 380 * k, 900 * k)) * env(x / d, (0, 0), (.12, 1), (.5, .5), (1, 0)))
def cae_silbando(seg):
    """silbido de lo que cae de muy arriba"""
    x = tt(seg); f = 2300 * (620 / 2300) ** (x / seg); return est(np.sin(2 * np.pi * np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * 9 * x))) / SR) * env(x / seg, (0, 0), (.15, .4), (.97, 1), (1, 0)))
def narra(a, b):
    """un trozo de la narración del documental, con su misma ecualización y su compresor"""
    v = lee(A.narracion).mean(1)[n(a):n(b)]; v = pb(v, 80); v = v + pbanda(v, 2400, 5600, 1) * .22 - pbanda(v, 220, 420, 1) * .10; e = np.sqrt(M.signal.sosfiltfilt(M.signal.butter(1, 12, 'low', fs=SR, output='sos'), v ** 2).clip(1e-12)); L = 20 * np.log10(e / e.max())
    y = S.bordes(est(v * db(-np.maximum(0, L + 20) * .55)), .012, .03); return y + S.reverb(y * .5, .8, .10, 300, 5000, .018)[:len(y)] - y * .5


def efectos():
    P = {k: np.zeros((n(FIN) + n(8), 2)) for k in ('efectos', 'voces', 'ambiente')}; g = G; e0, e1 = E0, E1; r = np.random.default_rng(219)
    def ef(x, t, niv, pan=None, capa='efectos', ent=0., sal=0., hasta=None):
        """un sonido en el segundo t, con su mejor momento a niv LUFS; hasta: se corta ahí"""
        x = est(np.asarray(x, float)); x = paneo(x, pan) if pan is not None else x
        if hasta is not None and t + len(x) / SR > hasta: x = x[:max(1, n(hasta - t))]; sal = max(sal, .02)
        if ent or sal: x = S.bordes(x, max(ent, .0005), max(sal, .01))
        mete(P[capa], x * db(niv - momento(x)), t)
    def muerde(t, niv, k=1., largo=.5, pan=None):                                               # el crujido, en su sitio; y, si hay tiempo, masticar
        ef(tono(mia('mordisco', .44, .66), k), t - .012 / k, niv, pan)
        if largo > .6: ef(tono(mia('mordisco', .95, 2.75), k), t + .30 / k, niv - 2, pan)
    bichos = lambda a, b, niv: ef(np.tile(toma('prado', 1., 11., 90), (2, 1))[:n(b - a)], a, niv, capa='ambiente', ent=.1, sal=.2)
    def ciervos(a, b, niv, sem=1):                                                               # pezuñas de una manada
        x = otra('sarrios/tomas/manada', 2., 2. + b - a); ef(x, a, niv, ent=.08, sal=.3)
    # 1 · el foso
    a = g['aviso']; bichos(0, g['salta'], -36)
    for t, k, p in ((.3, 1, -.5), (1.2, 2, .5)): ef(S.reverb(paneo(X.pajaro(k, k), p), 1.5, .5, 900, 7000), t, -33, capa='ambiente', hasta=a)
    ef(toma('pasta', .52, .52 + a - .2, 120), .1, -25, sal=.04); ef(alerta(), a, -15); ef(toma('bufido', 2.55, 3.4, 250), a + .42, -29, .05, sal=.2); ef(farfulla('eooaea'), g['habla'], -17, capa='voces'); ef(toma('bufido', .7, 1.3, 200), g['habla'] + 1.35, -26, sal=.2)
    # 2 · Ana
    s, h, f, c = g['salta'], g['grito'], g['frase'], g['contador']; ef(inverso(.9, 2200), s - .9, -21, hasta=s); ef(golpe(0, .5, .8, 3, 1.4), s, -15); ef(aire(.8, 200, 3200, .6, .6, 5), s - .1, -19); ef(golpe(0, .9, 1.2, 4, 2.6), h, -11); ef(tintin(), h + .05, -21, .3)
    ef(din(86), f, -21); ef(est(pa(X.grillo(1.0, 4650, .42, 2), 9000)), f + .55, -32, .3); t, d, i = c, .16, 0                                      # el contador coge carrerilla y se planta
    while t < c + 1.7: x = tt(.02); ef(np.sin(2 * np.pi * (1500 + 22 * i) * x) * np.exp(-x / .004), t, -27, .3 * (-1) ** i); t += d; d = max(.028, d * .92); i += 1
    ef(moneda(-3), c + 1.75, -18); ef(din(93), c + 1.75, -22)
    # 3 · vender, no; regalar, sí
    m1, cr, av, es = g['muerde1'], g['crece1'], g['avisos'], g['estampida']; bichos(e0['regala'], es, -36); ef(roce(.5, 40, 4), e0['regala'] + .9, -29); ef(X.metal(((820, .6, .08), (1730, .5, .06), (3100, .3, .04)), .3, .3), e0['regala'] + 1.35, -23)                             # la lata, a escondidas
    muerde(m1, -16.5, 1., 2.); ef(hincha(.8, 130, 330, 1), cr, -18)
    for i in range(3): ef(pop(480 + 130 * i), cr + .15 + .16 * i, -22, (-.4, .1, .5)[i])                                                    # corazones
    for i, (t, p) in enumerate(((0, .2), (.30, .5), (.52, .8), (.68, .6), (.80, .95))): ef(alerta((3, 5, 8, 10, 12)[i]), av + t, -18 - .5 * i, p)
    # 4 · se la llevan
    ja, uh, vu = g['jaca'], g['ultimaHora'], g['vuela']; x = tt(1.6); ef(pa(X.S.ruido(1.6), 95) * env(x, (0, 0), (1.5, 1), (1.6, 0))[:, None], es - 1.5, -21, hasta=es); ef(golpe(0, .5, .9, 7, 1.6), es, -14); ciervos(es, ja + 1.2, -17); ef(terrones(1.4, 60, 3), es + .1, -26)
    ef(cuerda_sale(.4, 3), es + .55, -22, .2); [ef(pop(300 - 40 * i), es + .5 + .1 * i, -21, .4 - .3 * i) for i in range(3)]                       # las piquetas saltan
    ef(aire(1.5, 140, 2200, .5, .7, 9), vu - .45, -17); ef(muelle(.6, 150), vu, -22); ef(aire(1.6, 120, 1500, .6, .8, 10), ja - .9, -20); ef(X.S.leer('viento')[:n(3)], ja, -31, capa='ambiente', ent=.4, sal=.3); ef(valle(toma('campanas', 1.46, 5., 260), 2.6, .4), ja + .1, -26, -.4, hasta=JACA)
    ef(golpe(0, .6, .7, 8, .8), uh, -17); ef(chicharra(.62, [(i * .1, .05, 1040 if i % 2 else 1320) for i in range(6)]), uh + .05, -25)               # última hora
    # 4 bis · de boca en boca: la narración ya grabada, y lo que hace cada uno al enterarse
    a = e0['presentan']; k2, k3, k4 = a + 8.45, a + 10.15, a + 11.15; [ef(narra(u, v), t, -12.5, capa='voces', hasta=h) for u, v, t, h in ((2.82, 6.44, a + .05, a + 3.9), (7.70, 10.74, a + 3.95, a + 7.2), (27.93, 29.09, k2 + .33, k3 + .1))]
    ef(X.S.leer('viento')[:n(8)], a, -33, capa='ambiente', ent=.3, sal=.5, hasta=k3); ef(alerta(-5), a + .1, -24, -.2); ef(X.toma('muralla', .6, 1.6), a + .35, -26, -.2, sal=.4)                                    # el Cabezón
    ef(alerta(-2), a + 4.5, -24, .2); lo = a + 5.4; ef(X.toma('muralla', .6, 2.3), lo - .3, -24, sal=.4); ef(terrones(1.7, 90, 76), lo, -29); ef(pa(golpe(0, .3, 1.6, 77, 2.2), 260), lo + .15, -20)                                                   # Loarre se pone de pie
    ef(X.caballo(a + 7.15, k2, lambda t: 3., lambda t: .1, 2.1, .6, 78), a + 7.15, -23, hasta=k2); ef(toma('relincho', .28, 1.5), k2 - .02, -20, .25, sal=.2); ef(tintin(), k2 + .28, -24)
    ef(din(79), k3 + .3, -27); ef(carcajada(), k3 + .45, -14.5, capa='voces', hasta=k4)                                                                                               # «¿Gratis?», y se ríe
    gn = a + 12.3; ef(din(93), gn, -25); [ef(roce(.09, 90, 300 + i, (900, 4200)), gn + .1 + .02 * i + r.uniform(0, .05), -27, -.7 + .14 * i) for i in range(11)]; [ef(madera(r.uniform(420, 700), 310 + i), gn + .30 + .012 * i, -27, -.7 + .14 * i) for i in range(11)]           # silencio; tin; y las sillas, a la vez
    # 5 · todo Aragón
    pm, gs, co = g['pam'], g['galletaaas'], g['congela']; ef(inverso(1.1, 1600), pm - 1.32, -19, hasta=pm - .21); z = golpe(0, .9, 1.5, 11, 3.2); ef(np.tanh(z * 1.3), pm, -8.5); ef(terrones(1.8, 90, 12), pm + .1, -23)
    fn = EN['frena'] + .3; ciervos(pm + .3, fn, -19); ef(X.caballo(pm + .4, fn, lambda t: env(t, (pm, 8), (gs + 1.5, 3), (fn, 2.2)), lambda t: env(t, (pm, .7), (fn, .1)), 2.15, .6, 21), pm + .4, -18, hasta=fn); [ef(pa(golpe(0, .2, 1.1, 30 + i, 1.), 260), pm + 1.0 + i * .82, -17 + .3 * i, -.35) for i in range(int((fn - pm - 1.) / .82))]    # el castillo corre a zancadas
    ef(mia('galletaaas'), gs - .12, -9.5, capa='voces', hasta=fn); ef(tono(mia('galletaaas'), .93), gs - .02, -15, -.6, 'voces', hasta=fn); ef(toma('relincho', .28, 1.9), gs + 2.4, -18, .3, hasta=fn)
    # 5 bis · la entrada al juego: una casilla que se enciende con cada pisada, y la línea de luz de lado a lado
    ln, lf = EN['linea'], EN['lineaFin']
    for i, t in enumerate(EN['pisadas']): f_ = 587.3 * 2 ** ((0, 3, 5, 7, 10, 12, 15)[i % 7] / 12); ef(X.metal(((f_, .7, .10), (f_ * 2.01, .3, .05), (f_ * 5.4, .15, .02)), .35, .15), t, -20, (-1) ** i * .15)
    x = aire(lf - ln + .5, 400, 6000, .7, .5, 70); k = np.linspace(0, 1, len(x)); x = x.mean(1)[:, None] * np.stack([np.cos(k * np.pi / 2), np.sin(k * np.pi / 2)], 1); ef(x, ln - .1, -18)
    for i in range(22): u = i / 21; ef(X.metal(((1175 * 2 ** ((0, 3, 5, 7, 10)[i % 5] / 12 + i // 5 * .25), .4, .07), (4100, .12, .03)), .2, .05), ln + u * (lf - ln), -27, -.9 + 1.8 * u)
    ef(pop(260, .2), EN['rey'], -19, -.1); ef(alerta(5), EN['sola'] + .1, -21); ef(aire(.4, 500, 3000, .7, .5, 71), EN['cruza'] - .25, -21)
    # 6 · se congela y es un tablero
    si, li = g['sinergia'], g['listos']; ef(frenazo(), co, -13); ef(golpe(0, 1., .5, 99, 1.), co, -17); x = X.S.leer('brillo'); ef(x, co + .35, -24, sal=.5); ef(aire(.9, 300, 5200, .75, .4, 50), F['transforma'] - .1, -21); [ef(pop(300 * 2 ** (i / 6), .1), F['transforma'] + .05 * i, -24, -.6 + .12 * i) for i in range(11)]
    for i in range(12): ef(X.metal(((1240 * 2 ** (i / 12), .4, .06), (3300, .15, .03)), .15, .05), co + .42 + i * .035, -27, -.8 + 1.6 * i / 11)                 # se encienden las casillas
    for i, t in enumerate(g['compra']): ef(moneda((0, 2, 4, 7, 9)[i]), t, -16, -.5 + .25 * i); ef(carta(), t + .10, -16.5, -.5 + .25 * i); ef(din(74 + (0, 2, 4, 7, 9)[i]), t + .12, -24)
    ef(inverso(.8, 2600), si - .8, -21, hasta=si); ef(golpe(0, .8, .9, 13, 2.), si, -13); ef(tintin(), si + .1, -20); ef(X.S.leer('brillo'), si + .2, -21, sal=.5)
    ef(X.cuerno()[:n(2.)], li, -16, sal=.5); [ef(pop(620, .1), li + i * .5, -21) for i in range(3)]; ef(X.espada(), F['combate'] - .5, -20, .3); partida(ef, muerde, r)
    # 7 · campamento: la isla, el gnomo que cobra y la factura
    a, z, cb = e0['campamento'], e1['campamento'], g['cobra']; bichos(a, z, -35); [ef(X.casco(.25, .6), cb - .75 + .105 * i, -28, .5 - .04 * i) for i in range(7)]
    ef(parlotea('Son 98.000 galletas por la tienda. En cómodos plazos.', 34, 250, 1), cb + .1, -15, .2, 'voces'); al = cb + 1.8; ef(moneda(-5), cb + 1.66, -21, .2); ef(alerta(7), al, -14); ef(alerta(12), al + .24, -18, .3); ef(golpe(0, .4, .5, 79, .8), al, -20); ef(roce(.4, 50, 80), cb + 2.75, -27)
    # 7 bis · la aguja
    insignias(ef)
    # 8 · la mochila sin fondo
    ll, sa, lu = g['lata'], g['saca'], g['luz']; ef(golpe(0, .5, .7, 15, .9), ll, -16); [ef(aire(.3, 300, 1900, .5, .5, 20 + i), t - .16, -23) for i, t in enumerate(sa)]; [ef(pop(330 + 50 * i, .2), t, -17) for i, t in enumerate(sa)]
    for t, x, niv, pan in mochila(): ef(x, t, niv, pan)
    # 9 · hilos
    ab, hi, no, z = g['abre'], g['hilos'], g['nooo'], e1['hilos']; ef(X.S.leer('brillo'), lu, -21, sal=.4, hasta=ab - .2); ef(pa(golpe(0, .1, .8, 17, 2.), 200), lu, -18, hasta=ab - .2)
    ef(X.metal(((640, .6, .10), (1480, .6, .14), (2650, .5, .1), (4300, .3, .07)), .5, .8), ab, -14); x = tt(.45); ef(np.sin(2 * np.pi * np.cumsum(900 + 900 * x + 60 * np.sin(2 * np.pi * 33 * x)) / SR) * np.sin(np.pi * x / .45), ab + .08, -28)                          # la tapa, y chirría
    for i in range(5): ef(madera(420 + 40 * i, 9 + i), hi + .06 + .1 * i * (1 + .15 * i), -24 - i, .1 + .15 * i)                               # un carrete rueda y se va
    ef(mia('nooo', .42), no, -9.5, capa='voces'); ef(golpe(0, .3, .8, 18, 1.6), no, -16); ef(paneo(X.grillo(z - no - 1.0, 4650, .42, 2), -.4), no + 1.45, -29, hasta=z)
    # 10 · la ronda: lumbre, bocados y uno que llega cada dos compases (la música es la canción, y va por delante). Todo se corta con ella
    a, z = e0['ronda'], CAN['sale']; cm = g['comidas']; C = [CAN['compas'] + CAN['dura'] * i for i in range(CAN['compases'])]; q = CAN['dura'] / 3; x = X.S.leer('crepitar'); fu = lambda x, t, niv, pan=None, **k: ef(x, t, niv - 4, pan, hasta=z, **k)
    ef(np.tile(x, (8, 1)), a, -29, .15, 'ambiente', .3, .02, hasta=z); [ef(paneo(X.grillo(z - a, f_, c_, k_), p), a, -37, capa='ambiente', ent=.4, hasta=z) for f_, c_, k_, p in ((4650, .43, 2, -.6), (5150, .37, 5, .6))]
    for i, t in enumerate(cm[:-1]): muerde(t, -20, 1.10 - .04 * i, .5, .15 * (-1) ** i); fu(hincha(.4, 120 * 1.09 ** i, 210 * 1.09 ** i, i + 3), t + .07, -22)
    [fu(aire(.35, 400, 2600, .8, .5, 130 + i), C[b] - .33, -23, p) for i, (b, p) in enumerate(((0, 0), (2, -.5), (4, .5), (6, -.3), (8, .3), (10, 0), (12, 0)))]
    [fu(golpe(0, .4, .5, 140 + i, .7), C[0] + .05 * i, -20, -.6 + .3 * i) for i in range(5)]                                                                         # los amigos
    fu(golpe(0, .5, .8, 145, 1.), C[2], -17, -.3); fu(toma('relincho', .28, 1.7), C[2] + .02, -15.5, -.3, sal=.2)                                                     # el rey
    fu(golpe(0, .5, .5, 146, .7), C[4], -18, .3); fu(taladro(CAN['dura'] * .9), C[4] + .06, -18, .35); fu(taladro(CAN['dura'] * .4), C[5] + q, -21, .35)                 # el gnomo, con taladro
    [fu(madera(r.uniform(380, 720), 150 + i), C[6] + .028 * i + r.uniform(0, .02), -18, r.uniform(-.8, .8)) for i in range(14)]; [fu(madera(560 + 90 * (k % 2), 170 + k), C[7] + k * q, -20, .4 * (-1) ** k) for k in range(3)]                       # las sillas
    fu(np.tanh(golpe(0, .4, 1.3, 180, 2.) * 1.2), C[8], -13); fu(X.toma('muralla', .6, 1.6), C[8] + .02, -19, sal=.3)                                                       # el Cabezón
    fu(np.tanh(golpe(0, .5, 1.7, 181, 3.) * 1.3), C[10], -10); fu(terrones(1.3, 80, 182), C[10] + .05, -19); [fu(pa(golpe(0, .2, 1.3, 183 + i, 1.2), 500), C[i], -16) for i in range(11, len(C))]                                        # Loarre, y un zancadón por compás
    fu(np.tanh(golpe(0, .8, 1., 190, 1.8) * 1.2), C[12], -13.5); fu(X.S.leer('confeti'), C[12], -20); fu(palmas([(k * q, 1. if k % 3 == 0 else .7) for k in range(12)], CAN['dura'] * 4), C[12], -18.5)                                      # todos
    # 11 · la décima: silencio. Se caen todos, dos pasitos atrás, un bocado… y a esperar
    cl, at, bo, hp, av_, pu = g['clonc'], g['atras'], cm[-1], g['hipo'], g['alivio'], g['pum']; ef(np.tanh(golpe(0, .5, 1.2, 200, 1.) * 1.2), cl, -13, hasta=at[0]); [ef(madera(r.uniform(240, 640), 201 + i), cl + .012 * i + r.exponential(.05), -19 - .5 * i, r.uniform(-.8, .8)) for i in range(12)]
    for i, t in enumerate(at): [ef(roce(.11, 80, 220 + 5 * i + k, (700, 5200)), t + .012 * k, -25, -.6 + .3 * k) for k in range(5)]; ef(pa(golpe(0, .2, .4, 230 + i, .4), 500), t + .07, -23)
    muerde(bo, -13.5, .95, .5); ef(tono(mia('mordisco', .95, 1.35), .95), bo + .24, -25, sal=.1); ef(tripa(), 119., -20.5); ef(hipo(), hp, -21, .05); [ef(suspiro(240 + i), av_ + .035 * i, -25 - .5 * i, -.7 + .23 * i, 'voces') for i in range(7)]
    ef(paneo(X.grillo(pu - z, 4650, .9, 2), -.6), z, -47, capa='ambiente', ent=.5, sal=.05, hasta=pu)                                    # un grillo lejísimos, para que el silencio no parezca una avería
    d = pu - .05 - 121.15; ef(hincha(d, 170, 1150, 40), 121.15, -18, hasta=pu - .05)                                                                    # el globo, que ya no da más de sí
    # 11 bis · ¡PUM!, casi parado y bajo el agua; coge carrerilla, y a flotar
    vl, z = g['vuelan'], e1['traca']; z_ = np.zeros((n(4.5), 2)); mete(z_, golpe(0, 1.2, 1.7, 41, 4.2), 0, 1.); m = S.recorta(toma('mazazo'), -9, .002); mete(z_, m / np.abs(m).max(), 0, .9); q_ = S.recorta(X.S.leer('petardo4'), -20, .002); mete(z_, q_ / np.abs(q_).max(), .015, .9); mete(z_, pop(180, .5), 0, 1.3); z_ = np.tanh(z_ * 1.3)
    k = np.clip((np.arange(len(z_)) / SR - .13) / .12, 0, 1)[:, None]; ef(z_ * (1 - k) + pa(z_, 260) * k * .5, pu, -6, hasta=vl)                                          # de cerca, entero; a la décima, todo se amortigua
    ef(pa(tono(z_, .4), 380), pu + .16, -19, ent=.1, sal=.3, hasta=vl); ef(pa(tono(X.S.leer('publico_ooh')[:n(1.2)], .45), 520), pu + .25, -22, capa='voces', ent=.2, sal=.2, hasta=vl); [ef(pa(golpe(0, .1, .6, 250 + i, .5), 160), pu + .38 + .3 * i, -21) for i in range(2)]
    ef(inverso(vl - pu - .9, 5200), pu + .9, -15.5, hasta=vl); ef(aire(1.1, 300, 5200, .45, .6, 251), vl - .5, -17); ef(X.S.leer('confeti'), vl - .05, -23, sal=.4)
    ef(X.S.leer('viento')[:n(3.2)], vl - .1, -28, capa='ambiente', ent=.2, sal=.5, hasta=z + .3); ef(valle(pa(toma('ciervos', 0., 1.8), 2600), 3., .7), vl + 1.05, -28, -.5, sal=.5, hasta=z + .5); ef(X.lejos(tono(toma('relincho', .28, 1.3), .9)), vl + .35, -31, .6, hasta=z)
    # 12 · migas. Casi nada; el gnomo cae el último, con la cuenta hecha, y la última galleta le toca al sombrero
    f, ate, fa_, to = e0['fin'], g['aterriza'], g['faltan'], g['toc']; bichos(f, FIN, -41)
    for i, t in enumerate(np.sort(f + r.beta(1., 2.2, 46) * (g['cierre'] - f))): ef(miga(260 + i), t, -34 - r.uniform(0, 5), r.uniform(-.9, .9))
    ef(cae_silbando(.62), ate - .62, -24, -.2, hasta=ate); ef(golpe(0, .4, .7, 270, .7), ate, -15.5, -.2); ef(muelle(.4, 190), ate + .02, -23, -.2); ef(parlotea('Te faltan 97.990.', 30, 250, 2), fa_ + .05, -16, -.2, 'voces')
    ef(madera(330, 271), to, -19); ef(miga(272), to, -23); [ef(miga(273 + i), to + .12 + .09 * i, -34, .1 * i) for i in range(3)]
    return {k: sin_sub(x[:n(FIN)]) for k, x in P.items()}

# ---------- mezcla ----------
GANA = 1.
def mezcla(mus, ro, fx, fin):
    N = n(fin); fx = {k: x[:N] for k, x in fx.items()}; mus, ro = mus[:N], ro[:N]; suave = lambda x, f=6: np.clip(M.signal.sosfiltfilt(M.signal.butter(1, f, 'low', fs=SR, output='sos'), x), 0, 1)
    nivel = lambda x, k=.06: 10 * np.log10(M.presencia(x, k) + 1e-9)
    mus = mus * db(-3.5 * suave(np.clip((nivel(fx['efectos']) + 27) / 12, 0, 1)) - 6. * suave(np.clip((nivel(fx['voces']) + 32) / 12, 0, 1)))[:, None]                    # la música se aparta de los golpes y, más, de los gritos
    y = S.limita((mus + ro + sum(fx.values())) * db(GANA), -3., 7); y[-n(.03):] *= np.linspace(1, 0, n(.03))[:, None]; return mus, y
def guarda(y, nombre, titulo):
    fin = os.path.join(S.MEDIA, nombre); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', '-metadata', 'title=' + titulo, fin], input=y.astype(np.float32).tobytes(), check=True)
    print(nombre, round(len(y) / SR, 2), 's ·', os.path.getsize(fin) // 1024, 'KB ·', round(S.lufs(y), 1), 'LUFS · pico real', round(M.pico_real(y), 2), 'dBTP')
def main():
    fx = efectos(); ro = ronda(); mus, y = mezcla(musica(), ro, fx, FIN); guarda(y, 'galletas.mp3', 'No vendemos galletas')
    for k, x in dict(musica=mus, ronda=ro, mezcla=y, **fx).items(): sf.write(os.path.join(A.pistas, k + '.wav'), x.astype(np.float32), SR, subtype='FLOAT')
    u = JACA - .62; t = np.arange(n(JACA)) / SR; k = np.interp(t, [u - .02, u, JACA], [1, .25, .1])[:, None]; _, y = mezcla(musica(True), ro, {q: x[:n(JACA)] * k for q, x in fx.items()}, JACA); guarda(y, 'galletas-jaca.mp3', 'No vendemos galletas (Jaca)')
if __name__ == '__main__': main()
