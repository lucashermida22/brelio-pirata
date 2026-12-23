"""La música de «Convocados», original, escrita a nota. Un trozo por golpe, para que cada uno caiga cuando diga la película y mover una escena no obligue a tocar las demás.

La idea: ocho amigos y una llamada. La cascada va con la música que ya tenía; sobre las nubes suena el tema a lo grande, y el desierto lo repite más serio y sin la última nota, y nadie lo nota. Cuando la gota
cae hecha un cubo la orquesta se pixela, y desde ahí el tema cambia de traje con cada mundo. Con cada sí suena la llamada, siempre el mismo motivo y con un instrumento más: koto (Alex), marimba (Pol), fagot
(Joan), clarinete (Ana), sinte (Álvaro), guitarra (Mati), coro y trompas (Lucas). Con Jordi no hay música. En la arena vuelve entera, menos la última nota: falta uno. Llega con el sello del 8/8.
En las pausas del guion no entra nada nuevo: ahí está la gracia. Los segundos de cada trozo cuentan desde que empieza su escena.
"""
import numpy as np
from scipy import signal
import sagrada_sonido as B, ana_musica as O, sonido as S
from ana_musica import Parte, acorde, redoble
from ana_efectos import golpe, inverso
from musica import m
from sonido import SR, n, tt, est, pa, pb, pbanda, db, momento, paneo
import sagrada_bloques as Q
O.AC.update({'Am': ['A', 'C', 'E'], 'Asus': ['A', 'D', 'E'], 'E': ['E', 'G#', 'B'], 'F#m': ['F#', 'A', 'C#']})
O.INST.update({'dulce': ([(74, 'fl', 0, 1), (74, 'ms', 7, .3)], .02), 'koto': ([(107, 'ms', 0, 1), (107, 'fl', 3, .7)], .004), 'shaku': ([(77, 'ms', 0, 1), (77, 'fl', 4, .4)], .03), 'slap': ([(36, 'ms', 0, 1), (37, 'fl', 0, .6)], .004), 'kalimba': ([(108, 'ms', 0, 1), (108, 'fl', 0, .5)], .004), 'orq': ([(55, 'ms', 0, 1), (55, 'fl', 0, .7)], .008), 'pad': ([(89, 'ms', -5, 1), (89, 'fl', 6, .8)], .03), 'neon': ([(90, 'ms', -6, 1), (81, 'fl', 7, .5)], .01)})
MENOR = O.frase('0 1.5 D5|1.5 .5 A4|2 1 D5|3 1 F5|4 1.5 E5|5.5 2.4 A5|8 1.5 G5|9.5 .5 F5|10 1 E5|11 1 C5|12 1.5 F5|13.5 .5 G5|14 2 E5'); CMEN = ['Dm', 'Am', 'C', 'F']
MAYOR = O.frase('0 1.5 D5|1.5 .5 A4|2 1 D5|3 1 F#5|4 1.5 E5|5.5 2.4 A5|8 1.5 G5|9.5 .5 F#5|10 1 E5|11 1 B4|12 1.5 F#5|13.5 .5 G5|14 2 E5'); CMAY = ['D', 'A', 'G', 'D']
def notas(mel, q, t0, tr=0, vel=104, de=0, a=99, liga=.94): return [(t0 + (t - de) * q, d * q * liga, k + tr, vel + (9 if t % 2 == 0 else 0)) for t, d, k in mel if de <= t < a]
def ac(c, t, d, lo, hi, v): return [(t, d, k, v) for k in acorde(c, lo, hi)]
def bajo(c, lo=36): r = m(O.AC[c][0] + '1'); return next(k for k in range(lo, lo + 12) if (k - r) % 12 == 0)

def llama(p, k, t0, q, M=MAYOR, H=((0, 4, 'D'), (4, 2.5, 'A')), sube=0.):
    """la llamada: las siete primeras notas del tema, iguales para todos. El amigo número k suma su instrumento a los de los anteriores: koto, marimba, fagot, clarinete, sinte, guitarra y, con todos, la orquesta"""
    M = notas(M, q, t0, 0, 108, 0, 6); alto = lambda s: [(t, d, x + s, v) for t, d, x, v in M]; en = lambda f: [x for b, d, c in H for x in f(t0 + b * q, d * q, c)]; u = sube
    p.toca('koto', M + [(t0, 3.5 * q, 38, 96), (t0 + 4 * q, 2.5 * q, 45, 96)], -15 + u, -.3); p.toca('glock', [(t0, .8, 86, 90), (t0 + 4 * q, .8, 88, 84)], -26 + u, .3); p.toca('taiko', [(t0 + 4 * q, .8, 33, 96 + 4 * k)], -20 + k * .7 + u)
    if k >= 1: p.toca('marimba', alto(12), -18 + u, .3); p.toca('chip', alto(12), -26 + u, .35, eco=.3)
    if k >= 2: p.toca('fagot', [(t0 + i * q, q * .5, (38, 45, 38, 42 if H[0][2] == 'D' else 41, 45, 40)[i], 104) for i in range(6)], -19 + u, -.2); p.toca('bajos', en(lambda t, d, c: [(t, d * .95, bajo(c, 26), 108)]), -19 + u)
    if k >= 3: p.toca('clarinete', alto(0), -18 + u, -.35); p.toca('pizz', [(t0 + (i + .5) * q, q * .4, x, 96) for i in range(6) for x in acorde(H[0][2] if i < 4 else H[-1][2], 57, 74)[:3]], -21 + u, .2)
    if k >= 4: p.toca('sierra', alto(0), -18 + u, .2)
    if k >= 5: p.toca('distor', alto(-12), -19 + u, .5)
    if k >= 6: p.toca('coro_u', en(lambda t, d, c: ac(c, t, d, 57, 77, 110)), -18 + u); p.toca('trompas', alto(-12), -18 + u, -.2)
