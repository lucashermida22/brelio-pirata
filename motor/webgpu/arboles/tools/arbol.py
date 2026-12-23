"""Convierte los modelos de Poly Haven, con cada aguja en malla, en árboles para la web.

  python3 arbol.py <carpeta con los glTF> <especie> <salida>

De cada ramita distinta sale una foto; cada copia es una lámina doblada en el mismo sitio, giro y tamaño que en el modelo, así que la copa conserva la forma real.
Para media distancia se agrupan ramitas vecinas y se fotografía el grupo entero, desde arriba y de lado: dos láminas cruzadas.
Vértice de 24 bytes: posición (3 f32, en alturas del árbol) · normal de la copa (snorm8x3: hacia dónde ve más cielo) y cuánto aletea · uv (unorm16x2; en la corteza va dividida entre 8, porque se repite) · foto, cuánto se mece, fase de su rama y luz que le llega (unorm8x4; foto es un índice).
"""
import json, os, sys
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.cluster.vq import kmeans2
from scipy.spatial import cKDTree
from modelo import Modelo, ramitas
from foto import Foto

N = 512
ESPECIES = {
    'abeto': dict(modelos=[('fir_tree_01', 0, 'trunk_a'), ('fir_tree_01', 1, 'trunk_b')], hoja='twig', rama='bark', seca='dead_branches', corteza='bark', foto='fir_tree_01_twig', fila=1.2, media=180, fotos_media=4, tinte=(.50, .68, .52)),
    'abeto-joven': dict(modelos=[('fir_sapling_medium', 1, 'branches'), ('fir_sapling_medium', 0, 'branches'), ('fir_sapling_medium', 2, 'branches')], hoja='twigs', rama='branches', seca='branches_dead', corteza='branches', foto='fir_sapling_medium_twigs', fila=.22, media=180, fotos_media=4, tinte=(.50, .68, .52)),
}


def eje(p):
    """Marco propio de una nube de puntos: largo, ancho y grueso."""
    c = p.mean(0); _, E = np.linalg.eigh(np.cov((p - c).T)); return c, E[:, 2], E[:, 1], np.cross(E[:, 2], E[:, 1])


@njit(parallel=True, fastmath=True, cache=True)
def _cielo(P, D, dens, lo, paso):
    T = np.empty((len(P), len(D)), np.float32); a, b, c = dens.shape
    for i in prange(len(P)):
        for j in range(len(D)):
            s = 0.
            for k in range(1, 400):
                x = P[i] + D[j] * (k - .4) * paso; q = (x - lo) / paso
                if q[0] < 0 or q[1] < 0 or q[2] < 0 or q[0] >= a or q[1] >= b or q[2] >= c: break
                s += dens[int(q[0]), int(q[1]), int(q[2])] * paso
                if s > 9: break
            T[i, j] = np.exp(-s)
    return T


class Copa:
    """Cuánta hoja hay en cada sitio, medida en el modelo: de ahí salen la luz que llega y la normal del bulto."""
    def __init__(s, P, area, paso=.16):
        s.paso = paso; s.lo = P.min(0) - paso; n = np.ceil((P.max(0) - s.lo) / paso).astype(int) + 1; q = ((P - s.lo) / paso).astype(int)
        s.d = np.bincount(np.ravel_multi_index(q.T, n), area, np.prod(n)).reshape(n).astype(np.float32) * .5 / paso ** 3
        k = np.arange(96) + .5; y = 1 - 2 * k / 96; a = k * 2.399963; r = np.sqrt(1 - y * y); s.D = np.stack([r * np.cos(a), y, r * np.sin(a)], 1).astype(np.float32)

    def luz(s, P):
        T = _cielo(P.astype(np.float32), s.D, s.d, s.lo.astype(np.float32), np.float32(s.paso)); w = np.clip(.35 + s.D[:, 1], 0, None)
        n = T @ s.D; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-5); return (T @ w) / w.sum(), n


