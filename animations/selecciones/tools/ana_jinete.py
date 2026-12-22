"""Jaime I a caballo («jinete»): junta todo y escribe assets/ana-jinete.pack y las texturas ana-jinete-{cara,cara-n,pelo}.webp.
uso (en este orden; X = carpeta de trabajo, RB = clon de Microsoft-Rocketbox con Male_Adult_05, Male_Adult_13 e m_idle_neutral_01):
  python ana_jinete_ext.py RB X            malla, huesos y gestos del avatar (MIT)
  python ana_jinete_tela.py X viste        patrón de la sobrevesta cosido sobre el cuerpo
  python ana_jinete_tela.py X quieto | galope | encabritado     simulación de sobrevesta, capa y melena en cada clip
  ROCKETBOX=RB ICT=IF python ana_jinete.py X [tex]    (IF = clon de ICT-VGL/ICT-FaceKit) cabeza, mallas, resumen de las telas en superficies B-spline, textura y paquete
Animación: huesos (cuaternión y traslación de piel) y puntos de control de las telas, en enteros de 16 bits con diferencias entre fotogramas y bytes separados."""
import bpy
import numpy as np, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import write_pack, mat2quat
from ana_jinete_mini import comprime, planos
from ana_jinete_malla import *
from ana_pelo import atlas
from ana_jinete_tela import normales, bucle, cuello, capa_patron, sobrevesta, tau
import ana_jinete_metal as Me
X = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); VB, LA = .56, 1.26

# ---- superficies B-spline ----
def base1(u, n): x = np.clip(u, 0, 1) * n; i = np.minimum(x.astype(int), n - 1); t = x - i; B = np.zeros((len(u), n + 3)); w = np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3], 1) / 6; D = np.stack([-(1 - t) ** 2, 3 * t ** 2 - 4 * t, -3 * t ** 2 + 2 * t + 1, t ** 2], 1) / 2 * n; r = np.arange(len(u)); E = np.zeros_like(B); [B.__setitem__((r, i + k), w[:, k]) or E.__setitem__((r, i + k), D[:, k]) for k in range(4)]; return B, E
class Parche:
    def __init__(s, u, v, nu, nv, peso=None):
        Bu, Du = base1(u, nu - 3); Bv, Dv = base1(v, nv - 3); k = lambda a, b: (b[:, :, None] * a[:, None, :]).reshape(len(u), -1); s.B, s.Du, s.Dv = k(Bu, Bv), k(Du, Bv), k(Bu, Dv); s.nu, s.nv = nu, nv; w = np.ones(len(u)) if peso is None else peso
        R = []; I = np.arange(nu * nv).reshape(nv, nu)
        for a, b, c in [*zip(I[:, :-2].ravel(), I[:, 1:-1].ravel(), I[:, 2:].ravel()), *zip(I[:-2].ravel(), I[1:-1].ravel(), I[2:].ravel())]: r = np.zeros(nu * nv); r[[a, b, c]] = 1, -2, 1; R.append(r)
        R = np.array(R) * .10; A = s.B * w[:, None]; s.S = np.linalg.solve(A.T @ A + R.T @ R, A.T * w[None])
    def ajusta(s, X_): C_ = np.einsum('cn,fnk->fck', s.S, X_); e = np.linalg.norm(np.einsum('nc,fck->fnk', s.B, C_) - X_, axis=-1); print('   parche', s.nu, 'x', s.nv, 'error medio', round(e.mean() * 1e3, 1), 'mm, p95', round(np.percentile(e, 95) * 1e3, 1)); return C_
    def detalle(s, C_, X0, T):                  # lo que la superficie no recoge: separación (±2,5 cm) y giro de la normal del fotograma de muestra
        P, a, b = s.B @ C_, nrm(s.Du @ C_), nrm(s.Dv @ C_); n = nrm(np.cross(a, b)); m = normales(X0, T); sg = np.sign((m * n).sum(1).mean()); d = ((X0 - P) * n).sum(1); return np.stack([np.clip((m * a).sum(1) * sg, -.9, .9), np.clip((m * b).sum(1) * sg, -.9, .9), np.clip(d / .025, -1, 1)], 1), sg

def codifica(A, paso_):                        # (F, n) → bytes: diferencias entre fotogramas, byte bajo y alto por separado
    q = np.round(np.asarray(A) / paso_).astype(np.int32); d = np.concatenate([q[:1], np.diff(q, axis=0)]).astype(np.int32); assert abs(d).max() < 32767, abs(d).max(); d = (d << 1) ^ (d >> 31); d = d.astype(np.uint32); return np.concatenate([(d & 255).astype(np.uint8).ravel(), (d >> 8).astype(np.uint8).ravel()])

