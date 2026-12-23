// Los del grupo que «sagrada» necesita sueltos: Lucas, Ana y Alex en su jacuzzi con paracaídas. Son los mismos cuerpos y las mismas caretas de sus escenas; aquí van sin decorado.
// Las fotos se imprimen tal cual, sin retocar.
import { m4, mulM, clamp, trs, rng } from '../engine/math.js';
import { lathe, cylinder, torus, tube, merge, grid, sphere, box } from '../engine/shapes.js';
import { posador } from '../memes/cuerpos.js';
import { buildGente } from '../alex/gente.js';
import * as C from '../secretos/lucas-cosas.js';
import { pieza, MATE, GOMA, METAL, LUZ } from '../world/gags-cosas.js';

const U = {
  lucas: { p: new URL('../assets/lucas.pack', import.meta.url).href, c: new URL('../assets/lucas-c.webp', import.meta.url).href, n: new URL('../assets/lucas-n.webp', import.meta.url).href },
  ana: { p: new URL('../assets/ana-persona.pack', import.meta.url).href, c: new URL('../assets/ana-persona-c.webp', import.meta.url).href, n: new URL('../assets/ana-persona-n.webp', import.meta.url).href },
};
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const imagen = (src) => new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const lienzo = (S) => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };

export const COSAS = `s.ao=1.; s.albedo=vCol.rgb; float m=vCol.a; if(m>.9){ s.rough=.8; s.sheen=.2; } else if(m>.7){ s.rough=.24; s.clear=.8; } else if(m>.5){ s.rough=.34; s.metal=.8; } else { s.emissive=s.albedo*4.; s.albedo=vec3(0.); }`;
const PIEL = `void surf(inout Surface s){ vec3 d=texture(uC,vUV).rgb; float piel=smoothstep(.03,.09,d.r-d.b)*smoothstep(.05,.15,d.r); s.albedo=d; s.ao=1.; s.sss=.6*piel; s.rough=mix(.82,.5,piel); s.sheen=.35*(1.-piel); vec2 t=texture(uN,vUV).xy*2.-1.; t.y=-t.y; s.normal=perturb(s.normal,vWP,vUV,vec3(t,sqrt(max(.05,1.-dot(t,t))))); }`;
const CARTON = `void surf(inout Surface s){ if(vCol.r>.5){ vec3 c=mix(texture(uF,vUV).rgb,vec3(.8),smoothstep(.925,.94,vCol.g)); s.albedo=c; s.emissive=c*.10; s.rough=.6; } else { s.albedo=vec3(.42,.27,.145)*(.8+.4*noise(vOP*240.)); s.rough=.92; } s.ao=1.; }`;

// cuerpo + careta + lo que lleve puesto. set({ pos | matrix, yaw, clip, t }) o, con `posa`, hueso a hueso
async function persona(E, u, { foto, emoji, molde, extra = null, cosa }) {
  const [P, c, n] = await Promise.all([E.pack(u.p), bmp(u.c), bmp(u.n)]), cv = lienzo(512); C.cara(cv.getContext('2d'), foto, emoji, 0, 0, 512);
  const piel = E.mat({ name: 'del grupo', side: 'double', uniforms: { uC: E.tex(c, { wrap: 'clamp' }), uN: E.tex(n, { srgb: false, wrap: 'clamp' }) }, surf: PIEL }), carton = E.mat({ name: 'careta', uniforms: { uF: E.tex(cv, { wrap: 'clamp' }) }, surf: CARTON });
  const crew = E.crew(P, { count: 1, live: true, meshes: [{ geo: 'cuerpo', mat: piel }, { geo: C.alHueso(molde, P, 'Head'), mat: carton }, ...(extra ? [{ geo: C.alHueso(extra.geo, P, extra.hueso), mat: cosa }] : [])] }), B = posador(P, crew.pose(0));
  return { root: crew, B, hueso: (b, o = m4()) => crew.joint(0, b, o),
    // posa(B) retuerce lo que haga falta después de copiar el clip
    set({ clip = 'idle', t = 0, posa = null, ...s }) { B.clip(clip, t); posa?.(B); crew.visible = true; crew.set(0, { visible: true, scale: 1, matrix: null, pos: [0, 0, 0], yaw: 0, ...s }); crew.flush(); } };
}

