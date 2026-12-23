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
from partitura import SEIS, SEPTIMA, lata

# fuente: grupo, metros a los que suena a su nivel, camino [t, x, y, z]…  Sin camino: plana, llena todo
FUENTES = dict(
    cascada=('ambiente', 0, None), sombra=('criatura', 90, [[0, -8, 6, -90], [2.6, -8, 6, -90], [4.6, 10, 6, -90]]), ojo=('criatura', 0, None), gotas=('efectos', 1.5, [[5, -1.1, .4, -1.2], [6, 1.2, .2, -1], [7, -.8, .5, -1.6], [8, .9, .3, -1.2]]), chispa=('efectos', 1.6, [[6, -4, .8, -2], [6.5, -.3, .2, -1.6], [7.2, 4, 1.2, -3]]),
    estallido=('efectos', 0, None), bestia=('criatura', 0, None), letras_serias=('efectos', 0, None), blanco=('efectos', 0, None),
    aire=('ambiente', 0, None), rio=('ambiente', 0, None), lejos=('criatura', 26, [[21, -14, 4, -34], [24, 12, 2, -26], [24.01, 30, 8, -30], [26, -24, 6, -26], [26.01, -20, 8, -36], [28, 18, 2, -24]]),
    pueblo=('ambiente', 0, None), farolillos=('efectos', 8, [[0, -3, 3, -7.5]]), baja=('criatura', 7, [[28, 0, 24, -57], [30, 0, 16, -29], [31, 0, 9, -15], [32, 0, 5.5, -2], [32.6, 0, 5, -9], [33.4, 0, 1, -12.5]]), estanque=('efectos', 13, [[0, 0, -1, -13]]), termas=('ambiente', 0, None), gato=('ambiente', 2.4, [[0, -1.6, 0, -1.8]]), cafe=('efectos', 2.4, [[0, 1.4, 0, -2.4]]), portatil=('efectos', 2.4, [[0, .4, 0, -2.4]]), gota=('efectos', 0, None),
    bloques=('ambiente', 0, None), poza=('efectos', 28, [[0, 0, -1, -28]]), garra=('criatura', 7, [[0, 0, 0, -7]]), confuso=('criatura', 12, [[0, 1, 4, -12]]), vuela=('criatura', 45, [[42, 62, 10, -60], [43, 19, 10, -65], [43.9, -22, 3, -50], [44, -35, -2, -34], [46.2, 5, 1, -34], [46.85, 26, 11, -51], [46.9, 28, 11, -50], [47.5, 20, 14, -55], [48.2, -14, 8, -58], [49.5, -30, 8, -58]]),
    viento=('ambiente', 0, None), soplos=('efectos', 2, [[42, 0, .6, -2.4], [43, -.8, .4, -2], [44, .9, .5, -2], [44.2, -.7, .4, -2.6], [46.9, -.9, .5, -2], [48, .9, .7, -2], [49.5, 0, .9, -3], [57.2, -2.5, 4, -6], [58, 0, 1.6, -4], [59.1, 0, 4, -6], [59.9, 0, .2, -1]]), pol=('efectos', 6, [[0, 1.6, 0, -6]]),
    cielo=('efectos', 0, None), morro=('criatura', 60, [[52.1, 0, -1, -88], [52.7, 0, -2, -61], [53.1, 0, -2, -45], [54, 0, -2, -40]]),
    lava=('ambiente', 0, None), pico=('efectos', 4, [[0, .2, 1, -4]]), ana=('efectos', 2.4, [[49.5, 1.1, .6, -2], [53.9, 1.1, .6, -2], [54, -1.4, .6, -3.6]]), ciervo=('efectos', 4, [[0, 0, .8, -4]]), pum=('efectos', 0, None), vuela1=('efectos', 6, [[58.5, -.8, 1, -4], [60, -9, 16, -14]]), vuela2=('efectos', 6, [[58.5, .3, 1, -4], [60, 1, 22, -10]]), vuela3=('efectos', 6, [[58.5, 1, 1, -4], [60, 10, 14, -14]]),
    lluvia=('ambiente', 0, None), moto=('efectos', 3.2, [[60, 1.6, -.4, -7], [61.4, .2, -.4, -3.2], [70, 0, -.4, -3.2]]), alvaro=('efectos', 3, [[62, 2.4, 1.6, -5], [62.5, .5, .4, -3]]), publico=('efectos', 0, None),
    mati=('efectos', 4, [[71.3, -5, 2, -9], [72, .5, .6, -4]]), letras=('efectos', 0, None), voz_mati=('voz', 4, [[0, 0, .8, -4]]), cristal=('efectos', 0, None),
    vuelo=('criatura', 14, [[90, -15, 2, -14], [91.375, -9, 3, -13], [94.125, 6, 3, -13], [95.5, 14, 2, -14], [97, 1.5, 3, -11]]), tierra=('efectos', 10, [[0, .6, -1, -10]]), valle=('ambiente', 0, None), grillo=('ambiente', 7, [[0, -5, -.6, -5]]), hombros=('criatura', 11, [[0, 1.5, 3.4, -10.5]]),
    calle=('criatura', 13, [[60, 0, 14, -90], [61, 1, 15, -64], [61.5, 1, 14, -40], [62, 0, 13, -20], [63.9, 0, 12, -5], [64.4, 0, 13, 4], [65, -1, 24, -10], [66, 0, 26, -14], [70, 1, 20, -18]]),
    nave=('ambiente', 0, None), cinta=('efectos', 1.6, [[0, .5, -.1, -1.6]]),
    membrana=('criatura', 5, [[23.5, 5, 3, -5], [24, 0, 1, -2.5], [24.5, -7, -1, -4]]), taza=('efectos', 1.4, [[34, .2, 2, -1.6], [34.6, .3, -.3, -1.1]]), mira=('criatura', 30, [[36.2, -12, 40, -50], [37.8, 4, 30, -12]]), monta=('criatura', 8, [[45.8, 6, 4, -14], [46.6, -7, 3, -6]]), cutre=('efectos', 0, None), choca=('efectos', 0, None),
    # las transiciones: lo que hace la cámara al pasar de un mundo a otro
    paso=('efectos', 0, None), encima=('criatura', 14, [[20.2, 1, 12, -26], [20.75, 0, 9, -2], [21.3, -1, 12, 24]]), arena=('efectos', 4, [[25.55, 8, 0, -3], [26.35, -8, .4, -3]]), roca=('efectos', 30, [[0, -14, 8, -34]]), latigazo=('efectos', 4, [[27.6, -7, 0, -3], [28, 0, 0, -3], [28.4, 7, 0, -3]]), lente=('efectos', 0, None), faro=('efectos', 0, None),
    pluma=('tinta', 1.4, [[69.7, -.7, .4, -1.2], [70, .6, -.2, -1.2]]), pagina=('tinta', 1.6, [[70.1, 1.8, 0, -1.4], [70.5, -1.8, 0, -1.4]]), caida=('efectos', 0, None), clava=('efectos', 1.8, [[0, .2, .1, -1.8]]), chicharra=('ambiente', 7, [[0, 5, 2, -6]]),
    playa=('ambiente', 0, None), plancha=('ambiente', 1.8, [[0, .9, -.3, -1.8]]), cuchillo=('efectos', 1.8, [[85, .2, .1, -2], [90, .1, .1, -1.6]]),
    # la Arenita: el sello de cada sí, el móvil que vibra entre la cebolla y el dragón que se lleva el puesto entero
    marcador=('efectos', 0, None), escribe=('efectos', 9, [[24.3, -9, -1, -9], [25.9, 9, -1, -9]]), cebolla=('efectos', 1.3, [[0, -.5, -.3, -1.2]]), detras=('criatura', 5, [[104.9, 2, 2, 6], [106.4, 1.2, 1.6, 3.4], [108, .5, 1.4, 2.6]]), puesto=('efectos', 0, None), apaga=('efectos', 0, None), parpado=('criatura', 0, None))
