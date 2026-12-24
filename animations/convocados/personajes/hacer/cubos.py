"""Hace los GLB de los amigos en el mundo de cubos y su ciervo. Modelos, píxeles y movimiento propios, todo aquí.

uso: python cubos.py <salida> [pol-cubos joan-cubos ana-cubos ciervo-cubos]
Solo necesita numpy y pillow. Se modela en píxeles de bloque (16 por metro), así casan con los del mundo.
Cada GLB lleva varios clips a 30 por segundo; el mismo segundo da siempre la misma pose.
"""
import io
import json
import os
import struct
import sys
import numpy as np
from PIL import Image, ImageDraw

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
FPS, U = 30, 1 / 16
V = lambda *a: np.array(a, float)
# (foto del repo, recorte cuadrado: x, y, lado); None = un «?» hasta que haya foto
FOTOS = {'pol': ('media/jugadores/p4.jpg', (66, 30, 150)), 'ana': ('media/selecciones/ana-foto.jpg', (0, 20, 575)), 'joan': ('media/jugadores/p8.jpg', (50, 8, 222))}

# ---------- cuentas ----------


def rx(g):
    c, s = np.cos(np.radians(g)), np.sin(np.radians(g))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(g):
    c, s = np.cos(np.radians(g)), np.sin(np.radians(g))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(g):
    c, s = np.cos(np.radians(g)), np.sin(np.radians(g))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def mat(R=np.eye(3), p=(0, 0, 0)):
    M = np.eye(4)
    M[:3, :3], M[:3, 3] = R, p
    return M


def cuat(R):
    """Matriz de giro → cuaternión xyzw."""
    w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
    x = np.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2 * (1 if R[2, 1] >= R[1, 2] else -1)
    y = np.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2 * (1 if R[0, 2] >= R[2, 0] else -1)
    z = np.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2 * (1 if R[1, 0] >= R[0, 1] else -1)
    if w < 1e-4:                        # media vuelta: los signos salen de los productos cruzados
        i = int(np.argmax([x, y, z] if min(x, y, z) >= 0 else np.abs([x, y, z])))
        q = (R[:, i] + np.eye(3)[i]) / 2
        q = q / np.sqrt(max(q[i], 1e-9))
        return np.r_[q, 0]
    q = np.array([x, y, z, w])
    return q / np.linalg.norm(q)


def clave(t, *k):
    """Valor en t entre claves (segundo, valor), con entrada y salida suaves."""
    if t <= k[0][0]:
        return np.asarray(k[0][1], float)
    for (a, x), (b, y) in zip(k, k[1:]):
        if t < b:
            u = (t - a) / (b - a)
            return np.asarray(x, float) + (np.asarray(y, float) - np.asarray(x, float)) * (u * u * (3 - 2 * u))
    return np.asarray(k[-1][1], float)


def golpe(t, t0, sube=.08, baja=.25):
    return float(clave(t, (t0 - sube, 0), (t0, 1), (t0 + baja, 0)))


def onda(t, periodo, fase=0):
    return np.sin(2 * np.pi * (t / periodo + fase))


# ---------- píxeles ----------
def pinta(w, h, color, semilla, ruido=.055, luz=.10):
    """Una cara w × h: color con grano por píxel y un poco más oscura por abajo."""
    r = np.random.default_rng(semilla)
    a = np.ones((h, w, 3)) * np.array(color, float)
    a *= 1 + r.uniform(-ruido, ruido, (h, w, 1))
    return a * np.linspace(1 + luz / 2, 1 - luz, h)[:, None, None]


def dibujo(a, x, y, filas, tinta):
    """Pega un dibujo de letras; cada letra es un color de «tinta» y el punto, transparente."""
    for j, f in enumerate(filas):
        for i, c in enumerate(f):
            if c != '.' and 0 <= y + j < a.shape[0] and 0 <= x + i < a.shape[1]:
                a[y + j, x + i] = tinta[c]


class Modelo:
    def __init__(s, nombre):
        s.nombre, s.H, s.cajas, s.n = nombre, {}, [], sum(map(ord, nombre)) * 1000

    def hueso(s, n, padre, p):
        s.H[n] = (padre, V(*p))

    def caja(s, hueso, tam, centro, color, mat='piel', giro=np.eye(3), caras=None, ruido=.055, luz=.10):
        """tam y centro en píxeles, en la postura de reposo. caras = {'+z': fn(imagen)} retoca una cara; '*' las retoca todas."""
        I = {}
        for f, (w, h) in {'+z': (0, 1), '-z': (0, 1), '+x': (2, 1), '-x': (2, 1), '+y': (0, 2), '-y': (0, 2)}.items():
            s.n += 1
            a = pinta(max(1, round(tam[w])), max(1, round(tam[h])), color, s.n, ruido, luz if f[1] != 'y' else 0)
            for k in ('*', f):
                if caras and k in caras:
                    caras[k](a)
            I[f] = a
        s.cajas.append(dict(hueso=hueso, tam=V(*tam), c=V(*centro), R=giro, I=I, mat=mat))


# cada cara: normal, derecha y arriba de la imagen vista de frente
CARAS = {'+z': ((0, 0, 1), (1, 0, 0), (0, 1, 0)), '-z': ((0, 0, -1), (-1, 0, 0), (0, 1, 0)), '+x': ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
         '-x': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), '+y': ((0, 1, 0), (1, 0, 0), (0, 0, -1)), '-y': ((0, -1, 0), (1, 0, 0), (0, 0, 1))}
PX = 8                                  # cada píxel de bloque ocupa 8 × 8 en la textura: nítido sin pedirle nada al motor


def lamina(cajas):
    """Todas las caras en una sola textura, cada una con un píxel de margen repetido."""
    R = [(c, f, c['I'][f]) for c in cajas for f in CARAS]
    R.sort(key=lambda r: -r[2].shape[0])
    lado = 64
    while True:
        x = y = alto = 0
        sitio = []
        for c, f, a in R:
            h, w = a.shape[0] + 2, a.shape[1] + 2
            if x + w > lado:
                x, y, alto = 0, y + alto, 0
            sitio.append((x, y)); x += w; alto = max(alto, h)
        if y + alto <= lado:
            break
        lado *= 2
    L, uv = np.zeros((lado, lado, 3)), {}
    for (c, f, a), (x, y) in zip(R, sitio):
        h, w = a.shape[:2]
        L[y:y + h + 2, x:x + w + 2] = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge')
        uv[id(c), f] = np.array([x + 1, y + 1, x + 1 + w, y + 1 + h]) / lado
    im = Image.fromarray(np.clip(L, 0, 255).round().astype(np.uint8))
    return im.resize((lado * PX, lado * PX), Image.NEAREST), uv


