"""Detalle de roca de cerca: normal (rg) y color partido por su media, con sus grietas a oscuras (b).   python3 detalle.py <carpeta con *_1k.jpg, *_nor_gl.jpg y *_ao.jpg de Poly Haven> <salida>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gauss
CAPAS = {'columnas': ('marble_cliff_01', .9), 'estratos': ('cliff_side', 1.3), 'bloques': ('aerial_rocks_01', 1.), 'granito': ('marble_cliff_05', 1.6)}
de, a = sys.argv[1:3]; lee = lambda f: np.asarray(Image.open(f'{de}/{f}.jpg').convert('RGB'), 'f4') / 255
for n, (t, g) in CAPAS.items():
    c = lee(t + '_1k') ** 2.2; y = c @ np.array([.2126, .7152, .0722], 'f4'); y = np.clip(y / gauss(y, 170, mode='wrap'), .15, 2.4) ** g; ao = lee(t + '_ao')[..., 0]; b = y * ao ** 1.5; b /= b.mean(); N = lee(t + '_nor_gl')[..., :2]
    N = N - N.mean((0, 1)) + .5; o = np.dstack([N, np.clip(b / 2.5, 0, 1)]); Image.fromarray(np.uint8(np.clip(o, 0, 1) * 255 + .5)).save(f'{a}/{n}.webp', quality=88, method=5); print(n, b.std().round(2), N.std((0, 1)).round(3))