class Malla:
    def __init__(s): s.v = []; s.i = []; s.n = 0

    def pon(s, p, uv, foto, mece, fase, caras, aleteo=0., n=0.):
        k = len(p); s.v.append(np.column_stack([p, uv, np.full(k, foto), np.broadcast_to(mece, k), np.full(k, fase), np.broadcast_to(aleteo, k), np.broadcast_to(n, (k, 3))])); s.i.append(np.asarray(caras) + s.n); s.n += k

    def lamina(s, o, u, v, w, fondo, foto, mece, fase, aleteo):
        """Un nervio y dos alas, en una o más filas, dobladas como la ramita de verdad."""
        n = len(fondo) // 3 - 1; q = [(a, b / n) for b in range(n + 1) for a in (0, .5, 1)]; p = np.array([o + u * b + v * a + w * fondo[i] for i, (a, b) in enumerate(q)])
        s.pon(p, np.array([(b, a) for a, b in q]), foto, mece(p), fase, [f for k in range(0, n * 3, 3) for f in ([k, k + 1, k + 4], [k, k + 4, k + 3], [k + 1, k + 2, k + 5], [k + 1, k + 5, k + 4])], [aleteo * max(b, .1) for a, b in q])

    def plana(s, o, u, v, w, fondo, foto, mece, fase):
        q = [(0, 0), (1, 0), (0, 1), (1, 1)]; p = np.array([o + u * b + v * a + w * h for (a, b), h in zip(q, fondo[[0, 2, 3, 5]] * .5 + fondo[[1, 1, 4, 4]] * .5)])
        s.pon(p, np.array([(b, a) for a, b in q]), foto, mece, fase, [[0, 1, 3], [0, 3, 2]], [.1, .1, 1, 1])

    def tubo(s, c, r, lados, foto, vuelta, largo, mece, fase, forma=None):
        """Tronco o rama: anillos con centro c y radio r. La corteza se repite cada 'largo' metros. forma(ángulo, largo): cuánto se aparta el radio del círculo."""
        t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); a = np.zeros_like(t); a[0] = np.cross(t[0], [.31, .11, .94] if abs(t[0][1]) > .7 else [0, 1, 0])
        for k in range(1, len(c)): a[k] = a[k - 1] - t[k] * (a[k - 1] @ t[k])      # el giro pasa de un anillo al siguiente: así no se estrangula en las curvas
        a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a)
        g = np.linspace(0, 2 * np.pi, lados + 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); P = []; U = []
        for k in range(len(c)):
            for j, x in enumerate(g): P.append(c[k] + r[k] * (forma(x, L[k]) if forma else 1) * (a[k] * np.cos(x) + b[k] * np.sin(x))); U.append((j / lados * vuelta / 8, L[k] / largo / 8))
        q = [(k * (lados + 1) + j) for k in range(len(c) - 1) for j in range(lados)]; e = lados + 1; P = np.array(P); R = P.reshape(len(c), e, 3); x = np.roll(R[:, :-1], -1, 1) - np.roll(R[:, :-1], 1, 1); x = np.concatenate([x, x[:, :1]], 1); n = np.cross(x, np.gradient(R, axis=0)); n *= np.sign((n * (R - c[:, None])).sum(-1, keepdims=True)); n = (n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)).reshape(-1, 3)
        s.pon(P, np.array(U), foto, np.repeat(mece, e) if np.ndim(mece) else mece, fase, [f for i in q for f in ([i, i + e, i + 1], [i + 1, i + e, i + e + 1])], n=n)

    def saca(s, copa, H):
        v = np.concatenate(s.v); i = np.concatenate(s.i).astype(np.uint32); luz, n = copa.luz(v[:, :3]); q = np.abs(v[:, 9:]).sum(1) > 0; n[q] = v[q, 9:]      # en la corteza, la normal de la madera
        o = np.zeros(len(v), np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('uv', '<u2', 2), ('e', 'u1', 4)])); o['p'] = v[:, :3] / H
        o['n'][:, :3] = np.round(n * 127); o['n'][:, 3] = np.round(np.clip(v[:, 8], 0, 1) * 127); o['uv'] = np.round(np.clip(v[:, 3:5], 0, 1) * 65535)
        o['e'][:, 0] = v[:, 5]; o['e'][:, 1] = np.round(np.clip(v[:, 6], 0, 1) * 255); o['e'][:, 2] = np.round(v[:, 7] * 255); o['e'][:, 3] = np.round(np.clip(luz, 0, 1) * 255)
        return o, i