def careta(quien, S=512):
    """La foto, sin retocar, en un cartón cuadrado con su borde blanco."""
    im, b = Image.new('RGB', (S, S), (244, 241, 234)), round(S * .055)
    if FOTOS[quien]:
        ruta, (x, y, l) = FOTOS[quien]
        im.paste(Image.open(f'{REPO}/{ruta}').convert('RGB').crop((x, y, x + l, y + l)).resize((S - 2 * b, S - 2 * b), Image.LANCZOS), (b, b))
        return im
    d, q = ImageDraw.Draw(im), S // 16
    for j, f in enumerate(['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..']):
        for i, c in enumerate(f):
            if c == '#':
                d.rectangle([(5 + i) * q, int((3.5 + j) * q), (6 + i) * q - 1, int((4.5 + j) * q) - 1], fill=(34, 32, 38))
    return im


# ---------- cuerpos ----------
PIEL, CARTON = (222, 170, 132), (190, 158, 112)
HOMBRO, CADERA = V(6, 19, 0), V(2.05, 10, 0)


def persona(nombre, piel, manga, pierna, zapato, torso, caras_torso=None, manga_larga=True, caras_manga=None, caras_pierna=None):
    m = Modelo(nombre)
    m.hueso('Raiz', None, (0, 0, 0)); m.hueso('Cadera', 'Raiz', (0, 10, 0)); m.hueso('Torso', 'Cadera', (0, 10, 0)); m.hueso('Cabeza', 'Torso', (0, 20, 0))
    for l, s in (('L', 1), ('R', -1)):
        m.hueso(f'Brazo_{l}', 'Torso', HOMBRO * [s, 1, 1]); m.hueso(f'Antebrazo_{l}', f'Brazo_{l}', HOMBRO * [s, 1, 1] - [0, 5, 0])
        m.hueso(f'Muslo_{l}', 'Cadera', CADERA * [s, 1, 1]); m.hueso(f'Pierna_{l}', f'Muslo_{l}', CADERA * [s, 1, 1] - [0, 5, 0])
        x = s * 6
        m.caja(f'Brazo_{l}', (4, 6.4, 4), (x, 16.8, 0), manga, caras=caras_manga)
        if manga_larga:
            m.caja(f'Antebrazo_{l}', (3.9, 4, 3.9), (x, 12.5, 0), manga, caras=caras_manga)
            m.caja(f'Antebrazo_{l}', (3.5, 2, 3.5), (x, 9.8, 0), piel)
        else:
            m.caja(f'Antebrazo_{l}', (3.7, 5.8, 3.7), (x, 11.7, 0), piel)
        x = s * 2.05
        m.caja(f'Muslo_{l}', (4, 6, 4.4), (x, 7.4, 0), pierna, caras=caras_pierna)
        m.caja(f'Pierna_{l}', (3.9, 4, 4.2), (x, 3.8, 0), pierna, caras=caras_pierna)
        m.caja(f'Pierna_{l}', (4.2, 2, 5.4), (x, 1, .5), zapato)
    m.caja('Torso', (8, 10, 5), (0, 15, 0), torso, caras=caras_torso)
    m.caja('Cabeza', (9, 9, 9), (0, 24.6, 0), piel)
    m.caja('Cabeza', (9.4, .8, 9.6), (0, 24.4, 0), (52, 46, 48))      # la goma de la careta
    m.caja('Cabeza', (10, 10, .5), (0, 24.6, 5), CARTON, mat='careta')
    m.puntos = {'careta': ('Cabeza', V(0, 24.6, 5.3)), 'mano_L': ('Antebrazo_L', V(6, 9.4, 0)), 'mano_R': ('Antebrazo_R', V(-6, 9.4, 0))}
    return m


def pol():
    rosa, claro, T = (240, 150, 178), (252, 205, 218), {'r': (214, 62, 104), 'b': (255, 238, 243)}
    cor = ['r.r', 'rrr', '.r.']
    def pecho(a):
        a[:, 3:5] = claro; a[2, 3:5] = a[5, 3:5] = a[8, 3:5] = T['r']
        dibujo(a, 0, 5, cor, T); dibujo(a, 5, 2, cor, T); a[0, 1:7] = claro
    def lunares(a):
        a[2::4, 1::4] = T['b']; a[0::4, 3::4] = T['r']
    m = persona('pol-cubos', (226, 178, 146), rosa, rosa, (250, 240, 240), rosa, {'+z': pecho, '-z': lambda a: dibujo(a, 2, 3, ['.r.r', 'rrrr', 'rrrr', '.rr.'], T)}, caras_manga={'*': lunares}, caras_pierna={'*': lunares})
    pelo, r = (58, 38, 30), np.random.default_rng(4)
    m.caja('Cabeza', (9.8, 3, 9.2), (0, 29.2, -.4), pelo); m.caja('Cabeza', (9.8, 7, 2.2), (0, 25.6, -4.2), pelo)
    for s in (-1, 1):
        m.caja('Cabeza', (1.4, 4.5, 6.5), (s * 4.7, 27, -.9), pelo)
    for x in range(-4, 5, 2):           # rizos
        for z in range(-4, 5, 2):
            m.caja('Cabeza', (2, 2, 2), (x + r.uniform(-.4, .4), 30.6 + r.uniform(-.2, 1.1), z + r.uniform(-.4, .3)), np.array(pelo) * r.uniform(.85, 1.35), giro=ry(r.uniform(-20, 20)))
    for s in (-1, 1):                   # el lazo que lleva en la foto
        m.caja('Cabeza', (2.2, 2.6, 1.2), (3.2 + s * 1.7, 31.4, 5.9), (240, 105, 150), giro=rz(s * 14))
    m.caja('Cabeza', (1.3, 1.3, 1.6), (3.2, 31.3, 6), (214, 62, 104))
    def losa(a):
        a[[0, -1]] *= .74; a[:, [0, -1]] *= .74; a[7:9, :] *= .8; a[:7, 7:9] *= .8; a[9:, 3:5] *= .8; a[9:, 11:13] *= .8
    m.hueso('Bloque', 'Raiz', (0, 8, 16)); m.caja('Bloque', (16, 16, 16), (0, 8, 16), (226, 186, 92), mat='bloque', caras={'*': losa}, luz=0)
    m.puntos['bloque'] = ('Bloque', V(0, 8, 16))
    return m


