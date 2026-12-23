#!/usr/bin/env python3
"""Recorta las láminas pintadas de la partida de Ana (rejilla de 3x2 posturas con fondo transparente) y las junta en un atlas.
python3 tools/ana_laminas.py CARPETA   lee CARPETA/<ficha>-poses.png y escribe assets/partida-<ficha>.webp y assets/partida-laminas.json
Cada postura: [u0, v0, u1, v1, ancho/alto de la lámina, x de los pies (0-1), alto relativo a la primera]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
AQUI = Path(__file__).resolve().parent.parent / 'assets'
def corta(ruta, cols=3, filas=2, lado=1536, aire=6):
    im = Image.open(ruta).convert('RGBA'); a = np.array(im); H, W = a.shape[:2]
    et, n = nd.label(a[..., 3] > 24); cen = nd.center_of_mass(et > 0, et, range(1, n + 1)); tam = nd.sum(et > 0, et, range(1, n + 1))
    # cada trozo suelto va con la postura en cuya casilla cae su centro; las motas de menos de 12 px se tiran
    casa = np.zeros(n + 1, int) - 1
    for i, ((y, x), t) in enumerate(zip(cen, tam)):
        if t >= 12: casa[i + 1] = int(y / H * filas) * cols + int(x / W * cols)
    q = casa[et]; q[et == 0] = -1; rec = []
    for k in range(cols * filas):
        m = nd.binary_dilation(q == k, iterations=2); ys, xs = np.where(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        r = a[y0:y1, x0:x1].copy(); r[..., 3] = np.where(m[y0:y1, x0:x1], r[..., 3], 0); rec.append(r)
    # sangrado del color hacia lo transparente: sin halo oscuro al reducir
    sale = []
    for r in rec:
        r = np.pad(r, ((aire, aire), (aire, aire), (0, 0))); s = r[..., 3] > 200; ix = nd.distance_transform_edt(~s, return_distances=False, return_indices=True); c = r[..., :3][tuple(ix)]; p = (r[..., 3:] / 255.); r[..., :3] = np.where(r[..., 3:] > 200, r[..., :3], c); sale.append(r)
    anch = max(r.shape[1] for r in sale); alt = [max(r.shape[0] for r in sale[f * cols:(f + 1) * cols]) for f in range(filas)]; W2, H2 = anch * cols, sum(alt); at = np.zeros((H2, W2, 4), np.uint8); fich = []; h0 = sale[0].shape[0] - 2 * aire
    for k, r in enumerate(sale):
        f, c = divmod(k, cols); y, x = sum(alt[:f]), c * anch; h, w = r.shape[:2]; at[y:y + h, x:x + w] = r
        fich.append([round(v, 5) for v in (x / W2, y / H2, (x + w) / W2, (y + h) / H2, w / h, .5, h / h0)])
    esc = min(1, lado / max(W2, H2)); return Image.fromarray(at).resize((round(W2 * esc), round(H2 * esc)), Image.LANCZOS), fich
if __name__ == '__main__':
    carpeta = Path(sys.argv[1]); todo = {}
    for r in sorted(carpeta.glob('*-poses.png')):
        n = r.name[:-10]; im, todo[n] = corta(r); im.save(AQUI / f'partida-{n}.webp', quality=80, method=5); print(n, im.size, (AQUI / f'partida-{n}.webp').stat().st_size // 1024, 'KB', [f[6] for f in todo[n]])
    (AQUI / 'partida-laminas.json').write_text(json.dumps(todo, separators=(',', ':')))