export async function createLucas(E, url) {
  const cosa = E.mat({ name: 'atrezo de Lucas', surf: `void surf(inout Surface s){ ${COSAS} }` });
  return persona(E, U.lucas, { foto: await imagen(url('jugadores/p2.jpg')), emoji: '🤓', molde: C.careta(), extra: { geo: C.casco(), hueso: 'Head' }, cosa });
}

// pañoleta scout: rulo alrededor del cuello, pico a la espalda y las dos puntas con su nudo
function panoleta() {
  const Y = 1.425, rulo = tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.sin(a) * .098, Y + .035 * (1 - Math.cos(a)) * .5 - .03, -.025 + Math.cos(a) * .098]; }), .019, 8), L = [pieza(rulo, '#c60b1e', MATE)];
  L.push(pieza(grid(8, 8, (u, v) => { const x = (u - .5) * .30 * (1 - v); return [x, Y - .01 - v * .20, -.125 - .035 * Math.sin(v * 2.2) + x * x * .5]; }), '#f4b400', MATE), pieza(torus(.017, .009, 16, 8), '#3a1c0c', GOMA, [0, Y - .075, .088], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) L.push(pieza(grid(4, 8, (u, v) => { const w = (u - .5) * (.022 + .05 * v); return [s * (.012 + .038 * v) + w, Y - .08 - .15 * v, .092 + .018 * Math.sin(v * 3)]; }), s < 0 ? '#c60b1e' : '#f4b400', MATE)); return merge(L);
}
export async function createAna(E, url) {
  const K = 1.42, molde = C.mueve(C.careta(), [0, 1.61 - K * 1.628, .108 - K * .178], [0, 0, 0], K), cosa = E.mat({ name: 'pañoleta', side: 'double', surf: `void surf(inout Surface s){ ${COSAS} }` });
  return persona(E, U.ana, { foto: await imagen(url('selecciones/ana-foto.jpg')), emoji: '🤠', molde, extra: { geo: panoleta(), hueso: 'Spine2' }, cosa });
}