# sitio: cuánto dura el eco, cuándo llega el primer rebote y cuánto brillo tiene; y desde cuándo estamos en él
ZONAS = dict(valle=(3.2, .08, .4), cueva=(2.6, .02, .3), salon=(.7, .008, .45), termas=(1.7, .03, .4), bloques=(.9, .03, .6), nether=(3.2, .03, .25), ciudad=(1.7, .02, .6), anime=(2.4, .02, .5), orbita=(.35, .004, .3), kebab=(.45, .005, .6))
def zonas(T): s = T['escenas']; return [(0, 'valle'), (s['ojo'], 'cueva'), (s['cascada'], 'valle'), (s['pueblo'], 'termas'), (s['cubos'], 'bloques'), (s['nether'], 'nether'), (s['ciervo'], 'bloques'), (s['alvaro'], 'ciudad'), (s['mati'], 'anime'), (s['lucas'], 'orbita'), (s['jordi'], 'kebab'), (s['juntan'], 'valle'), (s['contodo'], 'kebab'), (s['ocho'], 'valle'), (s['fin'], 'salon'), (s['continuara'], 'cueva')]
# silencio de verdad: alrededor de la gota que cae hecha un cubo, antes del «pum», cuando se corta la rave (ahí solo se oye el grupo «tinta»: la plumilla y la página), al llegar al espacio, un suspiro antes de que se pose el dragón y de que caiga el puesto, y desde que se apaga todo hasta el ojo
def silencios(T): return [[T['calla'], T['gota']], [T['gota'] + .2, T['caen']], [T['ultima'] + .32, T['pum']], [T['corte_rave'] + .02, T['anime'] - .08], [T['sin_aire'], T['sin_aire'] + .2], [T['aterriza'] - .13, T['aterriza']], [T['escenas']['ocho'] - .15, T['escenas']['ocho']], [T['apaga'] + .3, T['escenas']['continuara']]]
EVENTOS, TOMAS = [], {}
def cinta(x, k): x = est(x); q = np.arange(0, len(x) - 1, k); return np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def E(fuente, nombre, x, t, nivel, golpe=0., vel=1., curva=None, eco=.3, ent=.002, sal=.05):
    if nombre not in TOMAS and x is None: x = oro(nombre[4:]) if nombre.startswith('oro-') else naipe(int(nombre[-1]))          # las notas y los naipes se hacen la primera vez que hacen falta
    if nombre not in TOMAS: x = bordes(sin_sub(est(x)), ent, min(sal, len(x) / SR / 2)); x = x if FUENTES[fuente][2] is None else mono(x); TOMAS[nombre] = x * db(-20 - momento(x))
    assert fuente in FUENTES, fuente; EVENTOS.append(dict(fuente=fuente, toma=nombre, t=float(t), nivel=float(nivel), golpe=float(golpe), vel=float(vel), curva=curva, eco=eco))
def largo(x, seg, cose=.4):
    """una toma de ambiente que se queda corta, cosida consigo misma"""
    x = est(x); c = n(cose); y = x; k = np.linspace(0, 1, c)[:, None] ** .5
    while len(y) < n(seg): y = np.concatenate([y[:-c], y[-c:] * k[::-1] + x[:c] * k, x[c:]])
    return y[:n(seg)]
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
def arenilla(seg, sem=1):
    """un puñado de arena que cae: granos sueltos sobre un siseo"""
    r = np.random.default_rng(sem); x = tt(seg); e = np.interp(x, [0, seg * .12, seg * .5, seg], [0, 1, .5, 0]); y = pbanda(r.standard_normal(len(x)), 2400, 9000) * e * .5; k = tt(.006)
    for t in seg * r.beta(1.4, 2.2, int(260 * seg)): i = n(min(t, seg - .01)); y[i:i + len(k)] += (r.standard_normal(len(k)) * np.exp(-k / .0012) * r.uniform(.2, 1.4))[:len(y) - i]
    return y
def sello(f=150): x = tt(.5); return pa(barrido(f * 1.6, f * .5, .5, .03), 900) * np.exp(-x / .09) * 1.3 + np.pad(bloque(f * 1.9, 71), (0, n(.5) - n(.22))) + tin(f * 9, .5, .5) * .12
def radio(x): x = np.tanh(pbanda(mono(x), 420, 2900, 3) * 6) * .5; r = np.random.default_rng(8); y = np.concatenate([np.zeros(n(.09)), x, np.zeros(n(.12))]); y += pbanda(r.standard_normal(len(y)), 900, 3200) * .012; b = np.sin(2 * np.pi * 2100 * tt(.05)) * .16; y[:len(b)] += b; y[-len(b):] += b * .8; return y
def pato(ruido): u = tt(.42); f = np.interp(u, [0, .07, .3, .42], [300, 430, 330, 210]) * (1 + .09 * signal.square(2 * np.pi * 27 * u)); x = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.interp(u, [0, .02, .3, .42], [0, 1, .8, 0]) + ruido * .25 * np.interp(u, [0, .05, .42], [0, 1, 0]); return est(lata(np.round(x * 6) / 6, 3))      # el rugido del dragón de plástico
def deprisa(x, k): return Q.deprisa(mono(x), k)

