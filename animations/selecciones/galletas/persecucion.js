// La persecución, de 27 a 32,2 s: una scout, veinte ciervos y una tienda por un prado del Pirineo. Detrás, todo Aragón gritando «¡galletas!».
//   const Pe = buildPersecucion(E, { P, C, J, L, Tb, N, poros })     lo mismo que el tablero, más Ana (buildAna) y los ciervos (buildPoros) → { root, limpia(), corre(u), escenas: { persecucion(u, v, R) → cámara } }
// corre(u): los pone a todos corriendo, sin cámara, para cualquier segundo de 27 a G.congela (la entrada al juego sigue desde aquí) y devuelve dónde va cada uno: { ana, rey, castillo, cabeza, gnomo, silla, ciervos[], sillas[] }, con { pos (mundo), yaw, fase (vueltas de la zancada), talla }
// El rey, el castillo, la cabeza, el gnomo y la primera silla los mueve tablero.js: desde su segundo 0 vienen corriendo hacia donde luego se congelan, así que el corte del 34 casa solo.
import { clamp, lerp, smooth, easeOut, rng, m4, trs, wobble } from '../engine/math.js';
import { buildTienda } from './tienda.js';
import { buildHuida } from './huida.js';
import { G, ES } from './reloj.js';

const PI = Math.PI, VEL = 12, DELANTE = -15, NS = 26, CLARO = 46, SALTO = [-1, 3];      // metros por segundo de todos · por dónde va Ana cuando el prado se congela · cuánto se adelanta el primer plano para no salir detrás de los árboles · y los tres primeros, en segundos de carrera, para no cruzar ningún bosquete
const busca = (g, n) => { let r = null; const ve = (o) => { if (r) return; if (o.mat?.name === n) r = o; else o.children.forEach(ve); }; ve(g); return r; };

