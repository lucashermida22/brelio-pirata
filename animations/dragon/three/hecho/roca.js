// La roca del motor propio (motor/escena.wgsl.js) como material de three.js: las mismas fotos, cuatro tamaños, estratos, chorretones y musgo.
// Así un plano hecho aquí casa con uno del motor propio. Solo con WebGPU; en WebGL2 queda matSuelo.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
const { vec3, vec4, float, attribute, texture, texture3D, sampler, positionWorld, normalWorld, cameraPosition, normalize, wgslFn, dot, max, uniform } = S;
const BASE = import.meta.url.replace(/[^/]*$/, '../../assets/'), U = 3.2;      // U: de las unidades de luz del motor propio a las de aquí
const APOYO = [S.wgsl('fn satR(x: f32) -> f32 { return clamp(x, 0., 1.); }'), S.wgsl('struct CapaR { c: vec3f, n: vec3f, h: f32 };'), S.wgsl(`fn capaR(p: vec3f, dx: vec3f, dy: vec3f, w: vec3f, k: i32, esc: f32, tC: texture_2d_array<f32>, tN: texture_2d_array<f32>, s: sampler) -> CapaR {
  var o: CapaR; let q = p / esc; let a = dx / esc; let b = dy / esc; let mn = min(w.x, min(w.y, w.z)); var ww = max(w - mn, vec3f(0.)); ww /= ww.x + ww.y + ww.z;
  if (ww.x > .02) { let c = textureSampleGrad(tC, s, q.zy, k, a.zy, b.zy).rgb; let n = textureSampleGrad(tN, s, q.zy, k, a.zy, b.zy).rgb; o.c += c * ww.x; o.h += n.b * ww.x; o.n += vec3f(0., 1. - n.g * 2., n.r * 2. - 1.) * ww.x; }
  if (ww.y > .02) { let c = textureSampleGrad(tC, s, q.xz, k, a.xz, b.xz).rgb; let n = textureSampleGrad(tN, s, q.xz, k, a.xz, b.xz).rgb; o.c += c * ww.y; o.h += n.b * ww.y; o.n += vec3f(n.r * 2. - 1., 0., 1. - n.g * 2.) * ww.y; }
  if (ww.z > .02) { let c = textureSampleGrad(tC, s, q.xy, k, a.xy, b.xy).rgb; let n = textureSampleGrad(tN, s, q.xy, k, a.xy, b.xy).rgb; o.c += c * ww.z; o.h += n.b * ww.z; o.n += vec3f(n.r * 2. - 1., 1. - n.g * 2., 0.) * ww.z; }
  return o; }`)];