def monta(T, FD):
    """FD: las fuentes sueltas del dragón y las pistas de su cascada, ya leídas (convocados.py)"""
    e = T['escenas']; r = np.random.default_rng(62)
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
    a, d, s, z = e['mundo'], T['desierto'], T['sierra'], e['pueblo']; E('aire', 'aire-nubes', viento(3.3, 0, 5), a, -25, curva=[[a, 0], [a + .4, 1], [d - .15, 1], [d + .2, 0]]); E('aire', 'aire-arena', viento(2.3, .5, 6) + pb(np.stack([r.standard_normal(n(2.3))] * 2, 1), 5000) * .02, d - .3, -25, curva=[[d - .3, 0], [d, 1], [s - .4, 1], [s - .02, 0]]); E('rio', 'rio', FD['agua2'][:n(2.4)], s, -29, curva=[[s, 0], [s + .3, 1], [z - .2, 1], [z, 0]])
    E('letras_serias', 'hondo', None, T['letras'][1], -17, eco=.6); [E('letras_serias', 'golpazo', golpe(0, .25, 1.6, 82, 2.4), t, -14, eco=.5, sal=.9) for t in (d, s)]
    for t, k, g in ((21.75, 1, -19), (23.2, 2, -17), (24.75, 3, -19), (26.95, 4, -17)): E('lejos', f'aletazo-{k}', FD[f'ala{k}'], t, g, golpe=.4, eco=.5)
    E('lejos', 'dragon-pasa', FD['paso_golpe'], d + 1.05, -16, golpe=1.2, eco=.5, sal=.4); E('lejos', 'dragon-pasa', None, s + 1.1, -17, golpe=1.2, vel=1.12, eco=.5)
    # 2 · el pueblo. El dragón baja entre farolillos, pasa por encima y mete las garras en el agua
    a, z, p, w = e['pueblo'], T['calla'], T['pasa'], T['agua']; E('pueblo', 'pueblo', FD['pueblo'][:n(z - a + .2)], a, -29, curva=[[a, 0], [a + .4, 1], [w, .8], [w + .06, .1], [T['alex_sale'], .1], [T['alex_sale'] + .2, .5], [z - 1., .4], [z, .3], [z + .01, 0]])
    for t, k, g in ((a + .3, 1, -26), (a + 2.7, 2, -17), (a + 5.03, 3, -16)): E('baja', f'aletazo-{k}', None, t, g, golpe=.4, eco=.5)
    E('baja', 'dragon-pasa', None, p, -12.5, golpe=1.2, eco=.6); E('farolillos', 'farolillos', FD['farolillos'], p + .12, -20, golpe=.93, eco=.4); E('baja', 'ronca', lento(FD['rugido'], 1.5), p + .3, -21, golpe=.15, eco=.6, sal=.3)
    E('cafe', 'plop', est(plop()), T['cafe'], -33, golpe=.05); E('cafe', 'oro-D5', oro('D5'), T['cafe'] + .03, -33, eco=.9, sal=.5)      # lejísimos: quien lo oiga, lo oye
    x = est(FD['zambullida']); k = np.interp(np.arange(len(x)) / SR, [.1, .2], [0, 1])[:, None]; E('estanque', 'zambullida', x * (1 - k) + pa(x, 480) * k * 1.4, w, -11, eco=.5); [E('estanque', f'gota-{i % 4 + 1}', None, T['alex_sale'] + .04 + i * .075, -26 + (i % 3), vel=1.3 + .1 * (i % 5), eco=.8) for i in range(9)]
    q = T['alex_sale']; E('termas', 'termas', trozo('termas', 1, z - q + .1), q, -28, curva=[[q, 0], [q + .1, 1], [z, 1], [z + .01, 0]], sal=.01); E('gato', 'gato', trozo('gato', 3.6, 1.2), q, -31, ent=.1); E('portatil', 'teclas', trozo('teclas', .1, .75), q + .06, -24, eco=.3)
    # le cae arena en el café, él mira arriba y algo muy grande pasa por encima
    q = T['taza']; E('taza', 'arena-cafe', arenilla(1.1, 34) + np.pad(mono(plop()), (n(.3), n(1.1)))[:n(1.1)] * .5, q - .3, -20, golpe=.0, eco=.4, sal=.3); [E('taza', f'gota-{i + 1}', None, q + .22 + .13 * i, -30 - 2 * i, vel=1.5, eco=.6) for i in range(3)]
    q = T['mira']; E('mira', 'aletazo-1', None, q + .1, -21, golpe=.4, vel=.8, eco=.8); E('mira', 'aletazo-3', None, q + 1.15, -22, golpe=.4, vel=.85, eco=.8)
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
    a, z = e['vuelo'], e['nether']; E('viento', 'viento', soplo(z - a + .2, 500, 900, .5) + pbanda(r.standard_normal(n(z - a + .2)), 250, 1500) * .22, a, -27, curva=[[a, .2], [a + .5, 1], [z - .01, 1], [z, 0]], ent=.05)
    for i, t in enumerate([a] + T['saltos']): E('soplos', f'pasa{i % 2 + 1}', soplo(.7, (450, 700)[i % 2], (4200, 3000)[i % 2], .55), t, -19.5, golpe=.38)
    for t, g in ((a + .15, -20), (a + 1.03, -17), (a + 2.1, -17), (a + 4.55, -19), (a + 5.53, -18)): E('vuela', 'ala-cubos', cubica(cinta(FD['aletazo'], .85), 22, 7), t, g, golpe=.36, eco=.5)
    E('pol', 'bloque', bloque(210, 2), T['bloque'], -16)
    q = T['ultimo']; E('pol', 'bloque-arena', np.pad(pa(bloque(170, 9), 2400), (0, n(.7) - n(.22))) + arenilla(.7, 9) * .8, q, -13, eco=.6, sal=.2); E('pol', 'torre-cae', derrumbe(70, 1.5, 44) + arenilla(1.8, 45)[:n(1.8)] * .7, q + .3, -12.5, eco=.7, sal=.4);      # el último bloque es de arena: se le cae, y la torre detrás
    q = T['salta']; E('monta', 'salta', soplo(.5, 600, 3400, .8), q - .1, -20, golpe=.4); E('monta', 'dragon-pasa', None, q + .15, -17, golpe=1.2, vel=1.4, eco=.5)
    # la cara gigante en el cielo: latigazo arriba, nada, latigazo abajo y a otra cosa
    c0, c1, c2, c3 = (T[k] for k in ('cielo', 'cara', 'vuelve', 'sigue')); E('cielo', 'latigo-sube', soplo(.34, 500, 6500, .8), c0 - .02, -15); E('cielo', 'latigo-baja', soplo(.3, 6500, 450, .3), c2 - .04, -15); x = tt(.5); E('cielo', 'boing', np.sin(2 * np.pi * np.cumsum(150 + 70 * np.exp(-x / .12) * np.sin(2 * np.pi * 17 * x)) / SR * 2) * np.exp(-x / .16), c1, -21, sal=.1)
    # 3 b · el pasillo
    a, z = e['nether'], e['ciervo']; bur = pa(r.standard_normal(n(z - a)), 170) * 1.6
    for _ in range(13): f = r.uniform(90, 230); u = tt(.13); i = n(r.uniform(0, z - a - .15)); bur[i:i + len(u)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * u / .13)) / SR) * np.exp(-((u - .06) / .03) ** 2) * r.uniform(.4, 1)
    E('lava', 'lava', bur, a, -26, sal=.004)
    for i, t in enumerate(T['picos']): E('pico', f'pico{i % 3 + 1}', np.pad(tin(1500 + 170 * (i % 3), .2, 1.) * .5, (0, n(.02))) + bloque((150, 170, 135)[i % 3], 30 + i % 3), t, -15.5, eco=.7)
    q = T['suelta']; y = np.zeros((n(.9), 2)); [S.mete(y, (bloque(210 + 60 * i, 31 + i, .2) * .8 + tin(1240 + 330 * i, .2, .7) * .7) * g, u) for i, (u, g) in enumerate(((0, 1.), (.21, .6), (.34, .4), (.42, .25)))]; E('pico', 'suelta-pico', y, q, -13, eco=.8, sal=.2)      # suelta el pico
    for i, t in enumerate(T['mordiscos']): E('ana', f'crunch{i + 1}', trozo('mordisco', (.27, .97)[i], .34), t, -18, eco=.5)
    t, k = T['morro'], T['ruge']; E('morro', 'morro-gruñe', pa(lento(FD['rugido2'], .7), 1200), t, -18, curva=[[t, 0], [t + .25, .8], [k, 1], [k + .15, 0]], eco=.7); E('morro', 'morro-roza', pa(derrumbe(16, .9, 47), 1500), t + .35, -21, eco=.6); E('morro', 'morro-ruge', FD['rugido'], k, -10.5, golpe=.2, vel=1.15, eco=.8, curva=[[k - .3, 0], [k, 1], [z - .004, 1], [z, 0]])      # y a la casa, en seco
    # 3 c · el ciervo que se hincha
    a, z = e['ciervo'], e['alvaro']; hasta = T['ultima']; E('viento', 'pradera', trozo('prado', .5, 6.5), a, -31, curva=[[a, 1], [hasta - .01, 1], [hasta + .02, 0], [T['pum'] + .5, 0], [z - .4, .8], [z, 0]])
    for i, t in enumerate(T['galletas']): E('ana', f'crunch{i % 2 + 1}', None, t - .06, -19, vel=1.1 + .08 * i); E('ciervo', f'hincha{i + 1}', goma(.42) if i < 2 else goma(.8), t + .1, -20 + i, vel=1.25 - .18 * i); E('ciervo', 'plop', None, t + .5, -22 + i, vel=.75 - .12 * i, golpe=.05)
    E('ana', 'crunch2', None, hasta - .06, -17, vel=.9, eco=.1)      # la última galleta
    p = T['pum']; E('pum', 'pum', golpe(0, .9, 1.6, 64, 2.2), p, -9, sal=1.); E('pum', 'petardo', trozo('petardo1', .0, 1.6), p, -14, golpe=ataque(trozo('petardo1', .0, 1.6))); E('pum', 'confeti', trozo('confeti', .08, 1.2), p, -15, golpe=.02); E('pum', 'cascotes', derrumbe(42, 1.1, 7), p + .12, -18)
    for i, (f0, q) in enumerate(((560, 1.), (760, 1.15), (430, .95))): E(f'vuela{i + 1}', f'silba{i + 1}', silbido(1.15, f0, f0 * 3.1) * np.linspace(1, .15, n(1.15)), p + .06 + .07 * i, -20, sal=.2)
    # 4 · Álvaro
    a, d, v, z = e['alvaro'], T['dedos'], T['rave'], T['corte_rave']; E('lluvia', 'lluvia', trozo('lluvia', 2, z - a + .2), a - .1, -25, curva=[[a - .1, 0], [a + .1, 1], [d, 1], [d + .1, .25], [v - .02, .2], [v, .5], [z - .003, .4], [z, 0]])
    E('moto', 'moto', trozo('moto', 1.2, z - T['faro'] + .1), T['faro'], -18, curva=[[T['faro'], 0], [a + .2, .5], [a + 1.2, 1], [d, .8], [d + .15, .12], [v, .12], [v + .1, .4], [z - .003, .4], [z, 0]], ent=.05)
    t = T['coge']; E('alvaro', 'llega', soplo(.6, 3800, 700, .85), t, -20, golpe=.5); E('alvaro', 'manos', np.pad(goma(.3), (0, n(.2)))[:n(.5)] * .5 + soplo(.5, 500, 2600, .3), T['si'][4] - .25, -18, golpe=.1); E('moto', 'culea', silbido(.7, 760, 520) * (.5 + .5 * np.sin(2 * np.pi * 6 * tt(.7))), T['si'][4] - .05, -25, eco=.4, sal=.2)      # dice que sí con las dos manos, y la moto va sola
    E('alvaro', 'dedos', tin(1250, .9, .9) + pa(golpe(0, .1, .5, 65, .9), 300)[:, 0] * .5, d, -17, eco=.8, sal=.3); E('publico', 'traga', inverso(v - d - .06, 700), d + .05, -17, sal=.004); E('publico', 'estalla', golpe(0, .8, 1.5, 44, 2.), v, -12, sal=.8); E('publico', 'publico', trozo('publico_rave', .3, 4.55), v + .05, -20, ent=.1, sal=.004)
    # el dragón, por encima de la moto: cuero y aire hasta la rave; de neón desde ahí
    p, s_ = T['dragon_calle'], T['dragon_sube']; [E('calle', f'aletazo-{k}', None, t, g, golpe=.4, eco=.6) for t, k, g in ((a + 1.03, 1, -20), (a + 2.35, 2, -17), (a + 3.35, 3, -18))]; E('calle', 'dragon-pasa', None, p, -14, golpe=1.2, vel=1.1, eco=.6); E('calle', 'aletazo-4', None, s_, -15, golpe=.4, eco=.6)
    al = est(FD['aletazo']); u = np.arange(len(al)) / SR; q = np.convolve(np.abs(mono(al)), np.ones(n(.015)) / n(.015), 'same')[:len(al)]; q /= q.max(); neon = pa(signal.sawtooth(2 * np.pi * np.cumsum(70 + 190 * q) / SR) * q, 3200) + mono(al) * .2; [E('calle', 'ala-neon', neon, v + i * 4 * 60 / 144, -17, golpe=.36, eco=.6) for i in range(1, 3)]
    # la moto despega al cambiar la calle y cae sobre un bombo
    t = T['cae']; E('moto', 'despega', trozo('moto', 6., 1.1), v + .05, -17, vel=1.3, sal=.35); E('moto', 'cae', golpe(0, .35, 1.3, 71, .9), t, -13, eco=.6, sal=.3); E('moto', 'muelle', bloque(150, 46, .3) + tin(900, .3, .5) * .35, t, -16, eco=.5); E('moto', 'chirria', trozo('derrape', .1, .7), t + .06, -23, sal=.3)
    # 5 · Mati
    a, k, s, l, z = T['anime'], T['careta'], T['stand'], T['tarde'], T['rompe']; E('letras', 'anime', soplo(.6, 5500, 300, .1), a - .05, -24, sal=.2); t = T['caza']
    for i, q in enumerate((t, k, s)): E('letras', f'letra{i + 1}', Q.metal((196, 165, 110)[i]), q + (.5, .6, .0)[i], -20, sal=.4)
    E('mati', 'mano', inverso(.42, 900), k - .44, -20, sal=.004); E('mati', 'careta', crac(), k, -11, sal=.2); E('letras', 'poder', golpe(0, .9, 1.6, 37, 1.6), k, -12, sal=.8); E('letras', 'aura', Q.aura(1.2), s - 1.0, -19, ent=.05); E('letras', 'stand', golpe(0, .7, 1.5, 34, 2.), s, -11, sal=.8)
    voz = trozo('voz_llegais', .45); voz = np.concatenate([bordes(voz[:n(.93)], .003, .05), bordes(voz[n(1.18):], .003, .1)]); voz = deprisa(voz, 1.12);
    E('voz_mati', 'voz-llegais', pb(voz, 70), l + .02, -12, eco=.9, sal=.1); E('cristal', 'rasga', soplo(.2, 2500, 7000, .8), z - .17, -21, sal=.01); E('cristal', 'cristal', trozo('cristal', .19, 1.6), z, -12, sal=.6); E('cristal', 'crac', crac(), z, -15); [E('cristal', f'mundo{i + 1}', paneo(oro(q, 1.2), (-.8, -.3, .3, .8)[i]), z + .12 + .09 * i, -18, eco=.7) for i, q in enumerate(('D5', 'A4', 'E5', 'A5'))]      # una nota por mundo, la de quien vive en él
    # 6 · el dragón, cada vez de una cosa
    al = FD['aletazo']; F = T['franjas']; b = (T['funde'] - F[0]) / 4; ne = est(al); tinta = pb(ne, 900) + soplo(len(ne) / SR, 1200, 7000, .4)[:len(ne), None] * .8
    for i, (nom, x) in enumerate((('ala', al), ('ala-cubos', cubica(cinta(al, .85), 22, 7)), ('ala-neon', neon), ('ala-tinta', tinta))):
        for j in (.14, .64): E('vuelo', nom, x, F[i] + b * j, -14.5, golpe=.36, eco=.5)
        if i: E('vuelo', 'raya' + str(i), tin(1760 * (1, 1.335, 1.5)[i - 1], .8, .3) + np.pad(soplo(.5, 900, 5000, .5), (0, n(.8) - n(.5))) * .7, F[i], -20, eco=.6, sal=.3)
    E('vuelo', 'rugido', FD['rugido'], T['funde'] + .02, -12.5, golpe=.3, vel=2.6, eco=.9, sal=.3)
    # 7 · la arena, enorme, y un hueco
    a, z = T['aterriza'], e['contodo']; E('tierra', 'aterriza', trozo('aterriza', .1), a, -9.5, golpe=.12, eco=.6, sal=.8); E('tierra', 'planta', golpe(0, .3, 1.6, 67, 1.8), a, -13, sal=.7); E('valle', 'cascada', largo(FD['agua'], e['contodo'] - T['funde'] + .1), T['funde'], -31, curva=[[T['funde'], 0], [a, .6], [a + 1.5, 1], [T['titulo'] - .1, 1], [T['titulo'] + .1, .6], [T['falta'], .25], [z - .3, .25], [z, 0]])
    p = 1.7; u = tt(p); r7 = np.random.default_rng(79); pol = pbanda(r7.standard_normal((len(u), 2)), 250, 2600) * (np.interp(u, [0, .25, .7, p], [0, 1, .6, 0]) ** 1.5)[:, None]
    for _ in range(90): i = n(r7.beta(1.6, 2.2) * (p - .1)); k = tt(.02); pol[i:i + len(k)] += paneo(pb(r7.standard_normal(len(k)), 1500) * np.exp(-k / .003) * r7.uniform(.2, 1.4), r7.uniform(-1, 1))
    E('valle', 'polvo', pol, a + .1, -22, eco=.5, sal=.3); E('hombros', 'respira-posado', pa(lento(trozo('bufido', 0, .8), .6), 1300), a + .55, -20, eco=.5)
    v = T['falta']; E('marcador', 'falta', sello(120) + np.pad(lata(signal.square(2 * np.pi * 92 * tt(.36))), (n(.06), n(.5)))[:n(.5)] * .22, v, -13.5, eco=.5); E('grillo', 'grillo', cric(z - v - .6), v + .5, -28, eco=.4); E('valle', 'viento-hueco', viento(z - v, 0, 101), v, -29, curva=[[v, 0], [v + .5, 1], [z - .1, 1], [z, 0]])      # falta Jordi: un hueco en la arena, y un grillo
    h = T['hombros'] + .28; E('hombros', 'cuero', pa(goma(.5), 900), h - .02, -24); E('hombros', 'escamas', derrumbe(9, .3, 12) * .4, h, -28); E('hombros', 'resopla', trozo('bufido', .0, .8), h + .12, -21, eco=.5, vel=.8, sal=.02); E('tierra', 'titulo', golpe(0, .7, 1.6, 68, 2.), T['titulo'], -11.5, sal=.8)
    # 9 · Lucas
    a, z = e['lucas'], T['escapa'] + .25; N = n(z - a); x = np.arange(N) / SR; zum = sum(np.sin(2 * np.pi * f * x + i) * g for i, (f, g) in enumerate(((55, 1), (110.4, .5), (165, .25), (331, .06)))) + pbanda(r.standard_normal(N), 200, 900) * .10; E('nave', 'nave', zum, a, -33, curva=[[a, 0], [a + .3, 1], [z - .25, 1], [z, 0]], sal=.004)
    E('nave', 'respira', pbanda(trozo('respiracion', .15, 3.6), 250, 3200), a + .15, -31, curva=[[a, 1], [T['lee'] - .1, 1], [T['lee'], 0]]); E('cinta', 'cinta', trozo('cinta', 1.9, 1.75), T['cinta'] - .45, -20, eco=.6, curva=[[T['lee'], 1], [T['lee'] + .1, 0]]); E('cinta', 'suelta-cinta', tin(840, .5, .5) * .6 + np.pad(soplo(.3, 2400, 700, .3), (0, n(.5) - n(.3))) * .5, T['escapa'] - .2, -18, eco=.6)      # lo lee desde arriba, aguanta la respiración, suelta la cinta y salta
    # 10 · Jordi: todo se corta en seco y solo queda el kebab. El móvil vibra entre la cebolla con el ritmo de la llamada; él lo ve y sigue cortando
    def kebab(a, z, sem, corta):
        N = n(z - a); seco = [[a, 1], [z - .012, 1], [z - .004, 0]]; r = np.random.default_rng(sem); fr = pbanda(r.standard_normal(N), 2200, 9000) * (.5 + .5 * np.abs(pa(r.standard_normal(N), 9) / .02).clip(0, 1.4)); gr = np.zeros(N)
        for t in r.uniform(0, z - a - .03, int(60 * (z - a))): i = n(t); u = tt(.012); gr[i:i + len(u)] += r.standard_normal(len(u)) * np.exp(-u / .0025) * r.uniform(.5, 3)
        E('plancha', f'plancha{sem}', fr * .5 + pb(gr, 900), a, -24, curva=seco, eco=.3, sal=.004); E('playa', f'playa{sem}', largo(trozo('playa', 1., 2.5), z - a), a, -31, curva=seco, ent=.01, sal=.004)
        for i, t in enumerate(corta): u = tt(.19); E('cuchillo', f'corta{i % 2 + 1}', pbanda(r.standard_normal(len(u)), 2600 + 500 * (i % 2), 9000) * np.sin(np.pi * u / .19) ** 1.5 + tin(2900 + 260 * (i % 2), .19, .3) * .25, t, -19, golpe=.06, eco=.4)
    a = e['jordi']; kebab(a, e['juntan'], 9, T['corta']); q = .2
    for i, (b, d) in enumerate(((0, 1.5), (1.5, .5), (2, 1), (3, 1), (4, 1.5), (5.5, 1.5))): x = tt(d * q * .8); E('cebolla', f'vibra{i + 1}', (signal.sawtooth(2 * np.pi * 158 * x) * .5 + pbanda(r.standard_normal(len(x)), 900, 3800) * (signal.square(2 * np.pi * 158 * x) > 0) * .5) * np.interp(x, [0, .02, d * q * .8 - .02, d * q * .8], [0, 1, 1, 0]), T['vibra'] + b * q, -20, eco=.15)
    # 11 · «¿con todo?»: Jordi no se gira. Detrás, algo muy grande respira; y se lleva el puesto entero
    a, z = e['contodo'], e['ocho']; kebab(a, T['agarra'], 10, T['corta2']); q = T['acecha']; E('detras', 'acecha', pa(lento(trozo('bufido', 0, .8), .45), 1100), q, -17, curva=[[q, 0], [q + .5, 1], [q + 1.7, 0]], eco=.5); E('detras', 'planta-lejos', pa(golpe(0, .3, 1.2, 105, 1.4), 300), q - .1, -20, eco=.4, sal=.6)
    q = T['contodo']; E('cuchillo', 'posa-cuchillo', tin(2100, .4, .4) * .7 + np.pad(bloque(300, 13), (0, n(.4) - n(.22))) * .5, q - .12, -19, eco=.4); E('marcador', 'globo', plop(), q, -19, golpe=.05, eco=.2); E('detras', 'husmea', trozo('bufido', 0, .8), q + .65, -15, vel=1.15, eco=.4, sal=.05)
    q = T['agarra']; E('puesto', 'arranca', derrumbe(46, .8, 108) + pa(np.random.default_rng(108).standard_normal(n(1.1)), 260) * np.interp(tt(1.1), [0, .1, .8, 1.1], [0, 1, .7, 0]) * 2, q, -11.5, eco=.4, sal=.1); E('puesto', 'se-lo-lleva', soplo(.8, 300, 5200, .9), q, -14, sal=.02, eco=.2); E('puesto', 'cacharros', sum(np.pad(tin(700 + 410 * i, .4, .6), (n(.09 * i), n(.8) - n(.09 * i) - n(.4))) for i in range(5)), q + .05, -19, eco=.4)
    # 12 · ocho de ocho: el puesto cae en la arena
    a = z; E('tierra', 'aterriza', None, a, -8.5, golpe=.12, eco=.6); E('letras', 'puesto-cae', golpe(0, .9, 2.2, 109, 2.6), a, -9.5, sal=1.2, eco=.5); E('puesto', 'cascotes', None, a + .1, -17); E('puesto', 'cacharros', None, a + .12, -19, vel=.85, eco=.6); E('vuelo', 'rugido', None, a + 3.35, -13, golpe=.3, vel=1., eco=.9); E('valle', 'cascada-ocho', pa(largo(FD['agua'], e['fin'] - a), 3000), a, -33, curva=[[a, 0], [a + 1, 1], [e['fin'] - .3, 1], [e['fin'], 0]])
    # el sello de cada sí. Con cada uno suena una campana más: una para Alex, siete para Lucas
    CAMPANAS = ['D5', 'A4', 'D5', 'F5', 'E5', 'A5', 'D6']
    for i, t in enumerate(T['si'] + [a]):
        k = min(i, 6); y = np.zeros((n(1.5), 2)); [S.mete(y, oro(q, 1.2) * (.5 + .5 * j / max(1, k)), .035 * j) for j, q in enumerate(CAMPANAS[:k + 1])]; E('marcador', 'sello', sello(), t, -15 + .7 * i, eco=.4, sal=.1); E('marcador', f'si{i + 1}', y if i < 7 else y + np.pad(y, ((n(.26), 0), (0, 0)))[:len(y)], t + .03, -17.5 + .7 * i, eco=.7, sal=.4)
