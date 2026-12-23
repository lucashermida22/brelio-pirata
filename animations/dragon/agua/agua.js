// Agua de la cascada: cortina, estallido al paso del dragón, gotas, bruma del choque y agua de las alas.
// WebGPU puro y sin dependencias. No guarda estado entre fotogramas: cada punto sale de una fórmula del
// segundo pedido, así que se puede saltar a cualquier momento. Cómo se usa y cómo funciona, en LEEME.md.
import { HEBRAS, REDUCE, LAMINAS, PIE, BOCANADAS, COLS, FILAS, CAPAS, LADO } from './laminas.js';

const COMUN = /* wgsl */`
struct F {
  vp: mat4x4f,
  ojo: vec4f,      // xyz, w = segundos de agua
  sol: vec4f,      // hacia el sol, w = obturador en segundos de agua
  solc: vec4f,     // luz del sol, w = profundidad invertida (1) o normal (0)
  cielo: vec4f,    // luz ambiente, w = distancia que separa las dos capas
  tam: vec4f,      // ancho y alto de la capa de agua, ancho y alto de la bruma
  labio: vec4f,    // x, y, z del labio, w = ancho
  fis: vec4f,      // g, freno, empuje hacia delante, píxeles por metro a un metro
  s: vec4f,        // rango de etiquetas del mapa de golpes, inicio y duración de los golpes
  x: vec4f,        // rango en x del mapa, etiqueta de la rotura, volumen de la luz (semilado)
  lc: vec4f,       // centro del volumen de luz, w = primer hilo que no es de ala
  lu: vec4f, lv: vec4f,     // ejes de la luz; w = altura de la primera y de la última fila de láminas
  cur: vec4f,      // primera etiqueta de la cortina, puntos por segundo, opacidad por punto, primera fila
  est: vec4f,      // etiqueta inicial, 1 si lo grueso de la rotura son trozos (rotura.js), opacidad por punto, cuánto pintan los puntos de la cortina sin romper (1 sin láminas)
  hil: vec4f,      // etiqueta inicial, puntos por segundo, opacidad por punto, número de hilos
  hp: vec4f,       // hilos: inicio en segundos del plano, muestras por segundo, muestras, 1/400
  org: vec4f,      // xyz del origen, w = última etiqueta del mapa
  slo: vec4f, shi: vec4f,   // caja del sol de la montaña
  cab: vec4f, tor: vec4f,   // cabeza y torso del dragón; cab.w = 1 si está, tor.w = profundidad justo detrás de él
  rec: vec4f,      // de lejos bastan menos puntos: cuántos de cada 1024 de cortina, y cuánto tapa de más cada uno (cortina, estallido); w = segundos que se ve lo golpeado
};
@group(0) @binding(0) var<uniform> f: F;
@group(0) @binding(1) var ruido: texture_3d<f32>;
@group(0) @binding(2) var rep: sampler;
@group(0) @binding(3) var fijo: sampler;
@group(0) @binding(4) var golpe: texture_2d<f32>;     // xyz velocidad de salida, w instante
@group(0) @binding(5) var hilos: texture_2d<f32>;     // recorrido de cada hilo, ya en metros
@group(0) @binding(6) var reloj: texture_2d<f32>;     // segundos de agua -> segundos del plano
@group(0) @binding(7) var montana: texture_3d<f32>;
@group(0) @binding(9) var celdas: texture_2d<u32>;    // celdas del mapa de golpes que el dragón toca
@group(0) @binding(8) var mapa: texture_2d<f32>;      // movimiento y caudal de la cortina, calculados al cargar (ver MAPA)

struct P { p: vec3f, v: vec3f, o: f32, r: f32, c: u32, b: f32 };   // sitio, velocidad, opacidad, radio de gota, clase

fn h3(a: vec3u) -> vec3f {
  var v = a * 1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> vec3u(16u);
  v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return vec3f(v >> vec3u(8u)) / 16777216.;
}
fn tapado(p: f32, z: f32) -> bool { if (f.solc.w > .5) { return p < z; } return p > z; }
fn gau(h: vec3f) -> vec2f { let r = sqrt(-2.*log(max(h.x, 1e-6))); return r*vec2f(cos(6.2832*h.y), sin(6.2832*h.y)); }
fn n3(p: vec3f) -> vec3f { return textureSampleLevel(ruido, rep, p, 0.).xyz; }
// caída con freno del aire: sitio respecto al labio tras a segundos
fn cae(a: f32) -> vec3f { let k = f.fis.y; let e = (1.-exp(-k*a))/k; return vec3f(0., -f.fis.x/k*(a-e), f.fis.z*e); }
fn vcae(a: f32) -> vec3f { let k = f.fis.y; let q = exp(-k*a); return vec3f(0., -f.fis.x/k*(1.-q), f.fis.z*q); }

// aire limpio alrededor del dragón: lo que cruzaría por delante de la cabeza y el torso se aparta
fn limpia(p: vec3f) -> f32 {
  let a = f.cab.xyz-f.ojo.xyz; let D = length(a); let e = a/D; let v = p-f.ojo.xyz; let z = dot(v, e); if (f.cab.w < .5 || z < .5) { return 1.; }
  let q = v*D/z-a; let b = f.tor.xyz-f.ojo.xyz; let t = b*D/max(dot(b, e), .5)-a; let u = clamp(dot(q, t)/max(dot(t, t), .01), 0., 1.);
  let l = length(q-t*u); let r = 4.+n3(vec3f(p.xy*.021, f.ojo.w*.05)).x*3.+n3(vec3f(p.xy*.07, f.ojo.w*.09)).y*1.6;
  // por detrás queda el boquete, con el borde roto y la roca oscura al fondo
  return mix(mix(.26, 1., smoothstep(r-1., r+3., l)), mix(.07, 1., smoothstep(1.2, 6.5, l)), smoothstep(9., -1., z-D));
}

fn enMapa(x: f32, s: f32, mitad: f32) -> vec4f { let v = clamp((s+12.)/(f.org.w+12.), .001, .999); return textureSampleLevel(mapa, fijo, vec2f((x-f.labio.x)/(f.labio.w+8.)+.5, v*.5+mitad), 0.); }
// un trozo de agua (x en el labio, hueco en grosor, etiqueta = instante en que salió del labio)
fn trozo(x: f32, zo: f32, s: f32, w: f32, h: vec3f, op: f32) -> P {
  var q: P; let a = w-s; q.o = op; q.r = 0.; q.c = 0u; q.b = 0.;
  let mb = enMapa(x, s, .5); let labio = mb.z;
  if (a <= 0.) {     // aún no ha caído: resbala por encima de la roca, en capa fina
    if (a < -1.6) { q.o = 0.; return q; } let u = -a; let fina = (zo/2.2+.5);
    q.p = vec3f(x+n3(vec3f(x*.3, s*2., .1)).x*.3, f.labio.y+labio*.35+.12+fina*.45+u*u*.5, f.labio.z+labio-u*(f.fis.z*(1.+u))); q.v = vec3f(0., -u, f.fis.z*(1.+2.*u)); q.o = op*.05*smoothstep(1.6, .9, u); return q;
  }
  // la cortina se rasga sola: empujones suaves que crecen al caer
  let m = vec3f(x, s*30., zo);
  let abre = 1.-exp(-.35*a);
  let d = enMapa(x+zo*.5, s+zo*.012, 0.).xyz + (h.yzx-.5)*vec3f(.12, .3, .12);
  // los grumos no caen todos igual de deprisa: unos se adelantan y otros se quedan
  let ade = vec3f(0., mb.x*abre*abre, 0.);
  let uv = vec2f((x-f.x.x)/(f.x.y-f.x.x), (s-f.s.x)/(f.s.y-f.s.x));
  var te = 1e9; var vs = vec3f(0.);
  if (all(uv > vec2f(0.)) && all(uv < vec2f(1.))) {
    let g = textureLoad(golpe, vec2i(uv*vec2f(textureDimensions(golpe))+(h.xy-.5)*1.2), 0);
    if (g.w < 1e3) { te = g.w - zo*.03; vs = g.xyz; }
  }
  // al volcarse aún es una lámina clara: solo blanquea cuando se rompe y se mezcla con aire
  q.o = op*mix(.05, 1., smoothstep(.15, 2.9+h.y, a+labio*.3));
  let sale = smoothstep(0., 1.4, a); let base = vec3f(x, f.labio.y+labio*.35*(1.-sale)+mix(.12+(zo/2.2+.5)*.45, 0., sale), f.labio.z+labio*(1.-sale)+zo*sale*(.35+.65*abre));
  if (w < te) { q.p = base + cae(a) + d*abre + ade; q.v = vcae(a); return q; }
  // ya la ha golpeado: sale con la velocidad horneada, más remolinos que la estiran en láminas e hilos
  let ae = te-s; let pe = base + cae(ae) + d*(1.-exp(-.35*ae)) + ade; let vf = vcae(ae); let b = w-te; if (b > f.rec.w) { q.o = 0.; return q; }     // para entonces ya es aire
  q.b = b; let fu = clamp(length(vs-vf)/26., 0., 1.);
  let t = h.z; var k = mix(.32, 1.1, t*t*3.); q.c = 1u; var pol = .35;
  if (t > .55) { k = mix(1.3, 5., (t-.55)/.45); q.c = 2u; pol = 1.6; }
  let g1 = gau(h.xyz); let g2 = gau(h.yxz+vec3f(.013, .37, 0.));
  let dv = n3(m*vec3f(.05, .05, .11)+.17)*vec3f(17., 17., 13.) + n3(m*vec3f(.19, .19, .3)+.51)*vec3f(9.) + n3(m*vec3f(.71, .71, .8))*3.6 + vec3f(g1, g2.x)*pol*.55;
  let v0 = vs + dv*fu;
  let e = (1.-exp(-k*b))/k; let aire = vs*.1*exp(-b*.4) + vec3f(0., -vf.y*-.05, .6); let vt = vec3f(0., -f.fis.x/k, 0.);
  q.p = pe + v0*e + (aire+vt)*(b-e); q.v = v0*exp(-k*b) + (aire+vt)*(1.-exp(-k*b));
  // el agua deshecha tapa más al principio y se va aclarando
  q.o = q.o*mix(1., select(2., 2.4, q.c == 2u), fu)*exp(-b*select(.35, .65, q.c == 2u));
  q.r = select(0., mix(.021, .005, t/.5), t < .5); q.o *= limpia(q.p)*smoothstep(f.rec.w, f.rec.w*.27, b); return q;
}
// el número de punto fija su etiqueta (corrida 20 s para que nunca sea negativa)
// qué punto toca: el recorte quita siempre los mismos, así no parpadea
fn cual(i0: u32, tipo: u32, j: u32) -> u32 { if (tipo != 0u) { return i0+j; } let k = u32(f.rec.x); return i0+(j/k)*1024u+j%k; }
fn etiq(i: u32, porS: f32) -> f32 { return f32(i >> 10u)*1024./porS-20.+f32(i & 1023u)/porS; }
fn cortina(i: u32, w: f32) -> P {
  let s0 = etiq(i, f.cur.y); let h = h3(vec3u(i, 7u, 1u)); let hb = h3(vec3u(i, 11u, 5u)); var x: f32; var s: f32; let W = f.labio.w;
  var o = f.cur.z*f.rec.y;
  if (h.x < .6) {     // cometas: cabeza densa y cola que se queda atrás
    let n = select(340u, 52u, h.x < .3); let j = i/n; let c = h3(vec3u(j, n, 3u)); let g = gau(h3(vec3u(i, 3u, 9u)));
    // pocas grandes y muchas menudas: si todas miden lo mismo, la cortina parece pelo
    let ta = h3(vec3u(j, n, 29u)); let cola = -log(max(hb.x, 1e-4)); let gr = select(.8, .3, n == 52u)*mix(.45, 2.6, ta.x*ta.x*ta.x); o *= mix(1.5, .35, ta.y)*mix(.75, 1.25, ta.x);
    s = etiq(j*n, f.cur.y) + c.z*.05 + cola*.085*gr*(.5+c.y);
    x = (c.x-.5)*W*.98 + g.x*(.16+.3*min(cola, 3.))*gr*(.5+1.3*c.y);
  } else { s = s0; x = (hb.x-.5)*W; o *= 1.1; }
  o *= enMapa(x+f.labio.x, s, .5).y;     // caudal: columnas espesas y claros
  return trozo(x+f.labio.x, (hb.y-.5+hb.z-.5)*2.2, s, w, h3(vec3u(i, 23u, 2u)), o);
}
const POR = 5u;
fn estallido(i: u32, w: f32) -> P {
  let h = h3(vec3u(i, 41u, 8u)); // solo se siembra en lo que el dragón golpea, y las celdas van por orden de golpe
  let ce = textureLoad(celdas, vec2i(vec2u((i/POR) & 255u, (i/POR) >> 8u)), 0).xy; let tg = vec2f(textureDimensions(golpe));
  let s = mix(f.s.x, f.s.y, (f32(ce.y)+h.z)/tg.y); let x = mix(f.x.x, f.x.y, (f32(ce.x)+h.x)/tg.x);
  let dens = clamp(.6+n3(vec3f(x*.09, s*2.7, h.y*.2)).x*2.2+n3(vec3f(x*.27, s*6.1, h.y*.3)).y*1.3, .03, 3.);
  var q = trozo(x, (h.y-.5)*2.6, s, w, h3(vec3u(i, 43u, 6u)), f.est.z*f.rec.z*dens); if (q.c == 0u) { q.o = 0.; } q.o *= select(1., .55, q.c == 2u); return q;
}
fn via(h: f32, m: f32) -> vec3f { let u = textureDimensions(hilos); let a = clamp(m, 0., f32(u.x)-1.001); let j = vec2i(i32(a), i32(h)); return mix(textureLoad(hilos, j, 0).xyz, textureLoad(hilos, j+vec2i(1, 0), 0).xyz, fract(a)); }
fn hilo(i: u32, w: f32) -> P {
  var q: P; let te = etiq(i, f.hil.y); let b = w-te; q.o = 0.; if (b < 0. || te < f.x.z) { return q; }
  let h = h3(vec3u(i, 71u, 4u)); let g = h3(vec3u(i, 73u, 9u)); var id = floor(h.x*f.hil.w); var u = 0.;
  let ala = id < f.lc.w; if (ala && id < f.lc.w-1.5) { u = h.y; }
  // el agua no gotea pareja: se junta en hebras
  let he = h3(vec3u(u32(id), 5u, 5u)); let pul = n3(vec3f(id*.047+u*.047, te*1.7, he.x*.1)).x + n3(vec3f(id*.21+u*.21, te*3.1, .6)).y*.7;
  let rel = textureSampleLevel(reloj, fijo, vec2f((te+.0)/f.hp.w, .5), 0.); let m = (rel.x-f.hp.x)*f.hp.y;
  let p0 = mix(via(id, m), via(id+select(0., 1., u > 0.), m), u); let p1 = mix(via(id, m+.5), via(id+select(0., 1., u > 0.), m+.5), u);
  if (distance(via(id, m), via(id+1., m)) > .9) { return q; }
  let vel = (p1-p0)*2.*f.hp.y*rel.y; if (p0.z < f.labio.z+4.2) { return q; }
  let sec = exp(-(te-f.x.z)*select(.9, .5, ala)); let k = mix(.3, 1.3, h.z*h.z);
  let v0 = vel*.93 + n3(vec3f(id*.047+u*.047, te*2.3, .1))*vec3f(1.5, 1.2, 1.5) + n3(vec3f(id*.31+u*.31, te*7., .8))*.6 + (g-.5)*.22;
  let e = (1.-exp(-k*b))/k; let vt = vec3f(0., -f.fis.x/k, 0.)+vel*.12;
  q.p = p0+v0*e+vt*(b-e); q.v = v0*exp(-k*b)+vt*(1.-exp(-k*b)); q.c = 1u; q.b = b;
  q.o = f.hil.z*select(.3, 1., ala)*clamp(pul*2.6+.25, 0., 2.)*sec*exp(-b*.8)*step(b, 2.6); q.r = mix(.011, .003, h.z)*step(.12, pul*2.6+.25); return q;
}
fn punto(i: u32, tipo: u32, w: f32) -> P { if (tipo == 0u) { return cortina(i, w); } if (tipo == 1u) { return estallido(i, w); } return hilo(i, w); }
fn solHorneado(p: vec3f) -> f32 { let u = (p-f.slo.xyz)/(f.shi.xyz-f.slo.xyz); return textureSampleLevel(montana, fijo, u, 0.).x; }
fn aluz(p: vec3f) -> vec3f { let d = p-f.lc.xyz; return vec3f(dot(d, f.lu.xyz), dot(d, f.lv.xyz), -dot(d, f.sol.xyz))/f.x.w*.5+.5; }
`;
// La cortina no cambia de forma mientras cae: su ruido depende de x y de la etiqueta. Se calcula una vez.
const MW = 256, MH = 4096;
const MAPA = /* wgsl */`
@group(1) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn mapea(@builtin(global_invocation_id) g: vec3u) {
  let u = (vec2f(g.xy)+.5)/vec2f(${MW}., ${MH}.); let W = f.labio.w; let xr = (u.x-.5)*(W+8.); let x = xr+f.labio.x; let abajo = u.y >= .5; let s = fract(u.y*2.)*(f.org.w+12.)-12.;
  if (!abajo) { let m = vec3f(x, s*30., 0.); textureStore(sale, g.xy, vec4f(n3(m*vec3f(.031, .0055, .05)+vec3f(0., 0., .3))*vec3f(1.7, 1.5, 1.1) + n3(m*vec3f(.13, .017, .16))*vec3f(.75, .9, .6) + n3(m*vec3f(.47, .05, .4))*vec3f(.3, .3, .25) + n3(m*vec3f(1.6, .11, .9))*vec3f(.11, .2, .1), 0.)); return; }
  let ade = n3(vec3f(x*.05, s*.7, .63)).z*4.+n3(vec3f(x*.17, s*1.9, .29)).x*1.4;
  let xs = xr + n3(vec3f(.4, s*.12, .9)).x*3.; let ca = n3(vec3f(xs*.035, s*.12, .77)).x*.75 + n3(vec3f(xs*.075, s*.3, .21)).y*.95 + n3(vec3f(xr*.21, s*.8, .43)).z*.8 + n3(vec3f(xr*.6, s*1.9, .13)).x*.6;
  let caudal = clamp(.88+ca*.7, .24, 1.7)*smoothstep(W*.5+.6, W*.5-2.4, abs(xr)+n3(vec3f(s*.3, .1, .4)).x*3.);
  textureStore(sale, g.xy, vec4f(ade, caudal, n3(vec3f(x*.09, .37, .2)).x*1.5 + n3(vec3f(x*.33, .71, .5)).x*.7, 0.));
}`;
const NL = 64, POR = 5;
const PUNTOS = /* wgsl */`
struct T { i0: u32, tipo: u32, n: u32, paso: u32 };
@group(1) @binding(0) var<uniform> t: T;
@group(1) @binding(1) var<storage, read_write> cap: array<atomic<u32>>;
@group(1) @binding(2) var prof: texture_depth_2d;
@group(1) @binding(3) var luz: texture_3d<f32>;
@compute @workgroup_size(128) fn pinta(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) nw: vec3u) {
  let j = g.x+g.y*nw.x*128u; if (j >= t.n) { return; }
  let i = cual(t.i0, t.tipo, j); var q = punto(i, t.tipo, f.ojo.w); if (q.c == 0u) { q.o *= f.est.w; } if (q.o <= .002) { return; }
  let c0 = f.vp*vec4f(q.p, 1.); if (c0.w < select(.4, 12., t.tipo == 2u)) { return; }     // de cerca, lo que escurre ya se ve gota a gota
  let n0 = c0.xy/c0.w; if (any(abs(n0) > vec2f(1.08))) { return; }
  let h = h3(vec3u(i, 97u, t.tipo)); let W = u32(f.tam.x); let H = u32(f.tam.y); let nc = W*H;
  // luz: sombra propia del agua y del dragón, y la de la montaña
  let l = textureSampleLevel(luz, fijo, aluz(q.p+(h-.5)*.9), 0.);
  let v = normalize(q.p-f.ojo.xyz); let mu = dot(v, f.sol.xyz); let ga = .55;
  let fase = min(.42+.30*(1.-ga*ga)/pow(1.+ga*ga-2.*ga*mu, 1.5), 1.5);
  let ls = solAgua(q.p)*(exp(-l.x)*fase*.8+exp(-l.x*.22)*.16);
  let la = .22+.78*exp(-l.y*.42);
  let pxm = f.fis.w/c0.w; let ab = select(.045*smoothstep(26., 18., c0.w), select(.05+.34*(1.-exp(-1.6*q.b)), .02+.05*q.b, t.tipo == 2u), q.c > 0u)*pxm; // lo que cruza por delante de las alas no las vela
  if (t.tipo < 2u && f.cab.w > .5) { let zd = textureLoad(prof, vec2i(clamp(n0*vec2f(.5, -.5)+.5, vec2f(0.), vec2f(.9999))*vec2f(textureDimensions(prof))), 0); if (tapado(f.tor.w, zd)) { q.o *= select(mix(1., .2, smoothstep(.02, .4, f.ojo.w-f.x.z)), .14, q.c > 0u); } }
  let tau = min(q.o*pxm*pxm, 14.)*select(smoothstep(1.5, 9., c0.w), .5*smoothstep(12., 32., c0.w), t.tipo == 2u);           // de m² a opacidad en un píxel
  let lejos = u32(c0.w > f.cielo.w); let cer = select(0., smoothstep(1.2, 5., ab), q.c > 0u);
  let c1 = f.vp*vec4f(q.p-q.v*f.sol.w, 1.); let n1 = c1.xy/max(c1.w, .4);
  let largo = length((n1-n0)*f.tam.xy*.5); var ns = clamp(u32(largo/1.3)+1u, 1u, 5u); if (ab > .7) { ns = max(ns, select(3u, 5u, ab > 2.)); }
  let dp = vec2f(textureDimensions(prof)); let tope = mix(3., .14, smoothstep(.7, 3., ab));      // un punto suelto no puede brillar como una mancha
  for (var k = 0u; k < ns; k++) {
    let u = (f32(k)+h.z)/f32(ns); let n = mix(n0, n1, u); var uv = vec2f(n.x*.5+.5, .5-n.y*.5); if (ab > .7) { uv += gau(h3(vec3u(i, k, 201u)))*ab/f.tam.xy; } let zz = mix(c0.z/c0.w, c1.z/c1.w, u);
    if (any(uv < vec2f(0.)) || any(uv >= vec2f(1.))) { continue; }
    let z = textureLoad(prof, vec2i(uv*dp), 0); if (tapado(zz, z)) { continue; }
    let px = vec2u(uv*f.tam.xy); let o = (px.y*W+px.x+lejos*nc)*3u; let a = min(tau*(1.-cer)/f32(ns), tope)*512.;
    if (cer < .98) { atomicAdd(&cap[o], u32(a+h.x)); let so = u32(a*ls+h.y); if (so > 0u) { atomicAdd(&cap[o+1u], so); } atomicAdd(&cap[o+2u], u32(a*la+h.x)); }
    let nie = select(select(0., 1., cer > .25)+select(0., 4., cer <= .25 && (i & 3u) == 0u), select(0., .5, cer > .25), f.est.y > .5);     // con trozos basta un velo: la bruma borrosa, de cerca, parecía humo
    if (q.c > 0u && k == 0u && nie > 0.) {     // bruma: lo más fino, a baja resolución y desenfocado
      let j2 = vec2f(gau(h.yzx)*clamp(ab*.2, 2.2, 9.))+uv*f.tam.zw; if (all(j2 >= vec2f(0.)) && all(j2 < f.tam.zw)) { let pb = vec2u(j2); let ob = nc*6u+(pb.y*u32(f.tam.z)+pb.x)*3u; let ab = min(q.o*pxm*pxm, 30.)*nie*smoothstep(2., 10., c0.w)*max(cer, select(0., .5, q.c == 2u))*(f.tam.z*f.tam.w)/(f.tam.x*f.tam.y)*512.*16.;
        atomicAdd(&cap[ob], u32(ab+h.x)); atomicAdd(&cap[ob+1u], u32(ab*ls+h.y)); atomicAdd(&cap[ob+2u], u32(ab*la+h.z)); }
    }
  }
}`;
const LUZ = /* wgsl */`
struct T { i0: u32, tipo: u32, n: u32, paso: u32 };
@group(1) @binding(0) var<uniform> t: T;
@group(1) @binding(1) var<storage, read_write> cel: array<atomic<u32>>;
@group(1) @binding(2) var<storage, read> bul: array<vec4f>;
@group(1) @binding(3) var sale: texture_storage_3d<rgba16float, write>;
const N = ${NL};
fn deja(p: vec3f, o: f32, h: vec3f) { let c = vec3i(floor(aluz(p)*f32(N)+h-.5)); if (any(c < vec3i(0)) || any(c >= vec3i(N))) { return; } atomicAdd(&cel[u32(c.x+N*(c.y+N*c.z))], u32(o*4096.+h.x)); }
@compute @workgroup_size(128) fn siembra(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) nw: vec3u) {
  let j = (g.x+g.y*nw.x*128u)*t.paso; if (j >= t.n) { return; } let i = cual(t.i0, t.tipo, j); let q = punto(i, t.tipo, f.ojo.w); if (q.o <= .002) { return; }
  deja(q.p, q.o*f32(t.paso), h3(vec3u(i, 5u, 77u)));
}
@compute @workgroup_size(64) fn cuerpo(@builtin(global_invocation_id) g: vec3u) {     // el dragón también da sombra al agua
  let i = g.x; let n = arrayLength(&bul); if (i >= n*40u) { return; } let h = h3(vec3u(i, 1u, 2u)); let h2 = h3(vec3u(i, 9u, 2u)); deja(bul[i/40u].xyz+(h-.5)*vec3f(1.5, .5, 1.5), .09, h2);
}
@group(1) @binding(4) var<storage, read_write> cie: array<f32>;
@compute @workgroup_size(8, 8) fn arriba(@builtin(global_invocation_id) g: vec3u) {      // cuánta agua hay por encima de cada celda
  let lado = 2.*f.x.w/f32(N); var s = 0.; for (var y = N-1; y >= 0; y--) { let k = u32(i32(g.x)+N*(y+N*i32(g.y))); let d = f32(atomicLoad(&cel[k]))/4096./(lado*lado); cie[k] = s+d*.5; s = s*.93+d; }
}
fn ci(c: vec3i) -> f32 { let q = clamp(c, vec3i(0), vec3i(N-1)); return cie[u32(q.x+N*(q.y+N*q.z))]; }
fn v(c: vec3i) -> f32 { if (any(c < vec3i(0)) || any(c >= vec3i(N))) { return 0.; } return f32(atomicLoad(&cel[u32(c.x+N*(c.y+N*c.z))]))/4096.; }
@compute @workgroup_size(8, 8) fn suma(@builtin(global_invocation_id) g: vec3u) {
  let lado = 2.*f.x.w/f32(N); let ar = 1./(lado*lado); var s = 0.; let c = vec3i(g);
  for (var z = 0; z < N; z++) {
    let q = vec3i(c.xy, z); let d = (v(q)*2.+v(q+vec3i(1,0,0))+v(q-vec3i(1,0,0))+v(q+vec3i(0,1,0))+v(q-vec3i(0,1,0)))/6.*ar;
    let cerca = (v(q+vec3i(0,0,1))+v(q-vec3i(0,0,1))+v(q+vec3i(2,0,0))+v(q-vec3i(2,0,0))+v(q+vec3i(0,2,0))+v(q-vec3i(0,2,0)))*ar/6.;
    textureStore(sale, q, vec4f(s+d*.5, (d+cerca)*.6+(ci(q)*2.+ci(q+vec3i(1,0,0))+ci(q-vec3i(1,0,0))+ci(q+vec3i(0,0,1))+ci(q-vec3i(0,0,1)))/6., 0., 0.)); s += d;
  }
}`;
const REUNE = /* wgsl */`
@group(1) @binding(0) var<storage, read_write> cap: array<u32>;
@group(1) @binding(1) var a: texture_storage_2d<rgba16float, write>;
@group(1) @binding(2) var b: texture_storage_2d<rgba16float, write>;
@group(1) @binding(3) var c: texture_storage_2d<rgba16float, write>;
fn lee(p: vec2i, t: vec2i, base: u32) -> vec3f { let q = clamp(p, vec2i(0), t-1); let o = base+u32(q.y*t.x+q.x)*3u; return vec3f(f32(cap[o]), f32(cap[o+1u]), f32(cap[o+2u]))/512.; }
fn filtra(p: vec2i, t: vec2i, base: u32) -> vec4f {
  // donde hay pocos puntos se abre el filtro; donde hay muchos se queda nítido
  var e = vec3f(0.); for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) { let w = f32((2-abs(x))*(2-abs(y)))/16.; e += lee(p+vec2i(x, y), t, base)*w; } }
  if (e.x > 3.) { return vec4f(e, 0.); }
  var m = vec3f(0.); var n = 0.; for (var y = -2; y < 3; y++) { for (var x = -2; x < 3; x++) { let w = exp(-f32(x*x+y*y)/3.4); n += w; m += lee(p+vec2i(x, y), t, base)*w; } } m /= n;
  let r = mix(m, e, smoothstep(.2, 2.5, m.x)); return vec4f(r, 0.);
}
@compute @workgroup_size(8, 8) fn nitido(@builtin(global_invocation_id) g: vec3u) {
  let t = vec2i(f.tam.xy); let p = vec2i(g.xy); if (any(p >= t)) { return; }
  textureStore(a, p, filtra(p, t, 0u)); textureStore(b, p, filtra(p, t, u32(t.x*t.y)*3u));
}
@compute @workgroup_size(8, 8) fn bruma(@builtin(global_invocation_id) g: vec3u) {
  let t = vec2i(f.tam.zw); let p = vec2i(g.xy); if (any(p >= t)) { return; } var e = vec3f(0.); var n = 0.;
  for (var y = -4; y < 5; y++) { for (var x = -4; x < 5; x++) { let w = exp(-f32(x*x+y*y)/9.); n += w; e += lee(p+vec2i(x, y), t, u32(f.tam.x*f.tam.y)*6u)*w; } }
  textureStore(c, p, vec4f(e/n/16., 0.));
}`;
const JUNTA = /* wgsl */`
@group(1) @binding(0) var a: texture_2d<f32>;
@group(1) @binding(1) var b: texture_2d<f32>;
@group(1) @binding(2) var c: texture_2d<f32>;
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i & 1u)*4.-1., f32(i >> 1u)*4.-1.); return V(vec4f(q, 0., 1.), vec2f(q.x*.5+.5, .5-q.y*.5)); }
fn capa(d: vec3f, bajo: vec4f) -> vec4f { let o = max(d.x, 1e-4); let al = 1.-exp(-d.x); let L = f.solc.rgb*(d.y/o)+f.cielo.rgb*(d.z/o); return vec4f(L*al, al)+bajo*(1.-al); }
@fragment fn fs(v: V) -> Sale {
  let A = textureSampleLevel(a, fijo, v.uv, 0.).xyz; let B = textureSampleLevel(b, fijo, v.uv, 0.).xyz; let C = textureSampleLevel(c, fijo, v.uv, 0.).xyz;
  let r = capa(A, capa(C, capa(B, vec4f(0.)))); if (r.a < .002) { discard; }
  // casi todo lo que se ve en esta capa cae con la cortina: ese es su movimiento
  let n = v.uv*vec2f(2., -2.)+vec2f(-1., 1.); let T = transpose(f.vp); let u = (T[0]-n.x*T[3]).xyz; let e = (T[1]-n.y*T[3]).xyz; var d = cross(u, e); d *= sign(dot(d, T[3].xyz));
  let k = (f.labio.z+5.4-f.ojo.z)/d.z; let q = f.ojo.xyz+d*k; let y = f.labio.y-q.y; if (k <= 0. || y < 0.) { return sale(r, v.uv, f.cielo.w); }
  return saleM(r, v.uv, f.cielo.w, q, vec3f(0., -min(sqrt(2.*f.fis.x*y), f.fis.x/f.fis.y*.85), 0.));
}`;
const GOTAS = /* wgsl */`
struct T { i0: u32, tipo: u32, n: u32, paso: u32 };
@group(1) @binding(0) var<uniform> t: T;
@group(1) @binding(1) var prof: texture_depth_2d;
@group(1) @binding(2) var luz: texture_3d<f32>;
@group(1) @binding(3) var fondo: texture_2d<f32>;
struct V { @builtin(position) p: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) l: vec4f, @location(2) @interpolate(flat) m: vec4f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  var o: V; o.p = vec4f(0., 0., -9., 1.); let i = t.i0+ii*t.paso; let q = punto(i, t.tipo, f.ojo.w); if (q.o <= .0008 || q.r <= 0.) { return o; }
  let c = f.vp*vec4f(q.p, 1.); if (c.w < .9) { return o; } let n = c.xy/c.w; if (any(abs(n) > vec2f(1.1))) { return o; }
  let dp = vec2f(textureDimensions(prof)); let zz = c.z/c.w; let h = h3(vec3u(i, 13u, 31u));
  let uv = vec2f(n.x*.5+.5, .5-n.y*.5); let z = textureLoad(prof, vec2i(clamp(uv, vec2f(0.), vec2f(.9999))*dp), 0); if (tapado(zz, z)) { return o; }
  let c1 = f.vp*vec4f(q.p-q.v*f.sol.w, 1.); let asp = vec2f(dp.x/dp.y, 1.); var e = (c1.xy/max(c1.w, .3)-n)*asp; let L = length(e); e = select(vec2f(0., 1.), e/L, L > 1e-5);
  let rm = q.r*(.35+1.6*h.x*h.x*h.x); let pix = 2./dp.y; let rr = rm*f.fis.w*2./f.tam.y/c.w; let r = max(rr, pix*.75); let k = vec2f(f32(vi & 1u)*2.-1., f32(vi >> 1u)*2.-1.);
  let me = L*.5; let pl = e*(k.x*(r+me)+me)+vec2f(-e.y, e.x)*k.y*r; o.p = vec4f((n+pl/asp)*c.w, c.z, c.w);
  o.q = vec2f(k.x*(r+me)/r, k.y); let l = textureSampleLevel(luz, fijo, aluz(q.p), 0.); let mu = dot(normalize(q.p-f.ojo.xyz), f.sol.xyz);
  o.l = vec4f(solAgua(q.p)*exp(-l.x), .3+.7*exp(-l.y*.42), mu, h.y); o.m = vec4f(me/r, min(rr/r, 1.)*min(rr/r, 1.)*r*2./(r+me)*1.2, r, c.w); return o;
}
@fragment fn fs(v: V) -> Sale {
  let x = max(abs(v.q.x)-v.m.x, 0.); let cola = clamp((v.q.x+v.m.x)/(2.*v.m.x+.001), 0., 1.)*smoothstep(.3, 2., v.m.x); let yy = v.q.y/(1.-.72*cola); let d2 = x*x+yy*yy; if (d2 > 1.) { discard; }
  let n = vec3f(x*sign(v.q.x), yy, sqrt(1.-d2)); let gr = smoothstep(1.5, 5., v.m.z*.5*f32(textureDimensions(fondo).y)); let uv = v.p.xy/vec2f(textureDimensions(fondo));
  // una gota enseña el mundo del revés; el borde refleja el cielo y el sol asoma como un punto
  let bg = textureSampleLevel(fondo, fijo, clamp(uv-n.xy*vec2f(.09, .16)*(.4+d2), vec2f(.002), vec2f(.998)), 0.).rgb;
  let fr = .03+.97*pow(1.-n.z, 4.); let br = pow(max(0., 1.-distance(n.xy, vec2f(-.45, .4))*1.35), 3.);
  let c = bg*(1.-fr)*mix(.35, .95, gr) + f.cielo.rgb*v.l.y*(fr*.8+mix(.62, .06+.35*smoothstep(.2, .9, n.y*sign(.5-uv.y+.5)), gr)) + f.solc.rgb*v.l.x*(br*mix(1.2, 3.5, gr)+mix(.16, .02, gr)+.5*pow(max(v.l.z, 0.), 6.));
  let al = clamp(v.m.y, 0., 1.)*smoothstep(1., .6, d2)*mix(1., .55+.45*d2, gr); return sale(vec4f(c*al, al), uv, v.m.w);
}`;

