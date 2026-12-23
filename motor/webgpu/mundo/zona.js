// Una zona completa del motor hecha con el mundo grande: relieve, bosque, cielo, aire y sombra del monte.
//   const sierra = zonaMundo(describe, { plano, mas });      y luego m.prepara(sierra), m.cambia(sierra)
//     describe  objeto de zonas/ (yosemite.js);  plano: cámara y ritmo, si hay recorrido
//     niebla    WGSL que suma aire en algún sitio: se escribe con p, el punto, y d, lo que ya hay
//     mas       async (k, mundo) → piezas que viven en ella (dragón, edificios, partículas)
import { v } from '../mates.js';
import { creaMundo } from './index.js';
import { CIELO, FONDO } from './cielo.wgsl.js';
import { cargaFondo, creaFondo } from '../lejos/index.js';

const num = (l) => l.map((x) => Number(x).toFixed(8)).join();
// Una hora de cámara quieta, para quien vuela por su cuenta
const LIBRE = { fps: 1, camara: { pos: Array(3601).fill([0, 300, 0]), target: Array(3601).fill([0, 300, -1]), fov: Array(3601).fill(52) } };

// Aire hasta el horizonte por fórmula: más denso abajo, azul por lejanía y encendido hacia el sol. Los rayos entre los montes los pone la bruma en volumen, cerca.
const AIRE = (a, fondo) => /* wgsl */`
fn lejania(c: vec3f, d0: vec3f) -> vec3f {
  let s = length(d0); let d = d0 / max(s, .001); let H = ${num([a.alto])}; let k = d.y / H * s; let y0 = max(M.cam.y, 0.);
  let dens = ${num([a.densidad])} * exp(-y0 / H) * s * select((1. - exp(-k)) / k, 1., abs(k) < 1e-3); let ex = exp(-(dens * vec3f(1., 1.05, 1.12) + s * vec3f(4e-6, 9e-6, 2.1e-5))); let mu = sat(dot(d, M.sol.xyz));
  let q = M.cam.xyz + d0; let fin = ${fondo ? '0.' : 'smoothstep(9000., 15500., max(abs(q.x), abs(q.z)))'};      // donde se acaba el terreno ya es todo aire: sin esto queda una raya
  let ho = cielo(normalize(vec3f(d.x, max(d.y, 0.) + .012, d.z)), 3.); let r = c * ex + (cielo(normalize(vec3f(d.x, max(d.y, 0.) + .035, d.z)), 5.) * vec3f(${num(a.color)}) + ESOL * (pow(mu, 8.) * .10 + pow(mu, 40.) * .2)) * (1. - ex); return mix(r, ho, fin);
}
fn nubeSol(p: vec3f) -> f32 { let q = p.xz + M.sol.xz / max(M.sol.y, .15) * (1500. - p.y); let v = textureSampleLevel(tRui, sRep, vec3f(q / 6100. + vec2f(.0011, .0004) * M.t.y, .37), 0.).b; return mix(.2, 1., smoothstep(.565, .475, v)); }      // sombra de las nubes, que pasa por encima
`;

export function zonaMundo(z, { plano = LIBRE, mas, base = '.', niebla = '' } = {}) {
  const L = v.norma(z.sol.dir), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X), zona = { ...z, sol: { ...z.sol, dir: L } };
  const lados = [X, Y, L].map((e) => { const p = [-4096, 4096].flatMap((x) => [-4096, 4096].flatMap((q) => [-60, z.techo ?? 1300].map((y) => v.punto(e, [x, y, q])))); return [Math.min(...p), Math.max(...p)]; });
  return {
    id: z.id, base,
    async carga(x) {
      const a = z.aire, sitio = z.fondo && await cargaFondo(x, z.fondo.lugar); return { sitio, plano, solar: { X, Y, L, x: lados[0], y: lados[1], z: lados[2] }, esol: z.sol.color, lejos: 2600, camara: z.camara ?? {}, comun: AIRE(a, z.fondo), diafragma: [[0, z.exposicion ?? 0.55], [1, z.exposicion ?? 0.55]],
        densidad: `fn densidad(p: vec3f) -> f32 { var d = ${num([a.densidad * 0.7])} * exp(-max(p.y, 0.) / ${num([a.alto])}) * (.5 + textureSampleLevel(tRui, sRep, p / 340. + vec3f(M.t.y * .01, 0., 0.), 0.).b); ${niebla} return d; }` };
    },
    async monta(k) {
      const { G, HDR } = k, U = GPUTextureUsage, cw = k.ajustes.cielo || 2048, t = k.tex(cw, cw / 2, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 9 }), sRep = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
      const [cCie, pFon, mundo] = await Promise.all([G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(CIELO, `cielo ${z.id}`) } }), k.pinta(FONDO, k.capa(k.Lbase), { n: 'fondo del mundo', pro: 'mira' }), creaMundo(k, { zona })]);
      for (let y = 0; y < cw / 2; y += 256) for (let x = 0; x < cw; x += 256) {      // a tiras, para no parar lo que se esté viendo
        const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, k.grupo(cCie.getBindGroupLayout(0), [t.createView({ mipLevelCount: 1 }), k.ruido, sRep, k.bufer(new Float32Array([...L, 0, ...z.sol.color, z.cielo ?? 26, z.aire.nubes, 1.6, 0, 0, x, y, 0, 0]), GPUBufferUsage.UNIFORM)])); q.dispatchWorkgroups(32, 32); q.end(); G.queue.submit([e.finish()]); await G.queue.onSubmittedWorkDone();
      }
      k.niveles(t, HDR, 9); k.pon('cielo', t);
      const lado = 4096 - 128, fondo = z.fondo && await creaFondo(k, k.datos.sitio, { sol: L, cero: z.fondo.cero, matas: false, hueco: [-lado, -lado, lado, lado] });      // montañas medidas alrededor; se meten un poco bajo el valle para que no se abra una rendija
      return [...(mas ? await mas(k, mundo) : []), mundo, ...(fondo ? [fondo] : []), { opaco(q, f) { q.setPipeline(pFon); q.setBindGroup(0, f.gBase); q.draw(3); }, fuera: () => t.destroy() }];
    },
  };
}
