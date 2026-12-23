// Atrezo de la gente de la rave: banderas alemanas, espuma, la nave-jacuzzi, el volante de láseres de Lucas y la mesa de Gaudí. Todo geometría y sombreadores propios.
import { m4, clamp, lerp, smooth, rng, trs, mulM, invert } from '../engine/math.js';
import { lathe, cylinder, torus, sphere, merge, grid, box, card, at, extrude, tube } from '../engine/shapes.js';
import { pieza, MATE, GOMA, METAL, LUZ } from '../world/gags-cosas.js';
import { COSAS } from './elenco.js';

const TAU = Math.PI * 2, F_ = Math.PI / 2;
// las tres franjas, de arriba abajo; y: 0 arriba, 1 abajo
const FRANJAS = `vec3 alemana(float y){ return y<.3333?vec3(.012,.011,.012):y<.6667?vec3(.66,.004,.006):vec3(1.,.55,.0); }`;
const TELA_S = (y) => `void surf(inout Surface s){ float y=${y}; s.albedo=alemana(y)*(.92+.08*sin(vUV.x*900.)*sin(vUV.y*700.)); s.rough=.95; s.sheen=0.; s.sss=0.; s.ao=1.; s.albedo*=.55; s.emissive=s.albedo*(.16+.08*uGolpe)*(1.-uMorado); if(uMorado>.001) s.albedo=mix(s.albedo,vec3(.17,.075,.36)*(.3+1.6*sqrt(lum(s.albedo))),uMorado); }`;

