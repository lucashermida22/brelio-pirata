// Escena 5 para el motor propio (motor/webgpu): zona con el contrato de docs/MOTOR-WEBGPU.md. El segundo de la zona es s, de 0 a 10.
//   const z = mati(); crea({ canvas, zona: z }) o un plano { zona: z, dur: 10 } en pelicula.js
// carta: false si el tráiler pone la suya; sitioCarta(s) da su matriz.
import * as A from './acto.js';
import { colores, lineal } from './paletas.js';
import { lee, ATRIBUTOS } from './esqueleto.js';
import { malla, gotas } from './decorado.js';
import { FIGURA, DECORADO, ROMPE } from './zona.wgsl.js';
import { dragon, abre, BIN } from './dragon.js';
import { mult, trs, v } from '../../../motor/webgpu/mates.js';
const GLB = new URL('./assets/mati.glb', import.meta.url).href, CARA = new URL('../../selecciones/assets/mati3d-cara.webp', import.meta.url).href, FOTO = new URL('../../../media/mati/hero.jpg', import.meta.url).href;
const RELIEVE = new URL('./assets/carta-mati.webp', import.meta.url).href;
const FPS = 60;
const pto = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]), dir = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]);
const topa = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

export function mati({ carta = true } = {}) {
  let g = null;
  return {
    id: 'convocados-mati', base: import.meta.url.replace(/[^/]*$/, ''), sitioCarta: (s) => g?.nodo(g.estado('escena5', Math.min(s, A.DURA - 1e-3)), 'Carta'),
    async carga({ baja, foto }) {
      const [ab, cara, im, fiera, relieve] = await Promise.all([baja(GLB), foto(CARA), foto(FOTO), baja(BIN).then(abre), foto(RELIEVE)]); g ??= lee(ab.buffer ? ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength) : ab);
      const F = new OffscreenCanvas(512, 512), x = F.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 200, 8, 170, 170, 0, 0, 512, 512); im.close();
      const L = Array.from({ length: A.DURA * FPS + 1 }, (_, i) => A.camara(i / FPS));
      return { fiera, relieve, cara, careta: await createImageBitmap(F), lejos: 400, camara: (t, aspecto) => { const c = A.camara(t); return { ...c, fov: A.abre(c.fov, aspecto), near: .1, far: 900, toma: A.plano(t) }; },
        solar: { X: [1, 0, 0], Y: [0, 1, 0], L: [0, 0, 1], x: [-1, 1], y: [-1, 1], z: [-1, 1] },
        plano: { fps: FPS, camara: { pos: L.map((c) => c.pos), target: L.map((c) => c.target), fov: L.map((c) => c.fov) }, estilos: [{ t: A.MARCA.anime, todo: 'anime', frente: 'onda', centro: A.onda(0).centro, radio: 14, dura: .95 }] } };
    },
    async monta(k) {
      const { G, L0 } = k, B = GPUBufferUsage, U = B.UNIFORM, VB = B.VERTEX, Lacto = k.forma('b', 3), Lfig = k.forma('r b t t', 3), Lim = k.forma('t', 2);
      const dA = new Float32Array(36), uA = k.bufer(dA, U), gActo = k.grupo(Lacto, [uA]), tCara = k.pila([k.datos.cara], 'rgba8unorm'), tFoto = k.pila([k.datos.careta], 'rgba8unorm-srgb');
      // ---------- Mati y su Stand ----------
      const figura = (nombre, oro) => { const n = g.figuras[nombre].huesos.length + 1, H = new Float32Array(n * 32), u = new Float32Array(16 * 2 + 4 * 6 + 84), bH = k.bufer(H, B.STORAGE), bU = k.bufer(u, U); return { nombre, oro, n, H, u, bH, bU, g: k.grupo(Lfig, [bH, bU, tCara, tFoto]), on: true, aura: false }; };
      const FI = { Mati: figura('Mati', false), Stand: figura('Stand', true) }, hechos = new Map();
      const mallas = g.mallas.map((m) => ({ ...m, vb: m.datos.map((d) => { if (!hechos.has(d)) hechos.set(d, k.bufer(d, VB)); return hechos.get(d); }), ib: k.bufer(m.idx, B.INDEX) }));
      const bufs = ATRIBUTOS.map(([, q, T, format], i) => ({ arrayStride: q * T.BYTES_PER_ELEMENT, attributes: [{ shaderLocation: i, offset: 0, format }] })), dF = k.capa(L0, Lacto, Lfig), pF = (n, mas) => k.pinta(FIGURA, dF, { n: `mati ${n}`, pro: 'si', buffers: bufs, ...mas });
      // ---------- decorado, cielo y carta ----------
      const az = malla(), vA = k.bufer(az.v, VB), iA = k.bufer(az.idx, B.INDEX), go = gotas(), vG = k.bufer(go, VB), dD = k.capa(L0, Lacto), pD = (n, mas) => k.pinta(DECORADO, dD, { n: `azotea ${n}`, pro: 'si', ...mas }), bAz = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }] }], bCa = [{ arrayStride: 44, attributes: [[0, 'float32x3'], [12, 'float32x3'], [24, 'float32x2'], [32, 'float32x3']].map(([offset, format], shaderLocation) => ({ shaderLocation, offset, format })) }];
      const [cuerpo, ropa, careta, corona, lentes, tinta, tintaRopa, tintaSuelta, aura, suelo, borde, lluvia, cielo, frente, hoja, rompe] = await Promise.all([
        pF('cuerpo', { fs: 'fsCuerpo' }), pF('ropa', { vs: 'vsRopa', fs: 'fsRopa' }), pF('careta', { fs: 'fsCareta' }), pF('corona', { fs: 'fsCorona' }), pF('lentes', { fs: 'fsLentes', mezcla: true, pro: 'mira' }), pF('tinta', { vs: 'vsTinta', fs: 'fsTinta', cara: 'front' }), pF('tinta ropa', { vs: 'vsTintaRopa', fs: 'fsTinta', cara: 'front' }), pF('tinta suelta', { vs: 'vsTintaSuelta', fs: 'fsTinta', cara: 'front' }), pF('aura', { vs: 'vsAura', fs: 'fsAura', tira: true, buffers: [] }),
        pD('suelo', { buffers: bAz }), pD('tinta', { vs: 'vsTinta', fs: 'fsTinta', cara: 'front', buffers: bAz }), pD('lluvia', { vs: 'vsGota', fs: 'fsGota', buffers: [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }] }] }), pD('cielo', { vs: 'vsCielo', fs: 'fsCielo', pro: 'mira' }), pD('frente', { vs: 'vsFrente', fs: 'fsFrente', pro: 'mira', mezcla: true }), k.pinta(DECORADO, k.capa(L0, Lacto, Lim), { n: 'carta', pro: 'si', vs: 'vsCarta', fs: 'fsCarta', buffers: bCa }),
        k.pinta(ROMPE, k.capa(L0, Lacto, Lim), { n: 'rotura' })]);
      const gRel = k.grupo(Lim, [k.pila([k.datos.relieve], 'rgba8unorm')]), fiera = await dragon(k, k.datos.fiera, Lacto);
      // la carta: una caja y, desde MARCA.rompe, sus trozos. [vértices en la carta, uv, normal]
      const { ancho: w, alto: h, grueso: e } = A.CARTA, caja = [], anios = [];
      for (const [n, a, b, c] of [[[0, 0, 1], [w / 2, 0, 0], [0, h / 2, 0], e / 2], [[0, 0, -1], [0, h / 2, 0], [w / 2, 0, 0], e / 2], [[1, 0, 0], [0, h / 2, 0], [0, 0, e / 2], w / 2], [[-1, 0, 0], [0, 0, e / 2], [0, h / 2, 0], w / 2], [[0, 1, 0], [0, 0, e / 2], [w / 2, 0, 0], h / 2], [[0, -1, 0], [w / 2, 0, 0], [0, 0, e / 2], h / 2]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map((q) => n[q] * c + a[q] * i + b[q] * j); caja.push([p, [p[0] / w * 2 + (n[2] < 0 ? 4 : 0), p[1] / h * 2], n]); }
      { const nx = 5, ny = 7, P = (i, j) => { const b = i === 0 || i === nx || j === 0 || j === ny ? 0 : .7; return [((i + b * (A.azar(i * 9 + j) - .5)) / nx - .5) * w, ((j + b * (A.azar(i * 5 + j * 13 + 3) - .5)) / ny - .5) * h]; }; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const t of [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]]) anios.push({ t, c: [0, 1].map((q) => (t[0][q] + t[1][q] + t[2][q]) / 3) }); }
      const dC = new Float32Array(Math.max(caja.length, anios.length * 3) * 11), vC = k.bufer(dC, VB); let nC = 0;
      const euler = ([x, y, z]) => { const [a, b, c, d, f, j] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]; return new Float32Array([c * f, a * j + b * f * d, b * j - a * f * d, 0, -c * j, a * f - b * j * d, b * f + a * j * d, 0, d, -b * c, a * c, 0, 0, 0, 0, 1]); }, suelta = (i, s) => { const o = A.trozo(i, anios[i].c, s), m = euler(o.giro); m.set(o.pos, 12); return m; };
      function ponCarta(s, sP, m, mP) {
        // desde el segundo plano se ve la carta por detrás: se le cambian las caras para que se lea «MATI»
        let o = 0; const vuelta = s >= A.PLANO.careta; const pon = (p, q, uv, n) => { dC.set([...p, ...q, ...uv, ...n], o); o += 11; };
        if (s < A.MARCA.rompe) for (const [p, uv, n] of caja) pon(pto(m, p), pto(mP, p), vuelta && n[2] ? [4 - uv[0], uv[1]] : uv, dir(m, n));
        else anios.forEach(({ t, c }, i) => { const a = mult(m, suelta(i, s)), b = mult(mP, suelta(i, Math.max(sP, A.MARCA.rompe))), n = dir(a, [0, 0, 1]); for (const q of t) { const p = [q[0] - c[0], q[1] - c[1], 0]; pon(pto(a, p), pto(b, p), [-q[0] / w * 2, q[1] / h * 2], n); } });
        nC = o / 11; G.queue.writeBuffer(vC, 0, dC, 0, o);
      }
      const M = (e2, f) => { const r = g.raiz(e2, f.nombre); return f.oro ? trs(A.ESTANTE.pos, r.q, [1, 1, 1].map((x) => x * A.ESTANTE.talla)) : trs(r.t, r.q, r.s); };
      let gIm = null, deIm = null, tapa = 0, rotura = 0, delante = false;
      return [{
        prepara(f) {
          const s = Math.min(f.t, A.DURA - 1e-3), sP = Math.min(f.tAnt, A.DURA - 1e-3), E = g.estado('escena5', s), EP = sP === s ? E : g.estado('escena5', sP), c = f.cam, tx = c.ty * f.W / f.H, ci = A.cielo(s), x = v.menos(ci.centro, c.pos), z = Math.max(v.punto(x, c.f), .05);
          const a = lineal(ci.a), b = lineal(ci.b), osc = v.por(b, .16), med = v.por(v.mezcla(b, a, .35), .55), cla = v.mezcla(a, [1, .9, .7], .35), des = A.destello(s), cerca = Math.hypot(c.pos[0], c.pos[1] - 1.2, c.pos[2]), gr = Math.min(.02, Math.max(.0008, cerca * c.ty * .0030)), mC = g.nodo(E, 'Carta'), mCP = g.nodo(EP, 'Carta');
          rotura = A.rotura(s); tapa = ci.tapa; delante = ci.lineas > .002 || des > .002;
          dA.set([...osc, 0, ...med, 0, ...cla, A.empuje(sP), ...a, 0, ...b, 0, ci.rayos, ci.giro, ci.lineas, des, v.punto(x, c.r) / (z * tx) * .5 * f.W / f.H, v.punto(x, c.u) / (z * c.ty) * .5, gr, rotura, A.ESTANTE.pos[0], 2.6, A.ESTANTE.pos[2], A.empuje(s), mC[12], mC[13], mC[14], .25]); G.queue.writeBuffer(uA, 0, dA);
          f.foco.pos = [0, 1.2, 0]; f.foco.radio = 1; ponCarta(s, sP, mC, mCP); fiera.pon(s, sP, c);
          for (const F of Object.values(FI)) {
            const nace = F.oro ? A.nace(s) : 0; F.on = !F.oro || nace > 0; if (!F.on) continue; const m = M(E, F), mP = M(EP, F), po = F.oro ? nace * .95 : A.poder(s), t = F.oro ? A.ESTANTE.talla : 1; F.aura = po > .01;
            g.huesos(E, F.nombre, F.H); g.huesos(EP, F.nombre, F.H, F.n * 16); G.queue.writeBuffer(F.bH, 0, F.H);
            const P = [m[12], m[13], m[14]], d = v.norma([c.pos[0] - P[0], 0, c.pos[2] - P[2]]), ojo = (n, i, j) => topa(g.dobla(E, `${F.nombre} ${n}`), i, j), [de, aa, kk] = F.oro ? ['oro', 'oro', 0] : A.paleta(s);
            F.u.set(m, 0); F.u.set(mP, 16); F.u.set([ojo('L Calf', .12, 1.5), ojo('R Calf', .12, 1.5), ojo('L Thigh', .15, 1.4), ojo('R Thigh', .15, 1.4), A.ojos(s), A.gafas(s), nace, s, F.oro ? 1 : 0, t, po, F.n, P[0] - d[0] * t * .75, P[1] - .21 * t, P[2] - d[2] * t * .75, 0, d[2] * 3.5 * t, 0, -d[0] * 3.5 * t, 0, 0, 3.9 * t, 0, 0], 32); F.u.set(colores(de, aa, kk), 56); G.queue.writeBuffer(F.bU, 0, F.u);
          }
        },
        opaco(q, f) {
          q.setBindGroup(1, gActo); q.setPipeline(cielo); q.draw(3);
          if (tapa < 1) { q.setPipeline(suelo); q.setVertexBuffer(0, vA); q.setIndexBuffer(iA, 'uint32'); q.drawIndexed(az.idx.length); if (f.dibujo) { q.setPipeline(borde); q.drawIndexed(az.idx.length); } q.setPipeline(lluvia); q.setVertexBuffer(0, vG); q.draw(24, go.length / 4); f.cuenta(az.idx.length / 3 * 2 + go.length * 2); }
          fiera.pinta(q, f.cuenta);
          const una = (p, m) => { q.setPipeline(p); m.vb.forEach((b, i) => q.setVertexBuffer(i, b)); q.setIndexBuffer(m.ib, 'uint32'); q.drawIndexed(m.idx.length); f.cuenta(m.idx.length / 3); }, de = { piel: [cuerpo, tinta], pelo: [cuerpo, tinta], metal: [cuerpo, tinta], ropa: [ropa, tintaRopa], careta: [careta, tintaSuelta], corona: [corona, tintaSuelta] };
          for (const F of Object.values(FI)) { if (!F.on) continue; q.setBindGroup(2, F.g); for (const m of mallas) if (m.figura === F.nombre && de[m.material]) { una(de[m.material][0], m); if (f.dibujo) una(de[m.material][1], m); } if (F.aura) { q.setPipeline(aura); q.draw(4); } }
          if (carta) { q.setPipeline(hoja); q.setBindGroup(2, gRel); q.setVertexBuffer(0, vC); q.draw(nC); }
          for (const F of Object.values(FI)) if (F.on) { q.setBindGroup(2, F.g); for (const m of mallas) if (m.figura === F.nombre && m.material === 'lentes') una(lentes, m); }
          if (delante) { q.setPipeline(frente); q.draw(3); }
        },
        acaba(en, f) {
          if (!rotura) return; en.copyTextureToTexture({ texture: f.color }, { texture: f.fondo }, [f.w, f.h]); if (deIm !== f.fondo) { deIm = f.fondo; gIm = k.grupo(Lim, [f.fondo]); }
          const q = en.beginRenderPass({ colorAttachments: [f.color, f.mov].map((x) => ({ view: x.createView(), loadOp: 'load', storeOp: 'store' })) }); q.setPipeline(rompe); q.setBindGroup(0, f.g0); q.setBindGroup(1, gActo); q.setBindGroup(2, gIm); q.draw(3); q.end();
        },
      }];
    },
  };
}