def fondo(p, o, u, v, w, filas=1):
    """Altura media de la ramita en los puntos de su lámina."""
    d = p - o; a = d @ v / (v @ v); b = d @ u / (u @ u); h = d @ w; r = []
    for y in np.linspace(0, 1, filas + 1):
        for x in (0, .5, 1): k = np.exp(-((a - x) ** 2 + (b - y) ** 2) / (.06 / filas)); r.append((h * k).sum() / max(k.sum(), 1e-6))
    return np.array(r)


def caja(p, larga, ancha, w):
    q = np.stack([p @ larga, p @ ancha, p @ w], 1); a, b = np.percentile(q, [.2, 99.8], axis=0); o = larga * a[0] + ancha * a[1]; return o, larga * (b - a)[0], ancha * (b - a)[1]


def grupos_de(C, de, K):
    """Ramitas vecinas de una misma rama, juntas; unos K grupos en total. Mezclar ramas distintas en una lámina deja la copa a pegotes."""
    a, b = .1, 6.
    for _ in range(18):
        lado = (a * b) ** .5; et = np.unique(np.column_stack([np.floor(C / lado).astype(int), de]), axis=0, return_inverse=True)[1].ravel()
        if et.max() + 1 > K: a = lado
        else: b = lado
    return et


def trozos(P, F):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, w = np.unique(np.round(P * 5000).astype(np.int64), axis=0, return_inverse=True); f = w.ravel()[F]; n = f.max() + 1; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]])
    k, l = connected_components(coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), (n, n)), False); l = l[w.ravel()]
    return [np.flatnonzero(l == q) for q in range(k)]


def mas_alta(P, F): return P[max(trozos(P, F), key=lambda j: np.ptp(P[j, 1]))]