// Alex, dentro de su jacuzzi de madera, que baja en paracaídas. Origen en el centro del fondo de la cuba
const RC = 1.18, HC = .92;
export async function createAlex(E, url) {
  const foto = await imagen(url('jugadores/p1.jpg')), sol = [-.8, .35, .5], G = await buildGente(E, { uBola: [0, 9, 0, 0], uRit: [0, 0, 0, 0], uSol: sol }, { foto, emoji: '😎', quien: ['alex'] }), root = E.group(), cuba = E.group(), vela = E.group();
  const duela = [], n = 26; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; duela.push(pieza(cylinder(.148, .158, HC, 4), i % 3 ? '#7b4a24' : '#8f5a2e', MATE, [Math.sin(a) * RC, HC / 2, Math.cos(a) * RC], [0, a + Math.PI / 4, 0], [1, 1, .5])); }
  for (const y of [.14, .78]) duela.push(pieza(torus(RC + .07, .018, 60, 8), '#c9a24a', METAL, [0, y, 0])); duela.push(pieza(lathe([[.001, .06], [RC, .06]], 40), '#4a2c14', MATE), pieza(torus(RC, .062, 60, 10), '#a06a38', GOMA, [0, HC, 0]));
  cuba.add(E.obj({ geo: merge(duela), mat: E.mat({ name: 'cuba', side: 'double', surf: `void surf(inout Surface s){ ${COSAS} s.albedo*=.75+.5*noise(vOP*vec3(30.,3.,30.)); }` }) }));
  const agua = E.mat({ name: 'agua con burbujas', roughness: .08, side: 'double', cast: false, uniforms: { uK: 0 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float r=length(P.xz); P.y+=(.018+.09*uK)*(noise(vec3(P.xz*6.,uTime*3.))-.5)+.05*uK*sin(r*14.-uTime*13.); }',
    surf: 'void surf(inout Surface s){ float e=noise(vec3(vOP.xz*11.,uTime*2.2))*.6+noise(vec3(vOP.xz*29.,uTime*3.4))*.5,f=smoothstep(.52,.80,e+.16*uK); s.albedo=mix(vec3(.02,.24,.30),vec3(.86),f); s.rough=mix(.07,.8,f); s.emissive=vec3(.02,.22,.26)*.6*(1.-f); }' });
  const sup = E.obj({ geo: grid(48, 14, (u, v) => [Math.sin(u * 6.2832) * v * (RC - .04), HC - .13, Math.cos(u * 6.2832) * v * (RC - .04)]), mat: agua, static: false }); cuba.add(sup, G.root); root.add(cuba, vela);
  // la campana: doce gajos rojos y amarillos y sus cordinos hasta el borde
  const tela = E.mat({ name: 'paracaídas', side: 'double', uniforms: { uAire: 1 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=atan(P.x,P.z); float g=1.-.06*abs(cos(a*6.))*uv.y; P.xz*=g*mix(.12,1.,uAire); P.y=mix(P.y*1.0,P.y-.5*uv.y,1.-uAire)+.10*sin(uTime*5.+a*3.)*uv.y; }',
    surf: 'void surf(inout Surface s){ float g=floor((atan(vOP.x,vOP.z)/6.28319+.5)*12.); s.albedo=mod(g,2.)<.5?vec3(.72,.02,.03):vec3(.92,.55,.03); s.rough=.8; s.sss=.8; s.sheen=.2; s.ao=1.; s.emissive=s.albedo*.10; }' }), RV = 3.6, YV = 6.4;
  vela.add(E.obj({ geo: grid(72, 16, (u, v) => { const a = u * Math.PI * 2, b = v * 1.42; return [Math.sin(a) * Math.sin(b) * RV, YV + Math.cos(b) * RV * .72, Math.cos(a) * Math.sin(b) * RV]; }, { flip: true }), mat: tela, static: false }));
  const cabo = []; for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI * 2; cabo.push(tube([[Math.sin(a) * RC, HC, Math.cos(a) * RC], [Math.sin(a) * RV * .97, YV + .35, Math.cos(a) * RV * .97]], .012, 4)); } const cabos = E.obj({ geo: merge(cabo), mat: E.mat({ name: 'cordinos', color: [.75, .72, .65] }) }); vela.add(cabos);
  // un salpicón: gotas que saltan de la cuba
  const pato = E.obj({ geo: merge([pieza(sphere(1, 18, 12), '#ffd000', GOMA, [0, .045, 0], [0, 0, 0], [.095, .075, .12]), pieza(sphere(.066, 16, 10), '#ffd000', GOMA, [0, .16, .065]), pieza(sphere(1, 12, 8), '#ff6a00', GOMA, [0, .15, .13], [0, 0, 0], [.034, .014, .034])]), mat: E.mat({ name: 'patito', surf: `void surf(inout Surface s){ ${COSAS} }` }), static: false }); cuba.add(pato);
  return { root, cuba, RC, HC, hueso: (b, o = m4()) => mulM(o, root.matrix, G.mat4('alex', b, o)),      // hueso de Alex en el mundo
    // m: dónde está la cuba · vuela: 1 con el paracaídas abierto, 0 sin él · agita: chapuzón 0…1
    set(m, { clip = 'mira', t = 0, vuela = 0, agita = 0, yaw = 0 } = {}) { root.visible = true; root.matrix = m; root.dirty = true; vela.visible = vuela > .02; tela.u.uAire = clamp(vuela); agua.u.uK = agita; G.set('alex', { visible: true, pos: [0, .06 + .05 * agita, 0], yaw, clip, t, clip2: null, blend: 0 }); G.flush(); pato.matrix = trs(m4(), [.66, HC - .14 + .02 * Math.sin(t * 3), .52], [.1 * Math.sin(t * 2), t * .5, .1 * Math.sin(t * 2.7)], 1); pato.dirty = true; } };
}