def orquestona(p, g, q, hasta, H):
    M = [(t, d, k, v) for t, d, k, v in notas(MAYOR, q, g, 0, 120, 0, 16) if t < hasta - .1]; e = [(g, 127), (hasta - .4, 112), (hasta, 127)]; p.toca('trompas', M, -12.5, -.2); p.toca('trompetas', M, -14.5, .3); p.toca('violin', [(t, d, k + 12, v) for t, d, k, v in M], -15.5, -.4); p.toca('glock', [(t, .4, k + 12, 90) for t, d, k, v in M], -24, .35)
    for b, d, c in H:
        t = g + b * q; d *= q; p.toca('coro', ac(c, t, d * .97, 50, 79, 122), -13.5, .05, e); p.toca('cuerda', ac(c, t, d * .97, 55, 76, 112), -17, .3, e); p.toca('trombones', [(t, d * .95, bajo(c, 38) + x, 118) for x in (0, 7, 12)], -16, .35); p.toca('bajos', [(t, d * .95, bajo(c, 26), 118)], -16.5, .1)
        p.toca('chelos', [(t + j * q / 2, q * .45, bajo(c, 38) + (0, 7, 12, 7)[j % 4], 110) for j in range(round(d / q * 2))], -17, .3); p.toca('taiko', [(t, .8, 33, 126), (t + q, .5, 38, 98), (t + 1.5 * q, .4, 36, 106)], -14.5)
    p.toca('taiko', [(g, 1.2, 33, 127), (g, 1.2, 38, 124)], -12); p.bate([(g, 49, 124), (g, 57, 120)], -18); p.toca('arpa', [(g + i * .03, .8, k, 104) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))], -20, .3)

def trozo(p, nivel, de, a, sale=.05): return p, nivel, de, a, sale
def cuerda_floja(p, ks, a, z, niv, v=100, desde=5, inst='tremolo'): p.toca(inst, [(a, z - a, k, v) for k in ks], niv, -.2, [(a, desde), (z, 124)])

# ---------- la película seria ----------
DRAGON = {}      # la música de la cascada, ya tocada: la pone convocados.py
def cascada(T):
    """la épica del plano del dragón, nota por nota, hasta el gran acorde, que cae al entrar en la nube y se apaga dentro. El plano empezaba callado: ahora un golpe de orquesta tapa la llamada y crece hasta que el dragón rompe el agua"""
    z = T['cascada']['rompe']; p = Parte(0, z, -13, 2.6, 4., .5, 61); e = [(0, 122), (.7, 70), (1.6, 66), (z, 124)]; b = [(0, 118), (.8, 78), (z, 112)]
    p.toca('taiko', [(0, 1.2, 33, 127), (0, 1.2, 38, 124)], -12); p.toca('timbal', [(0, 1., 38, 124)] + redoble(2., z - .03, 38, 22, 124), -16); p.toca('bajos', [(0, z, k, 118) for k in (26, 38)], -16, 0, b); p.toca('trombones', [(0, z, k, 118) for k in (38, 45, 50)], -17, .35, e); p.toca('coro', [(0, z, k, 118) for k in (50, 57, 62, 69)], -15, 0, e); p.toca('cuerda', [(0, z, k, 112) for k in (57, 62, 69, 74)], -17, .3, e)
    p.toca('trompas', [(.75, .75, 57, 100), (1.5, z - 1.5, 62, 116)], -15, -.2)
    def junta(ex): y = DRAGON['musica'].copy(); g = p.suena(ex)[:len(y)]; g *= db(-3 + momento(y) - momento(g)); y[:len(g)] += g; return y
    return trozo(junta, -10.8, 0, 12.6, .6)
def nubes(T):
    """dentro de la nube, un acorde que crece; rompe por arriba, sale el sol y suena el tema entero en mayor, a lo ancho. Al inclinarse para bajar solo queda el coro"""
    a, z = T['nubes']['rompe'], T['nubes']['inclina']; f = 7.5; p = Parte(0, f, -9, 2.6, 4., .45, 62); p.toca('coro', [(0, a, k, 110) for k in (50, 57, 62)], -22, 0, [(0, 20), (a, 118)]); p.toca('timbal', redoble(.1, a - .03, 38, 20, 116), -20); orquestona(p, a, (z - a) / 8, z, [(0, 4, 'D'), (4, 2, 'G'), (6, 2, 'A')]); e = [(z, 110), (f, 34)]; p.toca('coro_u', [(z, f - z, k, 104) for k in (57, 62, 69, 74)], -17, 0, e); p.toca('bajos', [(z, f - z, 33, 100)], -20, 0, e); return trozo(p, -9.8, 0, f, .5)
def desierto(T):
    """el tema se pone serio y acelera a ras de las dunas. Seis notas: la cresta revienta en el acorde; la séptima no llega y nadie sabe aún que falta"""
    d, z = 0., T['desierto']['cresta']; q = z / 8; s = 4 * q; p = Parte(d, 9.6, -9, 2.6, 4., .42, 23); MEL = O.frase('0 1.5 D5|1.5 .5 A4|2 2 D5|4 1.5 F5|5.5 .5 E5|6 2 A5'); mel = [(d + t * q, l * q * .97, k, 104 + 3 * t) for t, l, k in MEL]; H = [(d, 'Dm'), (d + 2 * q, 'Bb'), (s, 'F'), (s + 2 * q, 'A')]; L = 2 * q; e = [(0, 90), (s, 104), (z, 127)]
    p.toca('trompas', mel, -13, -.2, e); p.toca('trompetas', mel[3:], -15.5, .3); p.toca('violin', [(t, l, k + 12, v) for t, l, k, v in mel], -16.5, -.4, e); p.toca('coro', [x for t, h in H for x in ac(h, t, L * .97, 50, 77, 118)], -14, .05, e); p.toca('cuerda', [x for t, h in H for x in ac(h, t, L * .97, 55, 74, 110)], -18, .3, e)
    p.toca('trombones', [(t, L * .95, bajo(h, 38) + x, 118) for t, h in H[2:] for x in (0, 7, 12)], -16.5, .35); p.toca('chelos', [(t + j * L / 8, L / 9, bajo(h, 38) + (0, 0, 7, 0, 12, 0, 7, 12)[j], 98 + 12 * (j % 4 == 0)) for t, h in H for j in range(8)], -17, .3); p.toca('bajos', [(t, L * .95, bajo(h, 26), 118) for t, h in H], -17, .1)
    p.toca('taiko', [(t + u * q, .6, k, v) for t, h in H for u, k, v in ((0, 33, 124), (.75, 38, 88), (1, 36, 104), (1.5, 38, 98))], -15); p.toca('timbal', [(s, 1, 41, 127)] + redoble(z - 1.1, z - .03, 38, 30, 124), -16); p.bate([(s, 49, 118)], -20)
    h = [(z, 127), (z + .8, 96), (z + 4.4, 10)]; p.toca('coro', ac('D', z, 4.4, 50, 81, 122), -13.5, 0, h); p.toca('cuerda', ac('D', z, 4.4, 57, 86, 118), -15, -.2, h); p.toca('trompas', ac('D', z, 3., 50, 69, 124), -14, .2, h); p.toca('bajos', [(z, 4.4, k, 118) for k in (26, 38)], -16, 0, h); p.toca('taiko', [(z, 1, 33, 127), (z, 1, 38, 124)], -13); p.bate([(z, 49, 124), (z, 57, 120)], -18)
    return trozo(p, -9.4, 0, 9.4, 1.5)
