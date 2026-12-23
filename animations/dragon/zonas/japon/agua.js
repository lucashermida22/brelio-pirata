// El agua de la poza: refleja el cielo, las casas y al dragón (marcha en pantalla), deja ver el fondo y se rompe en ondas cuando el dragón entra.
import { PINTADO } from '../../motor/escena.wgsl.js';

const AGUA = (x, z, r, y, golpe) => /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let k = i / 3u; let j = i % 3u; let a = (f32(k) + f32(j == 2u)) / 64. * 6.2831853; let p = vec3f(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) + vec3f(cos(a), 0., sin(a)) * ${r.toFixed(2)} * f32(j > 0u); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let ze = zEscena(v.s.xy); if (ze < z || z < .1) { discard; }
  let uv = v.s.xy * M.tam.zw; let V0 = normalize(M.cam.xyz - v.p); let T = M.t.y; let g = grano(v.s.xy); let q = v.p.xz - vec2f(${x.toFixed(2)}, ${z.toFixed(2)}); let rp = length(q); let di = q / max(rp, .01);
  // rizos de brisa y, desde el golpe, anillos que corren hacia el borde
  let a = textureSampleLevel(tOla, sRep, v.p.xz / 9.1 + vec2f(.013, .02) * T, 0.).xy; let b = textureSampleLevel(tOla, sRep, v.p.zx / 3.3 - vec2f(.03, .021) * T, 0.).xy; var gr = a * .045 + b.yx * .03;
  let h = M.t.x - ${golpe.toFixed(2)}; let on = step(0., h) * smoothstep(h * 13. + .4, h * 13. - 1.6, rp) * exp(-max(h, 0.) * .8); gr += di * cos(rp * 3.4 - h * 21.) * .55 * on + (a - b) * .5 * on;
  let N = normalize(vec3f(-gr.x, 1., -gr.y)); let fr = .02 + .98 * pow(1. - sat(dot(N, V0)), 5.);
  let duv = N.xz * vec2f(.06, -.06); let zr = zEscena(clamp((uv + duv) / M.tam.zw, vec2f(0.), M.tam.xy - 1.)); let k = select(vec2f(0.), duv, zr > z); let esp = max(select(ze - z, zr - z, zr > z), 0.);
  let lu = aire(v.p + vec3f(0., .6, 0.)); let ab = exp(-esp * vec3f(.62, .30, .26)); let den = vec3f(.018, .046, .050) * (deCielo(vec3f(0., 1., 0.)) * lu.x + SUELTA * lu.y * .5); var L = textureSampleLevel(tCol, sFij, uv + k, 0.).rgb * ab + den * (1. - ab);
  let R0 = reflect(-V0, N); let R = normalize(vec3f(R0.x, abs(R0.y) + .02, R0.z)); let le = aire(v.p + R * 14.); var re = mix(horaAzul(R), SUELTA * le.y * .16 + deCielo(R) * .05, max((1. - sat(le.x * 1.4)) * .8, (1. - smoothstep(.22, .5, R.y)) * smoothstep(.1, -.35, R.z)));      // hacia el pueblo, lo bajo es ladera y no cielo
  var s = .5 + g;
  for (var i = 0; i < 30; i++) { let w = v.p + R * s; let c4 = M.vpN * vec4f(w, 1.); if (c4.w < .1) { break; } let e = c4.xy / c4.w; if (any(abs(e) > vec2f(1.))) { break; } let u2 = e * vec2f(.5, -.5) + .5; let zz = lejos(textureLoad(tPro, vec2i(u2 * M.tam.xy), 0)); if (zz < c4.w && zz > c4.w - s * .3 - 1.) { let bo = smoothstep(1., .85, max(abs(e.x), abs(e.y))); re = mix(re, textureSampleLevel(tCol, sFij, u2, 0.).rgb, bo); break; } s *= 1.2; }
  L = mix(L, re, fr);
  let es = textureSampleLevel(tRui, sRep, vec3f(q / 5.3 - di * T * .1, T * .08), 0.); let esp2 = sat((on * 1.5 + (es.a - .5) * 2.4 - .55) * 1.6) * step(0., h); L = mix(L, vec3f(.75) * (deCielo(vec3f(0., 1., 0.)) * lu.x + SUELTA * lu.y), esp2 * .9);
  return Sale(vec4f(conBruma(L, uv, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

/** poza: { x, z, r, y } en metros; golpe: segundo del plano en que algo grande entra en ella. */
export async function creaPoza(k, { x, z, r, y }, golpe = 1e4) {
  const p = await k.pinta(PINTADO + AGUA(x, z, r, y, golpe), k.capa(k.L0, k.Lpin), { n: 'poza' });
  return { agua(q) { q.setPipeline(p); q.draw(192); } };
}
/** Las gotas que saltan al entrar. */
export const salpica = ({ x, z, y, r }, golpe) => [
  // gotas gordas que saltan en corona y cortina fina que se queda en el aire
  { tipo: 'chispas', donde: 'bola', centro: [x, y + 0.3, z], medio: [r * 0.4, 0.3, r * 0.4], n: 26000, vida: [1.0, 2.0], desde: golpe, dura: 0.7, cae: 9.8, frena: [0.07, 0.07, 0.1], talla: [0.02, 0.085], color: [0.62, 0.74, 0.9], color2: [0.95, 0.9, 0.85], brillo: 0, luz: 1.3, parpadeo: 0, alfa: 1, impulso: 22, revoloteo: [0.3, 3] },
  { tipo: 'chispas', donde: 'bola', centro: [x, y + 0.6, z], medio: [r * 0.5, 0.6, r * 0.5], n: 24000, vida: [1.2, 2.4], desde: golpe + 0.03, dura: 0.8, cae: 3, frena: [1.1, 1.1, 0.6], talla: [0.01, 0.03], color: [0.7, 0.8, 0.95], color2: [0.9, 0.9, 0.9], brillo: 0, luz: 1.1, parpadeo: 0, alfa: 0.8, impulso: 15, revoloteo: [1.5, 3] },
];
