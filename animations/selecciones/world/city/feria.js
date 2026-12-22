// Feria, puestos, ring, autobús, basílica, letreros y crucero: todo lo fijo va en una malla con un material común;
// lo que gira (noria, sillas voladoras, coches de choque) lo mueve el vertex shader. Un solo material (un solo programa): iData.w dice
// qué es cada cosa: 0 fijo · 1 noria · 2 sillas · 3 choque · 5 fuera de la explanada (no le llega la luz de la feria).
import { Malla, azar, Copias, una } from './malla.js';
import { GLSL, GLSL_PLAZA, U_PLAZA, nivel, costa } from './plano.js';

// patrones de luz (parte entera de uv2.y)
const FIJA = 0, CARRERA = 1, PIXEL = 2, PARPADEO = 3, SIRENA = 4, FOCO = 5, CAMAROTES = 6, TOLDO = 7, CARTEL = 8, BOMBILLAS = 9, BALIZA = 10;
const G = Math.PI / 180, polar = (r, g) => [Math.cos(g * G) * r, Math.sin(g * G) * r];
export const NORIA = { x: -204, z: 118, y: 35, R: 30, giro: .84 };
export const BARCO = { x: 1225, z: -250, g: -1.0 };
export const RING = polar(236, 63);

const SURF = `void surf(inout Surface s){ s.ao=1.; vec3 b=pow(vCol.rgb,vec3(2.2)); float e=vUV2.x, pt=floor(vUV2.y+.001), t=uTime; vec2 uv=vUV; s.albedo=b; s.metal=1.-step(.5,vCol.a); s.rough=clamp(fract(vUV2.y+.001),.04,1.); float k=1.; vec3 col=b;
  float dist=length(vWP-uCam);
  if(pt<.5) k=1.;
  else if(pt<1.5) k=.12+smoothstep(.35,.0,abs(fract(uv.x*.09-t*.9)-.5)-.12)*1.2;
  else if(pt<2.5){ float px=.55+.45*step(.35,fract(uv.x*2.2))*step(dist,120.)+.2*step(120.,dist); float f=uv.x*.045-t*.55; float modo=floor(mod(t*.36,3.)); vec3 arc=.5+.5*cos(6.283*(f+vec3(0.,.33,.67))); vec3 dos=mix(vec3(1.,.05,.02),vec3(1.,.55,.02),step(.5,fract(f*2.))); vec3 az=mix(vec3(.02,.25,1.),vec3(.9,.95,1.),pow(.5+.5*sin(f*12.),4.)); col=modo<.5?arc*arc:modo<1.5?dos:az; k=px; s.albedo=vec3(.1); }
  else if(pt<3.5) k=.15+step(.5,fract(t*1.6+uv.x*.5));
  else if(pt<4.5){ float f=fract(t*1.9+uv.x*.5); k=step(f,.06)+step(.12,f)*step(f,.18)+step(.24,f)*step(f,.30)+.03; }
  else if(pt<5.5){ float al=vWP.y; float ner=.62+.38*pow(.5+.5*cos(uv.x*6.283*12.),1.5); vec2 q=vec2(uv.x*12.,uv.y*.21+floor(uv.x*12.)*.33); float hueco=cBox(fract(q.x),.27,.73,fwidth(q.x))*cBox(fract(q.y),.22,.78,fwidth(q.y))*step(9.,uv.y); vec3 n=s.normal; float lado=.30+.95*max(dot(n,normalize(vec3(-.5,-.25,.82))),0.)+.35*max(dot(n,normalize(vec3(.9,-.2,.1))),0.);
    float tr=fract(uv.y/31.); k=(.30+1.25*exp(-tr*3.2))*exp(-uv.y*.006)*ner*lado*(1.-.88*hueco)*(.75+.5*cF(uv*vec2(30.,.25))); col=mix(b,b*vec3(1.1,.72,.38),exp(-tr*2.)*.8); s.albedo=b*.6; }
  else if(pt<6.5){ vec2 c=floor(uv/vec2(3.4,2.9)), f=fract(uv/vec2(3.4,2.9)); vec3 h=cH3(c+3.); vec2 fw=fwidth(uv/vec2(3.4,2.9)); float m=cBox(f.x,.12,.88,fw.x)*cBox(f.y,.22,.85,fw.y); col=(h.y<.8?vec3(1.,.70,.38):vec3(.8,.9,1.))*step(h.x,.72)*(.5+.7*h.z); k=m; s.albedo=mix(b,vec3(.02),m); }
  else if(pt<7.5){ float r=step(.5,fract(uv.x*1.25)); s.albedo=mix(b,vec3(.85),r); col=s.albedo; }
  else if(pt<8.5){ vec4 x=texture(uCarteles,uv); if(vInst.w<4.5&&!gl_FrontFacing) x.rgb=vec3(.04); s.albedo=x.rgb*.25; col=x.rgb; s.rough=.3; }
  else if(pt<9.5){ vec2 q=vec2(fract(uv.x*2.)-.5,uv.y-.5); float n=floor(uv.x*2.); float d=length(q); float m=dist<90.?smoothstep(.36,.22,d):.42; k=m*(.35+.9*step(.34,fract(n/3.-t*1.3))); s.albedo=mix(vec3(.25,.02,.02),b,m); col=b; }
  else k=smoothstep(.55,.95,sin(t*3.4+uv.x))*1.+.03;
  s.emissive=col*e*k*uBrillo;
  if(vInst.w<4.5) s.emissive+=s.albedo*(1.-.7*s.metal)*cLuzVol(vWP,s.normal)*step(length(vWP.xz),330.)*uBrillo;
}`;

