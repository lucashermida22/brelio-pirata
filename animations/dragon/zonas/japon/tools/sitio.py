"""Dónde está cada cosa de la zona japonesa. Metros, Y arriba, techo de nubes en y = 0. El dragón entra desde +Z hacia -Z.
Medidas del storyboard: torii en (0, 0, -300); pueblo sobre (0, 60 a 120, -600); estanque en (0, 118, -760), de 80 m."""
import numpy as np
# x, z, altura, radio en la base, afilado, semilla, cuánto se inclina en x y en z
PICOS = [
    (-212, -430, 262, 50, .62, 1., .25, .0), (196, -505, 232, 44, .70, 2., -.2, .1), (-300, -735, 392, 74, .66, 3., .15, .1), (318, -800, 452, 84, .64, 4., -.25, 0.),
    (128, -330, 118, 23, .60, 5., .4, 0.), (-118, -262, 74, 17, .55, 6., -.3, .2), (-52, -905, 336, 62, .60, 7., .1, 0.), (64, -935, 268, 56, .68, 8., .3, 0.),
    (430, -470, 300, 62, .66, 9., .1, 0.), (-455, -520, 318, 66, .62, 10., .2, 0.), (262, -250, 92, 24, .6, 11., -.2, 0.), (-66, -392, 46, 13, .5, 12., .3, 0.),
    (-34, -300, 15, 17, .42, 13., 0., 0.), (34, -300, 13, 16, .42, 14., 0., 0.)]
_r = np.random.default_rng(5); LEJOS = []
while len(LEJOS) < 34:
    a = _r.uniform(-1.25, 1.25); d = 1000 + 5600 * _r.random() ** 1.5; x, z = np.sin(a) * d, -np.cos(a) * d - 150
    if abs(x) < .10 * d or (z > -900 and abs(x) < 560) or any(np.hypot(x - q[0], z - q[1]) < 190 + .05 * d for q in LEJOS): continue
    t = _r.uniform(210, 470) * (1 + d / 9000); LEJOS.append((x, z, t, t * _r.uniform(.17, .27) + 14, _r.uniform(.55, .74), 20. + len(LEJOS), _r.uniform(-.3, .3), 0.))

ESTANQUE = (0., -760., 40., 118.)       # x, z, radio, altura del agua
TERMAL = (17., -481., 3.5, 61.62)          # poza termal de piedras, al fondo de la plaza: x, z, radio y altura del agua
POZA = (0., -515., 8., 60.)             # la del pie de la escalera
Z0, FONDO, SUBE, NT = -540., 12.5, 58.6 / 8, 8     # donde empieza la escalera; fondo y alto de cada terraza; cuántas
CALLE = 15.                             # media calle
PAGODA = (27., -704., 163.)             # x, z, suelo
def suelo(x, z):
    """Suelo del macizo, distancia al borde (positiva dentro) y cuánta roca suelta tiene. Por debajo de lo construido."""
    k = np.clip(np.floor((Z0 - z) / FONDO + 1e-6), -1, NT - 1); te = 61.4 + SUBE * (k + 1); alto = 120.; ax = np.abs(x); r = np.hypot(x - ESTANQUE[0], z - ESTANQUE[1])
    ram = 61.4 + np.clip((Z0 - z) / FONDO, 0, NT) * SUBE; y = np.where(ax < CALLE, ram - 2.6, te - .5); y = np.where(z > Z0, 60.9, y); y = np.where(z < Z0 - FONDO * NT, alto - .5, y)
    lad = np.clip(ax - 39 - 3 * np.sin(z / 11), 0, None); y = np.where(lad > 0, np.where((z < Z0) & (z > Z0 - FONDO * NT), ram + 2, y) + lad * .8 + 4 * np.sin(z / 13 + x / 19) * np.clip(lad / 20, 0, 1), y)
    y = y + np.clip(-z - 822, 0, None) * .5 * np.clip((r - 55) / 30, 0, 1); p = np.hypot(x - PAGODA[0], z - PAGODA[1]); q = np.clip((23 - p - 3 * np.sin(np.arctan2(z - PAGODA[1], x - PAGODA[0]) * 5)) / 11, 0, 1); y = np.where((z < Z0 - FONDO * NT - 14), y * (1 - q) + (PAGODA[2] - .4) * q, y)
    b = np.clip((r - ESTANQUE[2]) / 5, -1, 1); y = np.where(r < 46, np.minimum(y, ESTANQUE[3] + .55 + b * 2.6), y); y = np.where(np.hypot(x - POZA[0], z - POZA[1]) < POZA[2] + 2, 57., y)
    an = 100 + 12 * np.sin(z / 47 + 1) + 7 * np.sin(z / 19) + np.clip((-z - 640) / 5, 0, 30); fr = 1 - np.clip((z + 545) / 75, 0, 1) ** 2 * .5
    bo = np.minimum(an * fr - np.abs(x - 6 * np.sin(z / 60)), np.minimum(-z - 484 - 4 * np.sin(x / 13) - (x / 26) ** 2, z + 985 + 9 * np.sin(x / 21))); li = np.clip(lad / 14, 0, 1) * .8 + np.clip((-z - 830) / 30, 0, 1) * .3
    return y, bo, np.clip(li, 0, 1)
CAJA_LUZ, N_LUZ = ((-46., 58., -720.), (46., 206., -484.)), (46, 54, 118)       # volumen de luz para lo que se mueve