/** Banderas con su palo, sin luz de fuera: con los focos de colores encima, el negro dejaba de ser negro. pon(i, base, inclinación x, inclinación z, giro) */
export function createBanderas(E, n = 4, [w, h, palo] = [1.75, 1.08, 2.7]) {
  const root = E.group(), u = { uGolpe: 0, uMorado: 0 }, L = [], tela = E.mat({ name: 'bandera alemana', side: 'double', cast: false, unlit: true, glsl: FRANJAS + 'uniform float uGolpe,uMorado;', uniforms: { ...u, uFase: 0 },
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=uv.x,t=uTime*8.5+uModel[3].x*3.; float a=k*6.-t,b=k*11.-t*1.6+uv.y*2.5; float d=(sin(a)*.16+sin(b)*.06)*k; P.z+=d; P.y-=.16*k*k+.04*sin(t*.5)*k; P.x-=.10*k*k; N=normalize(vec3(-(cos(a)*.96+cos(b)*.66)*k*.6,0.,1.)); }`, surf: `void surf(inout Surface s){ vec3 c=alemana(vUV.y)*(.92+.08*sin(vUV.x*900.)*sin(vUV.y*700.)); float n=abs(normalize(vN).x); c*=(.50-.26*n)*(1.+.35*uGolpe); s.albedo=vec3(0.); s.emissive=uMorado>.001?mix(c,vec3(.17,.075,.36)*(.15+.8*sqrt(lum(c))),uMorado):c; }` });
  const gT = E.geo(grid(28, 12, (x, y) => [.02 + x * w, palo - .04 - y * h, 0])), gP = E.geo(merge([pieza(at(cylinder(.016, .016, palo, 10), 0, palo / 2, 0), '#c9ccd2', METAL), pieza(sphere(.03, 12, 8), '#f0b400', METAL, [0, palo + .02, 0])])), mP = E.mat({ name: 'palo', cast: false, surf: `void surf(inout Surface s){ ${COSAS} }` });
  for (let i = 0; i < n; i++) { const g = E.group(); g.matrix = m4(); g.add(E.obj({ geo: gT, mat: tela, static: false }), E.obj({ geo: gP, mat: mP, static: false })); root.add(g); L.push(g); }
  return { root, tela, L, pon(i, p, ix = 0, iz = 0, giro = 0, s = 1) { const g = L[i]; g.visible = true; trs(g.matrix, p, [ix, giro, iz], s); g.dirty = true; }, estado(golpe, morado = 0) { tela.u.uGolpe = golpe; tela.u.uMorado = morado; } };
}

/** La toalla-bandera de Alex, en la postura de reposo: rodea el pecho por debajo de los brazos. Se cuelga de Spine2 */
export function createToalla(E, bind) {
  const inv = invert(m4(), bind), M = m4(), mat = E.mat({ name: 'Alex, envuelto en la bandera', side: 'double', glsl: FRANJAS + 'uniform float uGolpe,uMorado;', uniforms: { uGolpe: 0, uMorado: 0 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=uv.y; P.xz*=1.+.035*k*sin(uv.x*44.+uTime*2.); }', surf: TELA_S('vUV.y') });
  const g = grid(64, 14, (u, v) => { const a = -.35 + u * (TAU + .55), e = 1 + .012 * u, y = 1.375 - v * .62 - .02 * Math.cos(a * 2), rx = lerp(.205, .235, v) * e, rz = lerp(.150, .185, v) * e; return [Math.sin(a) * rx, y, -.005 + Math.cos(a) * rz + .015 * smooth(.2, .6, 1 - v)]; });
  const root = E.obj({ geo: g, mat, static: false }); root.matrix = M;
  return { root, mat, sigue(hueso) { mulM(M, hueso, inv); root.dirty = true; } };
}

/** Luces de platillo volante bajo la cuba y el cono que baja de ella */
export function createNave(E, RC) {
  const root = E.group(); root.matrix = m4(); const aro = E.obj({ geo: merge([pieza(torus(RC + .10, .07, 72, 12), '#aab4c4', METAL, [0, .05, 0]), pieza(lathe([[.2, -.16], [RC * .7, -.10], [RC + .05, .02]], 48), '#7f8998', METAL), ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return pieza(sphere(.062, 12, 8), ['#ff2d6e', '#25d8ff', '#a6ff1e', '#ffb52e'][i % 4], LUZ, [Math.sin(a) * (RC + .16), .05, Math.cos(a) * (RC + .16)]); })]), static: false, mat: E.mat({ name: 'platillo', uniforms: { uOn: 1 }, surf: `void surf(inout Surface s){ ${COSAS} if(m<.5){ float a=atan(vOP.x,vOP.z)/6.28319*16.; s.emissive*=(.35+3.2*step(.6,fract((a-uTime*14.)*.25)))*uOn; } }` }) });
  const mat = E.mat({ name: 'cono de luz', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uK: 1, uL: 1 }, surf: 'void surf(inout Surface s){ vec3 V=normalize(uCam-vWP); float f=abs(dot(normalize(vN),V)),y=vOP.y; float n=.6+.7*fbm(vec3(vWP.xz*.5,vWP.y*.25-uTime*.8)); float an=.75+.25*sin(vWP.y*5.-uTime*16.); s.albedo=vec3(0.); s.emissive=vec3(.50,.72,1.)*uK*f*f*n*an*mix(1.,.22,y)*soft(.7)*.55; s.alpha=1.; }' });
  const cono = E.obj({ geo: grid(56, 8, (u, v) => [Math.sin(u * TAU) * lerp(1, 2.6, v), -v, Math.cos(u * TAU) * lerp(1, 2.6, v)]), mat, static: false, cull: false, order: 3 }); cono.matrix = m4();
  const forro = E.obj({ geo: grid(48, 1, (u, v) => [Math.sin(u * TAU) * (RC - .05), .04 + v * .80, Math.cos(u * TAU) * (RC - .05)]), static: false, mat: E.mat({ name: 'forro de la cuba', side: 'double', surf: 'void surf(inout Surface s){ s.albedo=vec3(.075,.036,.014)*(.7+.6*noise(vOP*vec3(26.,3.,26.))); s.rough=.8; s.ao=1.; }' }) }); root.add(aro, forro, cono);      // por dentro, para que no se vea la calle entre las duelas
  return { root, aro, cono, pon(m, alto, k) { root.matrix.set(m); root.dirty = true; aro.mat.u.uOn = clamp(k * 2); trs(cono.matrix, [0, -.1, 0], [0, 0, 0], [1, Math.max(.01, alto), 1]); cono.dirty = true; cono.visible = k > .01 && alto > .15; mat.u.uK = k; } };
}

/** Espuma: copos que salen disparados del jacuzzi, caen y se amontonan. set(t): segundos desde que aterriza; queda: 1 toda, 0 nada */
export function createEspuma(E, { n = 420, pos, r = 7.5 }) {
  const M = new Float32Array(n * 16), D = new Float32Array(n * 4), R = rng(77); for (let i = 0; i < n; i++) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; for (let k = 0; k < 4; k++) D[i * 4 + k] = R(); }
  const mat = E.mat({ name: 'espuma', cast: false, uniforms: { uT: -1, uP: pos, uR: r, uQ: 1, uMorado: 0 },
    // x: ángulo · y: distancia · z: tamaño · w: retraso. Un tercio se queda desbordando de la cuba
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; float borde=step(d.y,.24),q=borde>.5?d.y/.24:(d.y-.24)/.76,t=uT-d.w*mix(.75,.2,borde); if(t<0.||uQ<.02){ P=vec3(0.,-900.,0.); return; }
 float a=d.x*6.28319,R=mix(1.35+q*q*uR,1.02+.26*q,borde),T=.45+.6*d.z,k=min(t/T,1.),e=1.-pow(1.-k,1.7); float cae=.12+.34*(1.-q)*d.z; vec3 c=borde>.5?vec3(0.,mix(.90,.55,q*smoothstep(0.,1.2,t)),0.):vec3(0.,mix(.95,cae,k)+(.7+1.5*d.z)*(.45+.55*q)*4.*k*(1.-k),0.); c.xz=vec2(sin(a),cos(a))*mix(.7,R,e);
 float g=mix(.05+.10*d.z,.10+.17*d.z*d.z+.07*d.x,smoothstep(0.,.9,t))*uQ*(borde>.5?.52:1.); vec3 p=normalize(P); float m=.80+.42*noise(p*2.6+d.x*40.)+.13*noise(p*7.+d.y*30.); N=normalize(p+.55*(vec3(noise(p*3.+d.x*40.),noise(p*3.+d.x*40.+7.),noise(p*3.+d.x*40.+13.))-.5)); g*=smoothstep(1.3,3.,distance(c+uP,uCam)); P=p*g*m*vec3(1.18,.82+.18*(1.-k),1.18)+c+uP; P.y=max(P.y,.012); }`,
    surf: `void surf(inout Surface s){ float b=noise(vWP*58.)*.6+noise(vWP*120.)*.4; s.albedo=mix(vec3(.50,.55,.60),vec3(.66),b); s.rough=.6; s.sss=.35; s.sheen=.3; s.ao=.55+.45*smoothstep(-.4,.6,s.normal.y); s.normal=normalize(s.normal+.35*(vec3(noise(vWP*46.),noise(vWP*46.+5.),noise(vWP*46.+9.))-.5)); s.emissive=vec3(.05,.065,.085)*s.ao; if(uMorado>.001) s.albedo=mix(s.albedo,vec3(.42,.24,.72),uMorado); }` });
  const root = E.obj({ geo: sphere(1, n > 300 ? 22 : 16, n > 300 ? 14 : 10), mat, instances: M, inst: D, cull: false, static: false });
  return { root, mat, set(t, queda = 1) { root.visible = t >= 0; mat.u.uT = t; mat.u.uQ = queda; } };
}

