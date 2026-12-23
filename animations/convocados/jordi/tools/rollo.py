"""La malla del rollo de carne, aligerada: el mismo perfil y el mismo relieve que ../carne.js."""
import numpy as np
from PIL import Image

PERFIL = np.array([(0, .118), (.03, .134), (.12, .150), (.30, .165), (.55, .176), (.78, .176), (.90, .162), (.96, .138), (.99, .10), (1, .05)])
ALTO = .74


def rollo(relieve, nx, ny):
    """→ vértices (Y arriba, apoyado en 0), caras y uv"""
    a = np.asarray(Image.open(relieve).convert('RGB'), float); a = (a[..., 0] * 256 + a[..., 1]) / 65535 * .04 - .02
    h, w = a.shape; v = 1 - np.arange(ny + 1) / ny; u = np.arange(nx + 1) / nx; U, W = np.meshgrid(u, v)
    r = np.interp(W, PERFIL[:, 0], PERFIL[:, 1]) + a[np.clip(((1 - W) * h).astype(int), 0, h - 1), (U * w).astype(int) % w] * np.minimum(1, np.minimum((1 - W) * 14, .4 + W * 14))
    V = np.stack([np.sin(U * 2 * np.pi) * r, W * ALTO, np.cos(U * 2 * np.pi) * r], -1).reshape(-1, 3); I = np.arange(len(V)).reshape(ny + 1, nx + 1)
    F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); n = len(V)
    V = np.concatenate([V, [[0, ALTO, 0], [0, 0, 0]]]); T = [(n, I[0, i], I[0, i + 1], I[0, i + 1]) for i in range(nx)] + [(n + 1, I[-1, i + 1], I[-1, i], I[-1, i]) for i in range(nx)]
    return V, [list(f) for f in F] + [list(t[:3]) for t in T], np.concatenate([np.stack([U, W], -1).reshape(-1, 2), [[.5, 1], [.5, 0]]])
