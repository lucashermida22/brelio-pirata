"""Efectos y voces de «Convocados»: qué suena, desde qué fuente y cuándo. De aquí salen la mezcla para escuchar y las fuentes sueltas del motor de sonido.

  E(fuente, toma, audio, t, nivel, golpe=, curva=)   una toma se guarda una sola vez, seca y sin sitio; `nivel` es lo que suena (LUFS de su mejor momento) a la distancia `ref` de su fuente
Los sitios están en metros respecto a la cámara (x derecha, y arriba, -z delante) y son provisionales: los de verdad los pone quien cierre las cámaras.
"""
import numpy as np
from scipy import signal
import sagrada_sonido as B, sagrada_bloques as Q, sonido as S
from ana_efectos import golpe, inverso, sin_sub, gaviota, viento, pajaro, lejos, corazon, lento
from sagrada_sonido import soplo, silbido, tin, plop, crac, goma, toma
from musica import m
from sonido import SR, n, tt, est, mono, paneo, pa, pb, pbanda, db, momento, barrido, bordes
from partitura import SEIS, SEPTIMA

# fuente: grupo, metros a los que suena a su nivel, camino [t, x, y, z]…  Sin camino: plana, llena todo
FUENTES = dict(
    cascada=('ambiente', 0, None), sombra=('criatura', 90, [[0, -8, 6, -90], [2.6, -8, 6, -90], [4.6, 10, 6, -90]]), ojo=('criatura', 0, None), gotas=('efectos', 1.5, [[5, -1.1, .4, -1.2], [6, 1.2, .2, -1], [7, -.8, .5, -1.6], [8, .9, .3, -1.2]]), chispa=('efectos', 1.6, [[6, -4, .8, -2], [6.5, -.3, .2, -1.6], [7.2, 4, 1.2, -3]]),
    estallido=('efectos', 0, None), bestia=('criatura', 0, None), letras_serias=('efectos', 0, None), blanco=('efectos', 0, None),
    aire=('ambiente', 0, None), rio=('ambiente', 0, None), lejos=('criatura', 26, [[21, -14, 4, -34], [24, 12, 2, -26], [24.01, 30, 8, -30], [26, -24, 6, -26], [26.01, -20, 8, -36], [28, 18, 2, -24]]),
    pueblo=('ambiente', 0, None), farolillos=('efectos', 8, [[0, -3, 3, -7.5]]), baja=('criatura', 7, [[28, 0, 24, -57], [30, 0, 16, -29], [31, 0, 9, -15], [32, 0, 5.5, -2], [32.6, 0, 5, -9], [33.4, 0, 1, -12.5]]), estanque=('efectos', 13, [[0, 0, -1, -13]]), termas=('ambiente', 0, None), gato=('ambiente', 2.4, [[0, -1.6, 0, -1.8]]), cafe=('efectos', 2.4, [[0, 1.4, 0, -2.4]]), portatil=('efectos', 2.4, [[0, .4, 0, -2.4]]), gota=('efectos', 0, None),
    bloques=('ambiente', 0, None), poza=('efectos', 28, [[0, 0, -1, -28]]), garra=('criatura', 7, [[0, 0, 0, -7]]), confuso=('criatura', 12, [[0, 1, 4, -12]]), vuela=('criatura', 45, [[39, 62, 10, -60], [40, 19, 10, -65], [40.9, -22, 3, -50], [41, -35, -2, -34], [41.7, 5, 1, -34], [42.35, 26, 11, -51], [42.4, 28, 11, -50], [43, 20, 14, -55], [43.7, -14, 8, -58], [45, -30, 8, -58]]),
    viento=('ambiente', 0, None), carta=('efectos', 2, [[39, 0, .6, -2.4], [40, -.8, .4, -2], [41, .9, .5, -2], [41.2, -.7, .4, -2.6], [42.4, -.9, .5, -2], [43.5, .9, .7, -2], [45, 0, .9, -3], [51.2, -2.5, 4, -6], [52, 0, 1.6, -4]]), pol=('efectos', 6, [[0, 1.6, 0, -6]]),
    cielo=('efectos', 0, None), morro=('criatura', 60, [[46.1, 0, -1, -88], [46.7, 0, -2, -61], [47.1, 0, -2, -45], [48, 0, -2, -40]]),
    lava=('ambiente', 0, None), pico=('efectos', 4, [[0, .2, 1, -4]]), ana=('efectos', 2.4, [[45, 1.1, .6, -2], [47.9, 1.1, .6, -2], [48, -1.4, .6, -3.6]]), ciervo=('efectos', 4, [[0, 0, .8, -4]]), pum=('efectos', 0, None), vuela1=('efectos', 6, [[52.5, -.8, 1, -4], [54, -9, 16, -14]]), vuela2=('efectos', 6, [[52.5, .3, 1, -4], [54, 1, 22, -10]]), vuela3=('efectos', 6, [[52.5, 1, 1, -4], [54, 10, 14, -14]]), puerta=('efectos', 9, [[0, -4, 1, -8.5]]), onda=('efectos', 0, None),
    lluvia=('ambiente', 0, None), moto=('efectos', 3.2, [[54, 1.6, -.4, -7], [55.4, .2, -.4, -3.2], [63, 0, -.4, -3.2]]), alvaro=('efectos', 3, [[56, 2.4, 1.6, -5], [56.5, .5, .4, -3]]), publico=('efectos', 0, None),
    mati=('efectos', 4, [[64.3, -5, 2, -9], [65, .5, .6, -4]]), letras=('efectos', 0, None), voz_mati=('voz', 4, [[0, 0, .8, -4]]), cristal=('efectos', 0, None),
    vuelo=('criatura', 14, [[73, -15, 2, -14], [74.375, -9, 3, -13], [77.125, 6, 3, -13], [78.5, 14, 2, -14], [80, 1.5, 3, -11]]), tierra=('efectos', 10, [[0, .6, -1, -10]]), valle=('ambiente', 0, None), grillo=('ambiente', 7, [[0, -5, -.6, -5]]), grupo=('voz', 6, [[0, 1.2, .2, -6]]), hombros=('criatura', 11, [[0, 1.5, 3.4, -10.5]]),
    calle=('criatura', 13, [[54, 0, 14, -90], [55, 1, 15, -64], [55.5, 1, 14, -40], [56, 0, 13, -20], [56.9, 0, 12, -5], [57.4, 0, 13, 4], [58, -1, 24, -10], [59, 0, 26, -14], [63, 1, 20, -18]]),
    rebobina=('efectos', 0, None), reloj=('ambiente', 3, [[0, 1.8, .6, -2.6]]), movil=('efectos', .6, [[0, 0, -.3, -.5]]), cartas=('efectos', 1.2, [[88.9, 0, -.2, -.6], [89.6, .1, 0, -1], [90.6, .9, .9, -3.2]]), torcida=('efectos', 1.6, [[90.35, 0, -.1, -.6], [90.65, .8, .5, -1.6], [91.2, 1.3, 8, -4]]),
    nave=('ambiente', 0, None), cinta=('efectos', 1.6, [[0, .5, -.1, -1.6]]), visera=('efectos', 1.4, [[91.6, -2.4, .7, -2.6], [92.8, -.1, .2, -1.4], [95.5, 1, .8, -2]]), lucas=('voz', 0, None),
    playa=('ambiente', 0, None), plancha=('ambiente', 1.8, [[0, .9, -.3, -1.8]]), cuchillo=('efectos', 1.8, [[96, .2, .1, -2], [98.5, .1, .1, -1.6]]), zoom=('efectos', 0, None))
