import { CAMPO, MARCHA, VUELTA, VUELVE } from './campo.wgsl.js';
import { SURCOS } from './surcos.js';

const GRUPO = (o) => CAMPO(1, o) + /* wgsl */`
@group(1) @binding(1) var tCima: texture_2d<f32>; @group(1) @binding(2) var tSom: texture_2d<f32>; @group(1) @binding(3) var tReb: texture_2d<f32>; @group(1) @binding(4) var<uniform> D: Desierto;
struct Desierto { arena: vec4f, viento: vec4f, borde: vec4f, cupula: array<vec4f, 3> };      // albedo de la arena; viento en planta; hasta dónde se busca arena; luz del cielo de frente y lo que cambia por x y por z
`;

// Un rayo por cada 8 x 8 puntos, con cono: deja a los demás a las puertas de la duna
export const AVANCE = (orilla) => GRUPO(orilla) + MARCHA + /* wgsl */`
@group(2) @binding(0) var sale: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn avance(@builtin(global_invocation_id) g: vec3u) {
  if (any(g.xy >= textureDimensions(sale))) { return; } let q = (vec2f(g.xy) * 8. + 4.) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); let v = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; let l = length(v);
  let r = marcha(M.cam.xyz, v / l, 0., 13. * M.u.w * M.tam.w / l, 80, D.borde.x); textureStore(sale, g.xy, vec4f(max(r.x * .995 - .1, 0.)));
}`;

