#!/usr/bin/env python3
"""La música de Brinco: un tema propio, escrito aquí nota a nota, que se viste según por dónde vaya la partida.

  python3 musica.py [--solo tinta,neon] [--salida ../assets]

Todo va en la misma rejilla (compás de 12/8, 1,7415 s) y en sol, y cada pista es un bucle que empieza y acaba en compás: por eso el juego
puede subir, bajar o cruzar pistas en cualquier momento sin que nada se descuadre.
  prado-*   16 compases (A + B): base · melodia · ritmo · contra · fiesta. Se van sumando con las madejas.
  tunel     8 compases (T): lana, tinta, neon y grabado, cada una con su -extra (que crece con las madejas), y cubos.
  *-caza    lo que empuja mientras se huye; *-turbo, solo con turbo; peligro, la madeja gigante encima (8 compases, sin acorde: vale para todos).
  torre y nether, 8 compases, con los acordes del túnel: comparten su caza y su turbo.
  casa      16 compases, el tema del prado en calma. final: los dos golpes en la puerta son las dos últimas notas.
Orquesta: FluidSynth con MuseScore General y FluidR3 (MIT), con el instrumento de animations/selecciones/tools/musica.py. Sintes: numpy.
Cada bucle lleva 0,15 s de más por lado (el MP3 añade silencio en las puntas y así la vuelta se da por dentro); los datos, en assets/musica.js.
"""
import argparse, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, '../../../selecciones/tools'))
import numpy as np, soundfile as sf
from scipy import signal
import sonido as S, musica as M
from sonido import SR, n, est, pa, pb, pbanda, db, lufs, limita
from musica import m

COMP = 76800; BAR = COMP / SR; C = BAR / 12; MARGEN = .15        # C: una corchea
AC = dict(G='G B D', C='C E G', Em='E G B', Am='A C E', D='D F# A', Bm='B D F#')
AC = {k: [m(x + '0') % 12 for x in v.split()] for k, v in AC.items()}
A_ = 'G G C G Em C Am D'.split(); B_ = 'C D Bm Em C D G D'.split(); T_ = 'Em C G D Em C Am D'.split(); P_ = A_ + B_

# ---------- el tema: «corchea duración nota», un compás por tramo. El salto de octava del principio es el muelle ----------
def lee(s): return [(i * 12 + int(a), int(b), m(c)) for i, comp in enumerate(s.split('|')) for a, b, c in (x.split(':') for x in comp.split())]
TEMA = lee('0:2:G4 2:1:B4 3:3:D5 6:3:G5 9:2:E5 11:1:D5|0:2:B4 2:1:D5 3:2:B4 5:1:A4 6:4:G4|0:2:E5 2:1:D5 3:2:E5 5:1:G5 6:3:E5 9:3:C5|0:2:D5 2:1:C5 3:2:B4 5:1:A4 6:5:B4|'
           '0:2:G4 2:1:B4 3:3:E5 6:3:G5 9:2:F#5 11:1:E5|0:2:E5 2:1:D5 3:2:C5 5:1:E5 6:5:G5|0:3:A5 3:2:G5 5:1:E5 6:2:C5 8:1:D5 9:3:E5|0:2:D5 2:1:E5 3:2:F#5 5:1:E5 6:5:D5|'
           '0:5:G5 5:1:E5 6:3:C5 9:3:E5|0:5:F#5 5:1:D5 6:3:A4 9:3:D5|0:2:D5 2:1:E5 3:2:F#5 5:1:D5 6:6:B4|0:2:E5 2:1:F#5 3:2:G5 5:1:F#5 6:5:E5|'
           '0:5:G5 5:1:A5 6:2:G5 8:1:E5 9:3:C5|0:5:A5 5:1:G5 6:2:F#5 8:1:D5 9:3:A4|0:3:G4 3:3:G5 6:3:B5 9:3:G5|0:3:A5 3:3:F#5 6:5:D5')
VUELO = lee('0:3:E5 3:3:G5 6:5:B5 11:1:A5|0:5:G5 5:1:E5 6:6:G5|0:3:D5 3:3:G5 6:5:B5 11:1:C6|0:5:A5 5:1:F#5 6:6:D5|'
            '0:3:E5 3:3:G5 6:5:B5 11:1:D6|0:3:C6 3:3:B5 6:3:G5 9:3:E5|0:2:A5 2:1:B5 3:3:C6 6:3:E5 9:3:A5|0:2:F#5 2:1:A5 3:3:D6 6:5:A5')