# sitio: cuánto dura el eco, cuándo llega el primer rebote y cuánto brillo tiene; y desde cuándo estamos en él
ZONAS = dict(valle=(3.2, .08, .4), cueva=(2.6, .02, .3), salon=(.7, .008, .45), termas=(1.7, .03, .4), bloques=(.9, .03, .6), nether=(3.2, .03, .25), ciudad=(1.7, .02, .6), anime=(2.4, .02, .5), orbita=(.35, .004, .3), kebab=(.45, .005, .6))
def zonas(T): s = T['escenas']; return [(0, 'valle'), (s['ojo'], 'cueva'), (s['cascada'], 'valle'), (s['pueblo'], 'termas'), (s['cubos'], 'bloques'), (s['nether'], 'nether'), (s['ciervo'], 'bloques'), (s['alvaro'], 'ciudad'), (s['mati'], 'anime'), (s['juntan'], 'valle'), (s['boton'], 'salon'), (s['lucas'], 'orbita'), (s['jordi'], 'kebab')]
# silencio de verdad: alrededor de la gota que cae hecha un cubo, antes del «pum», cuando se corta la rave y un suspiro antes de que aterrice el dragón
def silencios(T): return [[T['calla'], T['gota']], [T['gota'] + .2, T['caen']], [T['aterriza_carta'] + .32, T['pum']], [T['corte_rave'] + .02, T['anime'] - .08], [T['aterriza'] - .13, T['aterriza']]]
EVENTOS, TOMAS = [], {}
def cinta(x, k): x = est(x); q = np.arange(0, len(x) - 1, k); return np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def E(fuente, nombre, x, t, nivel, golpe=0., vel=1., curva=None, eco=.3, ent=.002, sal=.05):
    if nombre not in TOMAS and x is None: x = oro(nombre[4:]) if nombre.startswith('oro-') else naipe(int(nombre[-1]))          # las notas y los naipes se hacen la primera vez que hacen falta
    if nombre not in TOMAS: x = bordes(sin_sub(est(x)), ent, min(sal, len(x) / SR / 2)); x = x if FUENTES[fuente][2] is None else mono(x); TOMAS[nombre] = x * db(-20 - momento(x))
    assert fuente in FUENTES, fuente; EVENTOS.append(dict(fuente=fuente, toma=nombre, t=float(t), nivel=float(nivel), golpe=float(golpe), vel=float(vel), curva=curva, eco=eco))
def trozo(k, a=0., d=None): x = toma(k)[n(a):]; return x[:n(d)] if d else x
def oro(k, seg=1.3, desafina=0.):
    """la nota de una carta: una campana pequeña con polvo encima"""
    f = 440 * 2 ** ((m(k) + 12 - 69 + desafina / 100) / 12); x = tt(seg); r = np.random.default_rng(m(k)); y = sum(a * np.sin(2 * np.pi * f * h * x + r.uniform(0, 6)) * np.exp(-x / u) for h, a, u in ((1, 1, .42), (1.003, .6, .4), (2.01, .4, .25), (3.02, .22, .14), (5.4, .16, .05)))
    polvo = np.zeros(len(x))
    for _ in range(16): i = n(r.uniform(.01, .5)); u = x[:len(x) - i]; polvo[i:] += np.sin(2 * np.pi * r.uniform(5200, 11000) * u) * np.exp(-u / .02) * r.uniform(.02, .10)
    return (y + polvo) * np.minimum(1, x / .001)