// Atrezo suelto de la escena: soga, saco de balones vacío, saco de cemento, anillo del acelerador con todo lo que se traga y tirolina
export function createCosas(E, { hueco, pie, soga: [x0, x1, y, z] }) {
  const root = E.group(), mat = E.mat({ name: 'atrezo de la obra', side: 'double', surf: `void surf(inout Surface s){ ${COSAS} s.albedo*=.82+.36*noise(vOP*38.); }` }), pon = (g, o = {}) => { const n = E.obj({ geo: Array.isArray(g) ? merge(g) : g, mat, static: false, ...o }); root.add(n); return n; }, R = rng(12);
  // la soga da dos vueltas al balón y se va por los dos lados
  const hilo = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, x = a + (b - a) * k; return [x, y - .30 * Math.sin(k * Math.PI) * (Math.abs(b - a) / 8) - .06 * Math.sin(k * 9), z + .05 * Math.sin(k * 7)]; });
  const soga = pon([pieza(tube(hilo(.1, x1), .021, 7), '#b98d4f', MATE), pieza(tube(hilo(-.1, x0), .021, 7), '#b98d4f', MATE), ...[-.045, .045].map((d) => pieza(torus(.125, .018, 30, 8), '#a97d42', MATE, [hueco[0] + d, hueco[1], hueco[2] + .02], [0, 0, Math.PI / 2])), pieza(tube([[0, y, z - .05], [.04, y, hueco[2] + .15], [.1, y, z]], .021, 7), '#b98d4f', MATE), pieza(tube([[0, y, z - .05], [-.04, y, hueco[2] + .15], [-.1, y, z]], .021, 7), '#b98d4f', MATE)]);
  const red = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; for (const s of [-1, 1]) red.push(pieza(tube(Array.from({ length: 14 }, (_, k) => { const v = k / 13, r = .03 + .17 * Math.sin(v * Math.PI * .92) * (1 - .35 * v), b = a + s * v * 2.1; return [Math.sin(b) * r, -.62 * v, Math.cos(b) * r]; }), .0055, 5), '#e9e4d6', MATE)); } red.push(pieza(torus(.034, .012, 18, 8), '#1c4fb0', MATE)); const saco = pon(red);
  const cem = grid(40, 24, (u, v) => { const a = u * Math.PI * 2, b = (v - .5) * Math.PI, c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .5, d = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .5, e = Math.abs(Math.cos(b)) ** .35; return [c * .36 * e, .24 + .21 * Math.sin(b) * (1 + .2 * Math.sin(a * 5)) + .02 * Math.sin(a * 9 + b * 7), d * .92 * e]; }), letra = lienzo(512), g = letra.getContext('2d'); g.fillStyle = '#c9b48c'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#a3231b'; g.fillRect(0, 150, 512, 210); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px Anton, Impact, sans-serif'; g.fillText('CEMENTO', 256, 232, 480); g.font = '400 44px Anton, Impact, sans-serif'; g.fillText('SECA EN 144 AÑOS', 256, 318, 460);
  const cemento = E.obj({ geo: cem, static: false, mat: E.mat({ name: 'saco de cemento', side: 'double', uniforms: { uT: E.tex(letra, { wrap: 'clamp' }) }, surf: 'void surf(inout Surface s){ float l=abs(vOP.x); vec3 c=vec3(.52,.44,.30); if(l>.2&&vOP.y>.02&&vOP.y<.45) c=texture(uT,vec2(vOP.x>0.?.5-vOP.z*.62:.5+vOP.z*.62,1.-(vOP.y-.02)/.43)).rgb; if(vOP.y>.33) c=texture(uT,vec2(.5+vOP.z*.62,.5+vOP.x*1.3)).rgb; s.albedo=c*(.72+.5*noise(vOP*24.)); s.rough=.93; s.ao=1.; s.normal=normalize(s.normal+.35*(vec3(noise(vOP*16.),noise(vOP*16.+5.),noise(vOP*16.+9.))-.5)); }' }) }); root.add(cemento);
  // acelerador de Lucas: dos aros alrededor del hueco y todo lo que no es el balón girando hacia él
  const aro = E.obj({ geo: merge([pieza(torus(.78, .055, 72, 12), '#8f98a4', METAL, [0, 0, 0], [Math.PI / 2, 0, 0]), pieza(torus(.62, .022, 72, 8), '#2ad4ff', LUZ, [0, 0, .03], [Math.PI / 2, 0, 0]), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return pieza(box(.17, .13, .15), i % 2 ? '#d8452b' : '#20262f', GOMA, [Math.sin(a) * .78, Math.cos(a) * .78, 0], [0, 0, -a]); })]), static: false, mat: E.mat({ name: 'acelerador', uniforms: { uK: 0 }, surf: `void surf(inout Surface s){ ${COSAS} if(m<.5){ float a=atan(vOP.x,vOP.y); s.emissive*=uK*(.6+2.2*pow(.5+.5*sin(a*3.-uTime*26.),6.)); } }` }) }); root.add(aro);
  const N = 90, I = new Float32Array(N * 16), D = new Float32Array(N * 4); for (let i = 0; i < N; i++) { for (const j of [0, 5, 10, 15]) I[i * 16 + j] = 1; for (let j = 0; j < 4; j++) D[i * 4 + j] = R(); }
  const mT = E.mat({ name: 'lo que se traga', side: 'double', uniforms: { uT: -1, uH: hueco }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=fract(iData.x+uT*(.35+.3*iData.y)),r=mix(5.5,.05,k*k)*(.5+.5*iData.z),a=iData.w*6.283+k*k*9.; if(uT<0.||uT*.65<k*.2){ P=vec3(0.,-900.,0.); return; } vec3 e=normalize(vec3(iData.y,iData.w,iData.z)-.5); float w=uTime*(4.+8.*iData.y),c=cos(w),n=sin(w); P=P*vec3(.4+iData.z,.4+iData.w,.3+.6*iData.y)*mix(1.,.12,k*k*k); P=P*c+cross(e,P)*n+e*dot(e,P)*(1.-c); N=N*c+cross(e,N)*n+e*dot(e,N)*(1.-c); P+=uH+vec3(sin(a)*r*1.2,cos(a)*r*.6,.35+(1.-k)*2.6*iData.y); }`,
    surf: 'void surf(inout Surface s){ int q=int(vInst.x*4.); s.albedo=q==0?vec3(.75,.42,.02):q==1?vec3(.34,.20,.09):q==2?vec3(.72,.70,.65):vec3(.65,.05,.02); s.rough=.6; s.ao=1.; }' });
  const trasto = E.obj({ geo: box(.5, .42, .16), mat: mT, instances: I, inst: D, cull: false, static: false }); root.add(trasto);
  return { root, soga, saco, cemento, aro, trasto,
    apaga() { for (const n of root.children) n.visible = false; },
    pon(o, m) { o.visible = true; if (m) { o.matrix = m; o.dirty = true; } },
    traga(t) { trasto.visible = t >= 0; mT.u.uT = t; aro.visible = true; aro.mat.u.uK = clamp(t * 2); }, pie };
}
