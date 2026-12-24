// Zona de prueba: un claro con árboles, para verlos de cerca y de lejos con el cielo de la cascada. ?especie=abeto en arboles.html
import { v } from '../../../../motor/webgpu/mates.js';
import { creaArboles } from '../../../../motor/webgpu/arboles/index.js';
import { CIELO } from '../../motor/comun.wgsl.js';
const L = v.norma([-0.8409, 0.3907, -0.3744]), X = v.norma(v.cruz([0, 1, 0], L)), Y = v.cruz(L, X), R = 130;
const LUZ = 'fn luzArbol(p: vec3f, n: vec3f) -> vec3f { return mix(vec3f(.12, .13, .08), cielo(normalize(n + vec3f(0., .6, 0.)), 6.) * .75, n.y * .5 + .5); }\n';
const SUELO = LUZ + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
fn ru(p: vec2f) -> vec4f { return textureSampleLevel(tRui, sRep, vec3f(p, .37), 0.); }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1))[i] * 900.; let p = vec3f(q.x, 0., q.y); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let a = ru(v.p.xz * .011).z; let b = ru(v.p.xz * .09).z; let d = ru(v.p.xz * .61); let l = length(v.p - M.cam.xyz); let f = exp(-l * .02); let h = mix(.5, d.z * .6 + d.w * .4, f); let g = grano(v.s.xy);
  let c = mix(vec3f(.045, .062, .018), vec3f(.13, .115, .055), smoothstep(.35, .7, a * .6 + b * .4)) * (.55 + .9 * h); let e = (ru(v.p.xz * .61 + vec2f(.004, 0.)).z - d.z) * 5. * f; let N = normalize(vec3f(-e, 1., e * .6));
  let so = select(1., solMontana(v.p, .0009, g), length(v.p.xz) < 100.); let C = c * (luzArbol(v.p, N) * .8 + ESOL * so * sat(dot(N, M.sol.xyz)) * 1.2) + c * ESOL * so * pow(sat(dot(normalize(v.p - M.cam.xyz), M.sol.xyz)), 3.) * .5;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(C, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}
@vertex fn vsF(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); }
@fragment fn fsF(v: V) -> Sale { let d = normalize(v.p); return Sale(vec4f(conBruma(cielo(d, 0.), v.s.xy * M.tam.zw, LEJOS * .9), 1.), vec4f(vel(M.cam.xyz + d * 9000., M.cam.xyz + d * 9000.), 0., 1.)); }`;

const DUR = 20;
export const claro = (base, especies = ['abeto', 'abeto-joven'], n = 240, { esol = [10, 7, 4.2], exposicion = 0.62, bruma = 0.0011, alto = [7, 21], ...mas } = {}) => ({
  id: 'arboles', base,
  async carga({ foto, url }) {
    const cielo = await Promise.all(['cielo.webp', 'sierra.webp'].map((f) => foto(url(f)))), pos = [], target = [];
    for (let i = 0; i <= DUR * 30; i++) { const s = i / 30 / DUR, a = 2.6 + s * 1.1, r = 7 + 75 * s ** 1.6; pos.push([Math.cos(a) * r, 2 + 9 * s, Math.sin(a) * r]); target.push([0, 6 + 2 * s, 0]); }
    const plano = { fps: 30, dur: DUR, camara: { pos, target, fov: pos.map((_, i) => 58 - 18 * (i / pos.length)) } };
    return { plano, cielo, solar: { X, Y, L, x: [-R, R], y: [-R * 0.6, R * 0.8], z: [-R * 1.5, R * 1.5] }, esol, lejos: 900, densidad: `fn densidad(p: vec3f) -> f32 { return ${bruma.toFixed(6)} * exp(-max(p.y, 0.) / 18.); }\n`, diafragma: [[0, exposicion], [DUR, exposicion]] };
  },
  async monta(k) {
    const { G, HDR, tex } = k, X2 = GPUTextureUsage, [tCi, tMo] = k.datos.cielo.map((im) => { const t = tex(im.width, im.height, 'rgba8unorm', X2.TEXTURE_BINDING | X2.COPY_DST | X2.RENDER_ATTACHMENT); G.queue.copyExternalImageToTexture({ source: im }, { texture: t }, [im.width, im.height]); return t; });
    const tCie = tex(2048, 1024, HDR, X2.TEXTURE_BINDING | X2.STORAGE_BINDING | X2.RENDER_ATTACHMENT, { niveles: 9 }); k.una(CIELO, [tCie.createView({ mipLevelCount: 1 }), tCi, tMo, k.sRep, k.bufer(new Float32Array([...L, 0]), GPUBufferUsage.UNIFORM)], 256, 128); k.niveles(tCie, HDR, 9); k.pon('cielo', tCie);
    let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, sitios = [{ p: [0, 0, 0], especie: especies[0], cual: 0, alto: alto[0] + (alto[1] - alto[0]) * 0.71, giro: 0.6, azar: 0.43 }];
    while (sitios.length < n) { const a = az() * 6.283, r = 11 + 107 * Math.sqrt(az()), p = [Math.cos(a) * r, 0, Math.sin(a) * r], e = especies[Math.floor(az() * especies.length)]; if (Math.abs(a - 3.1) < 1 && r < 95) continue; if (sitios.every((q) => Math.hypot(q.p[0] - p[0], q.p[2] - p[2]) > 4.2)) sitios.push({ p, especie: e, cual: Math.floor(az() * 9), alto: alto[0] + (alto[1] - alto[0]) * az() ** 0.7, giro: az() * 6.283, azar: az() }); }
    const capa = k.capa(k.L0), [pS, pF, bosque] = await Promise.all([k.pinta(SUELO, capa, { n: 'suelo', pro: 'si' }), k.pinta(SUELO, capa, { n: 'cielo', vs: 'vsF', fs: 'fsF', pro: 'mira' }), creaArboles(k, { especies, sitios, luz: LUZ, ...mas })]);
    return [bosque, { opaco(q) { q.setPipeline(pS); q.draw(6); q.setPipeline(pF); q.draw(3); } }];
  },
});
