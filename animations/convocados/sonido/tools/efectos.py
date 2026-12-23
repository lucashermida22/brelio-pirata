"""Efectos y voces de «Convocados»: qué suena, desde qué fuente y cuándo. De aquí salen la mezcla para escuchar y las fuentes sueltas del motor de sonido.

  escena('pol'); E(fuente, toma, audio, s, nivel, golpe=, curva=)   s: segundo de esa escena. Así cada cosa va con su escena, caiga donde caiga. Una toma se guarda una sola vez, seca y sin sitio; `nivel` es lo que suena (LUFS de su mejor momento) a la distancia `ref` de su fuente
Los sitios están en metros respecto a la cámara (x derecha, y arriba, -z delante) y son provisionales: los de verdad los pone quien cierre las cámaras.
"""
import numpy as np
from scipy import signal
import sagrada_sonido as B, sagrada_bloques as Q, sonido as S
from ana_efectos import golpe, inverso, sin_sub, gaviota, viento, pajaro, lejos, corazon, lento
from sagrada_sonido import soplo, silbido, tin, plop, crac, goma, toma
from musica import m
from sonido import SR, n, tt, est, mono, paneo, pa, pb, pbanda, db, momento, barrido, bordes
from partitura import lata

# fuente: grupo, metros a los que suena a su nivel, sitio [x, y, z] o camino [s, x, y, z]… con los segundos de su escena.  Sin sitio: plana, llena todo
FUENTES = dict(
    chat=('efectos', 0, None), vater=('efectos', 1.6, [[0, .3, -.2, -1.6]]), agua_real=('ambiente', 0, None), valle_eco=('efectos', 0, None), estallido=('efectos', 0, None), bestia=('criatura', 0, None), paso=('efectos', 0, None), marcador=('efectos', 0, None), letras=('efectos', 0, None), aire=('ambiente', 0, None), carta=('efectos', 0, None),
    nubes=('criatura', 12, [[0, -8, -6, -18], [1.4, -3, 0, -9], [5.5, 1, 1, -9], [7.5, 0, -6, -26]]), rasante=('criatura', 12, [[0, -14, 9, -46], [2.6, -3, 4, -14], [5.2, 0, 1, -9], [7.5, 9, 6, -30]]), cresta=('efectos', 7, [[0, 0, -1, -9]]),
    noche=('ambiente', 0, None), farolillos=('efectos', 8, [[0, -3, 3, -7.5]]), planea=('criatura', 12, [[0, -14, 15, -60], [2.6, -10, 9, -34], [3.6, -3, 5, -14], [5.5, 3, 2, -12], [7.5, 0, -1, -9]]),
    termas=('ambiente', 0, None), portatil=('efectos', 2.4, [[0, .4, 0, -2.4]]), taza=('efectos', 1.4, [[0, .1, -.3, -1.4]]), alex=('efectos', 2, [[0, -.3, .2, -2]]), remojo=('criatura', 5, [[0, 1.6, -.1, -4.6]]), gota=('efectos', 0, None),
    bloques=('ambiente', 0, None), poza=('efectos', 14, [[0, 0, -1, -14]]), dragon=('criatura', 12, [[0, 1, 4, -12]]), miragarra=('criatura', 5, [[0, .4, 0, -5]]), vuela=('criatura', 16, [[7.1, -12, 4, -22], [8.6, 2, 3, -14], [11.6, 12, 6, -30]]), pol=('efectos', 4, [[0, .6, 0, -4]]), torre=('efectos', 16, [[7.5, 0, 14, -20], [9.4, 0, 0, -16], [11, 0, -1, -12]]),
    lava=('ambiente', 0, None), pico=('efectos', 4, [[2.7, .1, .4, -14], [5, .1, .4, -5], [8.4, .1, .3, -4], [8.45, 0, 0, -1.6], [16, 0, -.4, -2.4]]), pies=('efectos', 4, [[21.6, 0, -1, -4], [22.6, 9, -1, -5]]), ana=('efectos', 2.4, [[0, -.8, .6, -2.6]]), encajado=('criatura', 5, [[0, .8, 1.6, -5]]), sentado=('criatura', 6, [[0, 2, 1.2, -6]]),
    prado=('ambiente', 0, None), ciervo=('efectos', 4, [[0, .8, .8, -4]]), pum=('efectos', 0, None), galletas=('efectos', 0, None),
    calle=('ambiente', 0, None), moto=('efectos', 3.2, [[0, 0, -.4, -3.2]]), alvaro=('efectos', 3, [[4.2, 5, 2, -9], [5, .3, .4, -3], [17.2, .3, .4, -3]]), publico=('efectos', 0, None), encima=('criatura', 13, [[8.4, -20, 14, -50], [10.6, 2, 13, -18], [12.6, 18, 16, -26]]),
    azotea=('ambiente', 0, None), mati=('efectos', 4, [[3.7, -5, 2, -9], [4.45, .4, .4, -4], [10.7, 0, .6, -2.6]]), stand=('efectos', 0, None),
    nave=('ambiente', 0, None), hinchado=('criatura', 5, [[0, 1.6, -.4, -5]]), cinta=('efectos', 1.6, [[0, .5, -.1, -1.6]]), cohete=('efectos', 9, [[13.3, 2, 1, -9], [21.4, 4, 2, -14], [23.4, 0, 0, -3]]),
    noche_puesto=('ambiente', 0, None), plancha=('ambiente', 1.8, [[0, .9, -.3, -1.8]]), cuchillo=('efectos', 1.8, [[0, .1, .1, -1.8]]), cebolla=('efectos', 1.3, [[0, -.4, -.3, -1.2]]), jordi=('voz', 2, [[0, 0, .1, -2]]), hoja=('efectos', 1.6, [[20.4, 4, .4, -2], [20.8, 0, 0, -1.4], [21.3, -4, -.3, -2]]),
    arena=('ambiente', 0, None), cae1=('efectos', 14, [[0, -9, -1, -13]]), cae2=('efectos', 14, [[0, 9, -1, -13]]), cae3=('efectos', 14, [[0, -5, -1, -15]]), cae4=('efectos', 10, [[0, 2, -1, -10]]), rueda=('criatura', 14, [[4.8, 0, 8, -40], [5.7, 0, 0, -17], [6.7, 0, 1, -16]]), lejos=('efectos', 7, [[0, 0, -.5, -4], [2, 0, -6, -14], [21.4, 0, -6, -14], [23, 0, -1, -3]]), mapa=('efectos', 0, None),
    detras=('criatura', 5, [[0, -3, 7, -14], [3, -.6, 1.4, -4], [14, -.4, 1.2, -3.4]]), bombillas=('efectos', 2.4, [[0, .4, 1.4, -2.2]]), puesto=('efectos', 0, None),
    tierra=('efectos', 0, None), fuego=('ambiente', 0, None), horno=('efectos', 2.4, [[0, .4, -.2, -2.4]]), ojo=('criatura', 0, None), cueva=('ambiente', 0, None))
# sitio: cuánto dura el eco, cuándo llega el primer rebote y cuánto brillo tiene
ZONAS = dict(cuarto=(.35, .004, .4), valle=(3.2, .08, .4), termas=(1.7, .03, .4), bloques=(.9, .03, .6), nether=(3.2, .03, .25), ciudad=(1.7, .02, .6), anime=(2.4, .02, .5), orbita=(.35, .004, .3), kebab=(.45, .005, .6), arena=(4., .09, .45), cueva=(2.6, .02, .3))
ESTA = dict(grupo='cuarto', cascada='valle', nubes='valle', desierto='valle', pueblo='termas', alex='termas', cubos='bloques', pol='bloques', joan='nether', ana='bloques', alvaro='ciudad', mati='anime', lucas='orbita', jordi='kebab', arena='arena', contodo='kebab', ocho='arena', anillo='arena', desconectado='arena', plegado='cuarto', negro='cuarto', ojo='cueva')
def silencios(T):
    """[escena, de, escena, a]: ahí no suena nada, ni las colas. Cuando se para el tiempo, antes del «pum», al acabar la rave, al llegar al espacio y al kebab, cuando Jordi deja de cortar, antes del 8/8, cuando se apaga el fuego, con la persiana ya echada, y desde que se bloquea el móvil hasta el latido"""
    g = T['golpes']; return [['alex', g['alex']['para'], 'alex', g['alex']['abre']], ['pol', g['pol']['cae'] - .25, 'pol', g['pol']['cae']], ['ana', g['ana']['nada'], 'ana', g['ana']['pum']], ['mati', .22, 'mati', .9], ['lucas', 0, 'lucas', .5], ['jordi', 0, 'jordi', .03],
        ['contodo', g['contodo']['para'], 'contodo', g['contodo']['mira']], ['ocho', g['ocho']['topan'] - .06, 'ocho', g['ocho']['topan']], ['ocho', g['ocho']['sello'] - .4, 'ocho', g['ocho']['sello']], ['anillo', g['anillo']['calla'], 'anillo', g['anillo']['calla'] + .45], ['desconectado', g['desconectado']['persiana'] + 1.3, 'plegado', 0], ['plegado', g['plegado']['clic'] + .25, 'ojo', g['ojo']['latido']], ['ojo', g['ojo']['golpe'] - .3, 'ojo', g['ojo']['golpe']]]