/** Pompas de jabón que suben despacio desde la espuma */
export function createPompas(E, { n = 90, pos, r = 8 }) {
  const M = new Float32Array(n * 16), D = new Float32Array(n * 4), R = rng(5); for (let i = 0; i < n; i++) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; for (let k = 0; k < 4; k++) D[i * 4 + k] = R(); }
  const mat = E.mat({ name: 'pompas', blend: 'add', unlit: true, cast: false, uniforms: { uT: -1, uP: pos, uR: r }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec4 d=iData; float t=uT-d.w*1.2; if(t<0.){ P=vec3(0.,-900.,0.); return; } float v=.6+1.3*d.z,a=d.x*6.28319+.3*sin(t+d.w*9.),q=sqrt(d.y); P=P*(.035+.085*d.z*d.y)*smoothstep(0.,.3,t)+uP+vec3(sin(a)*(1.+q*uR*min(1.,.4+t*.25)),.9+v*t+.15*sin(t*3.+d.x*30.),cos(a)*(1.+q*uR*min(1.,.4+t*.25))); }`,
    surf: 'void surf(inout Surface s){ vec3 V=normalize(uCam-vWP); float f=1.-abs(dot(normalize(vN),V)); vec3 c=.5+.5*cos(6.283*(f*1.6+vInst.x)+vec3(0.,2.1,4.2)); s.albedo=vec3(0.); s.emissive=c*(pow(f,3.)*.75+.03)+vec3(1.2)*smoothstep(.985,.997,dot(normalize(vN),normalize(V+vec3(-.3,1.,.2)))); s.alpha=1.; }' });
  const root = E.obj({ geo: sphere(1, 16, 12), mat, instances: M, inst: D, cull: false, static: false, order: 4 }); return { root, set(t) { root.visible = t >= 0; mat.u.uT = t; } };
}

/** El acelerador de Lucas convertido en volante de los láseres: pie de caja de sonido, aro que gira y abanico de haces que sigue al aro */
export function createVolante(E, { r = .36, rayos = 7 } = {}) {
  const root = E.group(); root.matrix = m4(); const cosa = E.mat({ name: 'puesto de Lucas', uniforms: { uGolpe: 0 }, surf: `void surf(inout Surface s){ ${COSAS} if(m<.5) s.emissive*=.45+.9*uGolpe; }` });
  const w = .85, H = 1.2, bordes = []; for (const y of [.02, H - .02]) for (const [x, z, a, b] of [[0, w, 1, 0], [0, -w, 1, 0], [w, 0, 0, 1], [-w, 0, 0, 1]]) bordes.push(pieza(box(a ? w * 2 : .025, .025, b ? w * 2 : .025), '#a6ff1e', LUZ, [x, y, z]));
  root.add(E.obj({ geo: merge([pieza(box(w * 2, H, w * 2), '#15161b', MATE, [0, H / 2, 0]), ...bordes, pieza(cylinder(.05, .09, .94, 16), '#a9b1bd', METAL, [0, H + .47, .54])]), mat: cosa }));
  const aro = E.obj({ geo: merge([pieza(torus(r, .034, 64, 12), '#9aa4b2', METAL, [0, 0, 0], [F_, 0, 0]), pieza(torus(r - .055, .012, 64, 8), '#2ad4ff', LUZ, [0, 0, .012], [F_, 0, 0]), pieza(cylinder(.07, .07, .06, 24), '#e30d16', GOMA, [0, 0, 0], [F_, 0, 0]), ...[0, 1, 2].map((i) => pieza(box(.030, r, .022), '#6f7885', METAL, [Math.sin(i * TAU / 3 + Math.PI) * r / 2, Math.cos(i * TAU / 3 + Math.PI) * r / 2, 0], [0, 0, -(i * TAU / 3 + Math.PI)])), ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return pieza(box(.10, .075, .085), i % 2 ? '#d8452b' : '#20262f', GOMA, [Math.sin(a) * r, Math.cos(a) * r, 0], [0, 0, -a]); })]), mat: cosa, static: false }); aro.matrix = m4(); root.add(aro);
  const C = [0, H + .98, .60], I = new Float32Array(rayos * 16), D = new Float32Array(rayos * 4); for (let i = 0; i < rayos; i++) { I[i * 16] = I[i * 16 + 5] = I[i * 16 + 10] = I[i * 16 + 15] = 1; D[i * 4] = rayos > 1 ? i / (rayos - 1) * 2 - 1 : 0; D[i * 4 + 1] = i % 3; }
  const laser = E.mat({ name: 'láser de Lucas', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uM: 0, uK: 0, uC0: C }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=iData.x*.62-uM*.75; vec3 d=normalize(vec3(sin(a),.52+.20*cos(iData.x*3.+uM*2.),cos(a))); vec3 p=uC0+d*P.y*42.; vec3 v=normalize(uCam-(uModel*vec4(p,1.)).xyz),l=normalize(cross(d,v)); float g=max(.012,length(uCam-(uModel*vec4(p,1.)).xyz)*.0016); P=p+l*P.x*g*5.; }`,
    surf: 'void surf(inout Surface s){ float x=abs(vUV.x*2.-1.); int q=int(vInst.y+.5); vec3 c=q==0?vec3(.20,1.,.10):q==1?vec3(1.,.08,.45):vec3(.08,.6,1.); s.albedo=vec3(0.); s.emissive=(c*exp(-x*x*9.)*1.1+vec3(1.)*exp(-x*x*70.)*1.6)*uK*(1.-.7*vUV.y); s.alpha=1.; }' });
  const haz = E.obj({ geo: { position: [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 1, 1, 0, 1], index: [0, 1, 2, 0, 2, 3] }, mat: laser, instances: I, inst: D, cull: false, static: false, order: 5 }); root.add(haz);
  return { root, aro, H, r, centro: C, set(m, giro, k, golpe) { root.matrix.set(m); root.dirty = true; trs(aro.matrix, C, [-.35, 0, giro], 1); aro.dirty = true; laser.u.uM = giro; laser.u.uK = k; cosa.u.uGolpe = golpe; haz.visible = k > .01; } };
}