const inv16 = (v) => { const s = v & 0x8000 ? -1 : 1, e = v >> 10 & 31, m = v & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
const aF = new Float32Array(1), aU = new Uint32Array(aF.buffer);
const med = (x) => { aF[0] = x; const u = aU[0], s = u >>> 16 & 0x8000, e = (u >>> 23 & 255) - 112, m = u >>> 13 & 1023; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | e << 10 | m; };
const mult = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return r; };

// Cómo sale el color. Un motor puede cambiarlo (su bruma, su capa de movimiento): ver motor/agua.js.
const SALE = /* wgsl */`fn solAgua(p: vec3f) -> f32 { return solHorneado(p); }
struct Sale { @location(0) c: vec4f };
fn sale(c: vec4f, uv: vec2f, z: f32) -> Sale { return Sale(c); }
fn saleM(c: vec4f, uv: vec2f, z: f32, p: vec3f, v: vec3f) -> Sale { return Sale(c); }     // p y v: sitio y velocidad del agua, para quien lleve capa de movimiento\n`;
const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };

/** Lee agua.bin (gzip) y prepara todo. `calidad`: 1 = plena; 0,5 = la mitad de puntos. `escala`: resolución de la capa de agua. */
export async function creaAgua(dev, { base = './', ancho, alto, calidad = 1, escala = .5, invertida = false, cortina = true, laminas = true, estallido = true, espuma, datos, anfitrion = {}, rotura } = {}) {
  let bruto = datos || await (await fetch(new URL('agua.bin', new URL(base, globalThis.location?.href)))).arrayBuffer();
  const u8 = new Uint8Array(bruto); if (u8[0] === 0x1f && u8[1] === 0x8b) bruto = await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const nc = new DataView(bruto).getUint32(0, true), C = JSON.parse(new TextDecoder().decode(new Uint8Array(bruto, 4, nc)));
  const TA = { '<u2': Uint16Array, '|i1': Int8Array, '<i2': Int16Array, '|u1': Uint8Array }, bl = {};
  for (const [k, b] of Object.entries(C.bloques)) bl[k] = Object.assign(new TA[b.tipo](bruto, 4 + nc + b.o, b.n), { forma: b.forma });
  const TU = GPUTextureUsage, BU = GPUBufferUsage, tex = (size, format, usage, dimension = '2d') => dev.createTexture({ size, format, usage, dimension });
  const sube = (size, format, d, fila, dim) => { const t = tex(size, format, TU.TEXTURE_BINDING | TU.COPY_DST, dim); dev.queue.writeTexture({ texture: t }, d, { bytesPerRow: fila, rowsPerImage: size[1] }, size); return t; };
  // mapa de golpes: velocidad de salida e instante
  const [NS, NX] = bl.golpe.forma, G = new Uint16Array(NS * NX * 4);
  for (let i = 0; i < NS * NX; i++) { for (let k = 0; k < 3; k++) G[i * 4 + k] = med(bl.vel[i * 3 + k] / 127 * C.vmax); G[i * 4 + 3] = med(bl.golpe[i] === 65535 ? 5e4 : C.w[0] + bl.golpe[i] / 65000 * C.w[1]); }
  // recorridos: diferencias acumuladas
  const camino = (b) => { const [c, n, m] = b.forma, r = new Float32Array(n * m * 4); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < m; j++) { s += b[(k * n + i) * m + j]; r[(i * m + j) * 4 + k] = s / C.q + C.origen[k]; } } return { r, n, m }; };
  // celdas golpeadas, de la primera a la última
  const toca = []; for (let i = 0; i < NS * NX; i++) if (bl.golpe[i] !== 65535) toca.push(i); toca.sort((a, b) => bl.golpe[a] - bl.golpe[b]);
  const cuando = toca.map((i) => C.w[0] + bl.golpe[i] / 65000 * C.w[1]), CH = Math.ceil(toca.length / 256), Z = new Uint16Array(256 * CH * 2); toca.forEach((c, i) => { Z[i * 2] = c % NX; Z[i * 2 + 1] = c / NX | 0; });
  const van = (w) => { let a = 0, b = cuando.length; while (a < b) { const m = (a + b) >> 1; cuando[m] < w ? a = m + 1 : b = m; } return a; };
  const H = camino(bl.hilos), B = camino(bl.bulto);
  // reloj inverso: segundos de agua -> segundo del plano y cuánto corre
  const RW = 1024, wf = C.reloj[C.reloj.length - 1], R = new Uint16Array(RW * 4); let q = 0;
  for (let i = 0; i < RW; i++) { const w = (i + .5) / RW * wf; while (q < C.reloj.length - 2 && C.reloj[q + 1] < w) q++; const d = C.reloj[q + 1] - C.reloj[q]; R[i * 4] = med((q + (w - C.reloj[q]) / d) / 30); R[i * 4 + 1] = med(1 / 30 / d); }
  // ruido suave que se repite, 64³, tres canales
  const N = 64, ru = new Uint16Array(N ** 3 * 4), red = new Float32Array(16 ** 3 * 3); let se = 9; for (let i = 0; i < red.length; i++) { se = Math.imul(se ^ se >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let z = se; z = Math.imul(z ^ z >>> 12, 0x297a2d39); z ^= z >>> 15; red[i] = (z >>> 0) / 2147483648 - 1; }
  const bs = (t) => { const a = 1 - t; return [a * a * a / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6]; }, W4 = [0, 1, 2, 3].map((i) => bs(i / 4));
  { const paso = (src, dim) => { const r = new Float32Array(dim[0] * dim[1] * dim[2] * 3); return r; };
    // convolución B-spline cúbica separable: 16 -> 64 en cada eje
    let a = red, d = [16, 16, 16];
    for (let e = 0; e < 3; e++) { const nd = d.slice(); nd[e] = 64; const r = paso(a, nd), st = [1, d[0], d[0] * d[1]], ns = [1, nd[0], nd[0] * nd[1]];
      for (let z = 0; z < nd[2]; z++) for (let y = 0; y < nd[1]; y++) for (let x = 0; x < nd[0]; x++) { const p = [x, y, z], c = p[e] >> 2, w = W4[p[e] & 3], o = (x + y * ns[1] + z * ns[2]) * 3; p[e] = 0; const b = p[0] + p[1] * st[1] + p[2] * st[2];
        for (let k = 0; k < 4; k++) { const s = (b + ((c + k + 15) & 15) * st[e]) * 3; r[o] += a[s] * w[k]; r[o + 1] += a[s + 1] * w[k]; r[o + 2] += a[s + 2] * w[k]; } }
      a = r; d = nd; }
    for (let i = 0; i < N ** 3; i++) for (let k = 0; k < 3; k++) ru[i * 4 + k] = med(a[i * 3 + k] * 1.9); }
  const [sz, sy, sx] = bl.sol.forma;
  const T = {
    ruido: sube([N, N, N], 'rgba16float', ru, N * 8, '3d'), golpe: sube([NX, NS], 'rgba16float', G, NX * 8), hilos: sube([H.m, H.n], 'rgba32float', H.r, H.m * 16), reloj: sube([RW, 1], 'rgba16float', R, RW * 8), celdas: sube([256, CH], 'rg16uint', Z, 1024), mapa: tex([MW, MH], 'rgba16float', TU.TEXTURE_BINDING | TU.STORAGE_BINDING), sol: sube([sx, sy, sz], 'r8unorm', bl.sol, sx, '3d'),
    luz: tex([NL, NL, NL], 'rgba16float', TU.TEXTURE_BINDING | TU.STORAGE_BINDING, '3d'),
  };
  const uni = dev.createBuffer({ size: 512, usage: BU.UNIFORM | BU.COPY_DST }), tandas = [0, 1, 2].map(() => dev.createBuffer({ size: 16, usage: BU.UNIFORM | BU.COPY_DST })), tg = [0, 1].map(() => dev.createBuffer({ size: 16, usage: BU.UNIFORM | BU.COPY_DST }));
  const cie = dev.createBuffer({ size: NL ** 3 * 4, usage: BU.STORAGE }), cel = dev.createBuffer({ size: NL ** 3 * 4, usage: BU.STORAGE | BU.COPY_DST }), bul = dev.createBuffer({ size: B.n * 16, usage: BU.STORAGE | BU.COPY_DST });
  const rep = dev.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' }), fijo = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const TODO = GPUShaderStage.COMPUTE | GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, e = (binding, o) => ({ binding, visibility: TODO, ...o }), t2 = { texture: {} }, t3 = { texture: { viewDimension: '3d' } };
  const g0 = dev.createBindGroupLayout({ entries: [e(0, { buffer: {} }), e(1, t3), e(2, { sampler: {} }), e(3, { sampler: {} }), e(4, { texture: { sampleType: 'unfilterable-float' } }), e(5, { texture: { sampleType: 'unfilterable-float' } }), e(6, t2), e(7, t3), e(8, t2), e(9, { texture: { sampleType: 'uint' } })] });
  const nada = tex([1, 1], 'rgba16float', TU.TEXTURE_BINDING), grupoCon = (mapa) => dev.createBindGroup({ layout: g0, entries: [{ binding: 0, resource: { buffer: uni } }, { binding: 1, resource: T.ruido.createView() }, { binding: 2, resource: rep }, { binding: 3, resource: fijo }, { binding: 4, resource: T.golpe.createView() }, { binding: 5, resource: T.hilos.createView() }, { binding: 6, resource: T.reloj.createView() }, { binding: 7, resource: T.sol.createView() }, { binding: 8, resource: mapa.createView() }, { binding: 9, resource: T.celdas.createView() }] }), grupo0 = grupoCon(T.mapa);
  const VC = GPUShaderStage.COMPUTE, ec = (binding, o) => ({ binding, visibility: VC, ...o }), st = { buffer: { type: 'storage' } };
  const L = {
    puntos: dev.createBindGroupLayout({ entries: [ec(0, { buffer: {} }), ec(1, st), ec(2, { texture: { sampleType: 'depth' } }), ec(3, t3)] }),
    luz: dev.createBindGroupLayout({ entries: [ec(0, { buffer: {} }), ec(1, st), ec(2, { buffer: { type: 'read-only-storage' } }), ec(3, { storageTexture: { format: 'rgba16float', viewDimension: '3d' } }), ec(4, st)] }),
    reune: dev.createBindGroupLayout({ entries: [ec(0, st), ...[1, 2, 3].map((i) => ec(i, { storageTexture: { format: 'rgba16float' } }))] }),
    junta: dev.createBindGroupLayout({ entries: [0, 1, 2].map((i) => ({ binding: i, visibility: GPUShaderStage.FRAGMENT, ...t2 })) }),
    laminas: dev.createBindGroupLayout({ entries: [t2, { sampler: {} }, { texture: { sampleType: 'depth' } }, t3].map((x, binding) => ({ binding, visibility: GPUShaderStage.FRAGMENT, ...x })) }),
    gotas: dev.createBindGroupLayout({ entries: [0, 1, 2, 3].map((i) => ({ binding: i, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, ...[{ buffer: {} }, { texture: { sampleType: 'depth' } }, t3, t2][i] })) }),
  };
  const mod = (code) => dev.createShaderModule({ code: COMUN + code }), lay = (l, ...mas) => dev.createPipelineLayout({ bindGroupLayouts: [g0, l, ...mas] });
  // (antes de compilar) lo que pone el motor anfitrión
  const { wgsl = SALE, grupos = [], objetivos = [{ format: 'rgba16float', blend: PRE }] } = anfitrion;
  const mp = mod(wgsl + PUNTOS), ml = mod(LUZ), mr = mod(REUNE), mj = mod(wgsl + JUNTA), mg = mod(wgsl + GOTAS), comp = (m, l, entryPoint, ...mas) => dev.createComputePipelineAsync({ layout: lay(l, ...mas), compute: { module: m, entryPoint } });
  const [cPinta, cSiembra, cCuerpo, cArriba, cSuma, cNitido, cBruma, rJunta, rGotas] = await Promise.all([comp(mp, L.puntos, 'pinta', ...grupos), comp(ml, L.luz, 'siembra'), comp(ml, L.luz, 'cuerpo'), comp(ml, L.luz, 'arriba'), comp(ml, L.luz, 'suma'), comp(mr, L.reune, 'nitido'), comp(mr, L.reune, 'bruma'),
    dev.createRenderPipelineAsync({ layout: lay(L.junta, ...grupos), vertex: { module: mj, entryPoint: 'vs' }, fragment: { module: mj, entryPoint: 'fs', targets: objetivos } }),
    dev.createRenderPipelineAsync({ layout: lay(L.gotas, ...grupos), vertex: { module: mg, entryPoint: 'vs' }, fragment: { module: mg, entryPoint: 'fs', targets: objetivos }, primitive: { topology: 'triangle-strip' } })]);
  // láminas: malla que cae y su textura de hebras, tejida al cargar
  let La = null;
  if (cortina && laminas) {
    espuma ??= await createImageBitmap(await (await fetch(new URL('agua-espuma.webp', new URL(base, globalThis.location?.href)))).blob(), { colorSpaceConversion: 'none' });
    const fo = tex([LADO, LADO], 'rgba8unorm', TU.TEXTURE_BINDING | TU.COPY_DST | TU.RENDER_ATTACHMENT); dev.queue.copyExternalImageToTexture({ source: espuma }, { texture: fo }, [LADO, LADO]);
    const m = mod(wgsl + LAMINAS), mPie = mod(wgsl + PIE), NM = Math.log2(LADO) - 1, he = dev.createTexture({ size: [LADO, LADO], format: 'rgba8unorm', mipLevelCount: NM, usage: TU.TEXTURE_BINDING | TU.STORAGE_BINDING }), v1 = (i) => he.createView({ baseMipLevel: i, mipLevelCount: 1 });
    const suelto = (code, entryPoint) => dev.createComputePipelineAsync({ layout: 'auto', compute: { module: dev.createShaderModule({ code }), entryPoint } });
    const [teje, baja, pinta, salpica] = await Promise.all([suelto(HEBRAS, 'teje'), suelto(REDUCE, 'baja'), dev.createRenderPipelineAsync({ layout: lay(L.laminas, ...grupos), vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: objetivos } }), dev.createRenderPipelineAsync({ layout: lay(L.laminas, ...grupos), vertex: { module: mPie, entryPoint: 'vs' }, fragment: { module: mPie, entryPoint: 'fs', targets: objetivos }, primitive: { topology: 'triangle-strip' } })]);
    const en = dev.createCommandEncoder(), c = en.beginComputePass(); c.setPipeline(teje); c.setBindGroup(0, dev.createBindGroup({ layout: teje.getBindGroupLayout(0), entries: [{ binding: 0, resource: v1(0) }, { binding: 1, resource: fo.createView() }] })); c.dispatchWorkgroups(LADO / 8, LADO / 8); c.setPipeline(baja);
    for (let i = 1; i < NM; i++) { c.setBindGroup(0, dev.createBindGroup({ layout: baja.getBindGroupLayout(0), entries: [{ binding: 0, resource: v1(i) }, { binding: 1, resource: v1(i - 1) }] })); const k = Math.ceil((LADO >> i) / 8); c.dispatchWorkgroups(k, k); } c.end(); dev.queue.submit([en.finish()]);
    const ix = new Uint16Array(COLS * FILAS * 6); let o = 0; for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) { const i = y * (COLS + 1) + x, j = i + COLS + 1; ix.set([i, j, i + 1, i + 1, j, j + 1], o); o += 6; }
    const ib = dev.createBuffer({ size: ix.byteLength, usage: BU.INDEX | BU.COPY_DST }); dev.queue.writeBuffer(ib, 0, ix);
    La = { he, fo, ib, pinta, salpica, ver: false, sam: dev.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }) };
  }
  const rot = rotura && await rotura({ dev, COMUN, wgsl, g0, grupos, objetivos, luz: T.luz });
  const gl = tandas.map((b) => dev.createBindGroup({ layout: L.luz, entries: [{ binding: 0, resource: { buffer: b } }, { binding: 1, resource: { buffer: cel } }, { binding: 2, resource: { buffer: bul } }, { binding: 3, resource: T.luz.createView() }, { binding: 4, resource: { buffer: cie } }] }));
  let S = null;
  function medida(an, al) {
    const w = Math.max(16, Math.round(an * escala)), h = Math.max(16, Math.round(al * escala)), bw = Math.ceil(w / 6), bh = Math.ceil(h / 6); if (S && S.w === w && S.h === h) return;
    if (S) for (const x of [S.cap, S.a, S.b, S.c]) x.destroy();
    const u = TU.TEXTURE_BINDING | TU.STORAGE_BINDING; S = { w, h, bw, bh, cap: dev.createBuffer({ size: (w * h * 2 + bw * bh) * 12, usage: BU.STORAGE | BU.COPY_DST }), a: tex([w, h], 'rgba16float', u), b: tex([w, h], 'rgba16float', u), c: tex([bw, bh], 'rgba16float', u) };
    S.reune = dev.createBindGroup({ layout: L.reune, entries: [{ binding: 0, resource: { buffer: S.cap } }, ...[S.a, S.b, S.c].map((t, i) => ({ binding: i + 1, resource: t.createView() }))] });
  }
  medida(ancho, alto);
  const vis = (t) => (t.createView ? t.createView() : t), K = C.k, vt = C.g / K, cae = (a) => vt * (a - (1 - Math.exp(-K * a)) / K), tau = (d) => { let a = 0, b = 20; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; cae(m) < d ? a = m : b = m; } return a; };
  const agua = (t) => { const tz = (C.reloj.length - 1) / 30; if (t > tz) return C.reloj[C.reloj.length - 1] + (C.reloj[C.reloj.length - 1] - C.reloj[C.reloj.length - 2]) * (t - tz) * 30; const x = Math.min(Math.max(t, 0) * 30, C.reloj.length - 1.001), i = x | 0; return C.reloj[i] + (C.reloj[i + 1] - C.reloj[i]) * (x - i); };
  const wr = agua(3.5), z74 = C.labio[2] + 5.4, F = new Float32Array(128), BP = new Float32Array(B.n * 4);
  let nn = [0, 0, 0];
  { // el mapa de la cortina, una sola vez
    const l = dev.createBindGroupLayout({ entries: [ec(0, { storageTexture: { format: 'rgba16float' } })] }), cMapa = await comp(mod(MAPA), l, 'mapea');
    F.set([...C.labio, C.ancho], 36); F.set([...C.origen, wf + 2], 80); dev.queue.writeBuffer(uni, 0, F);
    const en = dev.createCommandEncoder(), c = en.beginComputePass(); c.setPipeline(cMapa); c.setBindGroup(0, grupoCon(nada)); c.setBindGroup(1, dev.createBindGroup({ layout: l, entries: [{ binding: 0, resource: T.mapa.createView() }] })); c.dispatchWorkgroups(MW / 8, MH / 8); c.end(); dev.queue.submit([en.finish()]);
  }
  /** Antes de pintar, fuera de cualquier pase y con la profundidad de lo opaco ya hecha: mueve, ilumina y suma los puntos. */
  function calcula(en, { t, vista, proy, vp = mult(proy, vista), ojo, prof, sol, cielo, obturador = .5, fps = 24, grupo, mide = {} }) {
    const w = agua(t), corre = Math.max(.05, (agua(t + .02) - agua(t - .02)) / .04), d = sol.dir, dl = Math.hypot(...d), s = d.map((x) => x / dl);
    let a = [s[2], 0, -s[0]]; const l = Math.hypot(...a); a = a.map((x) => x / l); const b = [s[1] * a[2] - s[2] * a[1], s[2] * a[0] - s[0] * a[2], s[0] * a[1] - s[1] * a[0]];
    // qué trozo de cortina se ve: se prueban alturas contra la cámara
    let ya = 1e9, yb = -1e9; for (let y = 1; y <= C.labio[1] + 1; y += 1) for (const x of [-13, -7, 0, 7, 13]) { const p = [C.labio[0] + x, y, z74, 1], c = [0, 1, 3].map((i) => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]); if (c[2] > 0 && Math.abs(c[0]) < c[2] * 1.05 && Math.abs(c[1]) < c[2] * 1.05) { ya = Math.min(ya, y); yb = Math.max(yb, y); } }
    const mira = yb > ya - 1, fv = Math.hypot(vp[1], vp[5], vp[9]), pxm = fv * S.h * .5;
    // la franja que tiñe de sombra es algo mayor que la que se ve
    const s0 = mira ? w - tau(C.labio[1] - Math.max(0, ya - 11)) : 0, s1 = mira ? w - tau(Math.max(.5, C.labio[1] - yb - 10)) + (yb > C.labio[1] - 9 ? 1.6 : .1) : 0, dur = Math.max(.2, s1 - s0), rC = 9e5 * calidad, nC = mira && cortina ? Math.min(6e6 * calidad, dur * rC) : 0, dw = w - wr;
    // del estallido, solo las celdas ya golpeadas y que aún se ven
    const vive = 1.3 - .8 * Math.min(1, Math.max(0, (dw - .7) / .7)), e0 = van(w - vive), nE = estallido && w > C.w[0] ? Math.floor((van(w) - e0) * POR * Math.min(1, calidad / .7)) : 0, nH = w > C.w[0] && dw < 7 ? 1.6e5 * calidad : 0;
    const area = C.ancho * 30 * 1.0, cerca = 17;
    const cd = Math.hypot(ojo[0] - C.labio[0], ojo[1] - 74, ojo[2] - z74), ba = 400000; // etiquetas positivas
    F.set(vp, 0); F.set([...ojo, w], 16); F.set([...s, obturador / fps * corre], 20); F.set([...sol.color, invertida ? 1 : 0], 24); F.set([...cielo, cd - 2.6], 28); F.set([S.w, S.h, S.bw, S.bh], 32);
    F.set([...C.labio, C.ancho], 36); F.set([C.g, K, C.vz, pxm], 40); F.set([C.s[0], C.s[1], C.w[0], C.w[1]], 44); F.set([C.x[0], C.x[1], C.w[0] + .06, 36], 48); F.set([-17, 72, -418, C.hilos_ala], 52); F.set([...a, Math.min(C.labio[1], yb + 5)], 56); F.set([...b, Math.max(-1, ya - 5)], 60); if (La) La.ver = mira;
    F.set([s0, rC, 1.75 * area / Math.max(rC, 1), 0], 64); F.set([C.s[0], rot ? 1 : 0, (rot ? 700 : 2000) / (NS * NX * POR), La ? .22 : 1], 68); F.set([w - 2.6, 1.6e5 * calidad / 2.6, 420 / (1.6e5 * calidad), H.n], 72); F.set([C.hilos_t[0], C.hilos_t[1], H.m, wf], 76); F.set([...C.origen, wf + 2], 80); F.set([...C.sol_lo, 0], 84); F.set([...C.sol_hi, 0], 88);
    const quedan = Math.round(1024 * Math.min(1, Math.max(.12, (cerca / cd) ** 1.7))), n = [Math.floor(nC / 1024) * quedan, nE | 0, nH | 0];
    F.set([quedan, 1024 / quedan, 1, vive], 100); rot?.prepara(e0, w > C.w[0] ? van(w) : 0, vive);
    const i0 = [Math.max(0, Math.floor((s0 + 20) * rC / 1024) * 1024), e0 * POR, Math.max(0, Math.floor((w - 2.6 + 20) * 1.6e5 * calidad / 2.6))];
    n.forEach((x, i) => dev.queue.writeBuffer(tandas[i], 0, new Uint32Array([i0[i], i, x, 8])));
    tg.forEach((x, i) => dev.queue.writeBuffer(x, 0, new Uint32Array([i0[i + 1], i + 1, n[i + 1], i ? 3 : 4])));
    const bx = Math.min(Math.max((t - C.bulto_t[0]) * C.bulto_t[1], 0), B.m - 1.001), bi = bx | 0, bf = bx - bi; for (let i = 0; i < B.n; i++) for (let k = 0; k < 3; k++) { const o = (i * B.m + bi) * 4 + k; BP[i * 4 + k] = B.r[o] * (1 - bf) + B.r[o + 4] * bf; } dev.queue.writeBuffer(bul, 0, BP);
    // cabeza: lo que va más adelantado; torso: el centro de lo demás
    let zm = -1e9; for (let i = 0; i < B.n; i++) zm = Math.max(zm, BP[i * 4 + 2]); const ce = [0, 0, 0, 0], to = [0, 0, 0, 0];
    for (let i = 0; i < B.n; i++) { const e = BP[i * 4 + 2] > zm - 2.2 ? ce : BP[i * 4 + 2] > zm - 11 ? to : null; if (e) { for (let k = 0; k < 3; k++) e[k] += BP[i * 4 + k]; e[3]++; } }
    if (t > C.bulto_t[0] && to[3]) { F.set([ce[0] / ce[3], ce[1] / ce[3], ce[2] / ce[3], 1], 92); const T3 = [to[0] / to[3], to[1] / to[3], to[2] / to[3]], dt = Math.hypot(...T3.map((x, k) => x - ojo[k])), at = T3.map((x, k) => x + (x - ojo[k]) / dt * 12), cl = (i) => vp[i] * at[0] + vp[4 + i] * at[1] + vp[8 + i] * at[2] + vp[12 + i]; F.set([...T3, cl(2) / cl(3)], 96); } else F.fill(0, 92, 100);
    dev.queue.writeBuffer(uni, 0, F);
    en.clearBuffer(S.cap); en.clearBuffer(cel);
    const reparte = (c, k) => { const g = Math.ceil(k / 128), x = Math.min(g, 32768); if (g) c.dispatchWorkgroups(x, Math.ceil(g / x)); };
    let c = en.beginComputePass(mide); c.setBindGroup(0, grupo0); c.setPipeline(cSiembra); n.forEach((k, i) => { c.setBindGroup(1, gl[i]); reparte(c, k / 8); }); c.setPipeline(cCuerpo); if (t > C.bulto_t[0] && !grupos.length) c.dispatchWorkgroups(Math.ceil(B.n * 40 / 64)); c.setPipeline(cArriba); c.dispatchWorkgroups(NL / 8, NL / 8); c.setPipeline(cSuma); c.dispatchWorkgroups(NL / 8, NL / 8);
    c.setPipeline(cPinta); if (grupo) c.setBindGroup(2, grupo); const pv = vis(prof); n.forEach((k, i) => { if (!k) return; c.setBindGroup(1, dev.createBindGroup({ layout: L.puntos, entries: [{ binding: 0, resource: { buffer: tandas[i] } }, { binding: 1, resource: { buffer: S.cap } }, { binding: 2, resource: pv }, { binding: 3, resource: T.luz.createView() }] })); reparte(c, k); });
    c.setBindGroup(1, S.reune); c.setPipeline(cNitido); c.dispatchWorkgroups(Math.ceil(S.w / 8), Math.ceil(S.h / 8)); c.setPipeline(cBruma); c.dispatchWorkgroups(Math.ceil(S.bw / 8), Math.ceil(S.bh / 8)); c.end();
    nn = n; return { puntos: n[0] + n[1] + n[2], agua: w };
  }
  /** Dentro del pase de color (sin profundidad): `fondo` es una copia de lo ya pintado, para ver a través de las gotas. */
  function dibuja(r, { prof, fondo }) {
    const pv = vis(prof), cv = vis(fondo);
    r.setBindGroup(0, grupo0);
    if (La) { r.setBindGroup(1, dev.createBindGroup({ layout: L.laminas, entries: [La.he.createView(), La.sam, pv, T.luz.createView()].map((resource, binding) => ({ binding, resource })) })); if (La.ver) { r.setPipeline(La.pinta); r.setIndexBuffer(La.ib, 'uint16'); r.drawIndexed(COLS * FILAS * 6, CAPAS); } r.setPipeline(La.salpica); r.draw(4, BOCANADAS); }
    r.setPipeline(rJunta); r.setBindGroup(1, dev.createBindGroup({ layout: L.junta, entries: [S.a, S.b, S.c].map((x, i) => ({ binding: i, resource: x.createView() })) })); r.draw(3);
    rot?.dibuja(r, pv);
    r.setPipeline(rGotas); [[1, 4], [2, 3]].forEach(([i, p]) => { if (!nn[i]) return; r.setBindGroup(1, dev.createBindGroup({ layout: L.gotas, entries: [{ binding: 0, resource: { buffer: tg[i - 1] } }, { binding: 1, resource: pv }, { binding: 2, resource: T.luz.createView() }, { binding: 3, resource: cv }] })); r.draw(4, Math.floor(nn[i] / p)); });
  }
  return { calcula, dibuja, medida, agua, destruye() { rot?.destruye(); for (const x of [...Object.values(T), uni, cel, cie, bul, ...tandas, ...tg, S.cap, S.a, S.b, S.c, ...(La ? [La.he, La.fo, La.ib] : [])]) x.destroy(); } };
}