def pueblo(T):
    """koto y flauta de noche, mientras el dragón baja por la escalinata"""
    p = Parte(0, 7.5, -14, 2.6, 3., .38, 2); K = [(2.7 + (t - .8) * .72, k) for t, k in [(.05, 38), (.05, 50), (.1, 57), (.8, 74), (1.2, 69), (1.4, 70), (1.6, 69), (2.1, 62), (2.5, 63), (2.8, 62), (2.8, 45), (3.2, 57), (3.4, 62), (3.6, 63), (3.8, 69)] if t > .5]
    p.toca('koto', [(t, 1.5, k, 92 + 10 * (k > 72)) for t, k in K], -14, -.25); p.toca('shaku', [(.9, 1., 69, 88), (2.4, .5, 74, 96), (3., 1.6, 75, 100), (5.3, .5, 74, 92), (5.8, 1.5, 69, 96)], -16, .3); p.toca('coro_u', [(0, 7.4, k, 84) for k in (50, 57)], -23, 0, [(0, 10), (1.6, 90), (5, 80), (7.4, 110)]); p.toca('koto', [(5.4 + i * .16, 1., k, 80 + 3 * i) for i, k in enumerate((50, 57, 62, 63, 69, 70, 74, 75, 81, 82, 86))], -18, -.2); p.toca('bajos', [(1.6, 5.8, 26, 84)], -24, .1); return trozo(p, -16.5, 0, 7.45, .05)
def alex(T):
    """el dragón y Alex a remojo: casi nada, tres frases sueltas. Se calla cuando se miran y vuelve cuando se quedan los dos tan a gusto"""
    z = 21.2; p = Parte(0, z, -20, 2.6, 3.2, .42, 26); K = [(.1, 50, 92), (.1, 62, 84), (.9, 69, 82), (1.9, 74, 86), (2.6, 69, 74), (7.5, 50, 88), (7.5, 66, 80), (8.2, 69, 82), (8.9, 74, 84), (18.7, 50, 92), (18.7, 62, 86), (19.2, 66, 82), (19.7, 69, 84), (20.2, 74, 88), (20.7, 78, 80)]
    p.toca('koto', [(t, 1.8, k, v) for t, k, v in K], -18, -.25); p.toca('shaku', [(1.9, 1.1, 81, 72), (8.2, 1.2, 78, 70), (19.4, 1.6, 81, 76)], -23, .3); p.toca('coro_u', [(a, d, k, 74) for a, d in ((0, 3.2), (7.3, 2.4), (18.6, 2.5)) for k in (50, 57, 62)], -25); return trozo(p, -21, 0, z, .8)
def alex_llama(T):
    """la primera llamada: koto y nada más"""
    a = T['alex']['sello']; z = 26.; p = Parte(a, z, -20, 2.6, 3.2, .42, 26); llama(p, 0, a, .5); return trozo(p, -17.5, a, z, .5)
def alex_salta(T):
    """por el altavoz del portátil, la canción de la torre. Al dragón le puede, salta, y el agua se queda sin suelo hasta que se para el tiempo"""
    g = T['alex']; a, r, z = g['portatil'] + .4, g['salta'], g['para']; q = .25; p = Parte(a, z, -20, .1, .4, .04, 26); aventura(p, [(a, 1.25, 'D'), (a + 1.25, r - a - 1.25, 'A')], notas(MAYOR, q, a, 0, 104, 0, 9), q); s = Parte(r, z, -20, 2.6, 3.2, .42, 27); s.toca('coro_u', [(r, z - r, x, 90) for x in (57, 64, 69)], -22, .1, [(r, 5), (z, 118)]); cuerda_floja(s, (76, 81, 88), r, z, -20)
    def junta(ex): x = est(lata(p.suena(ex)[:n(r - a)], 1.4)); y = np.zeros((n(z - a + 2.6), 2)); S.mete(y, x * db(-27 - momento(x)), 0); v = s.suena(ex)[:n(z - r + 2.5)]; S.mete(y, v * db(-19 - momento(v)), r - a); return y
    return trozo(junta, -19, a, z, .004)