def remate(T):
    """vuelve el juego cutre: el dragón se la pega, «Jordi se ha desconectado», la pantalla se apaga y no hay nada. Y al rato, un ojo"""
    r = np.random.default_rng(116); t, q = T['choca'], T['cartel']; x = tt(.6); E('choca', 'tortazo', est(np.pad(bloque(120, 116, .3) * 1.4, (0, n(.6) - n(.3))) + bloque(300, 117, .6) * .6 + tin(620, .6, .8) * .35), t, -9.5, eco=.5, sal=.1); E('choca', 'pato-aplastado', cinta(pato(r.standard_normal(n(.42))), 1.35), t + .03, -15, eco=.3)
    E('choca', 'muelle-cutre', est(lata(np.sin(2 * np.pi * np.cumsum(190 + 90 * np.exp(-x / .2) * np.sin(2 * np.pi * 13 * x)) / SR * 2) * np.exp(-x / .2), 2)), t + .16, -22, eco=.3)
    y = np.zeros((n(1.1), 2)); [S.mete(y, signal.square(2 * np.pi * 440 * 2 ** ((k - 69) / 12) * tt(d)) * np.interp(tt(d), [0, .004, d * .7, d], [0, 1, .7, 0]), u) for u, k, d in ((0, 69, .13), (.15, 65, .13), (.3, 62, .13), (.45, 57, .5))]; E('cutre', 'desconectado', est(lata(y, 1.4)), q, -19, eco=.15)      # las notas de la llamada, hacia abajo
    a = T['apaga']; u = tt(.28); E('apaga', 'apaga', bloque(330, 121, .28) * .8 + np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, .28], [6200, 60])) / SR) * np.exp(-u / .07) * .35 + pb(r.standard_normal(len(u)), 5000) * np.exp(-u / .04) * .15, a, -17, eco=0, sal=.05)
    c = T['escenas']['continuara']; x = tt(5.4); E('parpado', 'golpe-hondo', pa(golpe(0, .2, 3.4, 122, 5.4), 240) + np.pad(mono(barrido(62, 27, 3.2, .5)) * np.exp(-tt(3.2) / 1.1), (0, n(5.4) - n(3.2)))[:, None] * .9, c, -7.5, eco=.8, sal=1.6)
