// Zona completa del motor: dunas, cielo y calima.
//   const desierto = zonaDesierto({ base: '/ruta/a/desierto/assets', plano, mas });      m.prepara(desierto), m.cambia(desierto)
//     niebla  WGSL que suma polvo al aire: se escribe con p, el punto, y d, lo que ya hay
//     surcos  una palabra escrita en la arena, que se abre a su hora (surcos.js)
//     camara  el revelado de la zona, como en el motor
//     mas  async (k, desierto) → piezas que viven en ella (dragón, fondo lejano, partículas). Van antes que la arena.
import { v } from '../mates.js';
import { creaDesierto } from './index.js';
import { cargaFondo, creaFondo } from '../lejos/index.js';
import { LEJANIA, CIELO, FONDO, solSuelo, polvo } from './aire.wgsl.js';

const LIBRE = { fps: 1, camara: { pos: Array(3601).fill([0, 300, 0]), target: Array(3601).fill([0, 300, -1]), fov: Array(3601).fill(52) } };
export const LUZ = { sol: [-0.80, 0.215, -0.50], fuera: 15, calima: 0.15, alto: 1300, cirros: 0.55, exposicion: 0.54 };
export const CAMARA = { auto: 0.12, sombras: 0.03, color: 1.02, grano: 0.018 };
export const eje = (z) => [260 * Math.sin(z / 900), z];

// Al suroeste la arena se acaba al pie de las mesas de Monument Valley. El norte de las paredes queda al sol y el este en sombra.
export const MESAS = { lugar: 'monumento', centro: [-6000, 5000], cero: 1650 }, ORILLA = { hacia: [-0.83, 0.558], desde: 2600, hasta: 6800, hunde: 170 };

export function zonaDesierto({ id = 'desierto', base, plano = LIBRE, mas, mesas = MESAS, orilla = mesas && ORILLA, niebla = '', surcos = null, centro, camara = CAMARA, ...cambia } = {}) {
  const z = { ...LUZ, ...cambia }, L = v.norma(z.sol), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X), esol = solSuelo(z, L[1]), R = 4500, p = polvo(z);
  const lados = [X, Y, L].map((e) => { const q = [-R, R].flatMap((x) => [-R, R].flatMap((w) => [-60, 260].map((y) => v.punto(e, [x, y, w])))); return [Math.min(...q), Math.max(...q)]; });
  return {
    id, base: '.',
    async carga(x) {
      const sitio = mesas ? await cargaFondo(x, mesas.lugar) : null;
      // la bruma en volumen solo pone los rayos y las sombras del polvo de cerca; el resto del aire va por fórmula, hasta el horizonte
      return { sitio, plano, solar: { X, Y, L, x: lados[0], y: lados[1], z: lados[2] }, esol, lejos: 2600, camara, comun: LEJANIA(z), diafragma: [[0, z.exposicion], [1, z.exposicion]], densidad: `fn densidad(p: vec3f) -> f32 { var d = ${(p.s[1] * 0.25).toExponential(4)} * exp(-max(p.y, 0.) / 60.) * (.4 + 1.2 * textureSampleLevel(tRui, sRep, p / 340. + vec3f(-M.t.y * .02, 0., 0.), 0.).b); ${niebla} return d; }` };
    },
    async monta(k) {
      const { G, HDR } = k, U = GPUTextureUsage, cw = k.ajustes.cielo || 2048, t = k.tex(cw, cw / 2, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT | U.COPY_SRC, { niveles: 9 }), s = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' });
      const [cCie, pFon] = await Promise.all([G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(CIELO(z), 'cielo del desierto') } }), k.pinta(FONDO, k.capa(k.Lbase), { n: 'cielo', pro: 'mira' })]);
      for (let y = 0; y < cw / 2; y += 256) for (let x = 0; x < cw; x += 256) { const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, k.grupo(cCie.getBindGroupLayout(0), [t.createView({ mipLevelCount: 1 }), k.ruido, s, k.bufer(new Float32Array([...L, 0, z.fuera, z.fuera, z.fuera, z.cirros, x, y, 0, 0]), GPUBufferUsage.UNIFORM)])); q.dispatchWorkgroups(32, 32); q.end(); G.queue.submit([e.finish()]); await G.queue.onSubmittedWorkDone(); }
      k.niveles(t, HDR, 9); k.pon('cielo', t);
      // cuánta luz da el cielo entero a un suelo llano: hace falta para el rebote entre dunas
      const l = Math.log2(cw / 32), b = G.createBuffer({ size: 256 * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = G.createCommandEncoder(); e.copyTextureToBuffer({ texture: t, mipLevel: l }, { buffer: b, bytesPerRow: 256 }, [32, 16]); G.queue.submit([e.finish()]); await b.mapAsync(1);
      const h = new Uint16Array(b.getMappedRange()), f = (x) => { const q = (x >> 10) & 31, m = x & 1023; return q ? 2 ** (q - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024; }, cel = [];
      for (let y = 0; y < 8; y++) { const a = ((y + 0.5) / 16) * Math.PI; for (let x = 0; x < 32; x++) { const o = ((x + 0.5) / 32 - 0.5) * 2 * Math.PI, i = y * 128 + x * 4; cel.push([Math.cos(o) * Math.sin(a), Math.cos(a), Math.sin(o) * Math.sin(a), Math.sin(a), f(h[i]), f(h[i + 1]), f(h[i + 2])]); } } b.destroy();
      const media = (n) => { let w = 0; const c = [0, 0, 0]; for (const s of cel) { const q = Math.max(0, n[0] * s[0] + n[1] * s[1] + n[2] * s[2]) * s[3]; w += q; for (let i = 0; i < 3; i++) c[i] += q * s[4 + i]; } return c.map((x) => x / w); };
      // la luz del cielo según hacia dónde mira la arena: una base y su cambio por eje. Leerla de la foto del cielo deja costuras en el cenit.
      const q = 0.5, u = Math.sqrt(1 - q * q), [cenital, xa, xb, za, zb] = [[0, 1, 0], [q, u, 0], [-q, u, 0], [0, u, q], [0, u, -q]].map(media), cupula = [cenital, xa.map((x, i) => (x - xb[i]) / (2 * q)), za.map((x, i) => (x - zb[i]) / (2 * q))];
      const fondo = mesas ? await creaFondo(k, k.datos.sitio, { sol: L, centro: mesas.centro, cero: mesas.cero }) : null;
      const desierto = await creaDesierto(k, { base, orilla, fondo, surcos, centro, sol: L, cenital, cupula });
      return [...(mas ? await mas(k, { ...desierto, alto: fondo ? (x, z) => Math.max(desierto.alto(x, z), fondo.alto(x, z)) : desierto.alto }) : []), desierto, ...(fondo ? [fondo] : []), { opaco(q, f2) { q.setPipeline(pFon); q.setBindGroup(0, f2.gBase); q.draw(3); }, fuera: () => t.destroy() }];
    },
  };
}