/** Mesa de mezclas de Gaudí, con dos platos, sobre una plataforma redonda que gira. Origen en el suelo de la tarima; el público, en +Z */
export function createMesa(E, frase = 'DJ GAUDÍ') {
  const root = E.group(); root.matrix = m4(); const u = { uGolpe: 0, uPlato: 0 }, cosa = E.mat({ name: 'mesa de Gaudí', uniforms: u, surf: `void surf(inout Surface s){ ${COSAS} if(m<.5) s.emissive*=.5+.8*uGolpe; }` });
  const W = 2.5, H = .98, Dp = .72, Z = .62, L = [pieza(cylinder(1.72, 1.78, .12, 72), '#1a1b22', GOMA, [0, .06, 0]), pieza(torus(1.76, .022, 80, 8), '#ff2d8a', LUZ, [0, .12, 0]), pieza(box(W, H - .10, Dp), '#0c0d11', GOMA, [0, .10 + (H - .10) / 2, Z]), pieza(box(W + .06, .05, Dp + .06), '#22252d', METAL, [0, H + .02, Z])];
  for (const [x, y, w, h] of [[0, H - .03, W, .03], [0, .16, W, .03], [-W / 2, H / 2 + .06, .03, H - .2], [W / 2, H / 2 + .06, .03, H - .2]]) L.push(pieza(box(w, h, .03), '#a6ff1e', LUZ, [x, y, Z + Dp / 2 + .01]));
  for (const s of [-1, 1]) L.push(pieza(box(.70, .07, .62), '#2c3038', METAL, [s * .78, H + .08, Z]), pieza(cylinder(.03, .03, .10, 14), '#c8ced8', METAL, [s * .78 + .27, H + .16, Z - .22]), pieza(box(.022, .02, .34), '#d9dee6', METAL, [s * .78 + .22, H + .185, Z - .06], [0, -.35, 0]));
  L.push(pieza(box(.46, .09, .60), '#14161b', GOMA, [0, H + .09, Z])); for (let i = 0; i < 4; i++) { L.push(pieza(box(.012, .008, .20), '#3a3f4a', METAL, [-.15 + i * .10, H + .137, Z - .14]), pieza(box(.045, .022, .026), '#e8ebf0', GOMA, [-.15 + i * .10, H + .148, Z - .18 + .035 * i])); for (let j = 0; j < 3; j++) L.push(pieza(cylinder(.017, .020, .028, 12), ['#ff2d8a', '#25d8ff', '#ffb52e'][j], GOMA, [-.15 + i * .10, H + .148, Z + .04 + j * .075])); }
  root.add(E.obj({ geo: merge(L), mat: cosa, static: false }));
  const plato = E.mat({ name: 'platos', uniforms: u, surf: `void surf(inout Surface s){ float r=length(vOP.xz),a=atan(vOP.x,vOP.z); s.ao=1.; bool g=r<.105; s.albedo=vec3(.012); s.rough=.24+.10*sin(r*1500.); s.clear=.4; if(g){ s.albedo=mix(vec3(.86,.08,.36),vec3(.95,.72,.10),step(0.,sin(a*2.))); s.rough=.5; s.emissive=s.albedo*.25; } if(r>.278){ s.albedo=vec3(.7); s.metal=1.; s.rough=.3; s.emissive=vec3(1.,.12,.45)*step(.5,fract(a*9.55))*(.6+2.*uGolpe); } else if(!g&&abs(a)<.045) s.emissive=vec3(.9); }` }), platos = [-1, 1].map((s) => { const o = E.obj({ geo: cylinder(.29, .29, .028, 72), mat: plato, static: false }); o.matrix = m4(); root.add(o); return o; });
  // frontal: vúmetro y el nombre del que pincha
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 190px Anton, Impact, sans-serif'; g.fillText(frase, 512, 138, 960); const tx = E.tex(cv, { wrap: 'clamp' });
  const frente = E.obj({ geo: at(card(W - .16, H - .30), 0, .58, Z + Dp / 2 + .008), static: false, mat: E.mat({ name: 'pantalla de la mesa', cast: false, uniforms: { ...u, uTx: tx }, surf: `void surf(inout Surface s){ vec2 p=vUV; float col=floor(p.x*40.),v=.25+.75*noise(vec2(col*.7,floor(uTime*18.)*.37)); v*=.35+.65*uGolpe; float b=step(1.-p.y,v)*step(.18,fract(p.x*40.))*step(.22,fract(p.y*14.)); vec3 c=mix(vec3(.1,.9,1.),vec3(1.,.08,.5),1.-p.y); vec2 q=(p-vec2(.5,.48))/vec2(.62,.92)+.5; float t=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture(uTx,q).r:0.; s.albedo=vec3(.01); s.rough=.3; s.ao=1.; s.emissive=mix(c*b*.8,vec3(3.2,3.,2.6),t); }` }) }); root.add(frente);
  const mats = [cosa, plato, frente.mat];
  return { root, W, H, Z, platos: [[-.78, H + .13, Z], [.78, H + .13, Z]], set(m, giros, golpe) { root.matrix.set(m); root.dirty = true; platos.forEach((o, i) => { trs(o.matrix, [i ? .78 : -.78, H + .13, Z], [0, giros[i], 0], 1); o.dirty = true; }); for (const x of mats) x.u.uGolpe = golpe; } };
}