def joan():
    r = np.random.default_rng(8)
    def polvo(a):
        k = r.random(a.shape[:2]) < .16
        a[k] = a[k] * .45 + np.array([150, 70, 58]) * .55
    m = persona('joan-cubos', (222, 176, 146), (38, 50, 86), (112, 98, 80), (78, 52, 36), (38, 50, 86), {'*': polvo}, caras_manga={'*': polvo}, caras_pierna={'*': polvo})
    cinto = (70, 48, 34)
    m.caja('Torso', (8.4, 1.4, 5.4), (0, 10.8, 0), cinto); m.caja('Torso', (1.8, 1.6, .5), (0, 10.8, 2.8), (200, 176, 96))
    amar = (244, 184, 44)               # casco de obra con su linterna
    m.caja('Cabeza', (10.2, 2.6, 10.2), (0, 30.2, 0), amar); m.caja('Cabeza', (8, 1.4, 8), (0, 32, 0), amar); m.caja('Cabeza', (1.8, 1, 10.6), (0, 32.6, 0), (214, 150, 28))
    m.caja('Cabeza', (11, .8, 13), (0, 29.2, .8), (226, 164, 34)); m.caja('Cabeza', (3, 2.4, 1.4), (0, 31, 5.6), (70, 72, 80), caras={'+z': lambda a: a.__setitem__(slice(None), (255, 246, 206))})
    pelo, r = (44, 32, 28), np.random.default_rng(5)
    m.caja('Cabeza', (9.8, 5.4, 1.6), (0, 26.4, -4.4), pelo)
    for s in (-1, 1):                   # los rizos que no le caben en el casco
        m.caja('Cabeza', (1.2, 4, 6.4), (s * 4.7, 27.2, -.8), pelo)
        for y, z in ((28, 3.2), (26, 2.6), (25, .4), (24.6, -2), (26.4, -3.6)):
            m.caja('Cabeza', (1.8, 1.9, 1.9), (s * (5 + r.uniform(0, .4)), y + r.uniform(-.4, .4), z), np.array(pelo) * r.uniform(.9, 1.4), giro=rx(r.uniform(-20, 20)))
    for x in (-3.6, -1.2, 1.2, 3.6):
        m.caja('Cabeza', (2, 2, 1.8), (x, 23.6 + r.uniform(-.4, .5), -4.9), np.array(pelo) * r.uniform(.9, 1.4), giro=rz(r.uniform(-20, 20)))
    hierro, palo = (176, 186, 196), (134, 92, 54)
    m.hueso('Pico', 'Raiz', (0, 0, 0))  # el mango va en +Y; la cabeza, en el plano YZ; la punta que pica, en +Z
    m.caja('Pico', (1.3, 17, 1.3), (0, 6.5, 0), palo, mat='pico')
    for z, y, g, n in ((0, 15.4, 0, 4), (3.3, 14.9, 14, 3.4), (5.9, 13.7, 34, 2.8), (-3.3, 14.9, -14, 3.4), (-5.9, 13.7, -34, 2.8)):
        m.caja('Pico', (1.8 if n > 3 else 1.3, 1.9, n), (0, y, z), hierro, mat='pico', giro=rx(g))
    m.puntos['punta'] = ('Pico', V(0, 12.8, 7.2))
    for i in range(3):
        m.hueso(f'Gota_{i}', 'Raiz', (0, 0, 0)); m.caja(f'Gota_{i}', (1.7, 2.3, 1.7), (0, 0, 0), (70, 160, 236), mat='gotas')
    return m


def ana():
    azul, marino, pelo = (126, 172, 214), (38, 48, 84), (66, 44, 34)
    T = {'d': (84, 126, 170), 'w': (246, 246, 240), 'a': (238, 190, 52), 'r': (200, 44, 48), 'v': (60, 140, 78)}
    def pecho(a):
        a[:, 4] *= .88; a[3::3, 4] = T['w']; dibujo(a, 0, 3, ['ddd', 'd.d', 'ddd'], T); dibujo(a, 5, 3, ['ddd', 'dad', 'ddd'], T)
    def parche(a):
        dibujo(a, 1, 1, ['av', 'ra'], T)
    m = persona('ana-cubos', (238, 196, 168), azul, marino, (96, 62, 40), azul, {'+z': pecho}, caras_manga={'+x': parche, '-x': parche})
    m.caja('Torso', (8.4, 1.4, 5.4), (0, 10.8, 0), (92, 58, 36)); m.caja('Torso', (1.6, 1.6, .5), (0, 10.8, 2.8), (214, 190, 110))
    def bandera(a):                     # pañoleta de Aragón: amarilla con barras rojas
        a[:] = T['a']; a[:, 1::2] = T['r']
    m.caja('Torso', (8.8, 1.5, 5.8), (0, 19.6, 0), T['a'], caras={'*': bandera})
    for s in (-1, 1):
        m.caja('Torso', (1.7, 5, .8), (s * 1.3, 17.2, 2.9), T['a'], giro=rz(s * -22), caras={'*': lambda a: a.__setitem__(slice(1, None, 2), T['r'])})
        m.caja('Torso', (1.3, 3, .7), (s * .8, 13.6, 2.9), T['a'], giro=rz(s * 16), caras={'*': lambda a: a.__setitem__(slice(1, None, 2), T['r'])})
    m.caja('Torso', (1.6, 1.4, 1.2), (0, 15.3, 3.1), (120, 74, 40))
    m.caja('Cabeza', (10, 13, 2.4), (0, 22.6, -4.6), pelo)
    for s in (-1, 1):
        m.caja('Cabeza', (1.3, 10, 7), (s * 4.9, 24, -1.2), pelo); m.caja('Cabeza', (1.6, 9, 1.8), (s * 5.3, 21.4, 3.6), np.array(pelo) * 1.15)
    fiel = (150, 112, 72)               # sombrero de ala ancha
    m.caja('Cabeza', (16, .9, 16), (0, 30.1, 0), fiel); m.caja('Cabeza', (9.4, 3, 9.4), (0, 31.8, 0), fiel); m.caja('Cabeza', (9.7, 1, 9.7), (0, 31, 0), (84, 52, 34))
    for x, z in ((-2.2, 0), (2.2, 0), (0, -2.2), (0, 2.2)):
        m.caja('Cabeza', (3.6, 1.6, 3.6), (x, 33.8, z), np.array(fiel) * 1.05)
    cuero = (140, 86, 48)
    m.caja('Torso', (7.4, 8, 3.4), (0, 15.4, -4.2), cuero); m.caja('Torso', (7.8, 3, 3.8), (0, 18.4, -4.2), np.array(cuero) * .8); m.caja('Torso', (5, 3, 1), (0, 13.4, -6.2), np.array(cuero) * 1.12)
    m.caja('Torso', (9.6, 2.2, 2.6), (0, 20.8, -4.2), (90, 122, 84))
    m.hueso('Dedo', 'Antebrazo_R', (-6, 9, 0)); m.caja('Dedo', (1.1, 2.6, 1.1), (-6, 7.8, .6), (238, 196, 168))
    def pepitas(a):
        h, w = a.shape[:2]
        for x, y in ((1, 1), (3, 2), (1, 3), (2, 0)):
            if x < w and y < h:
                a[y, x] = (74, 44, 30)
    for n in ('Galleta', 'Galleta_L'):  # la que da y la que se come
        m.hueso(n, 'Raiz', (0, 0, 0))
        m.caja(n, (3, 4, 1.1), (0, 0, 0), (214, 156, 86), mat='galleta', caras={'*': pepitas}); m.caja(n, (4, 3, 1), (0, 0, 0), (206, 148, 80), mat='galleta', caras={'*': pepitas})
    m.puntos['galleta'] = ('Galleta', V(0, 0, 0))
    return m


