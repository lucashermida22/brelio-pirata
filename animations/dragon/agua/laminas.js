// Láminas de la cortina: superficies que caen con el agua. Los puntos (agua.js) ponen la salpicadura y la bruma encima.
// De cerca un montón de puntos es humo; aquí cada trozo de agua lleva pegada su textura de hebras, se estira al
// acelerar y le dice al motor cuánto se ha movido, para que el suavizado no lo emborrone. Cómo funciona, en LEEME.md.
export const COLS = 104, FILAS = 176, CAPAS = 3, LADO = 1024;

// Textura que se repite: r = relieve de las hebras, g y b = su pendiente, a = espuma menuda. Se calcula una vez.
export const HEBRAS = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba8unorm, write>;
fn az(p: vec2i, n: vec2i, k: i32) -> f32 { let q = ((p%n)+n)%n; var v = vec3u(vec3i(q, k))*1664525u+1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> vec3u(16u); v.x += v.y*v.z; v.y += v.z*v.x; return f32(v.y >> 8u)/16777216.; }
fn ru(p: vec2f, n: vec2i, k: i32) -> f32 { let q = p*vec2f(n); let i = vec2i(floor(q)); let r = q-floor(q); let w = r*r*r*(r*(r*6.-15.)+10.); return mix(mix(az(i, n, k), az(i+vec2i(1, 0), n, k), w.x), mix(az(i+vec2i(0, 1), n, k), az(i+vec2i(1, 1), n, k), w.x), w.y); }
fn cresta(p: vec2f, n: vec2i, k: i32) -> f32 { return 1.-abs(2.*ru(p, n, k)-1.); }
fn alto(p0: vec2f) -> f32 {
  var p = p0; p.x += (ru(p0, vec2i(5, 4), 1)-.5)*.055+(ru(p0, vec2i(14, 9), 2)-.5)*.022+(ru(p0, vec2i(37, 21), 3)-.5)*.008; p.y += (ru(p0, vec2i(11, 5), 4)-.5)*.12;
  let grumo = ru(p, vec2i(7, 3), 5)*.6+ru(p, vec2i(17, 7), 6)*.4;
  let hebra = cresta(p, vec2i(19, 3), 7)*.36+cresta(p, vec2i(43, 7), 8)*.28+cresta(p, vec2i(97, 17), 9)*.2+cresta(p, vec2i(211, 41), 10)*.11+ru(p, vec2i(397, 151), 11)*.05;
  return clamp((grumo-.5)*1.25+(hebra-.5)*1.5+.42, 0., 1.);
}
@compute @workgroup_size(8, 8) fn teje(@builtin(global_invocation_id) g: vec3u) {
  let t = f32(${LADO}); let p = (vec2f(g.xy)+.5)/t; let e = 1.5/t; let h = alto(p);
  let d = vec2f(alto(p+vec2f(e, 0.))-alto(p-vec2f(e, 0.)), alto(p+vec2f(0., e))-alto(p-vec2f(0., e)));
  let m = ru(p, vec2i(131, 67), 21)*.5+ru(p, vec2i(293, 173), 22)*.5; let espuma = smoothstep(.42, .72, m)*.6+ru(p, vec2i(509, 331), 23)*.4;
  textureStore(sale, g.xy, vec4f(h, clamp(d*2.2+.5, vec2f(0.), vec2f(1.)), espuma));
}`;
export const REDUCE = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var de: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn baja(@builtin(global_invocation_id) g: vec3u) { let p = vec2i(g.xy)*2; textureStore(sale, g.xy, (textureLoad(de, p, 0)+textureLoad(de, p+vec2i(1, 0), 0)+textureLoad(de, p+vec2i(0, 1), 0)+textureLoad(de, p+vec2i(1, 1), 0))*.25); }`;

