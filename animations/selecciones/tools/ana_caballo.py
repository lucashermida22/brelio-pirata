"""Caballo de Jaime I (especial de Ana), paso 1: malla, huesos y movimientos.
Cuerpo: «Horse Statue 01» de Poly Haven (CC0), una talla encabritada a la que quitamos peana y cola y ponemos huesos.
Galope: 15 poses del caballo de mirada/ROME (Google, Apache-2.0); solo se copian los ángulos de sus articulaciones.
  python ana_caballo.py <horse_statue_01/x.gltf> <carpeta de trabajo>     # deja caballo.npz (malla, pesos, reposo y clips)
"""
import json, os, sys
import numpy as np

ESC = 15.                                                     # la talla mide 21 cm; la llevamos a tamaño de caballo
def gltf(ruta):
    g = json.load(open(ruta)); B = open(os.path.join(os.path.dirname(ruta), g['buffers'][0]['uri']), 'rb').read()
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]
        return np.frombuffer(B, t, a['count'] * k, o).reshape(-1, k).astype(float if t == 'f4' else int)
    p = g['meshes'][0]['primitives'][0]; at = p['attributes']; return acc(at['POSITION']), acc(at['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3)

# articulaciones de la talla (x izquierda, y arriba, z delante)
J = dict(pelvis=(0, 1.44, -.62), lomo=(0, 1.62, -.20), pecho=(0, 1.93, .16), cuello0=(0, 2.23, .20), cuello1=(.02, 2.58, .20), nuca=(.09, 2.93, .42), morro=(.20, 2.60, .84),
         LFh=(.15, 2.02, .36), LFe=(.19, 1.84, .50), LFk=(.27, 2.05, .83), LFf=(.29, 1.70, 1.02), LFp=(.29, 1.50, 1.00),
         RFh=(-.15, 2.02, .36), RFe=(-.18, 1.84, .52), RFk=(-.18, 2.22, .83), RFf=(-.17, 2.05, 1.17), RFp=(-.16, 1.85, 1.22),
         RHh=(-.16, 1.40, -.66), RHs=(-.24, 1.15, -.20), RHk=(-.15, .70, -.42), RHf=(-.21, .52, 0), RHp=(-.23, .35, .12))
J = {k: np.array(v, float) for k, v in J.items()}
for a in 'hskfp': J['LH' + a] = J['RH' + a] * [-1, 1, 1]
# hueso: (nombre, padre, de, a, radio)
HUESOS = [('Pelvis', None, 'pelvis', 'lomo', .30), ('Pecho', 'Pelvis', 'lomo', 'pecho', .30), ('Cuello0', 'Pecho', 'pecho', 'cuello0', .27), ('Cuello1', 'Cuello0', 'cuello0', 'cuello1', .19), ('Cuello2', 'Cuello1', 'cuello1', 'nuca', .16), ('Cabeza', 'Cuello2', 'nuca', 'morro', .14)]
for l in ('LF', 'RF'): HUESOS += [(l + '_brazo', 'Pecho', l + 'h', l + 'e', .13), (l + '_ante', l + '_brazo', l + 'e', l + 'k', .085), (l + '_cana', l + '_ante', l + 'k', l + 'f', .055), (l + '_casco', l + '_cana', l + 'f', l + 'p', .06)]
for l in ('LH', 'RH'): HUESOS += [(l + '_muslo', 'Pelvis', l + 'h', l + 's', .20), (l + '_pierna', l + '_muslo', l + 's', l + 'k', .11), (l + '_cana', l + '_pierna', l + 'k', l + 'f', .055), (l + '_casco', l + '_cana', l + 'f', l + 'p', .065)]
N = [h[0] for h in HUESOS]; IX = {n: i for i, n in enumerate(N)}

def eje(d):                                                   # marco con Z a lo largo del hueso y X lo más lateral posible
    z = d / np.linalg.norm(d); x = np.array([1., 0, 0]); x = x - z * (x @ z); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z], 1)