def ciervo():
    m, c, cl = Modelo('ciervo-cubos'), (176, 112, 62), (240, 222, 196)
    r = np.random.default_rng(11)
    def motas(a):
        h, w = a.shape[:2]
        for _ in range(w * h // 14):
            a[r.integers(0, max(1, h - 3)), r.integers(0, w)] = (246, 230, 204)
    def lado(a):
        motas(a); a[-1:] = cl
    m.hueso('Raiz', None, (0, 0, 0))
    m.hueso('Cuerpo', 'Raiz', (0, 11.5, 0))
    m.caja('Cuerpo', (7, 7, 13), (0, 11.5, 0), c, caras={'+x': lado, '-x': lado, '+y': motas, '-y': lambda a: a.__setitem__(slice(None), cl), '+z': lambda a: a.__setitem__((slice(3, None), slice(2, 5)), cl)})
    m.hueso('Cabeza', 'Raiz', (0, 14, 5.5))
    m.caja('Cabeza', (3.8, 8, 4), (0, 16.6, 6.6), c, giro=rx(24), caras={'+z': lambda a: a.__setitem__((slice(None), slice(1, 3)), cl)})
    m.caja('Cabeza', (5.4, 5, 6), (0, 21.6, 9), c, caras={'+y': lambda a: a.__setitem__(slice(None), np.array(c) * .8)})
    m.caja('Cabeza', (3.4, 1.9, 3.4), (0, 21, 13.2), cl); m.caja('Cabeza', (1.8, 1.1, .8), (0, 21.7, 14.9), (40, 28, 28))
    m.hueso('Mandibula', 'Cabeza', (0, 19.8, 10.6)); m.caja('Mandibula', (3, 1, 4), (0, 19.4, 12.4), cl)
    asta = (118, 84, 58)
    for s in (-1, 1):
        m.caja('Cabeza', (3.6, 1.8, 1), (s * 4.1, 23.4, 7), c, giro=rz(s * 18), caras={'+z': lambda a: a.__setitem__((slice(None), slice(1, 3)), (236, 176, 160))})
        for t, p, g in (((1.1, 4.5, 1.1), (1.9, 26, 8), -14), ((1.1, 5, 1.1), (3.6, 29.4, 7.4), -28), ((1, 3.4, 1), (2.1, 29.4, 8.8), 14), ((1, 3, 1), (5.4, 31.4, 7.4), 8), ((1, 2.6, 1), (3.4, 32.4, 7), 6)):
            m.caja('Cabeza', t, V(*p) * [s, 1, 1], asta, giro=rz(s * g))
        m.hueso(f'Ojo_{"L" if s > 0 else "R"}', 'Cabeza', (s * 2.6, 22.2, 10.2))
        def ojo(a):
            a[:] = (28, 20, 24); a[0, 0] = (250, 250, 250)
        m.caja(f'Ojo_{"L" if s > 0 else "R"}', (.8, 2, 2), (s * 2.6, 22.2, 10.2), (28, 20, 24), caras={'*': ojo}, ruido=0, luz=0)
    m.hueso('Cola', 'Raiz', (0, 14, -6.5)); m.caja('Cola', (2, 3.4, 1.4), (0, 13.2, -7.2), c, giro=rx(-20), caras={'-z': lambda a: a.__setitem__(slice(None), (252, 246, 236))})
    for i, (x, z) in enumerate(((2.3, 5), (-2.3, 5), (2.3, -5), (-2.3, -5))):
        m.hueso(f'Pata_{i}', 'Raiz', (x, 8.6, z)); m.caja(f'Pata_{i}', (2.1, 7.4, 2.1), (x, 5.3, z), np.array(c) * .92); m.caja(f'Pata_{i}', (2.3, 1.7, 2.4), (x, .85, z), (54, 38, 34))
    m.puntos = {'boca': ('Cabeza', V(0, 20, 14.4)), 'lomo': ('Cuerpo', V(0, 15, 0))}
    return m


# ---------- actuación: cada función da, para el segundo t, la matriz de cada hueso en el mundo (en píxeles) y su escala ----------
def dos_huesos(h, m, codo, l1=5., l2=4.6):
    """Del hombro h a la mano m con el codo hacia «codo». → giros del hueso de arriba y del de abajo, y dónde queda el codo."""
    d = m - h
    L = np.clip(np.linalg.norm(d), 1.2, l1 + l2 - 1e-4)
    d = d / np.linalg.norm(d)
    p = codo - d * (codo @ d)
    p /= np.linalg.norm(p)
    a = np.arccos(np.clip((l1 ** 2 + L ** 2 - l2 ** 2) / (2 * l1 * L), -1, 1))
    c = h + (d * np.cos(a) + p * np.sin(a)) * l1
    f = h + d * L
    return c, f, p


def orienta(abajo, frente):
    y = -abajo / np.linalg.norm(abajo)
    z = frente - y * (frente @ y)
    z /= np.linalg.norm(z)
    return np.stack([np.cross(y, z), y, z], 1)


def cuerpo(m, raiz=(0, 0, 0), giro=0, baja=0, cadera=(0, 0, 0), torso=(0, 0, 0), cabeza=(0, 0, 0), manos=None, pies=None, codos=None):
    """manos y pies = {'L': punto}: las manos, desde el torso (giran con él); los pies, desde la raíz. Ángulos (cabeceo, giro, ladeo) en grados."""
    E = lambda a: ry(a[1]) @ rx(a[0]) @ rz(a[2])
    M = {'Raiz': mat(ry(giro), raiz)}
    M['Cadera'] = M['Raiz'] @ mat(E(cadera), V(0, 10 - baja, 0))
    M['Torso'] = M['Cadera'] @ mat(E(torso))
    M['Cabeza'] = M['Torso'] @ mat(E(cabeza), V(0, 10, 0))
    for l, s in (('L', 1), ('R', -1)):
        T = M['Torso']
        h = HOMBRO * [s, 1, 1] - [0, 10, 0]
        q = V(*(manos or {}).get(l, (s * 6.6, 9.6, .8))) - [0, 10, 0]
        k = V(*(codos or {}).get(l, (s * .35, -.2, -1)))
        c, f, p = dos_huesos(h, q, k)
        for n, a, b in ((f'Brazo_{l}', h, c), (f'Antebrazo_{l}', c, f)):
            M[n] = T @ mat(orienta(b - a, -p), a)
        K = M['Cadera']
        a0 = (K @ np.r_[CADERA * [s, 1, 1] - [0, 10, 0], 1])[:3]
        pie = (M['Raiz'] @ np.r_[V(*(pies or {}).get(l, (s * 2.05, 0, 0))), 1])[:3]
        c, f, p = dos_huesos(a0, pie, M['Raiz'][:3, :3] @ V(s * .08, 0, 1), 5, 5)
        for n, a, b in ((f'Muslo_{l}', a0, c), (f'Pierna_{l}', c, f)):
            M[n] = mat(orienta(b - a, p), a)
    return M


def mano(M, l):
    return (M[f'Antebrazo_{l}'] @ V(0, -4.6, 0, 1))[:3]


NADA = 1e-3


def pol_pone(m, t):
    """0 a 1 levanta el bloque y lo planta (1,0) · 1,3 brazos en jarras, pecho fuera · 2 a 2,6 asiente, orgullosísimo."""
    q = clave(t, (0, (0, 14, 7.5)), (.45, (0, 22, 7)), (.78, (0, 21, 7)), (1, (0, 14, 9.4)), (1.12, (0, 14, 9.4)))
    j = float(clave(t, (1.12, 0), (1.45, 1)))
    manos = {l: (1 - j) * (q + [s * 2.6, 0, -1.2]) + j * V(s * 5.2, 11.4, 2.6) + V(s * 5, 0, 2) * np.sin(np.pi * j) for l, s in (('L', 1), ('R', -1))}
    salto = float(clave(t, (1.45, 0), (1.6, 1), (1.75, 0))) * 2.2
    si = golpe(t, 2.1, .12, .16) + golpe(t, 2.45, .12, .18)
    baja = float(clave(t, (0, .3), (.8, .1), (1, 1.6), (1.4, .2))) + .3 * golpe(t, 1.8, .06, .2)
    M = cuerpo(m, raiz=(0, salto, 0), baja=baja, torso=(float(clave(t, (0, 4), (.45, -8), (1, 20), (1.45, -9))), 0, 0),
               cabeza=(float(clave(t, (.45, -6), (1, 4), (1.5, -4))) + si * 13, float(clave(t, (1.9, 0), (2.3, 9), (3, 9))), j * 5), manos=manos,
               codos={'L': V(1, -.3, -.4 - .5 * (1 - j)), 'R': V(-1, -.3, -.4 - .5 * (1 - j))}, pies={'L': (3, salto * .1, 0), 'R': (-3, salto * .1, 0)})
    z = 1 if t >= 1 else .36
    en = (M['Torso'] @ np.r_[q - [0, 10, 0] + [0, 0, 1.2], 1])[:3]
    if t >= 1:
        z = 1 + .10 * np.exp(-(t - 1) * 9) * np.cos((t - 1) * 34); en = V(0, 8 * z, 16)
    M['Bloque'] = mat(ry(0 if t >= 1 else 28), en)
    return M, {'Bloque': (z, z, z)}


def pol_fila(m, t):
    """Se mece, 1,2 a 2,3 saluda a cámara, 2,9 mira a los lados y se encoge de hombros (3,3 a 4,3)."""
    b, s = onda(t, 3.5), float(clave(t, (.9, 0), (1.25, 1), (2.2, 1), (2.6, 0)))
    e = float(clave(t, (3.1, 0), (3.4, 1), (4.1, 1), (4.5, 0)))
    i, d = V(6.8, 9.8, .8), V(-6.8, 9.8, .8)
    d = d * (1 - s) + V(-9.8 + 1.6 * np.sin(t * 19) * s, 25.5, 3) * s
    i, d = i * (1 - e) + V(9.6, 14.4, 5) * e, d * (1 - e) + V(-9.6, 14.4, 5) * e
    M = cuerpo(m, baja=.25 + .15 * b, torso=(1 + b, 2 * onda(t, 7), 1.2 * onda(t, 7)), cabeza=(-1.5 * b, float(clave(t, (2.5, 0), (2.8, 24), (3.2, 24), (3.6, -22), (4.3, -22), (4.8, 0))), s * 7 - e * 8), manos={'L': i, 'R': d})
    M['Bloque'] = mat(p=(0, 0, 0))
    return M, {'Bloque': (NADA,) * 3}


def con_pico(M, m, p, g, lado=0):
    """El pico con el mango desde p; g = grados del mango sobre la horizontal de delante."""
    R = ry(lado) @ rx(90 - g)
    M['Pico'] = mat(R, p)
    return M


def joan_pica(m, t):
    """Un golpe cada medio segundo desde 0,25, en bucle. Con una mano, por su derecha, y la otra en la rodilla; la cara, siempre a la vista."""
    T = .5
    u = ((t - .25) / T) % 1             # 0 = golpe
    sube = float(clave(u, (0, 0), (.16, .04), (.72, 1), (.80, 1), (1, 0)))
    seco = np.exp(-u * 9)
    g = -8 + 122 * sube + 7 * seco * np.sin(u * 40)
    vaiven = onda(t, 3)
    p = V(-7.2, 11.5, 7.6) * (1 - sube) + V(-9.6, 21.5, 4.5) * sube
    tor = V(20 - 13 * sube, 9 - 17 * sube, 3 + 2 * vaiven)
    baja = 1.5 - .9 * sube
    E = ry(tor[1]) @ rx(tor[0]) @ rz(tor[2])
    R = rx(90 - g)
    eje = R @ V(0, 1, 0)
    al = lambda q: E.T @ (q - V(0, 10 - baja, 0)) + [0, 10, 0]
    M = cuerpo(m, baja=baja, torso=tor, cabeza=(-tor[0] - 4 + 7 * seco, 7 - tor[1] + 3 * vaiven, 7 * onda(t, 1.5)), manos={'R': al(p + eje * .6), 'L': al(V(4.6, 9.4 - .6 * baja, 4.4))},
               codos={'L': V(1, .1, -.3), 'R': V(-.9, -.6, -.3)}, pies={'L': (3, 0, 2.4), 'R': (-3, 0, -2.2)})
    M['Pico'] = mat(R, p)
    esc = {}
    for i in range(3):                  # sudor: sale de la cabeza y cae
        v = ((t - .3 * i - .25) % 1.0) / .7
        c = (M['Cabeza'] @ V((5.4, -5.4, 4.8)[i], 7, 2, 1))[:3]
        M[f'Gota_{i}'] = mat(ry(40 * i), c + V((1, -1, .7)[i] * 5 * v, 5 * v - 15 * v * v, 1.5 * v))
        k = NADA if v >= 1 else min(1, v * 8) * (1 - .3 * v)
        esc[f'Gota_{i}'] = (k,) * 3
    return M, esc


def joan_fila(m, t):
    """Pico al hombro; se va durmiendo de pie (1 a 3), pega un respingo (3,1) y vuelve a caer (4,5 a 6)."""
    s = float(clave(t, (.4, 0), (2.9, 1), (3.1, -.35), (3.5, 0), (4.3, 0), (6.1, .75), (6.35, -.2), (6.8, 0)))
    b = onda(t, 3.5)
    p = V(-6.2, 13.4, 5.2)
    M = cuerpo(m, baja=.5 + .15 * b + max(0, s) * .7, torso=(5 + b + 7 * s, -3, 2 * s), cabeza=(6 + 25 * s, 3 * onda(t, 7), 9 * max(0, s)),
               manos={'R': p, 'L': V(6.8, 9.8, 1.4)}, codos={'R': V(-.7, -.8, -.5)}, pies={'L': (2.6, 0, .6), 'R': (-2.6, 0, -.6)})
    M['Pico'] = mat(M['Torso'][:3, :3] @ rz(7) @ rx(-52), mano(M, 'R')) @ mat(p=(0, -1.2, 0))
    for i in range(3):
        M[f'Gota_{i}'] = mat(p=(0, 20, 0))
    return M, {f'Gota_{i}': (NADA,) * 3 for i in range(3)}


def en_mano(M, l, giro=rx(-90), mas=(0, -1.2, 1.9)):
    A = M[f'Antebrazo_{l}'].copy()
    return A @ mat(giro, V(0, -4.6, 0) + mas)


BOCA_L = V(3.4, 21.8, 9.4)              # donde se lleva la galleta, delante de la careta


def ana_senala(m, t):
    """Brazo tieso señalando el tajo, con un empujón en 0,5, 1,5 y 2,5 · muerde la galleta en 1 y 2 · da golpecitos con el pie."""
    e = sum(golpe(t, k, .12, .2) for k in (.5, 1.5, 2.5))
    c = sum(float(clave(t, (k - .3, 0), (k - .06, 1), (k + .1, 1), (k + .38, 0))) for k in (1, 2))
    mu = sum(golpe(t, k, .05, .1) for k in (1, 1.14, 1.28, 2, 2.14, 2.28))
    d = V(-5.4, 23 - 4.6 * e, 8.6 + 1.2 * e)
    i = V(6.4, 13.4, 5.6) * (1 - c) + BOCA_L * c
    pie = max(0, onda(t, .5)) * 1.0
    M = cuerpo(m, baja=.25, torso=(1 + 5 * e, 6 - 5 * e, 0), cabeza=(-3 + 5 * mu + 4 * e, -6 + 10 * c, 4 * c), manos={'L': i, 'R': d}, codos={'L': V(.9, -.8, -.2), 'R': V(-.4, -1, 0)}, pies={'R': (-2.6, pie, 1.4), 'L': (2.6, 0, -.4)})
    M['Dedo'] = M['Antebrazo_R'] @ mat(p=(0, -5, 0)); M['Galleta'] = mat(p=(0, 0, 0))
    M['Galleta_L'] = en_mano(M, 'L')
    k = 1 if t < 1 else .8 if t < 2 else .6
    return M, {'Dedo': (1, 1, 1), 'Galleta': (NADA,) * 3, 'Galleta_L': (k, k, 1)}


SEPARA = 28                             # píxeles (1,75 m) entre el origen de Ana y el del ciervo, cara a cara
BOCADOS = (1., 2., 3.)


def ana_galletas(m, t):
    """Le da una galleta en 1 y otra en 2; la tercera se la lanza (2,62) y le llega en 3. Aplaude, y en 4 mira hacia arriba y se queda tiesa."""
    boca = lambda k: ciervo_boca(k) * [-1, 1, -1] + [0, 0, SEPARA]
    b1, b2 = boca(.97), boca(1.97)
    saca = V(-7.4, 15, -5.5)            # la mochila
    cerca = lambda b: V(-1.5, b[1] - 1.5, min(b[2] - 2.6, 9.2))
    d = clave(t, (0, saca), (.25, saca), (.8, cerca(b1)), (1.04, cerca(b1)), (1.3, saca), (1.42, saca), (1.8, cerca(b2)), (2.04, cerca(b2)), (2.26, saca), (2.36, saca), (2.5, (-7.5, 14, 0)), (2.66, (-4, 25.5, 7.5)), (3, (-4.6, 21, 7.5)), (3.3, (-3, 16.5, 7.5)), (4, (-3, 16.5, 7.5)), (4.3, (-5, 13, 5)))
    pal = max(0, np.sin((t - 3.2) * 2 * np.pi / .22)) if 3.2 < t < 3.95 else 0
    d = d + V(1.6 * pal, 0, 0)
    i = clave(t, (0, (6.8, 10, 1)), (2.6, (6.8, 10, 1)), (3.2, (3, 16.5, 7.5)), (4, (3, 16.5, 7.5)), (4.3, (5, 13, 5))) - V(1.6 * pal, 0, 0)
    arr = float(clave(t, (1, 0), (1.4, 5), (2, 8), (2.4, 14), (3, 16), (3.5, 21), (4, 21), (4.25, 29)))
    tor = V(clave(t, (0, 2), (.25, 2), (.9, 9), (1.3, 1), (1.9, 6), (2.3, 0), (2.55, -8), (2.7, 9), (3.1, 0), (4, 0), (4.3, -9)), clave(t, (0, -14), (.25, -14), (.8, 9), (1.05, 9), (1.35, -14), (1.8, 9), (2.05, 9), (2.3, -14), (2.66, 10), (3.1, 0)), 0)
    M = cuerpo(m, baja=.3 + .5 * golpe(t, .95, .4, .3), torso=tor, cabeza=(-arr - tor[0] * .5, -tor[1] * .6, 0), manos={'L': i, 'R': d}, codos={'L': V(.8, -.8, -.3), 'R': V(-.8, -.8, -.4)}, pies={'L': (2.6, 0, 0), 'R': (-2.6, 0, float(clave(t, (.3, 0), (.8, 2.4))))})
    M['Dedo'] = M['Antebrazo_R'].copy(); G = en_mano(M, 'R'); k = 1
    if t < .16 or 1. <= t < 1.36 or 2. <= t < 2.31 or t >= 3:
        k = NADA
    if 2.64 <= t < 3.1:                 # por el aire; ya comida, se queda un instante en la boca, encogida
        u = min(1, (t - 2.64) / .36)
        a, b = V(-4, 26, 9.5), boca(2.97)
        G = mat(rx(-700 * u), a * (1 - u) + b * u + V(0, 9 * u * (1 - u), 0))
    for tb, b in ((.97, b1), (1.97, b2)):  # el último palmo la lleva a la boca
        w = float(clave(t, (tb - .14, 0), (tb, 1)))
        if tb - .14 < t < tb + .1:
            G[:3, 3] = G[:3, 3] * (1 - w) + b * w
    M['Galleta'] = G; M['Galleta_L'] = mat(p=(0, 0, 0))
    return M, {'Dedo': (NADA,) * 3, 'Galleta': (k,) * 3, 'Galleta_L': (NADA,) * 3}


def ana_fila(m, t):
    """Come galletas mirando a cámara: muerde en 1,2 y 5,2; en 2,8 mira a Joan y le da un codazo (3,1)."""
    c = sum(float(clave(t, (k - .45, 0), (k - .08, 1), (k + .12, 1), (k + .55, 0))) for k in (1.2, 5.2))
    mu = sum(golpe(t, k + j * .17, .06, .1) for k in (1.2, 5.2) for j in range(5))
    b, co = onda(t, 3.5), golpe(t, 3.1, .18, .3)
    mira = float(clave(t, (2.4, 0), (2.75, 1), (3.5, 1), (4, 0)))
    d = V(-6.4, 13.2, 5.4) * (1 - c) + BOCA_L * [-1, 1, 1] * c
    M = cuerpo(m, baja=.25 + .15 * b, torso=(1 + b, 3 * mira, -5 * co), cabeza=(-1.5 * b + 4 * mu, 34 * mira - 8 * c, 3 * c), manos={'R': d, 'L': V(6.8 + 3.4 * co, 9.9 + 4 * co, .8)}, codos={'R': V(-.9, -.8, -.2), 'L': V(1, 0, -.6)})
    M['Dedo'] = M['Antebrazo_R'].copy(); M['Galleta'] = en_mano(M, 'R'); M['Galleta_L'] = mat(p=(0, 0, 0))
    return M, {'Dedo': (NADA,) * 3, 'Galleta': (1, 1, 1), 'Galleta_L': (NADA,) * 3}


def hinchazon(t):
    """0 a 1, en tres escalones: cada galleta tarda 0,18 en hacer efecto y rebota como un flan."""
    s = 0.
    for tb, k in zip(BOCADOS, (.13, .27, .60)):
        u = t - tb - .18
        if u > 0:
            s += k * (1 - np.exp(-u * 7) * np.cos(u * 17))
    return s


def ciervo_medidas(t):
    s = hinchazon(t)
    q = lambda a, b: a + (b - a) * s
    w, h, l, abajo, morro = q(7, 50), q(7, 44), q(13, 50), q(8, 5.5), q(6.5, 8.5)
    cuello = V(0, abajo + h * (6 / 7) * (1 - .02 * s), morro - 1 + 3.5 * s)   # la cabeza sale con el cuerpo, que si no la tapa
    return s, w, h, l, abajo, morro, cuello


def ciervo_cabeza(t):
    *_, cuello = ciervo_medidas(t)
    pide = sum(float(clave(t, (tb - .55, 0), (tb - .1, 1), (tb + .05, 1), (tb + .3, 0))) for tb in BOCADOS)
    masca = sum(golpe(t, tb + .1 + j * .14, .05, .08) for tb in BOCADOS for j in range(4))
    quieto = float(clave(t, (3.95, 0), (4.1, 1)))
    R = ry(5 * onda(t, 2.6) * (1 - quieto) * (1 - pide)) @ rx(-3 * pide + 5 * masca * (1 - quieto) - 17 * quieto)
    return mat(R, cuello), pide, masca, quieto


def ciervo_boca(t):
    M, *_ = ciervo_cabeza(t)
    return (M @ np.r_[V(0, 20, 14.4) - V(0, 14, 5.5), 1])[:3]


def ciervo_engorda(m, t):
    """Come en 1, 2 y 3 y a cada bocado se hincha. En 4 se queda tieso mirando arriba; de 4,5 al final tiembla, a punto de reventar."""
    s, w, h, l, abajo, morro, _ = ciervo_medidas(t)
    C, pide, masca, quieto = ciervo_cabeza(t)
    tiembla = float(clave(t, (4.5, 0), (5.8, 1))) if t > 4.5 else 0
    j = V(np.sin(t * 97), .6 * np.sin(t * 121 + 1), np.sin(t * 83 + 2)) * tiembla * 1.1
    M = {'Raiz': np.eye(4), 'Cuerpo': mat(rz(1.2 * tiembla * np.sin(t * 75)), V(0, abajo + h / 2, morro - l / 2) + j)}
    M['Cabeza'] = mat(C[:3, :3], C[:3, 3] + j * 1.2)
    R = lambda n: V(*m.H[n][1]) - V(*m.H['Cabeza'][1])
    M['Mandibula'] = M['Cabeza'] @ mat(rx(26 * pide * (1 - masca) + 14 * (1 - masca) * quieto), R('Mandibula'))
    for o in 'LR':
        M[f'Ojo_{o}'] = M['Cabeza'] @ mat(p=R(f'Ojo_{o}'))
    M['Cola'] = mat(rx(-30 * s) @ rz(24 * np.sin(t * 22) * (1 - quieto)), V(0, abajo + h * .86, morro - l) + j)
    for i, (x, z) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
        cx, cz = x * (2.3 + (w - 7) * .30), (morro - 1.5 - (l - 13) * .16) if z > 0 else (morro - l + 1.5 + (l - 13) * .16)
        M[f'Pata_{i}'] = mat(rz(x * 9 * s) @ rx(-z * 9 * s), V(cx, 8.6 * (1 - .05 * s), cz))
    oj = 1 + .7 * quieto + .12 * s
    return M, {'Cuerpo': (w / 7, h / 7, l / 13), 'Ojo_L': (1.05, oj, oj), 'Ojo_R': (1.05, oj, oj)}


MODELOS = {'pol-cubos': (pol, {'fila': (7, pol_fila), 'pone': (3, pol_pone)}),
           'joan-cubos': (joan, {'fila': (7, joan_fila), 'pica': (3, joan_pica)}),
           'ana-cubos': (ana, {'fila': (7, ana_fila), 'señala': (3, ana_senala), 'galletas': (6, ana_galletas)}),
           'ciervo-cubos': (ciervo, {'engorda': (6, ciervo_engorda)})}


# ---------- GLB ----------
class Glb:
    def __init__(s):
        s.b, s.v, s.a, s.im, s.tex = bytearray(), [], [], [], []

    def vista(s, d, target=None):
        s.b.extend(b'\0' * (-len(s.b) % 4))
        s.v.append(dict(buffer=0, byteOffset=len(s.b), byteLength=len(d), **({'target': target} if target else {})))
        s.b.extend(d)
        return len(s.v) - 1

    def dato(s, x, tipo, target=None, mm=False):
        x = np.ascontiguousarray(x)
        q = dict(bufferView=s.vista(x.tobytes(), target), componentType={'f4': 5126, 'u1': 5121, 'u2': 5123, 'u4': 5125}[x.dtype.str[1:]], count=len(x), type=tipo)
        if mm:
            q['min'], q['max'] = np.atleast_1d(x.min(0)).tolist(), np.atleast_1d(x.max(0)).tolist()
        s.a.append(q)
        return len(s.a) - 1

    def textura(s, im, **k):
        f = io.BytesIO(); im.save(f, 'WEBP', **k)
        s.im.append(dict(bufferView=s.vista(f.getvalue()), mimeType='image/webp'))
        s.tex.append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.im) - 1))))
        return len(s.tex) - 1