# ---------- se tuerce ----------
def cubos(T):
    """el mismo tema enorme, que se va quedando sin muestras: el dragón sale hecho cubos y la orquesta también se pixela"""
    a = T['cubos']['tiempo']; x, d = a + 2.02, T['cubos']['garra'] - .08; p = Parte(a, d, -12, 2.6, 2.2, .3, 24); mel = [(a, .5, 74, 122), (a + .52, .2, 69, 116), (a + .75, .7, 74, 124), (a + 1.5, .22, 77, 122), (a + 1.73, .24, 76, 116), (x, d - x, 81, 124)]; H = [(a, .72, 'Dm'), (a + .75, .72, 'Bb'), (a + 1.5, x - a - 1.54, 'F'), (x, d - x, 'A')]
    p.toca('trompas', mel, -13, -.2); p.toca('trompetas', mel, -15, .3); p.toca('coro', [y for t, l, h in H for y in ac(h, t, l, 50, 76, 120)], -15); p.toca('cuerda', [(t, l, k + 12, v) for t, l, k, v in mel], -18, -.3); p.toca('trombones', [(t, l, bajo(h, 38) + y, 116) for t, l, h in H for y in (0, 7, 12)], -17, .35); p.toca('taiko', [(t, .7, 33, 124) for t, l, h in H], -15); p.bate([(a, 49, 120)], -20)
    def junta(ex):
        y = p.suena(ex); q = np.arange(len(y)); u = q / SR; paso = np.select([u < .75, u < x - a], [1, 14], 44); bits = np.select([u < .75, u < x - a], [0, 12], 5); i = (q // paso) * paso; c = y[i]; g = np.abs(y).max(); r = np.where(bits[:, None] > 0, np.round(c / g * np.maximum(bits, 1)[:, None] * 1.6) / (np.maximum(bits, 1)[:, None] * 1.6) * g, c); return np.where((u >= .75)[:, None], pa(r, 9000), y)
    return trozo(junta, -11.5, a, d, .01)
def aventura(p, S_, mel, q=.5):
    p.toca('piano', [(t + i * q / 2, .3, acorde(c, 57, 81)[(0, 2, 4, 2, 5, 4, 2, 1)[i % 8]], 78 + 12 * (i % 4 == 0)) for t, d, c in S_ for i in range(round(d / q * 2))], -19, -.3); p.toca('marimba', [(t + (i + .5) * q / 2, .2, acorde(c, 62, 86)[(1, 3, 2, 4)[i % 4]], 74) for t, d, c in S_ for i in range(round(d / q * 2))], -23, .4)
    if not mel: return
    z = S_[-1][0] + S_[-1][1]; p.toca('violin', mel, -16, -.2); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in mel], -18.5, .2); p.toca('chip', mel, -26, .35, eco=.4); p.toca('glock', [(t, .3, k + 12, v - 14) for t, d, k, v in mel], -25, .3); p.toca('cuerda', [x for t, d, c in S_ for x in ac(c, t, d * .97, 55, 72, 92)], -20, .1); p.toca('bajos', [(t + i * q, .42, bajo(c), 100 + 12 * (i % 2 == 0)) for t, d, c in S_ for i in range(round(d / q))], -18, .15)
    p.toca('taiko', [(t + u * q, .5, k, v) for t, d, c in S_ for u, k, v in ((0, 36, 112), (1.5, 38, 80), (2, 36, 96), (3, 38, 84), (3.5, 38, 92)) if u * q < d], -20); p.bate([(t + i * q / 2, 42, 50 + 22 * (i % 2)) for t, d, c in S_ for i in range(round(d / q * 2))] + [(S_[0][0], 49, 104)], -29, .3)
def cubos_vuelo(T):
    """el tema de aventura sobre lo que habéis construido"""
    a = T['cubos']['vuela']; q = .5; p = Parte(a, 11.6, -14, 2.6, 2.4, .3, 3); aventura(p, [(a, 2., 'D'), (a + 2, 1.5, 'A'), (a + 3.5, 1., 'G')], notas(MAYOR, q, a, 0, 104, 0, 9), q); return trozo(p, -13.5, a, 11.6, .25)
def pol(T):
    """solo queda el piano, de puntillas, hasta que pone el último bloque"""
    c = T['pol']['clac']; p = Parte(0, c, -18, 2.6, 2.4, .3, 4); aventura(p, [(0, 2., 'D'), (2., c - 2.25, 'A')], None); p.toca('glock', [(c - 1.9 + i * .25, .2, k, 60 + 6 * i) for i, k in enumerate((69, 71, 73, 76, 78, 81, 85))], -22, .3); return trozo(p, -19, 0, c - .04, .02)
def pol_llama(T): a = T['pol']['sello']; z = 15.2; p = Parte(a, z, -18, 2.6, 2.4, .3, 27); llama(p, 1, a, .475, sube=1); return trozo(p, -16.5, a, z, .4)
def joan(T):
    """tierra roja, calor y un fagot que se aburre. Se calla con el pico"""
    z = T['joan']['arena']; p = Parte(0, z, -20, 2.6, 3., .4, 4); p.pon(est(Q.amenaza(z)), 0, -25); b = .4; p.toca('fagot', [(i * b, .2, k, 100) for i in range(23) for k in [(38, 0, 39, 0, 38, 0, 33, 0, 38, 0, 39, 0)[i % 12]] if k], -18, -.2); p.toca('pizz', [(t, .15, 38, 88) for t in T['joan']['picos']], -24, .2); p.toca('coro_u', [(0, z, k, 80) for k in (38, 44)], -27, .1); return trozo(p, -18.5, 0, z, .01)
def joan_llama(T): g = T['joan']; a = g['sello']; p = Parte(a, 22.6, -17, 2.6, 2.6, .34, 28); llama(p, 2, a, .475, sube=1); p.toca('pizz', [(g['corre'] + i * .125, .1, k, 92 + 3 * i) for i, k in enumerate((50, 52, 54, 57, 59, 62, 64, 66))], -19, .2); return trozo(p, -15.5, a, 22.6, .1)
def ana(T):
    """cada galleta sube un tono, como el ciervo. Con la última en la mano todo se queda en vilo y se apaga"""
    p = Parte(0, 12.6, -16, 2.6, 1.8, .24, 5); tr = [(0, 4.6, 0, 2), (4.6, 7.6, 0, 2), (7.6, 10.6, 2, 2), (10.6, 12.4, 4, 1)]
    for i, (s, e, k, w) in enumerate(tr):
        for j in range(w):
            q = (e - s) / w / 4; a = s + 4 * q * j; v = 86 + 7 * i + 4 * j; p.toca('pizz', [(a, q, 38 + k, v), (a + q, q * .6, 62 + k, v - 12), (a + q, q * .6, 66 + k, v - 12), (a + 2 * q, q, 45 + k, v), (a + 3 * q, q * .6, 62 + k, v - 12), (a + 3 * q, q * .6, 69 + k, v - 12)], -18 + i * .6, .2); N_ = ((0, .9, 'D5'), (1, .4, 'A4'), (1.5, .4, 'D5'), (2, .9, 'F#5'), (3, .8, 'E5'))
            p.toca('clarinete', [(a + t * q, d * q, m(x) + k, v) for t, d, x in N_], -18 + i * .6, -.25); p.toca('marimba', [(a + t * q, .15, m(x) + k, v - 8) for t, d, x in N_], -22 + i * .6, .3); p.toca('tuba', [(a, .3, 26 + k, 100 + 5 * i)], -19, .1)
    cuerda_floja(p, (68, 72, 75, 80), 10.6, 12.55, -20); return trozo(p, -16, 0, 12.58, .02)