export const LAMINAS = /* wgsl */`
@group(1) @binding(0) var hebras: texture_2d<f32>;
@group(1) @binding(1) var sHe: sampler;
@group(1) @binding(2) var prof: texture_depth_2d;
@group(1) @binding(3) var luz: texture_3d<f32>;
struct V { @builtin(position) c: vec4f, @location(0) p: vec3f, @location(1) m: vec4f, @location(2) v: vec3f, @location(3) @interpolate(flat) k: u32 };   // m = x en el labio, etiqueta, segundos de caída, profundidad
fn edad(y: f32) -> f32 { let vt = f.fis.x/f.fis.y; var a = sqrt(2.*y/f.fis.x)+y/vt*.5; for (var i = 0; i < 5; i++) { a = max(a+(y+cae(a).y)/max(-vcae(a).y, .05), .002); } return a; }
fn sitio(x: f32, zo: f32, s: f32, a: f32) -> vec3f {      // el mismo recorrido que hacen los puntos: ver trozo()
  let mb = enMapa(x, s, .5); let abre = 1.-exp(-.35*a); let d = enMapa(x+zo*.5, s+zo*.012, 0.).xyz; let sale = smoothstep(0., 1.4, a);
  return vec3f(x, f.labio.y+mb.z*.35*(1.-sale)+mix(.12+(zo/2.2+.5)*.45, 0., sale), f.labio.z+mb.z*(1.-sale)+zo*sale*(.35+.65*abre))+cae(a)+d*abre+vec3f(0., mb.x*abre*abre, 0.);
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) capa: u32) -> V {
  var o: V; let q = vec2f(f32(i % ${COLS + 1}u)/${COLS}., f32(i/${COLS + 1}u)/${FILAS}.);
  let k = select(${CAPAS - 1}u-capa, capa, f.ojo.z > f.labio.z); let zo = (f32(k)-1.)*.95;      // de atrás adelante
  let x = f.labio.x+(q.x-.5)*(f.labio.w+3.); let a = edad(max(f.labio.y-mix(f.lu.w, f.lv.w, q.y), .002)); let s = f.ojo.w-a;
  o.p = sitio(x, zo, s, a); o.v = vcae(a); o.c = f.vp*vec4f(o.p, 1.); o.m = vec4f(x, s, a, o.c.w); o.k = k; return o;
}
fn hebra(x: f32, s: f32, n: f32, tam: f32, dx: vec2f, dy: vec2f, e: f32) -> vec4f { let q = exp2(n)/tam*.5; return textureSampleGrad(hebras, sHe, vec2f(x/tam+n*.37+e*.61, s*q+n*.19+e*.23), vec2f(dx.x/tam, dx.y*q), vec2f(dy.x/tam, dy.y*q)); }
// hebras pegadas al agua: el largo crece con la velocidad, y al doblarse se pasa a la escala siguiente
fn tejido(x: f32, s: f32, ve: f32, tam: f32, dx: vec2f, dy: vec2f, e: f32) -> vec4f {
  let l = log2(max(ve, 1.5)); let n = floor(l); let u = smoothstep(.25, .75, l-n); let t = mix(hebra(x, s, n, tam, dx, dy, e), hebra(x, s, n+1., tam, dx, dy, e), u)-.5; return t/sqrt(u*u+(1.-u)*(1.-u))+.5;
}
@fragment fn fs(v: V) -> Sale {
  let x = v.m.x; let s = v.m.y; let a = v.m.z; let w = f.ojo.w; let dx = vec2f(dpdx(x), dpdx(s)); let dy = vec2f(dpdy(x), dpdy(s)); let ng0 = cross(dpdx(v.p), dpdy(v.p));
  let e = f32(v.k); let ve = length(v.v); let A = tejido(x, s, ve, array(7.3, 5.2, 6.1)[v.k], dx, dy, e); let B = tejido(x, s, ve, array(1.9, 1.5, 1.3)[v.k], dx, dy, e+3.);
  let pie = length(vec2f(length(dx), length(dy)));      // metros por píxel
  let cerca = smoothstep(.05, .008, pie); let D = tejido(x, s, ve, .55, dx, dy, e+5.); let h = A.r+(B.r-.5)*.5+(D.r-.5)*.3*cerca;
  // lo que el dragón ya ha golpeado es cosa de los puntos: borde roto por las hebras
  let uv = vec2f((x-f.x.x)/(f.x.y-f.x.x), (s-f.s.x)/(f.s.y-f.s.x)); var roto = 1.;
  if (all(uv > vec2f(0.)) && all(uv < vec2f(1.))) { let g = textureLoad(golpe, vec2i(uv*vec2f(textureDimensions(golpe))+vec2f(B.r-.5, B.a-.5)*vec2f(7., 5.)+(vec2f(D.r, D.a)-.5)*3.), 0); roto = step(w, g.w); }
  let pan = vec2f(v.c.xy)/vec2f(textureDimensions(prof)); let mb = enMapa(x, s, .5); if (roto*mb.y < .01) { discard; }
  // cuánto tapa: umbral sobre el relieve, así los huecos tienen borde y no se funden
  let blanca = smoothstep(.1, 2.6, a+mb.z*.3); let orilla = f.labio.w*.5-abs(x-f.labio.x)+n3(vec3f(s*.21, e*.31, .2)).x*2.6+n3(vec3f(s*1.3, e*.17, .7)).y*1.9+n3(vec3f(s*4.7, e*.23, .4)).z*1.2;
  let llena = clamp(mb.y, 0., 1.7)*smoothstep(-.4, 5.2, orilla); let um = mix(.80, .10, clamp(llena*array(.8, .6, .42)[v.k], 0., 1.));
  let fi = .11+clamp(pie*2.2, 0., .25); var al = smoothstep(um-fi, um+fi, h)*.93; let velo = array(.3, .12, .05)[v.k]*smoothstep(.1, .9, llena); al = max(al, velo*smoothstep(.1, .7, h));
  al *= mix(1., .55+.75*B.a, cerca*(1.-smoothstep(um, um+.35, h)))*mix(.3, 1., blanca)*smoothstep(0., .25, llena)*smoothstep(.6, 2.2, v.m.w);
  // la escena por delante la tapa, y al tocarla se funde
  let z = textureLoad(prof, vec2i(v.c.xy), 0); let V0 = normalize(v.p-f.ojo.xyz); let c2 = f.vp*vec4f(v.p+V0*.7, 1.); let z2 = c2.z/c2.w; if (tapado(v.c.z, z)) { discard; } al *= clamp((z-v.c.z)/(z2-v.c.z), 0., 1.);
  if (al < .004) { discard; }
  // relieve: el de la malla más el de las hebras
  var ng = normalize(ng0); if (dot(ng, V0) > 0.) { ng = -ng; } let ba = v.v/max(ve, .1); let ta = normalize(cross(ba, ng)); let lado = sign(ta.x);
  let pe = (A.gb-.5)*vec2f(2.6, 1.1)+(B.gb-.5)*vec2f(2.4, 1.3)*mix(.35, 1., cerca)+(D.gb-.5)*vec2f(1.6, 1.)*cerca; let n = normalize(ng-ta*lado*pe.x+ba*pe.y);
  let l = textureSampleLevel(luz, fijo, aluz(v.p), 0.); let mu = dot(V0, f.sol.xyz); let ga = .55; let fase = min(.42+.30*(1.-ga*ga)/pow(1.+ga*ga-2.*ga*mu, 1.5), 1.5);
  let nl = dot(n, f.sol.xyz); let cara = clamp((nl+.35)/1.35, 0., 1.); let tras = pow(max(mu, 0.), 3.)*(1.-al*.6);
  let so = solAgua(v.p); let hueco = mix(.24, 1.2, smoothstep(um-.12, um+.68, h))*array(.62, .88, 1.08)[v.k]*mix(1., .5+.62*B.a+.4*D.a, cerca*.85);
  let ls = so*(exp(-l.x*.8)*(cara*1.05+tras*.55)*fase+exp(-l.x*.22)*.16)*mix(.7, 1.05, hueco);
  let la = (.24+.76*exp(-l.y*.34))*hueco*(.66+.5*n.y+.22*abs(n.z));
  let r = reflect(V0, n); let br = pow(max(dot(r, f.sol.xyz), 0.), 90.)*so*2.2*cerca; let fr = .02+.5*pow(1.-clamp(-dot(n, V0), 0., 1.), 5.);
  let grueso = mix(.4, 1.06, smoothstep(.12, .95, al));      // donde es fina deja ver lo oscuro de detrás: si no, parece una sábana
  let c = f.solc.rgb*(ls*mix(1., grueso, .6)+br)+f.cielo.rgb*(la*grueso+fr*.35);
  return saleM(vec4f(c*al, al), pan, v.m.w, v.p, v.v);
}`;