const ROTULOS = [
  ['FERIA DE LERELIO', '#fff3c4', '#b00d1a'], ['COCHES DE CHOQUE', '#fff', '#0b2f9c'], ['CHURROS · CHOCOLATE', '#ffe07a', '#7a1a08'], ['TÓMBOLA ¡SIEMPRE TOCA!', '#fff', '#c21577'],
  ['EL ÚLTIMO ASALTO', '#ffd23f', '#0a0a0f'], ['¡VIVAN LOS NOVIOS!', '#ff5fa8', '#12030b'], ['LERELIO', '#ff2a2a', '#000'], ['BOCATAS EL FUERA DE JUEGO', '#fff', '#155b2b'],
  ['PINCHOS «LA PRÓRROGA»', '#1a1a1a', '#ffc21a'], ['HAMBURGUESAS «VAR»', '#fff', '#3a1a8c'], ['HOTEL MIRADOR', '#7fe9ff', '#000'], ['POLICÍA', '#fff', '#0c2a66'],
  ['SELECCIÓN', '#ffd23f', '#8c0a16'], ['CERVEZA FRÍA', '#ffb020', '#000'], ['TAXI · LIBRE', '#8dff7a', '#031203'], ['KARAOKE «LA AFÓNICA»', '#ff5fd2', '#000'],
];
const cel = i => [(i % 2) * .5 + .002, (Math.floor(i / 2) + 1) / 8 - .004, (i % 2) * .5 + .498, Math.floor(i / 2) / 8 + .004]; // [u0, v abajo, u1, v arriba]
function carteles(E) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  ROTULOS.forEach(([t, f, b], i) => { const X = (i % 2) * 512, Y = Math.floor(i / 2) * 128; x.fillStyle = b; x.fillRect(X, Y, 512, 128); let px = 84; do x.font = `900 ${px -= 3}px "Arial Black","Arial",sans-serif`; while (x.measureText(t).width > 470); x.shadowColor = f; x.shadowBlur = b === '#000' ? 16 : 0; x.fillStyle = f; x.fillText(t, X + 256, Y + 68); x.shadowBlur = 0; if (b !== '#000') { x.strokeStyle = f; x.lineWidth = 5; x.strokeRect(X + 9, Y + 9, 494, 110); } });
  return E.tex(c, { srgb: true, mips: true, wrap: 'clamp' });
}
export const materiales = E => E.mat({
  name: 'feria', roughness: .7, cast: false, side: 'double', glsl: GLSL + GLSL_PLAZA, surf: SURF, uniforms: { ...U_PLAZA(), uCarteles: carteles(E) },
  // giros: noria e iData = [–, fase, radio de la cabina], sillas = [–, fase, radio], choque = [semilla, fase]
  vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=iData.w, t=uTime; if(k<.5||k>3.5) return;
    if(k<1.5){ float a=t*.13; vec2 e=vec2(cos(a),sin(a)); if(iData.z<.5){ mat2 r=mat2(e.x,e.y,-e.y,e.x); P.xy=r*P.xy; N.xy=r*N.xy; } else { float b=a+iData.y, v=.05*sin(t*1.3+iData.y*7.); P.xy=mat2(cos(v),sin(v),-sin(v),cos(v))*P.xy+vec2(cos(b),sin(b))*iData.z; } }
    else if(k<2.5){ float a=t*1.05+iData.y, vu=.72+.05*sin(t*.7); if(iData.z>.5){ float h=-P.y; P=vec3(iData.z+P.x*cos(vu)+h*sin(vu),-h*cos(vu),P.z); } mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); P.xz=r*P.xz; N.xz=r*N.xz; }
    else { float q=t*.55+iData.y*6.283, g=q*1.7+3.*sin(q*.9+iData.x*3.); vec2 c=vec2(sin(q*1.1+iData.x*9.)*8.6+sin(q*2.3+iData.x*4.)*1.3,cos(q*.83+iData.x*5.)*4.6+cos(q*1.9)); mat2 r=mat2(cos(g),sin(g),-sin(g),cos(g)); P.xz=r*P.xz+c; N.xz=r*N.xz; } }`,
});
// ---- piezas ----
function puesto(m, x, z, ry, w, color, rotulo, toldo = '#c4161c') { // caseta con mostrador iluminado
  m.en(x, 0, z, ry); m.tinta(color, 0, 0, .5).caja(0, 0, -1.1, w, 3, .12); for (const s of [-1, 1]) m.caja(s * w / 2, 0, 0, .12, 3, 2.3); m.caja(0, 0, 1.05, w, 1.05, .14); m.tinta('#d9d4c8', 0, 0, .3).caja(0, 1.05, .98, w + .1, .06, .5);
  m.tinta('#fff0d0', 3.4).caja(0, 2.72, .1, w - .5, .06, .16, ''); m.tinta('#e8b56a', .55, FIJA, .6).quad([-w / 2 + .1, 1.0, -1.02], [w / 2 - .1, 1.0, -1.02], [w / 2 - .1, 2.9, -1.02], [-w / 2 + .1, 2.9, -1.02]);
  const R = azar(x * 7 + z); for (let i = 0; i < w * 5; i++) { const h = .12 + R() * .3; m.tinta(['#ff5566', '#ffd23f', '#3fa7ff', '#7be36a', '#ffffff', '#ff8a2a'][R() * 6 | 0], .5).caja((R() - .5) * (w - .5), 1.1 + (R() * 3 | 0) * .5, -.9, .2 + R() * .2, h, .2); }
  m.tinta(toldo, .32, TOLDO, .8).quad([-w / 2 - .2, 2.55, 2.5], [w / 2 + .2, 2.55, 2.5], [w / 2 + .2, 3.12, .9], [-w / 2 - .2, 3.12, .9], [0, 0, w, 1]).quad([w / 2 + .2, 2.54, 2.5], [-w / 2 - .2, 2.54, 2.5], [-w / 2 - .2, 3.1, .9], [w / 2 + .2, 3.1, .9], [0, 0, w, 1]).quad([-w / 2 - .2, 2.3, 2.52], [w / 2 + .2, 2.3, 2.52], [w / 2 + .2, 2.56, 2.5], [-w / 2 - .2, 2.56, 2.5], [0, 0, w, 1]);
  m.tinta('#222222').caja(0, 3, -.1, w + .1, .15, 2.2); m.tinta('#ffffff', 2.2, CARTEL).quad([-w / 2, 3.15, .95], [w / 2, 3.15, .95], [w / 2, 3.15 + w * .2, .95], [-w / 2, 3.15 + w * .2, .95], cel(rotulo));
  m.tinta('#ffd9a0', 7, BOMBILLAS).quad([-w / 2, 3.03, 1.02], [w / 2, 3.03, 1.02], [w / 2, 3.15, 1.02], [-w / 2, 3.15, 1.02], [0, 0, w, 1]);
}
function camion(m, x, z, ry, color, rotulo) { // food truck
  m.en(x, 0, z, ry); const L = 6.2;
  m.tinta(color, 0, 0, .22).caja(0, .55, 0, L, .55, 2.1, '').caja(0, 2.45, 0, L, .42, 2.1, 'b').caja(0, 1.1, -1, L, 1.35, .1).caja(-L / 2 + .3, 1.1, 0, .6, 1.35, 2.1).caja(L / 2 - .3, 1.1, 0, .6, 1.35, 2.1);
  m.tinta('#fff1d8', 1.5, FIJA, .5).quad([-L / 2 + .6, 1.1, -.93], [L / 2 - .6, 1.1, -.93], [L / 2 - .6, 2.45, -.93], [-L / 2 + .6, 2.45, -.93]); m.tinta('#fff4e2', 9).caja(0, 2.36, .3, L - 1.8, .05, .14, '');
  m.tinta('#8c8f92', 0, 0, .25).metal().caja(-.8, 1.1, -.55, 1.5, .55, .6).caja(1.2, 1.1, -.55, .9, .8, .6).metal(0); for (const [X, y, piel] of [[.3, 0, '#c98f6c'], [-1.5, -.03, '#8a5a3c']]) { m.tinta('#e9e6df', .8, 0, .8).caja(X, 1.1, -.2, .44, .66 + y, .26); m.tinta('#b3202a', .7, 0, .8).caja(X, 1.1, -.06, .3, .5 + y, .02); m.tinta(piel, .75, 0, .6).bola(X, 1.93 + y, -.18, .125, 10, 7).barra([X - .24, 1.68 + y, -.18], [X - .3, 1.22, .22], .05, 6).barra([X + .24, 1.68 + y, -.18], [X + .26, 1.24, .26], .05, 6); m.tinta('#f4f2ee', .9, 0, .9).torno(X, 2.0 + y, -.18, [[.13, 0], [.13, .07], [.17, .14], [.12, .22], [0, .22]], 10); }
  m.tinta('#c9c2b4', 0, 0, .3).caja(0, 1.06, 1.2, L - 1.2, .06, .45, ''); m.tinta(color, .5, TOLDO, .8).quad([-L / 2 + .4, 2.35, 2.7], [L / 2 - .4, 2.35, 2.7], [L / 2 - .4, 2.86, 1.05], [-L / 2 + .4, 2.86, 1.05], [0, 0, L, 1]).quad([L / 2 - .4, 2.33, 2.7], [-L / 2 + .4, 2.33, 2.7], [-L / 2 + .4, 2.84, 1.05], [L / 2 - .4, 2.84, 1.05], [0, 0, L, 1]);
  m.tinta('#ffffff', 2.4, CARTEL).quad([-L / 2 + .3, 2.92, .9], [L / 2 - .3, 2.92, .9], [L / 2 - .3, 4.1, .9], [-L / 2 + .3, 4.1, .9], cel(rotulo)); m.tinta('#ffffff', .25, CARTEL).quad([-1.7, .62, 1.06], [1.7, .62, 1.06], [1.7, 1.06, 1.06], [-1.7, 1.06, 1.06], cel(rotulo));
  m.tinta('#111111', 0, 0, .8); for (const X of [-2, 2]) for (const Z of [-.85, .85]) m.barra([X, .42, Z - .12], [X, .42, Z + .12], .42, 12); m.tinta(color, 0, 0, .2).caja(L / 2 + .75, .55, 0, 1.5, 1.0, 1.95); m.tinta('#05070a', 0, 0, .05).quad([L / 2 + 1.42, 1.55, -.95], [L / 2 + 1.42, 1.55, .95], [L / 2 + .2, 2.4, .9], [L / 2 + .2, 2.4, -.9].reverse ? [L / 2 + .2, 2.4, -.9] : 0);
  for (let i = 0; i < 3; i++) { m.tinta('#8a5a34', 0, 0, .7).torno(-1.8 + i * 2.1, 0, 4.6, [[.03, 0], [.04, 1.02], [.36, 1.04], [.36, 1.08], [0, 1.08]], 10); }
}
// los mismos puestos vistos desde el helicóptero: tejado, toldo y rótulo, metidos dentro de las piezas de verdad para no tener que esconderlos a pie de calle
function puestoAire(m, x, z, ry, w, color, rotulo, toldo) {
  const a = w / 2, k = a + .2; m.en(x, 0, z, ry); m.tinta(color, 0, 0, .5).quad([-a, 0, -1.1], [a, 0, -1.1], [a, 2.99, -1.1], [-a, 2.99, -1.1]); for (const s of [-1, 1]) m.quad([s * a, 0, -1.1], [s * a, 0, 1.1], [s * a, 2.99, 1.1], [s * a, 2.99, -1.1]);
  m.tinta('#222222').quad([-a, 3.12, .95], [a, 3.12, .95], [a, 3.12, -1.15], [-a, 3.12, -1.15]); m.tinta(toldo, .32, TOLDO, .8).quad([-k, 2.545, 2.5], [k, 2.545, 2.5], [k, 3.11, .9], [-k, 3.11, .9], [0, 0, w, 1]);
  m.tinta('#ffffff', 2.2, CARTEL).quad([-a, 3.15, .94], [a, 3.15, .94], [a, 3.15 + w * .2, .94], [-a, 3.15 + w * .2, .94], cel(rotulo)); m.tinta('#ffd9a0', 7, BOMBILLAS).quad([-a, 3.03, 1.01], [a, 3.03, 1.01], [a, 3.15, 1.01], [-a, 3.15, 1.01], [0, 0, w, 1]);
}
function camionAire(m, x, z, ry, color, rotulo) {
  const a = 3.05; m.en(x, 0, z, ry); m.tinta(color, 0, 0, .22).quad([-a, 2.8, 1], [a, 2.8, 1], [a, 2.8, -1], [-a, 2.8, -1]).quad([a, .6, -1], [-a, .6, -1], [-a, 2.8, -1], [a, 2.8, -1]); for (const s of [-1, 1]) m.quad([s * a, .6, 1], [s * a, .6, -1], [s * a, 2.8, -1], [s * a, 2.8, 1]); m.caja(3.85, .6, 0, 1.4, .9, 1.85, 'bi');
  m.tinta(color, .5, TOLDO, .8).quad([-2.7, 2.34, 2.7], [2.7, 2.34, 2.7], [2.7, 2.85, 1.05], [-2.7, 2.85, 1.05], [0, 0, 6.2, 1]); m.tinta('#ffffff', 2.4, CARTEL).quad([-2.8, 2.92, .89], [2.8, 2.92, .89], [2.8, 4.1, .89], [-2.8, 4.1, .89], cel(rotulo));
}
function farola(m, x, z, h, ry, hex = '#ffd9a8', brazo = 1.8) { m.en(x, 0, z, ry); m.tinta('#3a3d40', 0, 0, .4).metal().barra([0, 0, 0], [0, h, 0], .11, 6, 0, .06).barra([0, h - .1, 0], [0, h + .25, brazo], .045, 5).metal(0); m.tinta('#22262a', 0, 0, .4).caja(0, h + .2, brazo, .34, .1, .8, ''); m.tinta(hex, 34).caja(0, h + .17, brazo, .26, .03, .62, ''); }

export function feria(E, M) {
  const g = E.group(), calle = E.group(), m = new Malla(), p = new Malla(), N = NORIA;
  // --- noria: patas, eje y taquilla (fijo) ---
  m.en(N.x, 0, N.z, N.giro); m.tinta('#d8dde2', 0, 0, .35); for (const s of [-1, 1]) { const Z = s * 3.4; for (const d of [-1, 1]) m.barra([d * 14, 0, Z * 2], [0, N.y, Z * .75], .55, 8, 0, .38); m.barra([-7, N.y / 2, Z * 1.38], [7, N.y / 2, Z * 1.38], .25, 6); m.tinta('#ffffff', 5, PIXEL); for (const d of [-1, 1]) m.barra([d * 14, .3, Z * 2 + s * .58], [0, N.y, Z * .75 + s * .42], .10, 4); m.tinta('#d8dde2', 0, 0, .35); }
  m.barra([0, N.y, -3.4], [0, N.y, 3.4], .9, 14); m.tinta('#2a2d33').caja(0, 0, 0, 26, 1.1, 9); m.tinta('#ffd9a0', 6, BOMBILLAS).quad([-13, .8, 4.52], [13, .8, 4.52], [13, 1.1, 4.52], [-13, 1.1, 4.52], [0, 0, 26, 1]);
  // --- portada de la feria: tres arcos con miles de bombillas ---
  { const [x, z] = polar(199, 129); m.en(x, 0, z, 1.24); const W = 27;
    for (const X of [-13, -5, 5, 13]) { m.tinta('#e9dfcf', 0, 0, .6).caja(X, 0, 0, 1.7, 11.5, 2.2); m.tinta('#b3131f', 0, 0, .6).caja(X, 0, 0, 1.95, 1.4, 2.4); for (const k of [-1, 1]) m.tinta('#ffd08a', 9, BOMBILLAS).quad([X + k * .7 - .12, 1.5, 1.13], [X + k * .7 + .12, 1.5, 1.13], [X + k * .7 + .12, 11.4, 1.13], [X + k * .7 - .12, 11.4, 1.13]).e = m.e; }
    m.tinta('#e9dfcf', 0, 0, .6).caja(0, 11.5, 0, W + 2, 2.4, 2.4, ''); const arco = (cx, r, y, hex, e, w) => { const K = 22; for (let i = 0; i < K; i++) { const a = i / K * Math.PI, b = (i + 1) / K * Math.PI; m.tinta(hex, e, BOMBILLAS).quad([cx + Math.cos(a) * r, y + Math.sin(a) * r, 1.24], [cx + Math.cos(a) * (r + w), y + Math.sin(a) * (r + w), 1.24], [cx + Math.cos(b) * (r + w), y + Math.sin(b) * (r + w), 1.24], [cx + Math.cos(b) * r, y + Math.sin(b) * r, 1.24], [i * r * .143, 0, i * r * .143, 1]); } };
    for (const [cx, r, y] of [[-9, 3, 8.2], [0, 4, 7.3], [9, 3, 8.2]]) for (const [d, h] of [[0, '#ffcf80'], [.5, '#ff3b2a'], [1, '#ffcf80']]) arco(cx, r + d, y, h, 8, .3);
    const T = (cx, w, h, y) => { m.tinta('#b3131f', 0, 0, .6).quad([cx - w, y, .9], [cx + w, y, .9], [cx + w * .62, y + h, .9], [cx - w * .62, y + h, .9]).quad([cx + w, y, -.9], [cx - w, y, -.9], [cx - w * .62, y + h, -.9], [cx + w * .62, y + h, -.9]); for (const k of [-1, 1]) m.quad([cx + k * w, y, k * .9], [cx + k * w, y, -k * .9], [cx + k * w * .62, y + h, -k * .9], [cx + k * w * .62, y + h, k * .9]); m.tinta('#ffd08a', 9, BOMBILLAS); for (const k of [-1, 1]) m.barra([cx + k * w, y, 1], [cx + k * w * .62, y + h, 1], .1, 4); m.tinta('#ffcf80', 10).bola(cx, y + h + .7, 0, .75, 8, 6); };
    T(0, 6.6, 6.2, 13.9); T(-10.6, 3.2, 3.6, 13.9); T(10.6, 3.2, 3.6, 13.9);
    m.tinta('#ffffff', 2.6, CARTEL).quad([-8.6, 11.35, 1.3], [8.6, 11.35, 1.3], [8.6, 14.05, 1.3], [-8.6, 14.05, 1.3], cel(0)); for (const y of [11.25, 14.1]) m.tinta('#ffd08a', 9, BOMBILLAS).quad([-14.4, y, 1.26], [14.4, y, 1.26], [14.4, y + .28, 1.26], [-14.4, y + .28, 1.26], [0, 0, 29, 1]); }
  // --- coches de choque: pista cubierta ---
  const [cx, cz] = polar(222, 139), cg = 1.02; { m.en(cx, 0, cz, cg); const W = 26, D = 17; m.tinta('#8b9096', 0, 0, .18).metal().caja(0, 0, 0, W, .55, D).metal(0); m.tinta('#16263f', 0, 0, .25).quad([-W / 2 + .8, .57, D / 2 - .8], [W / 2 - .8, .57, D / 2 - .8], [W / 2 - .8, .57, -D / 2 + .8], [-W / 2 + .8, .57, -D / 2 + .8]);
    for (const X of [-W / 2 + .4, -W / 6, W / 6, W / 2 - .4]) for (const Z of [-D / 2 + .4, D / 2 - .4]) { m.tinta('#dfe3e8', 0, 0, .3).barra([X, .5, Z], [X, 5.2, Z], .16, 8); m.tinta('#ffffff', 6, PIXEL).barra([X, .7, Z + .2], [X, 5.1, Z + .2], .06, 4); }
    m.tinta('#0f1b33', 0, 0, .5).caja(0, 5.2, 0, W + 1, 1.7, D + 1, ''); m.tinta('#dfe8ff', 1.1, FIJA, .5).quad([-W / 2, 5.18, -D / 2], [W / 2, 5.18, -D / 2], [W / 2, 5.18, D / 2], [-W / 2, 5.18, D / 2]); for (let i = -2; i <= 2; i++) m.tinta('#ffffff', 5, PIXEL).caja(0, 5.05, i * 3.2, W - 2, .08, .16, '');
    m.tinta('#ffffff', 1.5, CARTEL).quad([-12, 6.93, 4.4], [12, 6.93, 4.4], [12, 6.93, -4.4], [-12, 6.93, -4.4], cel(1)); m.tinta('#ff9a3a', 5, PIXEL); for (const s of [-1, 1]) m.caja(0, 6.9, s * 7.6, W, .14, .5, '').caja(s * 12.6, 6.9, 0, .5, .14, 15, '');      // el rótulo del tejado se lee desde el helicóptero
    m.tinta('#ffffff', 2.6, CARTEL).quad([-9, 5.0, D / 2 + .56], [9, 5.0, D / 2 + .56], [9, 7.5, D / 2 + .56], [-9, 7.5, D / 2 + .56], cel(1)); for (const [y, h] of [[5.2, .3], [6.6, .3]]) m.tinta('#ffd08a', 8, BOMBILLAS).quad([-W / 2 - .5, y, D / 2 + .54], [W / 2 + .5, y, D / 2 + .54], [W / 2 + .5, y + h, D / 2 + .54], [-W / 2 - .5, y + h, D / 2 + .54], [0, 0, W, 1]).quad([W / 2 + .54, y, D / 2], [W / 2 + .54, y, -D / 2], [W / 2 + .54, y + h, -D / 2], [W / 2 + .54, y + h, D / 2], [0, 0, D, 1]);
    const c = new Malla(); c.tinta('#1c1c1e', 0, 0, .7).torno(0, .57, 0, [[.62, 0], [.8, .08], [.8, .24], [.66, .3]], 14); c.tinta('#ffffff', .25, FIJA, .12).torno(0, .8, 0, [[.68, 0], [.66, .28], [.5, .42], [.3, .36], [0, .3]], 14); c.tinta('#2b2320').caja(0, 1.05, -.1, .4, .5, .26).bola(0, 1.75, -.08, .14, 7, 5); c.tinta('#aab0b6').barra([0, 1, -.62], [0, 5, -.62], .025, 4); c.tinta('#9fd0ff', 30, SIRENA).bola(0, 5.02, -.62, .09, 5, 3); c.tinta('#ff4a3a', 6).caja(0, .86, .74, .5, .08, .06, '');
    const C = new Copias(); for (let i = 0; i < 9; i++) C.add(0, 0, 0, 0, 1, i / 9 * 5.3 + .3, i * .137, 0, 3); calle.add(E.obj({ geo: E.geo(c.datos()), mat: M, pos: [cx, 0, cz], rot: [0, cg, 0], instances: C.inst, inst: C.data, count: C.n, static: false, bounds: [0, 3, 0, 20] })); }
  // --- casetas en arco ---
  [[187, 143, 7, '#f0e4cf', 2, '#c4161c'], [184.5, 147.5, 8, '#e4f0f2', 3, '#1560bd'], [184, 152.5, 7, '#f4ead2', 7, '#1a8f3a'], [185, 157, 6.4, '#f0dada', 2, '#e08a10'], [187, 161.5, 8, '#e8e4f4', 3, '#8a1fb0'], [191, 166, 7, '#f0e4cf', 13, '#c4161c']].forEach(([r, a, w, c, t, to]) => { const [x, z] = polar(r + 6, a); puesto(p, x, z, Math.atan2(-x, -z), w, c, t, to); puestoAire(m, x, z, Math.atan2(-x, -z), w, c, t, to); });
  // --- torre de caída ---
  { const [x, z] = polar(256, 162); m.en(x, 0, z, .8); m.tinta('#c8ccd2', 0, 0, .35); for (const a of [-1, 1]) for (const b of [-1, 1]) m.barra([a, 0, b], [a, 52, b], .13, 4); for (let y = 0; y < 52; y += 3.2) for (const s of [-1, 1]) { m.barra([-1, y, s], [1, y + 3.2, s], .06, 3).barra([s, y, -1], [s, y + 3.2, 1], .06, 3); } m.tinta('#ffffff', 6, PIXEL); for (const a of [-1, 1]) for (const b of [-1, 1]) m.barra([a * 1.15, 1, b * 1.15], [a * 1.15, 52, b * 1.15], .10, 4); m.tinta('#ff3030', 14).bola(0, 54, 0, .8, 8, 6); m.tinta('#1c2230').caja(0, 34, 0, 5.4, 1.5, 5.4, ''); m.tinta('#ffd08a', 8, BOMBILLAS); for (const [a, b] of [[[-2.7, 2.72], [2.7, 2.72]], [[2.72, 2.7], [2.72, -2.7]], [[2.7, -2.72], [-2.7, -2.72]], [[-2.72, -2.7], [-2.72, 2.7]]]) m.quad([a[0], 34.2, a[1]], [b[0], 34.2, b[1]], [b[0], 34.6, b[1]], [a[0], 34.6, a[1]], [0, 0, 5.4, 1]); }
  // --- guirnaldas de bombillas entre postes ---
  { const P = [[178, 131], [183, 140], [181, 150], [184, 160], [190, 169], [214, 166], [216, 155], [226, 147]].map(([r, a]) => polar(r, a)); for (const [x, z] of P) { m.en(); m.tinta('#4a4d52', 0, 0, .5).barra([x, 0, z], [x, 7.2, z], .07, 5); } const cols = ['#ffd08a', '#ff5a4a', '#5ab8ff', '#7dff8a', '#ffd23f']; let n = 0; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const L = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (L > 38) continue; const k = Math.round(L / 1.1); let q = null; for (let s = 0; s <= k; s++) { const u = s / k, y = 7.1 - Math.sin(u * Math.PI) * L * .055, p = [P[i][0] + (P[j][0] - P[i][0]) * u, y, P[i][1] + (P[j][1] - P[i][1]) * u]; if (q) m.tinta('#111111').barra(q, p, .012, 3); if (s && s < k) m.tinta(cols[n++ % 5], 11).bola(p[0], y - .12, p[2], .09, 4, 2); q = p; } } }
  // --- farolas de la explanada (en las mismas coronas que los charcos de luz) ---
  const FA = []; for (const [r, n] of [[178, 72], [260, 104]]) for (let i = 0; i < n; i++) FA.push([r, i / n * 2 * Math.PI]); for (let i = 0; i < 24; i++) for (let k = 1; k < 5; k++) FA.push([178 + 16.4 * k, i / 24 * 2 * Math.PI]);
  for (let i = 0; i < FA.length; i++) { const [r, a] = FA[i], g2 = a / G; if (g2 > 127 && g2 < 171 || (g2 > 86 && g2 < 95) || (r < 181 && g2 > 60 && g2 < 86 && i % 2) || (r > 178 && r < 258 && (g2 < 52 || g2 > 319) && i % 2)) continue; farola(p, Math.cos(a) * r, Math.sin(a) * r, 7, Math.atan2(-Math.cos(a), -Math.sin(a)), i % 3 ? '#ffe2ba' : '#ffcf94', 0.01); }
  // --- camiones de comida ---
  camion(p, 32.5, 183.5, .28, '#c8252c', 13); camionAire(m, 32.5, 183.5, .28, '#c8252c', 13);      // primer plano del plano de calle
  [[160, 118, '#1f7a4a', 7], [163, 110.5, '#e0a51c', 8], [166, 103.5, '#5a2ab0', 9], [170, 64, '#c23a1c', 7], [172, 56.5, '#e8e4da', 9]].forEach(([r, a, c, t]) => { const [x, z] = polar(r, a); const g = Math.atan2(x, z) + (a > 90 ? -.35 : .35); camion(p, x, z, g, c, t); camionAire(m, x, z, g, c, t); });
  autobus(p, 27, 143, 1.35); ring(p); m.en(27, 0, 143, 1.35).tinta('#9c0c18', 0, 0, .16).caja(0, .45, 0, 2.4, 3.05, 12.4); m.en(RING[0], 0, RING[1], .45).tinta('#fff4e2', 1.15, 0, .7).quad([-3.6, 1.115, 3.6], [3.6, 1.115, 3.6], [3.6, 1.115, -3.6], [-3.6, 1.115, -3.6]);
  // vallas de acceso
  for (let i = 0; i < 26; i++) { const s = i < 13 ? -1 : 1, k = i % 13; p.en(s * 9, 0, 150 + k * 2.6, Math.PI / 2); p.tinta('#b9bec4', 0, 0, .3).metal().barra([-1.2, 1.05, 0], [1.2, 1.05, 0], .025, 4).barra([-1.2, .2, 0], [1.2, .2, 0], .025, 4); for (let q = -4; q <= 4; q++) p.barra([q * .3, .2, 0], [q * .3, 1.05, 0], .012, 3); p.metal(0); }
  calle.add(E.obj({ geo: E.geo(p.datos()), mat: M, static: true, bounds: [0, 5, 0, 280], ...una() }));
  g.add(calle, E.obj({ geo: E.geo(m.datos()), mat: M, static: true, bounds: [0, 20, 0, 300], ...una() }));

  // --- noria: lo que gira ---
  const w = new Malla(), K = 28, r = N.R; w.tinta('#e4e8ee', 0, 0, .3);
  for (let i = 0; i < K; i++) { const a = i / K * 2 * Math.PI, b = (i + 1) / K * 2 * Math.PI, c = (i + .5) / K * 2 * Math.PI, p = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    for (const z of [-1.5, 1.5]) { w.tinta('#e4e8ee', 0, 0, .3).barra(p(a, r, z), p(b, r, z), .15, 5).barra(p(a, r - 3, z), p(b, r - 3, z), .1, 4).barra(p(a, r - 3, z), p(c, r, z), .06, 3).barra(p(c, r, z), p(b, r - 3, z), .06, 3); w.barra(p(a, 1, z * .6), p(a, r - 3, z), .05, 3);
      w.tinta('#ffffff', 5.5, PIXEL).barra(p(a, r + .22, z), p(b, r + .22, z), .10, 4, i * 6.7); if (i % 2 === 0) w.barra(p(a, 2, z * .7 + Math.sign(z) * .1), p(a, r - 3, z + Math.sign(z) * .12), .085, 4, i * 3.35); else w.tinta('#fff2d8', 5, CARRERA).barra(p(a, 9, z * .8 + Math.sign(z) * .1), p(a, r - 3, z + Math.sign(z) * .12), .06, 4, i * 5); }
    w.tinta('#e4e8ee', 0, 0, .3).barra(p(a, r, -1.5), p(a, r, 1.5), .08, 4); }
  for (const z of [-2.7, 2.7]) { const o = z > 0 ? 1 : -1; w.tinta('#ffffff', 5, PIXEL); for (const rr of [2.2, 3.2, 4.2]) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832; w.barra([Math.cos(a) * rr, Math.sin(a) * rr, z], [Math.cos(b) * rr, Math.sin(b) * rr, z], .10, 4, i * rr * .31 + rr * 5); } void o; }
  const pn = [N.x, N.y, N.z], rn = [0, N.giro, 0]; g.add(E.obj({ geo: E.geo(w.datos()), mat: M, pos: pn, rot: rn, static: false, bounds: [0, 0, 0, r + 4], ...una(0, 0, 0, 1) }));
  const c = new Malla(); c.tinta('#f2f4f7', 0, 0, .2).torno(0, -3.3, 0, [[.2, 0], [1.0, .1], [1.15, .5], [1.15, .95]], 12); c.tinta('#ffd9a8', 1.0, FIJA, .1).torno(0, -2.35, 0, [[1.1, 0], [1.1, 1.05]], 12); c.tinta('#c4161c', 0, 0, .25).torno(0, -1.3, 0, [[1.25, 0], [1.1, .25], [.3, .6], [0, .62]], 12); c.tinta('#e4e8ee', 0, 0, .3).barra([0, -.75, -1.4], [0, 0, -1.4], .06, 4).barra([0, -.75, 1.4], [0, 0, 1.4], .06, 4).barra([0, -.72, -1.4], [0, -.72, 1.4], .06, 4); c.tinta('#ffffff', 5, PIXEL).torno(0, -1.36, 0, [[1.27, 0], [1.27, .09]], 12, 7.8);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832; c.tinta('#f2f4f7', 0, 0, .3).barra([Math.cos(a) * 1.13, -2.4, Math.sin(a) * 1.13], [Math.cos(a) * 1.13, -1.3, Math.sin(a) * 1.13], .045, 3); }
  const C = new Copias(); for (let i = 0; i < K; i++) C.add(0, 0, 0, 0, 1, 0, (i + .5) / K * 6.2832, r, 1); g.add(E.obj({ geo: E.geo(c.datos()), mat: M, pos: pn, rot: rn, instances: C.inst, inst: C.data, count: K, static: false, bounds: [0, 0, 0, r + 5] }));

  // --- sillas voladoras ---
  const [sx, sz] = polar(262, 137.5), f = new Malla(); f.tinta('#f2d9a0', .25, 0, .5).torno(0, 1, 0, [[1.4, 0], [1.1, 2], [.9, 9]], 14); f.tinta('#c4161c', .35, TOLDO, .5).torno(0, 10, 0, [[6.4, 0], [6.6, .3], [3, 2.2], [.3, 3.4], [0, 4.6]], 24, 16); f.tinta('#fff0d0', 1.4).torno(0, 9.96, 0, [[.9, 0], [6.4, .02]], 24); f.tinta('#ffd08a', 9, BOMBILLAS).torno(0, 10, 0, [[6.62, 0], [6.62, .32]], 24, 42); 
  const si = new Malla(); si.tinta('#8f949b', 0, 0, .4).barra([-.2, 0, 0], [-.2, -5.4, 0], .018, 3).barra([.2, 0, 0], [.2, -5.4, 0], .018, 3); si.tinta('#ffd23f', .5).caja(0, -5.9, 0, .5, .06, .5, '').caja(-.24, -5.9, 0, .05, .5, .5); si.tinta('#3a4660').caja(0, -5.8, 0, .32, .55, .3); si.tinta('#c08a6a').bola(0, -5.05, 0, .13, 6, 4); const DS = new Copias(); for (let i = 0; i < 24; i++) DS.add(0, 0, 0, 0, 1, 0, i / 24 * 6.2832, i % 2 ? 6.1 : 4.7, 2);
  g.add(E.obj({ geo: E.geo(f.datos()), mat: M, pos: [sx, 0, sz], ...una(0, 0, 0, 2), static: false, bounds: [0, 6, 0, 12] }), E.obj({ geo: E.geo(si.datos()), mat: M, pos: [sx, 10, sz], instances: DS.inst, inst: DS.data, count: 24, static: false, bounds: [0, -3, 0, 14] }));
  return { g, calle };
}

function autobus(m, x, z, ry) { // el autobús de la selección, con sirena delante
  m.en(x, 0, z, ry); const L = 12.6, W = 2.55; m.tinta('#9c0c18', 0, 0, .16).caja(0, .42, 0, W, 1.15, L, '').caja(0, 3.05, 0, W, .5, L, ''); m.tinta('#ffc21a', 0, 0, .2).caja(0, 1.3, 0, W + .02, .16, L + .02, 'ab');
  m.tinta('#0a0c10', .0, 0, .05).caja(0, 1.57, 0, W - .04, 1.48, L - .04, 'ab'); m.tinta('#ffd9a8', .35, FIJA, .1); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.quad(...(s > 0 ? [[W / 2, 1.75, 5.1 - i * 1.25], [W / 2, 1.75, 4.05 - i * 1.25], [W / 2, 2.9, 4.05 - i * 1.25], [W / 2, 2.9, 5.1 - i * 1.25]] : [[-W / 2, 1.75, 4.05 - i * 1.25], [-W / 2, 1.75, 5.1 - i * 1.25], [-W / 2, 2.9, 5.1 - i * 1.25], [-W / 2, 2.9, 4.05 - i * 1.25]]));
  m.tinta('#ffffff', .5, CARTEL); m.quad([W / 2 + .02, .55, 4], [W / 2 + .02, .55, -2.2], [W / 2 + .02, 1.28, -2.2], [W / 2 + .02, 1.28, 4], cel(12)); m.quad([-W / 2 - .02, .55, -2.2], [-W / 2 - .02, .55, 4], [-W / 2 - .02, 1.28, 4], [-W / 2 - .02, 1.28, -2.2], cel(12)); m.tinta('#ffffff', 2, CARTEL).quad([-1, 3.1, L / 2 + .02], [1, 3.1, L / 2 + .02], [1, 3.48, L / 2 + .02], [-1, 3.48, L / 2 + .02], cel(12));
  m.tinta('#fff6e6', 26).caja(-.95, .75, L / 2, .36, .22, .06, 'b').caja(.95, .75, L / 2, .36, .22, .06, 'b'); m.tinta('#ff1a10', 6).caja(-1.05, 1, -L / 2, .2, .5, .06, '').caja(1.05, 1, -L / 2, .2, .5, .06, ''); m.tinta('#0c0c0c', 0, 0, .7); for (const Z of [3.9, -3.1, -4.4]) for (const s of [-1, 1]) m.barra([s * (W / 2 - .3), .5, Z], [s * (W / 2 + .01), .5, Z], .5, 16);
}
function ring(m) { // El último asalto
  const [x, z] = RING; m.en(x, 0, z, .45); m.tinta('#14161c', 0, 0, .6).caja(0, 0, 0, 7.6, 1.1, 7.6); m.tinta('#d9dde4', .08, 0, .6).quad([-3.7, 1.11, 3.7], [3.7, 1.11, 3.7], [3.7, 1.11, -3.7], [-3.7, 1.11, -3.7]); m.tinta('#ffffff', .55, CARTEL).quad([-3.6, .15, 3.82], [3.6, .15, 3.82], [3.6, 1.0, 3.82], [-3.6, 1.0, 3.82], cel(4)).quad([3.82, .15, 3.6], [3.82, .15, -3.6], [3.82, 1, -3.6], [3.82, 1, 3.6], cel(4));
  const P = [[-3.2, 3.2], [3.2, 3.2], [3.2, -3.2], [-3.2, -3.2]]; P.forEach(([a, b], i) => { m.tinta(i % 2 ? '#1d4fd8' : '#d01224', .1, 0, .4).caja(a, 1.1, b, .28, 1.45, .28); const [c, d] = P[(i + 1) % 4]; for (const [y, h] of [[1.6, '#d01224'], [2.0, '#f2f2f2'], [2.4, '#1d4fd8']]) m.tinta(h, .15, 0, .4).barra([a, y, b], [c, y, d], .035, 5); });
  m.tinta('#b9bec4', 0, 0, .35).metal(); for (const [a, b] of P.map(p => [p[0] * 1.75, p[1] * 1.75])) for (const [u, v] of [[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2]]) m.barra([a + u, 0, b + v], [a + u, 7.6, b + v], .035, 4); for (const s of [-1, 1]) for (const e of [-.2, .2]) m.barra([-5.6, 7.5 + e, s * 5.6], [5.6, 7.5 + e, s * 5.6], .04, 4).barra([s * 5.6, 7.5 + e, -5.6], [s * 5.6, 7.5 + e, 5.6], .04, 4); m.metal(0);
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { m.tinta('#111111').caja(i * 2, 7, s * 5.4, .5, .4, .4, ''); m.tinta('#fff6e8', 42).quad([i * 2 - .2, 7.0, s * 5.4 - .2], [i * 2 + .2, 7.0, s * 5.4 - .2], [i * 2 + .2, 6.98, s * 5.4 + .2], [i * 2 - .2, 6.98, s * 5.4 + .2]); } m.tinta('#fff4e2', 1.15, 0, .7).quad([-3.6, 1.12, 3.6], [3.6, 1.12, 3.6], [3.6, 1.12, -3.6], [-3.6, 1.12, -3.6]);
  for (const [a, h, g] of [[-.8, '#c4161c', .4], [.7, '#1d4fd8', -2.7]]) { m.tinta('#a8765a', .5, 0, .5).barra([a, 1.95, 0], [a, 2.5, 0], .19, 8, 0, .22).bola(a, 2.78, 0, .14, 8, 6).barra([a, 2.42, .18], [a - Math.sign(a) * .55, 2.55, .1], .06, 5).barra([a, 2.42, -.18], [a - Math.sign(a) * .4, 2.6, -.12], .06, 5); m.tinta(h, .6, 0, .3).bola(a - Math.sign(a) * .62, 2.57, .1, .13, 7, 5).bola(a - Math.sign(a) * .46, 2.62, -.12, .13, 7, 5).barra([a, 1.62, 0], [a, 1.98, 0], .2, 8); m.tinta('#a8765a', .4, 0, .5).barra([a + .12, 1.12, .16], [a, 1.7, .1], .07, 5).barra([a - .1, 1.12, -.18], [a, 1.7, -.1], .07, 5); void g; }
}

// basílica con torres caladas y grúa, torres con balizas, neones en azoteas y el crucero de la boda
export function hitos(E, plano, alturaDe) {
  const m = new Malla(), R = azar(12), bx = -255, bz = -330, y = nivel(417);
  m.en(bx, y, bz, -.55); const p = '#d8b98a', luz = 2.3; const torre = (x, z, h, r, cima) => { const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([r * Math.pow(1 - k, .55) * (1 + .06 * Math.sin(i * 2.4)) + .25, h * k]); } m.tinta(p, luz, FOCO, .85).torno(x, 0, z, pts, 12); m.tinta(cima, 1.8).bola(x, h + 1, z, 1.3, 7, 5).barra([x, h, z], [x, h + 5, z], .22, 4); };
  m.tinta(p, luz, FOCO, .85).caja(0, 0, 0, 30, 34, 78, 'b', [0, 0, 1, 34]).caja(0, 0, -4, 62, 30, 22, 'b', [0, 0, 1, 30]); m.tinta('#8a7050', .75, 0, .8).quad([15, 34, 39], [15, 34, -39], [0, 47, -39], [0, 47, 39]).quad([-15, 34, -39], [-15, 34, 39], [0, 47, 39], [0, 47, -39]);
  for (const s of [-1, 1]) { [[-13, 78, 5.2], [-4.6, 92, 5.6], [4.6, 92, 5.6], [13, 78, 5.2]].forEach(([x, h, r]) => torre(x, s * 41, h, r, s > 0 ? '#ffd23f' : '#ff6a3a')); } torre(-7, -6, 104, 6, '#8fd0ff'); torre(7, -6, 104, 6, '#8fd0ff'); torre(0, -14, 132, 8.5, '#fff2c0');
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; m.tinta(['#ff9a3a', '#4ab0ff', '#ff5a5a', '#7dff9a'][i % 4], 1.5).quad([0, 25, 39.2], [Math.cos(a) * 5, 25 + Math.sin(a) * 5, 39.2], [Math.cos(a + .32) * 5, 25 + Math.sin(a + .32) * 5, 39.2], [0, 25, 39.2]); }
  m.tinta('#e8a020', .35, 0, .5); { const gx = 24, gz = -10, H = 122; m.barra([gx, 0, gz], [gx, H, gz], .9, 4).barra([gx - 16, H - 4, gz], [gx + 46, H - 4, gz], .6, 4).barra([gx, H + 5, gz], [gx + 40, H - 4, gz], .12, 3).barra([gx, H + 5, gz], [gx - 14, H - 4, gz], .12, 3); m.tinta('#ff1a10', 22, BALIZA).bola(gx, H + 5.4, gz, .9, 6, 4).bola(gx + 46, H - 3, gz, .8, 6, 4); }
  // balizas y neones sobre edificios altos
  const neon = [6, 10, 13, 6, 10, 13, 6, 15]; let n = 0; for (const b of plano.moderno.filter(b => b.r > 420 && b.r < 1700)) { if (n >= 8 || R() > .22) continue; const h = alturaDe(b) + nivel(b.r) + .25, w = 24, a = Math.atan2(b.x < 0 ? .5 : -.5, 1); m.en(b.x, h + 1.4, b.z, a); m.tinta('#ffffff', 3.4, CARTEL).quad([-w / 2, 1, 0], [w / 2, 1, 0], [w / 2, 1 + w / 4, 0], [-w / 2, 1 + w / 4, 0], cel(neon[n++])); m.tinta('#1a1a1a'); for (let k = -2; k <= 2; k++) m.barra([k * 5, -1.5, -1.6], [k * 5, 6, -.1], .1, 3); }
  // crucero «¡Vivan los novios!»
  { const B = BARCO, L = 330, W = 38; m.en(B.x, -3.2, B.z, B.g); const casco = (z0, w0, w1, x) => { const f = Math.max(0, (Math.abs(x) - .30) / .20); return x > 0 ? w0 * Math.sqrt(Math.max(0, 1 - f * f * (x > .3 ? 1 : 0))) + .05 : w0 * (1 - .22 * Math.max(0, f)); void z0; void w1; };
    m.tinta('#e9edf2', .16, 0, .35).rejilla(5, 57, (i, j) => { const t = j / 56 * 2, s = t < 1 ? 1 : -1, x = t < 1 ? -.5 + t : 1.5 - t, h = [0, 2.5, 6, 10, 14][i], k = casco(0, W / 2, 0, x) * (.82 + .18 * i / 4); return [x * L + (x > .3 ? (i - 2) * 2.2 * (x - .3) * 5 : 0), h, s * k * 1, j, h]; });
    m.tinta('#dfe4ea', .14, 0, .35).quad([-L / 2, 0, -13], [-L / 2, 0, 13], [-L / 2, 14, 18], [-L / 2, 14, -18]); const cub = (x0, x1, y0, y1, w, hex = '#eef2f6', e = 2.0) => { m.tinta(hex, e, CAMAROTES, .4); m.quad([x0, y0, w], [x1, y0, w], [x1, y1, w], [x0, y1, w], [0, 0, x1 - x0, y1 - y0]).quad([x1, y0, -w], [x0, y0, -w], [x0, y1, -w], [x1, y1, -w], [0, 0, x1 - x0, y1 - y0]).quad([x1, y0, w], [x1, y0, -w], [x1, y1, -w], [x1, y1, w], [0, 0, 2 * w, y1 - y0]).quad([x0, y0, -w], [x0, y0, w], [x0, y1, w], [x0, y1, -w], [0, 0, 2 * w, y1 - y0]); m.tinta('#8a7a66', .35, 0, .7).quad([x0, y1, w], [x1, y1, w], [x1, y1, -w], [x0, y1, -w]); };
    m.tinta('#b9a68a', .25, 0, .7).quad([-L / 2, 13.9, 17], [L * .34, 13.9, 17], [L * .34, 13.9, -17], [-L / 2, 13.9, -17]); cub(-150, 118, 14, 31.4, 17.6); cub(-138, 104, 31.4, 40.1, 16); cub(-104, 88, 40.1, 48.8, 14); cub(40, 82, 48.8, 54.6, 13); m.tinta('#28d8ff', 1.5).quad([-60, 48.95, 5], [-20, 48.95, 5], [-20, 48.95, -5], [-60, 48.95, -5]);
    for (const x of [-92, -74]) m.tinta('#c4161c', 1.2, 0, .4).torno(x, 48, 0, [[6.5, 0], [6, 9], [5.4, 15], [5.6, 15.2], [0, 14]], 16); m.tinta('#ffffff', 3.6, CARTEL); for (const s of [1, -1]) m.quad([-s * 62, 14.6, s * 18], [s * 62, 14.6, s * 18], [s * 62, 30.6, s * 18], [-s * 62, 30.6, s * 18], cel(5)); m.tinta('#fff0c8', 14); const alto = x => 70 - Math.pow(Math.abs(x - 10) / 165, 1.4) * 52; for (let x = -160; x <= 160; x += 6) m.bola(x, alto(x), 0, .55, 4, 2); m.tinta('#dfe6ee', .3).barra([10, 50, 0], [10, 71, 0], .5, 5); m.tinta('#ff1a10', 20, BALIZA).bola(10, 72, 0, .9, 6, 4); }
  // puerto: grúas de contenedores y contenedores
  for (let i = 0; i < 4; i++) { const z = 260 + i * 95, x = costa(z) - 16; m.en(x, nivel(Math.hypot(x, z)) + .3, z, 0); m.tinta('#d8451c', .3, 0, .5); for (const a of [-11, 11]) for (const b of [-7, 7]) m.barra([a, 0, b], [a, 40, b * .7], .7, 4); m.barra([-30, 40, 0], [58, 40, 0], 1, 4).barra([-6, 40, 0], [-6, 58, 0], .7, 4).barra([-6, 58, 0], [50, 41, 0], .25, 3).barra([-6, 58, 0], [-28, 41, 0], .25, 3); m.tinta('#fff0d8', 16); for (const a of [-20, 0, 20, 45]) m.bola(a, 38.6, 0, .6, 5, 3); m.tinta('#ff1a10', 20, BALIZA).bola(-6, 59, 0, .8, 6, 4); for (let k = 0; k < 26; k++) m.tinta(['#a02a1a', '#1a4a8a', '#c88a1a', '#2a6a3a', '#8a8e92'][R() * 5 | 0], .16, 0, .6).caja(-34 - (R() * 3 | 0) * 3, (R() * 3 | 0) * 2.6, -42 + (R() * 7 | 0) * 12.6, 2.5, 2.6, 12.2); }
  return m;
}
export { FIJA, CARTEL, BALIZA, SIRENA, polar, cel, farola };