def naipe(sem=1): r = np.random.default_rng(sem); x = tt(.24); return pbanda(r.standard_normal(len(x)), 900, 7000) * (np.exp(-((x - .1) / .035) ** 2) + .5 * np.exp(-((x - .15) / .008) ** 2)) + pbanda(r.standard_normal(len(x)), 300, 900) * np.exp(-((x - .1) / .05) ** 2) * .6
def bloque(f=190, sem=1, seg=.22): r = np.random.default_rng(sem); x = tt(seg); return barrido(f * 1.7, f, seg, .012) * np.exp(-x / .035) + pbanda(r.standard_normal(len(x)), 500, 3200) * np.exp(-x / .018) * .9 + pa(r.standard_normal(len(x)), 400) * np.exp(-x / .04) * 1.2
def derrumbe(k, seg, sem=3):
    y = np.zeros(n(seg + .3)); r = np.random.default_rng(sem)
    for i, u in enumerate(np.sort(r.beta(1.3, 2, k)) * seg): b = bloque(r.uniform(95, 260), 50 + i) * r.uniform(.35, 1); j = n(u); y[j:j + len(b)] += b[:len(y) - j]
    return y
def cubica(x, paso=9, bits=14): x = est(x); i = (np.arange(len(x)) // paso) * paso; q = x[i] / np.abs(x).max(); return pa(np.round(q * bits) / bits, 9000)
def cric(seg, f=4300, sem=1):
    r = np.random.default_rng(sem); y = np.zeros(n(seg)); t = .05; x = tt(.016)
    while t < seg - .25:
        for k in range(3): i = n(t + k * .034); y[i:i + len(x)] += np.sin(2 * np.pi * f * x) * np.sin(np.pi * x / .016) ** 2 * (.7 + .3 * k)
        t += r.uniform(.42, .62)
    return y
def radio(x): x = np.tanh(pbanda(mono(x), 420, 2900, 3) * 6) * .5; r = np.random.default_rng(8); y = np.concatenate([np.zeros(n(.09)), x, np.zeros(n(.12))]); y += pbanda(r.standard_normal(len(y)), 900, 3200) * .012; b = np.sin(2 * np.pi * 2100 * tt(.05)) * .16; y[:len(b)] += b; y[-len(b):] += b * .8; return y
def deprisa(x, k): return Q.deprisa(mono(x), k)

def monta(T, FD):
    """FD: las fuentes sueltas del dragón y las pistas de su cascada, ya leídas (convocados.py)"""
    e, c = T['escenas'], T['cartas']; r = np.random.default_rng(62)
    # 1 · el valle, quieto: el agua a lo lejos, un pájaro y algo que se mueve detrás
    a, o, z = 0, e['ojo'], e['cascada']; E('cascada', 'agua-lejos', pa(FD['agua'], 2600), a, -27, curva=[[a, 0], [a + 1.6, 1], [o - .02, 1], [o + .02, 0]]); E('cascada', 'viento-valle', viento(5.2, 0, 3), a, -36, curva=[[a, 0], [a + 1, 1], [o, 1], [o + .05, 0]]); [E('cascada', 'pajaro', lejos(pajaro(1, 4)), t, g) for t, g in ((.9, -38), (3.5, -41))]
    E('letras_serias', 'hondo', pa(golpe(0, .1, 1.5, 81, 2.4), 260), T['letras'][0], -22, eco=.6, sal=1.); E('sombra', 'sombra', pa(lento(FD['rugido'], .42), 260), T['sombra'], -24, curva=[[T['sombra'], 0], [T['sombra'] + 1.1, 1], [o - .1, .2], [o, 0]], eco=.7)
    # el ojo: gotas en una cueva, la respiración y la chispa, que parece una brasa
    ch = T['chispa']; E('cascada', 'agua-tapada', pa(FD['agua'], 300), o, -33, curva=[[o, 0], [o + .3, 1], [ch - .3, .7], [ch + .4, .3], [z - .5, .3], [z - .01, 1], [z, 0]])
    for i, (t, v) in enumerate(((.45, 1.), (1.05, .8), (2.35, .92), (2.95, .7))): E('gotas', f'gota-{i + 1}', np.concatenate([np.pad(FD[f'gota{i + 1}'], ((0, n(.2)), (0, 0)))]), o + t, -27 - i, vel=v * .8, eco=.35)
    E('ojo', 'respira-dragon', pa(lento(trozo('bufido', 0, .8), .45), 900), o + .5, -30, curva=[[o + .5, 0], [o + 1.1, 1], [o + 2, 0]], eco=.6); u = tt(1.1); br = np.zeros(len(u))
    for _ in range(70): i = n(r.beta(3, 3) * 1.05); k = tt(.006); br[i:i + len(k)] += r.standard_normal(len(k[:len(br) - i])) * np.exp(-k[:len(br) - i] / .0012) * r.uniform(.2, 1)
    E('chispa', 'brasa', pb(br, 1800) + pbanda(r.standard_normal(len(u)), 1500, 6000) * np.exp(-((u - .55) / .2) ** 2) * .16, ch, -24, golpe=.55, eco=.35)
    E('ojo', 'parpado', pa(pbanda(r.standard_normal(n(.22)), 200, 2600) * np.sin(np.pi * tt(.22) / .22) ** 2 + goma(.22) * .25, 1800), T['parpado'], -25, golpe=.08, eco=.8); [E('ojo', 'latido', corazon(), T['parpado'] + .35 + i * .72, -22 + 2 * i, eco=.5) for i in range(3)]
    E('ojo', 'gruñe', pa(lento(FD['rugido2'], .5), 700), z - 1.15, -15, curva=[[z - 1.15, 0], [z - .5, .3], [z - .02, 1], [z, 0]], eco=.4, sal=.01); E('bestia', 'rugido-tapado', pa(lento(FD['rugido'], .7), 520), z, -15, golpe=.25, eco=.5, curva=[[z - .001, 0], [z, 1], [z + .7, 1], [z + 2.2, 0]])
    # la cascada: las pistas del plano del dragón, sin balón. En los últimos dos segundos, la chispa llega a la lente
    a, w = z, T['blanco']; sale = [[a, 1], [w, 1], [w + .16, .35], [e['mundo'] - .01, .3], [e['mundo'], 0]]
    for f, k in (('cascada', 'agua'), ('ojo', 'presencia'), ('estallido', 'estallido'), ('bestia', 'alas'), ('bestia', 'rugido'), ('bestia', 'paso')): x = FD['cascada-' + k]; E(f, 'cascada-' + k, x, a, momento(x), curva=sale if k == 'agua' else [[a, 1], [w - .06, 1], [w + .05, .3], [w + .5, .15]] if k in ('alas', 'paso') else None, eco=0, sal=.01)      # el último aletazo y el aire del dragón caen justo antes del blanco: la luz se los lleva
    E('chispa', 'brasa', None, w - .5, -21, golpe=.55); E('blanco', 'traga-luz', inverso(1.1, 6000), w - 1.1, -21, sal=.004); u = tt(2.4); pol = np.zeros((len(u), 2)); q = np.random.default_rng(20)
    for _ in range(140): i = n(q.uniform(0, 1.3) ** 1.5); k = u[:len(u) - i]; pol[i:] += paneo(np.sin(2 * np.pi * q.uniform(3800, 11000) * k) * np.exp(-k / q.uniform(.03, .2)) * q.uniform(.1, 1), q.uniform(-1, 1))
    E('blanco', 'polvo-de-luz', pol, w, -21, eco=.8, sal=.5); E('blanco', 'fogonazo', soplo(1.5, 900, 6500, .3), w, -25, golpe=.3, sal=.6)      # la luz se abre, no golpea
    # el mundo: nubes, desierto, sierra. Aire grande y el dragón de verdad
    a, d, s, z = e['mundo'], T['desierto'], T['sierra'], e['pueblo']; E('aire', 'aire-nubes', viento(3.3, 0, 5), a, -25, curva=[[a, 0], [a + .4, 1], [d, 1], [d + .05, 0]]); E('aire', 'aire-arena', viento(2.3, .5, 6) + pb(np.stack([r.standard_normal(n(2.3))] * 2, 1), 5000) * .02, d, -25, curva=[[d, 0], [d + .03, 1], [s, 1], [s + .04, 0]]); E('rio', 'rio', FD['agua2'][:n(2.4)], s, -29, curva=[[s, 0], [s + .05, 1], [z, 1], [z + .06, 0]])
    E('letras_serias', 'hondo', None, T['letras'][1], -17, eco=.6); [E('letras_serias', 'golpazo', golpe(0, .25, 1.6, 82, 2.4), t, -14, eco=.5, sal=.9) for t in (d, s)]
    for t, k, g in ((21.75, 1, -19), (23.2, 2, -17), (24.75, 3, -19), (26.95, 4, -17)): E('lejos', f'aletazo-{k}', FD[f'ala{k}'], t, g, golpe=.4, eco=.5)
    E('lejos', 'dragon-pasa', FD['paso_golpe'], d + 1.05, -16, golpe=1.2, eco=.5, sal=.4); E('lejos', 'dragon-pasa', None, s + 1.1, -17, golpe=1.2, vel=1.12, eco=.5)
    # 2 · el pueblo. El dragón baja entre farolillos, pasa por encima y mete las garras en el agua
    a, z, p, w = e['pueblo'], T['calla'], T['pasa'], T['agua']; E('pueblo', 'pueblo', FD['pueblo'][:n(7.4)], a, -29, curva=[[a, 0], [a + .4, 1], [w, .8], [w + .3, .5], [z, .5], [z + .01, 0]])
    for t, k, g in ((a + .3, 1, -26), (a + 2.7, 2, -17), (a + 5.03, 3, -16)): E('baja', f'aletazo-{k}', None, t, g, golpe=.4, eco=.5)
    E('baja', 'dragon-pasa', None, p, -12.5, golpe=1.2, eco=.6); E('farolillos', 'farolillos', FD['farolillos'], p + .12, -20, golpe=.93, eco=.4); E('baja', 'ronca', lento(FD['rugido'], 1.5), p + .3, -21, golpe=.15, eco=.6, sal=.3)
    E('cafe', 'plop', est(plop()), T['cafe'], -33, golpe=.05); E('cafe', 'oro-D5', oro('D5'), T['cafe'] + .03, -33, eco=.9, sal=.5)      # lejísimos: quien lo oiga, lo oye
    E('estanque', 'zambullida', FD['zambullida'], w, -11, eco=.5); [E('estanque', f'gota-{i % 4 + 1}', None, w + .45 + i * .09, -26 + (i % 3), vel=1.3 + .1 * (i % 5), eco=.8) for i in range(9)]
    q = T['alex_sale']; E('termas', 'termas', trozo('termas', 1, 2), q, -28, curva=[[q, 0], [q + .1, 1], [z, 1], [z + .01, 0]], sal=.01); E('gato', 'gato', trozo('gato', 3.6, 1.2), q, -31, ent=.1); E('portatil', 'teclas', trozo('teclas', .1, .75), q + .06, -24, eco=.3)
    # la gota. Todo se calla, cae una sola gota y suena a bloque; un respiro, y detrás caen todas
    u = tt(.17); f = np.repeat(np.linspace(1250, 420, 7), -(-len(u) // 7))[:len(u)]; gota = signal.square(2 * np.pi * np.cumsum(f) / SR) * np.exp(-u / .035) * .35 + bloque(300, 77, .17) * 1.1; E('gota', 'gota-cubo', gota, T['gota'], -14.5, eco=0, sal=.03)
    L = e['cubos'] - T['caen']; q = np.random.default_rng(35); y = np.zeros((n(L + 1.1), 2)); ts = np.concatenate([[0, .045, .1], L * q.beta(1.6, 1.0, 74), L + q.exponential(.22, 26)])
    for i, t in enumerate(ts):
        if t < L + .8: v = q.uniform(.6, 1.9); g = np.interp(np.arange(0, len(gota) - 1, v), np.arange(len(gota)), gota); S.mete(y, paneo(g, q.uniform(-.9, .9)), t, q.uniform(.25, 1) * (.6 + .5 * min(1, t / L)))
    S.mete(y, est(derrumbe(34, L, 36)) * .8, 0); E('gota', 'gotas-cubo', y, T['caen'], -12.5, eco=0, sal=.3)
    # 3 a · sale del agua, se mira la garra y no entiende nada
    a, g, x, d, z = e['cubos'], T['garra'], T['pixel'], T['duda'], e['vuelo']; E('bloques', 'bloques', FD['cubos'], a, -34, curva=[[a, 0], [a + .3, 1], [e['nether'] - .01, 1], [e['nether'], 0]]); E('poza', 'salida-agua', FD['salida'], a + .02, -14, golpe=.35, eco=.5, sal=.5)
    E('confuso', 'jadea', lento(FD['rugido'], 1.9), a + .2, -18, golpe=.1, eco=.5, sal=.3); E('confuso', 'aletazo-4', None, a + .75, -17, golpe=.4, eco=.5)
    E('garra', 'garra-real', FD['garra1'], g, -16, golpe=.012, eco=.4); pix = np.zeros(n(.42)); [pix.__setitem__(slice(n(i * .05), n(i * .05) + n(.045)), signal.square(2 * np.pi * (330 * 2 ** (i * 5 / 12 % 2)) * tt(.045)) * .3 + bloque(170 + 30 * i, 60 + i, .05)[:n(.045)]) for i in range(8)]; E('garra', 'se-pixela', pix, x, -16, eco=.3); E('garra', 'garra-cubo', FD['garra2'], x + .06, -17, golpe=.012, eco=.4)
    u = tt(.38); f = 105 * (1 + .75 * np.clip((u - .14) / .2, 0, 1) ** 1.4); eh = pa(signal.sawtooth(2 * np.pi * np.cumsum(f * (1 + .05 * np.sin(2 * np.pi * 27 * u))) / SR), 900) * np.interp(u, [0, .03, .12, .15, .19, .32, .38], [0, 1, .8, .1, 1, .9, 0]) + mono(cubica(trozo('bufido', 0, .38), 12, 10))[:len(u)] * np.exp(-u / .12) * .5; E('confuso', 'eh', eh, d + .05, -14, eco=.4)      # «¿eh?», en dragón
    # 3 b · sobre vuestras construcciones, ya con alas de cubos
    a, z = e['vuelo'], e['nether']; E('viento', 'viento', soplo(6.2, 500, 900, .5) + pbanda(r.standard_normal(n(6.2)), 250, 1500) * .22, a, -27, curva=[[a, .2], [a + .5, 1], [z - .01, 1], [z, 0]], ent=.05)
    for i, t in enumerate([a] + T['saltos']): E('carta', f'pasa{i % 2 + 1}', soplo(.7, (450, 700)[i % 2], (4200, 3000)[i % 2], .55), t, -19.5, golpe=.38)
    for t, g in ((a + .15, -20), (a + 1.03, -17), (a + 2.1, -17), (a + 3.05, -19), (a + 4.03, -18)): E('vuela', 'ala-cubos', cubica(cinta(FD['aletazo'], .85), 22, 7), t, g, golpe=.36, eco=.5)
    E('pol', 'bloque', bloque(210, 2), T['bloque'], -16); E('pol', 'oro-A4', oro('A4'), T['bloque'] + .12, -19, eco=.6, sal=.5)
    # la cara gigante en el cielo: latigazo arriba, nada, latigazo abajo y a otra cosa
    c0, c1, c2, c3 = (T[k] for k in ('cielo', 'cara', 'vuelve', 'sigue')); E('cielo', 'latigo-sube', soplo(.34, 500, 6500, .8), c0 - .02, -15); E('cielo', 'latigo-baja', soplo(.3, 6500, 450, .3), c2 - .04, -15); x = tt(.5); E('cielo', 'boing', np.sin(2 * np.pi * np.cumsum(150 + 70 * np.exp(-x / .12) * np.sin(2 * np.pi * 17 * x)) / SR * 2) * np.exp(-x / .16), c1, -21, sal=.1)
    # 3 b · el pasillo
    a, z = e['nether'], e['ciervo']; bur = pa(r.standard_normal(n(z - a)), 170) * 1.6
    for _ in range(13): f = r.uniform(90, 230); u = tt(.13); i = n(r.uniform(0, z - a - .15)); bur[i:i + len(u)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * u / .13)) / SR) * np.exp(-((u - .06) / .03) ** 2) * r.uniform(.4, 1)
    E('lava', 'lava', bur, a, -26, sal=.004)
    for i, t in enumerate(T['picos']): E('pico', f'pico{i % 3 + 1}', np.pad(tin(1500 + 170 * (i % 3), .2, 1.) * .5, (0, n(.02))) + bloque((150, 170, 135)[i % 3], 30 + i % 3), t, -15.5, eco=.7)
    for i, t in enumerate(T['mordiscos']): E('ana', f'crunch{i + 1}', trozo('mordisco', (.27, .97)[i], .34), t, -18, eco=.5)
    t, k = T['morro'], T['ruge']; E('morro', 'morro-gruñe', pa(lento(FD['rugido2'], .7), 1200), t, -18, curva=[[t, 0], [t + .25, .8], [k, 1], [k + .15, 0]], eco=.7); E('morro', 'morro-roza', pa(derrumbe(16, .9, 47), 1500), t + .35, -21, eco=.6); E('morro', 'morro-ruge', FD['rugido'], k, -10.5, golpe=.2, vel=1.15, eco=.8, curva=[[k - .3, 0], [k, 1], [z - .004, 1], [z, 0]])      # y a la casa, en seco
    # 3 c · el ciervo que se hincha
    a, z = e['ciervo'], e['alvaro']; hasta = T['aterriza_carta']; E('viento', 'pradera', trozo('prado', .5, 6.5), a, -31, curva=[[a, 1], [hasta - .01, 1], [hasta + .02, 0], [T['pum'] + .5, 0], [z - .4, .8], [z, 0]])
    for i, t in enumerate(T['galletas']): E('ana', f'crunch{i % 2 + 1}', None, t - .06, -19, vel=1.1 + .08 * i); E('ciervo', f'hincha{i + 1}', goma(.42) if i < 2 else goma(.8), t + .1, -20 + i, vel=1.25 - .18 * i); E('ciervo', 'plop', None, t + .5, -22 + i, vel=.75 - .12 * i, golpe=.05)
    E('carta', 'baja', silbido(.75, 2100, 900) * .6, hasta - .78, -25, sal=.01); E('ciervo', 'posa', tin(2350, .45, .7), hasta, -19, eco=.1); E('carta', 'oro-D5', None, hasta + .01, -24, eco=0); E('carta', 'oro-F5', None, hasta + .09, -24, eco=0)
    p = T['pum']; E('pum', 'pum', golpe(0, .9, 1.6, 64, 2.2), p, -9, sal=1.); E('pum', 'petardo', trozo('petardo1', .0, 1.6), p, -14, golpe=ataque(trozo('petardo1', .0, 1.6))); E('pum', 'confeti', trozo('confeti', .08, 1.2), p, -15, golpe=.02); E('pum', 'cascotes', derrumbe(42, 1.1, 7), p + .12, -18)
    for i, (f0, q) in enumerate(((560, 1.), (760, 1.15), (430, .95))): E(f'vuela{i + 1}', f'silba{i + 1}', silbido(1.15, f0, f0 * 3.1) * np.linspace(1, .15, n(1.15)), p + .06 + .07 * i, -20, sal=.2)
    t = T['puerta']; x = tt(.42); chirr = pbanda(signal.sawtooth(2 * np.pi * np.cumsum(190 + 260 * (x / .42) ** 2 + 40 * np.sin(2 * np.pi * 11 * x)) / SR), 700, 3200) * np.sin(np.pi * x / .42); E('puerta', 'chirrido', chirr, t - .44, -27); E('puerta', 'puerta', pa(est(bloque(120, 41, .4)), 1800) + bloque(230, 42, .4)[:, None], t, -15, eco=.6); E('onda', 'onda', soplo(1.1, 180, 3800, .5), z, -16, golpe=.55, sal=.3)
    # 4 · Álvaro
    a, d, v, z = e['alvaro'], T['dedos'], T['rave'], T['corte_rave']; E('lluvia', 'lluvia', trozo('lluvia', 2, 9), a - .1, -25, curva=[[a - .1, 0], [a + .1, 1], [d, 1], [d + .1, .25], [v - .02, .2], [v, .5], [z - .003, .4], [z, 0]])
    E('moto', 'moto', trozo('moto', 1.2, 8.8), a - .1, -18, curva=[[a - .1, .2], [a + 1.2, 1], [d, .8], [d + .15, .12], [v, .12], [v + .1, .4], [z - .003, .4], [z, 0]], ent=.05)
    t = T['coge']; E('alvaro', 'llega', soplo(.6, 3800, 700, .85), t, -20, golpe=.5); E('alvaro', 'atrapa', naipe(5) + np.pad(bloque(420, 6, .1), (n(.09), n(.24) - n(.09) - n(.1))) * .7, t, -15.5, golpe=.1); E('alvaro', 'oro-E5', None, t + .02, -16.5, eco=.6)
    E('alvaro', 'dedos', tin(1250, .9, .9) + pa(golpe(0, .1, .5, 65, .9), 300)[:, 0] * .5, d, -17, eco=.8, sal=.3); E('publico', 'traga', inverso(v - d - .06, 700), d + .05, -17, sal=.004); E('publico', 'estalla', golpe(0, .8, 1.5, 44, 2.), v, -12, sal=.8); E('publico', 'publico', trozo('publico_rave', .3, 4.55), v + .05, -20, ent=.1, sal=.004)
    # el dragón, por encima de la moto: cuero y aire hasta la rave; de neón desde ahí
    p, s_ = T['dragon_calle'], T['dragon_sube']; [E('calle', f'aletazo-{k}', None, t, g, golpe=.4, eco=.6) for t, k, g in ((a + 1.03, 1, -20), (a + 2.35, 2, -17))]; E('calle', 'dragon-pasa', None, p, -14, golpe=1.2, vel=1.1, eco=.6); E('calle', 'aletazo-4', None, s_, -15, golpe=.4, eco=.6)
    al = est(FD['aletazo']); u = np.arange(len(al)) / SR; q = np.convolve(np.abs(mono(al)), np.ones(n(.015)) / n(.015), 'same')[:len(al)]; q /= q.max(); neon = pa(signal.sawtooth(2 * np.pi * np.cumsum(70 + 190 * q) / SR) * q, 3200) + mono(al) * .2; [E('calle', 'ala-neon', neon, v + i * 4 * 60 / 144, -17, golpe=.36, eco=.6) for i in range(1, 3)]
    # la moto despega al cambiar la calle y cae sobre un bombo
    t = T['cae']; E('moto', 'despega', trozo('moto', 6., 1.1), v + .05, -17, vel=1.3, sal=.35); E('moto', 'cae', golpe(0, .35, 1.3, 71, .9), t, -13, eco=.6, sal=.3); E('moto', 'muelle', bloque(150, 46, .3) + tin(900, .3, .5) * .35, t, -16, eco=.5); E('moto', 'chirria', trozo('derrape', .1, .7), t + .06, -23, sal=.3)
    # 5 · Mati
    a, k, s, l, z = T['anime'], T['careta'], T['stand'], T['tarde'], T['rompe']; E('letras', 'anime', soplo(.6, 5500, 300, .1), a - .05, -24, sal=.2); t = T['caza']; E('mati', 'llega', None, t, -20, golpe=.5, vel=1.2); E('mati', 'caza', naipe(7) + np.pad(tin(3100, .14, 1.) * .4, (n(.1), 0))[:n(.24)], t, -14, golpe=.1); E('mati', 'oro-A5', None, t + .02, -16.5, eco=.6)
    for i, q in enumerate((t, k, s)): E('letras', f'letra{i + 1}', Q.metal((196, 165, 110)[i]), q + (.5, .6, .0)[i], -20, sal=.4)
    E('mati', 'mano', inverso(.42, 900), k - .44, -20, sal=.004); E('mati', 'careta', crac(), k, -11, sal=.2); E('letras', 'poder', golpe(0, .9, 1.6, 37, 1.6), k, -12, sal=.8); E('letras', 'aura', Q.aura(1.2), s - 1.0, -19, ent=.05); E('letras', 'stand', golpe(0, .7, 1.5, 34, 2.), s, -11, sal=.8)
    voz = trozo('voz_llegais', .45); voz = np.concatenate([bordes(voz[:n(.93)], .003, .05), bordes(voz[n(1.18):], .003, .1)]); voz = deprisa(voz, 1.12);
    E('voz_mati', 'voz-llegais', pb(voz, 70), l + .02, -12, eco=.9, sal=.1); E('cristal', 'rasga', soplo(.2, 2500, 7000, .8), z - .17, -21, sal=.01); E('cristal', 'cristal', trozo('cristal', .19, 1.6), z, -12, sal=.6); E('cristal', 'crac', crac(), z, -15); [E('cristal', f'esquirla{i + 1}', tin(q, .5, .3), z + .12 + .09 * i, -27, eco=.7) for i, q in enumerate((3350, 4460, 5270, 3950))]
    # 6 · el dragón, cada vez de una cosa
    al = FD['aletazo']; F = T['franjas']; b = (T['funde'] - F[0]) / 4; ne = est(al); tinta = pb(ne, 900) + soplo(len(ne) / SR, 1200, 7000, .4)[:len(ne), None] * .8
    for i, (nom, x) in enumerate((('ala', al), ('ala-cubos', cubica(cinta(al, .85), 22, 7)), ('ala-neon', neon), ('ala-tinta', tinta))):
        for j in (.14, .64): E('vuelo', nom, x, F[i] + b * j, -14.5, golpe=.36, eco=.5)
        if i: E('vuelo', 'raya' + str(i), tin(1760 * (1, 1.335, 1.5)[i - 1], .8, .3) + np.pad(soplo(.5, 900, 5000, .5), (0, n(.8) - n(.5))) * .7, F[i], -20, eco=.6, sal=.3)
    E('vuelo', 'rugido', FD['rugido'], T['funde'] + .02, -12.5, golpe=.3, vel=2.6, eco=.9, sal=.3)
    # 7 · todos
    a, z = T['aterriza'], e['boton']; E('tierra', 'aterriza', trozo('aterriza', .1), a, -9.5, golpe=.12, eco=.6, sal=.8); E('tierra', 'planta', golpe(0, .3, 1.6, 67, 1.8), a, -13, sal=.7); E('valle', 'cascada', FD['agua'][:n(7.6)], T['funde'], -31, curva=[[T['funde'], 0], [a, .6], [a + 1.5, 1], [T['titulo'] - .1, 1], [T['titulo'] + .1, .6], [z - .01, .6], [z, 0]])
    v = T['paraque']; E('grupo', 'voz-paraque', pb(trozo('voz_paraque', .1), 90), v, -15.5, eco=.35); E('grillo', 'grillo', cric(3.2), v - .9, -30, eco=.4)
    h = T['hombros'] + .28; E('hombros', 'cuero', pa(goma(.5), 900), h - .02, -24); E('hombros', 'escamas', derrumbe(9, .3, 12) * .4, h, -28); E('hombros', 'resopla', trozo('bufido', .0, .8), h + .12, -21, eco=.5, vel=.8, sal=.02); E('tierra', 'titulo', golpe(0, .7, 1.6, 68, 2.), T['titulo'], -11.5, sal=.8)
    # 8 · diez minutos antes: la película entera marcha atrás, un clac, y un salón
    E('rebobina', 'rebobina', FD['rebobina'], T['rebobina'], -14, eco=0, sal=.01); E('rebobina', 'clac', bloque(240, 87, .16) + tin(1900, .16, .8) * .2, T['clac'], -18, eco=.5)
    reloj = np.zeros(n(2.)); [reloj.__setitem__(slice(n(t), n(t) + n(.05)), pbanda(r.standard_normal(n(.05)), 1800, 5200) * np.exp(-tt(.05) / .004) * g) for t, g in ((0, 1.), (.5, .7), (1., .95), (1.5, .72))]; E('reloj', 'reloj', reloj, T['clac'] + .15, -34, eco=.5); E('reloj', 'reloj', None, T['clac'] + 2.15, -40, eco=.5)
    x = tt(.1); E('movil', 'boton', barrido(900, 240, .1, .008) * np.exp(-x / .012) + pb(r.standard_normal(len(x)), 2500) * np.exp(-x / .003) * .5, T['pulsa'], -19); E('movil', 'brota', golpe(0, .15, .9, 61, 1.6), T['pulsa'] + .02, -23, sal=.8); E('movil', 'crece', inverso(c[0] - T['pulsa'] - .02, 2500), T['pulsa'] + .02, -27, sal=.01)
    for i, (t, k) in enumerate(zip(c, SEIS)): E('cartas', f'naipe{i % 3 + 1}', naipe(i % 3 + 1), t, -20, golpe=.1); E('cartas', 'oro-' + k, oro(k), t + .02, -18, eco=.6, sal=.5)
    E('cartas', 'bandada', soplo(1.3, 500, 4200, .7), c[-1] - .55, -25, sal=.2)
    # la séptima sale torcida: su nota va 60 centésimas baja, se da con el marco y se escapa silbando
    t = T['torcida']; E('torcida', 'naipe2', naipe(2), t, -19, golpe=.1, vel=.8); E('torcida', 'oro-torcida', oro(SEPTIMA, 1.5, -60) * (1 + .5 * np.sin(2 * np.pi * 9 * tt(1.5))), t + .02, -18, eco=.6, sal=.5); E('torcida', 'marco', bloque(330, 4) + tin(700, .22, .5) * .3, T['marco'], -17); E('torcida', 'sube', silbido(.6, 620, 2500) * np.linspace(1, .25, n(.6)), T['marco'] + .02, -25, sal=.2)
    # 9 · Lucas
    a, z = e['lucas'], T['negro']; N = n(z - a); x = np.arange(N) / SR; zum = sum(np.sin(2 * np.pi * f * x + i) * g for i, (f, g) in enumerate(((55, 1), (110.4, .5), (165, .25), (331, .06)))) + pbanda(r.standard_normal(N), 200, 900) * .10; E('nave', 'nave', zum, a, -33, curva=[[a, 0], [a + .3, 1], [z - .003, 1], [z, 0]], sal=.004)
    E('nave', 'respira', pbanda(trozo('respiracion', .15, 3.6), 250, 3200), a + .15, -31, curva=[[a, 1], [T['voytarde'] - .1, 1], [T['voytarde'], 0]]); E('cinta', 'cinta', trozo('cinta', 1.9, 1.75), T['cinta'] - .45, -20, eco=.6)
    t = T['visera']; E('visera', 'visera', tin(1050, .4, .5) * .7 + pbanda(np.pad(bloque(520, 8), (0, n(.4) - n(.22))), 200, 5000), t, -15, eco=.7); E('visera', 'oro-torcida', None, t + .03, -18, eco=.6, vel=2 ** (60 / 1200)); E('lucas', 'voz-voytarde', radio(deprisa(trozo('voz_voytarde', .08), 1.05)), T['voytarde'], -16, eco=0)
    # 10 · el kebab de Mallorca, después del final: plancha, playa y el cuchillo que no para. Sin música y cortado en seco
    a, z = T['escenas']['jordi'], T['dur']; N = n(z - a); seco = [[a, 1], [z - .012, 1], [z - .004, 0]]; r = np.random.default_rng(9); fr = pbanda(r.standard_normal(N), 2200, 9000) * (.5 + .5 * np.abs(pa(r.standard_normal(N), 9) / .02).clip(0, 1.4)); gr = np.zeros(N)
    for t in r.uniform(0, z - a - .03, 150): i = n(t); u = tt(.012); gr[i:i + len(u)] += r.standard_normal(len(u)) * np.exp(-u / .0025) * r.uniform(.5, 3)
    E('plancha', 'plancha', fr * .5 + pb(gr, 900), a, -24, curva=seco, eco=.3, sal=.004); E('playa', 'playa', trozo('playa', 1., 2.5), a, -31, curva=seco, ent=.01, sal=.004); E('playa', 'gaviota', gaviota(2, 2), a + .28, -31, curva=seco)
    for i, t in enumerate(T['corta']): u = tt(.19); E('cuchillo', f'corta{i % 2 + 1}', pbanda(r.standard_normal(len(u)), 2600 + 500 * (i % 2), 9000) * np.sin(np.pi * u / .19) ** 1.5 + tin(2900 + 260 * (i % 2), .19, .3) * .25, t, -19, golpe=.06, eco=.4)
    t = T['zoom']; E('zoom', 'zoom', silbido(T['aparta'] - t - .12, 420, 1500), t, -20, sal=.03); t = T['aparta']; E('cuchillo', 'tuesta', tin(3300, .3, .8) * .6 + np.pad(naipe(3), (0, n(.3) - n(.24))), t, -14.5, golpe=.02, eco=.4)
    E('cuchillo', 'oro-tostada', pa(oro('D5', .5, -130) * np.exp(-tt(.5) / .09), 1500), t + .02, -20, eco=.3); E('cuchillo', 'cae', pa(bloque(170, 12), 2600), t + .3, -23, eco=.4)
def ataque(x, um=.3): q = np.abs(mono(x)); return np.argmax(q > q.max() * um) / SR