def malla(ruta):
    P, uv, F = gltf(ruta); P = np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1) * ESC; c = P[F].mean(1)
    peana = c[:, 1] < .335; tapa = c[:, 1] < .36                # la peana y el montículo
    casco = (c[:, 0] < -.09) & (c[:, 1] > .325) & (c[:, 1] < .62) & (c[:, 2] > -.12) & (c[:, 2] < .24)   # casco trasero derecho: lo único que se salva abajo
    cola = ((c[:, 2] < -.93) & (c[:, 1] < 1.40)) | ((c[:, 2] < -.60) & (c[:, 1] < .97)) | ((c[:, 0] > -.045) & (c[:, 1] < 1.0))
    zona = lambda c, m=0.: ((c[:, 1] < 1.30 + m) & (c[:, 2] < -.02 + m)) | ((c[:, 1] < 1.) & (c[:, 2] < .3)) | ((c[:, 1] < 1.52 + m) & (c[:, 2] < -.36 + m)); izq = (c[:, 0] > 0) & zona(c)
    Q = (~tapa | casco) & ~cola & ~izq
    A = F[Q]; ca = P[A].mean(1); pata = A[(ca[:, 0] < .004) & zona(ca, .012)]                # media grupa y pata buenas, para el espejo
    n = len(P); P2 = np.concatenate([P, P * [-1, 1, 1]]); uv2 = np.concatenate([uv, uv]); F2 = np.concatenate([A, pata[:, ::-1] + n]); esp = np.concatenate([np.zeros(n, bool), np.ones(n, bool)])
    u, inv = np.unique(F2, return_inverse=True); return P2[u], uv2[u], inv.reshape(-1, 3), esp[u]

def dseg(P, a, b): d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1)
def pesos(P, esp):
    D = np.stack([dseg(P, J[a], J[b]) / r for _, _, a, b, r in HUESOS], 1); W = np.exp(-3.2 * (D ** 2 - (D ** 2).min(1, keepdims=True)))
    for i, n in enumerate(N):                                 # cada pata solo mueve su lado; las patas de atrás no tocan el cuello
        if n[0] in 'LR' and n[1] in 'FH' and '_' in n: s = 1 if n[0] == 'L' else -1; W[P[:, 0] * s < -.015, i] = 0
        if n.startswith(('LF', 'RF')): W[P[:, 1] < 1.45, i] = 0
        bajo = (P[:, 1] < 1.0); W[np.ix_(bajo, [IX['Pelvis'], IX['Pecho']])] = 0
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w[w < .02 * w.max(1, keepdims=True)] = 0; return k, w / w.sum(1, keepdims=True)

def alisa(P, F, k, w, it=3):                                  # pesos más blandos en las articulaciones
    from scipy.sparse import coo_matrix
    u, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); inv = inv.ravel(); n = len(u); f = inv[F]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)); A = ((A + A.T) > 0).astype(float).tocsr(); g = np.asarray(A.sum(1)).ravel() + 1e-9
    W = np.zeros((n, len(N))); C = np.zeros(n)
    for i in range(4): np.add.at(W, (inv, k[:, i]), w[:, i])
    np.add.at(C, inv, 1); W /= C[:, None]
    for _ in range(it): W = .45 * W + .55 * (A @ W) / g[:, None]
    W = W[inv]; q = np.argsort(-W, 1)[:, :4]; v = np.take_along_axis(W, q, 1); v[v < .015] = 0; return q, v / v.sum(1, keepdims=True)

def marcos_ref(R, f):
    out = {}
    for n, _, a, b, _ in HUESOS: out[n] = eje(R[b][f] - R[a][f])
    return out
BIND = {n: eje(J[b] - J[a]) for n, _, a, b, _ in HUESOS}
def fk(rot, raiz):
    """rot: {hueso: 3×3 marco en el mundo}; raiz: sitio de la pelvis. Devuelve (B,4,4) con giro respecto al reposo"""
    M = np.zeros((len(N), 4, 4)); M[:, 3, 3] = 1; G = {}
    for n, pa, a, b, _ in HUESOS:
        R = rot[n] @ BIND[n].T
        if pa is None: p = raiz
        else: Rp, pp, ap = G[pa]; p = pp + Rp @ (J[a] - ap)
        G[n] = (R, p, J[a]); M[IX[n], :3, :3] = R; M[IX[n], :3, 3] = p
    return M
REPOSO = np.tile(np.eye(4), (len(N), 1, 1)); REPOSO[:, :3, 3] = [J[h[2]] for h in HUESOS]
def piel(P, k, w, M):
    S = M @ np.linalg.inv(REPOSO); A = np.einsum('vi,vijk->vjk', w, S[k]); return np.einsum('vij,vj->vi', A[:, :3, :3], P) + A[:, :3, 3]