// columnas: color y oclusión; normal y aspereza; verde y cuánto
const ROCA = wgslFn(`fn rocaR(p: vec3f, N0: vec3f, cam: vec3f, m: vec4f, tC: texture_2d_array<f32>, tN: texture_2d_array<f32>, s: sampler, tR: texture_3d<f32>, sR: sampler) -> mat4x4f {
  let dx = dpdx(p); let dy = dpdy(p); let dist = distance(cam, p);
  let Ng = cross(dx, dy); let w = pow(abs(normalize(abs(N0) * .5 + abs(Ng) / max(length(Ng), 1e-9))), vec3f(5.));
  let ru = textureSampleLevel(tR, sR, p / 97., 0.); let ru2 = textureSampleLevel(tR, sR, p / 23., 0.); let ru3 = textureSampleLevel(tR, sR, p / 5.3, 0.);
  let lado = 1. - smoothstep(.45, .8, N0.y); let cer = 1. - smoothstep(35., 95., dist); let lej = smoothstep(130., 380., dist);
  let B = capaR(p + 7.3, dx, dy, w, 1, 37., tC, tN, s); var c = B.c; var h = B.h; var n = B.n * mix(.8, .45, lej); var hueco = 1.;
  if (lej < .97) { let A = capaR(p, dx, dy, w, 0, 13., tC, tN, s); let k = smoothstep(-.12, .12, ru.r - .5 + (B.h - A.h) * .22); let f = 1. - lej;
    c = mix(B.c, mix(A.c * (.35 + B.c / .13), B.c * (.35 + A.c / .14), k), f); h = mix(B.h, mix(A.h, B.h, .35 + .3 * k), f); n = mix(n, A.n * mix(.8, .45, k) + B.n * mix(.45, .85, k), f); }
  if (lej > .03) { let G = capaR(p.zyx + 31., dx.zyx, dy.zyx, w.zyx, 1, 170., tC, tN, s); c *= mix(vec3f(1.), .25 + G.c / .16, lej * .8); n += G.n.zyx * lej * .55; h = mix(h, G.h, lej * .45); }
  if (cer > .02) { let D = capaR(p + 3.1, dx, dy, w, 0, 3.1, tC, tN, s); let q = D.h - .5; c *= mix(vec3f(1.), .3 + D.c / .19, cer * .85); n = n * mix(1., .8, cer) + D.n * cer * .9; h = satR(h + q * cer * .5); hueco = mix(1., smoothstep(.12, .5, D.h), cer * .75); }
  let ban = textureSampleLevel(tR, sR, vec3f(.31, (p.y + .1 * p.x + ru.r * 16.) / 71., .7), 0.).r; c *= mix(vec3f(1.05, 1.08, 1.14), vec3f(2.15, 2.05, 1.9), smoothstep(.36, .64, ban));
  let ch = textureSampleLevel(tR, sR, vec3f(p.x / 21., p.y / 260., p.z / 21.), 0.).r; let chor = smoothstep(.47, .6, ch) * lado; c *= mix(1., .5, chor);
  let r = length((p.xz - vec2f(-18., -428.)) / vec2f(1., .8)); var ag = satR(1.15 - r / 34. + (ru2.r - .5) * .9);
  let CA = array<vec3f, 4>(vec3f(-172., -262., 9.), vec3f(-196., -150., 4.), vec3f(168., -322., 11.), vec3f(206., -196., 4.5)); for (var i = 0; i < 4; i++) { let q = CA[i]; ag = max(ag, satR(1.2 - distance(p.xz, q.xy) / (q.z * 1.5 + 7.) + (ru2.r - .5) * .8)); }
  var moj = satR(max(ag, smoothstep(.5, .95, m.y) * .75) + chor * (1. - smoothstep(40., 190., r)) * .8 + 1. - smoothstep(.2, 2.2, p.y + ru3.r));
  let arr = N0.y + n.y * .3; let gana = m.x * .40 + moj * .15 + (ru.r - .5) * 2.4 + (ru2.r - .5) * 1.6; let mu = smoothstep(.0, .22, arr * .95 - .60 + gana * .5 - (h - .5) * .7); let vet = smoothstep(.55, .64, ch + (ru2.r - .5) * .35) * smoothstep(.5, .8, 1. - h + (ru3.r - .5) * .5) * satR(.2 + moj * .8) * .7; let mus = max(mu, vet);
  var ver = vec3f(0.); if (mus > .01) {
    let So = capaR(p, dx, dy, w, 2, 17., tC, tN, s); let H = capaR(p, dx, dy, w, 3, 9., tC, tN, s); let q = smoothstep(.7, .93, arr + (ru2.r - .5) * .4); ver = mix(So.c, H.c, q) * mix(vec3f(.55, .66, .58), vec3f(1.05, .98, .74), smoothstep(.35, .65, ru2.r * .6 + ru3.r * .4));
    c = mix(c, ver, mus); n = mix(n, mix(So.n, H.n, q) * .8 + (vec3f(ru3.g, ru3.r, ru2.g) - .5) * .5, mus); h = mix(h, .35 + mix(So.h, H.h, q) * .6, mus); }
  moj *= 1. - mus * .6; c = mix(c, pow(c, vec3f(1.22)) * .82, moj);
  let N = normalize(N0 + n * .85); let vx = dpdx(N); let vy = dpdy(N); let va = min(.5, dot(vx, vx) + dot(vy, vy)); var rug = mix(.95, mix(.36, .66, h), moj * lado); rug = mix(rug, .96, mus); let r2 = rug * rug; rug = sqrt(sqrt(min(1., r2 * r2 + va + .05 * smoothstep(60., 260., dist))));
  return mat4x4f(vec4f(c, mix(.42, 1., smoothstep(.05, .75, h)) * hueco), vec4f(N, rug), vec4f(ver * mus, mus), vec4f(0.)); }`, APOYO);
const BRILLO = wgslFn(`fn brilloR(n: vec3f, v: vec3f, l: vec3f, r: f32) -> vec3f { let h = normalize(v + l); let a = r * r; let nh = clamp(dot(n, h), 0., 1.); let nl = clamp(dot(n, l), 0., 1.); let nv = max(dot(n, v), .02);
  let d = nh * nh * (a * a - 1.) + 1.; let D = a * a / (3.14159 * d * d); let k = a * .5; let G = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); return min(vec3f(min(D * G, 60.) * nl * (.022 + .978 * pow(1. - clamp(dot(v, h), 0., 1.), 5.)) * 3.14159), vec3f(1.6)); }`);
