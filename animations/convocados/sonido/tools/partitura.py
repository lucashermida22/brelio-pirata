"""La música de «Convocados», original, escrita a nota. Un trozo por escena, para que mover una no obligue a tocar las demás.

La idea: ocho amigos y una llamada. Hasta el 28 es la música de una película seria de dragones, con el tema a lo grande y sin la última nota; nadie lo nota. Cuando la gota cae hecha un cubo la orquesta
se pixela, y desde ahí el tema cambia de traje con cada mundo: aventura de cubos, tecno a 144, bajo y guitarra, un compás de cada en las cuatro franjas. Con cada sí suena la llamada, siempre el mismo motivo
y con un instrumento más: koto (Alex), marimba (Pol), fagot (Joan), clarinete (Ana), sinte (Álvaro), guitarra (Mati), coro y trompas (Lucas). Con Jordi se corta en seco. En la arena suena entera, menos la
última nota: falta uno. Cuando el dragón trae el puesto, el tema se cierra. Luego vuelve la flauta cutre, todo se apaga y queda un golpe hondo para el ojo.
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
SEIS = ['D5', 'A4', 'D5', 'F5', 'E5', 'A5']; SEPTIMA = 'D6'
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
    if k >= 3: p.toca('clarinete', alto(0), -18 + u, -.35); p.toca('pizz', [(t0 + (i + .5) * q, q * .4, x, 96) for i in range(6) for x in acorde(H[0][2] if i < 4 else H[1][2], 57, 74)[:3]], -21 + u, .2)
    if k >= 4: p.toca('sierra', alto(0), -18 + u, .2)
    if k >= 5: p.toca('distor', alto(-12), -19 + u, .5)
    if k >= 6: p.toca('coro_u', en(lambda t, d, c: ac(c, t, d, 57, 77, 110)), -18 + u); p.toca('trompas', alto(-12), -18 + u, -.2)
def orquestona(p, g, q, hasta, H):
    M = [(t, d, k, v) for t, d, k, v in notas(MAYOR, q, g, 0, 120, 0, 16) if t < hasta - .1]; e = [(g, 127), (hasta - .4, 112), (hasta, 127)]; p.toca('trompas', M, -12.5, -.2); p.toca('trompetas', M, -14.5, .3); p.toca('violin', [(t, d, k + 12, v) for t, d, k, v in M], -15.5, -.4); p.toca('glock', [(t, .4, k + 12, 90) for t, d, k, v in M], -24, .35)
    for b, d, c in H:
        t = g + b * q; d *= q; p.toca('coro', ac(c, t, d * .97, 50, 79, 122), -13.5, .05, e); p.toca('cuerda', ac(c, t, d * .97, 55, 76, 112), -17, .3, e); p.toca('trombones', [(t, d * .95, bajo(c, 38) + x, 118) for x in (0, 7, 12)], -16, .35); p.toca('bajos', [(t, d * .95, bajo(c, 26), 118)], -16.5, .1)
        p.toca('chelos', [(t + j * q / 2, q * .45, bajo(c, 38) + (0, 7, 12, 7)[j % 4], 110) for j in range(round(d / q * 2))], -17, .3); p.toca('taiko', [(t, .8, 33, 126), (t + q, .5, 38, 98), (t + 1.5 * q, .4, 36, 106)], -14.5)
    p.toca('taiko', [(g, 1.2, 33, 127), (g, 1.2, 38, 124)], -12); p.bate([(g, 49, 124), (g, 57, 120)], -18); p.toca('arpa', [(g + i * .03, .8, k, 104) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))], -20, .3)
DRAGON = {}                                                     # la música de la cascada, ya tocada: la pone convocados.py

# ---------- la película seria: hasta el 28, ni una broma ----------
def valle(T):
    """amanece: una nota tenida, dos trompas lejanas con las letras y algo que se mueve detrás del agua"""
    a, z, l, s = 0, T['escenas']['ojo'], T['letras'][0], T['sombra']; p = Parte(a, z, -24, .6, 4., .5, 21)
    p.toca('bajos', [(.3, z - .3, k, 84) for k in (26, 38)], -21, .1, [(0, 5), (1.5, 70), (s, 80), (s + 1, 120), (z, 60)]); p.toca('coro_u', [(.6, z - .6, 62, 84), (.9, z - .9, 69, 80), (s, 2.2, 65, 88)], -22, .1, [(0, 5), (2, 80), (z, 105)]); p.toca('violin', [(.8, z - .8, 81, 74)], -28, .35, [(0, 5), (2.5, 70), (z, 90)])
    p.toca('trompas', [(l, .95, 57, 84), (l + 1., 1.7, 62, 88)], -20, -.25); p.toca('timbal', redoble(s, s + 1.6, 38, 10, 84), -24)
    return p, -20, z + .1, .3
def ojo(T):
    """casi nada: un hilo muy agudo cuando pasa la chispa y un aire que crece hacia el rugido"""
    a, z, c = T['escenas']['ojo'], T['escenas']['cascada'], T['chispa']; p = Parte(a, z, -30, .1, 3.6, .5, 22); p.toca('violin', [(c, z - c, 93, 80), (c + .5, z - c - .5, 86, 76)], -26, .2, [(c, 5), (c + .8, 70), (z, 110)]); p.toca('bajos', [(c + .4, z - c - .4, 26, 100), (c + .4, z - c - .4, 27, 84)], -22, 0, [(c + .4, 5), (z - .8, 60), (z, 127)])
    p.toca('tremolo', [(z - 1.1, 1.1, k, 110) for k in (50, 51, 57, 63)], -21, -.2, [(z - 1.1, 5), (z, 127)]); p.pon(inverso(1.2), z - 1.2, -21); return p, -20, z, .004
def cascada(T):
    """la del plano del dragón, segundo a segundo, hasta el blanco. Allí acababa con el golpazo del balón; ahora es una chispa: el mismo acorde de re mayor, sin percusión, que florece y se queda encima de las nubes"""
    a, w = T['escenas']['cascada'], T['blanco']; fin = w + 1.9; p = Parte(w, fin, -14, .1, 4.2, .55, 25); L = fin - w; e = [(w, 70), (w + .22, 112), (w + .8, 92), (fin, 55)]
    p.toca('coro_u', [(w, L, k, 108) for k in (50, 57, 62, 66, 69, 74)], -15, 0, e); p.toca('cuerda_lenta', [(w, L, k, 100) for k in (62, 69, 74, 78, 81)], -17, -.3, e); p.toca('trompas', [(w, L * .8, k, 84) for k in (50, 57, 62)], -21, .2, e); p.toca('bajos', [(w, L, k, 92) for k in (26, 38)], -20, 0, e)
    p.toca('arpa', [(w + i * .035, 1.2, k, 96 - i) for i, k in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93))], -18, .3); p.toca('glock', [(w + .06 + i * .07, .9, k, 80 - 5 * i) for i, k in enumerate((86, 90, 93, 98))], -24, -.3); p.toca('celesta', [(w + .1 + i * .11, .9, k, 84) for i, k in enumerate((78, 81, 86, 90))], -23, .3)
    def junta(ex):
        y = DRAGON['musica'].copy(); u = np.arange(len(y)) / SR + a; y *= np.interp(u, [w - .09, w - .01], [1, 0])[:, None]; g = p.suena(ex); g *= db(momento(y) - 3 - momento(g)); i = n(w - a); k = min(len(g), len(y) - i); y[i:i + k] += g[:k]; return y
    return junta, -11.3, fin, 1.3
def mundo(T):
    """las nubes, el desierto y la sierra: el tema entero de ancho. Seis notas; la séptima no llega, y nadie sabe aún que falta"""
    a, d, s, z = T['escenas']['mundo'], T['desierto'], T['sierra'], T['escenas']['pueblo']; q = (z - d) / 8; p = Parte(a, z, -9, 1.6, 4., .42, 23); e = [(a, 60), (a + 1.2, 88), (d - .1, 122), (d, 120), (z, 127)]
    p.toca('coro', ac('D', a, 1.4, 57, 74, 90) + ac('Bb', a + 1.4, .8, 58, 77, 100) + ac('C', a + 2.2, d - a - 2.2, 60, 79, 112), -15, .1, e); p.toca('cuerda_lenta', ac('D', a, 1.4, 62, 81, 90) + ac('Bb', a + 1.4, .8, 62, 82, 100) + ac('C', a + 2.2, d - a - 2.2, 64, 84, 110), -17, -.3, e); p.toca('bajos', [(a, 1.4, 26, 90), (a + 1.4, .8, 34, 100), (a + 2.2, d - a - 2.2, 36, 110)], -18, .1, e)
    esc = (62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84); p.toca('violin', [(a + 1.4 + i * (d - a - 1.4) / 14, .13, k, 80 + 3 * i) for i, k in enumerate(esc)], -19, -.3); p.toca('arpa', [(a + 1.4 + i * (d - a - 1.4) / 14, .3, k, 70 + 3 * i) for i, k in enumerate(esc)], -23, .4); p.toca('timbal', redoble(d - 1.1, d - .02, 38, 30, 124), -16); p.pon(inverso(1.4), d - 1.42, -19)
    MEL = O.frase('0 1.5 D5|1.5 .5 A4|2 2 D5|4 1.5 F5|5.5 .5 E5|6 2 A5'); mel = [(d + t * q, l * q * .97, k, 116 + 8 * (t % 2 == 0)) for t, l, k in MEL]; H = [(d, 'Dm'), (d + 2 * q, 'Bb'), (s, 'F'), (s + 2 * q, 'A')]; L = 2 * q
    p.toca('trompas', mel, -13, -.2); p.toca('trompetas', mel, -15.5, .3); p.toca('violin', [(t, l, k + 12, v) for t, l, k, v in mel], -16.5, -.4); p.toca('coro', [x for t, h in H for x in ac(h, t, L * .97, 50, 77, 122)], -14, .05); p.toca('cuerda', [x for t, h in H for x in ac(h, t, L * .97, 55, 74, 110)], -18, .3)
    p.toca('trombones', [(t, L * .95, bajo(h, 38) + x, 118) for t, h in H for x in (0, 7, 12)], -16.5, .35); p.toca('organo', [(t, L * .97, bajo(h, 26), 118) for t, h in H] + [x for t, h in H for x in ac(h, t, L * .97, 50, 69, 100)], -20); p.toca('chelos', [(t + j * L / 8, L / 9, bajo(h, 38) + (0, 0, 7, 0, 12, 0, 7, 12)[j], 104 + 12 * (j % 4 == 0)) for t, h in H for j in range(8)], -17, .3); p.toca('bajos', [(t, L * .95, bajo(h, 26), 118) for t, h in H], -17, .1)
    p.toca('taiko', [(t + u * q, .6, k, v) for t, h in H for u, k, v in ((0, 33, 127), (.75, 38, 92), (1, 36, 108), (1.5, 38, 104))] + [(s, 1, 38, 127)], -14.5); p.toca('timbal', [(d, 1, 38, 127), (s, 1, 41, 127)] + redoble(z - .6, z - .02, 45, 40, 120), -16); p.bate([(d, 49, 122), (d, 57, 116), (s, 49, 124), (s, 57, 120)], -19)
    return p, -8.8, z + 1.5, 1.4
def pueblo(T):
    """koto y flauta entre farolillos; taikos cuando se nos echa encima, y el agua que se queda arriba"""
    a, pa_, w, z = T['escenas']['pueblo'], T['pasa'], T['agua'], T['escenas']['alex'] + .9; q = lambda t: a + t; p = Parte(a, z, -14, .1, 3., .38, 2)
    K = [(.35, 38), (.35, 50), (.41, 57), (.8, 74), (1.2, 69), (1.4, 70), (1.6, 69), (2.1, 62), (2.5, 63), (2.8, 62), (2.8, 45), (3.2, 57), (3.4, 62), (3.6, 63), (3.8, 69)]; p.toca('koto', [(q(t), 1.5, k, 92 + 10 * (k > 72)) for t, k in K] + [(pa_, 1.4, k, 116) for k in (38, 50, 57)], -14, -.25); p.toca('shaku', [(q(1.3), .9, 69, 88), (q(2.2), .5, 74, 96), (q(2.7), 1.2, 75, 104), (pa_, 1.2, 74, 112)], -16, .3)
    p.toca('taiko', [(pa_ - 2.4 + i * .3, .4, 36 if i % 4 else 33, 58 + 8 * i) for i in range(8)] + [(pa_, 1, 33, 127), (pa_, 1, 38, 124), (pa_ + .7, .5, 36, 100), (pa_ + 1.05, .5, 36, 110), (w, 1, 33, 127)], -15); e = [(a, 20), (pa_ - 1, 60), (pa_, 124), (w - .1, 100), (w, 122), (z, 70)]
    p.toca('bajos', [(a + .3, pa_ - a - .3, 26, 100), (pa_, w - pa_, 22 + 12, 116), (w, z - w, 33, 110)], -18, .1, e); p.toca('coro_u', [(pa_ - 1.6, 1.6, k, 100) for k in (50, 57, 62)] + [(pa_, w - pa_, k, 116) for k in (50, 58, 62, 65)], -17, 0, e); p.toca('trompas', [(pa_, .55, 57, 112), (pa_ + .55, .85, 62, 118)], -17, -.2)
    # el agua sube y se queda colgando: todo muy agudo y sin suelo, hasta que se corta
    p.toca('tremolo', [(w, z - w, k, 104) for k in (76, 81, 88)], -19, -.3, [(w, 60), (z, 120)]); p.toca('coro', [(w, z - w, k, 100) for k in (57, 64, 69, 76)], -18, .1, [(w, 100), (z, 116)]); p.toca('arpa', [(w + i * .045, .8, k, 96 - 2 * i) for i, k in enumerate((57, 62, 64, 69, 74, 76, 81, 86, 88, 93))], -20, .3); p.toca('koto', [(w + .62, .9, 62, 86), (w + .85, .9, 63, 82), (w + 1.15, .3, 62, 88)], -20, -.25)
    def junta(ex):                                               # el agua tapa la lente: hasta que resbala, la música suena desde abajo
        y = p.suena(ex); u = np.arange(len(y)) / SR + a; s = T['alex_sale']; k = np.interp(u, [w + .03, w + .1, s - .05, s + .12], [0, 1, 1, 0])[:, None]; return y * (1 - k) + pa(y, 420) * k * 1.3
    return junta, -13, z, .7

def alex(T):
    """la primera llamada: koto y nada más, con la carta flotando en el café. Luego mira arriba y todo se queda sin suelo, hasta que se corta"""
    a, k, m_, z = T['escenas']['alex'], T['taza'], T['mira'], T['calla']; p = Parte(a, z, -22, .4, 3.2, .42, 26); llama(p, 0, k + .05, .36)
    p.toca('shaku', [(k + .85, 1.1, 69, 84)], -24, .3); p.toca('coro_u', [(m_, z - m_, x, 90) for x in (57, 64, 69)], -26, .1, [(m_, 5), (z, 110)]); p.toca('tremolo', [(m_ + .2, z - m_ - .2, x, 88) for x in (76, 81, 88)], -27, -.3, [(m_ + .2, 5), (z, 116)]); p.toca('bajos', [(m_, z - m_, 33, 90)], -25, 0, [(m_, 5), (z, 100)])
    return p, -18.5, z, .004

# ---------- se tuerce ----------
def cubos(T):
    """el mismo tema enorme, que se va quedando sin muestras: el dragón se mira la garra y la orquesta también se pixela"""
    a, g, x, d, z = T['escenas']['cubos'], T['garra'], T['pixel'], T['duda'], T['escenas']['vuelo']; p = Parte(a, z, -12, .1, 2.2, .3, 24); mel = [(a, .5, 74, 122), (a + .52, .2, 69, 116), (a + .75, .7, 74, 124), (a + 1.5, .22, 77, 122), (a + 1.73, .14, 76, 116), (x, d - x - .06, 81, 124)]; H = [(a, .72, 'Dm'), (a + .75, .72, 'Bb'), (a + 1.5, x - a - 1.54, 'F'), (x, d - x - .06, 'A')]
    p.toca('trompas', mel, -13, -.2); p.toca('trompetas', mel, -15, .3); p.toca('coro', [y for t, l, h in H for y in ac(h, t, l, 50, 76, 120)], -15); p.toca('cuerda', [(t, l, k + 12, v) for t, l, k, v in mel], -18, -.3); p.toca('trombones', [(t, l, bajo(h, 38) + y, 116) for t, l, h in H for y in (0, 7, 12)], -17, .35); p.toca('taiko', [(t, .7, 33, 124) for t, l, h in H], -15); p.bate([(a, 49, 120)], -20)
    p.toca('fagot', [(d + .06, .13, 50, 112), (d + .22, .2, 56, 118)], -15, -.2); p.toca('pizz', [(z - .17, .15, k, 112) for k in (45, 57)], -17, .1)
    def junta(ex):
        y = p.suena(ex); q = np.arange(len(y)); u = q / SR + a; paso = np.select([u < a + 1.5, u < x, u < d], [1, 14, 44], 1); bits = np.select([u < a + 1.5, u < x, u < d], [0, 12, 5], 0); i = np.where(paso > 1, (q // np.maximum(paso, 1)) * paso, q); c = y[i]; g_ = np.abs(y).max(); r = np.where(bits[:, None] > 0, np.round(c / g_ * np.maximum(bits, 1)[:, None] * 1.6) / (np.maximum(bits, 1)[:, None] * 1.6) * g_, c); corte = np.interp(u, [d - .05, d - .04, d + .03, d + .04], [1, 0, 0, 1])[:, None]
        s = pa(r, 9000); return np.where((u >= a + 1.5)[:, None] & (u < d)[:, None], s, y) * corte
    return junta, -12, z, .01

def vuelo(T):
    """el tema de aventura sobre las construcciones. A mitad, el último bloque de Pol es la carta: su llamada va al doble de rápido, para no perder el compás"""
    a, z = T['escenas']['vuelo'], T['escenas']['nether']; i0, i1 = T['insertos']['pol']; q = .5; p = Parte(a, z, -14, .1, 2.4, .3, 3); S_ = [(a, 2., 'D'), (a + 2, i0 - a - 2, 'A'), (i1, 2., 'G'), (i1 + 2, z - i1 - 2, 'D')]; G, D, C = zip(*S_)
    ul = z - .4; mel = notas(MAYOR, q, a, 0, 104, 0, 5) + notas(MAYOR, q, i1, 0, 104, 8, 14) + [(ul + i * .05, .05, k, 90 + 4 * i) for i, k in enumerate((69, 71, 73, 76, 78, 81, 83, 85))]; llama(p, 1, i0, (i1 - i0) / 6, sube=1.5); p.pon(inverso(.5, 2600), i1 - .5, -22)
    p.toca('piano', [(t + i * .25, .3, x, 78 + 12 * (i % 4 == 0)) for t, c, d in zip(G, C, D) for i in range(int(d * 4)) for x in [acorde(c, 57, 81)[(0, 2, 4, 2, 5, 4, 2, 1)[i]]]], -19, -.3); p.toca('marimba', [(t + i * .25 + .125, .2, acorde(c, 62, 86)[(1, 3, 2, 4)[i % 4]], 74) for t, c, d in zip(G, C, D) for i in range(int(d * 4))], -23, .4)
    p.toca('violin', mel, -16, -.2); p.toca('trompas', [(t, d, k - 12, v) for t, d, k, v in mel], -18.5, .2); p.toca('chip', mel, -26, .35, eco=.4); p.toca('glock', [(t, .3, k + 12, v - 14) for t, d, k, v in mel], -25, .3)
    p.toca('cuerda', [x for t, c, d in zip(G, C, D) for x in ac(c, t, d * .97, 55, 72, 92)], -20, .1, [(a, 90), (z, 122)]); p.toca('bajos', [(t + i * .5, .42, bajo(c), 100 + 12 * (i % 2 == 0)) for t, c, d in zip(G, C, D) for i in range(int(d * 2))], -18, .15)
    p.toca('taiko', [(t + u, .5, k, v) for t, d in zip(G, D) for u, k, v in ((0, 36, 112), (.75, 38, 80), (1, 36, 96), (1.5, 38, 84), (1.75, 38, 92)) if u < d], -20); p.bate([(t + i * .25, 42, 50 + 22 * (i % 2)) for t, d in zip(G, D) for i in range(int(d * 4))] + [(a, 49, 104)], -29, .3); p.toca('timbal', redoble(z - .6, z - .02, 45, 40, 118), -21)
    # la cara en el cielo: la canción se frena, un coro que no afina (la nota torcida de Lucas) y sigue como si nada, sin perder el compás
    c0, c1, c2, c3 = (T[k] for k in ('cielo', 'cara', 'vuelve', 'sigue')); o = Parte(c1, c2, -13, .05, 2.6, .4, 11); o.toca('coro', ac('D', c1, c2 - c1, 57, 86, 120), -13); o.toca('coro_u', ac('A', c1, c2 - c1, 57, 88, 100), -16); o.toca('campanas', [(c1, .5, 86, 112)], -20); o.toca('arpa', [(c1 + i * .03, .4, k, 90) for i, k in enumerate((62, 66, 69, 74, 78, 81, 86))], -20)
    def junta(ex):
        y = p.suena(ex); niv = momento(y); f = Q.frenazo(y[n(c0 - a) - n(.4):n(c0 - a) + n(.5)], .4, c1 - c0)[n(.4):]; u = np.arange(len(y)) / SR + a; y = y * np.interp(u, [c0 - .001, c0, c3 - .004, c3], [1, 0, 0, 1])[:, None]; y[n(c0 - a):n(c0 - a) + len(f)] += f
        g = o.suena(ex); g = np.stack([np.interp(np.arange(0, len(g) - 1, 2 ** (-60 / 1200)), np.arange(len(g)), g[:, i]) for i in (0, 1)], 1); g = g[:n(c3 - c1 - .02)] * db(niv - 1 - momento(g)); g *= np.interp(np.arange(len(g)) / SR, [0, c2 - c1, c3 - c1 - .03], [1, .8, 0])[:, None]; y[n(c1 - a):n(c1 - a) + len(g)] += g; return y
    return junta, -14, z, .003

def nether(T):
    """tierra roja, calor y un fagot que se aburre"""
    a, z = T['escenas']['nether'], T['escenas']['ciervo']; p = Parte(a, z, -20, .1, 3., .4, 4); x = tt(z - a); p.pon(est(Q.amenaza(z - a)), a, -25)
    p.toca('fagot', [(t, .17, k, 100) for i, t in enumerate(np.arange(a, z - .1, .25)) for k in [(38, 0, 39, 0, 38, 0, 33, 0, 38, 0, 39, 41)[i % 12]] if k and not T['suelta'] - .05 < t < T['si'][2] + .05], -18, -.2); p.toca('pizz', [(t + .0, .15, 26 + 12, 88) for t in T['picos']], -24, .2); p.toca('coro_u', [(a, z - a, k, 80) for k in (38, 44)], -27, .1); llama(p, 2, T['suelta'] + .03, .22, sube=1)      # suelta el pico: por un momento es de día
    return p, -17.5, z, .003

def ciervo(T):
    a, z = T['escenas']['ciervo'], T['ultima']; pum = T['pum']; p = Parte(a, T['escenas']['alvaro'], -16, .4, 1.8, .24, 5); g = T['galletas']; tr = [(a, g[0], 0), (g[0], g[1], 2), (g[1], g[2], 4), (g[2], z, 6)]
    for i, (s, e, k) in enumerate(tr):                                  # cada galleta sube un tono, como el ciervo
        q = (e - s) / 4; v = 88 + 9 * i; p.toca('pizz', [(s, q, 38 + k, v), (s + q, q * .6, 62 + k, v - 12), (s + q, q * .6, 66 + k, v - 12), (s + 2 * q, q, 45 + k, v), (s + 3 * q, q * .6, 62 + k, v - 12), (s + 3 * q, q * .6, 69 + k, v - 12)], -18 + i * .6, .2)
        p.toca('clarinete', [(s + t * q, d * q, m(x) + k, v) for t, d, x in ((0, .9, 'D5'), (1, .4, 'A4'), (1.5, .4, 'D5'), (2, .9, 'F#5'), (3, .8, 'E5'))], -18 + i * .6, -.25); p.toca('marimba', [(s + t * q, .15, m(x) + 12 + k, v - 8) for t, x in ((0, 'D4'), (1, 'A3'), (1.5, 'D4'), (2, 'F#4'), (3, 'E4'))], -22 + i * .6, .3)
    p.toca('tremolo', [(g[2], z - g[2], k, 110) for k in (68, 72, 75, 80)], -20, -.3, [(g[2], 10), (z, 127)]); p.toca('tuba', [(s, .3, 26 + k, 100 + 5 * i) for i, (s, e, k) in enumerate(tr)], -19, .1)
    f = T['escenas']['alvaro']; p.toca('orq', [(pum, .5, k, 127) for k in (38, 50, 57, 62, 66)], -11); p.toca('trombones', [(pum, .5, k, 124) for k in (38, 45, 50)], -14, .3); p.toca('trompetas', [(pum + i * .055, .06, 86 - i, 110 - 3 * i) for i in range(16)], -18, -.3); p.bate([(pum, 49, 124), (pum, 57, 120)], -17); p.toca('taiko', [(pum, 1., 33, 127)], -13)
    p.toca('campanas', [(T['faro'], .4, 74, 112)], -19); p.toca('arpa', [(T['faro'] - .5 + i * .05, .3, k, 74 + 4 * i) for i, k in enumerate((62, 66, 69, 74, 78, 81, 86, 90, 93, 98))], -20, .2); llama(p, 3, T['faro'] - .88, .16)      # la última nota es ya la campana del faro
    return p, -13.5, f + .3, .4

# ---------- Álvaro: neón a medio tiempo y, al cruzar los dedos, tecno ----------
def alvaro(T):
    a, c, d, z = T['escenas']['alvaro'], T['dedos'], T['rave'], T['corte_rave']; b = 60 / 144; r = np.random.default_rng(144); N = n(z - a); q = lambda t: t - a
    mez = {k: np.zeros((N, 2)) for k in ('kik', 'seco', 'aci')}; e = np.zeros(N)
    def pon(donde, x, t, g=1., pan=0.):
        if a - .001 <= t < z: S.mete(mez[donde], paneo(x, pan), max(0, q(t)), g)
    atras = [d - i * b for i in range(1, 12)]; lentos = [t for i, t in enumerate(atras, 1) if i % 4 == 0 and t > a]; claps = [t for i, t in enumerate(atras, 1) if i % 4 == 2 and a < t < c]; gordos = [d + i * b for i in range(11) if d + i * b < z - .02]
    for t in lentos + gordos:
        pon('kik', Q.bombo(1.5 if t >= d - .01 else .8), t, 1. if t >= d - .01 else .75); i = n(q(t)); w = np.interp(np.arange(n(b)) / SR, [0, .01, b * .55, b], [0, 1, .15, 0])[:N - i]; e[i:i + len(w)] = np.maximum(e[i:i + len(w)], w)
    for t in claps + gordos[1::2]: pon('seco', Q.palma(r), t, .6)
    for t in atras: [pon('seco', Q.plato(.05, r), t + k * b / 2, .12 + .05 * k, .3) for k in (0, 1) if t + k * b / 2 < c]
    for t in gordos: pon('seco', Q.plato(.16, r), t + b / 2, .36, .15); [pon('seco', Q.plato(.05, r), t + k * b / 4, .14, -.3) for k in (1, 3)]
    for t in (d, d + 8 * b): pon('seco', Q.plato(1.6, r), t, .5, -.2); pon('seco', Q.plato(1.6, r), t, .5, .3)
    for i in range(10): u = tt(.09); pon('seco', pbanda(r.standard_normal(len(u)), 300, 5000) * np.exp(-u / .03), d + 8 * b + (z - d - 8 * b) * i / 10, .15 + .3 * i / 10)
    esc = (38, 38, 50, 38, 41, 38, 53, 50, 38, 45, 38, 50, 48, 38, 36, 37); S.mete(mez['aci'], paneo(Q.acido([(i * b / 4, b / 4 * (.95 if i % 5 == 2 else .6), esc[i % 16], (i % 3 == 0) * 1.) for i in range(int((z - d) / b * 4))], z - d, 380, 2600), .1), q(d))
    p = Parte(a, z, -14, .1, 1.8, .24, 6); X = [(d, 'Dm'), (d + 4 * b, 'C'), (d + 8 * b, 'Bb')]
    p.toca('neon', ac('Dm', a, d - 4 * b - a, 50, 69, 96) + ac('Bb', d - 4 * b, c - d + 4 * b, 50, 70, 104), -18, -.2, [(a, 50), (c - .1, 122), (c, 0), (d - .02, 0), (d, 110)]); p.toca('bajosin', [(t, 3.6 * b, k, 118) for t, k in ((d - 8 * b, 26), (d - 8 * b, 38))] + [(d - 4 * b, c - d + 4 * b, k, 118) for k in (34, 22 + 12)], -17)
    p.toca('sierra', [(d - 8 * b + t * b, l * b, k, 96) for t, l, k in MENOR if t < 6 and d - 8 * b + t * b < d - 6 * b], -21, .25); llama(p, 4, d - 5.5 * b, b / 2, MENOR, ((0, 3, 'Dm'), (3, 3.5, 'Bb')), 2)
    RIT = (0, .75, 1.5, 2.25, 2.75, 3.5); p.toca('sierra', [(t + k * b, b * .3, x, 116) for t, h in X for k in RIT if t + k * b < z - .1 for x in acorde(h, 57, 77)], -16, -.1); p.toca('organo', [(t + k * b, b * .3, x, 118) for t, h in X for k in RIT if t + k * b < z - .1 for x in acorde(h, 59, 74)], -18, .2)
    M = notas(MENOR, b / 2, d, 0, 118, 0, 16) + [(d + 8 * b + i * b / 4, b / 5, 74 + i, 96 + 2 * i) for i in range(12)]; p.toca('sierra', [(t, l, k + 12, v) for t, l, k, v in M], -15, -.25); p.toca('trompetas', M, -18, .2); p.toca('coro', [x for t, h in X for x in ac(h, t, min(4 * b, z - t), 57, 77, 118)], -19)
    def junta(ex):
        niv = lambda x, l: x * db(l - momento(x)); tonos = p.suena(ex)[:N]; tonos = np.pad(tonos, ((0, N - len(tonos)), (0, 0))); y = niv(mez['kik'], -12.5) + niv(mez['seco'], -18) * (1 - .3 * e)[:, None] + niv(mez['aci'], -20) * (1 - .85 * e)[:, None] + niv(tonos, -14) * (1 - .65 * e)[:, None]
        y = np.tanh(y * 1.5) / 1.5; u = np.arange(N) / SR + a; g = np.interp(u, [c - .02, c + .02, d - .003, d], [1, 0, 0, 1])[:, None]; antes = np.interp(u, [a, a + .3, d - .01, d], [.5, .62, .62, 1])[:, None]; return y * g * antes
    return junta, -10.5, z, .003

def mati(T):
    a, z = T['anime'], T['rompe']; c, k_, s, l = T['caza'], T['careta'], T['stand'], T['tarde']; b = .5; p = Parte(a, z, -11, .1, 1.7, .2, 7)
    # la caza: golpe de orquesta, bajo de pulgar y guitarra. Nada de esto es de JoJo: es el tema en su traje
    R = ((0, 38), (.375, 50), (.5, 38), (.75, 48), (1, 50), (1.375, 38), (1.5, 41), (1.75, 43)); br = lambda t0, t1: [(t0 + i * 2 * b + u * b, .11, k, 112 + 12 * (u in (0, 1))) for i in range(4) for u, k in R if t0 + (i * 2 + u) * b < t1 - .05]
    st = [(c, 'Dm'), (c + 1.5 * b, 'Dm'), (c + 2.5 * b, 'F'), (k_, 'Bb'), (k_ + 1.5 * b, 'C'), (k_ + 2.5 * b, 'C')]; p.toca('slap', br(c, k_ - .5) + br(k_, s), -15, 0, eco=.5); p.toca('orq', [(t, .3, x, 124) for t, h in st for x in acorde(h, 50, 74)], -16); p.toca('distor', [(t, .32, x, 116) for t, h in st for x in (bajo(h, 38), bajo(h, 38) + 7, bajo(h, 38) + 12)], -17, -.35)
    p.toca('trompetas', [(t, .25, x, 118) for t, h in st for x in acorde(h, 65, 78)], -18, .3); p.toca('piano', [(c + i * b / 2, .12, x, 104) for i in range(6) for x in (50 + 12 * (i % 2), 62 + 12 * (i % 2))], -20, .2)
    ba = [(t0 + i * b / 2, k, v) for t0, t1 in ((c, k_ - .5), (k_, s)) for i in range(8) if t0 + i * b / 2 < t1 - .03 for k, v in (((36, 124),) if i % 4 == 0 else ((38, 122),) if i % 4 == 2 else ((36, 84),)) + ((42, 84),)]
    # el Stand: coro, órgano y metales, las seis notas a lo ancho
    L = l - s; ts = [0, .5, .75, 1.25, 1.75, 2.0]; six = [(s + t, (ts + [L])[i + 1] - t, m(x), 122) for i, (t, x) in enumerate(zip(ts, SEIS))]; H = [(s, 1.25, 'Dm'), (s + 1.25, .5, 'F'), (s + 1.75, L - 1.75, 'A')]
    p.toca('trompas', six, -14.5, -.2); p.toca('trompetas', six, -15, .25); p.toca('cuerda', [(t, d, k + 12, v) for t, d, k, v in six], -18, -.35); p.toca('coro', [x for t, d, h in H for x in ac(h, t, d, 50, 76, 124)], -14); p.toca('organo', [x for t, d, h in H for x in ac(h, t, d, 50, 74, 120)] + [(t, d, bajo(h, 26), 120) for t, d, h in H], -16.5); p.toca('trombones', [(t, d, bajo(h, 38) + x, 122) for t, d, h in H for x in (0, 7, 12)], -16, .35)
    p.toca('distor', [(t + i * .125, .1, bajo(h, 38) + x, 112) for t, d, h in H for i in range(int(d / .125)) for x in (0, 7)], -19.5, -.4); p.toca('taiko', [(s, 1, 33, 127), (s + 1.25, .6, 36, 116), (s + 1.75, .6, 33, 122)], -14.5); p.bate(ba + [(s, 49, 124), (s, 57, 120), (c, 49, 120), (k_, 57, 122)] + [(s + i * .25, 36, 110) for i in range(10)] + [(s + .5 + i, 38, 122) for i in range(2)], -15.5); p.toca('timbal', redoble(l - .5, l - .02, 45, 40, 124), -18)
    llama(p, 5, c, b / 2, MENOR, ((0, 3, 'Dm'), (3, 3, 'F')), 1)
    # el aire que tiembla, antes y debajo de la frase
    p.pon(est(Q.amenaza(c - a - .12)), a, -27); p.pon(est(Q.amenaza(z - l)), l, -24); p.toca('tremolo', [(l, z - l, k, 100) for k in (62, 63, 69)], -24, -.2, [(l, 20), (z, 127)])
    return p, -11, z, .003

def juntan(T):
    """un compás por franja: orquesta, cubos, neón y tinta. Debajo, la orquesta va sumando"""
    F = T['franjas']; f, g, z = T['funde'], T['aterriza'], T['escenas']['arena']; b = (f - F[0]) / 16; p = Parte(F[0], z, -11, .1, 2.2, .28, 8); C = CMEN; M = [notas(MENOR, b, t, 0, 112, 4 * i, 4 * i + 4) for i, t in enumerate(F)]; T4 = lambda x, o: [(t, d, k + o, v) for t, d, k, v in x]
    p.toca('trompas', M[0], -13.5, -.6); p.toca('violin', T4(M[0], 12), -16, -.5); p.toca('coro', [x for x in ac('Dm', F[0], 4 * b, 57, 74, 116)], -16, -.4)
    p.toca('chip', T4(M[1], 12), -16, -.2, eco=.3); p.toca('marimba', M[1] + T4(M[1], 12), -14.5, -.15); p.toca('piano', [(F[1] + i * b / 2, b * .4, acorde('Am', 57, 81)[(0, 2, 4, 3)[i % 4]], 100) for i in range(8)], -18, -.3)
    p.toca('sierra', T4(M[2], 12), -13.5, .25); p.toca('neon', ac('C', F[2], 4 * b, 52, 72, 116), -17, .2); [p.pon(Q.bombo(1.3), F[2] + i * b, -15) for i in range(4)]; [p.pon(paneo(Q.palma(np.random.default_rng(i)), .3), F[2] + i * b, -19) for i in (1, 3)]
    p.toca('distor', M[3] + T4(M[3], -12), -15, .5); p.toca('trompetas', M[3], -14, .55); p.toca('slap', [(F[3] + i * b / 2, b * .4, 41 + 12 * (i % 2) if i < 4 else 36 + 12 * (i % 2), 118) for i in range(8)], -16, .4)
    cu = [x for i, c in enumerate(C) for x in ac(c, F[i], 4 * b * .97, 50, 69, 100 + 6 * i)]; p.toca('cuerda', cu, -20, 0, [(F[0], 80), (f, 120)]); p.toca('chelos', [(F[i] + j * b / 2, b * .42, bajo(c, 38) + (0, 0, 7, 0, 12, 0, 7, 12)[j], 104 + 12 * (j % 4 == 0)) for i, c in enumerate(C) for j in range(8)], -17, .3); p.toca('bajos', [(F[i] + j * b, b * .8, bajo(c, 26), 112) for i, c in enumerate(C) for j in range(4)], -18, .1)
    p.toca('taiko', [(F[i] + u * b, .4, k, v) for i in range(4) for u, k, v in ((0, 33, 124), (1.5, 38, 92), (2, 36, 108), (3, 38, 96), (3.5, 38, 104))], -16); p.bate([(t, 49, 104) for t in F] + [(f, 57, 120)], -21)
    # se posa (`aterriza`): golpe seco, y mientras el polvo tapa solo queda el coro, que vuelve a crecer hasta que se ve a todos
    h, v = z - .02, g + .3; p.toca('coro', ac('G', f, g - f, 55, 79, 120), -15); p.toca('trompas', ac('G', f, g - f, 50, 67, 118), -16, .2); p.toca('timbal', redoble(f, g - .14, 45, 26, 124) + [(g, 1., 38, 127)] + redoble(v + .1, h, 45, 26, 124), -15); p.toca('taiko', [(g, 1., 33, 127)], -14)
    e = [(g, 24), (v, 50), (h, 127)]; p.toca('coro_u', [(g, h - g, k, 104) for k in (57, 64, 69)], -19, 0, e); p.toca('cuerda', ac('A', v, h - v, 64, 85, 120), -17, -.3, e); p.toca('coro', ac('A', v, h - v, 57, 81, 122), -16, .1, e); p.pon(inverso(.8), h - .8, -19)
    p.toca('bajos', [(f, g - f - .14, 31, 120), (v, h - v, 33, 118)], -17); return p, -10.5, h, .02

def arena(T):
    """llegan todos a una arena enorme y el tema suena entero de ancho, menos la última nota: falta uno"""
    a, z = T['escenas']['arena'], T['falta']; t0 = T['titulo']; v = t0 - .1; p = Parte(a, z, -12, .1, 3.4, .42, 9); e = [(a, 127), (a + .9, 92), (v - .15, 8), (v, 0), (t0 - .02, 0), (t0, 118), (z, 127)]
    H = lambda t, d, v_: ac('D', t, d, 50, 81, v_); p.toca('coro', H(a, 1.6, 124), -13, 0, e); p.toca('cuerda', H(a, v - a, 116), -14.5, -.2, e); p.toca('trompas', ac('D', a, 1.4, 50, 69, 122), -14, .25); p.toca('trombones', [(a, 1.2, k, 122) for k in (38, 45, 50)], -15.5, .35); p.toca('trompetas', [(a, .9, k, 120) for k in (69, 74, 78)], -16, -.3); p.toca('taiko', [(a, 1, 33, 127), (a, 1, 38, 124)], -12); p.toca('timbal', [(a, 1.2, 38, 127)], -13); p.bate([(a, 49, 124), (a, 57, 122)], -18)
    p.toca('flauta', [(a + 1.1, .55, 81, 84), (a + 1.65, .7, 78, 76)], -23, .3)
    # las siete llamadas a la vez y la orquesta debajo. La octava no llega: se queda colgado del la
    q = (z - t0) / 8; llama(p, 6, t0, q, sube=1.5); H_ = [(0, 2, 'D'), (2, 2, 'Bm'), (4, 1.5, 'G'), (5.5, 2.5, 'Asus')]; six = [(t0 + b * q, (d if b < 5 else 2.5) * q * .98, k, 122) for b, d, k in MAYOR if b < 6]; e2 = [(t0, 118), (t0 + 2 * q, 104), (t0 + 5.4 * q, 122), (z, 127)]
    p.toca('trompas', six, -12.5, -.2); p.toca('trompetas', six, -14, .25); p.toca('violin', [(t, d, k + 12, v_) for t, d, k, v_ in six], -15.5, -.4)
    for i, (b, d, c) in enumerate(H_):
        t = t0 + b * q; d *= q; p.toca('coro', ac(c, t, d * .98, 50, 79, 122), -13.5, 0, e2); p.toca('cuerda', ac(c, t, d * .98, 55, 76, 112), -17, .3, e2); p.toca('bajos', [(t, d, bajo('A' if c == 'Asus' else c, 26), 120)], -16); p.toca('trombones', [(t, d * .95, bajo('A' if c == 'Asus' else c, 38) + x, 116) for x in (0, 7)], -17, .35); p.toca('organo', ac(c, t, d, 50, 74, 104), -20)
        p.toca('chelos', [(t + j * q / 2, q * .45, bajo('A' if c == 'Asus' else c, 38) + (0, 7, 12, 7)[j % 4], 110) for j in range(round(d / q * 2))], -17, .3); p.toca('taiko', [(t, 1, 33, 127 if i in (0, 3) else 112), (t + q, .5, 38, 98)] + ([(t + 1.5 * q, .4, 36, 106)] if d > 1.6 * q else []), -14)
    p.toca('timbal', [(t0, .8, 38, 126)] + redoble(t0 + 4.4 * q, t0 + 5.4 * q, 45, 30, 120) + redoble(z - .7, z - .02, 45, 30, 124), -16); p.bate([(t0, 49, 122), (t0, 57, 118), (t0 + 5.5 * q, 49, 124), (t0 + 5.5 * q, 57, 120)], -17); p.toca('campanas', [(t0, 2.4, 74, 116), (t0 + 5.5 * q, 1.2, 81, 112)], -20, .4); p.toca('arpa', [(t0 + 5.5 * q + i * .03, .7, k, 104) for i, k in enumerate((57, 62, 64, 69, 74, 76, 81, 86, 88, 93))], -20, .3)
    return p, -8.8, z - .01, .006

def lucas(T):
    """en órbita: una nota tenida; lee la palabra desde arriba y llega la llamada, ya con coro. Se queda colgada cuando salta: falta Jordi"""
    a, l, z = T['escenas']['lucas'], T['lee'], T['escenas']['jordi']; s = T['si'][6]; p = Parte(a, z, -20, .5, 3.6, .5, 10); p.toca('pad', [(a + .2, l - a, k, 80) for k in (45, 57, 64)], -27, 0, [(a, 5), (a + 1, 90), (l, 60)]); q = (s - l - .1) / 6; llama(p, 6, l + .1, q)
    p.toca('celesta', [(t, d, k + 12, v) for t, d, k, v in notas(MAYOR, q, l + .1, 0, 104, 0, 6)], -19, .1); c = [(s, 40), (z, 127)]; p.toca('tremolo', [(s, z - s, k, 112) for k in (69, 76, 81)], -19, -.2, c); p.toca('coro', ac('A', s, z - s, 57, 81, 118), -19, 0, c); p.toca('timbal', redoble(s, z - .02, 45, 30, 122), -19)
    return p, -14, z, .003                                       # cortado en seco: aquí ya solo se oye el kebab
def contodo(T):
    """nada, y desde que el dragón asoma, una nota muy grave que no se fía"""
    a, c, g, z = T['acecha'], T['contodo'], T['agarra'], T['escenas']['ocho']; p = Parte(a, z, -26, .1, 2.6, .3, 43); p.toca('bajos', [(a, g - a, 26, 100), (a, g - a, 27, 70)], -20, 0, [(a, 5), (c, 60), (c + .02, 25), (g, 90)]); p.toca('pizz', [(c + .02, .3, k, 96) for k in (50, 56)], -21, .2)
    p.toca('timbal', redoble(g, z - .16, 45, 40, 127), -15); p.toca('trombones', [(g, z - g - .16, k, 120) for k in (33, 45, 52)], -17, .3, [(g, 40), (z, 127)]); p.toca('coro', ac('A', g, z - g - .16, 57, 81, 120), -15, 0, [(g, 30), (z, 127)]); p.pon(inverso(.7), z - .86, -18); return p, -17, z - .13, .004
def ocho(T):
    """ocho de ocho: el tema entero, y por fin la última nota"""
    a, z = T['escenas']['ocho'], T['escenas']['fin']; q = (z - a - 1.35) / 16; f = a + 16 * q; p = Parte(a, z, -9, .1, 3.6, .42, 44); orquestona(p, a, q, f + .1, [(0, 4, 'D'), (4, 4, 'A'), (8, 4, 'G'), (12, 2, 'D'), (14, 2, 'A')]); llama(p, 6, a, q, sube=2)
    p.toca('timbal', [(a, 1, 38, 127)] + redoble(f - .5, f - .02, 45, 40, 124) + [(f, 1.2, 38, 127)], -15); p.toca('campanas', [(a, 2., 74, 118), (f, 1.3, 74, 122), (f, 1.3, 86, 110)], -19, .4); L = z - f - .05
    p.toca('trompetas', [(f, L, k, 126) for k in (74, 81, 86)], -13.5, .3); p.toca('trompas', [(f, L, k, 126) for k in (62, 66, 69, 74)], -13, -.2); p.toca('coro', ac('D', f, L, 50, 86, 126), -12.5); p.toca('cuerda', ac('D', f, L, 62, 90, 122), -15, -.3); p.toca('trombones', [(f, L, k, 124) for k in (38, 45, 50)], -15, .35); p.toca('organo', ac('D', f, L, 26, 74, 116), -18); p.toca('taiko', [(f, 1.2, 33, 127), (f, 1.2, 38, 126)], -12); p.bate([(f, 49, 127), (f, 57, 124)], -16)
    return p, -8.5, z, .02
def flautilla(ex, b=6.):
    """flauta dulce de primero de la ESO, chimpún y platillo, por el altavoz de un móvil; alguna nota se le va"""
    q = b / 16; p = Parte(0, b + .3, -14, .3, .5, .04, 40); r = np.random.default_rng(74); M = notas(MAYOR, q, 0, 0, 100, 0, 16)
    p.toca('dulce', [(max(0, t + r.uniform(-.018, .018)), d, k + 12, 96) for t, d, k, v in M], -13); C_ = ['D', 'A', 'G', 'A']; p.toca('tuba', [(i * 4 * q + j * 2 * q, q * .5, bajo(c, 38) + (0, 7)[j], 100) for i, c in enumerate(C_) for j in (0, 1)], -20); p.toca('pizz', [x for i, c in enumerate(C_) for j in (1, 3) for x in ac(c, (i * 4 + j) * q, q * .4, 60, 74, 88)], -22); p.bate([(i * q, 42 if i % 2 else 36, 80) for i in range(16)] + [(0, 49, 60)], -25)
    f = p.suena(ex)[:n(b)]; des = np.interp(np.arange(len(f)) / SR, np.arange(0, b + .5, .25), r.uniform(.994, 1.006, len(np.arange(0, b + .5, .25)))); i = np.clip(np.cumsum(des) - 1, 0, len(f) - 1); return est(lata(np.stack([np.interp(i, np.arange(len(f)), f[:, c]) for c in (0, 1)], 1), 1.6))
def lata(x, k=5): return np.tanh(pbanda(est(x).mean(1), 620, 3600, 3) * k / (np.abs(x).max() + 1e-9))      # el altavoz de un móvil: sin graves, sin brillo y saturado
def fin(T):
    """vuelve el dragón cutre con su flauta, y se la pega"""
    a, z = T['escenas']['fin'], T['choca']; return flautilla, -21, z, .002
EMPIEZA = dict(mati=lambda T: T['anime'], contodo=lambda T: T['acecha'])
TROZOS = {f.__name__: f for f in (valle, ojo, cascada, mundo, pueblo, alex, cubos, vuelo, nether, ciervo, alvaro, mati, lucas, juntan, arena, contodo, ocho, fin)}

def toca(k, T, ex):
    """(segundo en que empieza, audio): la cola se corta donde dice cada trozo"""
    x, nivel, fin, sale = TROZOS[k](T); t0 = EMPIEZA[k](T) if k in EMPIEZA else T['escenas'][k]; y = x.suena(ex) if isinstance(x, Parte) else x(ex); y = y[:n(fin - t0)].copy(); y *= db(nivel - momento(y)); c = min(n(sale), len(y)); y[-c:] *= np.cos(np.linspace(0, np.pi / 2, c))[:, None] ** 2
    return t0, y