/** Cascos rosas, sobre la cabeza en reposo de Gaudí */
export function cascos() {
  const y = 1.655, z = .022, r = .118, arco = []; for (let i = 0; i <= 18; i++) { const a = -F_ + i / 18 * Math.PI; arco.push(pieza(box(.024, .034, .052), '#ff2d8a', GOMA, [Math.sin(a) * r, y + Math.cos(a) * (r + .042), z], [0, 0, -a], [1.6, .8, 1])); }
  for (const s of [-1, 1]) arco.push(pieza(cylinder(.056, .062, .044, 28), '#ff2d8a', GOMA, [s * .118, y - .01, z], [0, 0, -s * F_]), pieza(cylinder(.046, .046, .03, 28), '#1b1b20', MATE, [s * .094, y - .01, z], [0, 0, -s * F_]), pieza(torus(.040, .006, 28, 8), '#ffd6ea', LUZ, [s * .141, y - .01, z], [0, 0, F_])); return merge(arco);
}

/** Rayos de cómic detrás de Gaudí, en el estribillo */
export function createRayos(E) {
  const mat = E.mat({ name: 'rayos del estribillo', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uK: 0, uT: 0 }, surf: 'void surf(inout Surface s){ vec2 p=vUV*2.-1.; float r=length(p),a=atan(p.y,p.x)/6.28319*22.,i=floor(a),h=hash11(mod(i,22.)+3.); float w=.10+.16*h,l=smoothstep(w,w*.55,abs(fract(a)-.5)),t=fract(uT*(1.1+.7*h)+h*7.); float tramo=smoothstep(t*1.25-.45,t*1.25-.2,r)*smoothstep(t*1.25+.05,t*1.25,r); s.albedo=vec3(0.); s.emissive=vec3(1.,.62,.10)*l*(tramo*3.+.20)*smoothstep(.10,.24,r)*smoothstep(1.,.75,r)*uK; s.alpha=1.; }' });
  const root = E.obj({ geo: card(1, 1), mat, static: false, cull: false, order: 2 }); root.matrix = m4(); return { root, set(p, tam, k, t) { trs(root.matrix, p, [0, 0, 0], [tam, tam, 1]); root.dirty = true; mat.u.uK = k; mat.u.uT = t; root.visible = k > .01; } };
}

