// Un trozo de prado con sol bajo, para mirar a Brinco. No es el prado del juego.
import { v } from '../../../../motor/webgpu/mates.js';
import { CIELO } from '../../../dragon/motor/comun.wgsl.js';
import { creaBrinco } from '../index.js';
const L = v.norma([-0.72, 0.52, -0.42]), X = v.norma(v.cruz([0, 1, 0], L)), Y = v.cruz(L, X), dir = (f) => new URL(`../../../dragon/assets/${f}`, import.meta.url).href;
const SUELO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
fn ru(p: vec2f) -> vec4f { return textureSampleLevel(tRui, sRep, vec3f(p, .37), 0.); }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1))[i] * 900.; let p = vec3f(q.x + M.cam.x, 0., q.y + M.cam.z); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let a = ru(v.p.xz * .021).z; let b = ru(v.p.xz * .19).z; let d = ru(v.p.xz * 1.7); let l = length(v.p - M.cam.xyz); let f = exp(-l * .03); let g = grano(v.s.xy);
  let c = mix(vec3f(.050, .088, .016), vec3f(.115, .13, .035), smoothstep(.35, .7, a * .6 + b * .4)) * (.5 + 1. * mix(.5, d.z * .5 + d.w * .5, f)); let e = (ru(v.p.xz * 1.7 + vec2f(.004, 0.)).z - d.z) * 5. * f; let N = normalize(vec3f(-e, 1., e * .6));
  let so = solDragon(v.p, .002, g, .001); let q = M.boca; let ta = 1. - .55 * exp(-dot(v.p.xz - q.xz, v.p.xz - q.xz) * 1.6) * exp(-q.y * 1.4);
  let C = c * (cielo(vec3f(0., 1., 0.), 6.) * .8 * ta + ESOL * so * sat(dot(N, M.sol.xyz)) * 1.2); let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(C, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}
@vertex fn vsF(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); }
@fragment fn fsF(v: V) -> Sale { let d = normalize(v.p); return Sale(vec4f(cielo(d, 0.), 1.), vec4f(vel(M.cam.xyz + d * 9000., M.cam.xyz + d * 9000.), 0., 1.)); }`;

export const estudio = (juego, mas = {}) => ({
  id: 'estudio', base: location.href,
  async carga({ foto }) {
    const cielo = await Promise.all(['cielo.webp', 'sierra.webp'].map((f) => foto(dir(f)))), quieta = Array(3).fill([3, 1.5, 4]);
    return { cielo, plano: { fps: 1 / 1800, dur: 3600, camara: { pos: quieta, target: Array(3).fill([0, 1.2, 0]), fov: [35, 35, 35] } }, solar: { X, Y, L, x: [-6, 6], y: [-6, 6], z: [-9, 9] }, esol: [9.4, 7.4, 5.2], lejos: 900, densidad: 'fn densidad(p: vec3f) -> f32 { return .0006; }\n', diafragma: [[0, 0.62], [1, 0.62]] };
  },
  async monta(k) {
    const { G, HDR, tex } = k, U = GPUTextureUsage, [tCi, tMo] = k.datos.cielo.map((im) => { const t = tex(im.width, im.height, 'rgba8unorm', U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT); G.queue.copyExternalImageToTexture({ source: im }, { texture: t }, [im.width, im.height]); return t; });
    const tCie = tex(2048, 1024, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 9 }); k.una(CIELO, [tCie.createView({ mipLevelCount: 1 }), tCi, tMo, k.sRep, k.bufer(new Float32Array([...L, 0]), GPUBufferUsage.UNIFORM)], 256, 128); k.niveles(tCie, HDR, 9); k.pon('cielo', tCie);
    // el mapa fijo se pinta vacío: al sol todo
    for (const s of k.sombras) { const e = G.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: s.vista, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
    const capa = k.capa(k.L0), [b, pS, pF] = await Promise.all([creaBrinco(k, juego, mas), k.pinta(SUELO, capa, { n: 'suelo', pro: 'si' }), k.pinta(SUELO, capa, { n: 'cielo', vs: 'vsF', fs: 'fsF', pro: 'mira' })]);
    return [b, { prepara(f) { const p = juego.ve.pos; f.boca = [p[0], p[1], p[2], 0]; }, opaco(q) { q.setPipeline(pS); q.draw(6); q.setPipeline(pF); q.draw(3); } }];
  },
});
