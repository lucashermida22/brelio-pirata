"""Las posturas de partida y el movimiento de cada personaje, en segundos de su escena."""
import numpy as np
from cuerpo import nrm
from pose import Pose, eje, gx, gy, gz

SUELTA = ((14, 18, 10), (18, 22, 12), (22, 24, 14), (26, 26, 14))
PUNO = ((40, 64, 33), (71, 60, 40), (73, 52, 28), (58, 50, 19))         # ajustado a un puño de moto de 34 mm
PUNO_P = (-10, 54, 60, 27)

TAZA = ((50, 17, 7), (57, 17, 15), (52, 17, 7), (31, 17, 4))        # ajustado a la taza de 8 cm
TAZA_P = (-37, 77, -34, 77)
TAZA_D, TAZA_L = (.50, .12, .85), (.85, 0, -.50)          # hacia dónde van los dedos y la palma con la taza en la mano


def alex_poza(c, **k):
    """Sentado en el escalón de la poza: el agua está en y = 0 y le llega a la cintura."""
    p = Pose(c)
    p.pelvis = np.array([0, -.10, 0.])
    p.R['Pelvis'] = gx(-10)
    p.columna(cabeceo=20 + k.get('resp', 0), giro=k.get('giro', 8))
    p.cabeza(k.get('cabeza', gy(20) @ gx(12)))
    for S, g in (('L', 1), ('R', -1)):
        p.pierna(S, [g * .17, -.52, .36], [g * .35, .5, 1], gx(8) @ gy(g * 10))
    p.brazo('R', k.get('md', [-.13, .26, .33]), k.get('pd', [-1, -.9, -.2]), k.get('dd', TAZA_D), k.get('ld', TAZA_L))
    p.dedos('R', *TAZA, pulgar=TAZA_P)
    p.brazo('L', k.get('mi', [.24, .125, .37]), k.get('pi', [1, -.5, -.6]), k.get('di', [.10, -.12, 1]), k.get('li', [0, -1, -.1]))
    p.dedos('L', *k.get('dedi', ((26, 28, 14), (26, 30, 15), (28, 30, 15), (30, 32, 16))), pulgar=(15, 5, 10, 8))
    return p


def alex_pie(c, **k):
    p = Pose(c)
    p.columna(cabeceo=2)
    p.cabeza(k.get('cabeza', gx(4)))
    for S, g in (('L', 1), ('R', -1)):
        p.pierna(S, [g * .13, c['P']['Foot_L'][1], .0], [g * .15, 0, 1], gy(g * 12))
    p.brazo('R', k.get('md', [-.16, 1.17, .25]), [-1, -.9, -.4], k.get('dd', TAZA_D), k.get('ld', TAZA_L))
    p.dedos('R', *TAZA, pulgar=TAZA_P)
    p.brazo('L', [.30, .90, .04], [.8, 0, -1], [.05, -1, .12], [-1, 0, .1])
    p.dedos('L', *SUELTA)
    return p


def alvaro_moto(c, **k):
    """Sobre la moto de su escena: origen en el suelo, entre los dos ejes."""
    p = Pose(c)
    p.pelvis = np.array([0, .895 + k.get('sube', 0), -.24])
    p.R['Pelvis'] = gx(8)
    p.columna(cabeceo=16 + k.get('dobla', 0), giro=k.get('giro', 0))
    p.cabeza(k.get('cabeza', gx(4)))
    for S, g in (('L', 1), ('R', -1)):
        p.pierna(S, [g * .235, .465, -.245], [g * .12, .5, 1], gx(4) @ gy(g * 4))
    ag = lambda S, g: p.brazo(S, [g * .370, 1.078, .224], [g * 1, -.35, -.5], [g * -.122, -.313, 1.004], [g * -.145, -.956, -.436]).dedos(S, *PUNO, pulgar=PUNO_P)
    ag('R', -1)
    if 'mi' in k:
        p.brazo('L', k['mi'], k['pi'], k['di'], k['li'])
        p.dedos('L', *k['dedi'], pulgar=k.get('puli', (30, 5, 15, 15)))
    else:
        ag('L', 1)
    return p


def alvaro_pie(c, **k):
    p = Pose(c)
    p.columna(cabeceo=-1, ladeo=k.get('ladeo', 2))
    p.cabeza(k.get('cabeza', gx(2)))
    for S, g in (('L', 1), ('R', -1)):
        p.pierna(S, [g * .15, c['P']['Foot_L'][1], .02 * g], [g * .2, 0, 1], gy(g * 14))
    for S, g in (('L', 1), ('R', -1)):
        if S == 'L' and 'mi' in k:
            p.brazo('L', k['mi'], k['pi'], k['di'], k['li'])
        else:
            p.brazo(S, [g * .30, .90, .03], [g * .9, 0, -1], [g * -.02, -1, .12], [-g, 0, .1])
        p.dedos(S, *SUELTA, pulgar=(8, 0, 6, 6))
    return p


def lucas_orbita(c, **k):
    """Flotando: medidas de «Crear la órbita de Lucas» (origen en el centro del encuadre)."""
    p = Pose(c)
    p.pelvis = np.array([.09, -.35, .0]) + k.get('flota', 0)
    p.R['Pelvis'] = gz(4) @ gx(10)
    p.columna(cabeceo=8, giro=k.get('giro', -6), ladeo=3)
    p.cabeza(k.get('cabeza', gx(6)))
    p.pierna('R', [-.645, -.905, -.065], [-.4, .5, 1], gz(-22) @ gx(14))
    p.pierna('L', [.36, -.98, -.42], [.5, 0, 1], gx(48) @ gy(12))
    p.brazo('R', k.get('md', [-.718, .02, .05]), [-.3, -1, -.35], k.get('dd', [0, 1, .15]), [-1, 0, 0])
    p.dedos('R', (8, -26, -12, 6), (8, -26, -11, 1), (12, -28, -13, -5), (9, -24, -13, -10), pulgar=(16, -4, -18, -12))
    p.brazo('L', k.get('mi', [.52, .03, .34]), [.6, -1, -.4], k.get('di', [.45, .55, .65]), k.get('li', [-.2, .75, -.5]))
    p.dedos('L', (40, 45, 25), (42, 48, 26), (45, 50, 28), (50, 52, 28), pulgar=(40, 5, 10, 15))
    return p