def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, s], [0, -s, c]])   # + = el morro sube
def remuestrea(X, n):                                         # bucle suave por Fourier
    m = len(X); f = np.fft.rfft(X, axis=0); t = np.arange(n) / n; w = np.exp(2j * np.pi * np.outer(t, np.arange(len(f)))); c = f / m; c[1:] *= 2
    if m % 2 == 0: c[-1] /= 2
    return np.real(np.einsum('tk,k...->t...', w, c))

def galope(R0, P, k, w, n=30):
    R = {a: remuestrea(v, n) for a, v in R0.items()}
    for a in R:
        if a[0] in 'LR' and a[1] in 'FH': R[a][:, 0] = R[a][:, 0].mean()                     # las patas trabajan en su plano
        elif a not in ('nuca', 'morro'): R[a][:, 0] = 0
        else: R[a][:, 0] = 0
    s = 1.17 / 115.; Ms = []
    for f in range(n):
        rot = marcos_ref(R, f); rot['Cuello0'] = eje(R['cuello1'][f] - R['pecho'][f])
        rot['Cabeza'] = rx(.10) @ rot['Cabeza']; Ms.append(fk(rot, np.array([0, R['pelvis'][f][1] * s, 0.])))
    Ms = np.array(Ms); suelo = np.array([piel(P, k, w, M)[:, 1].min() for M in Ms]); print('suelo por fotograma', np.round(suelo, 2)); return Ms, suelo

# ---- los demás movimientos: direcciones de cada hueso en el plano (grados; 0 = delante, 90 = arriba) y abertura lateral ----
def marco(g, x=0.): a = np.radians(g); return eje(np.array([x, np.sin(a), np.cos(a)]))
def pose(d, x=.0):
    r = {}
    for n in N: v = d[n] if n in d else d[n[1:]]; r[n] = marco(v, x * (1 if n[0] == 'L' else -1) if '_' in n else 0)
    return r
DE_PIE = dict(Pelvis=2, Pecho=8, Cuello0=48, Cuello1=62, Cuello2=50, Cabeza=-58, F_brazo=-128, F_ante=-88, F_cana=-91, F_casco=-52, H_muslo=-50, H_pierna=-137, H_cana=-79, H_casco=-50)
def mezcla(a, b, k):                                          # entre dos juegos de marcos, por el camino corto
    from scipy.spatial.transform import Rotation as Ro
    o = {}
    for n in N: r = Ro.from_matrix(a[n].T @ b[n]).as_rotvec(); o[n] = a[n] @ Ro.from_rotvec(r * k).as_matrix()
    return o
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def apoya(M, P, k, w, patas=('LH', 'RH'), z=None):            # baja o sube todo hasta que los cascos pisan; z = dónde se queda quieto el casco
    p = np.mean([M[IX[l + '_casco'], :3, :3] @ (J[l + 'p'] - J[l + 'f']) + M[IX[l + '_casco'], :3, 3] for l in patas], 0); y = piel(P, k, w, M)[:, 1].min(); d = np.array([0, -y, 0 if z is None else z - p[2]]); M = M.copy(); M[:, :3, 3] += d; return M, p[2] + d[2]
def quieto(P, k, w, n=90):
    base = pose(DE_PIE, .03); Ms = []; z0 = None
    for f in range(n):
        t = f / n * 2 * np.pi; r = dict(base); a = .035 * np.sin(t) + .018 * np.sin(2 * t + 1)
        for h, q in (('Cuello0', .5), ('Cuello1', .8), ('Cuello2', 1), ('Cabeza', 1.6 + .8 * np.sin(3 * t))): r[h] = rx(a * q) @ base[h]
        u = suave(.30, .42, f / n) * (1 - suave(.50, .62, f / n))                               # escarba con la mano derecha
        r['RF_brazo'] = rx(.42 * u) @ base['RF_brazo']; r['RF_ante'] = rx(.95 * u) @ base['RF_ante']; r['RF_cana'] = rx(-.75 * u) @ base['RF_cana']; r['RF_casco'] = rx(-1.0 * u) @ base['RF_casco']
        M, z = apoya(fk(r, np.zeros(3)), P, k, w, z=z0); z0 = z if z0 is None else z0; Ms.append(M)
    return np.array(Ms), z0