def acorde(a, lo, hi): return [k for k in range(lo, hi + 1) if k % 12 in AC[a]]
def raiz(a, lo): return next(k for k in range(lo, lo + 12) if k % 12 == AC[a][0])
def debajo(mel, arm, salto=1):
    """segunda voz: la nota del acorde que queda por debajo"""
    return [(t, d, [k for k in acorde(arm[t // 12], q - 14, q - 3)][-salto]) for t, d, q in mel]
def tr(mel, k): return [(t, d, q + k) for t, d, q in mel]
def cada(arm, f): return [(i * 12 + t, *r) for i, a in enumerate(arm) for t, *r in f(a, i)]

# ---------- instrumentos: (corchea, duración en corcheas, midi[, vel]) → estéreo, tocado dos veces y cogida la segunda vuelta ----------
def vueltas(notas, comp, liga):
    L = comp * 12; return [((t + v * L) * C, d * C * liga, k, (r[0] if r else 92) + (6 if t % 6 == 0 else 0)) for v in range(3) for t, d, k, *r in notas if v < 2 or t < 6]
def corta(x, comp): L = comp * COMP; return x[L:2 * L]
def toca(notas, comp, prog, banco='ms', pan=0., liga=.92, bat=False, dobla=((0, 0),), azar=.004, sem=1):
    seg = (2 * comp + 1) * BAR; y = 0
    for j, (cents, _) in enumerate(dobla): y = y + corta(M.toca(vueltas(notas, comp, liga), prog, 60, seg, banco, bat=bat, azar=0 if bat else azar, desafina=cents, semilla=sem * 10 + j), comp).astype(np.float64)
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4; return (y * .5 + est(y.mean(1)) * .5) * np.array([np.cos(a), np.sin(a)]) * 1.41
def bate(golpes, comp, pan=0., banco='ms', kit=0): return toca([(t, 1, k, v) for t, k, v in golpes], comp, kit, banco, pan, 1, True)
def onda(f, d, tipo, r):
    t = np.arange(n(d)) / SR; h = np.arange(1, max(2, min(60, int(15000 / f))))
    if tipo == 'cuadrada': a = np.where(h % 2, 1 / h, 0)
    elif tipo == 'cuarto': a = np.sin(np.pi * h * .25) / h * 1.4
    elif tipo == 'triangulo': a = np.where(h % 2, 1 / h ** 2, 0)
    else: a = 1 / h
    return sum(q * np.sin(2 * np.pi * f * k * t + r.uniform(0, 6.28) * (tipo == 'sierra')) for k, q in zip(h, a) if q)
def sinte(notas, comp, tipo, pan=0., liga=.9, at=.004, cae=.25, sost=.6, sale=.06, voces=((0, 0),), corte=None, abre=0., vib=0.):
    """sinte sumando armónicos, sin asperezas; voces = [(cents, pan)] · corte: filtro que se cierra en cada nota (Hz de la nota × corte)"""
    L = comp * COMP; y = np.zeros((L + n(4), 2)); r = np.random.default_rng(3); cache = {}
    for t, d, k, *v in notas:
        d = d * C * liga; q = (k, round(d, 4)); g = (v[0] if v else 92) / 100
        if q not in cache:
            z = 0
            for ce, p in voces:
                x = onda(440 * 2 ** ((k - 69 + ce / 100) / 12), d + sale, tipo, r); s = np.arange(len(x)) / SR
                if corte: a, b = pa(x, min(16000, 440 * 2 ** ((k - 69) / 12) * corte)), pa(x, min(16000, 440 * 2 ** ((k - 69) / 12) * corte * (1 + abre))); e = np.exp(-s / .09); x = a * (1 - e) + b * e
                e = np.minimum(1, s / at) * (sost + (1 - sost) * np.exp(-s / cae)) * np.clip((d + sale - s) / sale, 0, 1); a = (np.clip(pan + p, -1, 1) + 1) * np.pi / 4; z = z + (x * e)[:, None] * np.array([np.cos(a), np.sin(a)])
            cache[q] = z
        z = cache[q]; i = int(round(t * C * SR)); y[i:i + len(z)] += z[:len(y) - i] * g
    y[:n(4)] += y[L:L + n(4)] if L >= n(4) else 0; return y[:L]
def golpe(ts, comp, f):
    """percusión hecha a mano: f(i) → estéreo"""
    L = comp * COMP; y = np.zeros((L + n(3), 2))
    for i, (t, v) in enumerate(ts): x = est(f(i)); k = int(round(t * C * SR)); y[k:k + len(x)] += x[:len(y) - k] * v
    y[:n(3)] += y[L:]; return y[:L]
rg = np.random.default_rng(11)
def bombo(f0=150, f1=48, d=.32, clic=.3): t = np.arange(n(d)) / SR; fase = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .028)) / SR; return np.sin(fase) * np.exp(-t / (d * .38)) * np.clip((d - t) / .03, 0, 1) + clic * rg.standard_normal(len(t)) * np.exp(-t / .002)
def caja80(d=.28): t = np.arange(n(d)) / SR; x = pb(rg.standard_normal((len(t), 2)), 900) * np.where(t < d * .72, 1 - t / d * .5, np.exp(-(t - d * .72) / .012) * .64)[:, None]; return x * .5 + est(np.sin(2 * np.pi * 185 * t) * np.exp(-t / .05)) * .7
def chis(d=.05, f=7000): t = np.arange(n(d)) / SR; return pb(rg.standard_normal((len(t), 2)), f) * np.exp(-t / (d * .3))[:, None] * .5
def eco(x, corcheas, v=.35, veces=4):
    y = x.copy(); r = int(round(corcheas * C * SR))
    for i in range(1, veces + 1): y += np.roll(x[:, ::-1] if i % 2 else x, r * i, 0) * v ** i
    return y
def sala(x, seg=1.4, mz=.22, sem=5, grave=180, agudo=6500):
    """la cola que se sale por el final entra por el principio: es un bucle"""
    S.rng = np.random.default_rng(sem); y = S.reverb(np.concatenate([x, x]), seg, mz, grave, agudo, .018); return y[len(x):2 * len(x)]
def mezcla(*p):
    """[(audio, dB LUFS entre pistas)] cada una a su nivel"""
    return sum(x * db(v - lufs(np.concatenate([x, x])[:n(20)])) for x, v in p)
def humaniza(g, r=np.random.default_rng(4)): return [(t, k, int(v * r.uniform(.86, 1.06))) for t, k, v in g]

# ---------- prado ----------
def prado_base():
    raj = cada(P_, lambda a, i: [(t, d, k, v) for t, d, v in ((3, 2, 74), (5, 1, 58), (9, 2, 76), (11, 1, 60)) for k in acorde(a, 55, 71)[:4]])
    bajo = cada(P_, lambda a, i: [(0, 2, raiz(a, 40)), (6, 2, raiz(a, 40) - 5 if raiz(a, 40) > 44 else raiz(a, 40) + 7), (11, 1, raiz(a, 40), 74)])
    return sala(mezcla((toca(raj, 16, 24, pan=.3, liga=.7), -20), (toca(raj, 16, 25, 'fl', pan=-.35, liga=.6), -24), (toca(bajo, 16, 45, dobla=((-3, 0), (3, 0))), -18), (toca(bajo, 16, 32), -21),
                       (bate(humaniza([(i * 12 + t, 70, 64 if t % 3 else 84) for i in range(16) for t in (0, 2, 3, 5, 6, 8, 9, 11)]), 16, -.4), -31)))
def prado_melodia():
    return sala(mezcla((toca(TEMA, 16, 71, pan=-.12, liga=.86), -18), (toca(TEMA, 16, 12, pan=.25, liga=.9), -20), (toca(tr(TEMA, 12), 16, 45, 'fl', pan=.4), -25), (toca([q for q in debajo(TEMA, P_) if q[0] >= 96], 16, 71, 'fl', pan=.35, liga=.84), -23)), 1.6, .25)
def prado_ritmo():
    G = [(i * 12 + t, k, v) for i in range(16) for t, k, v in ((0, 36, 96), (6, 36, 88), (3, 39, 84), (9, 39, 92), (0, 54, 70), (3, 54, 92), (6, 54, 70), (9, 54, 96))]
    K = [(i * 12 + t, 85, v) for i in range(16) for t, v in (((0, 92), (2, 66), (3, 86), (5, 66), (6, 92), (7, 60), (8, 66), (9, 88), (11, 70)) if i % 4 != 3 else ((0, 92), (3, 86), (6, 96), (7, 76), (8, 80), (9, 96), (10, 82), (11, 88)))]
    return sala(mezcla((bate(humaniza(G), 16, .05), -20), (bate(humaniza(K), 16, .45), -23), (golpe([(i * 6, 1 if i % 2 == 0 else .8) for i in range(32)], 16, lambda i: bombo(110, 62, .22, .05)), -23)), 1., .16)
def prado_contra():
    lineas = cada(P_, lambda a, i: [(0, 6, acorde(a, 55, 69)[-1]), (6, 6, acorde(a, 52, 66)[-1])]); fuelle = cada(P_, lambda a, i: [(t, d, k, v) for t, d, v in ((0, 2, 78), (3, 3, 88), (6, 2, 76), (9, 3, 90)) for k in acorde(a, 60, 74)[:3]])
    resp = [q for i in range(16) if i % 2 for q in ((i * 12 + 7, 1, acorde(P_[i], 72, 90)[0]), (i * 12 + 8, 1, acorde(P_[i], 72, 90)[1]), (i * 12 + 9, 3, acorde(P_[i], 72, 90)[2]))]
    return sala(mezcla((toca(fuelle, 16, 21, pan=.35, liga=.7), -22), (toca(fuelle, 16, 21, 'fl', pan=-.3, liga=.7), -25), (toca(lineas, 16, 42, pan=-.25, liga=.97, dobla=((-4, 0), (4, 0))), -21), (toca(resp, 16, 72, pan=.5), -25)))
def prado_fiesta():
    met = [(t, d, k, 104) for t, d, k in debajo(TEMA, P_)] + [(t, d, k, 100) for t, d, k in tr(TEMA, 0)]
    corre = cada(P_, lambda a, i: [(t, 1, (acorde(a, 67, 88) * 2)[[0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 1][t]], 80) for t in range(12)])
    red = [(i * 12 + t, 38, v) for i in range(16) for t, v in ((2, 44), (3, 92), (5, 46), (8, 44), (9, 96), (10, 52), (11, 60))] + [(180 + t, 38, 60 + 5 * t) for t in range(12)] + [(0, 49, 100), (96, 49, 96)]
    return sala(mezcla((toca(met, 16, 56, pan=-.2, liga=.72, dobla=((-3, 0), (4, 0))), -19.5), (toca(tr(debajo(TEMA, P_), -12), 16, 57, pan=.25, liga=.75), -23), (toca(corre, 16, 48, pan=.4, liga=.8), -24), (toca(tr(TEMA, 12), 16, 9, pan=.1), -26), (bate(humaniza(red), 16, .1), -22)), 1.6, .24)

# ---------- túnel ----------
ARPA = lambda lo, orden, v=84: cada(T_, lambda a, i: [(t, 1, acorde(a, lo, lo + 30)[orden[t]], v) for t in range(12)])
def lana():
    cu = [(i * 12, 12, k) for i, a in enumerate(T_) for k in acorde(a, 55, 76)[:5]]; bajo = cada(T_, lambda a, i: [(t, 2 if t % 3 == 0 else 1, raiz(a, 36) + (12 if t in (5, 11) else 0), 96) for t in (0, 2, 3, 5, 6, 8, 9, 11)])
    G = [(i * 12 + t, 1) for i in range(8) for t in (0, 3, 6, 9)]; P = [(i * 12 + t, 39, 92) for i in range(8) for t in (3, 9)] + [(i * 12 + t, 42 if t % 3 else 46, 70) for i in range(8) for t in (2, 3, 5, 8, 9, 11)] + [(0, 49, 104)]
    return sala(mezcla((toca(cu, 8, 48, liga=1, dobla=((-6, 0), (6, 0))), -21), (sinte(bajo, 8, 'sierra', liga=.8, corte=5, abre=2, voces=((-6, 0), (6, 0))), -20), (toca(ARPA(67, [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 2, 1]), 8, 46, pan=.35), -23), (golpe(G, 8, lambda i: bombo()), -19), (bate(P, 8), -23), (toca(VUELO, 8, 71, pan=-.1), -21), (sinte(VUELO, 8, 'triangulo', liga=.95, voces=((0, -.3), (7, .3))), -23)), 2.2, .26)
def lana_extra():
    co = [(i * 12, 12, k) for i, a in enumerate(T_) for k in acorde(a, 62, 79)[:4]]
    return sala(mezcla((toca(VUELO, 8, 56, liga=.9, dobla=((-3, 0), (4, 0))), -20), (toca(debajo(VUELO, T_), 8, 60, pan=.3, liga=.95), -21), (toca(co, 8, 52, liga=1, dobla=((-7, 0), (7, 0))), -22), (eco(toca(ARPA(79, [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1]), 8, 9, pan=-.4), 3, .4), -25), (toca(tr(VUELO, 12), 8, 48, liga=.95), -24)), 2.4, .3)
def tinta():      # club de jazz en blanco y negro: contrabajo que anda, escobillas y trompeta con sordina
    anda = []
    for i, a in enumerate(T_):
        r, q, s = raiz(a, 38), acorde(a, 38, 57), raiz(T_[(i + 1) % 8], 38); anda += [(i * 12, 3, r), (i * 12 + 3, 3, q[q.index(r) + 1]), (i * 12 + 6, 3, q[q.index(r) + 2]), (i * 12 + 9, 3, s + (1 if i % 2 else -1))]
    pl = [(i * 12 + t, k, v) for i in range(8) for t, k, v in ((0, 51, 78), (3, 51, 94), (5, 51, 66), (6, 51, 78), (9, 51, 96), (11, 51, 66), (3, 44, 80), (9, 44, 84), (8, 38, 34), (11, 38, 30))]
    pi = cada(T_, lambda a, i: [(t, 1, k + (0 if j < 3 else 3 if a in ('Em', 'Am') else 4), 74) for t in ((2, 5) if i % 2 else (5, 11)) for j, k in enumerate(acorde(a, 59, 72)[:4])])
    esc = golpe([(i * 3, .8 + .2 * (i % 2)) for i in range(32)], 8, lambda i: pbanda(rg.standard_normal((n(.34), 2)), 2200, 8000) * np.sin(np.linspace(0, np.pi, n(.34)))[:, None] ** 2)
    return sala(mezcla((toca(anda, 8, 32, liga=.95, dobla=((0, 0),)), -17), (bate(humaniza(pl), 8, .3, kit=40), -23), (esc, -30), (toca(pi, 8, 0, pan=-.4, liga=.6), -23), (toca(VUELO, 8, 59, pan=.1, liga=.82), -19)), 1.1, .2)
def tinta_extra():
    met = cada(T_, lambda a, i: [(t, d, k, 104) for t, d in (((8, 1), (11, 1)) if i % 2 == 0 else ((2, 1), (6, 2))) for k in acorde(a, 60, 77)[:4]])
    return sala(mezcla((toca(debajo(VUELO, T_), 8, 66, pan=-.3, liga=.8), -20), (toca(met, 8, 61, pan=.25, liga=.6), -20), (toca(tr(VUELO, 0), 8, 11, pan=.45), -23), (toca(cada(T_, lambda a, i: [(t, 1, acorde(a, 79, 98)[(t * 5 + i) % 4], 70) for t in (3, 4, 5, 9, 10, 11)]), 8, 0, pan=-.5), -26)), 1.2, .22)
def neon():       # sintetizadores y caja con puerta
    bajo = cada(T_, lambda a, i: [(t, 1, raiz(a, 33) + (12 if t % 3 == 2 else 0), 100) for t in range(12)]); pad = [(i * 12, 12, k) for i, a in enumerate(T_) for k in acorde(a, 52, 72)[:4]]
    b = sinte(bajo, 8, 'sierra', liga=.75, corte=3, abre=5, sost=.3, cae=.1, voces=((-5, 0), (5, 0))); p = sinte(pad, 8, 'sierra', liga=1, at=.05, sost=1, sale=.2, corte=4, voces=((-14, -.8), (-5, .4), (5, -.4), (14, .8)))
    bomba = np.tile(1 - .65 * np.exp(-np.arange(COMP // 4) / SR / .11), 32)[:, None]
    return sala(mezcla((b * bomba, -18), (p * bomba, -23), (golpe([(i * 3, 1) for i in range(32)], 8, lambda i: bombo(180, 46, .3, .5)), -18), (golpe([(i * 6 + 3, 1) for i in range(16)], 8, lambda i: caja80()), -20.5), (golpe([(t, .9 if t % 3 else .5) for t in range(96)], 8, lambda i: chis()), -30),
                       (eco(sinte(VUELO, 8, 'cuadrada', liga=.9, corte=6, abre=1, voces=((-6, -.2), (6, .2))), 2, .33), -19.5)), 1.3, .18)
def neon_extra():
    arp = eco(sinte(ARPA(72, [0, 2, 4, 1, 3, 5, 2, 4, 6, 3, 5, 4]), 8, 'sierra', liga=.5, corte=5, abre=3, sost=.1, cae=.06), 2, .45); som = [(i * 12 + t, .9 - .1 * j) for i in (3, 7) for j, t in enumerate((6, 7, 8, 9, 10, 11))]
    return sala(mezcla((arp, -21), (sinte(tr(debajo(VUELO, T_), 0), 8, 'sierra', liga=.9, corte=6, voces=((-12, -.6), (0, 0), (12, .6))), -21), (sinte(tr(VUELO, 12), 8, 'sierra', liga=.9, corte=5, voces=((-9, .5), (9, -.5))), -22), (golpe(som, 8, lambda i: bombo(320 - 38 * i % 230, 130 - 13 * (i % 6), .3, .2)), -24)), 1.6, .24)
PENTA = lambda mel: [(t, d, k + {6: 1, 0: -1}.get(k % 12, 0)) for t, d, k in mel]      # sol pentatónica: ni fa# ni do
def grabado():    # koto, flauta de caña y tambores
    ko = []
    for t, d, k in PENTA(VUELO): ko += [(t, d, k, 100)] + ([(t + 2, 1, k - 12, 70), (t + 4, 1, k, 60)] if d >= 5 else [])
    fl = PENTA([(t, d, k) for t, d, k in VUELO if d >= 3]); q = lambda a: [k for k in range(40, 60) if k % 12 in (AC[a][0], (AC[a][0] + 7) % 12)]
    baj = cada(T_, lambda a, i: [(0, 4, q(a)[0], 100), (0, 4, q(a)[1], 90), (6, 3, q(a)[1], 84), (9, 3, q(a)[2], 80)]); tk = [(i * 12 + t, 3, k, v) for i in range(8) for t, k, v in ((0, 38, 118), (5, 45, 74), (6, 40, 100), (9, 45, 84), (11, 45, 90))]
    cla = [(i * 12 + t, 76 if t != 9 else 77, 86) for i in range(8) for t in ((3, 9) if i % 4 != 3 else (3, 6, 8, 9, 10, 11))]
    return sala(mezcla((toca(ko, 8, 107, pan=-.2, liga=1.6), -18), (toca(ko, 8, 107, 'fl', pan=.2, liga=1.6), -22), (toca(fl, 8, 77, pan=.15, liga=.98), -20), (toca(baj, 8, 107, 'fl', pan=.3, liga=1.5), -22), (toca(tk, 8, 116, liga=1, azar=0), -19), (bate(cla, 8, -.45), -26)), 2.4, .28)
def grabado_extra():
    sha = [(t + i, 1, k, 90 - 8 * i) for t, d, k in PENTA(debajo(VUELO, T_)) for i in range(min(d, 3))]; tk = [(i * 12 + t, 2, 48 if t % 3 else 43, v) for i in range(8) for t, v in ((1, 60), (2, 72), (3, 96), (4, 60), (7, 64), (8, 76), (9, 100), (10, 70))]
    cu = [(i * 12, 12, k) for i, a in enumerate(T_) for k in PENTA([(0, 0, x) for x in acorde(a, 55, 74)[:4]])]; cu = [(t, d, k[2]) for t, d, k in cu]
    return sala(mezcla((toca(sha, 8, 106, pan=.4, liga=.8), -20.5), (toca(tk, 8, 116, 'fl', azar=0), -20.5), (toca(cu, 8, 49, liga=1), -22), (toca(tr(PENTA(VUELO), 12), 8, 14, pan=-.35), -26), (toca(PENTA(VUELO), 8, 75, pan=-.1), -23)), 2.6, .3)
def cubos():      # ocho bits: dos cuadradas, un triángulo y ruido
    arp = [(i * 12 + t / 2, .5, acorde(a, 60, 80)[[0, 1, 2, 3][t % 4]], 70) for i, a in enumerate(T_) for t in range(24)]; bajo = cada(T_, lambda a, i: [(t, 1.4, raiz(a, 40) + (12 if t % 6 == 5 else 0), 100) for t in (0, 2, 3, 5, 6, 8, 9, 11)])
    rui = lambda i: np.repeat(rg.uniform(-1, 1, n(.07) // 6), 6) * np.exp(-np.arange(n(.07) // 6 * 6) / SR / (.03 if i % 2 else .012))
    y = mezcla((sinte(VUELO, 8, 'cuadrada', pan=-.15, liga=.86, sost=.7), -18), (sinte(arp, 8, 'cuarto', pan=.3, liga=.9, sost=.5, cae=.05, sale=.005), -24), (sinte(bajo, 8, 'triangulo', liga=.85, sost=1), -19), (golpe([(i * 3, 1) for i in range(32)], 8, rui), -24), (golpe([(i * 3, 1) for i in range(0, 32, 2)], 8, lambda i: np.round(bombo(200, 60, .14, 0) * 8) / 8), -23))
    return np.round(y * 60) / 60 * .7 + y * .3
def casa():       # el tema, por fin quieto: a mitad de paso, junto al fuego
    lento = [(t * 2, d * 2, k) for t, d, k in TEMA if t < 96]; P = [a for a in A_ for _ in (0, 1)]
    gui = cada(P, lambda a, i: [(t, 5, ([raiz(a, 43)] + acorde(a, 55, 76))[[0, 1, 2, 3][j]], 70 - 4 * j) for j, t in enumerate((0, 3, 6, 9))]); cu = [(i * 24, 24, k, 74) for i, a in enumerate(A_) for k in acorde(a, 50, 70)[:4]]
    return sala(mezcla((toca(lento, 16, 0, liga=.98, azar=.012), -20), (toca(tr(lento, 12), 16, 10, pan=.25, azar=.01), -26), (toca(gui, 16, 24, pan=-.3, liga=1.4, azar=.01), -21), (toca(cu, 16, 49, liga=1), -25), (sinte(tr([q for q in debajo(lento, [a for a in P])], 0), 16, 'triangulo', pan=.4, at=.02, sost=.4), -30)), 2.4, .3)

# ---------- la carrera: lo que persigue y lo que empuja ----------
def caza(arm, comp):
    """siempre debajo mientras se huye: cuerdas a corcheas, bajo que no para y timbales"""
    ost = cada(arm, lambda a, i: [(t, 1, [raiz(a, 43), raiz(a, 43), acorde(a, 50, 66)[1]][t % 3] + (12 if t in (4, 10) else 0), 104 if t % 3 == 0 else 78) for t in range(12)])
    bajo = cada(arm, lambda a, i: [(t, 1, raiz(a, 33) + (12 if t in (5, 11) else 0), 104 if t % 3 == 0 else 84) for t in (0, 2, 3, 5, 6, 8, 9, 10, 11)]); acento = cada(arm, lambda a, i: [(t, 1, k, 100) for t in ((0, 9) if i % 2 == 0 else (0, 3, 9)) for k in acorde(a, 55, 70)[:3]])
    tim = [(i * 12 + t, 1, raiz(a, 38), v) for i, a in enumerate(arm) for t, v in (((0, 112), (6, 84), (9, 96)) if i % 4 != 3 else ((0, 112), (6, 86), (7, 80), (8, 90), (9, 100), (10, 92), (11, 108)))]
    G = [(i * 12 + t, k, v) for i in range(comp) for t, k, v in ((0, 42, 88), (1, 42, 50), (2, 42, 64), (3, 42, 84), (4, 42, 50), (5, 42, 64), (6, 42, 88), (7, 42, 50), (8, 46, 66), (9, 42, 84), (10, 42, 50), (11, 42, 64), (3, 38, 100), (9, 38, 104))]
    return sala(mezcla((toca(ost, comp, 48, pan=-.3, liga=.55, dobla=((-4, 0), (4, 0))), -19), (toca(ost, comp, 45, 'fl', pan=.3, liga=.5), -23), (toca(bajo, comp, 34, liga=.7), -18), (toca(tim, comp, 47, azar=0), -20), (toca(acento, comp, 61, pan=.2, liga=.6), -24), (bate(humaniza(G), comp, .1), -22), (golpe([(i * 3, 1 if i % 2 == 0 else .85) for i in range(comp * 4)], comp, lambda i: bombo(150, 50, .24, .25)), -19)), 1., .15)
def turbo(arm, comp):
    """solo mientras dura el turbo: arpegio a semicorcheas, el acorde abierto arriba y el doble de golpes"""
    arp = [(i * 12 + t / 2, .5, acorde(a, 72, 100)[[0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5][t % 12] % len(acorde(a, 72, 100))], 96 if t % 6 == 0 else 78) for i, a in enumerate(arm) for t in range(24)]; pad = [(i * 12, 12, k) for i, a in enumerate(arm) for k in acorde(a, 60, 82)[:5]]
    P = [(i * 12 + t, k, v) for i in range(comp) for t, k, v in [(q, 54, 96 if q % 3 == 0 else 70) for q in range(12)] + [(1.5, 38, 60), (4.5, 38, 66), (7.5, 38, 60), (10.5, 38, 74)]] + [(i * 24, 49, 90) for i in range(comp // 2)]
    bomba = np.tile(1 - .55 * np.exp(-np.arange(COMP // 4) / SR / .1), comp * 4)[:, None]
    return sala(mezcla((sinte(arp, comp, 'sierra', liga=.7, corte=5, abre=3, sost=.2, cae=.06, sale=.01, voces=((-7, -.5), (7, .5))), -20), (sinte(pad, comp, 'sierra', liga=1, at=.02, sost=1, sale=.15, corte=5, voces=((-13, -.8), (-4, .4), (4, -.4), (13, .8))) * bomba, -20), (bate(humaniza(P), comp, -.1), -23), (golpe([(i * 1.5, .9 if i % 2 else .5) for i in range(comp * 8)], comp, lambda i: chis(.04, 6000)), -28)), 1.2, .18)
def peligro():
    """la madeja gigante encima: corazón, contrabajos que tiemblan y un semitono que roza"""
    cor = [(i * 6 + t, v) for i in range(16) for t, v in ((0, 1), (1, .7))]; ped = [(i * 12, 12, k, 100) for i in range(8) for k in (28, 40)]; roce = [(t, 1, 52 + (t // 2) % 2, 70 + 4 * (t % 12)) for t in range(96)]; sube = [(i * 12 + t * .5, .5, 64 + (t % 2) + 2 * (i % 4), 50 + 3 * t) for i in range(8) for t in range(24)]
    return sala(mezcla((golpe(cor, 8, lambda i: bombo(80, 38, .4, .04)), -17), (toca(ped, 8, 44, liga=1, dobla=((-6, 0), (6, 0))), -20), (toca(roce, 8, 44, 'fl', liga=1, pan=-.3), -23), (toca(sube, 8, 44, pan=.4, liga=.9), -26), (toca([(0, 10, 28, 110), (48, 10, 28, 110)], 8, 58, liga=1), -22)), 2., .25)

# ---------- cubos ----------
def torre():      # la torre: todo sube
    esc = [(i * 12 + t, 1, acorde(a, 60, 96)[t % 6 + (3 if t >= 6 else 0)], 90) for i, a in enumerate(T_) for t in range(12)]; bajo = cada(T_, lambda a, i: [(t, 1.2, raiz(a, 40) + (12 if t % 3 == 2 else 0), 100) for t in (0, 2, 3, 5, 6, 8, 9, 11)])
    M_ = [(i * 12 + t, 38, v) for i in range(8) for t, v in ((0, 96), (2, 60), (3, 88), (5, 60), (6, 96), (7, 56), (8, 66), (9, 90), (10, 60), (11, 72))]; rui = lambda i: np.repeat(rg.uniform(-1, 1, n(.06) // 5), 5) * np.exp(-np.arange(n(.06) // 5 * 5) / SR / .015)
    y = mezcla((sinte(esc, 8, 'cuarto', pan=.3, liga=.8, sost=.4, cae=.06), -22), (toca(esc, 8, 8, pan=-.3), -23), (sinte(VUELO, 8, 'cuadrada', pan=-.1, liga=.86, sost=.7), -20), (toca(tr(VUELO, 12), 8, 72, pan=.2, liga=.85), -22), (sinte(bajo, 8, 'triangulo', liga=.85, sost=1), -18), (bate(humaniza(M_), 8), -24), (golpe([(i * 3, 1) for i in range(32)], 8, rui), -25), (golpe([(i * 3, 1) for i in range(0, 32, 2)], 8, lambda i: np.round(bombo(200, 60, .14, 0) * 8) / 8), -21))
    return sala(y, 1.2, .16)
def nether():     # el pasillo caliente: el mismo camino, abajo y en ascuas
    rif = cada(T_, lambda a, i: [(t, 1, raiz(a, 28) + q, v) for t, q, v in ((0, 0, 110), (1, 0, 80), (2, 0, 84), (3, 12, 104), (4, 0, 80), (5, 1, 96), (6, 0, 108), (7, 0, 80), (8, 0, 84), (9, 12, 104), (10, 7, 92), (11, 1, 98))]); coro = [(i * 12, 12, k) for i, a in enumerate(T_) for k in acorde(a, 47, 62)[:3]]
    tk = [(i * 12 + t, 3, k, v) for i in range(8) for t, k, v in ((0, 36, 120), (4, 41, 80), (5, 41, 92), (6, 36, 112), (9, 41, 104), (10, 43, 84), (11, 45, 96))]; mel = tr(VUELO, -12); y = sinte(rif, 8, 'sierra', liga=.75, corte=5, abre=4, sost=.5, cae=.1, voces=((-8, -.3), (8, .3))); y = np.tanh(y / np.abs(y).max() * 5)
    yun = golpe([(i * 6 + 3, 1 if i % 2 else .7) for i in range(16)], 8, lambda i: sum(np.sin(2 * np.pi * f * np.arange(n(.5)) / SR) * np.exp(-np.arange(n(.5)) / SR / q) for f, q in ((523, .12), (1370, .09), (2210, .05), (3380, .03))))
    return sala(mezcla((y, -19), (toca(coro, 8, 52, liga=1, dobla=((-9, 0), (9, 0))), -21), (toca(tk, 8, 116, azar=0), -18), (toca(mel, 8, 43, pan=-.15, liga=.9, dobla=((-5, 0), (5, 0))), -20), (toca(mel, 8, 57, pan=.2, liga=.85), -21), (yun, -26), (golpe([(i * 3, 1) for i in range(32)], 8, lambda i: bombo(130, 42, .3, .3)), -20)), 2.2, .24)

PISTAS = {'prado-base': (prado_base, 16, -21), 'prado-melodia': (prado_melodia, 16, -20), 'prado-ritmo': (prado_ritmo, 16, -23), 'prado-contra': (prado_contra, 16, -24), 'prado-fiesta': (prado_fiesta, 16, -21),
          'lana': (lana, 8, -18), 'lana-extra': (lana_extra, 8, -21), 'tinta': (tinta, 8, -18), 'tinta-extra': (tinta_extra, 8, -22), 'neon': (neon, 8, -18), 'neon-extra': (neon_extra, 8, -22), 'grabado': (grabado, 8, -18), 'grabado-extra': (grabado_extra, 8, -22), 'cubos': (cubos, 8, -19), 'casa': (casa, 16, -21),
          'prado-caza': (lambda: caza(P_, 16), 16, -19), 'prado-turbo': (lambda: turbo(P_, 16), 16, -20), 'tunel-caza': (lambda: caza(T_, 8), 8, -21), 'tunel-turbo': (lambda: turbo(T_, 8), 8, -20), 'peligro': (peligro, 8, -18), 'torre': (torre, 8, -18), 'nether': (nether, 8, -18)}
def final():
    """re, si… y los dos golpes en la madera son sol y sol. Los golpes los pone efectos.py: aquí va lo que suena detrás. El primero cae en 0,1 s y el segundo una negra con puntillo después"""
    ac = [(0, 10, k, 100) for k in (43, 50, 55, 59, 62, 67)]; sub = [(j * .5, 1, acorde('G', 67, 98)[j], 86) for j in range(9)] + [(5, 8, m('G6'), 92)]; notas = lambda L, d: [((3 + t) * C + .1, q * C * d, k, v) for t, q, k, v in L]
    f = lambda L, p, b='ms', d=1.: M.toca(notas(L, d) if L else [], p, 60, 4.6, b, azar=.003).astype(np.float64)
    u = [(-3, 1.4, m('G4'), 104)]; x = [(f(u + ac, 45), -15), (f(ac, 24, d=1.4), -19), (f(ac, 48), -21), (f(sub, 9), -23), (f(sub, 46), -22)]; y = sum(a * db(v - S.momento(a)) if hasattr(S, 'momento') else a * db(v - lufs(a)) for a, v in x)
    S.rng = np.random.default_rng(2); y = S.reverb(y, 2, .25)[:n(4.6)]; y[-n(.8):] *= np.linspace(1, 0, n(.8))[:, None] ** 2; return y

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--solo'); ap.add_argument('--salida', default=os.path.join(AQUI, '../assets')); A = ap.parse_args(); solo = A.solo and A.solo.split(','); os.makedirs('/tmp/brinco', exist_ok=True)
    def hace(k):
        f, comp, L = PISTAS[k]; x = f(); x = x - pb(x, 7000, 1) * .15; d = np.concatenate([x, x]); x = limita(d * db(L - lufs(d)), -2)[len(x) // 2:][:len(x)]; x = np.roll(x, len(x) // 2, 0)
        q = n(MARGEN); sf.write(f'/tmp/brinco/{k}.wav', np.concatenate([x[-q:], x, x[:q]]), SR, subtype='PCM_24'); return k, 20 * np.log10(np.abs(x).max()), lufs(np.concatenate([x, x]))
    with ThreadPoolExecutor(4) as ex:
        for k, p, l in ex.map(hace, [k for k in PISTAS if not solo or k in solo]): print(f'{k:16} pico {p:6.1f}  LUFS {l:6.1f}', flush=True)
    if not solo or 'final' in solo: x = final(); sf.write('/tmp/brinco/final.wav', limita(x * db(-17 - lufs(x)), -2), SR, subtype='PCM_24')
    for k in [*PISTAS, 'final']:
        if not solo or k in solo: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'/tmp/brinco/{k}.wav', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', f'{A.salida}/{k}.mp3'], check=True)
    # la melodía que está sonando en cada acorde: con esto las madejas y las campanas entonan con la música
    open(f'{A.salida}/musica.js', 'w').write('// lo escribe tools/musica.py\nexport default ' + json.dumps(dict(compas=BAR, margen=MARGEN, pistas={k: v[1] for k, v in PISTAS.items()}, acordes={'prado': P_, 'tunel': T_, 'casa': [a for a in A_ for _ in (0, 1)], 'torre': T_, 'nether': T_}, notas=AC), separators=(',', ':')) + ';\n')
