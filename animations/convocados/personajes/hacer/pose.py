"""Posar el esqueleto: giros globales por hueso, brazos y piernas por cinemática inversa, dedos por ángulos.

Una pose es {hueso: giro global 3x3} más la posición de la pelvis. En reposo todos los giros son la identidad.
"""
import numpy as np
from cuerpo import HUESOS, IX, PADRE, nrm


def eje(a, ang):
    x, y, z = nrm(np.asarray(a, float))
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K


gx, gy, gz = (lambda g: eje([1, 0, 0], np.radians(g))), (lambda g: eje([0, 1, 0], np.radians(g))), (lambda g: eje([0, 0, 1], np.radians(g)))


def marco(d, n):
    """Base ortonormal con el primer eje en d y el segundo lo más cerca posible de n."""
    d = nrm(np.asarray(d, float))
    n = nrm(np.asarray(n, float) - d * (d @ np.asarray(n, float)))
    return np.stack([d, n, np.cross(d, n)], 1)


def cuat(R):
    from scipy.spatial.transform import Rotation as Q
    return Q.from_matrix(R).as_quat()


def mezcla(A, B, k):
    """De la pose A a la B (0..1) por el camino corto."""
    from scipy.spatial.transform import Rotation as Q
    a, b = Q.from_matrix(A), Q.from_matrix(B)
    return (a * Q.from_rotvec((a.inv() * b).as_rotvec() * k)).as_matrix()


