// El ojo del dragón, de cerca. Medidas: el globo tiene radio 1; x a la derecha, y arriba, z hacia la cámara.
//   Piel: una malla con la altura de verdad, que se desliza sobre el globo al cerrar. Las escamas salen de la pendiente de cada punto; las sombras y los rincones, de recorrer la altura ya deformada.
//   Ojo: la córnea se calcula, el rayo se dobla al entrar y busca el iris, que tiene relieve.
const MALLA = [900, 533];
export const VERTICES = MALLA[0] * 2 + 2, FILAS = MALLA[1];
export const FORMA = /* wgsl */`
struct Ojo { a: vec4f, b: vec4f, chispa: vec4f, luz: vec4f, dis: vec4f, sh: array<vec4f, 9> };      // cierre ahora y antes, y desvío del iris; ambiente, luz fría, chispa a la vista, lente; sitio de la chispa y su fuerza; color de la chispa
@group(1) @binding(0) var<uniform> O: Ojo; @group(1) @binding(1) var tZ: texture_2d<f32>; @group(1) @binding(2) var tBase: texture_2d<f32>;
const CAJA = vec4f(-2.7, 1.6, 5.4, 3.2);
fn uvDe(p: vec2f) -> vec2f { return vec2f(p.x - CAJA.x, CAJA.y - p.y) / CAJA.zw; }
fn bordes(x: f32) -> vec2f {      // párpado de arriba y de abajo
  let t = clamp((x + 1.) / 1.96, 0., 1.); let e = mix(-.16, .07, t) - .03 * sin(t * PI); if (t <= 0. || t >= 1.) { return vec2f(e); }
  return vec2f(e + .66 * pow(max(sin(PI * pow(t, .9)), 0.), .72), e - .5 * pow(max(sin(PI * pow(t, 1.08)), 0.), .8));
}
fn cae(t: f32) -> f32 { let k = sat(t); return (1. - k) * (1. - k) * (1. + 2. * k); }
fn baja(x: f32, y: f32, c: f32) -> f32 { let b = bordes(x); let m = b.y + .22 * (b.x - b.y); if (y > m) { return y - (b.x - m) * c * cae((y - b.x) / 1.35); } return y + (m - b.y) * c * cae((b.y - y) / .7); }
// adónde va un punto de la piel: su altura nueva y cuánto sube respecto a la suya
fn mueve(q: vec2f, c: f32) -> vec2f {
  let y = baja(q.x, q.y, c); let b = textureSampleLevel(tBase, sFij, uvDe(q), 0.).rg; let d = max(b.g, 0.) / .9;
  return vec2f(y, textureSampleLevel(tBase, sFij, uvDe(vec2f(q.x, y)), 0.).r - b.r + c * (.04 + .1 * pow(sat(1. - (q.x * q.x + y * y) / .72), 1.2)) * exp(-d * d));
}
fn punto(i: u32, fila: u32) -> vec2f { return vec2f(CAJA.x + CAJA.z * f32(i >> 1u) / ${MALLA[0]}., CAJA.y - CAJA.w * f32(fila + (i & 1u)) / ${MALLA[1]}.); }
fn globo(r2: f32) -> f32 { let k = max(1. - r2 / .64, 0.); return sqrt(max(1. - r2, .02)) + .085 * k * sqrt(k); }
`;
// La altura de la piel tal como está ahora, vista de frente: r, solo piel; g, con el globo
export const ALTURA = FORMA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) z: f32, @location(1) d: f32, @location(2) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) f: u32) -> V { let q = punto(i, f); let m = mueve(q, O.a.x); let z = textureSampleLevel(tZ, sFij, uvDe(q), 0.).r + m.y; let u = uvDe(vec2f(q.x, m.x)); return V(vec4f(u * vec2f(2., -2.) + vec2f(-1., 1.), (z + 6.) / 10., 1.), z, textureSampleLevel(tBase, sFij, uvDe(q), 0.).g, q); }
@fragment fn fs(v: V) -> @location(0) vec4f { if (v.d < -.1) { discard; } return vec4f(v.z, max(v.z, globo(dot(v.q, v.q))), 0., 1.); }
@vertex fn vsG(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * vec2f(2., -2.) + vec2f(-1., 1.), .0001, 1.), 0., 0., q * CAJA.zw * vec2f(1., -1.) + CAJA.xy); }
@fragment fn fsG(v: V) -> @location(0) vec4f { let r = dot(v.q, v.q); return vec4f(-3., select(-3., globo(r), r < 1.), 0., 1.); }`;

export const OJO = FORMA + /* wgsl */`
@group(2) @binding(0) var tPiel: texture_2d<f32>; @group(2) @binding(1) var tRel: texture_2d<f32>; @group(2) @binding(2) var tAlt: texture_2d<f32>; @group(2) @binding(3) var tIris: texture_2d<f32>; @group(2) @binding(4) var tIRel: texture_2d<f32>; @group(2) @binding(5) var<storage, read> abierta: array<f32>;
const FRIA = vec3f(3.5, 7., 3.2); const FRIA_R = .575; const FRIO = vec3f(.55, .78, 1.); const TINTE = vec3f(.5, .78, 1.15);
fn pend(t: vec2f) -> vec2f { let q = t * 2. - 1.; return q / max(1. - abs(q), vec2f(.004)); }
fn alto(p: vec2f) -> f32 { return textureSampleLevel(tAlt, sFij, uvDe(p), 0.).r; }
fn mate(n: vec3f) -> vec3f {
  return max(O.sh[0].rgb * .282095 + O.sh[1].rgb * .488603 * n.y + O.sh[2].rgb * .488603 * n.z + O.sh[3].rgb * .488603 * n.x + O.sh[4].rgb * 1.092548 * n.x * n.y + O.sh[5].rgb * 1.092548 * n.y * n.z + O.sh[6].rgb * .315392 * (3. * n.z * n.z - 1.) + O.sh[7].rgb * 1.092548 * n.x * n.z + O.sh[8].rgb * .546274 * (n.x * n.x - n.y * n.y), vec3f(0.)) * TINTE * O.b.x;
}
fn nivelDe(r: f32) -> f32 {      // las asperezas que lleva cada nivel de la foto 360 (hornea.py)
  if (r < .14) { return r / .07; } if (r < .28) { return 2. + (r - .14) / .14; } if (r < .45) { return 3. + (r - .28) / .17; } if (r < .7) { return 4. + (r - .45) / .25; } return min(5. + (r - .7) / .3, 6.);
}
fn fuera(d: vec3f, r: f32) -> vec3f { return cielo(d, nivelDe(r)) * TINTE * O.b.x; }
// cuánta luz llega desde l: se anda por encima de la piel y se mira por cuánto libra. ancho, lo que abre la penumbra
fn libre(p: vec3f, l: vec3f, tope: f32, ancho: f32, g: f32) -> f32 {
  let sube = max(l.z, .02); let fin = min(tope, (1.16 - p.z) / sube); if (fin <= 0.) { return 1.; } var s = 1.; const N = 18.;
  for (var i = 0.; i < N; i += 1.) { let k = (i + g) / N; let t = .006 + fin * k * k; let q = p + l * t; s = min(s, .5 + (q.z - alto(q.xy)) / (2. * ancho * t + .006)); if (s <= 0.) { return 0.; } }
  return s * s * (3. - 2. * s);
}
fn rincon(p: vec3f, n: vec3f, g: f32) -> f32 {
  var o = 0.; for (var i = 0; i < 7; i++) { let a = (f32(i) + g) * .897598; let e = vec2f(cos(a), sin(a)); var h = 0.;
    for (var j = 0; j < 4; j++) { let r = .022 * pow(2.6, f32(j) + g * .6); let q = p.xy + e * r; let z = textureSampleLevel(tAlt, sFij, uvDe(q), max(log2(r * 100.), 0.)).g; let v = vec3f(e * r, z - p.z); let l2 = dot(v, v); h = max(h, (dot(v, n) / sqrt(l2) - .06) / (1. + l2 * 1.6)); }
    o += h * (2. - h); }
  return sat(1. - o / 7.);
}
struct Mat { alb: vec3f, r: f32, f0: f32, capa: f32 };
// una luz pequeña: mate con algo de luz por dentro (cada color llega a una distancia), brillo y película de agua
fn alumbra(m: Mat, n: vec3f, nr: vec3f, ng: vec3f, nb: vec3f, v: vec3f, l: vec3f) -> vec3f {
  let w = vec3f(.22, .10, .05); let nl = sat(dot(n, l)); let hondo = saturate((vec3f(dot(nr, l), dot(ng, l), dot(nb, l)) + w) / ((1. + w) * (1. + w)));
  let fc = (.0212 + .9788 * pow(1. - sat(dot(n, v)), 5.)) * m.capa; let d = m.alb * mix(vec3f(nl), hondo, .3 + .25 * m.capa);
  return (d + PI * brillo(n, v, l, m.r, vec3f(m.f0))) * (1. - fc) + PI * brillo(n, v, l, .13, vec3f(.0212)) * m.capa;
}
// ---------- piel ----------
struct VP { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) a: vec3f, @location(2) q: vec2f, @location(3) d: f32, @location(4) j: vec4f };
@vertex fn vsPiel(@builtin(vertex_index) i: u32, @builtin(instance_index) f: u32) -> VP {
  let q = punto(i, f); let z = textureSampleLevel(tZ, sFij, uvDe(q), 0.).r; let m = mueve(q, O.a.x); let e = .01; let p = vec3f(q.x, m.x, z + m.y); var a = p; if (O.a.y != O.a.x) { let b = mueve(q, O.a.y); a = vec3f(q.x, b.x, z + b.y); }
  var j = vec4f(0., 1., 0., 0.); if (O.a.x > 0.) { let dx = mueve(q + vec2f(e, 0.), O.a.x) - mueve(q - vec2f(e, 0.), O.a.x); let dy = mueve(q + vec2f(0., e), O.a.x) - mueve(q - vec2f(0., e), O.a.x); j = vec4f(dx.x, dy.x, dx.y, dy.y) / (2. * e); }
  return VP(M.vp * vec4f(p, 1.), p, a, q, textureSampleLevel(tBase, sFij, uvDe(q), 0.).g, j);
}
fn normalDe(g: vec2f, j: vec4f) -> vec3f { let c = max(j.y, .12); let e = g.y + j.w; return normalize(vec3f(j.x * e - (g.x + j.z) * c, -e, c)); }
@fragment fn fsPiel(v: VP) -> Sale {
  let uv = uvDe(v.q); let dx = dpdx(uv) * M.jit.w; let dy = dpdy(uv) * M.jit.w; if (v.d < -.1) { discard; }
  let c = textureSampleGrad(tPiel, sRep, uv, dx, dy); let rel = textureSampleGrad(tRel, sRep, uv, dx, dy);
  let n = normalDe(pend(rel.xy), v.j); let nr = normalDe(pend(textureSampleLevel(tRel, sRep, uv, 4.4).xy), v.j); let ng = normalDe(pend(textureSampleLevel(tRel, sRep, uv, 3.).xy), v.j); let nb = normalDe(pend(textureSampleLevel(tRel, sRep, uv, 1.8).xy), v.j);
  let V = normalize(M.cam.xyz - v.p); let g = grano(v.s.xy); let nv = max(dot(n, V), .03); let hueco = smoothstep(.12, .62, rel.a);
  let m = Mat(c.rgb, asienta(max(rel.b, .12), dpdx(n), dpdy(n)), .044 * mix(.5, 1., hueco), c.a); let p = v.p + vec3f(0., 0., .004) + nb * .004;
  let ao = rincon(p, nb, g) * mix(.35, 1., hueco); let R = reflect(-V, n);
  // de alrededor: la luz mate, con el rebote entre escamas (Jimenez 2016), y los reflejos que no tapa la propia piel
  let reb = max(vec3f(ao), ((ao * (2.0404 * c.rgb - .3324) - (4.7951 * c.rgb - .6417)) * ao + (2.7552 * c.rgb + .6903)) * ao); var o = mate(normalize(mix(n, nr, .3))) * c.rgb * reb;
  let so = sat(pow(nv + ao, exp2(-16. * m.r - 1.)) - 1. + ao) * mix(.4, 1., hueco); let fc = (.0212 + .9788 * pow(1. - nv, 5.)) * m.capa;
  // el borde mojado: es carne, y solo brilla donde de verdad le llega el cielo
  let humedo = smoothstep(.10, .03, v.d) * smoothstep(.5, .9, c.a); var ve = 1.; if (humedo > 0.) { ve = mix(1., .15 + .85 * libre(p, R, 6., .08, g), humedo); o *= mix(vec3f(1.), vec3f(.72, .44, .28) * ve, humedo); }
  o = o * (1. - fc) + fuera(R, m.r) * entorno(vec3f(m.f0), m.r, nv) * so * (1. - fc) + fuera(R, .1) * fc * so * ve * mix(vec3f(1.), vec3f(.50, .40, .33), humedo);
  if (O.b.y > 0.) { let d = FRIA - v.p; let l = normalize(d); let e = O.b.y / (PI * PI) * sat(dot(l, normalize(FRIA - vec3f(0., 0., .5)))) / dot(d, d); o += FRIO * e * alumbra(m, n, nr, ng, nb, V, l) * libre(p, l, 9., .07, g); }
  if (O.chispa.w > 0.) { let d = O.chispa.xyz - v.p; let r2 = dot(d, d); let l = d / sqrt(r2); o += O.luz.rgb * O.chispa.w / (r2 + .004) * alumbra(m, n, nr, ng, nb, V, l) * libre(p, l, sqrt(r2), .045, g); }
  return Sale(vec4f(o, 1.), vec4f(vel(v.p, v.a), 0., 1.));
}
// ---------- córnea e iris ----------
fn temblor(p: vec2f) -> f32 { var o = 0.; for (var i = 0; i < 9; i++) { let k = f32(i); let a = k * 2.4 + 1.; let f = 5. + 2.4 * k; o += sin((p.x * cos(a) + p.y * sin(a)) * f + k * 1.7) / f; } return o; }
fn borde(p: vec2f) -> f32 { let b = bordes(p.x); let m = b.y + .22 * (b.x - b.y); let c = O.a.x; let d = textureSampleLevel(tBase, sFij, uvDe(p), 0.).g; if (c < .004) { return d; } return max(max(p.y - mix(b.x, m, c), mix(b.y, m, c) - p.y) * .85, d); }
fn cornea(p: vec2f) -> f32 { let m = clamp(1. + borde(p) / .055, 0., 1.6); return globo(dot(p, p)) + .0024 * temblor(p) + .055 * clamp(.5 - 1.6 * p.y, .25, 1.) * pow(m, 2.6); }
struct VC { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vsCor(@builtin(vertex_index) i: u32, @builtin(instance_index) f: u32) -> VC { let q = vec2f(-1.06 + 2.12 * f32(i >> 1u) / 260., .8 - 1.5 * f32(f + (i & 1u)) / 190.); let p = vec3f(q, cornea(q) - .16 * O.a.x * sat(borde(q) / .05)); return VC(M.vp * vec4f(p, 1.), p); }
fn fondoIris(p: vec2f) -> vec2f {      // de un sitio del ojo al mismo hilo del iris con la pupila en reposo
  let x = p.x - O.a.z; let k = min(abs(x) / 1.2 * 255., 254.); let i = u32(k); return vec2f(sign(x) * mix(abierta[i], abierta[i + 1u], fract(k)), p.y - O.a.w);
}
fn altoIris(q: vec2f, n: f32) -> f32 { let r2 = dot(q, q); let h = textureSampleLevel(tIRel, sFij, q * vec2f(.5, -.5) + .5, n).b * .16 - .09; return min(.70 - .10 * (1. - min(r2 / .81, 1.)) + h * .8, sqrt(max(1. - r2, 0.)) - .045); }
fn iris(P: vec3f, q: vec2f, V: vec3f, nivel: f32, g: f32) -> vec3f {
  let u = q * vec2f(.5, -.5) + .5; let c = textureSampleLevel(tIris, sFij, u, nivel); let k = pend(textureSampleLevel(tIRel, sFij, u, nivel).xy); let cu = .247 * q; let n = normalize(vec3f(-(k * 1.3 + cu), 1.)); let nh = normalize(vec3f(-(pend(textureSampleLevel(tIRel, sFij, u, nivel + 2.).xy) * 1.3 + cu), 1.));
  let m = Mat(c.rgb, .42, .02, 0.); let hu = textureSampleLevel(tIRel, sFij, u, nivel).b - textureSampleLevel(tIRel, sFij, u, 4.5).b; let ao = clamp(.62 + hu * 4., .12, 1.);
  let abre = sat(.5 + (P.z + .22 - alto(P.xy + vec2f(0., .30))) * .9); var o = mate(normalize(nh + vec3f(0., .1, .5))) * c.rgb * ao * (.5 + .6 * abre);
  if (O.b.y > 0.) { let d = FRIA - P; let l = normalize(d); o += FRIO * O.b.y / (PI * PI) / dot(d, d) * alumbra(m, n, nh, nh, n, V, l) * libre(P, l, 9., .07, g) * relieve(P, q, l, nivel, g); }
  if (O.chispa.w > 0.) { let d = O.chispa.xyz - P; let r2 = dot(d, d); let l = d / sqrt(r2); o += O.luz.rgb * O.chispa.w / r2 * alumbra(m, n, nh, nh, n, V, l) * libre(P, l, sqrt(r2), .045, g) * relieve(P, q, l, nivel, g); }
  return mix(vec3f(.0004), o * 1.2, smoothstep(.3, .7, c.a));
}
// los hilos del iris se dan sombra entre ellos
fn relieve(P: vec3f, q: vec2f, l: vec3f, nivel: f32, g: f32) -> f32 { var s = 1.; for (var i = 0.; i < 7.; i += 1.) { let t = .004 + .012 * (i + g); let a = q + l.xy * t; s = min(s, 1. + (P.z + l.z * t + .003 - altoIris(a, nivel)) / (.004 + .05 * t)); } return sat(s); }
@fragment fn fsCor(v: VC) -> Sale {
  let b = borde(v.p.xy); if (b > -.012) { discard; } let e = .0022; let q = v.p.xy; let n = normalize(vec3f(cornea(q - vec2f(e, 0.)) - cornea(q + vec2f(e, 0.)), cornea(q - vec2f(0., e)) - cornea(q + vec2f(0., e)), 2. * e));
  let V = normalize(M.cam.xyz - v.p); let nv = max(dot(n, V), .02); let g = grano(v.s.xy); let F = .025 + .975 * pow(1. - nv, 5.); let R = reflect(-V, n);
  // lo que se refleja: el cielo que dejan ver los párpados, la luz fría y la chispa
  let ve = libre(v.p + n * .004, R, 6., .03, g); var o = fuera(R, .03) * ve + mate(-R) * .035 * (1. - ve);
  if (O.b.y > 0.) { let nd = normalize(vec3f(0., 0., .5) - FRIA); let t = dot(FRIA - v.p, nd) / dot(R, nd); let d = length(v.p + R * t - FRIA); if (t > 0.) { o += FRIO * O.b.y / (PI * PI * FRIA_R * FRIA_R) * (1. - smoothstep(FRIA_R - .1, FRIA_R + .1, d)) * ve; } }
  if (O.chispa.w > 0.) { let d = O.chispa.xyz - v.p; let t = dot(d, R); let k = length(d - R * t); if (t > 0.) { o += O.luz.rgb * O.chispa.w * 160. * (1. - smoothstep(.025, .065, k)) * ve; } }
  // lo que hay detrás: el rayo se dobla y busca el iris
  let T = refract(-V, n, 1. / 1.376); let nivel = max(log2(1024. * length(M.cam.xyz - v.p) * 2. * M.r.w * M.tam.z) - .9, 0.); var c = vec3f(.0003); var t0 = max((v.p.z - .80) / -T.z, 0.); let paso = max((v.p.z - min(.5, sqrt(max(1. - dot(v.p.xy, v.p.xy), 0.)) - .16)) / -T.z - t0, 0.) / 15.; var t = t0; var antes = 1.; var hay = false;
  for (var i = 0; i < 17; i++) { let P = v.p + T * t; let q2 = fondoIris(P.xy); let k = P.z - altoIris(q2, nivel + 1.); if (k < 0.) { t -= paso * (-k) / max(antes - k, 1e-4); hay = true; break; } antes = k; t += paso; }
  if (hay) { let P = v.p + T * t; c = iris(P + vec3f(0., 0., .004), fondoIris(P.xy), -T, nivel, g); }
  // la carne del párpado, vista a través de la lágrima
  let M2 = v.p + T * .05; let den = sat((alto(M2.xy) - M2.z) / .03 + .2) * smoothstep(-.07, -.02, b); 
  if (den > 0.) { let l = normalize(O.chispa.xyz - v.p); let rosa = vec3f(.050, .030, .022); let r2 = dot(O.chispa.xyz - v.p, O.chispa.xyz - v.p); c = mix(c, rosa * (mate(n) * .7 + O.luz.rgb * O.chispa.w / r2 * sat(dot(n, l) * .7 + .3) + FRIO * O.b.y / (PI * PI * 72.) * sat(n.y) * .4), den); }
  return Sale(vec4f(c * (1. - F) + min(o, vec3f(220.)) * F, 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
// Desenfoque de la lente: solo lo que se aparta del iris. Espiral de 24 puntos; lo nítido no mancha lo borroso
export const LENTE = FORMA + /* wgsl */`
@group(2) @binding(0) var tCol: texture_2d<f32>; @group(2) @binding(1) var tPro: texture_depth_2d;
fn hondo(i: vec2i) -> f32 { let n = M.cam.w; let f = M.f.w; let d = textureLoad(tPro, i, 0); return f * n / (d * (f - n) + n); }
fn circulo(z: f32) -> f32 { return min(O.dis.y * abs(z - O.dis.x) / z / (4. * O.dis.x * M.r.w) * M.tam.x, M.tam.x * .012); }
fn tono(c: vec3f) -> vec3f { let l = max(lum(c), 1e-5); let k = pow(l / .16, .28); return max(mix(vec3f(l), c, 1.12), vec3f(0.)) * min(k, 1.35); }      // el contraste «medio alto» con el que se reveló el plano de Blender
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.); }
@fragment fn fs(@builtin(position) s: vec4f) -> @location(0) vec4f {
  let i = vec2i(s.xy); let n = vec2i(M.tam.xy) - 1; let c0 = textureLoad(tCol, i, 0).rgb; let r0 = circulo(hondo(i)); if (r0 < .6) { return vec4f(tono(c0), 1.); }
  let g = grano(s.xy) * 6.2831853; var c = c0; var w = 1.;
  for (var k = 0; k < 24; k++) { let a = f32(k) * 2.39996 + g; let r = sqrt((f32(k) + .5) / 24.) * r0; let j = clamp(vec2i(s.xy + r * vec2f(cos(a), sin(a))), vec2i(0), n); let p = sat(circulo(hondo(j)) - r + 1.); c += min(textureLoad(tCol, j, 0).rgb, vec3f(60.)) * p; w += p; }
  return vec4f(tono(c / w), 1.);
}`;
// La chispa y las brasas que deja: puntos de luz que se suman a la imagen
export const CHISPA = FORMA + /* wgsl */`
@group(2) @binding(0) var<storage, read> brasa: array<vec4f>;
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) i: u32 };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let b = brasa[n * 2u]; let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let p = b.xyz + (M.r.xyz * q.x + M.u.xyz * q.y) * b.w; return V(M.vp * vec4f(p, 1.), q, n); }
@fragment fn fs(v: V) -> @location(0) vec4f { let c = brasa[v.i * 2u + 1u]; let d = length(v.q); if (v.i == 0u) { let e = d * brasa[0].w; let f = (1. - smoothstep(.6, 1., d)); return vec4f(c.rgb * (.5 * exp(-pow(e / .07, 1.1)) + .035 * exp(-e / .28)) * f, 0.); } return vec4f(c.rgb * exp(-d * d * 5.) * (1. - smoothstep(.8, 1., d)), 0.); }`;
// «Continuará»: debajo del ojo, del color de su luz; se enciende de izquierda a derecha
export const LETRA = FORMA + /* wgsl */`
@group(2) @binding(0) var tL: texture_2d<f32>;
struct V { @builtin(position) s: vec4f, @location(0) u: vec2f };
// a la izquierda va el dragón de la llamada, que vuelve a sonar: el mismo temblor de llamada/icono.js
fn tiembla(u: vec2f, t: f32) -> vec2f { if (u.x > .19) { return u; } let k = t % 1.5; let q = select(select(0., (k - .55) / .4, k > .55 && k < .95), k / .4, k < .4); let g = .3 * sin(q * 3.1416) * sin(t * 62.); let p = u * vec2f(2048., 256.) - vec2f(300., 128.); return (vec2f(p.x * cos(g) + p.y * sin(g), p.y * cos(g) - p.x * sin(g)) + vec2f(300., 128.)) / vec2f(2048., 256.); }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)); let h = .115; return V(vec4f((q.x * 2. - 1.) * h * 8. * M.u.w / M.r.w, -.80 + (.5 - q.y) * 2. * h, .5, 1.), q); }
@fragment fn fs(v: V) -> @location(0) vec4f { let k = sat(O.b.w * 1.6 - v.u.x * .6); let u = tiembla(v.u, O.luz.w); let a = textureSampleLevel(tL, sFij, u, 0.).r; let b = textureSampleLevel(tL, sFij, u, 4.).r + textureSampleLevel(tL, sFij, u, 5.5).r; return vec4f((vec3f(1., .66, .26) * a * 1.5 + vec3f(1., .5, .14) * b * .05) * k * k, 0.); }`;
// Junta los mapas grises en una sola foto
export const JUNTA = /* wgsl */`
@group(0) @binding(0) var a: texture_2d<f32>; @group(0) @binding(1) var b: texture_2d<f32>; @group(0) @binding(2) var c: texture_2d<f32>; @group(0) @binding(3) var s: sampler; @group(0) @binding(4) var sale: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let n = textureDimensions(sale); if (any(g.xy >= n)) { return; } let k = textureSampleLevel(c, s, (vec2f(g.xy) + .5) / vec2f(n), 0.); textureStore(sale, g.xy, vec4f(textureLoad(a, g.xy, 0).r, textureLoad(b, g.xy, 0).r, k.r, k.g)); }`;