def ana_llama(T): g = T['ana']; a = g['sello']; z = g['nada']; p = Parte(a, z, -16, 2.6, 2.6, .34, 29); llama(p, 3, a, .475, sube=1); return trozo(p, -14.8, a, z, .1)
def ana_pum(T):
    """el «pum», y las galletas del aire se vuelven luces: campanitas que ya son de la ciudad"""
    g = T['ana']; a, l, z = g['pum'], g['luces'], 22.3; p = Parte(a, z, -13, 2.6, 2.2, .3, 6); p.toca('orq', [(a, .5, k, 127) for k in (38, 50, 57, 62, 66)], -11); p.toca('trombones', [(a, .5, k, 124) for k in (38, 45, 50)], -14, .3); p.toca('trompetas', [(a + i * .055, .06, 86 - i, 110 - 3 * i) for i in range(16)], -18, -.3); p.bate([(a, 49, 124), (a, 57, 120)], -17); p.toca('taiko', [(a, 1., 33, 127)], -13)
    p.toca('glock', [(l + i * .09, .5, k, 92 - 2 * i) for i, k in enumerate((86, 81, 86, 90, 88, 93, 98, 93, 98, 102, 105))], -20, .3); p.toca('coro_u', [(l, z - l, k, 100) for k in (57, 62, 65, 69)], -21, 0, [(l, 20), (z, 118)]); return trozo(p, -13, a, z, .1)

# ---------- Álvaro: neón a medio tiempo y, sin manos, tecno ----------
B_ = .42
def ritmo(t, kik, palmas, platos, a, z, r):
    """bombo, palmas y platos en su mesa, y cuánto se agacha lo demás con cada bombo"""
    N = n(z - a); y = np.zeros((N, 2)); s = np.zeros((N, 2)); e = np.zeros(N)
    for u in kik: S.mete(y, est(Q.bombo(1.5 if t else .8)), u - a); i = n(u - a); w = np.interp(np.arange(n(B_)) / SR, [0, .01, B_ * .55, B_], [0, 1, .15, 0])[:N - i]; e[i:i + len(w)] = np.maximum(e[i:i + len(w)], w)
    [S.mete(s, est(Q.palma(r)), u - a, .6) for u in palmas]; [S.mete(s, paneo(Q.plato(d, r), x), u - a, g) for u, d, g, x in platos if u < z - .02]; return y, s, e
def alvaro(T):
    """de noche y a medio tiempo. Al soltar el manillar, la música se queda sin manos también"""
    z = 15 * B_; b = B_; r = np.random.default_rng(144); p = Parte(0, z, -14, 2.6, 1.8, .24, 6); p.toca('neon', ac('Dm', 0, 8 * b, 50, 69, 96) + ac('Bb', 8 * b, z - 8 * b, 50, 70, 104), -18, -.2); p.toca('bajosin', [(i * 4 * b, 3.6 * b, k, 118) for i in range(2) for k in (26, 38)] + [(8 * b, z - 8 * b, 34, 118)], -17); p.toca('sierra', [(t * b, l * b, k, 96) for t, l, k in MENOR if t < 12], -21, .25)
    def junta(ex): k, s, e = ritmo(0, [i * b for i in (0, 4, 8, 12)], [i * b for i in (2, 6, 10, 14)], [(i * b / 2, .05, .12 + .05 * (i % 2), .3) for i in range(29)], 0, z + 2.6, r); y = p.suena(ex)[:len(k)]; f = lambda x, l: x * db(l - momento(x)); y = f(y, -14) * (1 - .5 * e[:len(y)])[:, None] + f(k, -14)[:len(y)] + f(s, -19)[:len(y)]; return np.tanh(y * 1.5) / 1.5
    return trozo(junta, -16, 0, z, .02)
def alvaro_rave(T):
    """la calle entera. Dentro va la llamada, con el sinte; y para acabar, tres golpes y nada"""
    g = T['alvaro']; a, tr = g['rave'], g['tres']; b = B_; z = tr[0]; fin_ = tr[-1] + .2; r = np.random.default_rng(145); p = Parte(a, z, -14, .1, 1.8, .24, 6); X = [(a, 4, 'Dm'), (a + 4 * b, 4, 'C'), (a + 8 * b, 4, 'Bb'), (a + 12 * b, 5, 'A')]; RIT = (0, .75, 1.5, 2.25, 2.75, 3.5); gol = [(t + k * b, h) for t, d, h in X for k in RIT if t + k * b < z - .05]
    p.toca('sierra', [(t, b * .3, x, 116) for t, h in gol for x in acorde(h, 57, 77)], -16, -.1); p.toca('organo', [(t, b * .3, x, 118) for t, h in gol for x in acorde(h, 59, 74)], -18, .2); M = notas(MENOR, b, a, 0, 118, 0, 16); p.toca('sierra', [(t, l, k + 12, v) for t, l, k, v in M], -15, -.25); p.toca('trompetas', M, -18, .2); p.toca('coro', [x for t, d, h in X for x in ac(h, t, d * b, 57, 77, 118)], -19); llama(p, 4, a, b, MENOR, ((0, 4, 'Dm'), (4, 2.5, 'C')), 1)
    q = Parte(z, fin_, -12, .1, .6, .1, 7); q.toca('sierra', [(t, .13, k, 124) for t in tr for k in (50, 57, 62, 65, 74)], -13); q.toca('orq', [(t, .13, k, 127) for t in tr for k in (38, 50, 62)], -13); esc = (38, 38, 50, 38, 41, 38, 53, 50, 38, 45, 38, 50, 48, 38, 36, 37)
    def junta(ex):
        N = n(fin_ + .3 - a); f = lambda x, l: x * db(l - momento(x)); P_ = lambda x: np.pad(x[:N], ((0, max(0, N - len(x))), (0, 0))); k, s, e = ritmo(1, [a + i * b for i in range(17)] + tr, [a + i * b for i in range(1, 17, 2)], [(a + (i + .5) * b, .16, .36, .15) for i in range(17)] + [(a + i * b / 4, .05, .14, -.3) for i in range(68) if i % 4 in (1, 3)] + [(a + i * b, 1.6, .5, x) for i in (0, 8) for x in (-.2, .3)], a, fin_ + .3, r)
        aci = np.zeros((N, 2)); S.mete(aci, paneo(Q.acido([(i * b / 4, b / 4 * (.95 if i % 5 == 2 else .6), esc[i % 16], (i % 3 == 0) * 1.) for i in range(68)], z - a, 380, 2600), .1), 0); y = f(P_(k), -12.5) + f(P_(s), -18) * (1 - .3 * e[:N])[:, None] + f(aci, -20) * (1 - .85 * e[:N])[:, None] + f(P_(p.suena(ex)[:n(z - a)]), -14) * (1 - .65 * e[:N])[:, None]; g_ = f(q.suena(ex), -11); S.mete(y, g_, z - a); return np.tanh(y * 1.5) / 1.5
    return trozo(junta, -10.5, a, fin_, .05)