FEINA = (.1, 2.35)      # de dónde a dónde está la frase en su toma
EVENTOS, TOMAS, ESCENA = [], {}, [None]
def escena(k): ESCENA[0] = k
def coloca(T):
    """los caminos, de segundos de escena a segundos de película"""
    de = {}; [de.setdefault(e['fuente'], e['e']) for e in EVENTOS]
    return {k: [[T['escenas'][de[k]] + c[0], *c[1:]] for c in f[2]] for k, f in FUENTES.items() if f[2] and k in de}, de
def cinta(x, k): x = est(x); q = np.arange(0, len(x) - 1, k); return np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def E(fuente, nombre, x, t, nivel, golpe=0., vel=1., curva=None, eco=.3, ent=.002, sal=.05):
    if nombre not in TOMAS: x = bordes(sin_sub(est(x)), ent, min(sal, len(x) / SR / 2)); x = x if FUENTES[fuente][2] is None else mono(x); TOMAS[nombre] = x * db(-20 - momento(x))
    assert fuente in FUENTES, fuente; EVENTOS.append(dict(e=ESCENA[0], fuente=fuente, toma=nombre, t=float(t), nivel=float(nivel), golpe=float(golpe), vel=float(vel), curva=curva, eco=eco))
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
def bloque(f=190, sem=1, seg=.22): r = np.random.default_rng(sem); x = tt(seg); return barrido(f * 1.7, f, seg, .012) * np.exp(-x / .035) + pbanda(r.standard_normal(len(x)), 500, 3200) * np.exp(-x / .018) * .9 + pa(r.standard_normal(len(x)), 400) * np.exp(-x / .04) * 1.2
def derrumbe(k, seg, sem=3):
    y = np.zeros(n(seg + .3)); r = np.random.default_rng(sem)
    for i, u in enumerate(np.sort(r.beta(1.3, 2, k)) * seg): b = bloque(r.uniform(95, 260), 50 + i) * r.uniform(.35, 1); j = n(u); y[j:j + len(b)] += b[:len(y) - j]
    return y