ASPECTO = {'pico': (.45, .35), 'gotas': (.12, 0), 'careta': (.7, 0)}      # aspereza y metal; lo demás, 0,9 y 0


def hace(nombre, salida):
    fn, clips = MODELOS[nombre]
    m = fn()
    H = list(m.H)
    ip = [H.index(m.H[h][0]) if m.H[h][0] else -1 for h in H]
    g, prims, mats = Glb(), [], []
    im, uvs = lamina(m.cajas)
    tex = g.textura(im, lossless=True)
    foto = g.textura(careta(nombre.split('-')[0]), quality=93, method=6) if nombre.split('-')[0] in FOTOS else None
    grupos = {}
    for c in m.cajas:
        for f in CARAS:                 # la foto, en su material; los cantos y el dorso de la careta son cartón
            grupos.setdefault('carton' if c['mat'] == 'careta' and f != '+z' else c['mat'], []).append((c, f))
    for n, L in grupos.items():
        P, N, T, UV, J, I = [], [], [], [], [], []
        for c, f in L:
            z, x, y = (V(*q) for q in CARAS[f])
            e = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) / 2
            q = (z / 2 + e[:, :1] * x + e[:, 1:] * y) * c['tam'] @ c['R'].T + c['c']
            u0, v0, u1, v1 = (0, 0, 1, 1) if n == 'careta' else uvs[id(c), f]
            o = len(P) * 4
            P.append(q * U); N.append(np.tile(c['R'] @ z, (4, 1))); T.append(np.tile(np.r_[c['R'] @ x, 1], (4, 1)))
            UV.append([[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); J.append(np.full(4, H.index(c['hueso']))); I += [o, o + 1, o + 2, o, o + 2, o + 3]
        J = np.concatenate(J)
        f4 = lambda q: np.concatenate(q).astype(np.float32)
        asp, met = ASPECTO.get(n, (.9, 0))
        mats.append(dict(name=n, pbrMetallicRoughness=dict(baseColorTexture=dict(index=foto if n == 'careta' else tex), roughnessFactor=asp, metallicFactor=met)))
        prims.append(dict(material=len(mats) - 1, indices=g.dato(np.array(I, np.uint32), 'SCALAR', 34963), attributes=dict(
            POSITION=g.dato(f4(P), 'VEC3', 34962, True), NORMAL=g.dato(f4(N), 'VEC3', 34962), TANGENT=g.dato(f4(T), 'VEC4', 34962), TEXCOORD_0=g.dato(f4(UV), 'VEC2', 34962),
            JOINTS_0=g.dato(np.c_[J, np.zeros((len(J), 3))].astype(np.uint16), 'VEC4', 34962), WEIGHTS_0=g.dato(np.tile(np.float32([1, 0, 0, 0]), (len(J), 1)), 'VEC4', 34962))))
    nodos, anim, datos = [dict(name=nombre, children=[])], [], {}
    for i, h in enumerate(H):
        nodos.append(dict(name=h)); nodos[ip[i] + 1].setdefault('children', []).append(i + 1)
    for n, (dur, f) in clips.items():
        ts = np.arange(round(dur * FPS) + 1) / FPS
        S = [f(m, t) for t in ts]
        W = np.array([[M[h] for h in H] for M, _ in S])
        E = np.array([[e.get(h, (1, 1, 1)) for h in H] for _, e in S])
        W[..., :3, 3] *= U
        loc = np.stack([W[:, i] if p < 0 else np.linalg.inv(W[:, p]) @ W[:, i] for i, p in enumerate(ip)], 1)
        Q = np.array([[cuat(q[:3, :3]) for q in F] for F in loc])
        for k in range(1, len(ts)):
            Q[k][(Q[k] * Q[k - 1]).sum(-1) < 0] *= -1
        ent, sam, can = g.dato(ts.astype(np.float32), 'SCALAR', mm=True), [], []
        for i in range(len(H)):
            for ruta, x, tipo in (('translation', loc[:, i, :3, 3], 'VEC3'), ('rotation', Q[:, i], 'VEC4'), ('scale', E[:, i], 'VEC3')):
                if not anim:
                    nodos[i + 1][ruta] = x[0].tolist()
                # cada clip lleva todos los canales: al pasar de uno a otro no se queda nada del anterior
                fijo = np.ptp(x, axis=0).max() < 1e-7
                e = g.dato(np.float32([0, dur]), 'SCALAR', mm=True) if fijo else ent
                sam.append(dict(input=e, output=g.dato((x[[0, -1]] if fijo else x).astype(np.float32), tipo), interpolation='LINEAR'))
                can.append(dict(sampler=len(sam) - 1, target=dict(node=i + 1, path=ruta)))
        anim.append(dict(name=n, samplers=sam, channels=can))
        datos[n] = dict(duracion=dur, puntos={})
        for k, (h, p) in m.puntos.items():
            i = H.index(h); q = (p - m.H[h][1]) * U
            datos[n]['puntos'][k] = dict(pos=np.einsum('tij,tj->ti', W[:, i, :3, :3], E[:, i] * q).__add__(W[:, i, :3, 3]).round(4).tolist(), quat=[cuat(R).round(4).tolist() for R in W[:, i, :3, :3]])
        if dur == 7 and not np.allclose(W[0], W[-1], atol=2e-2):
            print(f'  ojo: {nombre} «{n}» no cierra el bucle ({np.abs(W[0] - W[-1]).max():.3f})')
    for k, (h, p) in m.puntos.items():
        nodos.append(dict(name=k, translation=((p - m.H[h][1]) * U).tolist())); nodos[H.index(h) + 1].setdefault('children', []).append(len(nodos) - 1)
    nodos.append(dict(name='malla', mesh=0, skin=0)); nodos[0]['children'].append(len(nodos) - 1)
    ibm = np.stack([mat(p=-m.H[h][1] * U).T.reshape(-1) for h in H]).astype(np.float32)
    J = dict(asset=dict(version='2.0', generator='animations/convocados/personajes/hacer/cubos.py'), scene=0, scenes=[dict(nodes=[0])], nodes=nodos,
             meshes=[dict(name=nombre, primitives=prims)], skins=[dict(joints=list(range(1, len(H) + 1)), inverseBindMatrices=g.dato(ibm, 'MAT4'), skeleton=0)],
             materials=mats, textures=g.tex, images=g.im, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], animations=anim, extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    g.b.extend(b'\0' * (-len(g.b) % 4))
    J.update(bufferViews=g.v, accessors=g.a, buffers=[dict(byteLength=len(g.b))])
    j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    os.makedirs(salida, exist_ok=True)
    f = f'{salida}/{nombre}.glb'
    with open(f, 'wb') as s:
        s.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(g.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(g.b), 0x4E4942) + g.b)
    with open(f'{salida}/{nombre}.json', 'w') as s:
        json.dump(dict(fps=FPS, clips=datos), s, separators=(',', ':'), ensure_ascii=False)
    print(f'{nombre}: {len(m.cajas)} cajas, textura {im.width}, {", ".join(clips)}, {os.path.getsize(f) / 1e6:.2f} MB')


if __name__ == '__main__':
    for n in sys.argv[2:] or MODELOS:
        hace(n, sys.argv[1])
