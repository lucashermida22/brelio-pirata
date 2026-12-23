// Roca, dragón, cielo de fondo y lago.
export { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';
export const ROCA = /* wgsl */`
@group(1) @binding(0) var tC: texture_2d_array<f32>; @group(1) @binding(1) var tN: texture_2d_array<f32>; @group(1) @binding(2) var<uniform> R: array<vec4f, 2>;
struct E { @location(0) p: vec4f, @location(1) n: vec2f, @location(2) l: vec4f, @location(3) m: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) l: vec4f, @location(3) m: vec4f };
@vertex fn vs(e: E) -> V { var v: V; v.p = R[0].xyz + e.p.xyz * R[1].xyz; v.s = M.vp * vec4f(v.p, 1.); let y = sqrt(max(0., 1. - dot(e.n, e.n))); v.n = vec3f(e.n.x, y, e.n.y); v.l = vec4f(e.l.rgb * e.l.rgb * R[0].w * factorInd(), e.l.a); v.m = e.m; return v; }
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { return M.solVP * vec4f(R[0].xyz + e.p.xyz * R[1].xyz, 1.); }

struct Capa { c: vec3f, n: vec3f, h: f32 };
fn capa(p: vec3f, dx: vec3f, dy: vec3f, w: vec3f, k: i32, esc: f32) -> Capa {     // dos planos bastan de los tres
  var o: Capa; let q = p / esc; let a = dx / esc * M.jit.w; let b = dy / esc * M.jit.w; let mn = min(w.x, min(w.y, w.z)); var ww = max(w - mn, vec3f(0.)); ww /= ww.x + ww.y + ww.z;
  if (ww.x > .02) { let c = textureSampleGrad(tC, sRep, q.zy, k, a.zy, b.zy).rgb; let n = textureSampleGrad(tN, sRep, q.zy, k, a.zy, b.zy).rgb; o.c += c * ww.x; o.h += n.b * ww.x; o.n += vec3f(0., 1. - n.g * 2., n.r * 2. - 1.) * ww.x; }
  if (ww.y > .02) { let c = textureSampleGrad(tC, sRep, q.xz, k, a.xz, b.xz).rgb; let n = textureSampleGrad(tN, sRep, q.xz, k, a.xz, b.xz).rgb; o.c += c * ww.y; o.h += n.b * ww.y; o.n += vec3f(n.r * 2. - 1., 0., 1. - n.g * 2.) * ww.y; }
  if (ww.z > .02) { let c = textureSampleGrad(tC, sRep, q.xy, k, a.xy, b.xy).rgb; let n = textureSampleGrad(tN, sRep, q.xy, k, a.xy, b.xy).rgb; o.c += c * ww.z; o.h += n.b * ww.z; o.n += vec3f(n.r * 2. - 1., 1. - n.g * 2., 0.) * ww.z; }
  return o;
}
@fragment fn fs(v: V) -> Sale {      // se pinta por las dos caras: hay pliegues vueltos del revés y por ellos se vería el cielo
  let N0 = normalize(v.n); let dx = dpdx(v.p); let dy = dpdy(v.p); let V0 = normalize(M.cam.xyz - v.p); let dist = distance(M.cam.xyz, v.p); let g = grano(v.s.xy);
  let Ng = cross(dx, dy); let w = pow(abs(normalize(abs(N0) * .5 + abs(Ng) / max(length(Ng), 1e-9))), vec3f(5.));      // cuenta la cara de verdad: con la normal suavizada la foto se estira en los pliegues
  let ru = textureSampleLevel(tRui, sRep, v.p / 97., 0.); let ru2 = textureSampleLevel(tRui, sRep, v.p / 23., 0.); let ru3 = textureSampleLevel(tRui, sRep, v.p / 5.3, 0.);
  let lado = 1. - smoothstep(.45, .8, N0.y);      // 1 pared, 0 suelo
  // pared a cuatro tamaños, y cada uno solo a la distancia a la que se lee: de lejos quedan masas grandes y tranquilas, de cerca sale el grano
  let cer = smoothstep(95., 35., dist); let lej = smoothstep(130., 380., dist);
  let B = capa(v.p + 7.3, dx, dy, w, 1, 37.); var c = B.c; var h = B.h; var n = B.n * mix(.8, .45, lej); var hueco = 1.;
  if (lej < .97) { let A = capa(v.p, dx, dy, w, 0, 13.); let k = smoothstep(-.12, .12, ru.b - .5 + (B.h - A.h) * .22); let f = 1. - lej;
    c = mix(B.c, mix(A.c * (.35 + B.c / .13), B.c * (.35 + A.c / .14), k), f); h = mix(B.h, mix(A.h, B.h, .35 + .3 * k), f); n = mix(n, A.n * mix(.8, .45, k) + B.n * mix(.45, .85, k), f); }
  if (lej > .03) { let G = capa(v.p.zyx + 31., dx.zyx, dy.zyx, w.zyx, 1, 170.); c *= mix(vec3f(1.), .25 + G.c / .16, lej * .8); n += G.n.zyx * lej * .55; h = mix(h, G.h, lej * .45); }
  if (cer > .02) { let D = capa(v.p + 3.1, dx, dy, w, 0, 3.1); let m = D.h - .5; c *= mix(vec3f(1.), .3 + D.c / .19, cer * .85); n = n * mix(1., .8, cer) + D.n * cer * .9; h = sat(h + m * cer * .5); hueco = mix(1., smoothstep(.12, .5, D.h), cer * .75); }
  // estratos claros y oscuros, y chorretones que bajan de cada repisa
  let ban = textureSampleLevel(tRui, sRep, vec3f(.31, (v.p.y + .1 * v.p.x + ru.b * 16.) / 71., .7), 0.).b; c *= mix(vec3f(1.05, 1.08, 1.14), vec3f(2.15, 2.05, 1.9), smoothstep(.36, .64, ban));
  c = min(c * vec3f(1.85, 1.8, 1.72), vec3f(.42));      // las fotos multiplicadas dejaban la piedra en .1; seca y al natural ronda .2 (tools/luz/cuece.py cuenta con ello)
  let ch = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 21., v.p.y / 260., v.p.z / 21.), 0.).b; let chor = smoothstep(.47, .6, ch) * lado; c *= mix(1., .5, chor);
  // mojado: solo donde salpica la cascada, en los chorretones cercanos y en la orilla
  let r = length((v.p.xz - vec2f(-18., -428.)) / vec2f(1., .8)); var ag = sat(1.15 - r / 34. + (ru2.b - .5) * .9); for (var i = 1; i < 5; i++) { let q = CAIDAS[i].p; ag = max(ag, sat(1.2 - distance(v.p.xz, q.xz) / (q.w * 1.5 + 7.) + (ru2.b - .5) * .8)); } var moj = sat(max(ag, smoothstep(.5, .95, v.m.y) * .75) + chor * mix(.4, .8, smoothstep(190., 40., r)) + smoothstep(2.2, .2, v.p.y + ru3.b));
  // al lado de la cascada grande el agua resbala por la piedra en hilos que brillan
  var hil = 0.; if (r > 9. && r < 30.) { let b = textureSampleLevel(tRui, sRep, vec3f(v.p.x * .55, (v.p.y + M.t.y * 7.) / 17., v.p.z * .55) + ru3.b * .12, 0.); hil = smoothstep(.55, .72, b.b + (b.a - .5) * .5 - (h - .5) * .25) * smoothstep(30., 17., r) * lado; moj = max(moj, hil); }
  // verde: sale por las repisas y las grietas, y cuelga en vetas por donde baja el agua
  let arr = N0.y + n.y * .3; let gana = v.m.x * .40 + moj * .15 + (ru.b - .5) * 2.4 + (ru2.b - .5) * 1.6; let mu = smoothstep(.0, .22, arr * .95 - .60 + gana * .5 - (h - .5) * .7); let vet = smoothstep(.55, .64, ch + (ru2.b - .5) * .35) * smoothstep(.5, .8, 1. - h + (ru3.b - .5) * .5) * sat(.2 + moj * .8) * .7; let mus = max(mu, vet);
  var ver = vec3f(0.); if (mus > .01) {
    let S = capa(v.p, dx, dy, w, 2, 17.); let H = capa(v.p, dx, dy, w, 3, 9.); let q = smoothstep(.7, .93, arr + (ru2.b - .5) * .4); ver = mix(S.c, H.c, q) * mix(vec3f(.55, .66, .58), vec3f(1.05, .98, .74), smoothstep(.35, .65, ru2.b * .6 + ru3.b * .4));
    c = mix(c, ver, mus); n = mix(n, mix(S.n, H.n, q) * .8 + (vec3f(ru3.a, ru3.b, ru3.r) - .5) * .5, mus); h = mix(h, .35 + mix(S.h, H.h, q) * .6, mus); }
  moj *= 1. - mus * .6; c = mix(c, pow(c, vec3f(1.22)) * .82, moj); c = mix(c, vec3f(.5, .53, .54), hil * .55);      // empapada: más oscura y con más color
  // la rugosidad sube con lo que se arruga la normal dentro del punto: sin esto la pared chispea como papel de plata
  let N = normalize(N0 + n * .85); let vx = dpdx(N); let vy = dpdy(N); let va = min(.5, dot(vx, vx) + dot(vy, vy)); var rug = mix(.95, mix(.36, .66, h), moj * lado); rug = mix(rug, .96, mus); let r2 = rug * rug; rug = sqrt(sqrt(min(1., r2 * r2 + va + .05 * smoothstep(60., 260., dist))));
  let oc = mix(.5, 1., smoothstep(.05, .75, h)) * hueco; let ndl = dot(N, M.sol.xyz); var so = 0.; if (max(ndl, dot(N0, M.sol.xyz) + .3 * mus) > 0.) { so = solPared(v.p, N0, .0011, g) * solDragon(v.p, .008, g, .0005); }
  var L = c * (v.l.rgb * oc * (1. + .3 * dot(n, N0)) + ESOL * sat(ndl) * so * mix(.55, 1., oc));
  let F0 = vec3f(.022); let R0 = reflect(-V0, N); let F = entorno(F0, rug, sat(dot(N, V0))); let ab = smoothstep(.15, .85, v.l.a) * oc;
  L += min(brillo(N, V0, M.sol.xyz, rug, F0) * PI, vec3f(1.6)) * ESOL * so * oc; L += mix(v.l.rgb * .45, cielo(R0, 1. + rug * 6.), ab * sat(R0.y * 1.5 + .4)) * F * oc;
  L += ver * mus * ESOL * so * (sat(-ndl * .6 + .25) * .5 + pow(sat(dot(-V0, M.sol.xyz)), 4.) * .22);      // el sol se cuela por el musgo
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

export const POSE = /* wgsl */`
struct Ve { p: vec3f, u: f32, n: vec3f, v: f32, t: vec4f, j: vec2u, w: vec2u };
@group(1) @binding(0) var<storage, read> Vs: array<Ve>; @group(1) @binding(1) var<storage, read> Hu: array<vec4f>;
fn matriz(e: Ve, fr: f32) -> mat3x4f {
  let j = vec4u(e.j.x & 65535u, e.j.x >> 16u, e.j.y & 65535u, e.j.y >> 16u); let w = vec4f(vec4u(e.w.x & 65535u, e.w.x >> 16u, e.w.y & 65535u, e.w.y >> 16u)) / 65535.;
  let nh = u32(M.pose.z); let a = u32(fr) * nh; let k = fract(fr); var m = mat3x4f();
  for (var i = 0; i < 4; i++) { if (w[i] > 0.) { let o = (a + j[i]) * 3u; let q = o + nh * 3u; m += w[i] * mat3x4f(mix(Hu[o], Hu[q], k), mix(Hu[o + 1u], Hu[q + 1u], k), mix(Hu[o + 2u], Hu[q + 2u], k)); } } return m;
}
fn aplica(m: mat3x4f, p: vec4f) -> vec3f { return p * m; }
`;

// Luz de alrededor sobre el dragón; cada zona puede dar la suya.
export const AMBIENTE = /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { let h = N.y * .5 + .5; return ambienteZona(mix(vec3f(.30, .33, .33), vec3f(.62, .74, .98), h), N); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(vec3f(.2, .24, .26) * factorInd(), cielo(d, 1. + rug * 6.), smoothstep(-.25, .35, d.y)); }
`;

// Lo que el sitio le deja en la piel: polvo, barro. Quien da `ambiente` puede traer también su fn piel.
export const PIEL = 'fn piel(c: vec3f, o: vec3f, N: vec3f, ala: bool) -> vec3f { return c; }\n';

// El ambiente de una pieza puede traer remata(), que pinta a su manera (animations/convocados/arena/partida.wgsl.js). Si no, no se llama
export const remate = (ambiente) => (ambiente.includes('fn remata(') ? 'const REMATA = true; const MANO = 2.6;\n' : 'const REMATA = false; const MANO = 0.; fn pinceladas(o: vec3f, c: vec3f) -> vec3f { return c; }\nfn remata(p: vec3f, N: vec3f, Nl: vec3f, V0: vec3f, c: vec3f, so: f32, oc: f32, piel: f32) -> vec3f { return c; }\n');

export const DRAGON = /* wgsl */`
@group(2) @binding(0) var dC: texture_2d<f32>; @group(2) @binding(1) var dN: texture_2d<f32>; @group(2) @binding(2) var dO: texture_2d<f32>; @group(2) @binding(3) var<uniform> D: array<vec4f, 2>;   // color; ala, con fotos
@group(1) @binding(2) var<storage, read> dQ: array<u32>; @group(1) @binding(3) var<uniform> dT: array<vec4f, 25>;      // luz propia: formas por vértice y tabla del momento; al final, momento del reflejo y relleno
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec4f, @location(4) uv: vec2f, @location(5) o: vec3f, @location(6) la: vec4f, @location(7) lb: vec4f };
fn propia(i: u32) -> mat2x4f { var a = vec4f(0.); var b = vec4f(0.); for (var j = 0u; j < 3u; j++) { let q = unpack4x8snorm(dQ[i * 3u + j]); for (var k = 0u; k < 4u; k++) { let f = (j * 4u + k) * 2u; a += dT[f] * q[k]; b += dT[f + 1u] * q[k]; } } return mat2x4f(a, b); }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let e = Vs[i]; let m = matriz(e, M.pose.x); var v: V; v.p = aplica(m, vec4f(e.p, 1.)); v.q = aplica(matriz(e, M.pose.y), vec4f(e.p, 1.)); v.n = aplica(m, vec4f(e.n, 0.)); v.t = vec4f(aplica(m, vec4f(e.t.xyz, 0.)), e.t.w); v.uv = vec2f(e.u, e.v); v.o = e.p; let k = propia(i); v.la = vec4f(k[0].zw, k[1].x, k[0].x); v.lb = vec4f(k[1].yzw, k[0].y); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let e = Vs[i]; return M.draVP * vec4f(aplica(matriz(e, M.pose.x), vec4f(e.p, 1.)), 1.); }
fn escama(p: vec2f) -> vec3f {      // borde, altura, azar: solo mientras no llegan sus texturas
  var m = 9.; var id = 0.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = floor(p) + vec2f(f32(x), f32(y)); let o = vec2f(select(0., .5, (i32(g.y) & 1) == 1), 0.); let d = (p - g - o - .5) * vec2f(1., .8); let l = length(d) - d.y * .25; if (l < m) { m = l; id = fract(sin(dot(g, vec2f(12.9, 78.2))) * 43758.5); } } } return vec3f(smoothstep(.62, .42, m), 1. - m, id);
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let ala = D[1].x > .5; var N = normalize(v.n); if (ala && !cara) { N = -N; } let V0 = normalize(M.cam.xyz - v.p); let g = grano(v.s.xy); let L = M.sol.xyz;
  let T = normalize(v.t.xyz - N * dot(N, v.t.xyz)); let B = cross(N, T) * v.t.w; var c = D[0].rgb; var rug = .5; var oc = 1.; var esp = .5;
  let ft = textureSampleBias(dC, sRep, v.uv, M.jit.z + MANO); let fn0 = textureSampleBias(dN, sRep, v.uv, M.jit.z); let fo = textureSampleBias(dO, sRep, v.uv, M.jit.z);
  if (D[1].y > .5) { c *= ft.rgb; let nn = fn0.xyz * 2. - 1.; N = normalize(T * nn.x + B * nn.y + N * max(nn.z, .2)); rug = fo.g; oc = fo.r; esp = 1. - ft.a; }
  else if (!ala) { let e = escama(v.uv * vec2f(60., 90.)); let ds = vec2f(dpdx(e.y), dpdy(e.y)); let r1 = cross(dpdy(v.p), N); let r2 = cross(N, dpdx(v.p)); let det = dot(dpdx(v.p), r1); N = normalize(N * abs(det) - sign(det) * (ds.x * r1 + ds.y * r2) * .035); let vi = sat(-v.n.y * .8 + .1); c = mix(vec3f(.035, .043, .038), vec3f(.13, .1, .062), vi) * (.7 + .6 * e.z) * (.35 + .65 * e.x); rug = .42 + .2 * e.z; oc = .5 + .5 * e.x; }
  else { let r = textureSampleLevel(tRui, sRep, v.o / 2.7, 0.); let ve = abs(fract(r.b * 6.) - .5) * 2.; esp = .35 + .45 * smoothstep(.12, .0, ve) + .3 * r.a; c = vec3f(.16, .06, .03) * (.6 + .6 * r.b); rug = .5; }
  c = piel(c, v.o, N, ala); let foto = c; if (ala) { c = mix(vec3f(lum(c)) * vec3f(1.12, .98, .86), c, .5); }      // el cuero del ala, por fuera, tira a pardo
  // empapado hasta que escurre
  let moj = M.cria.x; c *= mix(1., .62, moj); rug = asienta(mix(rug, rug * .5 + .02, moj), dpdx(N), dpdy(N));
  detalla(v.o, v.p, &c, &N, &rug, &oc);
  let so = solMontana(v.p, .0009, g) * solDragon(v.p + v.n * .06, .0035, g, .0025); let ndl = dot(N, L);
  // luz propia: cuánto valle le llega de verdad a cada escama (a) y lo que rebotan en ella el cuerpo y las alas (rgb, en raíz)
  let de = max(select(v.lb, v.la, cara || !ala), vec4f(0.)); let ds = max(select(v.la, v.lb, cara || !ala), vec4f(0.)); let ao = min(de.a, 1.); let reb = de.rgb * de.rgb;
  let am = (ambiente(v.p, N) * ao + reb) * mix(.7, 1., oc); var c1 = c * (am + ESOL * sat(ndl) * so); let F0 = vec3f(.045);
  let Rr = reflect(-V0, N); let F = entorno(F0, rug, sat(dot(N, V0))); c1 += brillo(N, V0, L, max(rug, .16), F0) * ESOL * PI * so; let ps = sat(pow(sat(dot(N, V0)) + ao * oc, exp2(-16. * rug - 1.)) - 1. + ao * oc); c1 += mix(reb, reflejo(v.p, Rr, rug, dT[24].x), ps) * F * oc;
  // película de agua sobre la piel: un segundo brillo, más liso que la escama, que corre en regueros y refleja el agua blanca de delante
  if (moj > .01) { let rg = textureSampleLevel(tRui, sRep, v.o * vec3f(.9, .9, .35) + vec3f(0., 0., M.t.y * .12), 0.); let agua_ = moj * smoothstep(.35, .62, rg.b) * select(1., .45, ala); let Na = normalize(mix(N, normalize(v.n) * select(1., -1., ala && !cara), .45)); let Ra = reflect(-V0, Na); let Fa = .02 + .98 * pow(1. - sat(dot(Na, V0)), 5.);
    let caja = normalize(V0 + M.u.xyz * .75 + M.r.xyz * .35); let bl = smoothstep(.80, .97, dot(Ra, caja)); c1 += agua_ * oc * (Fa * reflejo(v.p, Ra, .12, dT[24].x) + bl * (ambiente(v.p, caja) * 3. + ESOL * .22 * M.cria.y) * (.045 + Fa) + brillo(Na, V0, L, .16, vec3f(.02)) * ESOL * PI * so); }
  // relleno: el agua blanca que estalla alrededor también alumbra
  let est = M.cria.y; c1 += c * vec3f(1., .86, .68) * est * dT[24].z * oc * (sat(dot(N, V0)) * .7 + sat(-N.y) * .5 + .15);
  // a contraluz, como en un rodaje: una pantalla clara junto a la cámara, un poco alta y a la derecha
  let pant = normalize(V0 + M.u.xyz * .35 + M.r.xyz * .5); c1 += c * vec3f(1., .93, .84) * dT[24].y * smoothstep(.5, .95, dot(M.f.xyz, L)) * oc * mix(.45, 1., ao) * (sat(dot(N, pant)) * .85 + .15);
  c1 += c * enOjo(v.o) * (.35 + .65 * sat(dot(N, V0)));      // una luz solo para los ojos, como en un rodaje
  if (ala) {      // el sol atraviesa la membrana
    let tr = select(exp(-vec3f(.9, 3.1, 6.5) * (.18 + esp * .75)), mix(vec3f(1., .46, .22), foto / max(max(foto.r, max(foto.g, foto.b)), .02), .35) * ft.a * .42, D[1].y > .5) * (1. - D[1].z); let lz = solMontana(v.p, .0009, g); let co = solDragon(v.p + L * .5, .004, g, .004); c1 += tr * ESOL * sat(-ndl * 1.1 + .05) * lz * co * (.42 + .35 * pow(sat(dot(-V0, L)), 6.)); c1 += tr * (ambiente(v.p, -N) * min(ds.a, 1.) + ds.rgb * ds.rgb) * .8; }
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let uvp = v.s.xy * M.tam.zw; var fin = conBruma(c1, uvp, z);
  let es = estiloDe(CAPA, v.p, uvp).e; if (es != 0 && es != 5) {      // dibujado: color liso y luz por escalones
    var li = D[0].rgb; if (D[1].y > .5) { li *= textureSampleLevel(dC, sRep, v.uv, 3.).rgb; } let Nl = normalize(mix(normalize(v.n) * select(1., -1., ala && !cara), N, .35)); let nl = dot(Nl, L);
    var s1 = select(sat(nl) * so, max(sat(nl), sat(-nl) * .8) * (.4 + .6 * so), ala); let K = normalize(normalize(M.r.xyz) * .5 + normalize(M.u.xyz) * .85 - M.f.xyz * .45); s1 = max(s1, (dot(Nl, K) - .32) * .6 * max(1. - solMontana(v.p, .004, g), sat(dot(M.f.xyz, L) * 2.)));      // a la sombra de la montaña o a contraluz, la luz la pone el dibujante
    fin = mix(fin, cel(li, s1, 1. - sat(dot(Nl, V0)), oc, smoothstep(.93, .95, sat(dot(Nl, normalize(V0 + L)))) * so), .9); }
  if (REMATA) {      // pintado a mano: tres tonos planos que salen de lo clara que es su foto, escamas gordas a pincel, filo de luz y contorno de tinta
    let Ng = normalize(v.n) * select(1., -1., ala && !cara); let l = pow(lum(piel(D[0].rgb * textureSampleLevel(dC, sRep, v.uv, 4.5).rgb, v.o, Ng, ala)), 1. / 2.2); let e = escama(v.uv * vec2f(26., 38.)); let ve = sat(dot(Ng, V0)); let w = fwidth(ve) + .02;
    var pl = mix(vec3f(.050, .105, .040), vec3f(.150, .230, .060), smoothstep(.27, .30, l)); pl = mix(pl, vec3f(.62, .40, .13), smoothstep(.41, .45, l)); if (ala) { pl = mix(vec3f(.30, .050, .030), vec3f(.60, .16, .055), smoothstep(.22, .42, l)); }
    else { pl *= mix(1., mix(.70, 1.06, e.x) * mix(.94, 1.08, e.z), smoothstep(.9, .3, fwidth(v.uv.y) * 38.)); }
    fin = remata(v.p, normalize(mix(Ng, N, .12)), Ng, V0, pinceladas(v.o * .55, pl), so, oc, 0.); fin += pl * 2.2 * smoothstep(.55, .40, ve) * smoothstep(-.05, .35, dot(Ng, L)) * mix(.35, 1., so); fin *= mix(.10, 1., smoothstep(.20 - w, .20 + w, ve)); }
  return Sale(vec4f(fin, 1.), vec4f(vel(v.p, v.q), CAPA, 1.));      // CAPA la pone creaDragon: 1, la criatura; 10 a 17, un personaje
}`;

export const FONDO = /* wgsl */`
@group(1) @binding(0) var foto: texture_2d<f32>; @group(1) @binding(1) var monte: texture_2d<f32>;
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; let a = atan2(d.z, d.x); let e = degrees(asin(clamp(d.y, -1., 1.))); let mu = sat(dot(d, M.sol.xyz));
  let q = textureSampleLevel(foto, sRep, vec2f(a / 6.2831853 + .5, clamp(1. - e / 90., .001, .998)), 0.).rgb; var c = q * q * 6. + vec3f(5., 3.6, 2.2) * pow(mu, 60.) + vec3f(60., 44., 28.) * pow(mu, 1400.); c = cieloDe(c, d);
  var az = fract((degrees(a) - 105.) / 360.) * 2.25; if (az > 1.) { az = 1. - (az - 1.) / 1.25; }      // la sierra cocida da 160 grados; el resto es ella misma, vuelta del revés
  let m = vec2f(clamp(az, .0005, .9995), clamp((21. - e) / 25., 0., .995)); let r = textureSampleLevel(monte, sFij, m, 0.); if (m.y > 0.) { c = mix(c, r.rgb * r.rgb * 4. * factorInd(), r.a); }
  if (e < -1.) { var t = vec3f(0.); for (var i = 0; i < 6; i++) { let x = textureSampleLevel(monte, sFij, vec2f((f32(i) + .5) / 6., .9), 0.).rgb; t += x * x * 4. / 6. * factorInd(); } c = mix(c, t, smoothstep(-1., -4., e)); }      // por debajo de lo cocido, el llano se pierde en el aire
  let b = bruma(v.s.xy * M.tam.zw, 700.); return Sale(vec4f(c * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.));      // la foto ya trae su propio aire
}`;

export const LAGO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[i]; let p = vec3f(q.x * 700., 0., q.y * 600. - 250.); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let ze = zEscena(v.s.xy); if (ze < z || z < .1) { discard; }
  let uv = v.s.xy * M.tam.zw; let V0 = normalize(M.cam.xyz - v.p); let dist = distance(M.cam.xyz, v.p); let T = M.t.y; let g = grano(v.s.xy);
  let pie = v.p.xz - vec2f(-17.6, -423.); let rp = length(pie * vec2f(.72, 1.)); let agi = exp(-rp / 42.);
  let dd = vec2f(.35, .94); let a = textureSampleBias(tOla, sRep, v.p.xz / 71. - dd * T * .011, M.jit.z).xyz; let b = textureSampleBias(tOla, sRep, v.p.zx / 23. + vec2f(.017, -.02) * T, M.jit.z).xyz; let c = textureSampleBias(tOla, sRep, v.p.xz / 7.3 + vec2f(-.05, .06) * T, M.jit.z).xyz;
  var gr = a.xy * .22 + b.yx * .3 + c.xy * .28 * sat(1.6 - dist / 260.); gr *= .55 + 2.2 * agi; let on = normalize(pie + .01) * cos(rp * .85 - T * 5.2) * .16 * exp(-rp / 60.) * smoothstep(8., 20., rp); gr += on;
  let N = normalize(vec3f(-gr.x, 1., -gr.y)); let fr = .02 + .98 * pow(1. - sat(dot(N, V0)), 5.);
  // refracción y color del fondo
  let hon = (ze - z); let duv = N.xz * vec2f(.05, -.05) * min(1., hon * .2) * 30. / max(dist, 30.); let zr = zEscena(clamp((uv + duv) / M.tam.zw, vec2f(0.), M.tam.xy - 1.)); let k = select(vec2f(0.), duv, zr > z); let esp = max(select(hon, zr - z, zr > z), 0.);
  let bajo = textureSampleLevel(tCol, sFij, uv + k, 0.).rgb; let turb = .12 + .5 * agi; let so = solMontana(v.p, .0012, g) * solDragon(v.p, .008, g, .001);
  let ab = exp(-esp * (vec3f(.32, .075, .06) + turb * .25)); let den = vec3f(.028, .105, .105) * (luzMedia(v.p) * factorInd() * 1.6 + ESOL * so * .28) * (1. + 1.6 * agi); var agua = bajo * ab + den * (1. - ab);
  // reflejo: marcha en pantalla y, si no, el cielo o la pared
  let R = reflect(-V0, N); let Rr = normalize(vec3f(R.x, abs(R.y) + .02, R.z)); var re = cielo(Rr, 1.5); var ok = 0.; var s = 2. + 4. * g; let paso = 1.22;
  for (var i = 0; i < select(26, 0, fr < .045); i++) { let q = v.p + Rr * s; let c4 = M.vpN * vec4f(q, 1.); if (c4.w < .1) { break; } let e = c4.xy / c4.w; if (any(abs(e) > vec2f(1.))) { break; } let u2 = e * vec2f(.5, -.5) + .5; let zz = lejos(textureLoad(tPro, vec2i(u2 * M.tam.xy), 0)); if (zz < c4.w && zz > c4.w - s * .35 - 2.) { re = textureSampleLevel(tCol, sFij, u2, 0.).rgb; ok = 1.; break; } s *= paso; }
  if (ok < .5) { let al = smoothstep(.05, .8, Rr.y); re = mix(vec3f(.16, .19, .2) * factorInd(), re, al); }
  var L = mix(agua, re, fr) + brillo(N, V0, M.sol.xyz, .11 + .1 * agi, vec3f(.02)) * ESOL * PI * so;
  // espuma: hierve al pie y se va en tiras
  let e1 = textureSampleLevel(tRui, sRep, vec3f(pie / 31. - normalize(pie + .01) * T * .055, T * .035), 0.); let e2 = textureSampleLevel(tRui, sRep, vec3f(pie / 9.7 - normalize(pie + .01) * T * .12, T * .06), 0.);
  let esq = sat((exp(-max(rp - 11., 0.) / 15.) * 1.75 + (e1.a - .52) * 1.7 + (e2.a - .5) * .95 - .55 + smoothstep(1.4, 0., esp) * .5) * 1.5) * (exp(-rp / 120.) * .9 + .1); let lad = sat(dot(M.sol.xyz, N));
  L = mix(L, vec3f(.8) * (.7 + e2.b * .7) * (luzMedia(v.p) * factorInd() * mix(1.5, 3., agi) + ESOL * so * lad * .8), sat(esq) * .92);
  return Sale(vec4f(conBruma(L, uv, z), 1.), vec4f(vel(v.p, v.p), -1., 1.));
}`;