export function buildPersecucion(E, { P, C, J, L, Tb, N, poros }) {
  const root = E.group(), [CX, YB, CZ] = Tb.centro, M = poros.manada(16, { macho: 1, largo: 3 }), H = poros.manada(8, { macho: 0, largo: 3 }), tienda = buildTienda(E); root.add(M.root, H.root, tienda.root); P.root.add(root);
  // metros de la huida: van hacia −z, que aquí es −x del mundo
  const W = (x, y, z, o = [0, 0, 0]) => { o[0] = CX + z; o[2] = CZ - x; o[1] = P.height(o[0], o[2]) + y; return o; }, huye = buildHuida(E, { N, M, H, tienda, W, yaw: PI / 2, R: rng(31) }), xAna = (u) => DELANTE + VEL * (G.congela - u);
  // el resto de las sillas: un hato entero detrás del rey
  const S = busca(L.monte, 'loc-silla'), MS = new Float32Array(NS * 16), DS = new Float32Array(NS * 4), sillas = E.obj({ geo: S.geo, mat: S.mat, instances: MS, inst: DS, cull: false, bounds: [0, 0, 0, 1e5], static: false }); root.add(sillas);
  const R = rng(23), HATO = Array.from({ length: NS }, (_, i) => ({ x: 7 + (i % 7) * 2.1 + R() * 1.6, z: -9 + Math.floor(i / 7) * 5.2 + R() * 3.4 + (i % 2), f: R() * 6.28, w: 15 + R() * 4, s: 1.5 + R() * .5, h: .3 + R() * .3, tono: R() })), v3 = [0, 0, 0], r3 = [0, 0, 0];
  function hato(u) {
    HATO.forEach((h, i) => { const f = u * h.w + h.f, x = CX + h.x + VEL * (G.congela - u), z = CZ + h.z; v3[0] = x; v3[1] = Math.max(P.height(x - .4, z), P.height(x + .4, z)) - .02 + Math.max(0, Math.sin(f)) * h.h; v3[2] = z; r3[0] = .22 * Math.cos(f + .4); r3[1] = -PI / 2 + .12 * Math.sin(u * 3 + h.f); r3[2] = .06 * Math.sin(f * .5); trs(MS.subarray(i * 16, i * 16 + 16), v3, r3, h.s); DS[i * 4] = f; DS[i * 4 + 1] = 1; DS[i * 4 + 2] = h.tono; DS[i * 4 + 3] = .05 * Math.sin(f * .5 + 1); });
    sillas.visible = true; sillas.setInstances(MS, NS, DS);
  }
  // los dos gigantes, donde pida el plano; sin plano, donde los lleva el tablero
  const lleva = (i, x, z, k = 1, alza = 0) => { const m = Tb.F[i].m; if (!Tb.F[i].g.visible) return; m[12] = x - CX; m[14] = z - CZ; m[13] = P.height(x, z) - YB + alza; if (k !== 1) for (let j = 0; j < 12; j++) m[j] *= k; Tb.F[i].g.dirty = true; };
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] };
  // x, z en metros respecto a (CX, CZ); la altura, sobre la hierba que haya debajo
  const cam = (x, h, z, tx, ty, tz, fov, { foco = 0, ap = 0, roll = 0, tiembla = 0, u = 0, suelo = null } = {}) => { const g = suelo ?? P.height(CX + x, CZ + z); c.pos[0] = CX + x; c.pos[1] = g + h + tiembla * Math.sin(u * 53); c.pos[2] = CZ + z; c.target[0] = CX + tx; c.target[1] = P.height(CX + tx, CZ + tz) + ty + tiembla * .7 * Math.sin(u * 61 + 1); c.target[2] = CZ + tz; c.fov = fov; c.roll = roll; c.aperture = ap; c.focus = foco; P.revela(c); return c; };
  // la nieve de lejos y el prado cambian mucho de altura: la cámara que corre suaviza el suelo
  const llano = (x, z) => { let s = 0; for (let i = -3; i <= 3; i++) s += P.height(CX + x + i * 1.5, CZ + z); return s / 7; };

  // todos corriendo, los vea quien los vea. Los gigantes van más cerca de Ana que en el tablero, para que quepan en el plano
  const ficha = () => ({ pos: [0, 0, 0], yaw: 0, fase: 0, talla: 1 }), VAN = { ana: ficha(), castillo: ficha(), cabeza: ficha(), rey: ficha(), gnomo: ficha(), silla: ficha(), ciervos: huye.quienes, sillas: HATO.map(ficha) }, GIGANTE = [[45, -19], [30, 11]];
  const anota = (o, m, dx, dy, dz, fase) => { o.pos[0] = m[12] + dx; o.pos[1] = m[13] + dy; o.pos[2] = m[14] + dz; o.yaw = Math.atan2(m[8], m[10]); o.talla = Math.hypot(m[4], m[5], m[6]); o.fase = fase; };
  function corre(u, { brazos = 'arriba', mira = 0, gigantes = GIGANTE, baja = [0, 0] } = {}) {
    const x = xAna(u); Tb.paso(u); hato(u); huye(u, x, { brazos, mira }); gigantes.forEach(([a, b], i) => lleva(i, CX + x + a, CZ + b, 1, baja[i]));
    const vuelta = 1 / (2 * PI); ['castillo', 'cabeza', '', 'gnomo', 'silla'].forEach((n, i) => { if (n) anota(VAN[n], Tb.F[i].m, CX, YB, CZ, u * [7, 7, 0, 7, 17][i] * vuelta); }); anota(VAN.rey, C.root.matrix, 0, 0, 0, u * 2);
    HATO.forEach((h, i) => anota(VAN.sillas[i], MS.subarray(i * 16, i * 16 + 16), 0, 0, 0, DS[i * 4] * vuelta)); const n = N.sitio; for (let k = 0; k < 3; k++) VAN.ana.pos[k] = n.pos[k]; VAN.ana.yaw = n.yaw; VAN.ana.talla = n.scale; return VAN;
  }
  function persecucion(u, v, Ro) {
    const solos = u < G.pam, w0 = u < 32.2 ? u + SALTO[u < G.pam || u > 30.75 ? 1 : 0] : u, x = xAna(w0) - (solos ? CLARO : 0), mira = u > 29.55 && u < 32.2 ? 2.2 * smooth(29.55, 29.8, u) : 0, brazos = u < 29.6 || u > 32.2 ? 'arriba' : 'regazo';
    if (solos) {      // qué paz: ellos solos, de lado, con el Pirineo detrás
      Tb.root.visible = false; C.root.visible = J.root.visible = false; huye(u, x, { brazos, mira });
      const k = v / (G.pam - ES.persecucion[0]); P.apunta(CX + x, P.height(CX + x, CZ) + 1, CZ, 12); P.siembra(CX + x, CZ + 7, 54, 30, .42, false);
      return cam(x + lerp(2, -2.5, k), .75, 13, x - .8, 2.2, 0, 36, { foco: 13, ap: .012, suelo: llano(x, 13), u, tiembla: .010 });
    }
    if (u < 30.75) {      // ¡PAM! la cámara corre delante de ella y detrás asoma todo lo demás
      const w = u - G.pam, k = easeOut(clamp(w / .5)), y = -26 * (1 - k); corre(w0, { brazos, mira, gigantes: [[44, -21], [31, 9]], baja: [y * .9, y] }); P.apunta(CX + x + 9, P.height(CX + x, CZ) + 2, CZ, 26); P.siembra(CX + x - 1, CZ, 46, 34, .42, true);
      const q = w < .5 ? Math.exp(-w * 7) * .16 : 0; return cam(x - 8.4 - .4 * w, 2.15, 4.4, x + 6, 3.0 + 1.1 * k, -1.4, 44, { foco: 9.5, ap: .004, suelo: llano(x - 8.4, 4.4), u, tiembla: .03 + q, roll: -.02 });
    }
    corre(w0, { brazos, mira });
    if (u < 32.2) {      // a su lado: el rey, el gnomo y las sillas, con hambre
      const w = u - 30.75, xr = 1.2 + VEL * (G.congela - w0); P.apunta(CX + xr, P.height(CX + xr, CZ) + 1, CZ, 12); P.siembra(CX + xr, CZ + 5, 50, 30, .42, true);
      return cam(xr - 7.4 + 1.2 * w, .70, -5.6, xr - .9, 1.75, .3, 42, { foco: 8.8, ap: .008, suelo: llano(xr - 7, -5.6), u, tiembla: .035, roll: .03 });
    }
    // desde arriba: la procesión entera, con los dos gigantes. Provisional: aquí irá la entrada al juego, que la lleva tablero.js
    const w = (u - 32.2) / (G.congela - 32.2), xm = x + 12; P.apunta(CX + xm + 4, P.height(CX + xm, CZ) + 1, CZ - 2, 34); P.siembra(CX + x, CZ + 4, 60, 44, .42, false);
    return cam(x - 19, lerp(9.5, 14.5, w), lerp(17, 12, w), x + 15, 2.5, -4, 45, { suelo: llano(x - 19, 16), u, tiembla: .03, roll: -.03 + .01 * wobble(u, 2) });
  }
  function limpia() { for (const o of [M.root, H.root, tienda.root, sillas]) o.visible = false; Tb.sal(); C.root.visible = J.root.visible = false; }
  return { root, limpia, corre, escenas: { persecucion } };
}
