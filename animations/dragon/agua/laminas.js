// Láminas de la cortina: superficies que caen con el agua. Los puntos (agua.js) ponen la salpicadura y la bruma encima.
// De cerca un montón de puntos es humo; aquí cada trozo de agua lleva pegada su textura de hebras, se estira al
// acelerar y le dice al motor cuánto se ha movido, para que el suavizado no lo emborrone. Cómo funciona, en LEEME.md.
export const COLS = 104, FILAS = 176, CAPAS = 3, LADO = 1024;      // LADO: el de agua-espuma.webp

// Textura que se repite (agua-espuma.webp, de una foto: tools/agua_espuma.py): r = hebras y grano, g y b = su pendiente, a = solo el grano. Se prepara una vez.
export const HEBRAS = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(1) var foto: texture_2d<f32>;
fn v(p: vec2i) -> f32 { return textureLoad(foto, (p+${LADO})%${LADO}, 0).r; }
fn s3(p: vec2i) -> f32 { return (v(p)*2.+v(p+vec2i(1, 0))+v(p-vec2i(1, 0))+v(p+vec2i(0, 1))+v(p-vec2i(0, 1)))/6.; }
@compute @workgroup_size(8, 8) fn teje(@builtin(global_invocation_id) g: vec3u) {
  let p = vec2i(g.xy); let d = vec2f(s3(p+vec2i(2, 0))-s3(p-vec2i(2, 0)), s3(p+vec2i(0, 2))-s3(p-vec2i(0, 2)));
  var m = 0.; for (var y = -2; y < 3; y++) { for (var x = -2; x < 3; x++) { m += v(p+vec2i(x, y)*3); } }
  textureStore(sale, g.xy, vec4f(v(p), clamp(d*1.1+.5, vec2f(0.), vec2f(1.)), clamp((v(p)-m/25.)*1.3+.5, 0., 1.)));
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
fn hebra(x: f32, s: f32, n: f32, tam: f32, dx: vec2f, dy: vec2f, e: f32) -> vec4f { let q = exp2(n)/tam*.62; return textureSampleGrad(hebras, sHe, vec2f(x/tam+n*.37+e*.61, s*q+n*.19+e*.23), vec2f(dx.x/tam, dx.y*q), vec2f(dy.x/tam, dy.y*q)); }
// hebras pegadas al agua: el largo crece con la velocidad, y al doblarse se pasa a la escala siguiente
fn tejido(x: f32, s: f32, ve: f32, tam: f32, dx: vec2f, dy: vec2f, e: f32) -> vec4f {
  let l = log2(max(ve, 1.5)); let n = floor(l); let u = smoothstep(.25, .75, l-n); let t = mix(hebra(x, s, n, tam, dx, dy, e), hebra(x, s, n+1., tam, dx, dy, e), u)-.5; return t/sqrt(u*u+(1.-u)*(1.-u))+.5;
}
// lo llena que va la lámina: chorros gordos y claros que caen con el agua, huecos que abre la roca del labio, y orillas deshechas
fn lleno(x: f32, s: f32, a: f32, e: f32) -> f32 {
  let xr = x-f.labio.x; let cae1 = n3(vec3f(xr*.045+e*.27, s*.55, e*.31)).x*.55+n3(vec3f(xr*.13, s*1.3+e*.4, .4+e*.2)).y*.62+n3(vec3f(xr*.38, s*2.9, .9+e*.3)).z*.42;
  let roca = n3(vec3f(xr*.062, f.ojo.w*.013, .35)).z*.9+n3(vec3f(xr*.21, f.ojo.w*.02, .15)).x*.4;
  let orilla = f.labio.w*.5-abs(xr)+n3(vec3f(s*.33, e*.31, .2)).x*2.4+n3(vec3f(s*1.7, e*.17, .7)).y*1.7+n3(vec3f(xr*.2, s*4.7, e*.23)).z*1.2;
  return clamp(enMapa(x, s, .5).y*.75+.12+cae1*.62+roca*smoothstep(0., 3., a)*.42, 0., 1.35)*smoothstep(-.8, 5.4, orilla);
}
@fragment fn fs(v: V) -> Sale {
  let x = v.m.x; let s = v.m.y; let a = v.m.z; let w = f.ojo.w; let dx = vec2f(dpdx(x), dpdx(s)); let dy = vec2f(dpdy(x), dpdy(s)); let ng0 = cross(dpdx(v.p), dpdy(v.p));
  let e = f32(v.k); let ve = length(v.v); let A = tejido(x, s, ve, array(12.1, 8.3, 10.2)[v.k], dx, dy, e); let B = tejido(x+s*.7, s, ve, array(3.7, 2.9, 3.3)[v.k], dx, dy, e+3.);
  let pie = length(vec2f(length(dx), length(dy)));      // metros por píxel
  let cerca = smoothstep(.05, .012, pie); let D = tejido(x-s*.4, s, ve, 1.15, dx, dy, e+5.); let h = .5+(A.r-.5)*.9+(B.r-.5)*.62+(D.r-.5)*.34*cerca;
  // lo que el dragón ya ha golpeado es cosa de la rotura: borde roto por las hebras
  let uv = vec2f((x-f.x.x)/(f.x.y-f.x.x), (s-f.s.x)/(f.s.y-f.s.x)); var roto = 1.;
  if (all(uv > vec2f(0.)) && all(uv < vec2f(1.))) { let g = textureLoad(golpe, vec2i(uv*vec2f(textureDimensions(golpe))+vec2f(B.r-.5, B.a-.5)*vec2f(7., 5.)+(vec2f(D.r, D.a)-.5)*3.), 0); roto = step(w, g.w); }
  let pan = vec2f(v.c.xy)/vec2f(textureDimensions(prof)); let mb = enMapa(x, s, .5); if (roto*mb.y < .01) { discard; }
  // la escena por delante la tapa; donde roza la roca no se corta: se deshace en hilos y gotas
  let z = textureLoad(prof, vec2i(v.c.xy), 0); let V0 = normalize(v.p-f.ojo.xyz); if (tapado(v.c.z, z)) { discard; } let c2 = f.vp*vec4f(v.p+V0*3.5, 1.); let z2 = c2.z/c2.w; let roce = clamp((z-v.c.z)/(z2-v.c.z), 0., 1.);
  // cuánto tapa: umbral sobre el relieve, así los huecos tienen borde y no se funden
  let blanca = smoothstep(.1, 2.6, a+mb.z*.3); let llena = lleno(x, s, a, e)*mix(.35, 1., roce)*smoothstep(0., 7., v.p.y+2.+n3(vec3f(x*.2, s*2., .5)).x*3.);
  let um = mix(1.12, .06, clamp(llena*array(1.02, .84, .66)[v.k], 0., 1.)); let fi = .13+clamp(pie*1.6, 0., .22);
  var al = smoothstep(um-fi, um+fi, h); let velo = array(.34, .16, .08)[v.k]*smoothstep(.25, .8, llena); al = max(al*.96, velo*smoothstep(.1, .8, h));
  al *= mix(.3, 1., blanca)*smoothstep(.6, 2.2, v.m.w)*smoothstep(0., .16, roce); if (al < .004) { discard; }
  // relieve: el de la malla más el de las hebras
  var ng = normalize(ng0); if (dot(ng, V0) > 0.) { ng = -ng; } let ba = v.v/max(ve, .1); let ta = normalize(cross(ba, ng)); let lado = sign(ta.x);
  let pe = (A.gb-.5)*vec2f(1.9, .9)+(B.gb-.5)*vec2f(2.2, 1.3)*mix(.4, 1., cerca)+(D.gb-.5)*vec2f(1.5, 1.)*cerca; let n = normalize(ng-ta*lado*pe.x+ba*pe.y);
  let l = textureSampleLevel(luz, fijo, aluz(v.p), 0.); let mu = dot(V0, f.sol.xyz); let ga = .55; let fase = min(.42+.30*(1.-ga*ga)/pow(1.+ga*ga-2.*ga*mu, 1.5), 1.5);
  // cuánta agua blanca hay en el punto: de cristal oscuro y verdoso en los huecos a espuma que devuelve toda la luz
  let masa = smoothstep(um-.05, um+.75, h); let espuma = masa*mix(1., .6+.8*D.a, cerca*.8)*mix(1., .7+.6*B.a, .8);
  var som = 1.; if (v.k < 2u) { let d = tejido(x+.55, s-.035, ve, array(8.3, 10.2, 1.)[v.k], dx, dy, e+1.); let lu = mix(1.12, .06, clamp(lleno(x+.55, s-.035, a, e+1.)*.8, 0., 1.)); som = 1.-.62*smoothstep(lu-.3, lu+.3, d.r); }      // la lámina de delante hace sombra
  let nl = dot(n, f.sol.xyz); let cara = clamp((nl+.3)/1.3, 0., 1.); let tras = pow(max(mu, 0.), 2.)*(1.15-masa);
  let so = solAgua(v.p); let ls = so*(exp(-l.x*.7)*(cara*mix(.35, 1.75, espuma)+tras*1.1)*fase*mix(.55, 1., som)+exp(-l.x*.22)*.14);
  let la = (.22+.78*exp(-l.y*.34))*(.6+.55*n.y+.26*abs(n.z))*(mix(.2, 1.7, espuma)+3.6*smoothstep(.42, 1., espuma))*som;      // la espuma gorda reparte dentro toda la luz que le llega: de ahí sus blancos, también en sombra
  let tinte = mix(vec3f(.66, .86, .86), vec3f(1.02, 1., .97), smoothstep(.02, .42, espuma)); let r = reflect(V0, n);
  let br = (pow(max(dot(r, f.sol.xyz), 0.), 120.)*3.+pow(max(dot(r, f.sol.xyz), 0.), 18.)*.18)*so; let fr = .02+.6*pow(1.-clamp(-dot(n, V0), 0., 1.), 5.);
  let c = f.solc.rgb*(ls*tinte+br)+f.cielo.rgb*(la*tinte+fr*.5*clamp(r.y+.4, 0., 1.));
  return saleM(vec4f(c*al, al), pan, v.m.w, v.p, v.v);
}`;

// Donde golpea el lago: bocanadas de salpicadura que suben, se abren y caen. Se deshacen por umbral, con la misma espuma.
export const BOCANADAS = 260;
export const PIE = /* wgsl */`
@group(1) @binding(0) var hebras: texture_2d<f32>;
@group(1) @binding(1) var sHe: sampler;
@group(1) @binding(2) var prof: texture_depth_2d;
@group(1) @binding(3) var luz: texture_3d<f32>;
struct V { @builtin(position) c: vec4f, @location(0) q: vec2f, @location(1) p: vec3f, @location(2) @interpolate(flat) h: vec4f, @location(3) @interpolate(flat) v: vec3f, @location(4) @interpolate(flat) z: f32 };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let fina = k%3u == 0u; let vida = select(1.5, 4.5, fina); let h0 = h3(vec3u(k, 3u, 61u)); let t = f.ojo.w/vida+h0.x+f32(k)*.618; let u = fract(t); let h = h3(vec3u(k, u32(floor(t)+64.), 67u)); let h2 = h3(vec3u(k, u32(floor(t)+64.), 71u));
  let b = u*vida; let fo = cae(5.9).z; let hu = enMapa(f.labio.x+(h.x-.5)*f.labio.w, f.ojo.w-5.9-b, .5).y; let dir = vec2f((h.x-.5)*1.4+(h2.x-.5)*.8, h2.y*1.25-.35); let em = select(vec3f(dir.x*8., 7.+11.*h2.z, dir.y*10.), vec3f(dir.x*5.5, 2.6+2.4*h2.z, dir.y*6.5), fina);
  var o: V; o.v = em-vec3f(0., select(7., .5, fina)*b, 0.); let p = vec3f(f.labio.x+(h.x-.5)*f.labio.w*1.02, .4, f.labio.z+fo+(h.y-.5)*5.)+em*b-vec3f(0., select(3.5, .25, fina)*b*b, 0.);
  let R = mix(2.2, select(5.5, 13., fina), sqrt(u))*(.7+.6*h.z); let z = normalize(f.ojo.xyz-p); let d = normalize(cross(vec3f(0., 1., 0.), z)); let ar = cross(z, d); let q = vec2f(f32(i&1u)*2.-1., f32(i>>1u)*2.-1.);
  o.p = p+(d*q.x+ar*q.y)*R; o.c = f.vp*vec4f(o.p, 1.); o.q = q; o.h = vec4f(h.x, h.y, u, select(0., 1., fina)); o.z = o.c.w; if (hu < .2 || o.c.w < 1.) { o.c = vec4f(0., 0., -9., 1.); } return o;
}
@fragment fn fs(v: V) -> Sale {
  let r = length(v.q); let g = textureSample(hebras, sHe, v.q*mix(.16, .11, v.h.w)+v.h.xy*7.); let g2 = textureSample(hebras, sHe, v.q.yx*.31+v.h.yx*5.); let z = textureLoad(prof, vec2i(v.c.xy), 0); if (r > 1. || tapado(v.c.z, z)) { discard; }
  let V0 = normalize(v.p-f.ojo.xyz); let c2 = f.vp*vec4f(v.p+V0*4., 1.); let z2 = c2.z/c2.w; let u = v.h.z; let ru = n3(vec3f(v.q*.3+v.h.xy, u*.4)).x*.5+n3(vec3f(v.q*.8-v.h.yx, u*.5)).y*.3;
  let h = (1.-r)*1.25+ru+((g.r-.5)*.8+(g2.a-.5)*.7)*mix(1., .15, v.h.w); let um = .42+u*mix(.75, .5, v.h.w); let al = smoothstep(um, um+mix(.45, 1.1, v.h.w), h)*mix(.72, .30, v.h.w)*smoothstep(0., .08, u)*smoothstep(1., .6, u)*clamp((z-v.c.z)/(z2-v.c.z), 0., 1.)*smoothstep(0., 1.5, v.p.y)*smoothstep(4., 18., v.z); if (al < .004) { discard; }
  let mu = dot(V0, f.sol.xyz); let so = solAgua(v.p); let fase = .5+.9*pow(max(mu, 0.), 4.); let ar = .62+.38*v.q.y; let c = f.solc.rgb*so*fase*(.55+.45*ar)+f.cielo.rgb*(.45+.5*ar)*mix(1., .7+.6*g.r, 1.-v.h.w);
  return saleM(vec4f(c*al, al), v.c.xy/vec2f(textureDimensions(prof)), v.z, v.p, v.v);
}`;