class Pose:
    def __init__(s, c):
        s.P = c['P']
        s.R = {n: None for n in HUESOS}       # giro global; None = el del padre
        s.pelvis = s.P['Pelvis'].copy()
        s.R['Pelvis'] = np.eye(3)
        s.mun = {}
        for S in 'LR':
            f = nrm(s.P[f'Finger21_{S}'] - s.P[f'Hand_{S}'])
            lado = s.P[f'Finger11_{S}'] - s.P[f'Finger41_{S}']
            palma = np.cross(f, lado) * (1 if S == 'L' else -1)
            s.mun[S] = (f, nrm(palma - f * (f @ palma)))

    def giro(s, n):
        while s.R[n] is None:
            n = PADRE[n]
        return s.R[n]

    def pos(s, n):
        if n == 'Pelvis':
            return s.pelvis
        if n.startswith('_'):
            b = n[1:]
            return s.pos(b) + s.giro(b) @ (s.P[n] - s.P[b])
        p = PADRE[n]
        return s.pos(p) + s.giro(p) @ (s.P[n] - s.P[p])

    def gira(s, n, R):
        """Giro añadido, en ejes del mundo, sobre el que hereda del padre."""
        s.R[n] = R @ s.giro(PADRE[n] or n)
        return s

    def columna(s, cabeceo=0, ladeo=0, giro=0, reparto=(.35, .35, .3)):
        for n, k in zip(('Spine', 'Spine1', 'Spine2'), reparto):
            s.R[n] = s.giro(PADRE[n]) @ gy(giro * k) @ gx(cabeceo * k) @ gz(ladeo * k)
        return s

    def cabeza(s, R, cuello=.45):
        """R: giro global de la cabeza; el cuello hace una parte."""
        b = s.giro('Spine2')
        s.R['Neck'] = mezcla(b, R, cuello)
        s.R['Head'] = R
        return s

    def _dos(s, a, b, c, meta, polo, punta):
        P = s.P
        l1, l2 = np.linalg.norm(P[b] - P[a]), np.linalg.norm(P[c] - P[b])
        o = s.pos(a)
        v = np.asarray(meta, float) - o
        d = min(np.linalg.norm(v), (l1 + l2) * .9985)
        s.falta = np.linalg.norm(v) - d
        v = nrm(v)
        x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
        h = np.sqrt(max(l1 * l1 - x * x, 0))
        polo = np.asarray(polo, float)
        p = nrm(polo - v * (v @ polo))
        codo = o + v * x + p * h
        fin = o + v * d
        # el eje de la bisagra va con el hueso: perpendicular al plano que forman en la pose y en reposo
        n1 = nrm(np.cross(codo - o, fin - codo)) if h > 1e-4 else nrm(np.cross(v, -p))
        n0 = punta
        s.R[a] = marco(codo - o, n1) @ marco(P[b] - P[a], n0).T
        s.R[b] = marco(fin - codo, n1) @ marco(P[c] - P[b], n0).T

    def brazo(s, S, meta, polo, dedos=None, palma=None, clav=None):
        """meta: muñeca. polo: hacia dónde va el codo. dedos/palma: hacia dónde apuntan la mano y la palma."""
        if clav is not None:
            s.R[f'Clavicle_{S}'] = clav @ s.giro('Spine2')
        # en reposo el codo dobla hacia delante: el eje es perpendicular al brazo y a +Z
        n0 = np.cross(s.P[f'Hand_{S}'] - s.P[f'UpperArm_{S}'], [0, 0, 1])
        s._dos(f'UpperArm_{S}', f'Forearm_{S}', f'Hand_{S}', meta, polo, n0)
        if dedos is not None:
            f, p = s.mun[S]
            s.R[f'Hand_{S}'] = marco(dedos, palma) @ marco(f, p).T
        s.tuerce(S)
        return s

    def tuerce(s, S):
        """El hueso Twist se queda con el giro de la mano alrededor del antebrazo."""
        A = s.giro(f'Forearm_{S}')
        H = s.giro(f'Hand_{S}')
        d = nrm(s.P[f'Hand_{S}'] - s.P[f'Forearm_{S}'])
        q = cuat(A.T @ H)
        ang = 2 * np.arctan2(q[:3] @ d, q[3])
        ang = (ang + np.pi) % (2 * np.pi) - np.pi
        s.R[f'Twist_{S}'] = A @ eje(d, ang * .85)
        s.torcido = np.degrees(ang)

    def pierna(s, S, meta, polo, pie=None):
        """meta: tobillo. pie: giro global del pie."""
        s._dos(f'Thigh_{S}', f'Calf_{S}', f'Foot_{S}', meta, polo, np.array([-1., 0, 0]) * -1)
        s.R[f'Foot_{S}'] = np.eye(3) if pie is None else pie
        return s

    def dedos(s, S, *angulos, pulgar=(0, 0, 0, 0)):
        """angulos: por dedo (índice…meñique), (nudillo, medio, punta[, abre]) en grados.
        pulgar: (hacia la palma, cierra, dobla, punta)."""
        H = s.giro(f'Hand_{S}')
        f, p = s.mun[S]
        g = 1 if S == 'L' else -1
        lat = np.cross(f, p)                    # girar +ang alrededor de lat lleva los dedos hacia la palma
        for i, a in enumerate(angulos, 1):
            a = tuple(a) + (0,) * (4 - len(a))
            G = H @ eje(p, np.radians(a[3]) * g) @ eje(lat, np.radians(a[0]))
            for k in range(3):
                if k:
                    G = G @ eje(lat, np.radians(a[k]))
                s.R[f'Finger{i}{k + 1}_{S}'] = G
        t = nrm(s.P[f'Finger02_{S}'] - s.P[f'Finger01_{S}'])
        G = H @ eje(f, np.radians(pulgar[0]) * -g) @ eje(p, np.radians(pulgar[1]) * -g)
        doble = nrm(np.cross(t, nrm(p * .55 + nrm(np.cross(lat, t)) * 0 + -lat * np.sign(-lat @ t) * .0 + (-(t - f * (t @ f))) * .8)))
        s.R[f'Finger01_{S}'] = G
        s.R[f'Finger02_{S}'] = G = G @ eje(doble, np.radians(pulgar[2]))
        s.R[f'Finger03_{S}'] = G @ eje(doble, np.radians(pulgar[3]))
        return s

    def matrices(s):
        """(n huesos, 4, 4) globales."""
        M = np.tile(np.eye(4), (len(HUESOS), 1, 1))
        for n in HUESOS:
            M[IX[n], :3, :3] = s.giro(n)
            M[IX[n], :3, 3] = s.pos(n)
        return M


def aplica(c, V, W, M):
    """Lleva V (en reposo) a la pose M con los pesos W."""
    P0 = np.array([c['P'][n] for n in HUESOS])
    A = M[:, :3, :3]
    b = M[:, :3, 3] - np.einsum('nij,nj->ni', A, P0)
    return np.einsum('vn,nij,vj->vi', W, A, V, optimize=True) + W @ b


def devuelve(c, X, W, M):
    """Lo contrario de aplica: dónde caería en reposo cada punto ya colocado."""
    P0 = np.array([c['P'][n] for n in HUESOS])
    A = np.einsum('vn,nij->vij', W, M[:, :3, :3])
    b = W @ (M[:, :3, 3] - np.einsum('nij,nj->ni', M[:, :3, :3], P0))
    return np.linalg.solve(A, (X - b)[..., None])[..., 0]
