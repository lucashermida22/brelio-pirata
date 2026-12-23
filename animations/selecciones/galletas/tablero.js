// El tablero de TFT de «No vendemos galletas»: el prado se congela, se levanta en hexágonos y Ana compra a los que la persiguen. De T.escenas.tablero[0] a [1], con los golpes de tiempos.json.
//   const Tb = await buildTablero(E, { P, C, J, L, capa })     P: paisaje · C, J: caballo y rey · L: locuras (de ahí salen el castillo, la cabeza, el gnomo y las sillas) · capa: dónde van los marcadores (ctx.fx)
//   Tb.entra() una vez al empezar · Tb.paso(u) en cada fotograma, devuelve la cámara · Tb.sal() al acabar: lo deja todo como estaba
//   Tb.ana, Tb.ciervo: { pos, yaw, escala, salto } en el mundo, puestos al día en cada paso(). escala es 0 hasta que les toca salir
// Nada guarda estado: se puede saltar a cualquier segundo. De 32,2 a 63 s manda juego(u, …): la entrada, la partida dibujada y la vuelta (partida-paso.js); paso(u) solo se ve de verdad en la foto del final.
import { clamp, lerp, smooth, easeOut, easeIn, easeInOut, m4, trs, mulM, rng, wobble } from '../engine/math.js';
import { cylinder, grid, lathe, merge, paint, sweep, torus, transform, tube } from '../engine/shapes.js';
import { PANOLETA } from './scout.js';
import { creaMarcador } from './tablero-hud.js';
import { buildPartida } from './partida.js';
import { creaPaso } from './partida-paso.js';
import T from './tiempos.json';

const G = T.golpes, [V0, T1] = T.escenas.tablero, HIELO = G.congela, T0 = HIELO - .3, TAU = Math.PI * 2;
// ── medidas: casillas con la punta arriba, cuatro filas de siete; la fila 0 es la de delante ──
const RH = 1.5, AN = Math.sqrt(3) * RH, FILA = RH * 1.5, HONDO = 2.6, BANCO = 1.5 * FILA + RH + 1.2;
const casilla = (f, c) => [(c - 3) * AN + (f % 2 ? .25 : -.25) * AN, (1.5 - f) * FILA], asiento = (i) => [(i - 4) * 2.1, BANCO];
export const COSTE = { 1: [.62, .68, .74], 3: [.12, .42, 1], 4: [.72, .16, 1], 5: [1, .62, .10] }, ORO = [1, .62, .16];
// en el orden en que se compran. ast: su sitio en el banquillo · copias: las dos que ya estaban sentadas (tres iguales suben de estrella)
export const PIEZAS = [
  { id: 'castillo', nombre: 'Castillo', coste: 5, rasgos: ['aragon', 'hambre'], est: 1, cas: [3, 1], ast: 2, alto: 3.3 },
  { id: 'cabezon', nombre: 'Cabezón', coste: 4, rasgos: ['aragon', 'hambre'], est: 1, cas: [3, 4], ast: 6, alto: 3.1 },
  { id: 'rey', nombre: 'Rey', coste: 3, rasgos: ['aragon', 'hambre'], est: 1, cas: [2, 3], ast: 4, alto: 3.35 },
  { id: 'gnomo', nombre: 'Gnomo', coste: 1, rasgos: ['jardin', 'hambre'], est: 2, cas: [1, 0], ast: 2, copias: [0, 1], alto: 2.3 },
  { id: 'silla', nombre: 'Silla', coste: 1, rasgos: ['terraza', 'hambre'], est: 2, cas: [1, 5], ast: 6, copias: [7, 8], alto: 2.2 },
];
const CASA = { ana: [1, 2], ciervo: [1, 4] };
const CAE = [.05, .25], BOTE = [.36, .66], ANUDA = .74;      // segundos desde la compra: cae al banquillo, salta a su casilla, se ata la pañoleta

// ── materiales ──
const VERDE = 'vec3 cesped(vec2 p){ float n=fbm(p*.55),m=noise(p*7.); return mix(vec3(.050,.082,.018),vec3(.165,.190,.048),n*.75+m*.25); }';
// casilla: vCol.r = 0 tapa, .5 canto, 1 tierra · vUV.x = distancia al borde (0 centro, 1 borde) · vInst.rgb = luz, w = azar
const S_CASILLA = `void surf(inout Surface s){ float z=vCol.r,d=vUV.x; vec3 L=vInst.rgb;
  if(z>.75){ float h=-vOP.y; float n=fbm(vWP*2.3),v=noise(vec3(vWP.xz*5.,vWP.y*11.)); vec3 t=mix(vec3(.10,.062,.034),vec3(.21,.145,.085),n); t=mix(t,vec3(.30,.27,.22),smoothstep(.70,.78,noise(vWP*4.7))*.8); t*=.65+.6*v; float raiz=smoothstep(.34+.22*noise(vWP.xz*9.+vWP.y),.05,h); s.albedo=mix(t,cesped(vWP.xz)*.8,raiz); s.rough=.95; s.ao=mix(1.,.35,smoothstep(.2,1.6,h)); s.emissive=L*.10*exp(-h*3.); return; }
  s.albedo=cesped(vWP.xz)*.55; s.rough=.95; float w=max(fwidth(d),.004),raya=smoothstep(.925-w,.925+w,d)*(1.-smoothstep(.955,.955+w,d));
  if(z>.25){ s.albedo=vec3(.16,.14,.09); raya=.12; }
  vec3 luz=L*(raya*1.6+.55*pow(clamp(d,0.,1.),5.)+.10); s.albedo=mix(s.albedo,vec3(.40,.42,.34),raya*.6); s.emissive=luz+vec3(.07,.10,.09)*raya; }`;
