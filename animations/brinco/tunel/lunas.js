// Pieza: los amigos, de lunas. La foto va plana y tal cual, sin luz ni retoque; lo que brilla es el borde.
import { forma, sitio } from './forma.js';

export const RADIO_LUNA = 5.2;
const LUNA = /* wgsl */`
@group(1) @binding(0) var<uniform> Lu: array<vec4f, 8>; @group(1) @binding(1) var tF: texture_2d_array<f32>;
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f, @location(1) p: vec3f, @location(2) @interpolate(flat) i: u32, @location(3) m: vec2f };
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let l = Lu[i]; let q = vec2f(f32(k & 1u), f32(k >> 1u)) * 2. - 1.; let F = normalize(l.xyz - M.cam.xyz); let R = normalize(cross(F, M.u.xyz)); let U = cross(R, F); let an = sin(M.t.x * .8 + f32(i) * 2.) * .06; let g = vec2f(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an)) * 1.12;
  var v: V; v.q = q * 1.12; v.p = l.xyz + (R * g.x + U * g.y) * l.w; v.i = i; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, v.p); return v;
}
@fragment fn fs(v: V) -> Sale {
  let l = length(v.q); let w = fwidth(l); if (l > 1.09) { discard; } let u = clamp(v.q * vec2f(.5, -.5) + .5, vec2f(0.), vec2f(1.)); let foto = textureSampleBias(tF, sFij, u, i32(v.i), M.jit.z).rgb; let z = dot(v.p - M.cam.xyz, M.f.xyz);
  // cordón de lana dorada y encendido alrededor
  let a = atan2(v.q.y, v.q.x); let r = (l - 1.03) / .055; let h = sqrt(max(1. - r * r, 0.)); let ca = abs(fract(a * 14. + r * .5) - .5) * 2.; let oro = vec3f(2.6, 1.35, .42) * (.25 + .75 * h * smoothstep(0., .5, ca)) * (1. + .25 * sin(M.t.x * 2. + a * 3.));
  let c = mix(foto, oro, smoothstep(.985 - w, .985 + w, l)); return Sale(vec4f(c, 1.), vec4f(v.m, 2., 1.));
}`;
// El revelado del motor cambia los colores. Aquí se busca, para cada color de la foto, la luz que después de revelar da ese mismo color. Mismas cuentas que agx() en motor/webgpu/acabado.wgsl.js.
const agx = ([r, g, b]) => {
  const c = [0.842479062 * r + 0.0784336 * g + 0.079223745 * b, 0.042328242 * r + 0.878468636 * g + 0.079166127 * b, 0.042375655 * r + 0.0784336 * g + 0.879142974 * b], y = c.map((q) => { const x = Math.min(1, Math.max(0, (Math.log2(Math.max(q, 1e-9)) + 12.47393) / 16.5)), x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; });
  const l = 0.2126 * y[0] + 0.7152 * y[1] + 0.0722 * y[2], z = y.map((q, i) => l + (Math.max(0, q * [1.02, 1, 0.985][i]) ** 1.3 - l) * 1.28);
  return [1.196879005 * z[0] - 0.098020881 * z[1] - 0.099029744 * z[2], -0.052896852 * z[0] + 1.15190313 * z[1] - 0.098961177 * z[2], -0.052971636 * z[0] - 0.09804345 * z[1] + 1.151073673 * z[2]];
};
function alReves(datos, expo) {
  const o = new Float32Array(datos.length), visto = new Map();
  for (let i = 0; i < datos.length; i += 4) {
    const k = (datos[i] >> 2 << 12) | (datos[i + 1] >> 2 << 6) | (datos[i + 2] >> 2); let c = visto.get(k);
    if (!c) { const m = [datos[i], datos[i + 1], datos[i + 2]].map((x) => Math.min(0.96, Math.max(0.012, x / 255))); c = m.map((x) => x ** 2.2); for (let j = 0; j < 14; j++) { const s = agx(c); c = c.map((x, e) => Math.min(9, Math.max(1e-4, x * (m[e] / Math.max(s[e], 0.004)) ** 1.35))); } visto.set(k, c); }
    for (let e = 0; e < 3; e++) o[i + e] = c[e] / expo; o[i + 3] = 1;
  } return o;
}
const mitad = new Float32Array(1), bits = new Uint32Array(mitad.buffer), aMedia = (x) => { mitad[0] = Math.min(65000, Math.max(6.2e-5, x)); return ((bits[0] >> 13) - 0x1c000) & 0x7fff; };

export async function creaLunas(k, expo) {
  const U = GPUTextureUsage, N = 512, niveles = 10, t = k.tex(N, N, k.HDR, U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT, { capas: forma.lunas.length, niveles }), D = new Float32Array(32);
  await Promise.all(forma.lunas.map(async (l, i) => {
    D.set([...sitio(l.d, l.lado, l.alto), RADIO_LUNA], i * 4); const im = await k.foto(new URL(`/media/jugadores/${l.cual}.jpg`, location.href).href), c = new OffscreenCanvas(N, N), x = c.getContext('2d', { willReadFrequently: true }), s = Math.min(im.width, im.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, (im.width - s) / 2, 0, s, s, 0, 0, N, N); im.close();
    k.G.queue.writeTexture({ texture: t, origin: [0, 0, i] }, Uint16Array.from(alReves(x.getImageData(0, 0, N, N).data, expo), aMedia), { bytesPerRow: N * 8 }, [N, N]);
  }));
  k.niveles(t, k.HDR, niveles, forma.lunas.length); const L = k.forma('b a', 3), g = k.grupo(L, [k.bufer(D, GPUBufferUsage.UNIFORM), t]), p = await k.pinta(LUNA, k.capa(k.L0, L), { n: 'lunas', tira: true, pro: true });
  return { nombre: 'lunas', opaco(q) { q.setPipeline(p); q.setBindGroup(1, g); q.draw(4, forma.lunas.length); } };
}
