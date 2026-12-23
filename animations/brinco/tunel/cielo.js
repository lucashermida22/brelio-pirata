// Pieza: el espacio. La nebulosa y sus galaxias se pintan una vez en una panorámica, que también da la luz de alrededor y los reflejos; las estrellas se ponen encima, nítidas.
import { COMUN_TUNEL } from './comun.wgsl.js';

const PANORAMA = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var tR: texture_3d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var<uniform> U: vec4f;
fn r(p: vec3f) -> vec4f { return textureSampleLevel(tR, s, p, 0.); }
fn nube(p: vec3f) -> f32 { var a = 0.; var w = .5; var q = p; for (var i = 0; i < 7; i++) { a += w * r(q).b; q = q.yzx * 2.03 + vec3f(.17, .43, .71); w *= .55; } return a; }
fn deforma(p: vec3f) -> vec3f { let a = vec3f(nube(p), nube(p + .31), nube(p + .67)) - .45; let b = vec3f(nube(p + a * .5 + .11), nube(p + a * .5 + .53), nube(p + a * .5 + .87)) - .45; return p + b * .62; }
fn galaxia(d: vec3f, c0: vec3f, tam: f32, giro: f32, dentro: vec3f, fuera: vec3f) -> vec3f {
  let c = normalize(c0); let x = normalize(cross(vec3f(.2, 1., .1), c)); let y = cross(c, x); let z = dot(d, c); if (z < .3) { return vec3f(0.); }
  var q = vec2f(dot(d, x), dot(d, y) * 1.55) / z / tam; let l = length(q); if (l > 1.9) { return vec3f(0.); } let a = atan2(q.y, q.x) + giro * log(l + .06); let n = nube(vec3f(q * .22, tam)) * 1.6;
  let br = pow(.5 + .5 * cos(a * 2.), 2.2) * (.35 + n); let ca = exp(-l * 2.1); return (dentro * exp(-l * l * 26.) * 3. + mix(fuera, dentro, exp(-l * 3.2)) * br * ca * 1.9 + dentro * ca * ca * .35) * smoothstep(1.9, 1., l);
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let uv = (vec2f(g.xy) + U.xy + .5) / U.zw; let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; let d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b));
  let p = deforma(d * .16 + .5); let n = nube(p * 1.3); let m = nube(p * 2.1 + .4); let k = nube(p * 3.7 + .8);
  let lila = smoothstep(.40, .66, n); let rosa = smoothstep(.46, .66, m) * smoothstep(.36, .55, n); let agua = smoothstep(.46, .64, nube(p.zxy * 1.5 + .2)) * (1. - rosa * .7); let oro = smoothstep(.52, .68, k) * smoothstep(.42, .60, m);
  var c = mix(vec3f(.008, .006, .030), vec3f(.020, .010, .060), d.y * .5 + .5); let hueco = smoothstep(.36, .60, nube(p * 1.9 + .13)); let honda = smoothstep(.38, .62, nube(d * .33 + .7));
  c += vec3f(.17, .040, .42) * lila * 1.15 * hueco + vec3f(.85, .075, .42) * rosa * rosa * 1.0 * hueco + vec3f(.015, .24, .40) * agua * agua * .95 * hueco + vec3f(1.5, .48, .10) * oro * oro * 1.35;
  c *= mix(.12, .85, honda); let fil = pow(1. - abs(k * 2. - 1.), 9.); c += (vec3f(.9, .35, .9) * rosa + vec3f(.25, .55, 1.) * agua + vec3f(.40, .2, .9) * lila) * fil * .5 * honda;      // filamentos encendidos
  c += vec3f(1.5, .55, .22) * pow(max(dot(d, normalize(vec3f(.50, .62, .60))), 0.), 22.) * 1.6 + vec3f(1., .5, .3) * pow(max(dot(d, normalize(vec3f(.50, .62, .60))), 0.), 5.) * .10;      // el sol del túnel, detrás de las nubes
  c += galaxia(d, vec3f(-.35, .32, 1.), .30, 3.1, vec3f(1.7, 1.05, .5), vec3f(.75, .20, .85)); c += galaxia(d, vec3f(1., .38, .25), .24, -2.7, vec3f(1.5, .9, .6), vec3f(.10, .55, .95)); c += galaxia(d, vec3f(-1., .15, .25), .34, 2.8, vec3f(1.8, .7, .35), vec3f(1., .22, .32));
  c += galaxia(d, vec3f(.25, -.35, 1.), .20, 3., vec3f(1.2, 1.1, .9), vec3f(.35, .30, 1.)); c += galaxia(d, vec3f(.1, .45, -1.), .36, -3., vec3f(1.6, 1., .5), vec3f(.35, .35, 1.)); c += galaxia(d, vec3f(.5, .95, .3), .26, 2.6, vec3f(1.4, .8, .8), vec3f(.8, .2, .75));
  textureStore(sale, g.xy, vec4f(max(c, vec3f(0.)), 1.));
}`;

const FONDO = COMUN_TUNEL + /* wgsl */`
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
fn estrellas(d: vec3f, n: f32, cuantas: f32) -> vec3f {
  let a = abs(d); var q: vec2f; var c = 0.; if (a.x > a.y && a.x > a.z) { q = d.yz / a.x; c = sign(d.x); } else if (a.y > a.z) { q = d.xz / a.y; c = 2. * sign(d.y); } else { q = d.xy / a.z; c = 3. * sign(d.z); }
  let g = floor(q * n); let r = azar(u32(i32(g.x) + 4096) * 8192u + u32(i32(g.y) + 4096) + u32(c + 4.) * 77777777u); if (r.w > cuantas) { return vec3f(0.); }
  let px = M.r.w * 2. / M.tam.x * n; let l = length(q * n - g - .2 - r.xy * .6); let ra = max(.035 + .05 * r.z * r.z, px * .75); let br = pow(r.z, 5.) * 16. + .5; return mix(vec3f(1., .72, .48), vec3f(.62, .78, 1.), r.x) * br * exp(-l * l / (ra * ra)) * min(1., pow(.05 / ra, 1.5)) * (.8 + .2 * sin(M.t.x * (2. + r.y * 4.) + r.x * 40.));
}
@fragment fn fs(v: V) -> Sale {
  let q = (v.s.xy - M.jit.xy) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); let ray = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; let d = normalize(ray); var c = cielo(d, 0.);
  c *= .86 + .3 * ruidoS(d * 2.3).b; c += (estrellas(d, 46., .30) + estrellas(d.zxy, 105., .35) * .55) * (1. - sat(lum(c) * 1.2) * .7);
  return Sale(vec4f(c, 1.), vec4f(vel(M.cam.xyz + d * 2500., M.camP.xyz + d * 2500.), 0., 1.));
}`;

export async function creaCielo(k) {
  // a trozos: de una vez, una gráfica floja se cree colgada
  const w = k.ajustes.cielo ?? 4096, h = w / 2, n = Math.log2(w) + 1, U = GPUTextureUsage, t = k.tex(w, h, k.HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT | U.COPY_DST, { niveles: n }), T = 512, paso = k.tex(T, T, k.HDR, U.STORAGE_BINDING | U.COPY_SRC), sR = k.sRep;
  const p = await k.G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(PANORAMA, 'nebulosa') } });
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) {
    const u = k.bufer(new Float32Array([x, y, w, h]), GPUBufferUsage.UNIFORM), e = k.G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, k.grupo(p.getBindGroupLayout(0), [paso, k.tRui, sR, u])); q.dispatchWorkgroups(T / 8, T / 8); q.end();
    e.copyTextureToTexture({ texture: paso }, { texture: t, origin: [x, y] }, [Math.min(T, w - x), Math.min(T, h - y)]); k.G.queue.submit([e.finish()]);
  }
  k.niveles(t, k.HDR, n); k.pon('cielo', t);
  const pF = await k.pinta(FONDO, k.capa(k.L0), { n: 'espacio' , pro: 'mira' });
  return { nombre: 'cielo', opaco(q) { q.setPipeline(pF); q.draw(3); } };
}
