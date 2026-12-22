"""Junta los escudos en assets/escudos.webp (5 columnas de 384 px, en el orden de countries.js y al final el árbitro). Uso: python tools/escudos/atlas.py CARPETA"""
import os, sys
from PIL import Image

IDS = 'es ar br fr pt en de it nl hr uy mx jp ma co sc no pl ref'.split()
S, DEST = 384, os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'escudos.webp')
hoja = Image.new('RGBA', (S * 5, S * 4))
for i, k in enumerate(IDS):
    hoja.paste(Image.open(f'{sys.argv[1]}/out/{k}.png').convert('RGBA').resize((S, S), Image.LANCZOS), ((i % 5) * S, (i // 5) * S))
hoja.save(DEST, quality=78, method=6, alpha_quality=80)
print(os.path.getsize(DEST))
