"""El movimiento de cada escena, en función del segundo t de esa escena. Sin azar: el mismo t da siempre la misma pose."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from cuerpo import nrm
from pose import eje, gx, gy, gz
import posturas as Q

s_ = np.sin


def pista(*claves):
    """Claves (segundo, valor) unidas con suavidad y sin pasarse."""
    T = np.array([k[0] for k in claves], float)
    V = np.array([np.asarray(k[1], float) for k in claves])
    f = PchipInterpolator(T, V, axis=0)
    return lambda t: f(np.clip(t, T[0], T[-1]))


def vivo(t, f, k=1., d=0.):
    """Temblor lento y continuo, para que nada quede congelado."""
    return k * (.5 * s_(t * f + d) + .3 * s_(t * f * 1.73 + d * 2.1) + .2 * s_(t * f * 2.91 + d * 3.7))


def golpe(t, t0, f=5., am=6., k=1.):
    """Empujón en t0 que se apaga."""
    x = np.maximum(t - t0, 0)
    return k * s_(x * 2 * np.pi * f / 2) * np.exp(-am * x)


ABIERTA = ((-10, -6, -4, 7), (-12, -7, -4, 1), (-10, -6, -4, -5), (-8, -4, -3, -12))
TECLEA = ((26, 28, 14, 0), (26, 30, 15, 0), (28, 30, 15, 0), (30, 32, 16, 0))


# ---- escena 2: Alex en la poza, 8 s. 2,5 cae la carta en el café · 4 pasa el dragón y no mira · 5,5 «Cinco minutos.» · 7,6 cierra el portátil
BISAGRA, GIRO_PC = np.array([.285, .013, .570]), 180 + 20
LADO = gy(GIRO_PC)


def tapa(t):
    """Grados de apertura de la tapa: 108 abierta, 0 cerrada."""
    return pista((0, 108), (7.12, 108), (7.32, 84), (7.6, 3), (7.66, 0), (8, 0))(t)


def flota(t):
    """La bandeja en el agua: (sube, cabeceo, ladeo). El agua tiembla cuando pasa el dragón."""
    k = 1 + 2.2 * np.exp(-((t - 5.0) / .8) ** 2)
    return np.array([.0028 * k * s_(t * 2.1), .7 * k * s_(t * 1.7 + 1), .6 * k * s_(t * 2.6 + .3)]) + [golpe(t, 7.62, 4, 5, -.006), 0, 0]


def bandeja(t):
    y, a, b = flota(t)
    M = np.eye(4)
    M[:3, :3] = LADO @ gx(a) @ gz(b)
    M[:3, 3] = BISAGRA + LADO @ [0, 0, .090] + [0, y, 0]
    return M


def portatil(t):
    M = np.eye(4)
    M[:3, 3] = [0, 0, -.090]
    return bandeja(t) @ M


def tapa_m(t):
    M = np.eye(4)
    M[:3, :3] = gx(90 - tapa(t))
    M[:3, 3] = [0, .0135, 0]
    return portatil(t) @ M


def alex_poza(c, t):
    B = bandeja(t)
    r = 1.0 * s_(t * 1.45)
    en = lambda p: B[:3, :3] @ np.asarray(p, float) + B[:3, 3]
    tec = en([-.055, .112, .150])                      # muñeca izquierda sobre el teclado
    borde = tapa_m(t)
    canto = borde[:3, :3] @ [.02, .216, 0] + borde[:3, 3]
    mano = pista((0, 0), (5.02, 0), (5.45, 1), (6.35, 1), (6.95, 2), (8, 2))(t)
    arriba = np.array([.315, .425, .235])
    cierra = canto + [-.02, .070, -.100]
    k1, k2 = np.clip(mano, 0, 1), np.clip(mano - 1, 0, 1)
    mi = (tec * (1 - k1) + arriba * k1) * (1 - k2) + cierra * k2 + [.10 * k1 * (1 - k1), 0, 0]
    di = nrm((LADO @ [-.12, -.10, -1.]) * (1 - k1) + np.array([.05, 1, .10]) * k1) * (1 - k2) + np.array([.02, -.30, 1]) * k2
    li = (np.array([0, -1, -.05]) * (1 - k1) + np.array([-.12, -.05, 1]) * k1) * (1 - k2) + np.array([0, -1, -.35]) * k2
    pi = np.array([1, -.5, -.6]) * (1 - k1) + np.array([.9, -1, -.1]) * k1 * (1 - k2) + np.array([1, -.6, -.4]) * k2
    act = (1 - k1) * pista((0, 1), (2.45, 1), (2.6, 0), (4.0, 0), (4.3, 1), (5.0, 1), (5.1, 0), (8, 0))(t)
    ded = []
    for i in range(4):                                  # teclea a ráfagas
        g = max(0, s_(t * (9.5 + i * 1.3) + i * 2.4)) ** 3 * (.35 + .65 * (s_(t * 2.3 + 1) > -.3))
        a = np.array(TECLEA[i]) + act * g * np.array([14, 6, 2, 0])
        ded.append((a * (1 - k1) + np.array(ABIERTA[i]) * k1) * (1 - k2) + np.array([22, 18, 10, 0]) * k2)
    # cabeza: a la pantalla; mira la taza, sin prisa; vuelve a la pantalla; los cinco minutos los dice sin apartar la vista
    mira = pista((0, (24, 11)), (2.62, (24, 11)), (3.0, (-16, 21)), (3.75, (-16, 21)), (4.2, (24, 11)), (6.9, (24, 11)), (7.5, (20, 17)), (8, (6, 3)))(t)
    ca = gy(mira[0] + vivo(t, 1.1, 1.6)) @ gx(mira[1] + vivo(t, 1.4, 1.1, 2) + golpe(t, 2.72, 3, 5, 1.5)) @ gz(vivo(t, .9, 1.4, 4) + pista((0, 0), (5.3, 0), (5.7, 4), (6.5, 4), (7, 0), (8, 0))(t))
    md = np.array([-.13, .262, .325]) + [vivo(t, 1.2, .004), .003 * s_(t * 1.45) + golpe(t, 2.5, 5, 7, -.016), vivo(t, 1.6, .003, 1)]
    return Q.alex_poza(c, resp=r, giro=8 + vivo(t, .8, 1.0), cabeza=ca, md=md, mi=mi, di=di, li=li, pi=pi, dedi=ded)


# ---- escena 7: en fila, 7 s. 2,5 «¿Y esto para qué era?» · 4,5 título
def alex_pie(c, t):
    k = pista((0, 0), (3.0, 0), (3.75, 1), (4.0, .955), (4.15, .98), (4.7, .97), (5.6, 0), (7, 0))(t)      # bebe, pero topa con la careta
    md = np.array([-.16, 1.17, .25]) * (1 - k) + np.array([-.105, 1.505, .275]) * k + [0, .003 * s_(t * 1.5), 0]
    dd = np.array(Q.TAZA_D) * (1 - k) + np.array([.90, .12, .30]) * k
    ld = np.array(Q.TAZA_L) * (1 - k) + np.array([.30, 0, -.90]) * k
    y = pista((0, 4), (.8, 4), (1.4, 30), (2.6, 30), (3.1, 6), (5.8, 6), (6.4, 0), (7, 0))(t)
    ca = gy(y + vivo(t, 1., 1.5)) @ gx(4 + vivo(t, 1.3, 1.) - 7 * k * (t > 3) + golpe(t, 3.78, 6, 9, -3)) @ gz(vivo(t, .8, 1.3, 2))
    return Q.alex_pie(c, cabeza=ca, md=md, dd=dd, ld=ld)


def alvaro_pie(c, t):
    k = pista((0, 0), (2.6, 0), (3.05, 1), (3.9, 1), (4.5, 0), (7, 0))(t)            # se encoge de hombros con la palma arriba
    mi = np.array([.30, .905, .03]) * (1 - k) + np.array([.37, 1.17, .30]) * k + [.05 * k * (1 - k), 0, 0]
    di = np.array([-.02, -1, .12]) * (1 - k) + np.array([.55, .10, .80]) * k
    li = np.array([-1, 0, .1]) * (1 - k) + np.array([-.15, 1, .15]) * k
    y = pista((0, -6), (1.0, -6), (1.6, -34), (2.5, -34), (3.0, 4), (5.2, 4), (5.8, 0), (7, 0))(t)
    ca = gy(y + vivo(t, .9, 1.6, 3)) @ gx(2 + vivo(t, 1.2, 1., 1)) @ gz(vivo(t, .7, 1.2) + 7 * k)
    return Q.alvaro_pie(c, cabeza=ca, ladeo=2 + vivo(t, .8, .8), mi=mi, pi=np.array([.9, -.2, -1.]), di=di, li=li)


# ---- escena 4: Álvaro en la moto, 9 s. 2,5 coge la carta · 3,5 cruza los dedos · 4 a 5,2 salta con la calle · 8,6 corte
CARTA = np.array([.445, 1.545, .245])
PINZA = ((0, 0, 0, -5), (0, 0, 0, 5), (70, 80, 40, 0), (74, 82, 40, 0))
CRUZA = ((-6, -6, -4, -29), (6, 2, 0, 13), (78, 88, 45, 0), (80, 88, 45, 0))
PUNO = tuple((*a, 0) for a in Q.PUNO)


def alvaro_moto(c, t):
    k = pista((0, 0), (1.75, 0), (2.42, 1), (9, 1))(t)                # del puño a la carta
    j = pista((0, 0), (2.95, 0), (3.45, 1), (9, 1))(t)                # de la carta a los dedos cruzados, junto a la careta
    salto = pista((0, 0), (3.95, 0), (4.2, .8), (4.55, -.35), (5.15, -.2), (5.32, 1), (5.75, -.12), (6.1, 0), (9, 0))(t)
    ritmo = np.clip((t - 5.6) / .5, 0, 1) * np.clip((8.6 - t) / .05, 0, 1) * abs(s_(np.pi * t * 144 / 60)) ** 3    # en la rave, la cabeza va a 144
    tiembla = .0016 * (s_(t * 61) + .6 * s_(t * 97 + 1)) * (1 - np.clip((t - 4) * 4, 0, 1) * np.clip((5.3 - t) * 4, 0, 1))
    pun = np.array([.370, 1.078, .224])
    lev = np.array([.335, 1.485, .165])
    alto = np.array([.300, 1.440, .215])
    mi = (pun * (1 - k) + lev * k + [.16 * k * (1 - k), 0, .10 * k * (1 - k)]) * (1 - j) + alto * j
    mi = mi + [0, golpe(t, 2.5, 4, 7, .012) - .035 * salto * k, 0]
    di = (nrm(np.array([-.122, -.313, 1.004])) * (1 - k) + nrm(np.array([.55, .80, .25])) * k) * (1 - j) + nrm(np.array([.10, 1, .12])) * j
    li = (nrm(np.array([-.145, -.956, -.436])) * (1 - k) + nrm(np.array([-.55, .15, .85])) * k) * (1 - j) + nrm(np.array([-.30, -.05, 1])) * j
    pi = np.array([1, -.35, -.5]) * (1 - k) + np.array([1, -.9, -.25]) * k
    abre = 4 * k * (1 - k)
    ded = []
    for i in range(4):
        a = np.array(PUNO[i]) * (1 - k) + np.array(PINZA[i]) * k
        a = a * (1 - .55 * abre) * (1 - j) + np.array(CRUZA[i]) * j
        ded.append(a)
    pu = (np.array(Q.PUNO_P) * (1 - k) + np.array([52, 12, 30, 35]) * k) * (1 - abre * .5)
    m = pista((0, (0, 3, -3)), (1.6, (0, 3, -3)), (2.5, (3, 1, 4)), (3.4, (0, 4, -6)), (9, (0, 4, -6)))(t)
    ca = gy(m[0] + vivo(t, 1.3, 1.5)) @ gx(m[1] + vivo(t, 1.7, 1.2, 1) + 6 * ritmo - 5 * salto) @ gz(m[2] + vivo(t, 1.1, 1.3, 2))
    return Q.alvaro_moto(c, sube=tiembla - .030 * max(salto, 0) + .035 * max(-salto, 0), dobla=vivo(t, 1.2, .8) + 9 * salto, giro=-6 * k * (1 - .4 * j), cabeza=ca, mi=mi, pi=pi, di=di, li=li, dedi=ded, puli=pu)


# ---- escena 8: Lucas en órbita, 5 s. 0-1,5 frota la cinta · 2,3 la carta le da en la visera · 2,7 la mira · 3,1 «Voy tarde.»
def lucas_orbita(c, t):
    f = pista((0, 1), (1.35, 1), (1.6, 0), (5, 0))(t)
    deriva = np.array([vivo(t, .8, .004), vivo(t, .7, .008, 1), vivo(t, .6, .006, 2)]) + [golpe(t, 2.3, 1.2, 2.5, .004), 0, golpe(t, 2.3, 1.2, 2.5, -.012)]
    md = np.array([-.718, .02 + .055 * f * s_(t * 2 * np.pi * 1.6), .05 + .012 * f * s_(t * 2 * np.pi * 1.6 + .9)])
    m = pista((0, (-24, 4, 0)), (1.6, (-24, 4, 0)), (2.0, (-6, 3, 0)), (2.29, (2, 2, 0)), (2.40, (2, -8, 0)), (2.62, (4, 0, 0)), (2.8, (17, 7, -4)), (3.05, (17, 7, -4)), (3.3, (0, 3, 5)), (3.9, (0, 3, 5)), (4.4, (6, 4, 2)), (5, (6, 4, 2)))(t)
    ca = gy(m[0] + vivo(t, 1.1, 1.4)) @ gx(m[1] + vivo(t, 1.3, 1., 1)) @ gz(m[2] + vivo(t, .9, 1.2, 2))
    mi = np.array([.52, .03, .34]) + [vivo(t, .9, .012), vivo(t, .8, .014, 1), vivo(t, .7, .008, 2)] + np.array([.02, .05, .02]) * pista((0, 0), (3.0, 0), (3.35, 1), (3.8, 1), (4.3, 0), (5, 0))(t)
    return Q.lucas_orbita(c, flota=deriva, giro=-6 + vivo(t, .7, 1.2) + golpe(t, 2.3, 1.2, 2.5, 2), cabeza=ca, md=md, mi=mi)


# ---- escena 9: Jordi, 2,5 s. Dos pasadas de cuchillo · 1,55 aparta la carta con la punta · 1,9 sigue. No gira la cabeza en ningún momento
HOJA = nrm(np.array([.52, .28, .81]))                             # hacia dónde apunta el cuchillo cuando corta


def jordi_kebab(c, t):
    alto = pista((0, 1.54), (.58, 1.13), (.66, 1.13), (.84, 1.54), (1.36, 1.20), (1.50, 1.30), (1.90, 1.50), (2.5, 1.12))(t)
    corta = pista((0, 1), (.56, 1), (.64, 0), (.78, 0), (.86, 1), (1.32, 1), (1.40, 0), (1.82, 0), (1.92, 1), (2.5, 1))(t)
    sierra = .030 * corta * s_(t * 2 * np.pi * 4.2)
    toca = np.array([-.268, alto, .500]) + np.array([.055, 0, -.036]) * (1 - corta)
    a = np.r_[toca - HOJA * (.225 - sierra), HOJA]                # cortando: centro del mango y dirección de la hoja
    d1, d2 = nrm(np.array([-.12, .40, .91])), nrm(np.array([-.72, .34, .60]))
    p1, p2 = np.array([-.405, 1.345, .405]), np.array([-.655, 1.335, .385])      # punta: a este lado de la carta, y al otro
    v = pista((0, 0), (1.52, 0), (1.70, 1), (2.5, 1))(t)
    d = nrm(d1 * (1 - v) + d2 * v)
    b = np.r_[(p1 * (1 - v) + p2 * v) - d * .405, d]
    k = pista((0, 0), (1.34, 0), (1.52, 1), (1.70, 1), (1.93, 0), (2.5, 0))(t)
    m = a * (1 - k) + b * k
    baja = 1.35 - alto
    ca = gy(-30 + vivo(t, 1.3, 1.)) @ gx(14 + 7 * baja + vivo(t, 1.7, .8, 1)) @ gz(vivo(t, 1.1, 1., 2) - 3)
    return Q.jordi_kebab(c, mango=m[:3], hoja=m[3:], cabeza=ca, resp=8 * baja + .6 * s_(t * 1.6), giro=-8 - 5 * k * (v - .3) + 8 * sierra / .03 * .2, ladeo=-3 * baja,
                         mi=np.array([.075, .985, .36]) + [vivo(t, 1.2, .003), .004 * s_(t * 2 * np.pi * 4.2 + 1) * corta * .4, 0])


# ---- Jordi de frente, en Mallorca: 2,5 s en bucle, sin parar de cortar. Hacia dónde mira lo pone la escena girando el hueso Head
FILO = nrm(np.array([-.46, .22, .84]))                            # de frente a la cámara: la hoja pasa por delante de la carne
HOJAS = {'jordi-mallorca': FILO}


def _corta(t):
    """Cortando, en t (se repite cada 2,5 s): mango, hoja, cabeza (giro, cabeceo, ladeo), mano izquierda y tronco (resp, giro, ladeo)."""
    p = t % 1.25
    alto = pista((0, 1.47), (.80, 1.17), (.90, 1.17), (1.25, 1.47))(p)
    corta = pista((0, 0), (.07, 1), (.80, 1), (.90, 0), (1.25, 0))(p)
    sierra = .030 * corta * s_(p * 2 * np.pi * 4.8)
    toca = np.array([-.262, alto, .695]) + np.array([.055, 0, .032]) * (1 - corta)
    baja = 1.35 - alto
    w = 2 * np.pi / 2.5                                           # todo lo que respira cierra en 2,5 s
    return (toca - FILO * (.225 - sierra), FILO, np.array([3 + .8 * s_(w * t), 3 + 3 * baja + .6 * s_(w * t + 1), -4 + .8 * s_(w * t + 2)]),
            np.array([.150, 1.085, .37]) + [.003 * s_(w * t), .004 * s_(p * 2 * np.pi * 4.8 + 1) * corta * .4, 0], np.array([-6 + 4 * baja + .6 * s_(w * t), -4 + 1.6 * sierra / .03, -3 * baja]))


def _jordi(c, mango, hoja, cabeza, mi, tronco, **k):
    return Q.jordi_kebab(c, mango=mango, hoja=hoja, cabeza=gy(cabeza[0]) @ gx(cabeza[1]) @ gz(cabeza[2]), mi=mi, resp=tronco[0], giro=tronco[1], ladeo=tronco[2], **k)


def jordi_mallorca(c, t):
    return _jordi(c, *_corta(t))


PITA_D, PITA_L = np.array([-.93, .02, .30]), np.array([0., 1, 0])       # la mano que lleva la pita: hacia dónde van los dedos y la palma


def jordi_movil(c, t):
    """2,5 s: mira el móvil, abajo, y vuelve la vista al frente. No hace nada más"""
    m = pista((0, (3, 3, -4)), (.25, (3, 3, -4)), (.55, (32, 20, -2)), (1.35, (32, 20, -2)), (1.75, (4, 0, 0)), (2.5, (4, 0, 0)))(t)
    return _jordi(c, np.array([-.17, 1.15, .34]) + [0, vivo(t, 1.2, .003), 0], nrm(np.array([.30, .75, .60])), m + [vivo(t, 1.1, .7), vivo(t, 1.4, .5, 1), 0], _corta(0)[3], np.array([-6 + .5 * s_(t * 1.7), -4, 0]))


def jordi_no_puc(c, t):
    """8,8 s: se para · ,4 mira la arena del mostrador · 1,1 mira al dragón · 2,2 «No puc, que estic fent feina!», señalando la carne · 6,8 vuelca la cebolla · 7,7 vuelve a cortar"""
    a = _corta(0 if t < 4 else t - 8.8)
    k = pista((0, 0), (.45, 1), (7.0, 1), (7.65, 0), (8.8, 0))(t)                      # 1: ha dejado de cortar
    s = pista((0, 0), (1.9, 0), (2.4, 1), (5.7, 1), (6.3, 0), (8.8, 0))(t)            # 1: señala
    dale = golpe(t, 2.55, 3.2, 5, .035) + golpe(t, 3.35, 3.2, 5, .035) + golpe(t, 4.3, 3.2, 4, .045)
    d = nrm(nrm(np.array([.30, .75, .60])) * (1 - s) + nrm(np.array([-.50, .12, .86])) * s)
    q = np.array([-.17, 1.15, .34]) * (1 - s) + (np.array([-.08, 1.27, .38]) + d * dale) * s + [vivo(t, 1.3, .004), vivo(t, 1.1, .004, 1), 0]
    m = pista((0, (3, 3, -4)), (.35, (3, 3, -4)), (.62, (9, 25, 2)), (1.0, (9, 25, 2)), (1.32, (50, -7, 3)), (2.35, (50, -7, 3)), (2.7, (-24, 5, -3)), (3.1, (-24, 5, -3)), (3.45, (46, -5, -5)), (5.9, (46, -5, -5)),
              (6.3, (12, 24, 0)), (7.3, (12, 24, 0)), (7.7, (3, 4, -4)), (8.8, (3, 3, -4)))(t)
    m = m + np.array([vivo(t, 1.2, 1.1), vivo(t, 1.5, .8, 1) + 3 * s * abs(s_(t * 6.8)) * (2.2 < t < 4.9), vivo(t, 1., .9, 2)]) * k
    v = pista((0, 0), (6.1, 0), (6.65, 1), (7.15, 1), (7.6, 0), (8.8, 0))(t); sacude = .012 * v * s_(t * 2 * np.pi * 5) * (6.65 < t < 7.2)
    mi = a[3] * (1 - v) + (np.array([.250, 1.19, .50]) + [0, sacude, 0]) * v
    return _jordi(c, a[0] * (1 - k) + q * k, nrm(a[1] * (1 - k) + d * k), a[2] * (1 - k) + m * k, mi, a[4] * (1 - k) + np.array([-5 + .5 * s_(t * 1.7) + 3 * v, -4 + 5 * s, 0]) * k, li=nrm(PITA_L * (1 - v) + np.array([.1, -.55, .85]) * v), di=PITA_D)


def jordi_con_todo(c, t):
    """7,3 s: corta con la vista en la carne · ,6 «¿Con todo?», levantando la vista · 3,1 levanta el cuchillo: vale · se queda así"""
    a = _corta(min(t, .8))
    k = pista((0, 0), (.25, 0), (.75, 1), (7.3, 1))(t); s = pista((0, 0), (2.65, 0), (2.95, 1.06), (3.1, 1), (7.3, 1))(t)
    d = nrm(nrm(np.array([.30, .75, .60])) * (1 - s) + nrm(np.array([-.04, 1, .10])) * s)
    q = np.array([-.17, 1.15, .34]) * (1 - s) + np.array([-.205, 1.40, .30]) * s + [vivo(t, 1.3, .003), vivo(t, 1.1, .004, 1), 0]
    m = pista((0, (3, 3, -4)), (.22, (-20, 14, -2)), (.45, (-20, 14, -2)), (.80, (0, -5, 0)), (1.25, (0, -5, 6)), (1.7, (22, -3, 3)), (2.2, (-20, -3, -2)), (2.75, (0, -2, 0)), (3.1, (0, -8, 3)), (3.5, (0, -3, 3)), (7.3, (0, -3, 3)))(t)
    return _jordi(c, a[0] * (1 - k) + q * k, nrm(a[1] * (1 - k) + d * k), m + np.array([vivo(t, 1.1, .8), vivo(t, 1.4, .6, 1), 0]), a[3], a[4] * (1 - k) + np.array([-7 + .5 * s_(t * 1.7) - 2 * s, -4 * (1 - s), 0]) * k)


MEDIA_VUELTA = {'jordi-kebab'}          # se actúa mirando a +Z y se entrega de espaldas a la cámara


OTROS = {'jordi-mallorca': [('movil', jordi_movil, 2.5), ('no-puc', jordi_no_puc, 8.8), ('con-todo', jordi_con_todo, 7.3)]}      # más clips en el mismo GLB


ESCENAS = {     # nombre del archivo: (quién, función, duración, segundo con el que se simula la ropa)
    'alex-poza': ('alex', alex_poza, 8., 0.), 'alex-pie': ('alex', alex_pie, 7., 0.),
    'alvaro-moto': ('alvaro', alvaro_moto, 9., 3.0), 'alvaro-pie': ('alvaro', alvaro_pie, 7., 0.),
    'lucas-orbita': ('lucas', lucas_orbita, 5., 0.),
    'jordi-kebab': ('jordi', jordi_kebab, 2.5, 0.), 'jordi-mallorca': ('jordi', jordi_mallorca, 2.5, 0.),
}