export class Luz extends T.LightingModel {
  constructor(d, i) { super(); this.d = d; this.i = i; }
  direct({ lightColor, reflectedLight }) { reflectedLight.directDiffuse.addAssign(this.d(lightColor.mul(1 / Math.PI))); }
  indirect({ context }) { context.reflectedLight.indirectDiffuse.addAssign(this.i()); }
}
// ruido en volumen que se repite: r, valores suaves; g, celdas
function ruido3(n = 64) {
  const h3 = (x, y, z, s) => { const a = Math.imul(x, 1597334673), b = Math.imul(y, 3812015801), c = Math.imul(z, 2798796415); let v = Math.imul(a ^ b ^ c ^ Math.imul(s, 2654435769), 1597334673); v ^= v >>> 15; v = Math.imul(v, 2246822519); v ^= v >>> 13; return [v >>> 0, Math.imul(v, 3266489917) >>> 0, Math.imul(v ^ v >>> 11, 668265263) >>> 0].map((q) => q / 4294967295); };
  const D = new Uint8Array(n * n * n * 4), octavas = [[4, .5, 5], [8, .25, 6], [16, .15, 7], [32, .1, 8]].map(([c, p, s]) => ({ c, p, t: Float32Array.from({ length: c ** 3 }, (_, i) => h3(i % c, (i / c | 0) % c, i / c / c | 0, s)[0]) })), celdas = [[5, .55, 9], [11, .45, 10]].map(([c, p, s]) => ({ c, p, t: Array.from({ length: c ** 3 }, (_, i) => h3(i % c, (i / c | 0) % c, i / c / c | 0, s)) }));
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const P = [(x + .5) / n, (y + .5) / n, (z + .5) / n]; let v = 0, w = 0; for (const { c, p, t } of octavas) { const q = P.map((a) => a * c), i = q.map(Math.floor), f = q.map((a, k) => { const u = a - i[k]; return u * u * (3 - 2 * u); }); for (let k = 0; k < 8; k++) { const o = [k & 1, k >> 1 & 1, k >> 2]; v += p * o.reduce((s, b, j) => s * (b ? f[j] : 1 - f[j]), 1) * t[(i[0] + o[0]) % c + (i[1] + o[1]) % c * c + (i[2] + o[2]) % c * c * c]; } }
    for (const { c, p, t } of celdas) { const q = P.map((a) => a * c), i = q.map(Math.floor); let m = 1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const r = t[(i[0] + a + c) % c + (i[1] + b + c) % c * c + (i[2] + d + c) % c * c * c], X = i[0] + a + r[0] - q[0], Y = i[1] + b + r[1] - q[1], Z = i[2] + d + r[2] - q[2]; m = Math.min(m, X * X + Y * Y + Z * Z); } w += p * (1 - Math.sqrt(m)); }
    const o = (z * n * n + y * n + x) * 4; D[o] = v * 255; D[o + 1] = w * 255; D[o + 3] = 255;
  }
  const t = new T.Data3DTexture(D, n, n, n); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
async function hojas(q, espacio) {
  const L = await Promise.all([0, 1, 2, 3].map(async (i) => { const b = await createImageBitmap(await (await fetch(`${BASE}roca${i}-${q}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); })), n = L[0].width, D = new Uint8Array(n * n * 16); L.forEach((l, i) => D.set(l.data, i * n * n * 4));
  const t = new T.DataArrayTexture(D, n, n, 4); t.colorSpace = espacio; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export async function matRocaPropia(W) {
  const [tC, tN] = await Promise.all([hojas('c', T.SRGBColorSpace), hojas('n', T.NoColorSpace)]), tR = ruido3(), m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), p = positionWorld, N0 = normalize(S.varying(S.modelWorldMatrix.mul(vec4(S.normalLocal, 0)).xyz)), M = attribute('color', 'vec4').toVarying(), c1 = attribute('color_1', 'vec4').toVarying();
  const R = ROCA(p, N0, cameraPosition, M, texture(tC), texture(tN), sampler(texture(tC)), texture3D(tR), sampler(texture3D(tR))).toVar(), a = R.element(0), b = R.element(1), v = R.element(2), c = a.xyz, oc = a.w, N = b.xyz, rug = b.w, ver = v.xyz, V = normalize(cameraPosition.sub(p)), nl = dot(N, W.uSol);
  // luz cocida (el cuadrado del vértice por 6) y el cielo y el rebote que se le quedan cortos en las paredes en sombra
  const amb = c1.rgb.mul(c1.rgb).mul(6).add(S.mix(vec3(.16, .14, .11), vec3(.36, .43, .56), N0.y.mul(.5).add(.5)).mul(M.b.mul(.8).add(.2)).mul(.8)).mul(U);
  m.colorNode = vec4(1); m.normalNode = S.transformDirection(N0, S.cameraViewMatrix); m.receivedShadowNode = W.sombra(W.da(p)); m.setupLightingModel = () => new Luz(
    (sol) => sol.mul(c.mul(nl.clamp(0, 1)).mul(oc.mul(.78).add(.22)).add(BRILLO(N, V, W.uSol, rug).mul(oc)).add(ver.mul(nl.mul(-.6).add(.25).clamp(0, 1).mul(.5).add(dot(V.negate(), W.uSol).clamp(0, 1).pow(4).mul(.22))))),
    () => c.mul(amb).mul(oc).mul(dot(N.sub(N0), N0).mul(.3).add(1))); return m;
}