// hierba recortada de las casillas: la tapa repetida hacia arriba, y en cada capa solo quedan las briznas que llegan
const S_BRIZNA = `void surf(inout Surface s){ float k=vUV.x,d=vUV.y; if(d>.915-.05*k) discard; vec2 q=vWP.xz*24.+vec2(k*.9*sin(vWP.x*2.+uTime*1.3),k*.5); vec2 c=floor(q); float m=9.,id=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-step(fract(q),vec2(.5)); vec2 r=hash22(c+o); float e=length(o+.2+.6*r-fract(q)); if(e<m){ m=e; id=r.x; } } if(k>.35+.65*id||m>mix(.50,.13,k)) discard; s.albedo=cesped(vWP.xz)*mix(.55,1.75,k)*(.8+.4*id); s.rough=.8; s.sss=.35; s.normal=normalize(s.normal+vec3(id-.5,0.,m-.2)*.5); s.ao=mix(.5,1.,k); s.emissive=vInst.rgb*(.05+.16*pow(d,4.))*k; }`;
const S_TOCON = `void surf(inout Surface s){ float r=length(vOP.xz),n=fbm(vOP*3.+vInst.w*9.); if(vN.y>.7&&r<.90){ float a=.5+.5*sin(r*62.+n*7.); s.albedo=mix(vec3(.36,.235,.12),vec3(.60,.43,.25),a)*(.8+.35*n); s.rough=.7; } else { float v=noise(vec3(atan(vOP.x,vOP.z)*9.,vOP.y*2.,3.)); s.albedo=mix(vec3(.07,.048,.032),vec3(.19,.135,.09),v); s.rough=.95; } s.emissive=vN.y>.7?vInst.rgb*(.12+smoothstep(.70,.88,r)*.5):vec3(0.); }`;
const S_MONEDA = 'void surf(inout Surface s){ float r=length(vOP.xy),on=vInst.x; float c=smoothstep(.30,.31,r)*(1.-smoothstep(.34,.35,r)); vec2 q=abs(vOP.xy); float cruz=step(min(abs(q.x-.05),abs(q.x-.15)),.022)*step(q.y,.20); s.albedo=mix(vec3(.20,.20,.21),vec3(1.,.63,.17),on)*(1.-.35*max(c,cruz)); s.metal=1.; s.rough=.26+.12*noise(vOP*40.); s.emissive=vec3(1.,.55,.10)*on*(.16+.5*cruz); }';
// pañoleta: vCol = color del paño; la vaina del nudo es de cuero
const S_PANO = 'void surf(inout Surface s){ float v=noise(vOP*vec3(70.,70.,70.)); s.albedo*=.78+.4*v; s.rough=.85; s.sheen=.5; s.sss=.2; }';
const HAZ_V = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P.y*=iData.x; P.xz*=iData.y; }';
const S_HAZ = 'void surf(inout Surface s){ float y=vUV.y,b=abs(dot(normalize(vN),normalize(uCam-vWP))); float r=.7+.6*noise(vec2(vUV.x*26.,y*3.-uTime*2.)); s.albedo=vec3(0.); s.emissive=mix(vec3(1.,.62,.16),vec3(1.,.9,.6),b)*vInst.z*pow(1.-y,1.6)*b*b*r; s.alpha=1.; }';
const S_ONDA = 'void surf(inout Surface s){ float r=length(vOP.xz),d=(r-uR)/uA; float k=exp(-d*d)+.35*exp(-max(-d,0.)*.5)*step(d,0.); s.albedo=vec3(0.); s.emissive=uC*k*uK*(1.-smoothstep(16.,24.,r)); s.alpha=1.; }';
// motas: iData = segundo en que nacen, azar, clase, color. Clase 0: salpican al caer · 1: fiesta de oro · 2: suben cuando la carta se lleva a alguien
const MOTA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float c=iData.z,v=uU-iData.x,s=iData.y,a=fract(s*7.13)*6.2832,b=fract(s*31.7),d=c<.5?.55+.45*b:c<1.5?1.6+1.4*b:.75; float k=v/d; if(v<0.||k>1.){ P=vec3(0.,-90.,0.); return; } vec3 o; float r=.05;
  if(c<.5){ float w=2.2+4.*fract(s*13.3); o=vec3(sin(a)*w*v,(2.+4.5*b)*v-7.*v*v,cos(a)*w*v); o*=vec3(.9); r=.055*(1.-k); } else if(c<1.5){ float w=2.+5.5*fract(s*13.3); o=vec3(sin(a)*w*(1.-exp(-v*1.6)),(5.+7.*b)*(1.-exp(-v*1.8))-1.5*v*v,cos(a)*w*(1.-exp(-v*1.6))); r=.075*(1.-k)*(.6+.4*sin(v*22.+s*90.)); } else { float w=1.8*(1.-k)*(.3+.7*b); a+=v*9.; o=vec3(sin(a)*w,k*k*9.*(.5+b),cos(a)*w); r=.07*(1.-k*.5); }
  P=o+(uX*aPos.x+uY*aPos.y)*r; }`;
const S_MOTA = 'void surf(inout Surface s){ float r=length(vUV*2.-1.); vec3 c=vInst.w<.5?vec3(.62,.68,.74):vInst.w<1.5?vec3(.15,.45,1.):vInst.w<2.5?vec3(.72,.2,1.):vec3(1.,.60,.14); s.albedo=vec3(0.); s.emissive=(c*2.4+vec3(1.2)*exp(-r*r*9.))*exp(-r*r*3.)*(1.-smoothstep(.8,1.,r)); s.alpha=1.; }';
const POLVO_V = 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float v=uU-iData.x,s=iData.y; if(v<0.||v>.9){ P=vec3(0.,-90.,0.); return; } float a=s*6.2832,k=1.-exp(-v*4.); P=vec3(sin(a)*(.5+1.3*k),.12+.35*k*fract(s*17.),cos(a)*(.5+1.3*k))+(uX*aPos.x+uY*aPos.y)*(.25+.75*k); }';
const S_POLVO = 'void surf(inout Surface s){ float v=clamp((uU-vInst.x)/.9,0.,1.); vec2 p=vUV*2.-1.; float n=fbm(p*1.5+vInst.y*17.); s.albedo=vec3(0.); s.emissive=vec3(.62,.52,.38)*uLuz*(.75+.5*n); s.alpha=smoothstep(1.,.2,length(p)+(n-.5)*.9)*(1.-v)*(1.-v)*.5; }';

// ── mallas ──
function hexagono() {      // tapa, canto y tierra, con normales planas
  const p = [], n = [], u = [], c = [], ix = [], A = Array.from({ length: 7 }, (_, i) => i / 6 * TAU), pun = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r], pon = (q, m, uv, z) => { p.push(...q); n.push(...m); u.push(...uv); c.push(z * 255, 255, 255, 255); };
  const R1 = RH * .93, R2 = RH * .965, R3 = RH * .90;
  for (let i = 0; i < 6; i++) { let o = p.length / 3; pon([0, 0, 0], [0, 1, 0], [0, 0], 0); pon(pun(R1, A[i], 0), [0, 1, 0], [1, 0], 0); pon(pun(R1, A[i + 1], 0), [0, 1, 0], [1, 0], 0); ix.push(o, o + 1, o + 2);
    const m = (A[i] + A[i + 1]) / 2, s = Math.sin(m), k = Math.cos(m); for (const [ra, ya, rb, yb, ny, z] of [[R1, 0, R2, -.05, .8, .5], [R2, -.05, R3, -HONDO, 0, 1]]) { o = p.length / 3; const f = Math.sqrt(1 - ny * ny), N = [s * f, ny, k * f]; for (const [r, y] of [[ra, ya], [rb, yb]]) { pon(pun(r, A[i], y), N, [1, 0], z); pon(pun(r, A[i + 1], y), N, [1, 0], z); } ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), color: new Uint8Array(c), index: new Uint16Array(ix) };
}
function brizna(capas, alto) {
  const p = [], n = [], u = [], ix = []; for (let j = 1; j <= capas; j++) { const k = j / capas, o = p.length / 3; p.push(0, k * alto, 0); n.push(0, 1, 0); u.push(k, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.push(Math.sin(a) * RH * .93, k * alto, Math.cos(a) * RH * .93); n.push(0, 1, 0); u.push(k, 1); } for (let i = 0; i < 6; i++) ix.push(o, o + 1 + i, o + 1 + (i + 1) % 6); }
  return { position: new Float32Array(p), normal: new Float32Array(n), uv: new Float32Array(u), index: new Uint16Array(ix) };
}
/** Pañoleta para un cuello de radio 1 que mira a +Z: rollo, pico a la espalda, vaina y las dos puntas. */
export function panoleta() {
  const { pano, cenefa } = PANOLETA, V = (a) => { const f = Math.max(0, Math.cos(a)); return [Math.sin(a) * (1.02 - .12 * f ** 3), .10 - .62 * f ** 4 - .05 * Math.cos(a), Math.cos(a) * 1.03 + .10 * f ** 3]; };
  const aro = [], borde = []; for (let i = 0; i <= 56; i++) { const a = .10 + i / 56 * (TAU - .20), q = V(a); aro.push(q); borde.push([q[0] * 1.13, q[1] - .13, q[2] * 1.10]); }
  const L = [paint(tube(aro, .17, 12), pano), paint(tube(borde, .062, 8), cenefa)];
  const pico = (m) => grid(16, 12, (u, v) => { const a = Math.PI + (u - .5) * 2.5 * (1 - v), r = 1.10 + .16 * Math.sin(v * 2.4); return [Math.sin(a) * r * (1 - .25 * v), .10 - 1.35 * v * m, Math.cos(a) * r - .02 * (m - 1)]; });
  L.push(paint(pico(1), pano), paint(transform(pico(1.09), trs(m4(), [0, .01, .015], [0, 0, 0], 1)), cenefa));
  for (const s of [-1, 1]) { const hoja = (w, y1, z) => sweep([[-w, -.02], [w, -.02], [w, .02], [-w, .02]], Array.from({ length: 9 }, (_, i) => { const k = i / 8; return [s * (.05 + .34 * k + .05 * Math.sin(k * 3)), -.60 - y1 * k, 1.16 + .16 * Math.sin(k * 2.2) + z]; }), { closed: true, scale: (k) => .45 + .75 * Math.sin(Math.min(1, k * 1.3) * 1.57) * (1 - .55 * k * k), up: [0, 0, 1] }); L.push(paint(hoja(.17, .95, .02), pano), paint(hoja(.215, .99, -.012), cenefa)); }
  L.push(paint(transform(cylinder(.17, .15, .26, 18), trs(m4(), [0, -.56, 1.15], [.12, 0, 0], 1)), [.20, .085, .030]));
  return merge(L.map((g) => ({ position: g.position, normal: g.normal, uv: new Float32Array(g.position.length / 3 * 2), color: g.color, index: g.index })));
}

export async function buildTablero(E, { P, C, J, L, capa = null, sitio = [-20, 40] }) {
  const root = E.group(), hi = E.hi, [CX, CZ] = sitio, dyn = { static: false }; P.root.add(root); root.visible = false;
  let YB = -1e9; for (let i = -10; i <= 10; i++) for (let j = -5; j <= 7; j++) YB = Math.max(YB, P.height(CX + i, CZ + j)); YB += .42; root.pos = [CX, YB, CZ];
  const suelo = (x, z) => P.height(CX + x, CZ + z) - YB, busca = (g, n) => { let r = null; const ve = (o) => { if (r) return; if (o.mat?.name === n) r = o; else o.children.forEach(ve); }; ve(g); return r; }, copia = (o, mas) => E.obj({ geo: o.geo, mat: o.mat, bounds: o.bounds, ...dyn, ...mas });

  // ---- casillas ----
  const N = 28, H = []; for (let f = 0; f < 4; f++) for (let c = 0; c < 7; c++) { const [x, z] = casilla(f, c); H.push({ f, c, x, z, r: Math.hypot(x, z), y: 0 }); }
  const MH = new Float32Array(N * 16), DH = new Float32Array(N * 4), idx = (q) => q[0] * 7 + q[1], rA = rng(8); for (let i = 0; i < N; i++) { MH[i * 16] = MH[i * 16 + 5] = MH[i * 16 + 10] = MH[i * 16 + 15] = 1; MH[i * 16 + 12] = H[i].x; MH[i * 16 + 14] = H[i].z; DH[i * 4 + 3] = rA(); }
  const caja = [0, 0, 0, 14], losas = E.obj({ geo: E.geo(hexagono()), mat: E.mat({ name: 'tablero-casilla', glsl: VERDE, surf: S_CASILLA }), instances: MH, inst: DH, bounds: caja, ...dyn }), hierba = E.obj({ geo: E.geo(brizna(hi ? 7 : 4, .15)), mat: E.mat({ name: 'tablero-hierba', cast: false, glsl: VERDE, surf: S_BRIZNA }), instances: MH, inst: DH, bounds: caja, ...dyn }); root.add(losas, hierba);
  // ---- banquillo de tocones y las cinco monedas de interés ----
  const NB = 9, MB = new Float32Array(NB * 16), DB = new Float32Array(NB * 4), tocones = E.obj({ geo: E.geo(lathe([[.001, -2], [.94, -2], [.90, -.10], [.92, -.03], [.88, 0], [.001, 0]], 28)), mat: E.mat({ name: 'tablero-tocon', surf: S_TOCON }), instances: MB, inst: DB, bounds: [0, 0, BANCO, 11], ...dyn });
  const NM = 5, MM = new Float32Array(NM * 16), DM = new Float32Array(NM * 4), moneda = transform(cylinder(.36, .36, .075, 40), trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], 1)), monedas = E.obj({ geo: E.geo(merge([moneda, transform(torus(.36, .045, 40, 8), trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], 1))].map((g) => ({ position: g.position, normal: g.normal, uv: g.uv, index: g.index })))), mat: E.mat({ name: 'tablero-moneda', surf: S_MONEDA }), instances: MM, inst: DM, bounds: [-AN * 4.35, 1, 0, 6], ...dyn }); root.add(tocones, monedas);

  // ---- las piezas: los mismos modelos que la persiguen, a tamaño de ficha ----
  const mk = () => ({ g: E.group(), m: m4() }), F = PIEZAS.map(mk); for (const f of F) { f.g.matrix = f.m; root.add(f.g); }
  const patas = [];
  { const nu = busca(L.monte, 'loc-terron').parent, K = .034, g = E.group({ pos: [0, 0, 0], scale: K }), cu = E.group({ pos: [0, 29.5, 0] }), pi = E.group({ scale: .95 }); for (const o of nu.children) cu.add(copia(o, { pos: [...o.pos], rot: [...o.rot] })); g.add(cu, pi); F[0].g.add(g); F[0].cu = cu;
    const de = {}; for (const k of ['calzon', 'cinta', 'media', 'alpargata', 'suela']) de[k] = busca(L.monte, 'loc-' + k); const ti = []; { const ve = (o) => { if (o.mat?.name === 'loc-tiras') ti.push(o); o.children.forEach(ve); }; ve(busca(L.monte, 'loc-calzon').parent); } const emp = (() => { let r = null; const ve = (o) => { if (o.mat?.name === 'loc-media' && o.geo !== de.media.geo) r = o; o.children.forEach(ve); }; ve(de.calzon.parent); return r; })();
    for (const s of [-1, 1]) { const cadera = E.group({ pos: [s * 10, 25.2, 0] }), rodilla = E.group({ pos: [0, -9.6, 0] }), tobillo = E.group({ pos: [0, -9.6, 0] }); cadera.add(copia(de.calzon), copia(de.cinta), rodilla); rodilla.add(copia(de.media), copia(ti[0], { pos: [0, -9.6, 0] }), tobillo); tobillo.add(...(ti[1] ? [copia(ti[1])] : []), ...(emp ? [copia(emp)] : []), copia(de.alpargata), copia(de.suela)); pi.add(cadera); patas.push({ cadera, rodilla, tobillo, s }); } }
  { const g = E.group({ scale: 3.5, pos: [0, .16, 0] }); g.add(copia(busca(L.campo, 'loc-busto2')), copia(busca(L.campo, 'loc-cachirulo2'))); F[1].g.add(g); F[1].in = g; }
  // gnomo y silla van tres veces: la que se compra y las dos que ya estaban en el banquillo
  const enano = busca(L.sala, 'loc-enano'), KG = 5, gn = [0, 1].map(() => { const g = E.group(); g.matrix = m4(); g.add(copia(enano, { scale: KG })); root.add(g); return g; }); F[3].g.add(copia(enano, { scale: KG }));
  const NS = 3, KS = 2, MS = new Float32Array(NS * 16), DS = new Float32Array(NS * 4), sillas = E.obj({ geo: busca(L.monte, 'loc-silla').geo, mat: busca(L.monte, 'loc-silla').mat, instances: MS, inst: DS, cull: false, bounds: [0, 0, 0, 1e4], ...dyn }); root.add(sillas);
  // ---- pañoletas ----
  const gP = E.geo(panoleta()), mP = E.mat({ name: 'tablero-panoleta', side: 'double', surf: S_PANO }), nudo = (pos, rot, esc) => ({ pos, rot, esc, o: E.obj({ geo: gP, mat: mP, matrix: m4(), ...dyn }) });
  const NU = [nudo([0, 1.52, 0], [.06, 0, 0], [.94, .52, 1.12]), nudo([0, .98, .02], [.10, 0, 0], [.50, .50, .50]), nudo([0, 0, 0], [0, 0, 0], [.17, .17, .17]), nudo([0, 1.33, .06], [.16, 0, 0], [.50, .48, .50]), nudo([0, 1.52, -.46], [-.1, 0, 0], [.41, .43, .17])]; NU.forEach((n, i) => (i === 2 ? root : F[i].g).add(n.o));

  // ---- efectos ----
  const plano = { position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }, gC = E.geo(plano), uX = [1, 0, 0], uY = [0, 1, 0];
  const nube = (Q, mat, order) => { const M = new Float32Array(Q.length * 16), D = new Float32Array(Q.length * 4); Q.forEach((q, i) => { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M[i * 16 + 12] = q[0]; M[i * 16 + 13] = q[1]; M[i * 16 + 14] = q[2]; D.set(q.slice(3), i * 4); }); const o = E.obj({ geo: gC, mat, instances: M, inst: D, cull: false, bounds: [0, 0, 0, 1e4], order, ...dyn }); root.add(o); return o; };
  const MARCHA = [[44, -50, 11], [12, -58, 9], [1.2, -1.2, .86], [-3.4, 2.6, 1], [5.2, 2.2, 1]];      // x, z y tamaño con que la persiguen
  const uM = { uU: 0, uX, uY }, uP = { uU: 0, uX, uY, uLuz: 1 }, R = rng(77), Q = [], D = [], COL = { 1: 0, 3: 1, 4: 2, 5: 3 }, SUBE = (i) => HIELO + .42 + i * .11;
  PIEZAS.forEach((p, i) => { const t = G.compra[i], [ax, az] = asiento(p.ast), [x, z] = casilla(...p.cas), [mx, mz] = MARCHA[i]; for (let k = 0; k < 34; k++) Q.push([x, .15, z, t + BOTE[1], R(), 0, COL[p.coste]]); for (let k = 0; k < (p.copias ? 26 : 12); k++) Q.push([ax, .3, az, t + CAE[1], R(), 0, p.copias ? 3 : COL[p.coste]]); for (let k = 0; k < 22; k++) Q.push([mx, suelo(mx, mz) + .2, mz, SUBE(i) + R() * .25, R(), 2, COL[p.coste]]); for (let k = 0; k < 9; k++) D.push([x, .1, z, t + BOTE[1], (k + R()) / 9, 0, 0]); for (let k = 0; k < 7; k++) D.push([ax, .1, az, t + CAE[1], (k + R()) / 7, 0, 0]); });
  for (const [k, n] of [[[0, 0], hi ? 170 : 90], ...PIEZAS.map((p) => [casilla(...p.cas), hi ? 26 : 14]), [casilla(...CASA.ana), hi ? 40 : 20]]) for (let i = 0; i < n; i++) Q.push([k[0] + (R() - .5) * 1.5, .3, k[1] + (R() - .5) * 1.5, G.sinergia + R() * .35, R(), 1, 3]);
  const motas = nube(Q, E.mat({ name: 'tablero-motas', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: uM, vert: MOTA_V, surf: S_MOTA }), 7), polvo = nube(D, E.mat({ name: 'tablero-polvo', blend: 'alpha', unlit: true, side: 'double', cast: false, uniforms: uP, vert: POLVO_V, surf: S_POLVO }), 6);
  const NH = 6, MZ = new Float32Array(NH * 16), DZ = new Float32Array(NH * 4); [...PIEZAS.map((p) => p.cas), CASA.ana].forEach((c, i) => { const [x, z] = casilla(...c); trs(MZ.subarray(i * 16, i * 16 + 16), [x, 0, z], [0, 0, 0], 1); });
  const haces = E.obj({ geo: E.geo(grid(24, 6, (u, v) => [Math.sin(u * TAU) * .95, v * 9, Math.cos(u * TAU) * .95])), mat: E.mat({ name: 'tablero-haz', blend: 'add', unlit: true, side: 'double', cast: false, vert: HAZ_V, surf: S_HAZ }), instances: MZ, inst: DZ, cull: false, bounds: [0, 4, 0, 16], order: 6, ...dyn });
  const uO = { uR: 0, uA: 1, uK: 0, uC: ORO }, onda = E.obj({ geo: E.geo({ position: new Float32Array([-24, 0, -24, 24, 0, -24, 24, 0, 24, -24, 0, 24]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint16Array([0, 2, 1, 0, 3, 2]) }), pos: [0, .22, 0], mat: E.mat({ name: 'tablero-onda', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: uO, surf: S_ONDA }), order: 5, ...dyn }); root.add(haces, onda);
  const luz = { pos: [CX, YB + 5, CZ + 2], color: [0, 0, 0], radius: 22, on: 1 }; let puntos = [luz];

  // ---- dónde está cada uno en cada momento ----
  const st = PIEZAS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, cab: 0, s: 0, sq: 0, casa: false })), v3 = [0, 0, 0], r3 = [0, 0, 0], e3 = [1, 1, 1], mA = m4(), mB = m4();
  const golpe = (v) => (v < 0 ? 0 : Math.exp(-v * 9) * Math.cos(v * 26)), salta = (u, t, d, h) => { const k = (u - t) / d; return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0; };
  // salto de SCOUT 6 (con una vuelta) y el de ¡LISTOS!, todos a la vez
  function fiesta(o, u, r) { const t = G.sinergia + r * .035, k = clamp((u - t) / .62); o.y += salta(u, t, .62, 1.5) + salta(u, G.listos, .40, .75); o.yaw += TAU * easeInOut(k); o.sq += golpe(u - t - .62) * .16 + golpe(u - G.listos - .40) * .20; }
  function pieza(i, u) {
    const p = PIEZAS[i], o = st[i], t = G.compra[i], v = u - t; o.casa = v >= BOTE[1]; o.cab = o.sq = o.y = o.yaw = 0; o.s = 1;
    if (u < SUBE(i) + .5) {      // corriendo tras ella, y luego se lo lleva la carta
      const [x, z, k] = MARCHA[i], q = easeIn((u - SUBE(i)) / .5), a = Math.min(u, HIELO); o.x = x + (i < 2 ? 5 : 12) * (HIELO - a); o.z = z; o.yaw = -Math.PI / 2 + q * 5; o.y = suelo(o.x, z) + q * (i < 2 ? 14 : 5); o.s = k * (1 - q); if (i < 2) o.y -= .3; if (i > 2) { const w = a * 17 + i * 2; o.y += Math.abs(Math.sin(w)) * .45; o.cab = .25 * Math.cos(w); } return o;
    }
    if (v < CAE[0]) { o.s = 0; return o; }
    const [ax, az] = asiento(p.ast), [hx, hz] = casilla(...p.cas), k = clamp((v - BOTE[0]) / (BOTE[1] - BOTE[0])), e = k * k * (3 - 2 * k); o.x = lerp(ax, hx, e); o.z = lerp(az, hz, e); o.y = 7 * (1 - easeIn((v - CAE[0]) / (CAE[1] - CAE[0]))) + 4 * 2.9 * k * (1 - k);
    o.sq = golpe(v - CAE[1]) * .22 * (1 - k) + golpe(v - BOTE[1]) * .26; o.s = p.copias && v > CAE[1] ? 1 : p.copias ? .82 : 1; if (p.copias) o.s += .22 * Math.exp(-Math.max(0, v - CAE[1]) * 7) * (v > CAE[1]); o.cab = -.18 * Math.sin(k * Math.PI);
    if (o.casa) fiesta(o, u, Math.hypot(hx, hz)); return o;
  }
  // matriz con aplastamiento: ancho lo que pierde de alto
  function planta(m, o, s = o.s) { const y = 1 - o.sq, x = 1 + o.sq * .5; v3[0] = o.x; v3[1] = o.y; v3[2] = o.z; r3[0] = o.cab; r3[1] = o.yaw; r3[2] = 0; trs(m, v3, r3, 1); s = Math.max(s, .0001); for (let i = 0; i < 3; i++) { m[i] *= s * x; m[4 + i] *= s * y; m[8 + i] *= s * x; } return m; }
  const mira = { ana: { pos: [0, 0, 0], yaw: 0, escala: 0, salto: 0, y: 0, sq: 0, x: 0, z: 0 }, ciervo: { pos: [0, 0, 0], yaw: 0, escala: 0, salto: 0, y: 0, sq: 0, x: 0, z: 0 } };
  function invitado(o, casa, u, t, giro) { const [x, z] = casilla(...casa), k = clamp((u - t) / .4); o.x = x; o.z = z; o.y = 6 * (1 - easeIn(k)); o.yaw = giro; o.sq = golpe(u - t - .4) * .2; if (k >= 1) fiesta(o, u, Math.hypot(x, z)); o.escala = k > 0 ? 1.25 : 0; o.salto = o.y; o.pos[0] = CX + x; o.pos[1] = YB + o.y + .02; o.pos[2] = CZ + z; }
  // dos huesos en el plano de la marcha
  function pata(p, dz, dy) { const d = Math.min(19.1, Math.hypot(dz, dy)), a = Math.atan2(dz, dy), b = Math.acos(clamp(d / 19.2, -1, 1)); p.cadera.rot[0] = -(a + b); p.rodilla.rot[0] = 2 * b; p.tobillo.rot[0] = a - b; p.cadera.dirty = p.rodilla.dirty = p.tobillo.dirty = true; }
  const poC = { clip: 'quieto', t: 0, clip2: null, t2: 0, blend: 0 }, poJ = { ...poC }, mH = m4(), mW = m4(), mN = m4();
  function ata(i, u) {      // la pañoleta: baja grande y se ciñe
    const n = NU[i], k = clamp((u - G.compra[i] - ANUDA) / .26), z = 1 + 1.0 * (1 - k) ** 2 - .16 * Math.sin(k * Math.PI) * k; n.o.visible = k > 0; if (!n.o.visible) return; for (let j = 0; j < 3; j++) e3[j] = n.esc[j] * z; v3[0] = n.pos[0]; v3[1] = n.pos[1] + 1.4 * (1 - easeOut(k)); v3[2] = n.pos[2]; trs(mN, v3, n.rot, 1); for (let c = 0; c < 3; c++) for (let j = 0; j < 3; j++) mN[c * 4 + j] *= e3[c];
    if (i === 2) { J.jointW('Head', mH); mW.set(mH); mW[12] -= CX; mW[13] -= YB + .055; mW[14] -= CZ; for (let c = 0; c < 3; c++) for (let j = 0; j < 3; j++) mW[c * 4 + j] = c === j ? 1 : 0; const a = st[2].yaw; mW[0] = Math.cos(a); mW[2] = -Math.sin(a); mW[8] = Math.sin(a); mW[10] = Math.cos(a); mW[12] -= .01 * mW[8]; mulM(n.o.matrix, mW, mN); } else n.o.matrix.set(mN); n.o.dirty = true;
  }
  function piezas(u) {
    for (let i = 0; i < 5; i++) { const o = pieza(i, u), f = F[i]; f.g.visible = i !== 2 && i !== 4 && o.s > .002; if (f.g.visible) { planta(f.m, o); f.g.dirty = true; } ata(i, i === 2 ? -1 : u); }
    { const corre = u < SUBE(0) + .5, w = Math.min(u, HIELO) * 7, a = u * 2.1, o = st[0], aire = o.y > .05 && !corre; for (const p of patas) { const f = Math.sin(w + (p.s > 0 ? Math.PI : 0)); if (corre) pata(p, f * 9, 17 - Math.max(0, Math.cos(w + (p.s > 0 ? Math.PI : 0))) * 5); else pata(p, aire ? 2.5 * p.s : 0, aire ? 18.4 : 17.9 + .35 * Math.sin(a)); } F[0].cu.pos[1] = 29.5 - (corre ? Math.abs(Math.sin(w)) * 1.2 : .33 * Math.sin(a)); F[0].cu.rot[2] = corre ? .05 * Math.sin(w) : .015 * Math.sin(a * .5); F[0].cu.dirty = true; const mi = corre ? 0 : -.38 * smooth(0, .2, u - G.compra[0]) * (1 - easeInOut((u - G.listos + .28) / 1.05)); F[0].cu.rot[0] = mi; F[1].in.rot[0] = u < SUBE(1) + .5 ? 0 : mi * .75; F[1].in.dirty = true; }      // desde arriba miran a la cámara: así se les ve la cara
    // el rey: caballo y jinete de verdad
    { const o = st[2], ve = o.s > .02; C.root.visible = J.root.visible = ve; if (ve) { const corre = u < SUBE(2) + .5; r3[0] = o.cab; r3[1] = o.yaw; r3[2] = 0; v3[0] = CX + o.x; v3[1] = YB + o.y; v3[2] = CZ + o.z; const s = .92 * o.s; trs(C.root.matrix, v3, r3, s); poC.clip = corre ? 'galope' : 'quieto'; poC.t = corre ? Math.min(u, HIELO) : u; poC.clip2 = null; poC.blend = 0; C.set(poC); poJ.clip = poC.clip; poJ.t = poC.t + (corre ? C.fase * .5 : 0); J.set(poJ); C.monta(J); C.root.dirty = J.root.dirty = true; } ata(2, ve ? u : -1); }
    // copias del banquillo y sillas
    const lleg = u - (T0 + 1.4); for (let j = 0; j < 2; j++) { const p = PIEZAS[3], v = u - G.compra[3] - CAE[1], q = easeIn((v + .12) / .12), [x, z] = asiento(p.copias[j]), [x2] = asiento(p.ast), k = clamp((lleg - j * .08) / .3); gn[j].visible = k > 0 && q < 1; if (gn[j].visible) { trs(gn[j].matrix, [lerp(x, x2, q), 5 * (1 - easeIn(k)) + Math.sin(q * Math.PI) * .6, z], [0, .1 - .2 * j, 0], .82); gn[j].dirty = true; } }
    let n = 0; { const o = st[4]; if (o.s > .002) { planta(MS.subarray(0, 16), o, o.s * KS); DS[0] = Math.min(u, HIELO) * 17; DS[1] = u < SUBE(4) + .5 ? 1 : .0; DS[2] = .3; DS[3] = 0; n = 1; } }
    for (let j = 0; j < 2; j++) { const p = PIEZAS[4], v = u - G.compra[4] - CAE[1], q = easeIn((v + .12) / .12), [x, z] = asiento(p.copias[j]), [x2] = asiento(p.ast), k = clamp((lleg - .2 - j * .08) / .3); if (k > 0 && q < 1) { trs(MS.subarray(n * 16, n * 16 + 16), [lerp(x, x2, q), 5 * (1 - easeIn(k)) + Math.sin(q * Math.PI) * .6, z], [0, .12 - .24 * j, 0], KS * .82); DS[n * 4] = DS[n * 4 + 1] = 0; DS[n * 4 + 2] = .3 + .3 * j; DS[n * 4 + 3] = 0; n++; } }
    sillas.visible = n > 0; if (n) sillas.setInstances(MS, n, DS); { const o = NU[4].o; if (o.visible) { planta(F[4].m, st[4]); F[4].g.visible = true; F[4].g.dirty = true; } }
  }
  function tablero(u) {
    const ws = u - G.sinergia, wl = u - G.listos, ap = smooth(HIELO + 1.3, HIELO + 1.9, u) * (1 - .55 * smooth(G.listos, G.listos + .8, u)); 
    for (let i = 0; i < N; i++) { const h = H[i], t = HIELO + .22 + h.r * .062, k = clamp((u - t) / .5), y = -3.2 * (1 - easeOut(k)) + .28 * Math.sin(k * Math.PI) * k + (ws > 0 ? .34 * Math.exp(-(((h.r - ws * 13) / 1.7) ** 2)) * Math.exp(-ws * .9) : 0) - (wl > .4 ? .10 * Math.exp(-(wl - .4) * 8) : 0); h.y = y; MH[i * 16 + 13] = y;
      const sal = k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0, on = ws > 0 ? 3.2 * Math.exp(-(((h.r - ws * 13) / 1.9) ** 2)) + .35 * Math.exp(-ws * .8) : 0, li = wl > .4 ? .9 * Math.exp(-(wl - .4) * 4) : 0; DH[i * 4] = .05 * ap + .30 * sal + ORO[0] * on + li; DH[i * 4 + 1] = .11 * ap + .75 * sal + ORO[1] * on + li * .85; DH[i * 4 + 2] = .13 * ap + 1.05 * sal + ORO[2] * on + li * .5; }
    PIEZAS.forEach((p, i) => { const v = u - G.compra[i], c = COSTE[p.coste], d = idx(p.cas) * 4, a = v > BOTE[0] ? (v < BOTE[1] ? .6 : .34 + 2.6 * Math.exp(-(v - BOTE[1]) * 4.5)) : 0, g = smooth(0, .5, ws); if (a) for (let j = 0; j < 3; j++) DH[d + j] += lerp(c[j], ORO[j], g) * a * (1 + .5 * g); });
    for (const [q, c] of [[CASA.ana, ORO], [CASA.ciervo, [.55, .85, .30]]]) { const d = idx(q) * 4, a = u > T0 + 1.45 ? .34 + 1.6 * Math.exp(-(u - T0 - 1.45) * 5) : 0; for (let j = 0; j < 3; j++) DH[d + j] += c[j] * a; }
    losas.setInstances(MH, N, DH); hierba.setInstances(MH, N, DH);
    for (let i = 0; i < NB; i++) { const [x, z] = asiento(i), k = clamp((u - HIELO - .75 - Math.abs(i - 4) * .05) / .4), y = -3 * (1 - easeOut(k)) - .02 - 1.6 * smooth(G.listos - .2, G.listos + .5, u); trs(MB.subarray(i * 16, i * 16 + 16), [x, y, z], [0, i * 1.7, 0], .76); DB[i * 4 + 3] = i / 9; DB[i * 4] = DB[i * 4 + 1] = DB[i * 4 + 2] = 0; } PIEZAS.forEach((p, i) => { const v = u - G.compra[i] - CAE[1], c = p.copias ? ORO : COSTE[p.coste]; if (v > 0) for (let j = 0; j < 3; j++) DB[p.ast * 4 + j] += c[j] * 1.8 * Math.exp(-v * 6); }); tocones.setInstances(MB, NB, DB);
    const oro = oroEn(u); for (let i = 0; i < NM; i++) { const k = clamp((u - HIELO - .9 - i * .06) / .45), umbral = (i + 1) * 10, tq = cruza(umbral), a = oro >= umbral ? 1 : Math.max(0, 1 - (u - tq) * 4); trs(MM.subarray(i * 16, i * 16 + 16), [-AN * 4.34, -2.5 + 3.2 * easeOut(k) + .07 * Math.sin(u * 2 + i) - .35 * (1 - a), 3.3 - i * 1.0], [0, u * (oro >= umbral ? 1.6 : 0) + i * .5, 0], .95); DM[i * 4] = a; } monedas.setInstances(MM, NM, DM);
    for (let i = 0; i < NH; i++) { const t = G.sinergia + (i === 5 ? 0 : .05 + .03 * i), v = u - t, k = v > 0 ? easeOut(v / .35) : 0; DZ[i * 4] = Math.max(k, .001); DZ[i * 4 + 1] = 1 + .25 * Math.exp(-Math.max(0, v) * 5); DZ[i * 4 + 2] = v > 0 ? 1.9 * Math.exp(-v * 2.2) + .10 * (1 - smooth(1.6, 2.4, v)) : 0; } haces.visible = ws > 0 && ws < 2.4; if (haces.visible) haces.setData(DZ);
    onda.visible = ws > 0 && ws < 1.6; uO.uR = ws * 15; uO.uA = .7 + ws * 1.2; uO.uK = 1.5 * Math.exp(-ws * 2.6); Object.assign(onda.mat.u, uO);
    const b = ws > 0 ? 26 * Math.exp(-ws * 2.4) : 0; for (let j = 0; j < 3; j++) luz.color[j] = ORO[j] * b;
  }
  // ---- la partida: oro, ventas y rasgos, para el marcador y las monedas ----
  const oroEn = (u) => PIEZAS.reduce((a, p, i) => a - (u >= G.compra[i] ? p.coste : 0), 50), cruza = (n) => { for (let i = 0, a = 50; i < 5; i++) { a -= PIEZAS[i].coste; if (a < n) return G.compra[i]; } return 1e9; };

  // ---- cámara: a ras de hierba, la vista del tablero y, al final, la foto del equipo ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 34, roll: 0, focus: 0, aperture: 0, near: .3, far: 60000, up: [0, 1, 0] }, RAS = [-7.6, .95, 12.6, .6, 1.75, -2.2, 38], ALTO = [0, 14.3, 18.9, 0, -.6, 1.55, 35], EQUIPO = [-2.4, 2.4, 15.4, -.55, 1.7, -1, 34];
  function camara(u) {
    const a = easeInOut((u - HIELO - .25) / 1.25), b = easeInOut((u - G.listos + .28) / 1.05), g = clamp((u - HIELO) / .3) * (1 - a), d = (u - 36) * .07, K = (i) => lerp(lerp(RAS[i], ALTO[i], a), EQUIPO[i], b), v = [0, 1, 2, 3, 4, 5, 6].map(K);
    v[2] -= (1 - b) * a * clamp(d, 0, .5) + .10 * (u - G.listos) * b; v[1] -= (1 - b) * a * clamp(d, 0, .5) * .9; v[0] += g * .25 + b * .16 * (u - G.listos); if (b < 1 && a < 1) v[1] += Math.sin(a * Math.PI) * 1.5;
    let q = 0; for (let i = 0; i < 5; i++) { const w = u - G.compra[i] - BOTE[1]; if (w > 0) q += Math.exp(-w * 11) * Math.sin(w * 60) * .05 * (.4 + PIEZAS[i].coste * .2); } { const w = u - G.sinergia; if (w > 0) q += Math.exp(-w * 4.5) * Math.sin(w * 55) * .16; const l = u - G.listos - .4; if (l > 0) q += Math.exp(-l * 10) * Math.sin(l * 60) * .05; } v[1] += q; v[4] += q * .6;
    const as = E.canvas.width / Math.max(1, E.canvas.height), ab = Math.max(1, 1.72 / as); cam.fov = Math.min(74, 2 * Math.atan(Math.tan(v[6] * Math.PI / 360) * ab) * 180 / Math.PI); const h = Math.max(YB + v[1], P.height(CX + v[0], CZ + v[2]) + .55); cam.pos[0] = CX + v[0]; cam.pos[1] = h; cam.pos[2] = CZ + v[2]; cam.target[0] = CX + v[3]; cam.target[1] = YB + v[4]; cam.target[2] = CZ + v[5]; cam.roll = wobble(u * .4, 3) * .003 + .02 * (1 - a) * (1 - b); cam.focus = b > .5 ? 15.5 : 0; cam.aperture = b > .5 ? .006 * smooth(.5, 1, b) : 0;
    P.apunta(CX, YB, CZ - 1, lerp(lerp(20, 15, a), 11, b)); P.siembra(CX + lerp(0, v[0], .4), CZ + lerp(1, 5, 1 - a), 44, 34, .42, false); P.revela(cam); return cam;
  }
  // revelado: al congelarse, un golpe de frío; después, el prado se queda en penumbra y el tablero manda
  const casa = {}; function revelado(u) { const p = E.post, a = smooth(HIELO, HIELO + .08, u) * (1 - smooth(HIELO + .5, HIELO + 1.3, u)), b = smooth(HIELO + .4, HIELO + 1.5, u), c = smooth(G.listos - .1, G.listos + .9, u), w = u - G.sinergia; p.exposure *= lerp(1, 1.02, b * (1 - c)) * (1 + .05 * a); p.sat = casa.sat * lerp(1, .45, a) * lerp(1, 1.06, b); p.vignette = lerp(casa.vignette, .52, b * (1 - c * .5)); for (let j = 0; j < 3; j++) p.tint[j] = casa.tint[j] * lerp(1, [.80, 1, 1.22][j], a) * lerp(1, [.95, 1.0, 1.05][j], b * (1 - c)); const f = Math.max(u > HIELO ? .55 * Math.exp(-(u - HIELO) * 10) : 0, w > 0 ? .55 * Math.exp(-w * 7) : 0), o = w > 0; p.flash[0] = o ? 1 : .82; p.flash[1] = o ? .86 : .95; p.flash[2] = o ? .5 : 1; p.flash[3] = f; }

  const marca = capa ? creaMarcador(capa, { PIEZAS, G, PA: T.partida, EN: T.entrada, V0, T0, T1, HIELO, BOTE, CAE, ANUDA, oroEn }) : null, pun = [0, 0, 0];
  // dónde cae en pantalla la barra de vida de cada pieza (0–4 las compradas, 5 Ana, 6 el ciervo)
  function sitioBarra(i, w, h) { const o = i < 5 ? st[i] : i === 5 ? mira.ana : mira.ciervo; pun[0] = CX + o.x; pun[1] = YB + o.y + (i < 5 ? PIEZAS[i].alto : i === 5 ? 2.5 : 2.85); pun[2] = CZ + o.z; return E.project(pun, w, h); }
  const Pa = await buildPartida(E, { G, P: T.partida, PIEZAS }); P.root.add(Pa.root); let antes = null;
  const api = {
    root, nudos: NU, sillas, ana: mira.ana, ciervo: mira.ciervo, PIEZAS, st, F, marca, dibujos: Pa, centro: [CX, YB, CZ],
    entra() { if (antes) return; antes = { points: E.points, C: C.root.visible, J: J.root.visible, flash: [...E.post.flash], tint: [...E.post.tint], sat: E.post.sat, vignette: E.post.vignette }; casa.sat = E.post.sat; casa.vignette = E.post.vignette; casa.tint = [...E.post.tint]; puntos = [...(E.points || []).slice(0, 7), luz]; E.points = puntos; root.visible = true; },
    paso(u) {
      api.entra(); tablero(u); invitado(mira.ana, CASA.ana, u, T0 + 1.05, .12); invitado(mira.ciervo, CASA.ciervo, u, T0 + 1.15, -.35); piezas(u); const c = camara(u); revelado(u);
      const x = c.pos[0] - c.target[0], y = c.pos[1] - c.target[1], z = c.pos[2] - c.target[2], l = Math.hypot(x, y, z), h = Math.hypot(x, z); uX[0] = z / h; uX[2] = -x / h; uY[0] = -x * y / (l * h); uY[1] = h / l; uY[2] = -z * y / (l * h); motas.mat.u.uU = polvo.mat.u.uU = u; return c;
    },
    /** marcadores: después de E.frame (usan la cámara ya puesta) */
    rotula(u) { marca?.paso(u, u < T.partida.vuelve ? Pa.barra : sitioBarra); },
    /** dónde va cada pieza durante la compra, sin mover los modelos: lo usan los dibujos */
    coloca(u) { invitado(mira.ana, CASA.ana, u, T0 + 1.05, .12); invitado(mira.ciervo, CASA.ciervo, u, T0 + 1.15, -.35); for (let i = 0; i < 5; i++) pieza(i, u); return st; },
    /** el tramo entero, de la carrera a la foto: ver partida-paso.js */
    juego: (u, o) => Pso.juego(u, o), get destello() { return Pso.destello; },
    sal() { Pso.sal(); root.visible = false; marca?.fuera(); if (!antes) return; E.points = antes.points; C.root.visible = antes.C; J.root.visible = antes.J; E.post.sat = antes.sat; E.post.vignette = antes.vignette; for (let j = 0; j < 3; j++) E.post.tint[j] = antes.tint[j]; for (let j = 0; j < 4; j++) E.post.flash[j] = antes.flash[j]; antes = null; },
  };
  await marca?.prepara(); const Pso = creaPaso(E, { G, EN: T.entrada, PA: T.partida, J: Pa, P, C, Ji: J, Tb: api }); return api;
}