def encabritado(P, k, w, z0, n=97, fps=30):
    base = pose(DE_PIE, .03); alto = {h: rx(.20) @ BIND[h] for h in N}
    for l in ('LH', 'RH'): alto[l + '_cana'] = rx(-.18) @ BIND[l + '_cana']; alto[l + '_casco'] = rx(-.10) @ BIND[l + '_casco']
    alto['Cabeza'] = rx(.02) @ eje(np.array([0, *(J['morro'] - J['nuca'])[1:]])); alto['Cuello2'] = rx(.1) @ eje(np.array([0, *(J['nuca'] - J['cuello1'])[1:]])); Ms = []
    for f in range(n):
        t = f / fps; c = -.10 * np.sin(np.pi * np.clip(t / .30, 0, 1)); q = suave(.12, .92, t) * (1 - suave(1.95, 2.75, t)); r = mezcla(base, alto, q); h = suave(.6, 1, t) * (1 - suave(1.85, 2.2, t))
        for l, fa in (('LF', 0.), ('RF', 2.4)):                                                    # manotea en el aire
            a = .42 * np.sin(9.5 * t + fa) * h; r[l + '_brazo'] = rx(a * .5) @ r[l + '_brazo']; r[l + '_ante'] = rx(a) @ r[l + '_ante']; r[l + '_cana'] = rx(a * 1.5 - .2 * h) @ r[l + '_cana']; r[l + '_casco'] = rx(a * 1.7 - .3 * h) @ r[l + '_casco']
        for b, m in (('Cuello0', .3), ('Cuello1', .6), ('Cuello2', 1), ('Cabeza', 1.3)): r[b] = rx(c * m + .10 * np.sin(6 * t) * h * m) @ r[b]
        M, _ = apoya(fk(r, np.zeros(3)), P, k, w, z=z0); Ms.append(M)
    return np.array(Ms)

# silla: hueso sin malla, a medias entre pelvis y pecho; su origen es el asiento, 10 cm por encima del lomo
def silla(P, Ms):
    a = rx(np.radians(31)); lomo = P[(abs(P[:, 0]) < .05) & (abs(P[:, 2] + .30) < .06) & (P[:, 1] > 1.6) & (P[:, 1] < 1.98)]; c = np.array([0, lomo[:, 1].max(), -.30]); o = c + a @ [0, .10, 0]; from scipy.spatial.transform import Rotation as Ro
    out = np.zeros((len(Ms), 4, 4)); out[:, 3, 3] = 1; S = Ms @ np.linalg.inv(REPOSO)
    for f in range(len(Ms)):
        A, B = S[f, IX['Pelvis']], S[f, IX['Pecho']]; q = Ro.from_matrix(A[:3, :3].T @ B[:3, :3]).as_rotvec(); R = A[:3, :3] @ Ro.from_rotvec(q * .5).as_matrix(); out[f, :3, :3] = R @ a; out[f, :3, 3] = .5 * ((A[:3, :3] @ o + A[:3, 3]) + (B[:3, :3] @ o + B[:3, 3]))
    b = np.eye(4); b[:3, :3] = a; b[:3, 3] = o; return b, out

if __name__ == '__main__':
    SAL = sys.argv[2]; P, uv, F, esp = malla(sys.argv[1]); k, w = pesos(P, esp); R0 = dict(np.load(os.path.join(SAL, 'refj.npz')))
    k, w = alisa(P, F, k, w); G, suelo = galope(R0, P, k, w)
    y = suelo + .235; y = np.maximum(0, -y); y = remuestrea(y, 30); G[:, :, 1, 3] += .235 + np.maximum(y, 0)[:, None]                        # ningún casco bajo tierra
    Q, z0 = quieto(P, k, w); E_ = encabritado(P, k, w, z0); C = dict(galope=G, quieto=Q, encabritado=E_); sb, _ = silla(P, G)
    for n, M in C.items():
        S = silla(P, M)[1]; C[n] = np.concatenate([M, S[:, None]], 1); print(n, len(M), 'asiento y', np.round(S[::max(1, len(M) // 8), 1, 3], 2), 'cabeceo', np.round(np.degrees(np.arcsin(S[::max(1, len(M) // 8), 1, 2])), 0))
    np.savez(os.path.join(SAL, 'caballo.npz'), P=P, uv=uv, F=F, k=k, w=w, esp=esp, silla=sb, **C); print(len(P), len(F))