def pasos(T, FD):
    """las quince uniones: la cámara, el agua, la arena o la tinta que llevan de un mundo a otro. Ocupan un poco antes y un poco después de cada corte (storyboard/transiciones/PLAN.md)"""
    e = T['escenas']; r = np.random.default_rng(15); w = lambda k: r.standard_normal(n(k)); sube = lambda k, p=2.: np.linspace(0, 1, n(k)) ** p
    # 1 · la sombra se echa encima: un soplo grave que se cierra    2 · la pupila aspira y el agua viene de lejos    3 · el aletazo por encima
    o = e['ojo']; E('paso', 'sombra-tapa', pa(w(.75), 420) * sube(.75, 1.6) * 2 + mono(barrido(95, 38, .75, .4)) * sube(.75, 2) * .7, o - .75, -17, eco=.1, sal=.03)
    c = e['cascada']; E('paso', 'aspira', pbanda(w(.6), 300, 2200) * sube(.6, 2.4) + mono(inverso(.6, 1500))[:n(.6)] * .6, c - .6, -19, eco=.1, sal=.008); E('cascada', 'agua-lejos', None, c - .55, -19, curva=[[c - .55, 0], [c - .2, .25], [c, 1], [c + .5, 1], [c + 1.4, 0]], eco=0)
    E('encima', 'aletazo-2', FD['ala2'], T['blanco'] - .05, -15, golpe=.4, vel=.9, eco=.5)
    # 4 · un ala tapa la pantalla, tensa como una vela, y al apartarse ya raspa la arena    5 · la arena cruza de derecha a izquierda y contesta la roca
    d, s, p = T['desierto'], T['sierra'], e['pueblo']; E('membrana', 'aletazo-3', None, d - .02, -12.5, golpe=.4, vel=.8, eco=.5); E('membrana', 'vela', pa(w(.5), 900) * np.interp(tt(.5), [0, .2, .26, .5], [0, 1, .3, 0]) ** 1.5 + goma(.5) * .3, d, -19, golpe=.22, eco=.4); E('paso', 'raspa', pb(w(.7), 2600) * np.interp(tt(.7), [0, .3, .7], [0, 1, 0]) ** 2 * (.6 + .4 * np.abs(pa(w(.7), 60) / .05).clip(0, 1.5)), d, -23, golpe=.28, eco=.2)
    y = pb(w(.8), 1400) * np.sin(np.pi * np.linspace(0, 1, n(.8))) ** 1.2 * .7
    for _ in range(160): i = n(r.beta(2, 2) * .77); k = tt(.012); y[i:i + len(k)] += pb(r.standard_normal(len(k)), 3000) * np.exp(-k / .002) * r.uniform(.2, 1.6)
    E('arena', 'arena-cruza', y, s, -16, golpe=.42, eco=.35); [E('roca', 'roca', pa(mono(golpe(0, .3, .5, 26, .9)), 1600) + bloque(110, 26, .9), s + .1 + q, -19 - 5 * i, eco=.9, sal=.3) for i, q in enumerate((0, .21, .47))]
    # siete letras en la duna, al ritmo de la llamada: A-R-E-N-I-T-A
    for i, q in enumerate((0, .3, .4, .6, .8, 1.1, 1.3)): E('escribe', f'letra-arena{i % 3 + 1}', arenilla(.34, 60 + i % 3) + pa(w(.34), 500) * np.interp(tt(.34), [0, .05, .34], [0, 1, 0]) * 1.2, T['escribe'] + q, -13.5, golpe=.05, eco=.4)
    # 6 · latigazo de cámara, y al frenar es de noche    7 · el agua nos cubre la lente
    E('latigazo', 'latigazo', soplo(.7, 350, 5200, .55) + soplo(.7, 200, 700, .55) * .5, p, -13.5, golpe=.38, eco=.3); E('farolillos', 'campanilla', tin(2093, 1.2, .2) + tin(3136, 1.2, .1) * .4, p + .3, -23, eco=.9, sal=.4); E('farolillos', 'farolillos', FD['farolillos'], p + .24, -27, golpe=.93, vel=1.2, eco=.4)
    a, z = T['agua'], T['alex_sale']; L = z - a + .1; y = pa(w(L), 260) * 1.6
    for _ in range(26): i = n(r.uniform(.05, L - .16)); k = tt(.09); f = r.uniform(180, 620); y[i:i + len(k)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * k / .09)) / SR) * np.sin(np.pi * k / .09) ** 2 * r.uniform(.2, .8)
    E('lente', 'bajo-agua', y, a, -20, curva=[[a, 0], [a + .1, 1], [z - .08, 1], [z + .08, 0]], eco=0); E('lente', 'resbala', soplo(.5, 700, 3800, .4), z, -24, golpe=.2, eco=.2)
    # 8 · la ola sube y se corta en bloques: cada vez más trozos parados y más clics
    c, z = T['caen'], e['cubos']; L = z + .45 - c; u = tt(L); y = mono(FD['agua'])[n(1.):n(1. + L)] * 1.; y = y / np.abs(y).max() * np.interp(u, [0, .35, .5, L], [0, 1, .9, .25]); q = mono(cubica(y, 24, 6))[:len(y)]; k = np.interp(u, [.25, .4], [0, 1]); y = y * (1 - k) + q * k * (((u - .3) % .075 < .042) | (u < .3))
    for i, t in enumerate(np.arange(.3, L - .05, .075)): b = bloque(150 + 45 * (i * 5 % 7), 80 + i, .1); j = n(t); y[j:j + len(b)] += (b * .5)[:len(y) - j]
    E('gota', 'ola-bloques', y, c, -15.5, eco=0, sal=.05)
    # 9 · la carta viene a cámara, todo es oro, y el oro se encoge hasta el faro: de la campana nace el motor
    f = T['faro']; E('soplos', 'viene', silbido(.8, 700, 2600) * sube(.8, 1.2) + soplo(.8, 500, 5000, .97) * .8, f - .8, -17, eco=.4, sal=.01); u = tt(1.8); E('faro', 'campana-faro', sum(g * np.sin(2 * np.pi * 587.33 * h * u + i) * np.exp(-u / k) for i, (h, g, k) in enumerate(((.5, .5, .9), (1, 1, .7), (1.003, .5, .7), (2.01, .6, .45), (2.99, .35, .3), (4.2, .25, .16), (5.4, .2, .09)))) * np.minimum(1, u / .001), f, -15, eco=.5, sal=.5)
    u = tt(.9); ph = np.cumsum(np.interp(u, [0, .75, .9], [587.33, 62, 58])) / SR; E('faro', 'nace-motor', pa(signal.sawtooth(2 * np.pi * ph) * (1 + .5 * np.sin(2 * np.pi * ph / 4)), 1800) * np.interp(u, [0, .15, .6, .9], [0, .5, 1, 0]), f + .02, -21, eco=.3)
    # 10 · nada, y en la nada una plumilla y una página: van en el grupo «tinta», al que no callan los silencios
    y = np.zeros(n(.34))
    for t, k in ((0, .07), (.085, .05), (.15, .09), (.26, .07)): x = pbanda(w(k), 2200, 7500) * np.sin(np.pi * np.linspace(0, 1, n(k))) ** .6 * (.45 + .55 * (signal.sawtooth(2 * np.pi * 210 * tt(k)) > 0)); i = n(t); y[i:i + len(x)] += x
    E('pluma', 'plumilla', y, T['pluma'], -23, eco=0); x = tt(.44); E('pagina', 'pagina', (pbanda(w(.44), 700, 6500) * np.exp(-((x - .2) / .1) ** 2) + pbanda(w(.44), 250, 1100) * np.exp(-((x - .28) / .05) ** 2) * .8 + pb(w(.44), 3000) * np.exp(-((x - .33) / .012) ** 2) * .9), T['pagina'], -20, eco=0)
    # 14 · detrás de los cristales, cada vez más alto, hasta que no queda aire
    q = T['sin_aire']; L = .65; y = soplo(L, 400, 4200, .8); k = np.interp(tt(L)[:len(y)], [L * .6, L], [0, 1]); E('paso', 'sin-aire', y * (1 - k) + pb(y, 3200) * k, q - L, -17, eco=.2, sal=.02)
    # 15 · Lucas suelta el cohete, salta y caemos con él: viento, una nube, el toldo, y se clava en Mallorca
    a, t, z = T['escapa'], T['toldo'], T['clava']; L = z - a; u = tt(L); g = np.interp(u, [0, .15, L - .02, L], [0, .25, 1, 0]); E('caida', 'cae-viento', (pbanda(w(L), 250, 1800) + pb(w(L), 1800) * .5 * (u / L)) * g + np.sin(2 * np.pi * np.cumsum(2300 * (.28 ** (u / L)) * (1 + .012 * np.sin(2 * np.pi * 9 * u))) / SR) * g * .22, a, -15, eco=.15, sal=.006)
    E('caida', 'cae-nube', pa(soplo(.32, 1200, 300, .4), 1500), a + L * .55, -18, golpe=.13, eco=.2); x = tt(.13); E('caida', 'toldo', pa(w(.13), 1900) * np.exp(-x / .03) + pbanda(w(.13), 300, 900) * np.exp(-((x - .05) / .015) ** 2) * .8, t, -15, eco=.2)
    E('clava', 'tac', bloque(520, 96, .2) + tin(2600, .2, .9) * .35, z, -12.5, eco=.4); fin = e['juntan']; L = fin - z; u = tt(L); E('chicharra', 'chicharra', pbanda(w(L), 4300, 7200, 3) * (np.abs(np.sin(np.pi * 88 * u)) ** 3) * (.55 + .45 * np.sin(2 * np.pi * .8 * u - 1)), z, -31, curva=[[z, .3], [z + .3, 1], [fin - .012, 1], [fin - .004, 0]], eco=.1, sal=.004)
def ataque(x, um=.3): q = np.abs(mono(x)); return np.argmax(q > q.max() * um) / SR
