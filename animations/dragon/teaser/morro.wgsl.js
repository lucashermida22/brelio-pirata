// El morro que gotea, al amanecer. El fondo y toda la luz salen de una foto real de 360 grados (assets/amanecer.bin), que está en el cielo de la zona; el disco del sol lo pone el motor.
import { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';

export const AMANECER = /* wgsl */`
const LUZ = array<vec3f, 9>(vec3f(1.3101, 1.4215, 1.7221), vec3f(0.2456, 0.3617, 0.6501), vec3f(0.1890, 0.1623, 0.0951), vec3f(0.5526, 0.5535, 0.4599), vec3f(0.1182, 0.1172, 0.1041), vec3f(0.0445, 0.0415, 0.0311), vec3f(-0.0937, -0.0876, -0.0709), vec3f(0.1097, 0.1108, 0.0974), vec3f(0.2627, 0.2619, 0.2259));      // luz difusa de la foto (tools/amanecer.py)
const BALANCE = vec3f(1.16, 1., .80);      // la foto trae el cielo muy azul: balance de blancos de atardecer
fn foto(d: vec3f, b: f32) -> vec3f { return cielo(d, log2(max(b * 390., 1.))) * BALANCE; }
fn neblina(c: vec3f, d: vec3f) -> vec3f { let q = normalize(vec3f(d.x, .05, d.z)); let mu = sat(dot(d, M.sol.xyz)); return mix(c, foto(q, .10) * .55 + vec3f(.8, .48, .22) * pow(mu, 60.), .34 * exp(-pow(max(abs(d.y + .02), 0.) / .11, 1.4))); }      // aire húmedo pegado al horizonte
fn alrededor(d: vec3f, b: f32) -> vec3f { return neblina(foto(d, b), d); }
fn ambiente(p: vec3f, N: vec3f) -> vec3f { let n = N; return max(LUZ[0] * .282095 + LUZ[1] * .488603 * n.y + LUZ[2] * .488603 * n.z + LUZ[3] * .488603 * n.x + LUZ[4] * 1.092548 * n.x * n.y + LUZ[5] * 1.092548 * n.y * n.z + LUZ[6] * .315392 * (3. * n.z * n.z - 1.) + LUZ[7] * 1.092548 * n.x * n.z + LUZ[8] * .546274 * (n.x * n.x - n.y * n.y), vec3f(.01)) * BALANCE; }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return alrededor(d, .01 + rug * rug * 1.3); }
fn telon(d: vec3f, uv: vec2f) -> vec3f {      // desenfocado como lo haría el objetivo: un disco, no una campana
  let X = normalize(cross(vec3f(0., 1., 0.), d)); let Y = cross(d, X); let g = grano(uv * M.tam.xy) * 6.283; var c = vec3f(0.); const R = .013;
  for (var i = 0; i < 48; i++) { let a = f32(i) * 2.39996 + g; let r = R * sqrt((f32(i) + .5) / 48.); c += foto(normalize(d + X * cos(a) * r + Y * sin(a) * r), .003); }
  c = neblina(c / 48., d); let s = acos(clamp(dot(d, M.sol.xyz), -1., 1.)); c += vec3f(46., 30., 16.) * smoothstep(R + .004, R - .003, s) + vec3f(1.5, .80, .34) * exp(-s * 12.);
  // agua pulverizada, muy cerca o muy lejos del foco
  for (var i = 0u; i < 70u; i++) { let r = azar(i + 11u); let q = azar(i + 911u); let lej = q.x * q.x; let y = fract(r.y + M.t.x * (.05 + .25 * lej)); let l = length((uv - vec2f(r.x * 1.1 - .05 + .01 * sin(M.t.x + r.z * 9.), y * 1.2 - .1)) * vec2f(M.tam.x / M.tam.y, 1.)); let R1 = .003 + .020 * lej; let k = smoothstep(R1, R1 * .82, l); if (k > 0.) { c += vec3f(1., .72, .42) * k * (.8 + .35 * smoothstep(R1 * .6, R1, l)) * r.w * r.w * (.10 + 1.6 * exp(-s * 5.)) * mix(1.6, .35, lej) * (.7 + .3 * sin(M.t.x * (4. + 9. * r.x) + r.z * 40.)); } }
  return c;
}
`;

// Piel de primer plano: grietas, polvo en lo alto de las escamas, barro en los surcos y agua a rodales. Con una sola rugosidad parece plástico.
export const PIEL = /* wgsl */`
fn detalla(o: vec3f, p: vec3f, c: ptr<function, vec3f>, N: ptr<function, vec3f>, rug: ptr<function, f32>, oc: ptr<function, f32>) {
  let a = textureSampleLevel(tRui, sRep, o * .55, 0.); let b = textureSample(tRui, sRep, o * 2.7); let f = textureSample(tRui, sRep, o * 8.3 + .31); let m = textureSample(tRui, sRep, o * 21. + .7);
  let surco = 1. - smoothstep(.35, .95, *oc); let moj = smoothstep(.50, .60, a.b + .10 * (b.b - .5) - .10 * smoothstep(-.1, .9, (*N).y) + .02);
  let h = (f.a * .55 + m.a * .30 + b.a * .5) * (1. - .6 * moj) * .0055; let dx = dpdx(h); let dy = dpdy(h); let r1 = cross(dpdy(p), *N); let r2 = cross(*N, dpdx(p)); let det = dot(dpdx(p), r1); let g = (dx * r1 + dy * r2) * sign(det); let lg = length(g); *N = normalize(*N * abs(det) - g * min(1., .7 * abs(det) / max(lg, 1e-9)));
  let polvo = smoothstep(.34, .58, b.b + .25 * (f.b - .5)) * (1. - surco) * (1. - moj);
  *c *= .62 + .75 * f.b * (.6 + .8 * a.b); *c = mix(*c, vec3f(.150, .122, .088) * (.55 + .9 * m.b), polvo * .62); *c = mix(*c, vec3f(.030, .022, .015), surco * .75); *c *= mix(1., .55, moj);
  *rug = mix(clamp(.60 + (f.b - .5) * .7 + polvo * .18, .52, .95), .20 + .16 * f.b, moj * (1. - .5 * surco)); *oc *= mix(1., .55 + .45 * f.a, .5);
}
`;

// Gotas de verdad: el rayo entra en el agua, rebota dentro las veces que haga falta y sale hacia la foto o hacia el dragón, un color cada vez porque el agua no los dobla igual.
// G[i]: a = centro y tamaño; b = ovalada, forma (de 0, gota, a 1, cubo), giro, puntiaguda; c = azar, avance. Las tres últimas son el bulto del dragón: extremos (a, b) y grosor.
export const GOTAS = PINTADO + /* wgsl */`
struct Go { a: vec4f, b: vec4f, c: vec4f }; @group(2) @binding(0) var<storage, read> G: array<Go>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) i: u32 };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let g = G[k]; let p = g.a.xyz + (normalize(M.r.xyz) * q.x + normalize(M.u.xyz) * q.y) * g.a.w * 1.7; return V(M.vp * vec4f(p, 1.), p, k); }
fn rot(p: vec3f, g: f32) -> vec3f { let c = cos(g); let s = sin(g); let q = vec3f(c * p.x + s * p.z, p.y, c * p.z - s * p.x); let c2 = cos(g * .7 + .5); let s2 = sin(g * .7 + .5); return vec3f(q.x, c2 * q.y - s2 * q.z, s2 * q.y + c2 * q.z); }
fn sdf(p: vec3f, g: Go) -> f32 {
  let k = g.b.y; var cubo = 0.; if (k > .001) { let r = rot(p, g.b.z); let t = g.b.z * 5.; let q = abs(r) - (.60 + .035 * vec3f(sin(t), sin(t + 2.1), sin(t + 4.2))); cubo = length(max(q, vec3f(0.))) + min(max(q.x, max(q.y, q.z)), 0.) - .17 - .010 * (sin(r.x * 5. + t) + sin(r.y * 6. - t * 1.3) + sin(r.z * 5.5 + t * .8)); if (abs(k - 1.) < .001) { return cubo; } }      // un cubo de agua: cantos redondos y las caras que tiemblan
  let r = length(p); let c = p.y / max(r, .001); let e = g.c.x; let gota = (r - 1. - g.b.x * (1.5 * c * c - .5) - g.b.w * (2.5 * c * c * c - 1.5 * c) - .012 * sin(p.x * 4. + e * 7.) * sin(p.y * 5. + e * 3.)) * .72; return mix(gota, cubo, k) * select(1., .85, k > 1.);
}
fn norm(p: vec3f, g: Go) -> vec3f { let e = vec2f(.004, -.004); return normalize(e.xyy * sdf(p + e.xyy, g) + e.yyx * sdf(p + e.yyx, g) + e.yxy * sdf(p + e.yxy, g) + e.xxx * sdf(p + e.xxx, g)); }
fn bulto(o: vec3f, d: vec3f) -> f32 {      // cuánto tapa el dragón mirando desde o hacia d
  var k = 0.; let n = arrayLength(&G); for (var i = n - 3u; i < n; i++) { let A = G[i].a.xyz; let w = G[i].b.xyz - A; let q = o - A; let b = dot(d, w); let e = dot(w, w); let f = dot(w, q); let c = dot(d, q); let m = max(e - b * b, 1e-5); let u = clamp((b * f - c * e) / m, 0., 60.); let s = clamp((b * u + f) / e, 0., 1.); let u2 = max(dot(A + w * s - o, d), 0.); let l = length(o + d * u2 - A - w * s); k = max(k, smoothstep(G[i].a.w * 1.05, G[i].a.w * .92, l) * step(.02, u2)); } return k;
}
fn fuera(o: vec3f, d: vec3f) -> vec3f { let k = bulto(o, d); let s = dot(d, M.sol.xyz); return mix(alrededor(d, .004) + vec3f(260., 165., 84.) * smoothstep(.99955, .99990, s), ambiente(o, -d) * vec3f(.050, .046, .034), k); }
fn sale1(D: vec3f, N: vec3f, n: f32) -> f32 { let c = sat(dot(-D, N)); let k = 1. - (1. - c * c) / (n * n); let t = sqrt(max(k, 0.)); let a = (c - n * t) / (c + n * t); let b = (n * c - t) / (n * c + t); return .5 * (a * a + b * b); }
fn dentro(p0: vec3f, D: vec3f, N0: vec3f, n: f32, g: Go) -> vec3f {
  var p = p0; var d = refract(D, N0, 1. / n); var q = 1.; var c = vec3f(0.);
  for (var k = 0; k < 5; k++) {
    var s = .04; for (var i = 0; i < 26; i++) { let h = -sdf(p + d * s, g); if (h < .0015) { break; } s += h * 1.15; } p += d * s; let N = -norm(p, g); let o = g.a.xyz + p * g.a.w; let r = refract(d, N, n);
    if (dot(r, r) > .1) { let f = sale1(-r, -N, n); c += q * (1. - f) * fuera(o, r); q *= f; } if (q < .02) { break; } d = reflect(d, N); }
  return c + q * alrededor(d, .3);
}
@fragment fn fs(v: V) -> Sale {
  let g = G[v.i]; let D = normalize(v.p - M.cam.xyz); let ro = (M.cam.xyz - g.a.xyz) / g.a.w; let zc = dot(-ro, D); var t = max(zc - 2., 0.); var ok = false;
  for (var i = 0; i < 48; i++) { let d = sdf(ro + D * t, g); if (d < .0015) { ok = true; break; } t += d; if (t > zc + 2.) { break; } } if (!ok) { discard; }
  let p = ro + D * t; let w = g.a.xyz + p * g.a.w; let z = dot(w - M.cam.xyz, M.f.xyz); if (zEscena(v.s.xy) < z) { discard; } let N = norm(p, g);
  let c = vec3f(dentro(p, D, N, 1.331, g).r, dentro(p, D, N, 1.334, g).g, dentro(p, D, N, 1.341, g).b); let F = sale1(D, N, 1.334); let R = reflect(D, N);
  return Sale(vec4f(min(c * (1. - F) + fuera(w, R) * F, vec3f(120.)), 1.), vec4f(vel(w, w - vec3f(0., g.c.y, 0.)), 1., 1.));
}`;