# ---------- Mati ----------
def mati(T): z = T['mati']['carta']; c = T['mati']['coge']; p = Parte(0, z, -24, .1, 1.7, .2, 7); a = .9; p.pon(est(Q.amenaza(z - a)), a, -22); p.toca('coro_u', [(a, z - a, k, 74) for k in (38, 45)], -28); p.toca('orq', [(c, .25, k, 124) for k in (38, 50, 57, 62)], -19); p.toca('distor', [(c, 1.6, k, 116) for k in (38, 45, 50)], -21, -.35, [(c, 120), (c + 1.6, 10)]); return trozo(p, -19.5, 0, z, .02)
def mati_caza(T):
    """bajo de pulgar y guitarra: el tema en su traje. Nada de esto es de JoJo"""
    c, k_, s = T['mati']['carta'], T['mati']['careta'], T['mati']['stand']; b = (k_ - c) / 6; p = Parte(c, s, -11, 2.6, 1.7, .2, 7); R = ((0, 38), (.375, 50), (.5, 38), (.75, 48), (1, 50), (1.375, 38), (1.5, 41), (1.75, 43)); st = [(c, 'Dm'), (c + 1.5 * b, 'Dm'), (c + 2.5 * b, 'F'), (c + 4 * b, 'Bb'), (k_, 'Bb'), (k_ + 1.5 * b, 'C')]
    p.toca('slap', [(c + (i * 2 + u) * b, .11, k, 112 + 12 * (u in (0, 1))) for i in range(5) for u, k in R if (i * 2 + u) * b < s - c - .05 and not 5 <= i * 2 + u < 6], -15, 0, eco=.5); p.toca('orq', [(t, .3, x, 124) for t, h in st for x in acorde(h, 50, 74)], -16); p.toca('distor', [(t, .32, bajo(h, 38) + x, 116) for t, h in st for x in (0, 7, 12)], -17, -.35); p.toca('trompetas', [(t, .25, x, 118) for t, h in st for x in acorde(h, 65, 78)], -18, .3)
    p.bate([(c + i * b / 2, k, v) for i in range(18) if i not in (10, 11) and c + i * b / 2 < s - .03 for k, v in (((36, 124),) if i % 4 == 0 else ((38, 122),) if i % 4 == 2 else ((36, 84),)) + ((42, 84),)] + [(c, 49, 120), (k_, 57, 122)], -15.5); return trozo(p, -12, c, s, .05)
def mati_stand(T):
    """el Stand: un aire que sube y, cuando está entero, coro, órgano y metales con las seis notas; dentro, la llamada con guitarra"""
    a, s, l, z = T['mati']['stand'], T['mati']['sello'], T['mati']['empuja'], 18.; p = Parte(a, z, -11, 2.6, 2.4, .3, 8); p.toca('coro', ac('Bb', a, s - a - .1, 50, 74, 118), -16, 0, [(a, 5), (s - .1, 127)]); p.toca('timbal', redoble(a + .3, s - .12, 45, 30, 118), -18); p.pon(inverso(1.1), s - 1.2, -20)
    q = (l - s) / 6; six = [(s + t * q, d * q, k, 122) for t, d, k in MENOR[:5]] + [(s + 5.5 * q, z - s - 5.5 * q, 81, 124)]; H = [(s, 4 * q, 'Dm'), (s + 4 * q, z - s - 4 * q, 'A')]; p.toca('trompas', six, -14.5, -.2); p.toca('trompetas', six, -15, .25); p.toca('cuerda', [(t, d, k + 12, v) for t, d, k, v in six], -18, -.35); p.toca('coro', [x for t, d, h in H for x in ac(h, t, d, 50, 76, 124)], -14)
    p.toca('organo', [x for t, d, h in H for x in ac(h, t, d, 50, 74, 120)] + [(t, d, bajo(h, 26), 120) for t, d, h in H], -16.5); p.toca('trombones', [(t, d, bajo(h, 38) + x, 122) for t, d, h in H for x in (0, 7, 12)], -16, .35); p.toca('distor', [(t + i * q / 4, q / 5, bajo(h, 38) + x, 112) for t, d, h in H for i in range(int(d / q * 4)) for x in (0, 7)], -19.5, -.4); llama(p, 5, s, q, MENOR, ((0, 4, 'Dm'), (4, 2.5, 'A')), 1)
    p.toca('taiko', [(s + i * 2 * q, 1, 33, 126) for i in range(4)], -14.5); p.bate([(s, 49, 124), (s, 57, 120)] + [(s + i * q, 36 if i % 2 == 0 else 38, 116) for i in range(8)], -16.5); return trozo(p, -11, a, z, .02)