// fondo: el WGSL que da fondoAlto y fondoColor (grupo 3), para que la arena muera sobre el terreno con su mismo color
// surcos: hay algo escrito en la arena (surcos.js);  centro: sitio alrededor del que las sombras de las dunas son exactas
export const ARENA = (orilla, fondo, surcos, centro) => GRUPO(orilla) + VUELVE(centro) + MARCHA + (fondo || '') + (surcos ? SURCOS : '') + /* wgsl */`
@group(2) @binding(0) var tAva: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
struct Pinta { @location(0) c: vec4f, @location(1) v: vec4f, @builtin(frag_depth) z: f32 };

fn h22(i: vec2i, s: i32) -> vec4f { return azar(u32(i.x * 73856093) ^ u32(i.y * 19349663) ^ u32(s * 83492791)); }
fn gira(v: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * v.x - s * v.y, s * v.x + c * v.y); }

// Ondas de arena. La fase es una sola función del suelo (viento + serpenteo + altura): el dibujo gira con cada ladera y no se rompe nunca.
// Encima, ruido de fase (Tricard y otros, 2019) que la desordena un poco: de ahí salen las horquillas de las ondas de verdad.
// Devuelve pendiente (x, z), altura entre -1 y 1 y lo que se ha perdido por ser menor que un punto.
fn ondas(p: vec2f, F: f32, G: vec2f, l: f32, pisa: vec2f, s: i32) -> vec4f {
  let k = 6.2831853 / l; let c = l * 5.; let g = p / c; let i0 = vec2i(floor(g)); let f = fract(g); var z = vec2f(0.); var w = 0.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec2i(x, y); let r = h22(i0 + o, s); let q = (f - vec2f(o) - r.xy) * c; let e = exp(-dot(q, q) / (c * c) * 2.6); let fa = k * dot(gira(G, (r.z - .5) * .09) - G, q) + (r.w - .5) * 1.7; z += e * vec2f(cos(fa), sin(fa)); w += e; } }
  let a = atan2(z.y, z.x) + k * F; let fu = smoothstep(.02, .30, length(z) / w); let av = exp(-.5 * pow(k * .42 * abs(dot(pisa, vec2f(1.))), 2.)); let t = a + .55 * cos(a); let am = l / 40. * fu;
  return vec4f(normalize(G) * cos(t) * (1. - .55 * sin(a)) * k * am * av, sin(t) * fu * av, (1. - av * av) * .0062);
}

// Arena como medio de granos (Hapke): los granos se iluminan entre sí. De ahí salen el color más vivo a la sombra, la vuelta de luz con el sol detrás y la falta de brillo de plástico.
fn hapke(A: vec3f, mu0: f32, mu: f32, cg: f32) -> vec3f {
  let ga = (1. - A) / (1. + A); let w = 1. - ga * ga; let g = acos(clamp(cg, -1., 1.)); let b = .32; let b2 = b * b;
  let P = .68 * (1. - b2) / pow(1. - 2. * b * cg + b2, 1.5) + .32 * (1. - b2) / pow(1. + 2. * b * cg + b2, 1.5); let B = .6 / (1. + tan(min(g, 3.) * .5) / .07);
  let H0 = (1. + 2. * mu0) / (1. + 2. * mu0 * ga); let H1 = (1. + 2. * mu) / (1. + 2. * mu * ga); return w * .25 * mu0 / (mu0 + mu + 1e-4) * ((1. + B) * P + H0 * H1 - 1.);
}

// Sol en un punto: el mapa dice a qué distancia está la cresta que tapa; ahí se mira la cresta de verdad y la penumbra sale del tamaño del sol.
fn sol(p: vec3f, a: f32) -> f32 {
  // el mapa dice hasta qué altura llega la sombra y dónde está la cresta que la da. Pegado a la cresta manda el punto de sombra más alta; más lejos, la mezcla suave de los cuatro.
  let u = p.xz / VUELTA * 2048. - .5; let i0 = vec2i(floor(u)); var s = vec2f(-1e9, 0.); var ba = 1e9; var ce0 = 1e9; var ce1 = 0.; for (var k = 0; k < 4; k++) { let e = textureLoad(tSom, (i0 + vec2i(k & 1, k >> 1)) & vec2i(2047), 0).rg; if (e.x > s.x) { s = e; } ba = min(ba, e.x); ce0 = min(ce0, e.y); ce1 = max(ce1, e.y); }
  let sua = textureSampleLevel(tSom, sRep, p.xz / VUELTA, 0.).rg; let le = ${centro ? 'smoothstep(4., 10., sua.y)' : 'smoothstep(8., 30., s.y)'}; s = mix(s, sua, le);
  let L = M.sol.xyz; let hl = length(L.xz);
  // los cuatro puntos hablan de crestas distintas: mezclarlos deja el borde en sierra. Con centro, además, el mapa se equivoca en varios puntos seguidos y su entorno se recorre siempre. Aquí se recorre el rayo de verdad, primero a pasos largos y luego fino donde más cerca pasa de la arena
  let y1 = p.y - onda(p.xz + L.xz / hl * ce1)${centro ? ' + onda(suya(p.xz) + L.xz / hl * ce1)' : ''}; let ma = ${centro ? '3. + ce1 * .03' : '1. + ce1 * .02'};
  if (${centro ? 'length(p.xz - vec2f(' + centro[0] + ', ' + centro[1] + ')) < 700.' : '(ce1 - ce0 > 4. || s.x - ba > .6) && ce1 < 600. && y1 < s.x + ma && y1 > ba - ma'}) {
    let fin = ${centro ? 'max(ce1 * 1.08 + 5., 260.)' : '(ce1 * 1.08 + 5.)'} / hl; var m = 1e3; var tm = 0.; for (var i = 0; i < 24; i++) { let t = fin * pow((f32(i) + .5) / 24., 1.4); let q = p + L * t; let e = q.y - losa(q.xz, 0) - onda(q.xz) + .3 * exp(-t * .6); if (e < m) { m = e; tm = t; } }
    if (m > 7.) { return 1.; } if (m < -3.) { return 0.; }      // ya está claro: lo caro, la curva suave, solo junto al borde
    let pa = fin * .058 * pow(max(tm / fin, .01), .286) / 4.; let t0 = tm; m = 1e3; for (var i = -4; i <= 4; i++) { let t = max(t0 + f32(i) * pa, .3); let q = p + L * t; let b = liso(q.xz, 0).h; let e = q.y - min(b.x, b.y) - onda(q.xz) + .3 * exp(-t * .6); if (e < m) { m = e; tm = t; } }      // con la curva suave: la malla recta hace dientes en la cresta
    return smoothstep(-1., 1., m / (tm * hl * .0065 + .12 + a * .5));
  }
  let y = p.y - onda(p.xz + L.xz / hl * s.y)${centro ? ' + onda(suya(p.xz) + L.xz / hl * s.y)' : ''}; let dy = y - s.x; let mar = .8 + s.y * .02; if (dy > mar) { return 1.; } if (y < mix(ba, s.x, le) - mar) { return 0.; }
  // borde nítido: se busca la cresta de verdad alrededor de ese sitio, sin dejar que contradiga al mapa más de lo que el mapa puede fallar
  var c = 1e3; if (s.y < 80.) { let ce = max(s.y, 5.) / hl; for (var i = 0; i < 11; i++) { let t = max(ce + (f32(i) - 5.) * 1.25, .5 + f32(i) * .4); let q = p + L * t; c = min(c, q.y - losa(q.xz, 0) - onda(q.xz) + .3 * exp(-t * .6)); } }      // junto al filo la malla recta asoma por encima de la curva suave: ese margen evita que la arena se haga sombra sola
  let tol = mix(8., .35, le); let an = s.y * .0065 + mix(.03, .12, le) + a * .5${centro ? ' + .5 * smoothstep(16., 4., s.y)' : ''}; let v = smoothstep(-1., 1., mix(clamp(c, dy - tol, dy + tol), dy, smoothstep(35., 80., s.y)) / an);
  return mix(v, 1., smoothstep(.35, 1., dy / mar)) * smoothstep(1., .35, (mix(ba, s.x, le) - y) / mar);      // cerca de donde el mapa ya lo da por seguro se funden los dos: con un corte quedan trozos de sombra sueltos
}

// Brillos de grano: unos pocos cristales por celda miran justo al sol. Cuentas de granos por huella del punto (Deliot y Belcour, 2023), con una sola tirada.
fn destellos(p: vec2f, a: f32, H: vec3f, nh: f32) -> f32 {
  let n = log2(max(a, .0012) * 1.3); let e = floor(n); var r = 0.;
  for (var k = 0; k < 2; k++) { let c = exp2(e + f32(k)); let i = vec2i(floor(p / c)); let z = h22(i, i32(e) + k + 40); let gr = c * c * 5200.; let pr = 1. - exp(-gr * .012 * exp(-(1. - nh) * 5.)); let v = fract(z.x + dot(H, z.yzw - .5) * 34.); r += select(0., (1. - abs(v / pr * 2. - 1.)) * 2. / max(gr * .012, .22), v < pr) * select(1. - (n - e), n - e, k == 1); }
  return r;
}

// Granos sueltos: una octava de celdas del tamaño del punto, para que haya detalle nuevo a cualquier distancia
fn granos(p: vec2f, a: f32) -> f32 {
  let n = log2(max(a, .0006) * 1.5); let e = floor(n); var r = 0.; for (var k = 0; k < 2; k++) { let c = exp2(e + f32(k)); let q = p / c; let i = vec2i(floor(q)); let f = smoothstep(vec2f(0.), vec2f(1.), fract(q)); let s = i32(e) + k + 90; r += (mix(mix(h22(i, s).x, h22(i + vec2i(1, 0), s).x, f.x), mix(h22(i + vec2i(0, 1), s).x, h22(i + 1, s).x, f.x), f.y) - .5) * 2. * select(1. - (n - e), n - e, k == 1); } return r;
}

@fragment fn fs(v: V) -> Pinta {
  let q0 = v.s.xy * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.) - vec2f(2., -2.) * M.jit.xy * M.tam.zw; let v0 = M.f.xyz + M.r.xyz * q0.x * M.r.w + M.u.xyz * q0.y * M.u.w; let d = normalize(v0);
  let ia = vec2i(v.s.xy) / 8; let r = marcha(M.cam.xyz, d, textureLoad(tAva, ia, 0).r, 0., 90, D.borde.x); if (r.y < .5) { discard; }
  ${surcos ? `var t = r.x; var p = M.cam.xyz + d * t; let nz = max(log2(2. * M.u.w * M.tam.w * t / SU.t.w), 0.);
  { let q = liso(p.xz, 0); let k = q.h.x < q.h.y; let g = select(vec2f(q.x.y, q.z.y), vec2f(q.x.x, q.z.x), k) + ondaG(p.xz); let e = entraSurco(p, d, g, nz);
    // el relieve se busca como si la duna fuera plana ahí; al ras de una cresta no lo es, y hay que mirar que el sitio encontrado esté de verdad en la arena
    if (abs(e) > 1.) { let s = p + d * e; let b = liso(s.xz, 0); if (s.y - min(b.h.x, b.h.y) - onda(s.xz) < surco(enSurco(s.xz), nz).x + .3) { t += e; } } else { t += e; } p = M.cam.xyz + d * t; }
  let es = enSurco(p.xz); let su = surco(es, nz); let sg = surcoG(es, nz); let roto = smoothstep(9.5, 5., su.y) * smoothstep(.0, .05, abs(su.x) + length(sg)); let hondo = sat(-su.x / 2.4);` : 'let t = r.x; let p = M.cam.xyz + d * t;'} let a = 2. * M.u.w * M.tam.w * t; let g = grano(v.s.xy); let V0 = -d; let L = M.sol.xyz; let z = dot(p - M.cam.xyz, M.f.xyz);

  // ---------- duna ----------
  let nl = clamp(i32(floor(log2(a / PASO * 1.4) + g)), 0, 6); let q = liso(p.xz, nl); let w = a * .8 + .04; let ka = smoothstep(-w, w, q.h.y - q.h.x); let gr = mix(vec2f(q.x.y, q.z.y), vec2f(q.x.x, q.z.x), ka) + ondaG(p.xz); let pe = length(gr);
  let N0 = normalize(vec3f(-gr.x, 1., -gr.y)); let y = p.y - onda(p.xz);
  let nv0 = max(dot(N0, V0), .03); let vh = normalize(d.xz + 1e-5); let zona = textureSampleLevel(tRui, sRep, vec3f(p.xz / 610., .31), 0.); let zon2 = textureSampleLevel(tRui, sRep, vec3f(p.xz / 87., .77), 0.); let zon3 = textureSampleLevel(tRui, sRep, vec3f(p.xz / 13.7, .13), max(log2(a * 9.), 0.));
  let cara = smoothstep(.50, .585, pe);       // cara de avalancha: ahí no hay ondas

  // ---------- ondas: cada una se dibuja mientras quepa en un punto; cuando no, pasa a ser aspereza ----------
  let lj = liso(p.xz, 2); let kj = f32(lj.h.y > lj.h.x); let gj = mix(vec2f(lj.x.y, lj.z.y), vec2f(lj.x.x, lj.z.x), kj);
  // serpenteo del dibujo, con su pendiente exacta
  let w1 = dot(p.xz, vec2f(.021, .034)); let w2 = dot(p.xz, vec2f(-.052, .061)); let w3 = dot(p.xz, vec2f(.17, .11)); let F = dot(D.viento.xy, p.xz) + 3.6 * sin(w1) + 1.3 * sin(w2) + .35 * sin(w3) - .62 * min(lj.h.x, lj.h.y);
  let G = D.viento.xy + 3.6 * cos(w1) * vec2f(.021, .034) + 1.3 * cos(w2) * vec2f(-.052, .061) + .35 * cos(w3) * vec2f(.17, .11) - .62 * gj; let dv = normalize(G);
  let pisa = vec2f(a * abs(dot(dv, vec2f(-vh.y, vh.x))), a * abs(dot(dv, vh)) / nv0); var s = vec2f(0.); var hh = 0.; var va = 0.; let on = (1. - cara)${surcos ? ' * (1. - roto)' : ''};
  if (on > .01) {
    let f1 = on * mix(.65, 1.15, zon3.b); let l1 = .17; if (a < l1 * 1.5) { let o = ondas(p.xz, F, G, l1, pisa, 1); s += o.xy * f1; hh += o.z * f1; va += o.w * f1 * f1; } else { va += .0062 * f1 * f1; }
    let f2 = on * smoothstep(.50, .66, zon2.b) * .5; if (f2 > .01) { let l2 = .74; if (a < l2 * 1.5) { let o = ondas(p.xz + 3.7, F, G, l2, pisa, 2); s += o.xy * f2; hh += o.z * f2 * .6; va += o.w * f2 * f2; } else { va += .0062 * f2 * f2; } }
    let f3 = on * smoothstep(.42, .70, zona.b) * .42; if (f3 > .01) { let l3 = 4.3; if (a < l3 * 1.5) { let o = ondas(p.xz + 9.1, F, G, l3, pisa, 3); s += o.xy * f3; hh += o.z * f3 * .4; va += o.w * f3 * f3; } else { va += .0062 * f3 * f3; } }
  }
  // lenguas de arena que ha resbalado: vetas por la línea de máxima caída
  var le = 0.;
  if (cara > .01 && a < 2.) {
    let c = 46.; let u = p.xz / c - .5; let i = floor(u); let f = smoothstep(vec2f(.15), vec2f(.85), fract(u));      // cada parche de 46 m sigue la caída media de su trozo de ladera
    for (var k = 0; k < 4; k++) {
      let o = vec2f(f32(k & 1), f32(k >> 1)); let we = mix(1. - f, f, o); let w2 = we.x * we.y; if (w2 < .01) { continue; } let ce = (i + o + .5) * c; let m = liso(ce, 4); let m2 = normalize(vec2f(m.x.x, m.z.x) + 1e-5); let r2 = p.xz - ce; let e = vec2f(dot(r2, vec2f(-m2.y, m2.x)), dot(r2, m2)); let se = h22(vec2i(i + o), 77).x;
      let n1 = textureSampleLevel(tRui, sRep, vec3f(e.x / 29., e.y / 390., se), max(log2(a * 128. / 29.), 0.)).b; let n2 = textureSampleLevel(tRui, sRep, vec3f(e.x / 9., e.y / 170., se + .4), max(log2(a * 128. / 9.), 0.)).b; le += w2 * ((n1 - .5) * 1.3 + (n2 - .5) * .8);
    }
    ${surcos ? 'le *= smoothstep(150., 320., length(es));      // cerca de lo escrito, la cara va lisa: las vetas parecen arena barrida' : ''}
    let gm = normalize(vec2f(-gr.y, gr.x)); s += gm * le * .55 * cara;
  }
  // la duna medida no guarda nada menor de dos metros: bultos suaves para el hueco que queda hasta las ondas
  { let e = .6; let k = max(log2(a * 128. / 21.), 0.); let b0 = textureSampleLevel(tRui, sRep, vec3f(p.xz / 21., .5), k).b; s += vec2f(textureSampleLevel(tRui, sRep, vec3f((p.xz + vec2f(e, 0.)) / 21., .5), k).b - b0, textureSampleLevel(tRui, sRep, vec3f((p.xz + vec2f(0., e)) / 21., .5), k).b - b0) / e * .22 * (1. - .6 * cara); }
  // arena recién movida: terrones y hoyuelos en vez de ondas
  ${surcos ? `if (roto > .01) { for (var i = 0; i < 2; i++) { let c = select(.8, 3.1, i == 0); let e = c / 64.; let k = max(log2(a * 128. / c), 0.); let z = .21 + f32(i) * .3; let b0 = textureSampleLevel(tRui, sRep, vec3f(p.xz / c, z), k).b; s += roto * vec2f(textureSampleLevel(tRui, sRep, vec3f((p.xz + vec2f(e, 0.)) / c, z), k).b - b0, textureSampleLevel(tRui, sRep, vec3f((p.xz + vec2f(0., e)) / c, z), k).b - b0) / e * c * .055; } }` : ''}
  ${surcos ? 's += SU.c.zw * sg.x + SU.f.xy * sg.y;' : ''}
  let N = normalize(vec3f(-gr.x - s.x, 1., -gr.y - s.y));

  // ---------- color ----------
  // barreales claros en las hoyas, arena roja y vieja arriba, granos pesados y oscuros en el valle de las ondas
  let hoya = losa(p.xz, 6); var A = D.arena.rgb * mix(vec3f(.90, .86, .80), vec3f(1.08, 1.12, 1.18), smoothstep(.36, .64, zona.b * .6 + zon2.b * .4)); A *= mix(vec3f(1.), vec3f(1.04, .95, .86), smoothstep(-10., 40., hoya)); A *= 1. - .10 * (zon3.a - .4) - .07 * hh - .06 * le; A = mix(A, A * vec3f(1.05, 1.07, 1.1), cara * .6);
  let ba = smoothstep(-13., -19., y + (zon2.b - .5) * 9. + (zon3.b - .5) * 3.) * smoothstep(.16, .06, pe); A = mix(A, vec3f(.46, .285, .155) * mix(.86, 1.08, zon3.b), ba);
  ${fondo ? `if (afuera(p.xz) > -.1) { let gor = p.y - fondoAlto(p.xz); let ff = fondoColor(p.xz, vec2f(a / nv0, 0.), vec2f(0., a / nv0)); A = mix(A, ff, max(smoothstep(0., 1., afuera(p.xz)) * .5, smoothstep(7., 0., gor + (zon2.b - .5) * 14. + (zon3.b - .5) * 6.))); }` : ''}
  if (a < .03) { let u1 = vec2f(.8 * p.x + .6 * p.z, .8 * p.z - .6 * p.x) / 1.13; let u2 = vec2f(.38 * p.x - .925 * p.z, .38 * p.z + .925 * p.x) / .29; let gs = textureSampleLevel(tRui, sRep, vec3f(u1, .9 + zon3.b * .3), max(log2(a * 128. / 1.13), 0.)); let gt = textureSampleLevel(tRui, sRep, vec3f(u2, .2 + gs.b * .4), max(log2(a * 128. / .29), 0.)); A *= 1. + ((gs.b - .5) * .3 + (gt.b - .5) * .45) * smoothstep(.03, .003, a) + granos(p.xz, a) * .20 * smoothstep(.03, .004, a); }

  // la arena de debajo está más apretada y algo húmeda: recién sacada es más oscura y más roja
  ${surcos ? 'A *= mix(vec3f(1.), vec3f(.66, .60, .56), sat(hondo * 1.1 + roto * .22));' : ''}

  // ---------- luz ----------
  let so = sol(p + N0 * .02${surcos ? ' - vec3f(0., su.x, 0.)' : ''}, a)${surcos ? ' * solSurco(es, su.x, gr, a, g)' : ''} * solDragon(p + N0 * .05, .008, g, .0005); let cg = dot(L, V0);
  // lo que las ondas ya invisibles hacen con la luz: la media de las dos laderas de la onda, pesada por lo que se ve de cada una
  let sd = sqrt(va); var di = vec3f(0.); var pw = 0.; let lados = select(1, 2, sd > .012);
  for (var k = 0; k < lados; k++) { let o = select(dv * sd * (f32(k) * 2. - 1.), vec2f(0.), lados == 1); let n = normalize(vec3f(-gr.x - s.x - o.x, 1., -gr.y - s.y - o.y)); let c = max(dot(n, V0), .02); let nl2 = dot(n, L); let mm = sat(nl2); di += c * hapke(A, mm, max(c, .05), cg) * smoothstep(0., .03, nl2); pw += c; }
  di /= pw; let geo = smoothstep(-.02, .05, dot(N0, L));
  let ab = p.xz - normalize(gr + 1e-5) * min(pe * 14., 7.); let re = textureSampleLevel(tReb, sRep, ab / VUELTA, 0.); let oc = (1. - .35 * sat(-hh) * on)${surcos ? ' * (1. - .42 * hondo)' : ''};
  let ci = max(D.cupula[0].rgb + D.cupula[1].rgb * N.x + D.cupula[2].rgb * N.z, vec3f(0.)); var C = di * ESOL * so * geo + A * (ci * re.a + re.rgb) * oc;
  // cuarzo: un brillo ancho y muy flojo, hecho de cristales sueltos mientras se distinguen
  let H = normalize(V0 + L); let nh = sat(dot(N, H)); let fr = .04 + .96 * pow(1. - sat(dot(V0, H)), 5.); let lob = pow(nh, 7.) * .55 * sat(dot(N, L)) / max(4. * max(dot(N, V0), .12) * .5, .3);
  var de = 1.; if (a < .12) { de = mix(destellos(p.xz, a, H, nh), 1., smoothstep(.05, .12, a)); } C += ESOL * so * geo * fr * lob * mix(1., de, .85);
  // espejismo: casi a ras de un llano caliente la luz se dobla y se ve el cielo
  let ras = asin(clamp(dot(N0, V0), 0., 1.)); let mi = smoothstep(.011, .004, ras + (zon3.b - .5) * .004) * smoothstep(500., 1800., t) * smoothstep(.10, .03, pe); if (mi > 0.) { C = mix(C, cielo(normalize(vec3f(d.x, .012 + .008 * sin(p.x * .02 + M.t.x * 2.) , d.z)), 1.), mi * .8); }

  // arena que corre a ras de suelo hacia la cresta, en hilos y a rachas
  let sube_ = on * smoothstep(.03, .22, dot(gr, D.viento.xy)); if (sube_ > .02 && t < 900.) {
    let e = vec2f(dot(p.xz, D.viento.xy), dot(p.xz, vec2f(-D.viento.y, D.viento.x))); let co = e.x - M.t.x * 7.5; let ra = textureSampleLevel(tRui, sRep, vec3f((p.xz - D.viento.xy * 9. * M.t.x) / 420., .37), 0.).b;
    let h1 = textureSampleLevel(tRui, sRep, vec3f(co / 46., (e.y + 1.2 * sin(co * .11)) / 6.5, .5), max(log2(a * 128. / 6.5), 0.)).b; let h2 = textureSampleLevel(tRui, sRep, vec3f(co / 17., e.y / 2.1, .2), max(log2(a * 128. / 2.1), 0.)).b;
    let hi = smoothstep(.48, .78, h1 * .62 + h2 * .38) * smoothstep(.40, .62, ra) * sube_ * .42 * smoothstep(900., 400., t); let m = dot(d, L); C = mix(C, vec3f(.80, .48, .27) * (ESOL * PI * (fase(m, .6) * .5 + fase(m, .0) * .5) * so + cielo(vec3f(0., 1., 0.), 7.) * .4), hi * mix(.2, 1., so));
  }

  let c = M.vp * vec4f(p, 1.);
  return Pinta(vec4f(conBruma(lejania(C, p - M.cam.xyz), v.s.xy * M.tam.zw, min(z, LEJOS)), 1.), vec4f(vel(p, p), 0., 1.), c.z / c.w);
}`;