def cubica(x, paso=9, bits=14): x = est(x); i = (np.arange(len(x)) // paso) * paso; q = x[i] / np.abs(x).max(); return pa(np.round(q * bits) / bits, 9000)
def arenilla(seg, sem=1):
    """un puñado de arena que cae: granos sueltos sobre un siseo"""
    r = np.random.default_rng(sem); x = tt(seg); e = np.interp(x, [0, seg * .12, seg * .5, seg], [0, 1, .5, 0]); y = pbanda(r.standard_normal(len(x)), 2400, 9000) * e * .5; k = tt(.006)
    for t in seg * r.beta(1.4, 2.2, int(260 * seg)): i = n(min(t, seg - .01)); y[i:i + len(k)] += (r.standard_normal(len(k)) * np.exp(-k / .0012) * r.uniform(.2, 1.4))[:len(y) - i]
    return y
def sello(f=150): x = tt(.5); return pa(barrido(f * 1.6, f * .5, .5, .03), 900) * np.exp(-x / .09) * 1.3 + np.pad(bloque(f * 1.9, 71), (0, n(.5) - n(.22))) + tin(f * 9, .5, .5) * .12

def tono(hz=587.33, voz='movil', par=((0, .17), (.22, .3)), salto=1.4983):
    """la llamada: dos notas, re y la. En el móvil es un tono; en cada mundo la toca lo que haya allí, y en grave es la voz del dragón"""
    y = np.zeros(n(par[1][0] + par[1][1] + (.5 if voz in ('campana', 'piedra', 'madera') else .06))); r = np.random.default_rng(5)
    for (a, d), f in zip(par, (hz, hz * salto)):
        x = tt(d); s = lambda k: np.sin(2 * np.pi * f * k * x); aire = np.interp(x, [0, .006, d * .7, d], [0, 1, .8, 0])
        z = dict(movil=lambda: (s(1) + .5 * s(2) + .2 * s(3)) * aire, campana=lambda: tin(f, .7, .3), piedra=lambda: junta(.35, [(0, tin(f, .35, .5) * .8), (0, bloque(f / 2, 9, .1) * .25)]), madera=lambda: junta(.3, [(0, tin(f, .3, .05)), (0, bloque(f / 2, 8, .06) * .2)]), ocho=lambda: signal.square(2 * np.pi * f * x, .25) * aire * .6,
            sierra=lambda: pa(signal.sawtooth(2 * np.pi * f * x) + signal.sawtooth(2 * np.pi * f * 1.008 * x), 2600) * aire, guitarra=lambda: pa(np.tanh(4 * (signal.sawtooth(2 * np.pi * f * x) + signal.sawtooth(np.pi * f * x))), 3000) * aire, radio=lambda: pbanda(np.tanh(3 * s(1)), 500, 2600) * aire,
            fiera=lambda: pa(np.tanh(2.5 * signal.sawtooth(2 * np.pi * f * x + 1.2 * np.sin(2 * np.pi * 24 * x)) * (1 + .6 * np.sin(2 * np.pi * 24 * x)) + pa(r.standard_normal(len(x)), 500) * 2), max(500, f * 7)) * np.sin(np.pi * np.clip(x / d, 0, 1)) ** .6)[voz]()
        i = n(a); z = z[:len(y) - i]; y[i:i + len(z)] += z
    return y
def deprisa(x, k): return Q.deprisa(mono(x), k)

def encima(y, x, a):
    """suma x sobre y a partir de a, sin pasarse de su largo"""
    k = n(a); x = x[:len(y) - k]; y = y.copy(); y[k:k + len(x)] += x; return y
def junta(seg, L):
    """[(segundo, audio)] en una sola toma, en mono"""
    y = np.zeros(n(seg))
    for t, x in L: i = n(t); x = x[:max(0, len(y) - i)]; y[i:i + len(x)] += x
    return y
def carta(s, color, nivel=-14):
    """su carta: entra en tres décimas, se planta y brilla. Plata, un filo; oro, campanas; prisma, un arco entero"""
    x = tt(1.6); r = np.random.default_rng(len(color)); y = np.zeros((n(1.6), 2)); S.mete(y, est(soplo(.34, 700, 6500, .85)), 0, .9); S.mete(y, est(pa(golpe(0, .1, .6, 91, .8), 500)) * 1.1, .28); S.mete(y, est(bloque(420, 92, .12)), .28, .5)
    for i, k in enumerate(dict(plata=('A5', 'D6'), oro=('D5', 'F#5', 'A5', 'D6'), prisma=('D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'F#6', 'A6'))[color]): S.mete(y, paneo(oro(k, 1.1), r.uniform(-.7, .7)), .29 + .035 * i, .75)
    E('carta', 'carta-' + color, y, s, nivel, golpe=.28, eco=.4, sal=.4)
CAMPANAS = ['D5', 'A4', 'D5', 'F#5', 'E5', 'A5', 'D6', 'D6']
def si(k, s):
    """el sello de cada sí: con cada uno suena una campana más, y pesa más"""
    y = np.zeros((n(1.6), 2)); [S.mete(y, oro(q, 1.2) * (.5 + .5 * j / max(1, k)), .035 * j) for j, q in enumerate(CAMPANAS[:k + 1])]; E('marcador', 'sello', sello(), s, -15 + .6 * k, eco=.4, sal=.1); E('marcador', f'si{k + 1}', y, s + .03, -17.5 + .6 * k, eco=.7, sal=.4)

def monta(T, FD):
    """FD: las fuentes sueltas del dragón, ya leídas (convocados.py). Una escena detrás de otra; todos los segundos cuentan desde que empieza la suya"""
    g, r = T['golpes'], np.random.default_rng(62); w = lambda k: r.standard_normal(n(k)); sube = lambda k, p=2.: np.linspace(0, 1, n(k)) ** p; L = lambda k: dura(T, k)
    cama = lambda f, nom, x, a, z, niv, ent=.3, sal=.3, **o: E(f, nom, x, a, niv, curva=[[a, 0], [a + ent, 1], [z - sal, 1], [z, 0]], ent=.004, sal=.004, **o)
    ala = lambda f, k, s, niv, vel=1., eco=.5: E(f, f'aletazo-{k}', FD[f'ala{k}'], s, niv, golpe=.4, vel=vel, eco=eco)
    pasa = lambda f, s, niv, vel=1.: E(f, 'dragon-pasa', FD['paso_golpe'], s, niv, golpe=1.2, vel=vel, eco=.5, sal=.4)
    # el grupo: un mensaje, y nadie contesta. El botón, y el tono de llamada
    escena('grupo'); q = g['grupo']; Z = L('grupo'); cama('aire', 'cuarto', pa(w(Z + .2), 300) + pbanda(w(Z + .2), 90, 180) * .8, 0, Z, -45, 1.2, .1, eco=0)
    y = junta(.9, [(u, tin(f, .5, .15) * v) for u, f, v in ((0, 1174.7, 1.), (.09, 1760, .8))]); E('chat', 'mensaje', y + pa(np.pad(bloque(240, 11, .12), (0, n(.9) - n(.12))), 1500) * .5, q['mensaje'], -20, eco=.3)
    # «va», «va», «va»: el mismo aviso, un escalón más arriba cada vez y a compás, con un golpecito de nudillo debajo. El quinto se queda pidiendo la tónica, y lo que llega es la foto de Álvaro; la tónica es su «voy»
    def globo(f, k): return junta(.55, [(0, tin(f, .4, .15)), (.05, tin(f * 1.4983, .4, .15) * .7)]) + np.pad(bloque(170 + 20 * k, 12 + k, .14), (0, n(.55) - n(.14))) * (.7 + .15 * k)
    for i, t in enumerate(q['vas']): E('chat', f'va{i + 1}', globo((587.3, 659.3, 740., 880., 987.8)[i % 5], i), t, -21 + .7 * i, eco=.3)
    y = junta(.7, [(0, tin(622.3, .4, .3)), (.05, tin(880., .5, .3) * .8)]) + np.pad(bloque(120, 17, .2), (0, n(.7) - n(.2))); E('chat', 'foto', y, q['foto'], -20, eco=.3)      # un tritono: algo no va bien
    t = q['abre']; E('chat', 'obturador', junta(.3, [(0, bloque(900, 18, .05) * .8), (.075, bloque(620, 19, .07))]), t, -19, eco=.2); E('vater', 'azulejos', pbanda(w(q['cierra'] - t), 110, 420), t + .02, -36, eco=.6, ent=.02, sal=.02)
    u = tt(.34); v = pa(signal.sawtooth(2 * np.pi * np.cumsum(np.interp(u, [0, .1, .34], [118, 96, 71]) * (1 + .12 * np.sin(2 * np.pi * 27 * u))) / SR), 900) * np.interp(u, [0, .02, .25, .34], [0, 1, .8, 0]); E('vater', 'apuro', v, t + .45, -21, eco=.9); y = junta(1., [(0, mono(plop())[:n(.16)] * 1.2), (.05, mono(FD['gota2'])[:n(.5)] * .8), (.21, mono(FD['gota4'])[:n(.5)] * .5)]); E('vater', 'chof', y, t + 1.05, -17, eco=1.)
    E('chat', 'una-vez', junta(.35, [(0, soplo(.22, 3200, 500, .3)), (.2, bloque(420, 20, .1) * .5)]), q['cierra'], -23, eco=.2); E('chat', 'voy', globo(1174.7, 3), q['voy'], -18, eco=.3)
    # Jordi escribe… y lo deja. Salta el reloj y no ha venido nadie: dos tictacs secos
    for a in np.arange(q['escribe'], q['deja'] - .1, .42): E('chat', 'escribe', bloque(1100, 21, .04) * .6, a, -34, eco=.1)
    E('chat', 'deja-de-escribir', pa(tin(392, .3, .2), 1200), q['deja'], -30, eco=.2); y = junta(.6, [(0, bloque(1500, 22, .04)), (.16, bloque(1150, 23, .04) * .9), (.16, tin(2100, .3, .1) * .2)]); E('chat', 'reloj', y, q['reloj'], -22, eco=.4)
    E('chat', 'boton', bloque(520, 12, .12) * .7 + pa(bloque(130, 13, .12), 600), q['pulsa'], -19, eco=.3); E('chat', 'tono', tono(), q['pulsa'] + .05, -17, eco=.3)      # el tono de llamada: dos notas, y son el dragón
    E('paso', 'aros', soplo(4.2, 200, 3200, .29), q['pulsa'] - .3, -23, eco=.5, sal=.8)      # los aros del botón se abren, dentro está el valle, y se van con el eco
    # la cascada, épica desde el primer segundo: las pistas del plano del dragón, tal cual y sin balón
    escena('cascada'); Z = L('cascada'); a, b = g['cascada']['tono'], g['cascada']['rompe']      # el tono rebota en el valle, se hace grave detrás del agua y es el rugido, siempre al mismo paso
    E('valle_eco', 'tono-valle', pa(tono(par=((0, .2), (.26, .5))), 2600), a, -16, eco=1.1, sal=.1);
    c_ = g['cascada']['agua']; [E('valle_eco', 'toca-agua', junta(.7, [(0, tin(587.33, .5, .1) * .6), (.02, mono(FD['gota2'])[:n(.5)])]), t, -23 + 2 * i, vel=1 - .12 * i, eco=.9) for i, t in enumerate(c_[:2])]; E('valle_eco', 'toca-hondo', junta(1.4, [(0, mono(golpe(0, .2, .9, 78, 1.3))[:n(1.2)]), (.03, mono(FD['gota4'])[:n(.5)] * .7)]), c_[2], -17, eco=.8, sal=.4)      # los aros del tono dan en el agua; con el último se queda la sombra
    E('bestia', 'tono-hondo', tono(146.83, 'fiera', ((0, .3), (.36, .7))), c_[2], -14, eco=.7, sal=.2); E('bestia', 'tono-rugido', tono(73.42, 'fiera', ((0, .42), (.48, 1.3))), b, -10, eco=.8, sal=.3)
    for f, k in (('agua_real', 'agua'), ('bestia', 'presencia'), ('estallido', 'estallido'), ('bestia', 'alas'), ('bestia', 'rugido'), ('bestia', 'paso')): x = FD['cascada-' + k]; E(f, 'cascada-' + k, x, 0, momento(x), curva=[[0, 1], [Z - .3, 1], [Z, 0]] if k == 'agua' else None, eco=0, sal=.01)
    a = g['nubes']['rompe']; y = np.zeros((n(3.2), 2)); S.mete(y, est(soplo(1.75, 150, 2600, .8)) * 1.3, 0); S.mete(y, est(pa(w(a + .1), 420) * np.interp(tt(a + .1), [0, .08, a, a + .1], [0, 5, 5, 0])), 1.4)      # hacia arriba, por debajo del dragón; dentro de la nube todo es sordo
    E('paso', 'sube', y, Z, -17, golpe=1.4, eco=.25, sal=.3); [E('bestia', f'remonta-{k}', FD[f'ala{k}'], Z - d, niv, golpe=.4, eco=.5) for k, d, niv in ((3, 1.1, -15), (2, .4, -12))]
    # las nubes: aire grande y alas; al inclinarse, un aletazo enorme lo tapa todo
    escena('nubes'); q = g['nubes']; Z = L('nubes'); a = q['rompe']; E('paso', 'rompe-nube', encima(est(golpe(0, .3, 1., 77, 2.)) * .8, est(soplo(1.6, 2600, 500, .12)), 0), a, -14, golpe=.1, eco=.35, sal=.6); E('nubes', 'gotas-nube', junta(a + .3, [(t, tin(f, .12, .2) * v) for t, f, v in zip(np.sort(r.uniform(0, a, 16)), r.uniform(1500, 3800, 16), r.uniform(.2, 1, 16))]), .02, -31, eco=.3); cama('aire', 'aire-nubes', viento(Z + .1, .4, 7) + pb(np.stack([w(Z + .1)] * 2, 1), 2600) * .014, a - .1, Z, -27, .2, .1); [ala('nubes', k, t, niv) for k, t, niv in ((2, .9, -15), (3, 2.3, -16), (2, 3.7, -16), (4, 5., -15))]
    for i, t in enumerate((1.5, 3.1, 4.5)): E('nubes', 'abre-nube', pb(soplo(1.2, 260, 2400, .4), 3200) if i == 0 else None, t, -23, golpe=.45, vel=1 + .08 * i, eco=.5, sal=.3)
    E('nubes', 'jadea', lento(FD['rugido'], 1.9), q['inclina'] + .1, -23, golpe=.1, eco=.5, sal=.3); E('paso', 'aletazo-tapa', encima(est(mono(lento(FD['ala2'], .55))), est(soplo(1.8, 90, 1300, .4)) * .8, .0), Z, -10, golpe=.7, eco=.3, sal=.4)
    # el desierto, a ras: revienta la cresta de una duna y sigue, soltando arena, hasta que otra duna tapa el cuadro
    escena('desierto'); q = g['desierto']; Z = L('desierto'); cama('aire', 'aire-arena', viento(Z + .1, .3, 6) + pb(np.stack([w(Z + .1)] * 2, 1), 5000) * .012, 0, Z, -28, .4, 1.5); [ala('rasante', k, t, niv) for k, t, niv in ((3, 1., -17), (2, 2.4, -14), (4, 3.8, -13), (3, 6.2, -16), (2, 7.7, -17), (4, 9.2, -19))]; pasa('rasante', q['cresta'] + .1, -13)
    y = arenilla(2.4, 71) * np.interp(tt(2.4), [0, .5, 2.4], [1, .6, 0]); E('cresta', 'revienta', encima(est(mono(golpe(0, .35, 1.1, 72, 2.4))), est(y) * 1.2, .01), q['cresta'], -11, eco=.5, sal=.5); E('cresta', 'salpica', arenilla(1.5, 73), q['cresta'] + .75, -24, eco=.2, sal=.6)
    E('rasante', 'suelta-arena', arenilla(3.2, 74) * np.interp(tt(3.2), [0, .4, 2.4, 3.2], [0, 1, .7, 0]), q['baja'], -29, eco=.1, sal=.2)
    E('paso', 'duna-tapa', encima(est(soplo(3., 420, 90, .43) * 1.2), est(arenilla(3., 75) * np.interp(tt(3.), [0, 1.3, 3.], [0, 1, 0])) * .5, 0), Z, -17, golpe=1.3, eco=.3, sal=.5)      # una sombra que sube, y al otro lado es de noche
    # el pueblo de noche: el dragón baja planeando, soltando arena, y se tira a la poza
    escena('pueblo'); q = g['pueblo']; cama('noche', 'pueblo', largo(FD['pueblo'], 8.6), 0, 8.5, -29, 1.5, .3); ala('planea', 3, 1.7, -23, .9); E('planea', 'cae-arena', arenilla(5.4, 76) * np.interp(tt(5.4), [0, 1., 3.6, 5.4], [0, .5, 1, .3]), .3, -29, eco=.4, sal=.3); pasa('planea', q['pasa'], -17, .9); ala('planea', 4, q['pasa'] + 1.6, -20, .92); E('planea', 'zambullida', FD['zambullida'], q['zambulle'], -11, golpe=.1, eco=.6, sal=.2); E('tierra', 'chapuzon', pa(golpe(0, .2, .9, 141, 1.2), 500), q['zambulle'], -16, eco=.4, sal=.4); E('farolillos', 'farolillos', FD['farolillos'], q['pasa'] + .3, -24, golpe=.93, eco=.4); E('farolillos', 'farolillos', None, q['zambulle'] + .9, -23, golpe=.93, eco=.4)
    # Alex: agua quieta y teclas. Le cae arena en el café; nada; una mano
    escena('alex'); q = g['alex']; cama('termas', 'termas', largo(trozo('termas', 1), 30.4), 0, q['para'], -30, .3, .02); cama('portatil', 'teclas', np.concatenate([trozo('teclas', .1, .75), np.zeros((n(.5), 2)), trozo('teclas', .1, .6), np.zeros((n(.7), 2)), trozo('teclas', .1, .75)]), q['teclea'], q['teclea'] + 2.4, -26, .02, .1, eco=.3)
    E('taza', 'plop', np.pad(mono(plop()), (0, n(.5)))[:n(.6)] + np.pad(tin(1175, .5, .2) * .3, (n(.05), n(.05)))[:n(.6)], q['plop'], -17, golpe=.05, eco=.6); [E('taza', f'gota-{i + 1}', FD[f'gota{i + 1}'], q['plop'] + .28 + .14 * i, -31 - 2 * i, vel=1.5, eco=.6) for i in range(2)]
    # el dragón, a remojo: vapor, unas burbujas que no son suyas y Alex saliendo del agua como si nada
    vapor = pb(pa(mono(lento(trozo('bufido', 0, .8), .55)), 5200), 500); E('remojo', 'vapor', vapor, q['suspira'], -22, golpe=.05, eco=.5, sal=.4)
    y = junta(1.7, [(t, np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 2.1, n(.09))) / SR) * np.sin(np.pi * tt(.09) / .09) * v) for t, f, v in zip(np.sort(1.5 * r.beta(1.3, 1.1, 22)), r.uniform(230, 620, 22), r.uniform(.3, 1, 22))]); E('taza', 'burbujas', y, q['burbujas'], -22, eco=.5, sal=.2)
    E('taza', 'chorrea', junta(1.8, [(t, mono(FD[f'gota{i % 4 + 1}'])[:n(.4)] * v) for i, (t, v) in enumerate(zip(np.sort(1.3 * r.beta(1., 2., 14)), r.uniform(.3, 1, 14)))]), q['bandeja'], -25, eco=.6, sal=.2); E('alex', 'asoma', pa(mono(est(FD['salida'])), 4200)[:n(1.6)], q['asoma'], -20, golpe=.35, vel=1.25, eco=.5, sal=.5); E('taza', 'chorrea', None, q['asoma'] + .35, -25, vel=.9, eco=.6)
    E('taza', 'hilo', pb(arenilla(1., 73), 1500), q['hilo'], -27, eco=.4, sal=.2); E('alex', 'mano-moja', pa(est(FD['gota2']), 3000), q['cinco'], -23, eco=.6); E('remojo', 'resopla-agua', encima(est(junta(1.9, [(0, mono(trozo('bufido', 0, .8)) * .8)])), est(y), .35), q['resopla'], -18, eco=.5, sal=.4)
    E('portatil', 'gira', junta(.5, [(0, pbanda(w(.3), 700, 3000) * np.sin(np.pi * tt(.3) / .3) * .4), (.3, bloque(310, 74, .15) * .5)]), q['portatil'], -24, golpe=.3, eco=.3); E('alex', 'mano-moja', None, q['sello'] - .45, -24, eco=.6); si(0, q['sello']); carta(q['carta'], 'plata'); E('portatil', 'teclas-2', trozo('teclas', .1, .75), q['sello'] + .55, -29, eco=.3)
    t = q['salta']; E('remojo', 'salida-agua', FD['salida'], t + .15, -13, golpe=.35, eco=.5, sal=.5); ala('remojo', 2, t + .4, -15)      # salta del agua hacia la pantalla, y en el aire se para el tiempo
    u = tt(.17); f = np.repeat(np.linspace(1250, 420, 7), -(-len(u) // 7))[:len(u)]; gota = signal.square(2 * np.pi * np.cumsum(f) / SR) * np.exp(-u / .035) * .35 + bloque(300, 77, .17) * 1.1; E('gota', 'gota-cubo', gota, q['abre'], -14.5, eco=0, sal=.03)
    M = .55; q3 = np.random.default_rng(35); y = np.zeros((n(M + 1.1), 2)); ts = np.concatenate([M * q3.beta(1.6, 1.0, 60), M + q3.exponential(.22, 20)])      # una sola; un respiro, y detrás todas
    for t in ts:
        if t < M + .8: v = q3.uniform(.6, 1.9); S.mete(y, paneo(np.interp(np.arange(0, len(gota) - 1, v), np.arange(len(gota)), gota), q3.uniform(-.9, .9)), t, q3.uniform(.25, 1) * (.6 + .5 * min(1, t / M)))
    S.mete(y, est(derrumbe(30, M, 36)) * .8, 0); agua = y      # el agua sigue parada, hecha bloques, hasta que arranca el tiempo en la escena siguiente
    # cubos: sale del agua, se mira la garra (silencio) y vuela sobre lo que habéis construido
    escena('cubos'); q = g['cubos']; a, k = q['tiempo'], q['garra']; E('gota', 'gotas-cubo', agua, a, -13, eco=0, sal=.3); cama('bloques', 'bloques', largo(FD['cubos'], 11.8), 0, 11.6, -34, .3, .1); E('poza', 'salida-agua', None, a + .02, -13, golpe=.35, eco=.5, sal=.5); E('dragon', 'jadea', None, a + 1., -18, golpe=.1, eco=.5); pix = junta(.42, [(i * .05, signal.square(2 * np.pi * (330 * 2 ** (i * 5 / 12 % 2)) * tt(.045)) * .3 + bloque(170 + 30 * i, 60 + i, .05)[:n(.045)]) for i in range(8)]); E('miragarra', 'se-pixela', pix, k - .95, -16, eco=.3)
    u = tt(.38); f = 105 * (1 + .75 * np.clip((u - .14) / .2, 0, 1) ** 1.4); eh = pa(signal.sawtooth(2 * np.pi * np.cumsum(f * (1 + .05 * np.sin(2 * np.pi * 27 * u))) / SR), 900) * np.interp(u, [0, .03, .12, .15, .19, .32, .38], [0, 1, .8, .1, 1, .9, 0]) + mono(cubica(trozo('bufido', 0, .38), 12, 10))[:len(u)] * np.exp(-u / .12) * .5; E('miragarra', 'eh', eh, k - .38, -15, eco=.4)      # «¿eh?», en dragón, y ya no suena nada más hasta que arranca a volar
    a = q['vuela']; cubos = cubica(cinta(FD['aletazo'], .85), 22, 7); [E('vuela', 'ala-cubos', cubos, a + t, niv, golpe=.36, eco=.5) for t, niv in ((.1, -15), (1.3, -17), (2.5, -18), (3.7, -20))]; cama('aire', 'viento', soplo(4.8, 500, 900, .5) + pbanda(w(4.8), 250, 1500) * .22, a, 11.6, -26, .3, .4)
    # Pol: clac. Nada. Y la torre
    escena('pol'); q = g['pol']; t = q['bloque']; E('pol', 'cae-arena', junta(.9, [(0, bloque(150, 41) * .9), (.03, arenilla(.8, 75) * .5)]), t, -17, eco=.5, sal=.2); cama('bloques', 'bloques', None, 0, 11.7, -36, .1, .6); cama('aire', 'viento-alto', viento(7.6, .2, 31), 0, 7.45, -33, .3, .1); E('pol', 'clac', bloque(230, 2) + pa(bloque(170, 9), 2400) * .5, q['clac'], -13.5, eco=.6)
    y = np.pad(bloque(150, 41), (0, n(3.2) - n(.22))) * 1.2; d = derrumbe(130, 2.1, 44); y[n(.25):n(.25) + len(d)] += d[:len(y) - n(.25)]; y += np.pad(arenilla(2.8, 45), (n(.2), n(.4)))[:len(y)] * .8 + pa(w(3.2), 130) * np.interp(tt(3.2), [0, .3, 1.8, 3.2], [0, 1, .8, 0]) * 3; E('torre', 'torre-cae', y, q['cae'], -10, eco=.7, sal=.6)
    E('pol', 'pulgar', derrumbe(5, .3, 46), q['sello'] - .4, -23, eco=.4); si(1, q['sello']); carta(q['carta'], 'oro'); [E('torre', 'pica-abajo', pa(np.pad(bloque(150, 30), (0, n(.02))) + tin(1500, .24, 1.)[:n(.24)] * .5, 1500) if i == 0 else None, q['pica'] + .55 * i, -21, eco=1.) for i in range(3)]; a = q['agujero']; ala('tierra', 2, a + .1, -17); u = tt(2.4); E('paso', 'cae-agujero', (pbanda(w(2.4), 250, 1800) + pb(w(2.4), 1800) * .4 * (u / 2.4)) * np.interp(u, [0, .3, 1.9, 2.4], [0, .3, 1, 0]) + silbido(2.4, 1700, 420) * .3 * np.interp(u, [0, .1, 2.4], [0, 1, .3]), a, -15, eco=.2, sal=.05)
    # Joan: el pasillo infinito. El pico da en arena y suena a arena
    escena('joan'); q = g['joan']; bur = pa(w(22.8), 170) * 1.6
    for _ in range(56): f = r.uniform(90, 230); u = tt(.13); i = n(r.uniform(0, 22.6)); bur[i:i + len(u)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * u / .13)) / SR) * np.exp(-((u - .06) / .03) ** 2) * r.uniform(.4, 1)
    cama('lava', 'lava', bur, 0, 22.6, -28, 1.5, .2); [E('pico', f'pico{i % 3 + 1}', np.pad(tin(1500 + 170 * (i % 3), .2, 1.) * .5, (0, n(.02))) + bloque((150, 170, 135)[i % 3], 30 + i % 3), t, -15.5 + .2 * i, eco=.7) for i, t in enumerate(q['picos'])]; d = derrumbe(40, 1., 76); E('encajado', 'encaja', junta(1.8, [(0, mono(golpe(0, .4, 1., 142, 1.4))[:n(1.4)]), (.02, d * .8), (.25, goma(.5) * .5)]), q['encaja'], -12, eco=.6, sal=.4)
    E('pico', 'pico-arena', np.pad(pa(bloque(120, 9), 900), (0, n(1.2) - n(.22))) + np.pad(arenilla(1.1, 9), (0, n(.1))) * .7, q['arena'], -14, eco=.4, sal=.3); E('ana', 'manga', soplo(.35, 700, 2600, .4), q['senala'], -25, golpe=.15, eco=.4); E('ana', 'portal', pbanda(w(1.1), 180, 1400) * np.sin(np.pi * tt(1.1) / 1.1) ** 2 * (.6 + .4 * np.sin(2 * np.pi * 9 * tt(1.1))), q['senala'] + 1.7, -24, eco=.6, sal=.2)
    y = np.zeros((n(.9), 2)); [S.mete(y, (bloque(210 + 60 * i, 31 + i, .2) * .8 + tin(1240 + 330 * i, .2, .7) * .7) * v, u) for i, (u, v) in enumerate(((0, 1.), (.21, .6), (.34, .4), (.42, .25)))]; E('pico', 'suelta-pico', y, q['suelta'], -13, eco=.8, sal=.2); si(2, q['sello']); carta(q['carta'], 'plata'); E('encajado', 'tira', goma(.8), q['tira'], -20, vel=.8, eco=.4); E('encajado', 'sale-de-golpe', junta(1.1, [(0, mono(plop())[:n(.5)] * 1.), (.03, derrumbe(18, .7, 77) * .6)]), q['plop'], -14, golpe=.02, eco=.6, sal=.2)      # tira, tira, y sale como un corcho
    [E('pies', f'paso{i % 2 + 1}', bloque((120, 140)[i % 2], 33 + i % 2, .12), q['corre'] + .08 + i * .13, -20, eco=.5) for i in range(7)]; E('paso', 'latigazo', soplo(.7, 350, 5200, .55) + soplo(.7, 200, 700, .55) * .5, L('joan'), -14, golpe=.38, eco=.3)
    # Ana: una galleta, otra, y la última con arena
    escena('ana'); q = g['ana']; cama('prado', 'pradera', largo(trozo('prado', .5, 6.5), q['nada']), 0, q['nada'], -31, .2, .1)
    for i, (t, c) in enumerate(zip(q['galletas'], q['crece'])): E('ciervo', f'crunch{i + 1}', trozo('mordisco', (.27, .97)[i], .34), t, -18, vel=1.1 - .12 * i, eco=.4); E('ciervo', f'hincha{i + 1}', goma((.5, .8)[i]), c, -19 + i, vel=1.2 - .3 * i, eco=.4); E('ciervo', 'pof', plop(), c + .45, -21 + i, vel=.75 - .15 * i, golpe=.05)
    E('sentado', 'portal', None, q['sale'], -21, vel=.8, eco=.5); E('sentado', 'se-sienta', pa(golpe(0, .15, .7, 143, 1.), 380), q['sienta'], -17, eco=.3, sal=.3); E('sentado', 'vapor', None, q['suspira'], -22, vel=.9, eco=.4); E('ana', 'arena-galleta', arenilla(.8, 57), q['ultima'], -24, eco=.3, sal=.2); t = q['muerde']; E('ciervo', 'crunch1', None, t, -19, vel=.85, eco=.4); E('ana', 'arena-galleta', None, t + .35, -25, vel=1.3, eco=.3); E('ciervo', 'hincha2', None, q['nada'] - .75, -17, vel=.62, eco=.3); p = q['pum']; u = tt(1.3); E('paso', 'sale-volando', silbido(1.3, 620, 2100) * np.interp(u, [0, .1, 1.3], [0, 1, 0]) * .6, p + .2, -20, eco=.5, sal=.3); E('pum', 'pum', golpe(0, .9, 1.6, 64, 2.2), p, -9, sal=1.); x = trozo('petardo1', .0, 1.6); E('pum', 'petardo', x, p, -14, golpe=ataque(x)); E('pum', 'confeti', trozo('confeti', .08, 1.2), p, -15, golpe=.02)
    y = np.zeros((n(3.4), 2))
    for t in np.sort(np.concatenate([.3 + .9 * r.beta(2, 2, 34), .8 + 2.2 * r.beta(1.1, 2.4, 50)])): b = bloque(r.uniform(260, 620), int(r.integers(1, 40)), .09) * .8 + pb(r.standard_normal(n(.09)), 1500) * np.exp(-tt(.09) / .008) * .5; S.mete(y, paneo(b, r.uniform(-.95, .95)), t, r.uniform(.15, .8))
    E('galletas', 'llueven', y, p, -19.5, eco=.4, sal=.6); si(3, q['sello']); carta(q['carta'], 'oro'); y = np.zeros((n(1.7), 2)); [S.mete(y, paneo(np.sin(2 * np.pi * r.choice([1175, 1480, 1760, 2349, 2960, 3520]) * tt(.5)) * np.exp(-tt(.5) / .12), r.uniform(-1, 1)), 1.15 * i / 40, r.uniform(.2, .8)) for i in range(40)]; E('galletas', 'luces', y, q['luces'], -21, eco=.8, sal=.4)
    # Álvaro: de noche, sin manos
    escena('alvaro'); q = g['alvaro']; cama('calle', 'lluvia', largo(trozo('lluvia', 2), 17.4), 0, 17.2, -29, .4, .01); mo = largo(trozo('moto', 1.2, 4.6), 17.4); E('moto', 'moto', mo, 0, -19, curva=[[0, 0], [.6, 1], [6.4, .9], [q['cancion'], .8], [q['cancion'] + .4, .4], [q['moto'], .5], [q['salto'], .8], [q['freno'], .6], [q['freno'] + .3, 0]], ent=.05); u = tt(.9); E('moto', 'nace-motor', pa(signal.sawtooth(2 * np.pi * np.cumsum(np.interp(u, [0, .75, .9], [587.33, 62, 58])) / SR), 1800) * np.interp(u, [0, .15, .6, .9], [0, .5, 1, 0]), 0, -20, eco=.3)
    t = q['coge']; E('alvaro', 'llega', soplo(.8, 3800, 700, .8) + np.pad(arenilla(.6, 48), (0, n(.2))) * .3, t, -19, golpe=.62); E('alvaro', 'la-coge', bloque(330, 43, .2) * .6 + goma(.2) * .4, t, -16, eco=.4); E('alvaro', 'manos', goma(.3), 6.3, -21, eco=.3); si(4, q['sello'])
    # desde que suelta las manos manda la canción de Joan, y aquí solo queda lo que se ve: acelera, salta sobre la gente y frena
    v, z = q['moto'], q['salto']; u = tt(z - v + .5); f0 = np.interp(u, [0, .12, z - v, z - v + .1, z - v + .5], [70, 120, 215, 330, 250]); E('moto', 'acelera', pa(signal.sawtooth(2 * np.pi * np.cumsum(f0) / SR) + signal.sawtooth(2 * np.pi * np.cumsum(f0 * .503) / SR) * .7 + w(len(u) / SR)[:len(u)] * .25, 2400) * np.interp(u, [0, .06, z - v, z - v + .5], [0, 1, .9, 0]), v, -17, eco=.3, sal=.1)
    E('paso', 'salta', soplo(1.1, 300, 5200, .45), z, -17, golpe=.2, eco=.4, sal=.2); k = q['freno']; u = tt(.7); E('moto', 'derrapa', (np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, .7], [1350, 820]) * (1 + .02 * np.sin(2 * np.pi * 31 * u))) / SR) * .35 + pbanda(w(.7), 900, 4200)[:len(u)] * .9) * np.interp(u, [0, .02, .45, .7], [0, 1, .7, 0]), k, -18, eco=.4); E('moto', 'aterriza', bloque(95, 61, .3) + goma(.3) * .3, k, -15, eco=.4)
    cama('publico', 'publico', largo(trozo('publico_rave', .3, 4.55), 17.2 - z + .2), z, 17.2, -25, .25, .02); carta(q['carta'], 'oro', -12)
    # Mati: la lluvia parada en el aire; la coge sin mirar
    escena('mati'); q = g['mati']; y = np.zeros((n(3.4), 2)); [S.mete(y, paneo(tin(r.uniform(2400, 6200), .5, .1), r.uniform(-1, 1)), r.uniform(0, 2.4), r.uniform(.1, .6)) for _ in range(22)]; E('azotea', 'lluvia-quieta', y, .95, -29, eco=.9, sal=.4); t = q['coge']; E('mati', 'llega', None, t, -19, golpe=.62); E('mati', 'caza', bloque(260, 72, .2) + tin(1900, .2, .6) * .5, t, -13, eco=.7); E('letras', 'letra1', Q.metal(196), t + .12, -20, sal=.4)
    carta(q['carta'], 'prisma', -12.5); k = q['careta']; E('mati', 'careta', crac(), k, -11, sal=.2); E('letras', 'poder', golpe(0, .9, 1.6, 37, 1.6), k, -12, sal=.8); E('letras', 'letra2', Q.metal(165), k + .45, -20, sal=.4); s = q['stand']; E('stand', 'aura', Q.aura(q['sello'] - s), s, -16, ent=.05, sal=.03); E('stand', 'stand', golpe(0, .7, 1.5, 34, 2.), q['sello'], -10.5, sal=.8); si(5, q['sello']); E('letras', 'letra3', Q.metal(110), q['sello'] + .7, -19, sal=.4)
    M = L('mati') - q['empuja']; y = soplo(M, 260, 5200, .85); x = np.interp(tt(M)[:len(y)], [M * .6, M], [0, 1]); E('paso', 'empuja', y * (1 - x) + pb(y, 3200) * x, q['empuja'], -13, eco=.2, sal=.02); E('letras', 'empujon', golpe(0, .5, .8, 38, 1.2), q['empuja'], -13, eco=.4, sal=.5)      # cada vez más alto, hasta que no queda aire
    # Lucas, en órbita
    escena('lucas'); q = g['lucas']; x = tt(23.4); zum = sum(np.sin(2 * np.pi * f * x + i) * v for i, (f, v) in enumerate(((55, 1), (110.4, .5), (165, .25), (331, .06)))) + pbanda(w(23.4), 200, 900) * .10; cama('nave', 'nave', zum, .5, 23.4, -34, .4, .02); cama('nave', 'respira', largo(pbanda(trozo('respiracion', .15, 3.6), 250, 3200), 13.), .6, 12.8, -30, .2, .2); x = trozo('cinta', 1.9, 1.75); [E('cinta', 'cinta', x, t - .45, -19 - i, eco=.6, vel=1 + .12 * i) for i, t in enumerate(q['cinta'])]
    E('cinta', 'suelta-cinta', tin(840, .5, .5) * .6 + np.pad(soplo(.3, 2400, 700, .3), (0, n(.5) - n(.3))) * .5, q['suelta'], -17, eco=.6); y = junta(4.8, [(t, pa(tin(r.uniform(180, 700), .8, .6), 1400) * r.uniform(.3, .9)) for t in (.5, .9, 1.5, 1.9, 2.6, 3.3, 3.8)]); E('cohete', 'se-desarma', y, q['suelta'], -25, eco=.4, sal=.3)
    E('hinchado', 'mofletes', pa(goma(.7), 700), q['asoma'], -23, vel=.7, eco=.2, sal=.2); si(6, q['sello']); carta(q['carta'], 'oro', -12.5); u = tt(2.); y = (signal.sawtooth(2 * np.pi * np.cumsum(np.interp(u, [0, .15, 1.2, 2.], [520, 760, 430, 150]) * (1 + .09 * np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 2.], [23, 9])) / SR))) / SR) * .35 + pbanda(w(2.), 900, 5200) * .8) * np.interp(u, [0, .02, 1.3, 2.], [0, 1, .7, 0]); E('hinchado', 'se-deshincha', pa(y, 2600), q['escapa'], -21, golpe=.05, eco=.2, sal=.1)      # un globo, oído desde dentro del casco
    a = q['salta']; u = tt(2.); e_ = np.interp(u, [0, .2, 1.95, 2.], [0, .25, 1, 0]); E('cohete', 'gira', (pbanda(w(2.), 200, 1500) * (.35 + .65 * np.maximum(0, np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 2], [1.2, 3.4])) / SR)) ** 2)) * e_, a, -16, eco=.2, sal=.01)      # el trozo de cohete que gira: al cortar, es el kebab
    # Jordi: no hay música. Solo el kebab
    def kebab(z, sem, corta, cerca=0):      # cerca: hasta qué segundo estamos pegados a la carne; el cuchillo llega después
        a = 0; N = n(z); fr = pbanda(w(z - a), 2200, 9000) * (.5 + .5 * np.abs(pa(w(z - a), 9) / .02).clip(0, 1.4)); gr = np.zeros(N)
        for t in r.uniform(0, z - a - .03, int(60 * (z - a))): i = n(t); u = tt(.012); gr[i:i + len(u)] += r.standard_normal(len(u)) * np.exp(-u / .0025) * r.uniform(.5, 3)
        cp = [[0, 2.2], [cerca, 2.2], [cerca + 3, 1]] if cerca else [[0, 0], [.02, 1]]; E('plancha', f'plancha{sem}', fr * .5 + pb(gr, 900), 0, -24, curva=cp + [[z - .02, 1], [z, 0]], eco=.1 if cerca else .3, ent=.004, sal=.004); u = tt(.19)
        for i, t in enumerate(corta): E('cuchillo', f'corta{i % 2 + 1}', pbanda(r.standard_normal(len(u)), 2600 + 500 * (i % 2), 9000) * np.sin(np.pi * u / .19) ** 1.5 + tin(2900 + 260 * (i % 2), .19, .3) * .25, t, -19, golpe=.06, eco=.4)
    escena('jordi'); q = g['jordi']; kebab(21.45, 9, q['corta'], q['abre']); cama('noche_puesto', 'noche-puesto', viento(17.5, 0, 100), q['abre'], 21.4, -37, 3., .1);      # es el viento de la arena, muy lejos: aún no se sabe dónde está
    y = junta(.9, [(0, plop()[:n(.2)] * .5 if plop().ndim == 1 else mono(plop())[:n(.2)] * .5), (.05, pb(w(.8), 2600) * np.exp(-tt(.8) / .16) * (.4 + .6 * np.abs(pa(w(.8), 40) / .03).clip(0, 1.5)))]); E('cebolla', 'gota-grasa', y, q['gota'], -20, eco=.15, sal=.3)
    zumba = junta(.6, [(a, (signal.sawtooth(2 * np.pi * f * tt(d)) * .5 + pbanda(r.standard_normal(n(d)), 900, 3800) * (signal.square(2 * np.pi * f * tt(d)) > 0) * .5) * np.interp(tt(d), [0, .02, d - .02, d], [0, 1, 1, 0])) for a, d, f in ((0, .17, 140), (.22, .3, 158))])
    for t in np.arange(q['vibra'], q['tajo'] - .5, 1.3): v = t < q['cebolla'] - .2; E('cebolla', 'vibra' if v else 'vibra-tapada', zumba if v else pa(zumba, 420), t, -20 if v else -27, eco=.15); E('cebolla', 'tono-jordi' if v else 'tono-tapado', tono() if v else pa(tono(), 700), t, -27 if v else -32, eco=.2)      # su móvil: el mismo tono, y con la cebolla encima sigue
    y = junta(1.6, [(t, pbanda(w(.05), 700, 5200) * np.exp(-tt(.05) / .012) * r.uniform(.2, 1)) for t in 1.4 * r.beta(1.2, 1.6, 46)]); E('cebolla', 'mas-cebolla', y, q['cebolla'], -19, eco=.3, sal=.1)
    E('hoja', 'tajo', soplo(.55, 900, 8500, .62) + np.pad(tin(2300, .4, .8) * .5, (n(.15), 0))[:n(.55)], q['tajo'], -11, golpe=.34, eco=.3, sal=.1); E('paso', 'tajo-hondo', pa(golpe(0, .3, .9, 88, 1.4), 700), q['tajo'], -15, eco=.3, sal=.6)
    # la arena, enorme y pintada como una partida: cae una pareja, otra, otra y Lucas. Falta uno, y la sala espera
    def lumbre(N):
        f = pa(w(N), 420) * 2.2 + pbanda(w(N), 300, 2400) * (.5 + .5 * np.abs(pa(w(N), 7) / .015).clip(0, 1.8)) * .5; k = tt(.01)
        for t in r.uniform(0, N - .02, int(36 * N)): i = n(t); f[i:i + len(k)] += (r.standard_normal(len(k)) * np.exp(-k / .0018) * r.uniform(.5, 4))[:len(f) - i]
        return f
    def toques(L, d=.3, h=((1, 1.), (3.9, .35), (9.2, .1))): return junta(max(a for a, k, v in L) + d, [(a, sum(g * np.sin(2 * np.pi * 440 * 2 ** ((k - 69) / 12) * m_ * tt(d)) * np.exp(-tt(d) * (3 + 2 * m_) / d) for m_, g in h) * np.minimum(1, tt(d) / .0015) * v) for a, k, v in L])      # láminas de madera y metal: los avisos y las barras de la partida, hechos aquí
    aviso = junta(1.5, [(0, mono(golpe(0, .25, .5, 140, .9))[:n(.9)] * .5), (.02, toques([(0, 62, 1.), (.13, 69, .9), (.13, 57, .5)], 1.2))])
    puesto = derrumbe(26, .5, 108); cacharros = sum(np.pad(tin(700 + 410 * i, .4, .6), (n(.09 * i), n(.8) - n(.09 * i) - n(.4))) for i in range(5))
    escena('arena'); q = g['arena']; cama('arena', 'viento-arena', viento(23.2, 0, 101), 0, 23, -29, .6, .5); y = np.zeros((n(2.6), 2)); [S.mete(y, est(pa(golpe(0, .1, .8, 110 + i, 1.), 420)), .15 + .22 * i, .45 + .07 * i) for i in range(8)]; E('tierra', 'cunas', y, 0, -23, eco=.7, sal=.4)
    for i, t in enumerate(q['corta']): E('lejos', f'corta{i % 2 + 1}', None, t, -21, golpe=.06, eco=.6)      # Jordi, a lo suyo toda la escena
    E('lejos', 'plancha9', None, 0, -31, curva=[[0, 1], [20, 1], [21.3, 0]], eco=.2)
    # se enciende el portal, sale rodando escalera abajo y da con el puesto por detrás
    t = q['portal']; L = q['choca'] - t; E('rueda', 'portal-rojo', soplo(1.1, 90, 1500, .3) * 1.2 + pa(w(1.1), 200) * np.exp(-tt(1.1) / .3) * 2, t, -15, eco=.7, sal=.4); y = junta(L + .1, [(a, mono(golpe(0, .1, .35, 150 + i, .5))[:n(.35)] * (.5 + .12 * i)) for i, a in enumerate((.1, .27, .42, .56, .68, .79))]); E('rueda', 'escalera', y, t, -15, eco=.6); E('rueda', 'choca', mono(golpe(0, .3, 1.4, 156, 1.8)) + np.pad(puesto, (0, n(1.8) - len(puesto))) * .6, q['choca'], -11, eco=.6, sal=.5); E('rueda', 'cacharros', cacharros, q['choca'] + .05, -19, eco=.5); E('rueda', 'humea', pb(w(1.2), 3000) * np.exp(-tt(1.2) / .4), q['choca'] + .25, -27, eco=.4, sal=.4)
    E('rueda', 'abre-garra', junta(1., [(0, pa(goma(.5), 900) * .6), (.12, arenilla(.8, 157) * .6)]), q['abre'], -18, eco=.5, sal=.3)
    for i, t in enumerate(q['caen']): d = (golpe(0, .3 + .05 * i, 1.2, 120 + i, 1.8) + (np.roll(golpe(0, .3, 1.2, 130 + i, 1.8), n(.07), 0) * .8 if i < 3 else 0)); E(f'cae{i + 1}', 'vuela-carta', soplo(.5, 700, 5200, .85) if i == 0 else None, t - .5, -21, vel=1 + .06 * i, eco=.4); E(f'cae{i + 1}', f'cae{i + 1}', mono(d) + np.pad(arenilla(1.3, 121 + i), (n(.03), n(1.8) - n(1.3) - n(.03)))[:len(d)] * .35, t, -11.5 + .3 * i, eco=.6, sal=.6)
    for i, t in enumerate(q['caen']): E('marcador', 'retrato', toques([(0, 81, 1.), (.09, 86, .8)], .22), t + .3, -25, vel=(1, 1.0595, 1.1225, 1.1892)[i], eco=.3)      # se enciende su retrato
    E('marcador', 'aviso', aviso, q['aviso'], -17, eco=.5, sal=.4); y = junta(3., [(a, toques([(0, k, 1.)], .4) * v) for a, k, v in ((0, 57, 1.), (.5, 62, .5), (1., 57, .7), (1.5, 62, .35))]); E('mapa', 'espera', y, q['aviso'] + .8, -29, eco=.4, curva=[[0, 1], [q['portal'] - .2, 1], [q['portal'], 0]]); E('mapa', 'rueda', toques([(i * .3, (74, 69, 69, 69)[i % 4], (1, .5, .5, .5)[i % 4]) for i in range(10)], .12), q['caen'][3] + .5, -31, eco=.2, curva=[[0, 1], [q['falta'] - .05, 1], [q['falta'], 0]])      # la rueda del octavo hueco, que no acaba; con «falta Jordi» ya solo quedan el viento y el cuchillo
    v = q['falta']; E('marcador', 'falta', sello(120) + np.pad(lata(signal.square(2 * np.pi * 92 * tt(.36))), (n(.06), n(.5)))[:n(.5)] * .22, v, -14, eco=.5)
    for i, t in enumerate(q['pings']): E('mapa', 'ping', np.sin(2 * np.pi * 1174.7 * tt(.7)) * np.exp(-tt(.7) / .16) + np.sin(2 * np.pi * 2349.3 * tt(.7)) * np.exp(-tt(.7) / .07) * .4, t, -17 + i, eco=.5, sal=.2)
    E('paso', 'cae-mapa', soplo(1.6, 300, 5400, .92), 23 - 1.45, -15, eco=.2, sal=.05)
    # el dragón baja la cabeza y deja la arena en el mostrador. Jordi para de cortar: nada. «No puc», cebolla, y otra vez el cuchillo
    escena('contodo'); q = g['contodo']; kebab(q['para'], 10, q['corta']); t = q['aliento']; E('detras', 'aliento', pa(lento(trozo('bufido', 0, .8), .3), 1100), t, -17, curva=[[t, 0], [t + .9, 1], [t + 2.6, 0]], eco=.5); y = junta(3., [(t_, tin(r.uniform(2600, 5200), .3, .2) * r.uniform(.2, 1)) for t_ in .5 + 2. * r.beta(2, 2, 26)]); E('bombillas', 'bombillas', y, t, -27, eco=.4, sal=.3)
    E('puesto', 'cae-arena-real', junta(1.5, [(0, bloque(140, 158) * .5), (.02, arenilla(1.4, 159))]), q['arena'], -18, eco=.3, sal=.4); cama('arena', 'viento-puesto', viento(7.1, 0, 102), q['mira'], 14.3, -38, .5, .3)
    E('jordi', 'voz-feina', pb(trozo('voz_feina', *FEINA), 80), q['voz'], -13, golpe=.04, eco=.3, sal=.12); E('cebolla', 'mas-cebolla', None, q['cebolla'], -18, eco=.3); t = q['vuelve']; E('plancha', 'plancha10', None, t, -24, curva=[[t, 0], [t + .02, 1], [14.28, 1], [14.3, 0]], eco=.3); [E('cuchillo', f'corta{i % 2 + 1}', None, t + a, -19, golpe=.06, eco=.4) for i, a in enumerate((0, .3, .6))]
    # ocho de ocho: el fuego empuja a los siete hasta la barra; para Jordi, clientes; el cuchillo arriba
    escena('ocho'); q = g['ocho']; a, z = q['prende'], q['topan']; f = lumbre(13.); E('fuego', 'fuego-lejos', f, 0, -22, curva=[[a, 0], [a + .5, .7], [z - .1, 1.5], [z + .3, .5], [q['sello'], .35], [12.8, .5]], eco=.2, sal=.2); y = soplo(1.6, 180, 3200, .35) * 1.2; E('tierra', 'prende', encima(est(y), golpe(0, .5, 1., 140, 1.5) * .8, .05), a, -13, eco=.5, sal=.4); E('marcador', 'aviso', None, q['aviso'], -17, vel=.84, eco=.5); [E('cuchillo', f'corta{i % 2 + 1}', None, t, -21, golpe=.06, eco=.4) for i, t in enumerate(q['corta'])]
    y = junta(z - 3.1, [(t, pb(pa(w(.09), 900) * np.exp(-tt(.09) / .02), 60) * r.uniform(.4, 1)) for t in (z - 3.25) * r.beta(1.6, 1., 34)]); E('puesto', 'reculan', y, 3.1, -22, eco=.4); E('puesto', 'topan', encima(golpe(0, .25, .9, 160, 1.3), est(puesto) * .5, .01), z, -11, eco=.4, sal=.4); E('puesto', 'cacharros', None, z + .06, -18, vel=.85, eco=.5)
    E('jordi', 'voz-contodo', pb(trozo('voz_contodo', .30, .95), 80), q['voz'], -13, golpe=.04, eco=.3, sal=.12); E('cuchillo', 'cuchillo-arriba', tin(1760, 1.1, .5) + tin(3520, 1.1, .4) * .3, q['sello'], -17, eco=.6, sal=.4); si(7, q['sello']); E('marcador', 'conectado', toques([(0, 57, .8), (.11, 62, .85), (.22, 66, .9), (.33, 69, 1.), (.33, 74, .8)], .9), q['sello'] + .1, -17, eco=.5, sal=.3); carta(q['carta'], 'prisma', -11)      # «se ha conectado»: el mismo dibujo que «se ha desconectado», pero hacia arriba
    # el anillo de fuego
    escena('anillo'); q = g['anillo']; z = q['calla']; E('fuego', 'fuego', lumbre(z + .1), 0, -20, curva=[[0, .3], [.6, .7], [q['encima'], .6], [z - .05, 2.2], [z, 0]], eco=.2, sal=.01)
    E('tierra', 'se-giran', encima(golpe(0, .3, .8, 161, 1.2), est(soplo(.4, 300, 2600, .4)) * .6, 0.), q['giran'], -13, eco=.5, sal=.4); E('letras', 'titulo', golpe(0, .8, 2.2, 68, 2.8), q['titulo'], -10, sal=1.)
    E('paso', 'encima', soplo(z - q['encima'], 240, 5600, .97), q['encima'], -14, eco=0, sal=.006); x = tt(1.9); E('horno', 'ding', sum(v * np.sin(2 * np.pi * 1174.66 * h * x) * np.exp(-x / k_) for h, v, k_ in ((1, 1, .6), (2.76, .4, .25), (5.4, .2, .1))) * np.minimum(1, x / .001), q['ding'], -16, eco=.35, sal=.5); u = tt(1.4); E('horno', 'humo', pb(w(1.4), 3500) * np.interp(u, [0, .1, 1.4], [0, 1, 0]) ** 2, z + .47, -34, eco=.2, sal=.3)
    L = z - q['encima']; m_ = [L * (1 - (1 - i / 26) ** 1.6) for i in range(26)]; E('marcador', 'barras-bajan', toques([(a_, 86 - i, .5 + i / 50) for i, a_ in enumerate(m_)], .16)[:n(L)], q['encima'], -21, eco=0, sal=.005); E('marcador', 'barras-llenan', toques([(i * .045, k, .6 + .05 * i) for i, k in enumerate((62, 66, 69, 74, 78, 81, 86, 90))], .5), q['ding'] + .02, -21, eco=.4, sal=.2)      # las ocho barras: casi a cero, y se llenan con el «ding»
    # Jordi echa la persiana y se desconecta: suena el tono de colgar, y nada más
    escena('desconectado'); t = g['desconectado']['persiana']; y = junta(1.1, [(a, bloque(420 + 60 * (i % 3), 116 + i, .06) * (.35 + .08 * i)) for i, a in enumerate(np.linspace(0, .27, 8))] + [(.3, bloque(95, 125, .3) * 2.2), (.3, tin(310, .7, .6) * .8), (.31, tin(473, .5, .7) * .5), (.36, bloque(260, 126, .1) * .7)]); E('puesto', 'persiana', est(y), t, -11, golpe=.3, eco=.4, sal=.15)
    E('marcador', 'cuelga', tono(880, par=((0, .16), (.2, .5)), salto=1 / 1.4983), t + .5, -20, eco=.3, sal=.1)      # el tono, del revés: ha colgado
    # otra vez el grupo. Escribe Jordi, y nadie contesta
    escena('plegado'); q = g['plegado']; cama('aire', 'cuarto', None, 0, q['clic'] + .2, -45, .02, .1, eco=0); E('chat', 'mensaje', None, q['mensaje'], -19, eco=.3); E('chat', 'bloquea', junta(.16, [(0, bloque(700, 127, .05)), (.035, bloque(1300, 128, .04) * .6)]), q['clic'], -20, eco=.3)
    # el ojo: un latido, se abre, nos ve. Un parpadeo, y un solo golpe
    escena('ojo'); q = g['ojo']; E('ojo', 'latido', corazon(), q['latido'], -19, eco=.5); [E('ojo', 'tono-latido', tono(73.42, 'fiera', ((0, .22), (.3, .5))), q['latido'] + t, -21 + i, eco=.6, sal=.2) for i, t in enumerate((0, 2.4, 4.8))]; u = tt(2.4); E('ojo', 'se-abre', pa(goma(2.4), 700) * .6 + pa(w(2.4), 240) * np.sin(np.pi * u / 2.4) ** 2 * 1.4, q['abre'], -26, eco=.8, sal=.4); cama('cueva', 'respira-dragon', pa(lento(trozo('bufido', 0, .8), .3), 700), 1.3, 3.2, -28, .6, .6, eco=.6)
    E('ojo', 'pupila', pa(pbanda(w(.3), 200, 2200) * np.sin(np.pi * tt(.3) / .3) ** 2 + goma(.3) * .4, 1500), q['pupila'], -20, golpe=.08, eco=.8); E('ojo', 'parpado', pa(pbanda(w(.22), 200, 2600) * np.sin(np.pi * tt(.22) / .22) ** 2 + goma(.22) * .25, 1800), q['golpe'], -22, golpe=.05, eco=.8)
    E('ojo', 'golpe-hondo', pa(golpe(0, .2, 2.4, 122, 2.8), 240) + np.pad(mono(barrido(62, 27, 2.4, .5)) * np.exp(-tt(2.4) / .8), (0, n(2.8) - n(2.4)))[:, None] * .9, q['golpe'], -7, eco=.6, sal=1.2)
    # a cada uno le llaman en su mundo, muy bajito, hasta que descuelga con el sello. Donde se para la película, no suena
    for k, (voz, hz, niv) in dict(alex=('campana', 587.33, -33), pol=('madera', 587.33, -29), joan=('piedra', 293.66, -31), ana=('ocho', 587.33, -33), alvaro=('sierra', 293.66, -26), mati=('guitarra', 293.66, -26), lucas=('radio', 1174.7, -31)).items():
        escena(k); a, z = g[k]['llaman'], g[k]['sello']; m = max(2, round((z - a) / 1.95)); fuera = [(5.8, g['pol']['cae'])] if k == 'pol' else []
        for t in a + np.arange(m) * (z - a) / m:
            if not any(u - .8 < t < v for u, v in fuera): E('marcador', f'tono-{k}', tono(hz, voz), t, niv, eco=.6)
        E('marcador', 'descuelga', junta(.12, [(0, bloque(1500, 24, .04)), (.045, bloque(980, 25, .06) * .8)]), z - .06, -25, eco=.2)
def dura(T, k): E_ = list(T['escenas'].items()) + [('', T['dur'])]; i = [q for q, _ in E_].index(k); return E_[i + 1][1] - E_[i][1]
def ataque(x, um=.3): q = np.abs(mono(x)); return np.argmax(q > q.max() * um) / SR
