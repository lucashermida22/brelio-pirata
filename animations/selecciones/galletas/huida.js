// La manada al galope con la tienda a cuestas y Ana encima. La usan el foso y la persecución, cada uno con su terreno.
//   const huye = buildHuida(E, { N, M, H, tienda, W, yaw, R })     M, H: manadas de C.manada() · W(x, y, z, o): de metros de la huida al mundo (van hacia −z) · yaw: giro de esos metros
//   huye.quienes                                                 dónde ha quedado cada ciervo: { pos, yaw, fase, talla }
//   huye(u, z0, { talla, carga, brazos, mira })                    z0: por dónde va el centro · carga: con tienda y Ana · mira: cuánto vuelve ella la cabeza (rad)
import { rng } from '../engine/math.js';
import { TIENDA } from './tienda.js';

export function buildHuida(E, { N, M, H, tienda, W, yaw, R = rng(12) }) {
  const PI = Math.PI, pos = [0, 0, 0], q3 = [0, 0, 0], sitio = { yaw: 0, scale: 1, clip: 'galopa', t: 0, pos }, dato = { tono: 0 };
  const CORRE = Array.from({ length: 20 }, (_, i) => { const f = Math.floor(i / 4), j = i % 4; return { x: (j - 1.5) * .98 + (R() - .5) * .22, z: (f - 2) * 1.75 + (j % 2) * .7 + (R() - .5) * .3, f: R(), m: i % 4 !== 2, e: .92 + R() * .14, sitio: { pos: [0, 0, 0], yaw: 0, fase: 0, talla: 1 } }; });
  function huye(u, z0, { talla = 1, carga = true, brazos = 'arriba', piso = 0, mira = 0 } = {}) {
    M.root.visible = H.root.visible = true; let nm = 0, nh = 0;
    for (const q of CORRE) { W(q.x * talla, piso + .02, z0 + q.z * talla, pos); sitio.yaw = yaw + PI + .05 * Math.sin(u * 3 + q.f * 9); sitio.scale = q.e * talla; sitio.t = u * 1.05 + q.f * .55; dato.tono = q.f * 2 - 1; { const o = q.sitio; for (let k = 0; k < 3; k++) o.pos[k] = pos[k]; o.yaw = sitio.yaw; o.fase = sitio.t; o.talla = sitio.scale; } if (q.m && nm < M.n) M.set(nm++, sitio, dato); else if (nh < H.n) H.set(nh++, sitio, dato); }
    for (; nm < M.n; nm++) M.set(nm, { visible: false }); for (; nh < H.n; nh++) H.set(nh, { visible: false }); M.sube(); H.sube(); if (!carga) return;
    const b = Math.abs(Math.sin(u * 7.3)) * .13, y = piso + (1.16 + b) * talla; W(0, y, z0, q3); tienda.root.visible = true; tienda.root.pos = [...q3]; tienda.root.rot = [.06 * Math.sin(u * 7.3 + .6), yaw + PI + .05 * Math.sin(u * 2.1), .07 * Math.sin(u * 5.1)]; tienda.root.scale = talla; tienda.root.dirty = true; tienda.pon(u, { viento: 1, suelta: 1 });
    N.pose('sentada', u, { alto: .42, brazos }); if (mira) N.B.gira('Spine1', [0, 1, 0], mira * .35).gira('Head', [0, 1, 0], mira * .65);
    W(0, y + (TIENDA.alto - .30 + .05 * Math.sin(u * 7.3 + 1.2)) * talla, z0 + .1 * talla, q3); N.pon(q3, yaw + PI + .10 * Math.sin(u * 4), { escala: talla });
  }
  huye.quienes = CORRE.map((q) => q.sitio); return huye;
}