/** Barras de luz de Ana: una en cada puño. pon(i, matriz de la mano) */
export function createBarras(E) {
  const root = E.group(), L = ['#19ff5a', '#ff2d8a'].map((c) => { const o = E.obj({ geo: merge([pieza(cylinder(.019, .019, .62, 14), c, LUZ, [0, .31, 0]), pieza(cylinder(.024, .024, .15, 14), '#16181d', GOMA, [0, -.04, 0])]), static: false, mat: E.mat({ name: 'barra de luz', cast: false, surf: `void surf(inout Surface s){ ${COSAS} s.emissive*=2.2; }` }) }); o.matrix = m4(); root.add(o); return o; });
  return { root, L, pon(i, p, rx, rz) { trs(L[i].matrix, p, [rx, 0, rz], 1); L[i].dirty = true; } };
}

/** La puerta por la que pasa Mati: arco apuntado que se planta en mitad de la rave. Origen en el suelo; se cruza hacia +Z. set(abre 0–1, luz 0–1) */
export function createPuerta(E, w = 1.9, h = 3.5) {
  const root = E.group(), arco = (a, y0, y1) => { const P = [[-a, 0], [a, 0]], n = 12; for (let i = 0; i <= n; i++) { const t = i / n; P.push([a * Math.cos(t * F_ * .98) ** .75, y0 + (y1 - y0) * Math.sin(t * F_) ** 1.15]); } for (let i = n; i >= 0; i--) { const t = i / n; P.push([-a * Math.cos(t * F_ * .98) ** .75, y0 + (y1 - y0) * Math.sin(t * F_) ** 1.15]); } return P; }, a = w / 2;
  const fuera = arco(a, h * .56, h).slice(2), marco = tube([[a, 0, 0], ...fuera.map(([x, y]) => [x, y, 0]), [-a, 0, 0]], .11, 12), madera = E.mat({ name: 'puerta de Mati', side: 'double', surf: `void surf(inout Surface s){ ${COSAS} if(m>.9){ float t=abs(fract(vOP.x*4.2)-.5); s.albedo*=(.75+.5*noise(vOP*vec3(26.,2.,9.)))*mix(.35,1.,smoothstep(.03,.07,t)); } }` });
  root.add(E.obj({ geo: merge([pieza(marco, '#d9b23c', METAL), pieza(box(w + .5, .06, .7), '#2a1550', GOMA, [0, .03, 0])]), mat: madera, static: false }));
  const luz = E.obj({ geo: at(extrude(arco(a, h * .56, h), .01), 0, 0, -.12), static: false, mat: E.mat({ name: 'lo que hay tras la puerta', unlit: true, side: 'double', cast: false, uniforms: { uK: 1 }, surf: 'void surf(inout Surface s){ vec2 p=vOP.xy-vec2(0.,1.7); float a=atan(p.y,p.x)*3.8197,r=step(.5,fract(a+uTime*.25)); s.albedo=vec3(0.); s.emissive=mix(vec3(2.6,1.75,.08),vec3(3.4,2.7,.5),r)*uK; }' }) }); root.add(luz);
  const hoja = E.group(); hoja.matrix = m4(); hoja.add(E.obj({ geo: merge([pieza(at(extrude(arco(a - .03, h * .56, h - .06), .07), 0, 0, 0), '#4a1d86', MATE), pieza(sphere(.055, 16, 10), '#ffd23a', METAL, [a - .22, 1.12, .08]), ...[.5, 1.6].map((y) => pieza(box(w * .86, .07, .02), '#d9b23c', METAL, [0, y, .045]))]), mat: madera, static: false })); root.add(hoja); root.matrix = m4(); const giro = m4(), eje = m4();
  return { root, set(m, abre, k = 1) { root.matrix.set(m); root.dirty = true; trs(giro, [-a, 0, .06], [0, -1.95 * abre, 0], 1); trs(eje, [a, 0, 0], [0, 0, 0], 1); mulM(hoja.matrix, giro, eje); hoja.dirty = true; luz.mat.u.uK = k; } };
}
