// Lo común del motor y, encima, lo que comparten los sombreadores de la cascada.
import { COMUN as BASE } from '../../../motor/webgpu/comun.wgsl.js';

export const CASCADA = /* wgsl */`
// Caída del agua: con rozamiento, tarda t(d) segundos en bajar d metros.
const VT = 34.; const G = 9.81;
fn tCae(d: f32) -> f32 { let e = exp(max(d, 0.) * G / (VT * VT)); return VT / G * log(e + sqrt(max(e * e - 1., 0.))); }
fn vCae(d: f32) -> f32 { return VT * sqrt(1. - exp(-2. * max(d, 0.) * G / (VT * VT))); }
struct Caida { p: vec4f, d: vec4f };       // labio (xyz) y ancho; dirección (xz), alto, despegue
const CAIDAS = array<Caida, 5>(
  Caida(vec4f(-18., 182., -430., 26.), vec4f(.04994, .99875, 182., 1.0)),
  Caida(vec4f(-172., 128., -262., 9.), vec4f(.91707, .39873, 128., 1.2)),
  Caida(vec4f(-196., 96., -150., 4.), vec4f(.9798, .19996, 96., 1.3)),
  Caida(vec4f(168., 146., -322., 11.), vec4f(-.85573, .51742, 146., 1.2)),
  Caida(vec4f(206., 104., -196., 4.5), vec4f(-.98355, .18065, 104., 1.3)));
fn huecoEn(ta: f32) -> f32 { let x = clamp(ta * 100., 0., f32(arrayLength(&datosZona)) - 2.); let i = u32(x); return mix(datosZona[i], datosZona[i + 1u], fract(x)); }
`;
export const COMUN = BASE + CASCADA;

// cielo.webp y sierra.webp (tools/cielo.py) juntos en una panorámica: de aquí salen los reflejos y la luz del aire
export const CIELO = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
@group(0) @binding(1) var foto: texture_2d<f32>;
@group(0) @binding(2) var monte: texture_2d<f32>;
@group(0) @binding(3) var s: sampler;
@group(0) @binding(4) var<uniform> sol: vec4f;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265;
  let d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let mu = clamp(dot(d, sol.xyz), 0., 1.); let q = textureSampleLevel(foto, s, vec2f(uv.x, clamp(uv.y * 2., .001, .998)), 0.).rgb;
  var c = q * q * 6. + vec3f(5., 3.6, 2.2) * pow(mu, 60.) + vec3f(60., 44., 28.) * pow(mu, 1400.);
  let m = vec2f(fract((degrees(a) - 105.) / 360.) * 2.25, (21. - (90. - degrees(b))) / 25.); if (all(m > vec2f(0.)) && all(m < vec2f(1.))) { let r = textureSampleLevel(monte, s, m, 0.); c = mix(c, r.rgb * r.rgb * 4., r.a); }
  if (d.y < 0.) { c = mix(c, vec3f(.16, .19, .2), clamp(-d.y * 12. - .4, 0., 1.)); }
  textureStore(sale, g.xy, vec4f(c, 1.));
}`;

export const SOMBRA0 = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<u32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(q * 2. - 1., 0., 1.); }
@fragment fn fs(@builtin(position) p: vec4f) -> @builtin(frag_depth) f32 { let q = (ORIGEN + vec2f(p.x, ANCHO - p.y) / ANCHO * TROZO) * f32(textureDimensions(t).x); return f32(textureLoad(t, vec2i(q), 0).r) / 65535. - ATRAS; }`;
