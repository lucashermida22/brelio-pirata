"""Lo que ve Alex en el portátil: a Pol en lo alto de una torre de cubos → pol-en-pantalla.jpg. Dibujo propio, sin texturas de ningún juego; la foto de Pol, plana y sin tocar.
   python3 pantalla.py        Después, arena.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
AQUI = Path(__file__).parent; W, H, S = 960, 600, 3; az = np.random.default_rng(7)
im = Image.new('RGB', (W, H)); a = np.linspace(0, 1, H)[:, None, None]; im = Image.fromarray((np.array([96, 158, 236]) * (1 - a) + np.array([206, 228, 250]) * a).repeat(W, 1).astype('u1')); d = ImageDraw.Draw(im)
for x, y, w in [(60, 90, 190), (700, 60, 210), (560, 210, 130), (180, 250, 110)]: d.rectangle([x, y, x + w, y + 26], fill=(250, 252, 255)); d.rectangle([x + 34, y - 20, x + w - 44, y + 4], fill=(250, 252, 255))
def cubo(x, y, z, c, l=30):
    """un cubo en perspectiva de caballero girada, cada cara de 6 x 6 cuadritos"""
    ox, oy = W / 2 + (x - z) * l * .87, 560 + (x + z) * l * .5 - y * l
    for (ux, uy), (vx, vy), k in [((.87, .5), (0, -1), .62), ((-.87, .5), (0, -1), .82), ((.87, .5), (-.87, .5), 1.08)]:
        bx, by = (ox - .87 * l, oy) if k == .62 else (ox + .87 * l, oy) if k == .82 else (ox, oy - l * 1.5)
        for i in range(6):
            for j in range(6):
                q = k * az.uniform(.86, 1.1); p = [(bx + (ux * (i + e) + vx * (j + f)) * l / 6, by + (uy * (i + e) + vy * (j + f)) * l / 6) for e, f in ((0, 0), (1.06, 0), (1.06, 1.06), (0, 1.06))]; d.polygon(p, fill=tuple(int(min(255, n * q)) for n in c))
HIERBA, PIEDRA, MORADO, LUZ = (98, 160, 62), (128, 128, 134), (120, 74, 170), (250, 208, 110)
for x in range(-9, 7):
    for z in range(-9, 7): cubo(x, -1, z, HIERBA if az.random() < .93 else (120, 172, 70))
for x, z, h in [(-7, -4, 3), (-5, -8, 4), (3, -7, 3), (-8, 3, 3)]:
    for y in range(h): cubo(x, y, z, (112, 82, 50))
    for y in (h - 1, h, h + 1):
        for i in (-1, 0, 1):
            for j in (-1, 0, 1): cubo(x + i, y + 1, z + j, (64, 122, 48)) if y < h + 1 or i == j == 0 else None
for y in range(9):
    for x, z in [(-1, -1), (0, -1), (-1, 0), (0, 0)]: cubo(x, y, z, LUZ if y % 4 == 2 and (x, z) == (0, 0) else MORADO if y % 4 == 0 else PIEDRA)
for x, z in [(-2, -2), (-1, -2), (0, -2), (1, -2), (-2, -1), (1, -1), (-2, 0), (1, 0), (-2, 1), (-1, 1), (0, 1), (1, 1), (-1, -1), (0, -1), (-1, 0), (0, 0)]: cubo(x, 9, z, MORADO)
# Pol, de bloques, con un bloque en la mano
px, py = W // 2, 250; d.rectangle([px - 18, py - 34, px - 1, py + 6], fill=(46, 58, 96)); d.rectangle([px + 1, py - 34, px + 18, py + 6], fill=(40, 50, 84)); d.rectangle([px - 20, py - 86, px + 20, py - 34], fill=(186, 48, 52)); d.rectangle([px - 36, py - 86, px - 21, py - 40], fill=(162, 40, 44)); d.rectangle([px + 21, py - 112, px + 36, py - 70], fill=(200, 60, 62)); d.rectangle([px + 14, py - 146, px + 46, py - 114], fill=LUZ, outline=(170, 130, 60), width=3)
f = Image.open(AQUI.parents[4] / 'media/jugadores/p4.jpg').convert('RGB'); print(f.size); f.thumbnail((92, 92)); m = Image.new('L', (f.width * 4, f.height * 4)); ImageDraw.Draw(m).ellipse([0, 0, m.width - 1, m.height - 1], fill=255); im.paste(f, (px - f.width // 2 - 14, py - 84 - f.height), m.resize(f.size))
im.crop((262, 60, 742, 360)).resize((W, H), Image.LANCZOS).save(AQUI / 'pol-en-pantalla.jpg', quality=90)