# ---------- Lucas ----------
def vals(p, a, v, C_, u=0.):
    """bajo y dos toques: gira como gira todo ahí arriba"""
    for i, c in enumerate(C_): t = a + 3 * i * v; p.toca('bajos', [(t, v * .9, bajo(c, 38), 84)], -26 + u, 0); p.toca('pizz', [(t + j * v, v * .4, k, 74) for j in (1, 2) for k in ac_(c)], -25 + u, .25)
def ac_(c): return acorde(c, 57, 74)[:3]
def lucas(T):
    """en órbita: sube el dragón con los mofletes hinchados y el tema se asoma, de cristal y a paso de vals"""
    a, z = 4.2, T['lucas']['suelta']; p = Parte(a, z, -22, 2.6, 3.6, .5, 10); v = (z - a - .4) / 18; p.toca('pad', [(a, z - a, k, 84) for k in (45, 57, 64)], -25, 0, [(a, 5), (a + 1, 92), (11, 84), (z, 30)]); p.toca('celesta', notas(MAYOR, v * 1.5, a + .4, 12, 92, 0, 11), -20, .1); vals(p, a + .4, v, 'DAGADA'); return trozo(p, -21, a, z, .3)
def lucas_llama(T):
    """la llamada, ya con coro y trompas, y otra vez el vals, más ancho, mientras el dragón se deshincha y cae. Se corta en seco: aquí ya solo se oye el kebab"""
    g = T['lucas']; s, j, e, z = g['sello'], g['sello'] + 4, g['escapa'], 23.4; p = Parte(s, z, -13, 2.6, 3.2, .45, 11); llama(p, 6, s, .5, sube=1); v = (z - j) / 15; vals(p, j, v, 'DAGDA', 7); m_ = notas(MAYOR, v * 1.5, j, 0, 108, 0, 9.9); p.toca('violin', [(t, d, k + 12, x) for t, d, k, x in m_], -16, -.3); p.toca('celesta', [(t, d, k + 12, x) for t, d, k, x in m_], -21, .2); p.toca('cuerda', [x for i, c in enumerate('DAGDA') for x in ac(c, j + 3 * i * v, 2.9 * v, 55, 74, 104)], -19, .3)
    p.toca('glock', [(e + i * .07, .4, 98 - i, 84 - i) for i in range(24)], -23, .4); c = [(g['salta'], 20), (z, 122)]; p.toca('trompas', ac('A', g['salta'], z - g['salta'], 50, 69, 116), -20, .2, c); p.toca('timbal', redoble(g['salta'], z - .02, 45, 30, 116), -20); return trozo(p, -11, s, z, .003)

# ---------- la arena ----------
def arena(T):
    """enorme y vacía. Cada pareja que cae trae un trozo del tema y Lucas, la sexta nota; la séptima no llega. Se queda colgada en la pausa y se va con el rótulo"""
    F, z = T['arena']['caen'], T['arena']['falta']; p = Parte(0, z, -12, .1, 3.8, .45, 9); P_ = T['arena']['choca']; e0 = [(0, 20), (P_ - .1, 100), (P_ + .2, 40), (F[0], 70)]; p.toca('coro_u', [(0, F[0], k, 96) for k in (50, 57)], -19, 0, e0); p.toca('bajos', [(0, F[0], 26, 104)], -19, 0, e0); p.toca('trompas', [(2.9, .8, 57, 80), (3.7, 1.9, 62, 88)], -20, -.3)
    MEL = [(F[0], .9, 74), (F[0] + .95, .33, 69), (F[1], .6, 74), (F[1] + .65, .62, 78), (F[2], 1.35, 76), (F[3], z - F[3], 81)]; H = ['D', 'Bm', 'G', 'Asus']; F_ = F + [z]
    for i, c in enumerate(H):
        t = F[i]; d = F_[i + 1] - t; r = 'A' if c == 'Asus' else c; e = [(t, 104 + 7 * i), (t + .5, 88 + 7 * i), (F_[i + 1], 96 + 8 * i if i < 3 else 74)]; p.toca('coro', ac(c, t, d * .99, 50, 74 + 2 * i, 122), -15 + .7 * i, 0, e); p.toca('cuerda', ac(c, t, d * .99, 55, 76, 112), -18 + .7 * i, .3, e); p.toca('bajos', [(t, d, bajo(r, 26), 120)], -17, 0, e); p.toca('trombones', [(t, min(d, 1.6), bajo(r, 38) + x, 118) for x in (0, 7)], -17 + .7 * i, .35)
        p.toca('taiko', [(t, 1, 33, 122 + i), (t, 1, 38, 116 + i)], -14 + .4 * i); p.bate([(t, 49, 104 + 6 * i)], -20 + .7 * i)
    m_ = [(t, d, k, 114 + 2 * i) for i, (t, d, k) in enumerate(MEL)]; ult = [(F[0], 118), (F[3], 124), (F[3] + 1, 110), (z, 80)]; p.toca('trompas', m_, -12.5, -.2, ult); p.toca('trompetas', m_[2:], -15, .25, ult); p.toca('violin', [(t, d, k + 12, v) for t, d, k, v in m_], -16, -.4, ult); p.toca('koto', m_, -21, -.3); p.toca('marimba', [(t, d, k + 12, v) for t, d, k, v in m_], -23, .3); p.toca('sierra', m_[4:], -21, .2, ult); return trozo(p, -10.5, 0, z, .012)
def contodo(T):
    """una nota muy grave que no se fía, hasta que Jordi deja de cortar. Lo demás, sin música"""
    a, z = T['contodo']['aliento'], T['contodo']['para']; p = Parte(a, z, -26, 2.6, 2.6, .3, 43); p.toca('bajos', [(a, z - a, 26, 100), (a, z - a, 27, 70)], -20, 0, [(a, 5), (z - .8, 88), (z, 60)]); return trozo(p, -23, a, z, .02)