def ejes_ramas(P, F):
    """Cada rama suelta de la malla, resumida en su línea central y su grosor."""
    r = []
    for j in trozos(P, F):
        if len(j) < 8: continue
        p = P[j]; c, a, _, _ = eje(p); t = (p - c) @ a; q = np.quantile(t, [0, .5, 1]); L = q[2] - q[0]; m = []; g = []
        for x in q: s = p[np.argsort(np.abs(t - x))[:max(5, len(p) // 6)]]; m.append(s.mean(0)); d = s - m[-1]; g.append(np.median(np.linalg.norm(d - np.outer(d @ a, a), axis=1)))
        m = np.array(m)
        if np.hypot(*m[0][[0, 2]]) > np.hypot(*m[2][[0, 2]]): m = m[::-1]; g = g[::-1]
        g0 = min(g[0], .009 * L + .003); r.append((L, m, g0 * np.array([1, .6, .12])))      # medir una rama curva engorda; y la madera acaba en punta, no en un corte
    return sorted(r, key=lambda x: -x[0])


def tronco(P, H, n=11):
    """Centro y grosor del tronco a varias alturas."""
    y = np.concatenate([[0, .02, .06], np.linspace(.13, .985, n - 3)]) * P[:, 1].max(); c = []; r = []
    for h in y:
        s = P[np.abs(P[:, 1] - h) < max(.06, .012 * H)]; m = np.median(s, 0); c.append([m[0], h, m[2]]); r.append(np.median(np.hypot(*(s - m)[:, [0, 2]].T)))
    c = np.array(c); c[0, 1] = -.25; r = np.array(r); r[:3] = np.minimum(r[:3], r[3] * np.array([1.7, 1.45, 1.2])); return c, r


def guarda(salida, especie, capas, FC, arboles):
    for d in arboles:
        A, copa, H = d.pop('partes'), d.pop('copa'), d.pop('H'); d['mallas'] = []
        with open(f"{salida}/{d['nombre']}.bin", 'wb') as f:
            for x in A: v, i = x.saca(copa, H); d['mallas'].append(dict(v=[f.tell(), len(v)], i=[f.tell() + v.nbytes, len(i.ravel())])); f.write(v.tobytes()); f.write(i.tobytes()); print(d['nombre'], len(v), 'vértices', len(i), 'triángulos')
    # la transparencia va al lado, en gris: así el navegador no borra el color de lo transparente al leer la imagen
    Image.fromarray(np.concatenate([np.concatenate([c['color'], np.repeat(c['alfa'][..., None], 3, 2)], 1) for c in capas])).save(f'{salida}/{especie}-color.webp', quality=88, method=5)
    Image.fromarray(np.concatenate([np.dstack([c['normal'], c['pasa']]) for c in capas])).save(f'{salida}/{especie}-relieve.webp', quality=86, method=5)
    json.dump(dict(lado=N, capas=len(capas), corteza=FC, arboles=arboles), open(f'{salida}/{especie}.json', 'w')); print(len(capas), 'fotos', [os.path.getsize(f'{salida}/{especie}-{x}.webp') >> 10 for x in ('color', 'relieve')], 'KB')


def haz(raiz, especie, salida):
    E = ESPECIES[especie]; os.makedirs(salida, exist_ok=True); capas = []; arboles = []; M = {}
    def capa(f): capas.append(f); return len(capas) - 1
    img = lambda m, t, modo='RGB': np.array(Image.open(f'{raiz}/{m}/textures/{t}_1k.jpg').convert(modo))
    m0 = E['modelos'][0][0]; hoja = img(m0, E['foto'] + '_diff'); ruta = f"{raiz}/{m0}/textures/{E['foto']}_alpha_1k.png"; alfa = np.array(Image.open(ruta).convert('L')) if os.path.exists(ruta) else None
    lista = []; vistas = []; base = []
    for nombre, malla, tr in E['modelos']:
        mod = M.setdefault(nombre, Modelo(raiz, nombre)); cop = ramitas(*mod.pieza(malla, E['hoja']), vistas, base); lista.append((mod, malla, tr, cop))
    # las ramitas son las mismas en todos los ejemplares: una sola foto de cada una
    marcos = []; todas = [c for x in lista for c in x[3]]
    for k, b in enumerate(base):
        p = b['p']; _, a, c, w = eje(p); sal = sum((g @ a) @ (o * [1, 0, 1]) for q, g, o in todas if q == k); a = a * np.sign(sal); w = np.cross(a, c)
        if sum((g @ w)[1] for q, g, o in todas if q == k) < 0: w = -w
        c = np.cross(w, a); o, u, v = caja(p, a, c, w); f = Foto(N, 4, (o, u, v, w)); f.pinta(p, b['n'], b['u'], b['f'], hoja, alfa); filas = max(1, round(np.linalg.norm(u) / E['fila'])); marcos.append((o, u, v, w, fondo(p, o, u, v, w, filas), capa(f.saca())))
        t = b['p'][b['f']]; b['area'] = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1).sum() / 2; b['m'] = p[::max(1, len(p) // 60)]
    for c in capas: c['color'] = np.uint8(c['color'] * np.array(E['tinte']) ** (1 / 2.2))
    # corteza: se repite sola
    cor = f'{m0}_{E["corteza"]}'; c = np.array(Image.open(f'{raiz}/{m0}/textures/{cor}_diff_1k.jpg').convert('RGB').resize((N, N), Image.LANCZOS)); n = np.array(Image.open(f'{raiz}/{m0}/textures/{cor}_nor_gl_1k.jpg').convert('RGB').resize((N, N), Image.LANCZOS))
    FC = capa(dict(color=c, alfa=np.full((N, N), 255, np.uint8), normal=n[..., :2], pasa=np.zeros((N, N), np.uint8))); grupos = None
    for num, (mod, malla, tr, cop) in enumerate(lista):
        PT = mod.pieza(malla, tr); PT = PT[0] if tr != E['rama'] else mas_alta(PT[0], PT[3]); H = max(o[1] for _, _, o in cop) + .2; ct, rt = tronco(PT, H); az = np.random.default_rng(num + 3)
        pts = np.concatenate([base[k]['m'] @ g.T + o for k, g, o in cop]); ar = np.concatenate([np.full(len(base[k]['m']), base[k]['area'] * np.linalg.det(g) ** (2 / 3) / len(base[k]['m'])) for k, g, o in cop]); copa = Copa(pts, ar)
        PR, _, _, FR = mod.pieza(malla, E['rama']); ramas = [r for r in ejes_ramas(PR, FR) if np.ptp(r[1][:, 1]) < H * .5]; PS, _, _, FS = mod.pieza(malla, E['seca']); secas = ejes_ramas(PS, FS)
        R = np.percentile(np.hypot(pts[:, 0], pts[:, 2]), 99); mecer = lambda p: np.clip(np.hypot(p[:, 0] - np.interp(p[:, 1], ct[:, 1], ct[:, 0]), p[:, 2] - np.interp(p[:, 1], ct[:, 1], ct[:, 2])) / R, 0, 1) ** 1.3
        # cada ramita pertenece a la rama más cercana, y se mueve con ella
        C = np.array([o for _, _, o in cop]); largas = [r for r in ramas if r[0] > .5] or ramas; T = cKDTree(np.concatenate([np.linspace(m[0], m[2], 9) for _, m, _ in largas])); de = T.query(C)[1] // 9; fase = az.random(len(largas))
        A = Malla(); A.tubo(ct, rt, 9, FC, 1, 2.6 * rt[3] * 3, 0, 0)
        for j, (L, m, g) in enumerate(largas[:48]): A.tubo(m, np.maximum(g, .0012), 5 if g[0] > .008 else 3, FC, .3, 2.5, mecer(m), fase[j])
        for L, m, g in secas[:14]: A.tubo(m[[0, 2]], np.maximum(g[[0, 2]], .001), 3, FC, .2, 2.5, mecer(m[[0, 2]]), az.random())
        ve = copa.luz(C)[0]; tapada = np.quantile(ve, .14)      # las ramitas enterradas en la copa no se ven
        x = np.linspace(0, 1, 17)[:, None]; puntos = np.concatenate([a + (b - a) * x for a, b in [*zip(ct[:-1], ct[1:]), *(par for _, m, _ in largas[:48] for par in zip(m[:-1], m[1:]))]]); madera = cKDTree(puntos); sueltas = 0
        for j, (k, g, o) in enumerate(cop):
            if ve[j] < tapada: continue
            q, u, v, w, h, f = marcos[k]; u, v, w = g @ u, g @ v, g @ w; q = g @ q + o; pie = q + v * .5
            d, i = madera.query(pie)
            if d > .09 * H: sueltas += 1; continue      # sin rama a la vista que la sostenga
            if d > max(.05, .009 * H): t = np.array([puntos[i], pie + u * .12]); A.tubo(t, np.array([.004, .0015]), 3, FC, .2, 2.5, mecer(t), fase[de[j]])      # su tallo hasta la madera: ninguna queda en el aire
            A.lamina(q, u, v, w, h, f, mecer, fase[de[j]], 1.)
        print(f'{H:.1f} m, {sueltas} ramitas sin rama de {len(cop)}')
        # media distancia: grupos de ramitas vecinas
        K = E['media']; pocas = len(cop) < K * 1.4; madre = cKDTree(np.concatenate([np.linspace(m[0], m[2], 9) for _, m, _ in largas[:70]])).query(C)[1] // 9; et = grupos_de(C, madre, K); G = []
        for j in range(et.max() + 1):
            q = np.flatnonzero(et == j)
            if not len(q): continue
            p = np.concatenate([base[cop[i][0]]['m'] @ cop[i][1].T + cop[i][2] for i in q]); _, a, c, w = eje(p); rad = p.mean(0) - [np.interp(p[:, 1].mean(), ct[:, 1], ct[:, 0]), 0, 0]; rad[1] = 0
            if abs(a @ rad) < abs(c @ rad): a, c = c, a
            a = a * np.sign(a @ rad); w = np.cross(a, c); w = w * (np.sign(w[1]) or 1); c = np.cross(w, a); G.append((q, p, (*caja(p, a, c, w), w), (*caja(p, a, w, c), c)))
        if grupos is None and not pocas:      # se fotografían los grupos más típicos por densidad
            llena = np.array([sum(base[cop[i][0]]['area'] * np.linalg.det(cop[i][1]) ** (2 / 3) for i in g[0]) / (np.linalg.norm(g[2][1]) * np.linalg.norm(g[2][2])) for g in G]); llena[[len(g[0]) < 3 for g in G]] = -1; orden_ = np.argsort(llena); orden_ = orden_[llena[orden_] > 0]; grupos = []
            for j in orden_[np.linspace(.05, .5, E['fotos_media']).__mul__(len(orden_) - 1).astype(int)]:
                q, _, *vistas_ = G[j]; par = []
                for m in vistas_:      # desde arriba y de lado
                    f = Foto(N, 4, m)
                    for i in q: k, g, x = cop[i]; b = base[k]; f.pinta(b['p'] @ g.T + x, b['n'] @ g.T / np.linalg.norm(g[:, 0]), b['u'], b['f'], hoja, alfa)
                    c = f.saca(); c['color'] = np.uint8(c['color'] * np.array(E['tinte']) ** (1 / 2.2)); par.append(capa(c))
                grupos.append(par)
        B = Malla(); B.tubo(ct[[0, 2, 4, 7, 10]], rt[[0, 2, 4, 7, 10]], 5, FC, 1, 2.6 * rt[3] * 3, 0, 0)
        if pocas:      # ya son pocas: las mismas ramitas, en plano
            for j, (k, g, o) in enumerate(cop): q, u, v, w, h, f = marcos[k]; u, v, w = g @ u, g @ v, g @ w; q = g @ q + o; B.plana(q, u, v, w, h[[0, 1, 2, -3, -2, -1]], f, mecer(np.array([q, q + v, q + u, q + u + v])), fase[de[j]])
            for j, (L, m, g) in enumerate(largas[:34]): B.tubo(m[[0, 2]], np.maximum(g[[0, 2]], .008), 3, FC, .3, 2.5, mecer(m[[0, 2]]), fase[j])
            G = []
        for q, p, *vistas_ in G:
            par = grupos[az.integers(len(grupos))]
            for (o, u, v, w), f in zip(vistas_, par): B.plana(o, u, v, w, fondo(p, o, u, v, w), f, mecer(np.array([o, o + v, o + u, o + u + v])), fase[de[q[0]]])
        arboles.append(dict(nombre=f'{especie}-{num + 1}', alto=round(float(H), 2), radio=round(float(R), 2), partes=(A, B), copa=copa, H=H))
    guarda(salida, especie, capas, FC, arboles)


if __name__ == '__main__': haz(*sys.argv[1:4])
