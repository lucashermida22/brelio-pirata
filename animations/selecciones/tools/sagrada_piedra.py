"""Grano de piedra para ver de cerca la nave: assets/sagrada-piedra.webp, repetible. R granito, G arenisca, B piedra porosa; gris medio = sin cambio.
Sale de tres texturas CC0 de Poly Haven (seaside_rock, worn_rock_natural_01, rock_2). Uso: python3 tools/sagrada_piedra.py CARPETA_CON_LOS_JPG"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S = 1024; A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sagrada-piedra.webp'); L = []
for n, r in (('seaside_rock', 40), ('worn_rock_natural_01', 60), ('rock_2', 60)):
    a = np.asarray(Image.open(os.path.join(sys.argv[1], n + '_d.jpg')).convert('L').resize((S, S), Image.LANCZOS), np.float32); a = np.log(a + 4); a -= gaussian_filter(a, r, mode='wrap'); L.append(np.clip(.5 + a / a.std() * .15, 0, 1))      # quita las manchas grandes, que delatarían la repetición
Image.fromarray(np.round(np.stack(L, -1) * 255).astype(np.uint8)).save(A, quality=62, method=6); print(os.path.getsize(A) // 1024, 'KB')