def ocho(T):
    """el fuego los empuja hacia la barra: la llamada en menor, cada vez más cerca. Topan con el mostrador y se corta"""
    a, f = T['ocho']['prende'], T['ocho']['topan']; q = (f - a) / 8; p = Parte(a, f, -11, 2.6, 3.6, .42, 44); H = [(0, 4, 'Bm'), (4, 2, 'G'), (6, 2, 'A')]; e = [(a, 60), (f, 124)]
    for b, d, c in H: t = a + b * q; p.toca('cuerda', ac(c, t, d * q * .98, 50, 76, 114), -15, .2, e); p.toca('coro', ac(c, t, d * q * .98, 50, 76, 112), -17, 0, e); p.toca('trombones', [(t, d * q * .95, bajo(c, 38) + x, 116) for x in (0, 7)], -16, .35, e); p.toca('bajos', [(t, d * q * .95, bajo(c, 26), 116)], -16, 0, e)
    p.toca('trompas', [(a + b * q, d * q, k, 116) for b, d, k in ((0, 1.5, 62), (1.5, .5, 57), (2, 1, 62), (3, 1, 66), (4, 1.5, 67), (5.5, .5, 66), (6, 2, 64))], -13, -.2, e); p.toca('taiko', [(a + i * q / 2, .5, 38 if i % 4 else 33, 84 + 2 * i) for i in range(16)], -14); p.toca('timbal', redoble(f - 2 * q, f - .02, 45, 30, 122), -16); return trozo(p, -11, a, f, .004)
def ocho_final(T):
    """la última nota del tema, la que faltaba desde el desierto"""
    f = T['ocho']['sello']; z = 13.1; L = z - f; p = Parte(f, z, -9, 2.6, 4., .45, 45); e = [(f, 127), (f + .7, 112), (z, 96)]; p.toca('trompetas', [(f, L, k, 126) for k in (74, 81, 86)], -13.5, .3, e); p.toca('trompas', [(f, L, k, 126) for k in (62, 66, 69, 74)], -13, -.2, e); p.toca('coro', ac('D', f, L, 50, 86, 126), -12.5, 0, e); p.toca('cuerda', ac('D', f, L, 62, 90, 122), -15, -.3, e); p.toca('trombones', [(f, L, k, 124) for k in (38, 45, 50)], -15, .35, e); p.toca('organo', ac('D', f, L, 26, 74, 116), -18, 0, e)
    p.toca('timbal', [(f, 1.2, 38, 127)], -15); p.toca('campanas', [(f, 1.6, 74, 122), (f, 1.6, 86, 110)], -19, .4); p.toca('taiko', [(f, 1.2, 33, 127), (f, 1.2, 38, 126)], -12); p.bate([(f, 49, 127), (f, 57, 124)], -16); p.toca('arpa', [(f + i * .04, 1., k, 104) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93))], -20, .3); llama(p, 6, f + .55, (z - f - .6) / 8, H=((0, 6.5, 'D'),), sube=-2); return trozo(p, -8.8, f, z, .3)
def anillo(T):
    """todos en guardia dentro del fuego: el tema entero, a la carga, y el título en mitad justa. El fuego se cierra, y nada"""
    g = T['anillo']; a, z = g['giran'], g['calla']; q = (g['titulo'] - a) / 8; f = a + 16 * q; p = Parte(a, z, -8, .1, 3., .36, 46); orquestona(p, a, q, z, [(0, 4, 'D'), (4, 4, 'Bm'), (8, 4, 'G'), (12, 2, 'D'), (14, (z - a) / q - 14, 'A')]); llama(p, 6, a + 8 * q, q, H=((0, 4, 'G'), (4, 2.5, 'D')))
    t = g['titulo']; p.toca('taiko', [(t, 1.2, 33, 127), (t, 1.2, 38, 127)], -12); p.bate([(t, 49, 127), (t, 57, 124)] + [(a + i * q, 36 if i % 2 == 0 else 38, 112) for i in range(16)], -16); p.toca('campanas', [(t, 2.4, 74, 120), (t, 2.4, 81, 110)], -19, .4); p.toca('distor', [(a + i * q / 2, q * .4, (38, 38, 45, 38)[i % 4], 108) for i in range(32)], -21, -.4); p.toca('timbal', redoble(g['encima'], z - .02, 45, 40, 127), -15); p.toca('tremolo', [(g['encima'], z - g['encima'], k, 116) for k in (69, 73, 76, 81, 88)], -18, -.2, [(g['encima'], 10), (z, 127)]); p.toca('trompetas', [(f, z - f, k, 124) for k in (69, 76, 81)], -15, .3); return trozo(p, -8.2, a, z, .003)
def ojo(T):
    """casi nada: un hilo hondo mientras se abre, que se cierra con la pupila"""
    a, z = T['ojo']['abre'], 6.8; p = Parte(a, z, -28, 2.6, 4., .5, 22); p.toca('bajos', [(a, z - a, 26, 100), (a, z - a, 27, 78)], -20, 0, [(a, 5), (3.2, 96), (3.5, 60), (z, 5)]); p.toca('coro_u', [(a + .5, 4., k, 84) for k in (38, 45)], -25, 0, [(a, 5), (3.2, 90), (z, 5)]); return trozo(p, -25, a, z, .6)
TROZOS = {f.__name__: f for f in (cascada, nubes, desierto, pueblo, alex, alex_llama, alex_salta, cubos, cubos_vuelo, pol, pol_llama, joan, joan_llama, ana, ana_pum, ana_llama, alvaro, alvaro_rave, mati, mati_caza, mati_stand, lucas, lucas_llama, arena, contodo, ocho, ocho_final, anillo, ojo)}
COLA = 2.                                                        # lo que se guarda de más: si la película alarga la escena, la sala sigue sonando

def toca(k, T, ex):
    """dict(e, de, a, sale, x): la escena, de qué segundo a cuál y el audio, con cola de sobra para alargarlo. Quien lo pone lo corta en `a`"""
    x, nivel, de, a, sale = TROZOS[k](T['golpes']); y = x.suena(ex) if isinstance(x, Parte) else x(ex); y = y[:n(a - de + COLA)].copy(); y *= db(nivel - momento(y[:n(a - de)])); c = min(n(.4), len(y)); y[-c:] *= np.linspace(1, 0, c)[:, None]; return dict(e=k.split('_')[0], de=de, a=a, sale=sale, x=y)
def lata(x, k=5): return np.tanh(pbanda(est(x).mean(1), 620, 3600, 3) * k / (np.abs(x).max() + 1e-9))      # el altavoz de un móvil: sin graves, sin brillo y saturado
