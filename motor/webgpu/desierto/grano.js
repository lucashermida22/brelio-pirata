// Un grano de arena de oro, para seguirlo con la cámara pegada: de cerca es un cuarzo ámbar que deja pasar la luz; detrás, el mundo se desenfoca y se va haciendo de noche.
//   const g = creaGrano(k, { sitio, radio, borroso, noche, gira })      es una pieza del motor. Cada cosa sale del segundo t, así que otra escena puede seguir con el mismo grano
//     sitio(t)     dónde está, o null si aún no se ve;  radio en metros
//     borroso(t)   de 0 a 1, cuánto se desenfoca lo de detrás;  noche(t), de 0 a 1
//     brillo(t)    cuánto destella de lejos, cuando es más pequeño que un punto de la imagen
import { PINTADO } from '../comun.wgsl.js';

const NOCHE = /* wgsl */`
struct Gn { p: vec4f, a: vec4f, x: vec4f };      // sitio y radio; el sitio de antes y el giro; borroso, noche, brillo, dura
@group(2) @binding(0) var<uniform> GN: Gn;
// de la tarde a la noche: primero se apaga y se pone rosa, luego azul. y: altura en la imagen, de -1 a 1
fn anochece(c: vec3f, y: f32, n: f32) -> vec3f {
  let l = lum(c); let g = mix(c, vec3f(l), .5 * n); let ocaso = g * mix(vec3f(.95, .36, .20), vec3f(.42, .24, .42), smoothstep(-.3, .9, y)) * .62; let noche = g * vec3f(.022, .040, .105) + lum(ESOL) * mix(vec3f(.0009, .0011, .0021), vec3f(.0007, .0015, .0050), smoothstep(-.5, .8, y));
  return mix(mix(c, ocaso, smoothstep(0., .5, n)), noche, smoothstep(.42, 1., n));
}
@vertex fn vsT(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.); }
// lo de detrás, visto con una lente de cerca: cada punto se reparte en un disco
@fragment fn fsT(@builtin(position) s: vec4f) -> @location(0) vec4f {
  let R = GN.x.x * .075 * M.tam.y; let g = grano(s.xy) * 6.2832; let uv = s.xy * M.tam.zw; var c = textureSampleLevel(tCol, sFij, uv, 0.).rgb;
  if (R > .7) { c = vec3f(0.); for (var i = 0; i < 48; i++) { let r = sqrt((f32(i) + .5) / 48.); let a = f32(i) * 2.39996 + g; c += min(textureSampleLevel(tCol, sFij, uv + vec2f(cos(a), sin(a)) * r * R * M.tam.zw, 0.).rgb, vec3f(60.)); } c /= 48.; }
  return vec4f(anochece(c, 1. - uv.y * 2., GN.x.y), smoothstep(0., .06, GN.x.x + GN.x.y));
}`;
const CUARZO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let q = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[i]; let z = dot(GN.p.xyz - M.cam.xyz, M.f.xyz); if (z < M.cam.w) { return V(vec4f(0., 0., -1., 1.), vec3f(0.), q); }
  let R = max(GN.p.w * 1.35, 2. * z * M.u.w * M.tam.w * 9.); let p = GN.p.xyz + (normalize(M.r.xyz) * q.x + normalize(M.u.xyz) * q.y) * R; return V(M.vp * vec4f(p, 1.), p, q);
}
fn vuelta(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); let q = vec3f(p.x * c - p.z * s, p.y, p.x * s + p.z * c); let d = cos(a * .63 + .7); let e = sin(a * .63 + .7); return vec3f(q.x * d - q.y * e, q.x * e + q.y * d, q.z); }
// un canto rodado: bola con caras gastadas, picada por el viento
fn canto(p: vec3f) -> f32 {
  var d = length(p * vec3f(.94, 1.12, 1.02)) - .93; let K = array<vec4f, 8>(vec4f(.62, .55, .56, .80), vec4f(-.70, .42, .58, .78), vec4f(.12, -.86, .49, .74), vec4f(-.35, .22, -.91, .80), vec4f(.80, -.35, -.48, .81), vec4f(-.86, -.44, -.25, .79), vec4f(.10, .97, -.20, .72), vec4f(.35, -.05, .93, .82));
  for (var i = 0; i < 8; i++) { let e = dot(p, normalize(K[i].xyz)) - K[i].w; let h = sat(.5 + .5 * (d - e) / .04); d = mix(e, d, h) + .04 * h * (1. - h); }
  return d + (textureSampleLevel(tRui, sRep, p * .23, 0.).b - .5) * .075 + (textureSampleLevel(tRui, sRep, p * .9 + .3, 0.).b - .5) * .022;
}
fn caras(p: vec3f) -> vec3f { let e = vec2f(.012, -.012); return normalize(e.xyy * canto(p + e.xyy) + e.yyx * canto(p + e.yyx) + e.yxy * canto(p + e.yxy) + e.xxx * canto(p + e.xxx)); }
fn alrededor(d: vec3f, l: f32) -> vec3f { let c = mix(vec3f(.52, .30, .145) * ESOL * M.sol.y * .85, cielo(normalize(vec3f(d.x, max(d.y, .02), d.z)), l), smoothstep(-.18, .08, d.y)); return anochece(c, d.y * 1.6, GN.x.y); }
@fragment fn fs(v: V) -> Sale {
  let w = normalize(v.p - M.cam.xyz); let R = GN.p.w; let z = dot(v.p - M.cam.xyz, M.f.xyz); let pt = 2. * z * M.u.w * M.tam.w; let L = M.sol.xyz; let n = GN.x.y; let sol = ESOL * mix(vec3f(1.), vec3f(.9, .42, .2), smoothstep(0., .5, n)) * mix(1., .06, smoothstep(.3, .95, n));
  let mv = vel(GN.p.xyz, GN.a.xyz); var c = vec3f(0.); var a = 0.;
  if (GN.x.x < .5 && zEscena(v.s.xy) < z - .05) { discard; }
  if (R > pt * 1.2) {      // ya se ve su forma
    let o = vuelta((M.cam.xyz - GN.p.xyz) / R, GN.a.w); let d = vuelta(w, GN.a.w); let b = dot(o, d); var t = -b - 1.25; var e = 1.; for (var i = 0; i < 26; i++) { e = canto(o + d * t); t += e * .85; if (e < .002 || t > -b + 1.3) { break; } }
    if (e < .03) {
      let q = o + d * t; let N = caras(q); let H = vuelta(L, GN.a.w); let f = .04 + .96 * pow(1. - sat(-dot(N, d)), 5.);
      let D = refract(d, N, 1. / 1.5); var g = .06; for (var i = 0; i < 9; i++) { g += max(-canto(q + D * g), .03); if (canto(q + D * g) > 0.) { break; } }      // cuánto cuarzo atraviesa
      // de los ejes del grano a los del mundo: la vuelta al revés, columna a columna
      let X = vuelta(vec3f(1., 0., 0.), GN.a.w); let Y = vuelta(vec3f(0., 1., 0.), GN.a.w); let Z = vuelta(vec3f(0., 0., 1.), GN.a.w); let S = q + D * g; let N2 = -caras(S); var s2 = refract(D, N2, 1.5); if (dot(s2, s2) < .1) { s2 = reflect(D, N2); }
      let sale = vec3f(dot(s2, X), dot(s2, Y), dot(s2, Z)); let r = reflect(d, N); let re = vec3f(dot(r, X), dot(r, Y), dot(r, Z)); let turbio = textureSampleLevel(tRui, sRep, q * .4 + D * .2, 0.).b;
      let traga = exp(-g * vec3f(.30, 1.05, 2.9)); var gu = .03; for (var i = 0; i < 6; i++) { gu += max(-canto(S * .55 + q * .45 + H * gu), .04); }
      c = alrededor(sale, 2.5) * traga * mix(1., .55, turbio); c += sol * exp(-gu * vec3f(.35, .95, 2.4)) * (.03 + .16 * turbio * turbio + .9 * pow(sat(dot(D, H)), 9.));      // el sol que se le queda dentro
      c = mix(c, alrededor(re, 1.5), f) + sol * 3.2 * brillo(N, -d, H, .16, vec3f(.05)) + sol * brillo(N, -d, H, .42, vec3f(.05)) + vec3f(1., .40, .06) * lum(ESOL) * (.022 + .07 * turbio * traga.g) * smoothstep(.3, 1., n);
      a = smoothstep(.03, .004, e);
    }
  }
  // un destello de cuatro puntas mientras es un punto, que se apaga al acercarse
  let u = v.uv * v.uv; let l = GN.x.z * smoothstep(9., 2., R / pt); if (l > 0.) { let ce = exp(-dot(u, vec2f(1.)) * 60.) * 5. + exp(-(u.x * 260. + sqrt(u.y) * 7.)) + exp(-(u.y * 260. + sqrt(u.x) * 7.)); c += vec3f(1., .72, .32) * lum(ESOL) * ce * l * (1. - dot(u, vec2f(1.)) * .8) * step(dot(u, vec2f(1.)), 1.); a = max(a, sat(ce * l * .6)); }
  if (a < .002 && l <= 0.) { discard; } return Sale(vec4f(c * select(1., a, a > .5), a), vec4f(mv, 0., a));
}`;

export async function creaGrano(k, { sitio, radio = 0.012, borroso = () => 0, noche = () => 0, brillo = () => 0, gira = (t) => t * 2.6 }) {
  const { G } = k, u = new Float32Array(12), b = k.bufer(u, GPUBufferUsage.UNIFORM), L2 = k.forma('b', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT), g2 = k.grupo(L2, [b]), capa = k.capa(k.L0, k.Lpin, L2), m = k.modulo(k.comun + PINTADO + NOCHE, 'anochece'), une = { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const [telon, cuarzo] = await Promise.all([G.createRenderPipelineAsync({ label: 'anochece', layout: capa, vertex: { module: m, entryPoint: 'vsT' }, fragment: { module: m, entryPoint: 'fsT', targets: [{ format: k.HDR, blend: { color: une, alpha: une } }, { format: k.MOV, writeMask: 0 }] } }), k.pinta(PINTADO + NOCHE + CUARZO, capa, { n: 'grano de oro', mezcla: true })]);
  let p = null, atado = null, gp;
  return {
    prepara(f) { p = sitio(f.t); if (!p) return; const a = (!f.corte && sitio(f.tAnt)) || p; u.set([...p, radio, ...a, gira(f.t), borroso(f.t), noche(f.t), brillo(f.t), 0]); G.queue.writeBuffer(b, 0, u); },
    acaba(e, f) {
      if (!p) return; const cambia = u[8] + u[9] > 0; if (atado !== f.fondo) { atado = f.fondo; gp = k.grupo(k.Lpin, [f.fondo, f.prof]); } if (cambia) e.copyTextureToTexture({ texture: f.color }, { texture: f.fondo }, [f.w, f.h]);
      const q = e.beginRenderPass({ colorAttachments: [f.color, f.mov].map((x) => ({ view: x.createView(), loadOp: 'load', storeOp: 'store' })) }); q.setBindGroup(0, f.g0); q.setBindGroup(1, gp); q.setBindGroup(2, g2); if (cambia) { q.setPipeline(telon); q.draw(3); } q.setPipeline(cuarzo); q.draw(6); q.end();
    },
  };
}
