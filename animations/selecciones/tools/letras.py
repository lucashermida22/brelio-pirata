"""Recorta la letra de cada selección (dorsales y nombres) a lo que cabe en una camiseta. Uso: python tools/letras.py carpeta_con_@fontsource"""
import glob, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'hud', 'fonts', 'pais')
LETRA = {'es': ('fugaz-one', 400), 'ar': ('changa-one', 400), 'br': ('righteous', 400), 'fr': ('limelight', 400), 'pt': ('poller-one', 400), 'en': ('abril-fatface', 400),
         'de': ('germania-one', 400), 'it': ('cinzel', 900), 'nl': ('bungee', 400), 'hr': ('russo-one', 400), 'uy': ('anton', 400), 'mx': ('ultra', 400), 'jp': ('dela-gothic-one', 400),
         'ma': ('reem-kufi', 700), 'co': ('lilita-one', 400), 'sc': ('skranji', 700), 'no': ('caesar-dressing', 400), 'pl': ('staatliches', 400)}
BASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789,.:/+-x%º€²½hK#?!ac’\'& ÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÄËÏÖÃÕÇØÅÆ'
EXT = {'hr': 'ĆČŠŽĐ', 'pl': 'ĄĆĘŁŃŚŹŻ'}

total = 0
for pais, (fuente, peso) in LETRA.items():
    for trozo, chars in (('latin', BASE), ('latin-ext', EXT.get(pais))):
        if not chars: continue
        ruta = glob.glob(f'{SRC}/fontsource-{fuente}-[0-9]*/package/files/{fuente}-{trozo}-{peso}-normal.woff2')[0]
        f = TTFont(ruta)
        o = subset.Options(); o.layout_features = ['kern']; o.flavor = 'woff2'; o.hinting = False; o.name_IDs = [0, 13, 14]; o.notdef_outline = True
        s = subset.Subsetter(o); s.populate(text=chars); s.subset(f)
        falta = [c for c in chars if ord(c) not in f.getBestCmap()]
        dest = f'{OUT}/{pais}{"-ext" if trozo != "latin" else ""}.woff2'
        for i in (1, 4, 6): f['name'].setName(f'Dorsal {pais}'.replace(' ', '-' if i == 6 else ' '), i, 3, 1, 0x409)   # nombre propio: varias OFL reservan el suyo
        f.flavor = 'woff2'; f.save(dest); total += os.path.getsize(dest)
        print(pais, trozo, fuente, os.path.getsize(dest), 'falta:', ''.join(falta))
print(total)