def main():
    H = Hombre(X); r, M = H.r, H.M; S = Me.Cosas(H); O, J = clips(r, X); q0 = O['quieto'][0]; Wq = q0.W[0]
    if 'tex' in sys.argv or not os.path.exists(f'{OUT}/ana-jinete-pelo.webp'): barb, zona = cara_tex(OUT); atlas(OUT); np.savez_compressed(X + '/zona.npz', z=zona.astype(np.float16))
    zona = np.load(X + '/zona.npz')['z'].astype(np.float32); sim = {k: np.load(f'{X}/sim-{k}.npz') for k in ('quieto', 'galope', 'encabritado')}
    # al galope la capa tarda unos 4 s en desenredarse de la espada: el bucle sale de lo de después
    red = {'quieto': lambda A: bucle(A, 180)[::6], 'galope': lambda A: bucle(A[240:], 90)[::2], 'encabritado': lambda A: A[::4]}; info = {'quieto': (10, True), 'galope': (30, True), 'encabritado': (15, False)}
    s0 = sim['quieto']; C_, R_, T_ = s0['vestC'], s0['vestR'], s0['vestT']; pn, ss, vv = C_[:, 0], C_[:, 1], C_[:, 2]
    # ---- mallas ----
    cara, mor = H.cara(); G = {'cara': cara}; hero = s0['vest'][0].astype(float); W0 = M.despega(hero, Wq, k=10); w = W0[1].copy(); k = np.clip((vv - VB + .16) / .15, 0, 1)[:, None]; pel = np.zeros_like(w); pel[:, IX['Pelvis']] = 1; w = w * (1 - k) + pel * k; Sk = Wq @ M.ib; A = np.einsum('vb,bij->vij', w, Sk); Pb = np.einsum('vij,vj->vi', np.linalg.inv(A[:, :3, :3]), hero - A[:, :3, 3])
    fal = vv >= VB - 1e-6; zz = np.where(~fal, 0, np.where(ss > 0, 1, 2)); 
    # los vértices del centro delantero y trasero por encima de la abertura son de los dos lados: caras de la falda, por su lado
    cs = ss[T_].mean(1); arr_ = vv[T_].mean(1) < VB; zf = np.where(arr_, 0, np.where(cs > 0, 1, 2)); L = []; giros = []; ctrl = {k: [] for k in sim}
    def vest(sel, zona_, uv2, det):
        u, inv = np.unique(T_[sel], return_inverse=True); n = len(u); c = np.zeros((n, 4), np.uint8); c[:, 0] = zona_ * 40; c[:, 1:] = np.round(det[u] * 127 + 128); J_, w_ = top4(w[u]) if zona_ == 0 else (np.full((n, 4), len(KEEP)), np.tile([1., 0, 0, 0], (n, 1))); return dict(position=Pb[u] if zona_ == 0 else hero[u], uv=R_[u], uv2=uv2[u], color=c, joints=J_, weights=w_, index=inv.ravel())
    L.append(vest(zf == 0, 0, np.stack([abs(ss), vv], 1), np.zeros((len(ss), 3))))
    for z, sg in ((1, 1), (2, -1)):
        t = zf == z; u = np.unique(T_[t]); a = np.clip(ss * sg, 0, 1); a = np.where(pn == 0, a / 2, 1 - a / 2); v = np.clip((vv - VB) / (LA - VB), 0, 1); bor = np.where((a[u] < .02) | (a[u] > .98) | (v[u] < .03), 2.5, 1.); pa = Parche(a[u], v[u], 13, 10, bor); det = np.zeros((len(ss), 3)); sub = -np.ones(len(ss), int); sub[u] = np.arange(len(u))
        for c, s_ in sim.items(): ctrl[c].append(pa.ajusta(red[c](s_['vest'][:, u].astype(float))))
        Ch = np.einsum('cn,nk->ck', pa.S, hero[u]); d, g = pa.detalle(Ch, hero[u], sub[T_[t]]); det[u] = d; m = vest(t, z, np.stack([a, v], 1), det); L.append(m); giros.append(float(g))
    K_ = s0['capaT']; uvc = s0['capauv']; pc = Parche(uvc[:, 0], uvc[:, 1], 17, 16)
    for c, s_ in sim.items(): ctrl[c].append(pc.ajusta(red[c](s_['capa'].astype(float))))
    hc = red['galope'](sim['galope']['capa'].astype(float))[12]; d, g = pc.detalle(np.einsum('cn,nk->ck', pc.S, hc), hc, K_); n = len(uvc); c = np.zeros((n, 4), np.uint8); c[:, 0] = 120; c[:, 1:] = np.round(np.clip(d * [.8, .8, .8], -1, 1) * 127 + 128); L.append(dict(position=hc, uv=s0['capaR'], uv2=uvc, color=c, joints=np.full((n, 4), len(KEEP)), weights=np.tile([1., 0, 0, 0], (n, 1)), index=K_.ravel())); giros.append(float(g)); G['tela'] = une(L)
    uh = s0['pelouv']; ph = Parche(uh[:, 0], uh[:, 1], 12, 8); [ctrl[c].append(ph.ajusta(red[c](s_['pelo'].astype(float)))) for c, s_ in sim.items()]
    hp = red['quieto'](s0['pelo'].astype(float))[0]; _, g = ph.detalle(np.einsum('cn,nk->ck', ph.S, hp), hp, s0['peloT']); nh_ = nrm(np.cross(nrm(ph.Du @ np.einsum('cn,nk->ck', ph.S, hp)), nrm(ph.Dv @ np.einsum('cn,nk->ck', ph.S, hp)))); giros.append(float(np.sign((nh_ * (hp - hp.mean(0)) * [1, 0, 1]).sum()))); rng = np.random.default_rng(7); u1, u2, co, F = melena(rng); n = len(u1); G['pelo'] = dict(position=np.tile(H.b('Head'), (n, 1)) + rng.normal(0, .1, (n, 3)), uv=u1, uv2=u2, color=co, joints=np.full((n, 4), len(KEEP)), weights=np.tile([1., 0, 0, 0], (n, 1)), index=F.ravel()); G['barba'], mb = barba(H, zona, rng)
    # superficie de apoyo del almófar en reposo
    tor = Pb[(vv < .30)]; cu = np.concatenate([tor, H.P0[(M.W[:, IX['Head']] < .5) & (H.P0[:, 1] > 1.45) & (H.P0[:, 1] < H.b('Neck')[1] + .025)]]); kt = cKDTree(cu[:, [0, 2]])
    def alto(x, z): i = kt.query_ball_point([x, z], .022); return cu[i, 1].max() if i else (lambda d, i: cu[i, 1].max())(*kt.query([x, z], 6))
    G['malla'] = une(H.cota() + [H.almofar(alto)])
    # cinto
    nn_ = 45; fil = np.where((vv > .53) & (vv < .57))[0]; col_ = np.round((ss + 1) / 2 * 44).astype(int); an = []; 
    for p_, i in [(0, i) for i in range(45)] + [(1, i) for i in range(43, 0, -1)]: k_ = fil[(col_[fil] == i) & ((pn[fil] == p_) | (i in (0, 44)))]; an.append(Pb[k_].mean(0))
    an = np.array(an); an = np.stack([gaussian_filter1d(an[:, k_], 2.2, mode='wrap') for k_ in range(3)], 1); ce = an.mean(0); out = nrm((an - ce) * [1, 0, 1]); an += out * .010; pr = [(-.024, -.004), (-.024, .003), (-.019, .0055), (.019, .0055), (.024, .003), (.024, -.004)]; Q = np.stack([an + out * o + np.array([0, y, 0]) for y, o in pr]); Q = np.concatenate([Q, Q[:, :1]], 1); P = Q.reshape(-1, 3); F = orienta(P, grid(Q), lambda m: ce); wb = np.zeros((len(P), len(KEEP))); wb[:, IX['Pelvis']] = .75; wb[:, IX['Spine']] = .25; j_, w_ = top4(wb); l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[2], axis=0), axis=1))]; uvb = np.stack(np.broadcast_arrays(l_[None], np.array([y for y, _ in pr])[:, None]), -1).reshape(-1, 2); cin = [H.cosa(P, F, uvb, Me.CUERO, Me.C_, j_, w_)]
    def pega_(L_): 
        for m in L_: n_ = len(m['position']); m['joints'] = np.tile(j_[:1], (n_, 1)); m['weights'] = np.tile(w_[:1], (n_, 1))
        return L_
    N_ = len(an); ad = []
    for i in range(0, N_, 4): P, F = Me.bola(an[i] + out[i] * .006, .0062, 5); ad.append(S.pon(P, F, Me.ORO, Me.O_, 'Pelvis'))
    i = 22; ex = np.array([1., 0, 0]); th = np.linspace(0, tau, 33); pb = an[i] + out[i] * .010; P, F = Me.tubo(np.stack([pb[0] + .034 * np.sign(np.cos(th)) * abs(np.cos(th)) ** .6, pb[1] + .031 * np.sign(np.sin(th)) * abs(np.sin(th)) ** .6, pb[2] + 0 * th], 1), .0048, 8, False); ad.append(S.pon(P, F, Me.ORO, Me.O_, 'Pelvis')); cin += pega_(ad)
    # broches de la capa y cadena
    cu_ = cuello(M, r); bro = []; e0, e1 = cu_[1] + [0, -.004, .012], cu_[-2] + [0, -.004, .012]; wt_, = [M.W * 0]; 
    for e in (e0, e1):
        nn = nrm(np.array([np.sign(e[0]) * .25, .45, 1.])); a_ = nrm(np.cross([0, 1., 0], nn)); b_ = np.cross(nn, a_); e = e + nn * .011 + [0, .004, 0]; Q = Me.torno([(.0004, .012), (.010, .011), (.013, .0065), (.020, .007), (.0265, .0045), (.027, 0), (.0004, -.001)], 26); P = Q.reshape(-1, 3); P = e + P[:, :1] * a_ + P[:, 2:] * b_ + P[:, 1:2] * nn; bro.append(S.pon(P, orienta(P, grid(Q), lambda m: e), Me.ORO, Me.O_, 'Spine2')); P, F = Me.bola(e + nn * .012, .0072, 7); bro.append(S.pon(P, F, Me.RUBI, Me.G_, 'Spine2'))
    t = np.linspace(0, 1, 30)[:, None]; cad = e0 * (1 - t) + e1 * t + np.array([0, -.045, .038]) * (4 * t * (1 - t)); sup = cKDTree(tor); 
    for i in range(29): c0, d_ = (cad[i] + cad[i + 1]) / 2, nrm(cad[i + 1] - cad[i]); n1 = nrm(np.cross(d_, [0, .3, 1])); n2 = np.cross(d_, n1); n1 = n1 if i % 2 else n2; a_ = np.linspace(0, tau, 11); P, F = Me.tubo([c0 + d_ * .0062 * np.cos(q) + n1 * .0036 * np.sin(q) for q in a_], .0013, 5, False); bro.append(S.pon(P, F, Me.ORO, Me.O_, 'Spine2'))
    # espada en el puño derecho
    B = r.bind; h, f, i1, m4 = (B[IX[f'R {n}'], :3, 3] for n in ('Hand', 'Finger2', 'Finger1', 'Finger4')); a0 = nrm(f - h); n0 = np.cross(a0, i1 - m4) * -1; n0 = nrm(n0 - a0 * (n0 @ a0)); hoja_ = np.cross(a0, n0)
    pun = (h + a0 * .090 + n0 * .030); punta = pun + hoja_ * .95; hL, fL, iL, mL = (B[IX[f'L {n}'], :3, 3] for n in ('Hand', 'Finger2', 'Finger1', 'Finger4')); aL = nrm(fL - hL); nL = np.cross(aL, iL - mL); nL = nrm(nL - aL * (nL @ aL)); puL = hL + aL * .088 + nL * .028
    G['metal'] = une(Me.casco(S) + Me.espada(S, (h + a0 * .090 + n0 * .030, hoja_, n0)) + Me.vaina(S) + Me.silla(S) + Me.estribos(S, Wq) + cin + bro + [H.guantes()] + punos(H, S)); G['dragon'] = une(Me.dragon(S)); G['virote'] = une(Me.virote(S))
    for k_, m in enumerate(mor): G[f'cara_{k_}'] = dict(position=m, index=[0, 1, 2]); G[f'barba_{k_}'] = dict(position=mb[k_], index=[0, 1, 2])
    # ---- animación ----
    names = KEEP + ['Silla']; bind = np.concatenate([r.bind, np.eye(4)[None]]); Z = {}; blob = []; o = 0; rc = {'quieto': 2, 'galope': 1, 'encabritado': 1, 'flecha': 1}
    for c, (p, fps, lp) in O.items():
        Wc = p.W[::rc[c]]; Sm = Wc @ M.ib[None]; Qt = mat2quat(Sm)
        for f_ in range(1, len(Qt)): Qt[f_][(Qt[f_] * Qt[f_ - 1]).sum(-1) < 0] *= -1
        a_ = codifica(Qt.reshape(len(Qt), -1), 1 / 16384); b_ = codifica(Sm[..., :3, 3].reshape(len(Qt), -1), 1 / 4096); Z[c] = dict(fps=fps / rc[c], n=len(Qt), loop=lp, q=o, t=o + len(a_)); o += len(a_) + len(b_); blob += [a_, b_]
        g_ = np.asarray(J[c])[::rc[c]]; Z[c]['g'] = np.round(g_, 3).ravel().tolist()
    # la simulación no sale igual dos veces: telas-buenas.npz guarda los puntos de control de las tomas ya elegidas (parado y encabritado)
    ok_ = np.load(X + '/telas-buenas.npz') if os.path.exists(X + '/telas-buenas.npz') else {}
    for c in sim: A = ok_[c] if c in ok_ else np.concatenate(ctrl[c], 1); a_ = codifica(A.reshape(len(A), -1), 1 / 2048); Z[c]['tela'] = dict(o=o, n=len(A), fps=info[c][0], loop=info[c][1]); o += len(a_); blob.append(a_)
    parches = []; b = 0
    for nm, nu, nv in (('faldaI', 13, 10), ('faldaD', 13, 10), ('capa', 17, 16), ('pelo', 12, 8)): parches.append(dict(n=nm, o=b, nu=nu, nv=nv, s=giros[len(parches)])); b += nu * nv
    # ---- mallas ----
    PASO = dict(cara=2e-5, barba=1e-4, tela=1e-4, malla=1e-4, metal=1e-4, dragon=5e-5, virote=1e-4, pelo=1e-2); mal = {}
    for k_, m in G.items():
        if '_' in k_: continue
        if k_ in ('pelo', 'tela') : m = {**m}; 
        if k_ == 'tela': q_ = m['color'][:, 0] > 0; m['position'] = np.where(q_[:, None], m['position'] * 0, m['position'])      # las piezas sueltas salen de su superficie
        if k_ == 'pelo': m['position'] = m['position'] * 0; m['position'][0, 0] = .01
        b_, H_, or_, z_, mo = comprime(m, PASO[k_], o); mal[k_] = H_; o += len(b_); blob.append(b_); extra_ = 0
        if k_ in ('cara', 'barba'):
            c_ = np.concatenate([G[f'{k_}_{g_}']['position'][or_] for g_ in range(4)], 1); b_ = np.concatenate([planos(np.diff(np.round(c_[:, j] / 1e-4).astype(np.int64), prepend=0)) for j in range(12)]); H_['mor'] = o; o += len(b_); blob.append(b_); extra_ = len(__import__('zlib').compress(b_.tobytes(), 6))
        print('  ', k_, 'vértices', H_['n'], 'triángulos', H_['m'] // 3, 'KB', round(z_ / 1024, 1), '+', round(extra_ / 1024, 1), 'modo', mo)
    bl = np.concatenate(blob); print('   anim KB', round(len(__import__('zlib').compress(np.concatenate(blob[:-9]).tobytes(), 6)) / 1024)); bl = np.concatenate([bl, np.zeros(-len(bl) % 4, np.uint8)]); G = dict(datos=dict(position=np.zeros((3, 3)), index=np.frombuffer(bl.tobytes(), '<u2')))      # los bytes viajan como si fueran índices
    ex = dict(clips=Z, mallas=mal, parches=parches, ctrl=b, huesos=len(names), casco=S.cima.round(4).tolist(), virote=S.vir.round(4).tolist(), puno=puL.round(4).tolist(), punta=punta.round(4).tolist(), ojos=[H.ojo(n).round(4).tolist() for n in ('LEye', 'REye')])
    write_pack(f'{OUT}/ana-jinete.pack', G, dict(names=names, bind=bind), {}, ex); np.save(X + '/ok.npy', [1])

def punos(H, S):                               # manopla del guante: cono de cuero con ribete dorado sobre la malla
    L = []; W = H.M.W; J = W.argmax(1)
    for s in 'LR':
        e, h = H.b(f'{s} Forearm'), H.b(f'{s} Hand'); d = nrm(h - e); br = np.array([n in (f'{s} Forearm', f'{s} Hand') for n in KEEP])[J]; P, F, uv, w, Q = H.tubo([h + d * .022, h - d * .13], br, r_extra=lambda t, l, a: np.array([[.004 + .024 * u ** 1.3 for q in a] for u in t]), paso_=.013, na=28, rmax=.14); j, w = top4(w); L.append(H.cosa(P, F, uv, Me.CUERO, Me.C_, j, w)); P2 = P - nrm(P - (h + d * ((P - h) @ d)[:, None])) * .003; L.append(H.cosa(P2, F[:, ::-1], uv, Me.OSCURO, Me.F_, j, w)); b = Q[-1]; p, f = Me.tubo(b, .0036, 7, False); wp = H.pesos(p, br); wp[:, IX[f'{s} Forearm']] += .5; j, w = top4(wp / wp.sum(1, keepdims=True)); L.append(H.cosa(p, f, p[:, :2], Me.ORO, Me.O_, j, w))
    return L
if __name__ == '__main__': main()
