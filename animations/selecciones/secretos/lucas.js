// «lucas»: el ingeniero aeroespacial del grupo se cuela en el estadio, lo convierte en acelerador de partículas, choca dos balones a la velocidad de la luz
// (con vaca de por medio) y descubre el bosón de Paul. El sonido va mezclado de una pieza en media/selecciones/lucas.mp3: los tiempos de T mandan en los dos.
import { hex, clamp, lerp, smooth, easeOut, easeInOut, rng, hash, wobble, m4, trs } from '../engine/math.js';
import { grid, merge } from '../engine/shapes.js';
import { at } from '../world/seats.js';
import { buildBall } from '../world/ball.js';
import { buildBeams } from '../world/beams.js';
import * as C from './lucas-cosas.js';

const URLS = { pack: new URL('../assets/lucas.pack', import.meta.url).href, c: new URL('../assets/lucas-c.webp', import.meta.url).href, n: new URL('../assets/lucas-n.webp', import.meta.url).href };
export const T = { boton: 5.1, detalle: 4.5, arranca: 5.55, tunel: 6.1, anillo: 9.9, macro: 12.4, choque: 14.2, corazon: 15.6, sigma: 18.9, brazos: 19.5, abrazo: 22.2, cae: 23.95, hombros: 25.4, fin: 29 };
const YO = [0, 0, 9], CH = [0, .62, 0], AMOR = [0, 8.3, 0], G0 = [3.2, 0, 8.6], AZUL = [.12, .55, 1], NARANJA = [1, .38, .06], ROSA = [1, .10, .30];
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const imagen = (u) => new Promise((r) => { if (!u) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });

const COSAS = `s.ao=1.; s.albedo=vCol.rgb; float m=vCol.a; if(m>.9){ s.rough=.8; s.sheen=.2; } else if(m>.7){ s.rough=.24; s.clear=.8; } else if(m>.5){ s.rough=.34; s.metal=.8; } else s.emissive=vCol.rgb*5.;`;
// luz del túnel: fluorescentes cada 7 m por el techo y el resplandor del balón, sin gastar luces del motor
const LUZ_TUNEL = `
vec3 enT(vec3 p){ float l=length(p.xz); return vec3(l-${C.R}.,p.y+${-C.Y0}.,atan(p.x,p.z)*${C.R}.); }
vec3 luzT(vec3 p,vec3 n,float br){ float l=length(p.xz); vec3 ex=vec3(p.x/l,0.,p.z/l),ez=vec3(ex.z,0.,-ex.x),q=enT(p),V=normalize(uCam-p),c=vec3(.30,.33,.38)*(.65+.35*n.y); float i0=floor(q.z/7.);
  for(int k=-1;k<=1;k++){ vec3 L=ex*(-.55-q.x)+vec3(0.,3.-q.y,0.)+ez*((i0+.5+float(k))*7.-q.z); float d2=dot(L,L); L/=sqrt(d2); float s=pow(max(dot(n,normalize(L+V)),0.),40.)*br; c+=vec3(1.,1.04,1.1)*(max(dot(n,L)*.85+.15,0.)+s*1.2)*11./(d2*.5+1.); }
  vec3 B=uBola-p; float b2=dot(B,B); B/=sqrt(b2); c+=vec3(.25,.75,1.3)*max(dot(n,B)*.7+.3,0.)*1.1/(b2+.12); return c; }`;

// trazas del choque que acaban tejiendo un corazón: cintas hacia la cámara, todo en el sombreador
const NT = 260, NS = 48;
function hilos() {
  const L = [], r = rng(11), n = NS + 1; for (let k = 0; k < NT; k++) { const P = new Float32Array(n * 6), U = new Float32Array(n * 4), I = new Uint32Array(NS * 6), a = r(), b = r(); for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const o = i * 2 + s; P[o * 3] = i / NS; P[o * 3 + 1] = s * 2 - 1; P[o * 3 + 2] = k / NT; U[o * 2] = a; U[o * 2 + 1] = b; } for (let i = 0; i < NS; i++) I.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6); L.push({ position: P, normal: new Float32Array(P.length), uv2: U, index: I }); }
  return merge(L);
}
const HILOS = { glsl: `
#ifdef VERTEX
flat out vec4 hI; out vec2 hS;
#else
flat in vec4 hI; in vec2 hS;
#endif
vec3 hilo(float s,float id,vec2 u){ float r1=hash11(id*917.3+u.x),r2=hash11(id*311.7+u.y*3.),r3=hash11(u.x*77.+id*13.),L=mix(4.,17.,r1*r1),q=(r2<.5?-1.:1.)*mix(.02,1.1,pow(r3,5.)),a=mix(-.10,3.24,u.x),r=L*s,c=q*r; vec2 t=abs(c)<1e-3?vec2(r,0.):vec2(sin(c),1.-cos(c))/q; float ca=cos(a),sa=sin(a);
  vec3 A=vec3(t.x*ca-t.y*sa,t.x*sa+t.y*ca,(u.y-.5)*1.3*r)+uA; A.y=abs(A.y-.03)+.03;
  float w=u.y*2.-1.,k=mix(.66,1.,sqrt(max(0.,1.-w*w))),h=6.2831853*(u.x+s*mix(.35,.9,r1)+uE*.035*(r2<.5?-1.:1.)); float sh=sin(h); vec2 H=vec2(16.*sh*sh*sh,13.*cos(h)-5.*cos(2.*h)-2.*cos(3.*h)-cos(4.*h)); vec3 B=vec3(H*.335*k,w*1.5)*uL+uB+.10*vec3(sin(h*7.+id*40.+uE*2.),cos(h*6.+id*30.),sin(h*5.+id*9.+uE));
  float m=smoothstep(0.,1.,clamp(uK*1.7-r3*.7,0.,1.)); vec3 p=mix(A,B,m); p+=vec3(0.,1.,0.)*sin(m*3.14159)*mix(-1.,2.5,r2); return p; }`,
vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float s=aPos.x,id=aPos.z,s1=min(s,clamp(uE*(1.2+hash11(id*55.)*1.6),0.,1.)); vec3 p=hilo(s1,id,aUV2),q=hilo(s1+.012,id,aUV2),d=q-p,V=uCam-p; float l=length(V); vec3 w=cross(d,V); float wl=length(w); w=wl>1e-6?w/wl:vec3(0.); hS=vec2(s1,aPos.y); hI=vec4(id,hash11(id*91.),uK,step(s,s1+1e-4)); P=p+w*aPos.y*max(.016,l*.0016)*(s>s1+1e-4?0.:1.); }`,
surf: `void surf(inout Surface s){ float t=hI.y; vec3 c=t<.45?vec3(.10,.55,1.):t<.7?vec3(1.,.55,.10):t<.88?vec3(.2,1.,.45):vec3(1.,.15,.2); vec3 h=mix(vec3(1.,.05,.22),vec3(1.,.32,.55),t); c=mix(c,h,smoothstep(.15,.8,hI.z)); float e=exp(-hS.y*hS.y*2.5),f=fract(hS.x*1.5-uE*(.35+t*.5)+t*7.); float g=.55+5.*pow(f,14.); s.albedo=vec3(0.); s.emissive=(c*g+vec3(1.)*2.*pow(f,40.))*e*uG*mix(1.,smoothstep(0.,.08,hS.x)*smoothstep(1.,.9,hS.x),hI.z); s.alpha=1.; }` };

export async function crear({ E, S, X, hud, au, people = [], foto = () => null, url }) {
  const son = url ? fetch(url('selecciones/lucas.mp3')).then((r) => r.blob()).catch(() => null) : null;      // que esté en la caché antes de empezar
  // siempre sus fotos de la biblioteca de la app, jueguen o no; si no cargan, la que tenga su ficha, y si no, el emoji
  const quien = async (re, n, k) => { const p = people.find((q) => re.test(q.name || '')), fija = url ? await imagen(url(k)) : null; return { im: fija || p?.photo || await imagen(p?.photoUrl || foto(n)), emoji: p?.emoji, fija: !!fija }; };
  const [P, tc, tn, lucas, paul] = await Promise.all([E.pack(URLS.pack), bmp(URLS.c), bmp(URLS.n), quien(/^lucas/i, 'Lucas', 'jugadores/p2.jpg'), quien(/^(paul|pol)\b/i, 'Paul', 'jugadores/p4.jpg')]);
  const root = E.group(), campo = E.group(), tunel = E.group(), uT = { uBola: [0, 0, 0] }; root.add(campo, tunel); tunel.visible = false;
  const tex = (c, o) => E.tex(c, { wrap: 'clamp', ...o }), aditivo = { blend: 'add', unlit: true, cast: false, color: [0, 0, 0] };

  // ---- Lucas ----
  const nrm = tex(tn, { srgb: false }), cv = document.createElement('canvas'); cv.width = cv.height = 512; { const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; C.cara(g, lucas.im, lucas.emoji || '🤓', 0, 0, 512); }
  const piel = E.mat({ name: 'lucas', uniforms: { uC: tex(tc), uN: nrm }, surf: `void surf(inout Surface s){ vec3 d=texture(uC,vUV).rgb; float piel=smoothstep(.03,.09,d.r-d.b)*smoothstep(.05,.15,d.r); s.albedo=d; s.ao=1.; s.sss=.6*piel; s.rough=mix(.82,.5,piel); s.sheen=.35*(1.-piel); vec2 t=texture(uN,vUV).xy*2.-1.; t.y=-t.y; s.normal=perturb(s.normal,vWP,vUV,vec3(t,sqrt(max(.05,1.-dot(t,t))))); }` });
  const carton = E.mat({ name: 'careta de Lucas', uniforms: { uF: tex(cv) }, surf: `void surf(inout Surface s){ if(vCol.r>.5){ vec3 c=mix(texture(uF,vUV).rgb,vec3(.8),smoothstep(.925,.94,vCol.g)); s.albedo=c; s.emissive=c*.16; s.rough=.6; } else { s.albedo=vec3(.42,.27,.145)*(.8+.4*noise(vOP*240.)); s.rough=.92; } s.ao=1.; }` });
  const cosa = E.mat({ name: 'atrezo de Lucas', surf: `void surf(inout Surface s){ ${COSAS} }` });
  const L = E.crew(P, { count: 1, meshes: [{ geo: 'cuerpo', mat: piel }, { geo: C.alHueso(C.careta(), P, 'Head'), mat: carton }, { geo: C.alHueso(C.casco(), P, 'Head'), mat: cosa }] }); campo.add(L);
  const pose = { pos: [...YO], yaw: 0, clip: 'idle', t: 0, clip2: null, t2: 0, blend: 0 }, actua = (clip, t, clip2 = null, t2 = 0, blend = 0) => { pose.clip = clip; pose.t = t; pose.clip2 = clip2; pose.t2 = t2; pose.blend = blend; L.set(0, pose); L.flush(); };

  // ---- consola, botón y rotativos ----
  const mesa = E.group({ pos: [...YO] }); campo.add(mesa); mesa.add(E.obj({ geo: C.consola(), mat: cosa, static: true }));
  const panel = E.mat({ name: 'frontal de la consola', uniforms: { uF: tex(C.frontal()), uOn: 0 }, surf: 'void surf(inout Surface s){ vec3 c=texture(uF,vUV).rgb; s.albedo=c*.7; s.rough=.35; s.emissive=c*(.25+uOn); }' }); mesa.add(E.obj({ geo: C.card(1.84, .92), mat: panel, pos: [0, .495, .874], static: true }));
  const bot = E.obj({ geo: C.boton(), mat: cosa, pos: [C.BOTON[0], 1.06, C.BOTON[2]] }); mesa.add(bot);
  const ambar = E.mat({ name: 'rotativo', uniforms: { uOn: 0, uGiro: 0 }, surf: 'void surf(inout Surface s){ float a=atan(vOP.x,vOP.z)-uGiro; s.albedo=vec3(.9,.35,.02); s.rough=.15; s.clear=1.; s.emissive=vec3(1.,.36,.03)*uOn*(1.+22.*pow(max(cos(a),0.),12.)); }' }), faro = C.mueve(merge([C.boton()]), [0, 0, 0], [0, 0, 0], [.72, 2.6, .72]); for (const x of [-.86, .86]) mesa.add(E.obj({ geo: faro, mat: ambar, pos: [x, 1.10, .74], static: true }));

  // ---- anillo del acelerador, en el labio del techo ----
  const p0 = {}, NA = 440, eje = Array.from({ length: NA + 1 }, (_, i) => { const p = at((i / NA) % 1, 15.2, p0); return [p.x, 40.9, p.z, p.nx, p.nz]; }), enAnillo = (u, dentro = 0, o = [0, 0, 0]) => { const f = ((u % 1) + 1) % 1 * NA, i = Math.floor(f), k = f - i, a = eje[i], b = eje[Math.min(NA, i + 1)]; o[0] = lerp(a[0], b[0], k) - lerp(a[3], b[3], k) * dentro; o[1] = a[1]; o[2] = lerp(a[2], b[2], k) - lerp(a[4], b[4], k) * dentro; return o; };
  const tubo = E.mat({ name: 'anillo', uniforms: { uP: 0, uF: 0 }, surf: `void surf(inout Surface s){ float u=vUV.x,a=fract(uF-u),b=fract(u-uF*.97-.5); s.albedo=vec3(.05,.07,.1); s.rough=.3; s.metal=.6; float j=smoothstep(.43,.46,abs(fract(u*88.)-.5)); s.emissive=(vec3(.05,.28,.9)*(.55+.45*sin(u*553.+uTime*9.))*(1.-j)*1.6+vec3(.25,.75,1.)*(60.*exp(-a*220.)+9.*exp(-a*16.))+vec3(1.,.42,.07)*(60.*exp(-b*220.)+9.*exp(-b*16.)))*uP; }` });
  const anillo = E.obj({ geo: grid(NA, 10, (u, v) => { const e = eje[Math.round(u * NA)], a = v * Math.PI * 2, r = .55 * Math.sin(a); return [e[0] + e[3] * r, e[1] + .55 * Math.cos(a), e[2] + e[4] * r]; }), mat: tubo, static: true }); campo.add(anillo);
  // láseres del anillo al punto central: el haz con polvo y su hilo
  const NL = 10, haz = buildBeams(E, { count: NL, steps: 5, name: 'láseres de Lucas' }), dedo = []; for (let i = 0; i < NL; i++) { const o = enAnillo(i / NL + .05), d = [CH[0] - o[0], CH[1] - o[1], CH[2] - o[2]], l = Math.hypot(...d); haz.set(i, { pos: o, dir: d, len: l, angle: .10, r0: .16, color: i % 2 ? NARANJA : AZUL, gain: 0 }); dedo.push(C.mueve(grid(1, 1, (u, v) => [u - .5, v - .5, 0]), [0, 0, 0])); const g = dedo[i]; for (let k = 0; k < 4; k++) { const v = g.uv[k * 2 + 1], s = g.uv[k * 2] * 2 - 1; g.position.set([o[0] + d[0] * v, o[1] + d[1] * v, o[2] + d[2] * v], k * 3); g.normal.set(d.map((x) => x / l), k * 3); g.uv[k * 2] = s; } g.uv2 = new Float32Array(8).fill(i % 2); } campo.add(haz.root);
  const filo = E.mat({ name: 'hilo láser', ...aditivo, side: 'double', uniforms: { uP: 0, uLargo: 0 }, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 V=uCam-P; P+=normalize(cross(N,V))*uv.x*max(.022,length(V)*.0011); }', surf: 'void surf(inout Surface s){ float e=exp(-vUV.x*vUV.x*3.); s.albedo=vec3(0.); s.emissive=(mix(vec3(.10,.55,1.),vec3(1.,.36,.05),vUV2.x)*5.+2.*e)*e*uP*step(vUV.y,uLargo); }' }), hiloL = E.obj({ geo: merge(dedo), mat: filo, cull: false, order: 21 }); campo.add(hiloL);

  // ---- los dos balones, sus estelas, las trazas y el corazón ----
  const bolas = [buildBall(E), buildBall(E)], nido = bolas.map((b) => { const g = E.group(); g.add(b.root); return g; }), bT = E.group(); campo.add(...nido);
  const estela = [AZUL, NARANJA].map((c, i) => { const m = E.mat({ name: 'estela ' + i, ...aditivo, side: 'double', uniforms: { uCol: c, uP: 0 }, surf: 'void surf(inout Surface s){ float y=(vUV.y-.5)*2.,x=vUV.x,a=exp(-y*y*(4.+x*34.))*pow(1.-x,2.2)*smoothstep(1.,.55,abs(y))*smoothstep(0.,.05,x),f=.6+.4*noise(vec2(x*9.-uTime*14.,y*5.)); s.albedo=vec3(0.); s.emissive=(uCol*5.+vec3(3.)*exp(-y*y*40.)*(1.-x))*a*f*uP; }' }), o = E.obj({ geo: C.card(1.9, .34), mat: m, order: 12 }); campo.add(o); return o; });
  const mH = E.mat({ name: 'trazas', ...aditivo, side: 'double', uniforms: { uA: CH, uB: AMOR, uE: 0, uK: 0, uL: 1, uG: 0 }, ...HILOS }), traza = E.obj({ geo: hilos(), mat: mH, cull: false, order: 14 }); campo.add(traza);
  const onda = E.mat({ name: 'onda', ...aditivo, side: 'double', uniforms: { uE: 0 }, surf: 'void surf(inout Surface s){ vec2 p=(vUV-.5)*2.; float r=length(p),R=1.-exp(-uE*2.6),w=mix(.02,.12,R); s.albedo=vec3(0.); s.emissive=mix(vec3(.5,.8,1.),vec3(1.,.2,.4),R)*(exp(-pow((r-R*.95)/w,2.))*3.*(1.-R)+exp(-r*r*60.)*14.*exp(-uE*4.)); }' }), ondas = [E.obj({ geo: C.card(34, 34), mat: onda, pos: [0, .09, 0], rot: [-Math.PI / 2, 0, 0], order: 11 }), E.obj({ geo: C.card(18, 18), mat: onda, pos: [...CH], order: 11 })]; campo.add(...ondas);
  const cp = document.createElement('canvas'); cp.width = cp.height = 512; { const g = cp.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; C.cara(g, paul.im, paul.emoji || '😎', 0, 0, 512, '#ffc6da'); }
  const mP = E.mat({ name: 'retrato de Paul', blend: 'alpha', unlit: true, cast: false, uniforms: { uF: tex(cp), uV: 0 }, surf: 'void surf(inout Surface s){ vec2 p=(vUV-.5)*2.; float r=length(p); if(r>1.) discard; vec2 q=(vUV-.5)/.92+.5; vec3 c=texture(uF,clamp(q,0.,1.)).rgb*1.15; float b=smoothstep(.91,.925,r); s.albedo=mix(c,vec3(3.2,.5,1.1),b); s.alpha=uV*smoothstep(1.,.985,r); }' }), retrato = E.obj({ geo: C.card(4.3, 4.3), mat: mP, pos: [...AMOR], order: 16 }); campo.add(retrato);
  const holo = E.mat({ name: 'gráfica del bosón', blend: 'alpha', unlit: true, cast: false, side: 'double', uniforms: { uF: tex(C.grafica()), uV: 0 }, surf: 'void surf(inout Surface s){ vec4 c=texture(uF,vUV); float l=.8+.2*sin(vUV.y*620.-uTime*20.),b=smoothstep(uV*1.15-.12,uV*1.15-.2,vUV.x); vec2 q=abs(vUV-.5); float m=max(q.x*7.4-3.7,q.y*4.6-2.3)+.07; s.albedo=vec3(.004,.016,.05)+vec3(.1,.5,1.)*smoothstep(-.05,.0,m)*1.4+c.rgb/max(c.a,.05)*c.a*1.5*b*l; s.alpha=.97*uV; }' }), grafica = E.obj({ geo: C.card(7.4, 4.6), mat: holo, pos: [8.6, 5.4, 1], rot: [0, -.42, 0], order: 15 }); campo.add(grafica);
  // confeti de corazones
  const NC = 420, conf = (() => { const g = [], r = rng(5); for (let i = 0; i < NC; i++) { const c = C.card(1, 1), a = r(), b = r(), d = r(); c.uv2 = new Float32Array(8); for (let k = 0; k < 4; k++) { c.uv2[k * 2] = a; c.uv2[k * 2 + 1] = b; c.position[k * 3 + 2] = d; } g.push(c); } return merge(g); })();
  const mC = E.mat({ name: 'confeti de corazones', side: 'double', alphaTest: .5, roughness: .6, cast: false, uniforms: { uE: 0, uO: [2.5, 0, 7.5] }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float d=aPos.z,a=aUV2.x*43.7+uTime*0.+uE*mix(1.5,4.,aUV2.y),y=11.-uE*mix(1.3,2.2,d)-d*5.; float cy=cos(a),sy=sin(a),cx=cos(a*1.31),sx=sin(a*1.31); vec2 q=aPos.xy*.075; vec3 p=vec3(q.x*cy,q.y*cx,q.x*sy+q.y*sx); N=vec3(-sy*cx,sx,cy*cx); P=uO+vec3((aUV2.x-.5)*16.+sin(uE*1.7+d*30.)*.4,max(y,.02+d*.02),(aUV2.y-.5)*11.)+p; }`, surf: 'void surf(inout Surface s){ vec2 p=(vUV-.5)*vec2(2.5,-2.5)+vec2(0.,.12); float a=p.x*p.x+p.y*p.y-.8,h=a*a*a-p.x*p.x*p.y*p.y*p.y; s.alpha=h<0.?1.:0.; float t=fract(vUV2.x*17.); s.albedo=t<.4?vec3(.8,.02,.10):t<.7?vec3(.9,.18,.35):vec3(.95,.25,.02); s.emissive=s.albedo*.25; }' }), lluvia = E.obj({ geo: conf, mat: mC, cull: false }); campo.add(lluvia);
  // silueta de Paul
  const mS = E.mat({ name: 'Paul de cartón', side: 'double', alphaTest: .5, uniforms: { uF: tex(C.silueta(paul.im, paul.emoji, paul.fija ? [.43, .40, .52] : null)) }, surf: 'void surf(inout Surface s){ vec4 c=texture(uF,vUV); s.alpha=c.a; if(gl_FrontFacing){ s.albedo=c.rgb/max(c.a,.5)*.66; s.rough=.7; } else { s.albedo=vec3(.42,.27,.145)*(.8+.3*noise(vOP*vec3(400.,30.,1.))); s.rough=.95; } }' }), figura = E.obj({ geo: C.mueve(C.card(...C.SILUETA), [0, C.SILUETA[1] / 2, 0]), mat: mS }), MF = m4(), Ma = m4(); figura.matrix = MF; campo.add(figura);

  // ---- el túnel ----
  const VB = [], V = (v) => 9 + 58 * smooth(0, 1.35, v) * smooth(1.62, 1.42, v) - 6.6 * smooth(1.42, 1.62, v) + 82 * smooth(2.7, 3.2, v); { let d = 4; for (let i = 0; i <= 400; i++) { VB.push(d); d += V(i / 100) / 100; } } const dist = (v) => { const f = clamp(v * 100, 0, 399.99), i = Math.floor(f); return lerp(VB[i], VB[i + 1], f - i); }, dV = dist(2.15) + 1.25;
  const mT = (name, surf, u = {}, o = {}) => E.mat({ name, unlit: true, cast: false, receive: false, ...o, uniforms: { ...uT, ...u }, glsl: '#ifdef FRAG\nuniform vec3 uBola;' + LUZ_TUNEL + '\n#endif', surf: `void surf(inout Surface s){ ${surf} }` });
  const letrero = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '800 92px "Plus Jakarta Sans", Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LERELIO  ♥  LHC', 512, 68, 960); return c; })();
  const mTP = mT('trastos del túnel', 'float m=vCol.a; vec3 l=luzT(vWP,s.normal,m<.9?1.:.1); s.albedo=m<.5?vCol.rgb*3.2:vCol.rgb*l;', {}, { side: 'double' });
  const fijo = (geo, mat) => { const o = E.obj({ geo, mat, static: true }); tunel.add(o); return o; };
  fijo(C.pared(), mT('pared del túnel', 'vec3 q=enT(vWP); float j=smoothstep(.02,.0,abs(fract(q.z/2.4)-.5)*2.4-.0),n=fbm(q.zy*vec2(1.3,2.1)),h=noise(q.zy*vec2(9.,14.)); vec3 c=vec3(.50,.49,.46)*(.72+.36*n+.12*h); c*=1.-.45*j; c=mix(c,vec3(.62,.60,.55),smoothstep(.62,.75,fbm(q.zy*vec2(.6,.25)+9.))*.4); s.albedo=c*luzT(vWP,s.normal,0.);', {}, { side: 'double' }));
  fijo(C.iman(), mT('imán', 'vec3 q=enT(vWP); float a=atan(q.y-.98,.95-q.x); vec2 u=vec2(fract((q.z-1.)/7.5),(a-.1)*1.15); vec3 c=vec3(.02,.13,.55); float w=smoothstep(.012,.0,abs(abs(a-.12)-.62)-.05); c=mix(c,vec3(.75,.78,.84),w); vec2 t=vec2((.72-u.x)/.44,.5-u.y*1.15); if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) c=mix(c,vec3(.95),texture(uL,t).a); s.albedo=c*luzT(vWP,s.normal,1.);', { uL: tex(letrero) }, { side: 'double' }));
  fijo(C.suelo(), mT('suelo del túnel', 'vec3 q=enT(vWP); vec3 c=vec3(.20,.21,.22)*(.8+.4*fbm(q.xz*2.)); c=mix(c,vec3(.75,.52,.03),smoothstep(.05,.04,abs(q.x-.22))); c=mix(c,vec3(.75,.52,.03),smoothstep(.05,.04,abs(q.x+1.25))); vec3 V=normalize(uCam-vWP); float g=pow(1.-max(V.y,0.),4.); s.albedo=c*luzT(vWP,vec3(0.,1.,0.),.25)+g*vec3(.25,.27,.3)*smoothstep(3.2,0.,abs(fract(q.z/7.)-.5)*7.)*smoothstep(.9,.0,abs(q.x+.5));'));
  fijo(C.trastos(), mTP); const enCurva = (o, d, lado, alto = 0, giro = 0) => { C.enTunel(d, lado, alto, o.pos); o.rot[1] = d / C.R + giro; o.rot[0] = 0; o.dirty = true; return o; };
  const aLoLargo = (d) => d / C.R + Math.PI / 2;      // rumbo del que avanza por el túnel
  const vaca = E.group(), cab = E.group({ pos: [0, 1.52, 1.0] }); vaca.add(E.obj({ geo: C.vaca(), mat: mTP }), cab); cab.add(E.obj({ geo: C.cabezaVaca(), mat: mTP })); tunel.add(vaca); enCurva(vaca, dV + .9, -.78); vaca.rot[1] = aLoLargo(dV) + Math.PI + .12;
  const bici = E.obj({ geo: C.bici(), mat: mTP }); tunel.add(bici); enCurva(bici, dV - 2.1, -1.32); bici.rot = [0, aLoLargo(dV - 2.1), .13]; bici.dirty = true;
  [15, dV + 8.5, dV + 2.1, dV + 38].forEach((d, i) => { const c = C.CARTELES[i], g = E.group(); g.add(E.obj({ geo: C.card(c.w, c.h), mat: mT('cartel ' + i, 's.albedo=texture(uF,vUV).rgb*(luzT(vWP,s.normal,0.)*.6+.55);', { uF: tex(c.t()) }), pos: [0, 0, .017] }), E.obj({ geo: C.chapa(c.w + .04, c.h + .04), mat: mTP })); tunel.add(g); enCurva(g, d, c.lado, c.alto); g.rot[1] = aLoLargo(d) + Math.PI; });
  const bolaT = buildBall(E); tunel.add(bT); bT.add(bolaT.root); const cola = E.obj({ geo: C.card(2.6, .30), mat: estela[0].mat, order: 12 }); tunel.add(cola);

  // ---- pantallas del estadio ----
  const SC = X.est?.screens || [], txM = [C.marcador(0), C.marcador(1)].map((c) => tex(c, { aniso: 1 })); let base = [];
  // ---- luces propias (se suman a las torres, que quedan casi apagadas) ----
  const foco = { pos: [-3.4, 6.2, 16.5], target: [0, 1.1, 9.2], color: [.030, .029, .027], angle: 40, soft: .6, size: 1.2, shadow: true, on: 1 }, contra = { pos: [3.5, 6.5, 2.5], target: [0, 1.2, 9], color: [.010, .018, .045], angle: 44, soft: .6, size: 1, shadow: false, on: 1 }; let torres = null, luces = null;
  const pt = (radius) => ({ pos: [0, 0, 0], color: [0, 0, 0], radius, on: 1 }), pts = [pt(9), pt(9), pt(60), pt(45), pt(45), pt(12), pt(10), pt(8)], hl = [1.4, 1.4, 1.2, 1.2, 3, .3].map((radius) => ({ pos: [0, 0, 0], color: [0, 0, 0], radius, on: 0 }));
  const luz = (p, x, y, z, c, k) => { p.pos[0] = x; p.pos[1] = y; p.pos[2] = z; p.color[0] = c[0] * k; p.color[1] = c[1] * k; p.color[2] = c[2] * k; p.on = k > 1e-4 ? 1 : 0; }, apaga = (l) => { for (const p of l) p.on = 0; };
  const lente = { pos: [0, 0, 0], target: [0, 0, 0], fov: 40, roll: 0, focus: 0, aperture: 0, near: .1, up: [0, 1, 0] }, ojo = (px, py, pz, tx, ty, tz, fov, focus = 0, aperture = 0, roll = 0) => { const c = lente; c.pos[0] = px; c.pos[1] = py; c.pos[2] = pz; c.target[0] = tx; c.target[1] = ty; c.target[2] = tz; c.fov = fov; c.focus = focus; c.aperture = aperture; c.roll = roll; return c; };
  const a3 = [0, 0, 0], b3 = [0, 0, 0], c3 = [0, 0, 0], CORTES = [T.detalle, T.arranca, T.tunel, T.anillo, T.macro, T.choque, T.brazos, T.abrazo]; let plano = -1, hechos = new Set(), escondido = null, lona = false, puesto = -1;
  const una = (k, f) => { if (!hechos.has(k)) { hechos.add(k); f(); } }, mundo = () => [X.est?.root, X.campo?.root, X.publico?.root, X.cielo?.root, X.heli?.root].filter(Boolean), pantallas = (i) => SC.forEach((s) => { s.mat.u.uMap = txM[i]; });
  const alTunel = (si) => { if (si && !escondido) { escondido = mundo().filter((o) => o.visible); for (const o of escondido) o.visible = false; } else if (!si && escondido) { for (const o of escondido) o.visible = true; escondido = null; } campo.visible = !si; tunel.visible = si; };
  const latido = (u) => { const f = (u * 1.25) % 1; return 1 + .055 * (Math.exp(-(((f - .08) / .05) ** 2)) + .6 * Math.exp(-(((f - .28) / .06) ** 2))); };

  await Promise.race([son, new Promise((r) => setTimeout(r, 2500))]); let pista = null;
  return {
    root, dur: T.fin,
    entra() { plano = puesto = -1; lona = X.campo?.flagCentre?.visible; if (X.campo?.flagCentre) X.campo.flagCentre.visible = false; hechos = new Set(); base = SC.map((s) => s.mat.u.uMap); alTunel(false); pista = null; if (X.gags?.root) X.gags.root.visible = false; if (X.jug?.root) X.jug.root.visible = false; },
    sal() { alTunel(false); if (X.campo?.flagCentre) X.campo.flagCentre.visible = lona; SC.forEach((s, i) => { s.mat.u.uMap = base[i]; }); if (X.gags?.root) X.gags.root.visible = true; S.lights = 1; S.hype = .4; E.envDiff = E.envSpec = 1; },
    dispose() { for (const t of txM) t.dispose(); },
    paso(u, dt) {
      if (!pista && u < T.fin - 1) pista = au?.music?.('lucas', { at: u }) || null;      // la imagen manda: si el fichero llega tarde, entra ya por su segundo
      const pl = CORTES.reduce((n, c) => n + (u >= c), 0); if (pl !== plano) { plano = pl; E.cut(); }
      const e = u - T.choque, en = e > 0, dentro = u >= T.tunel && u < T.anillo, baja = 1 - smooth(.05, .7, u), P0 = E.post; if (dentro !== !!escondido) alTunel(dentro);
      // --- luz general ---
      const amor = smooth(T.corazon, T.corazon + 1.6, u), pot = smooth(T.boton, T.boton + .5, u), giro = u * 7.5; S.lights = Math.max(baja, .10 + .10 * amor); S.hype = en ? 1 : u > T.boton ? .75 : .3; E.envDiff = E.envSpec = Math.max(baja, .22 + .12 * amor);
      if (torres !== E.lights && E.lights !== luces) { torres = E.lights; luces = [foco, contra, ...torres]; } if (torres) E.lights = luces; E.points = pts; E.halos = hl; apaga(pts); apaga(hl); foco.on = contra.on = dentro ? 0 : 1 - baja * .7; foco.target[0] = foco.pos[0] + 3.4; E.shadowFocus.r = 6;
      if (u >= T.abrazo) { foco.pos[0] = G0[0] - 1.4; foco.target[0] = G0[0] + .3; contra.target[0] = G0[0]; E.shadowFocus.c = [G0[0] + .3, 1, G0[2]]; } else { foco.pos[0] = -3.4; foco.target[0] = 0; contra.target[0] = 0; E.shadowFocus.c = [0, 1, 9]; }
      P0.flash[0] = 1; P0.flash[1] = .97; P0.flash[2] = .98; P0.flash[3] = en ? clamp(1 - (e - .06) / .55) ** 2 : smooth(T.choque - .05, T.choque, u); P0.exposure = 1.12; P0.bloom = dentro ? .07 : .085;
      if (dentro) { E.fog.density = 0; } else E.fog.density = .0014;

      // --- Lucas ---
      if (u < T.abrazo) { pose.pos[0] = YO[0]; pose.pos[2] = YO[2]; pose.yaw = 0; } if (u < 2.8) actua('idle', u, 'risa', u * 1.15, .42 * smooth(0, .3, u) * smooth(2.8, 2.35, u)); else if (u < 6.2) actua('pulsa', u - 2.8); else if (u < T.brazos) actua('viva', e * 1.05, 'idle', u, 1 - smooth(0, .3, e - .9)); else if (u < T.abrazo) actua('corazon', u, 'viva', e * 1.05, 1 - smooth(0, .45, u - T.brazos));
      const g = u - T.abrazo; mesa.visible = g < 0; if (g >= 0) { pose.pos[0] = G0[0]; pose.pos[2] = G0[2]; const h = u - T.hombros; pose.yaw = lerp(1.2, .3, easeInOut(clamp((h + .35) / .6))); if (h < 0) actua('abraza', clamp(g - .15, 0, 2.4), 'idle', u, smooth(-.35, 0, h)); else actua('hombros', h, 'idle', u, Math.max(1 - smooth(0, .3, h), smooth(2.1, 2.5, h))); }
      bot.pos[1] = 1.06 - .022 * smooth(T.boton - .05, T.boton, u) + .010 * smooth(T.boton + .5, T.boton + .7, u); bot.dirty = true; panel.u.uOn = .35 + .5 * pot; ambar.u.uOn = pot; ambar.u.uGiro = giro;

      // --- anillo y láseres ---
      const w = u - T.anillo, F = .02 + Math.max(0, u - T.boton) * .16 + (w > 0 ? w * w * .055 : 0), pA = pot * (1 - smooth(1.5, 4, e)); tubo.u.uP = Math.max(pA, .25 * pot) * (en ? 1 : .8); tubo.u.uF = F; const las = smooth(1.35, 1.6, w) * lerp(1, .28, smooth(T.macro - .02, T.macro, u)) * (1 - smooth(.0, .35, e)); filo.u.uP = las * (.8 + .2 * Math.sin(u * 60)); filo.u.uLargo = easeOut((w - 1.35) / .45); hiloL.visible = haz.root.visible = las > .001; if (hiloL.visible) { for (let i = 0; i < NL; i++) haz.set(i, { gain: las * 5.5 }); haz.update(); }
      if (pA > .01 && !dentro) { enAnillo(F, 1.2, a3); enAnillo(-F * -.97 + .5, 1.2, b3); luz(pts[3], ...a3, AZUL, 260 * pA); luz(pts[4], ...b3, NARANJA, 260 * pA); luz(hl[2], ...a3, AZUL, .5 * pA); luz(hl[3], ...b3, NARANJA, .5 * pA); }

      // --- balones a cámara lenta hasta el choque ---
      const q = T.choque - u, sep = q > 0 ? .1075 + .46 * q + 5 * Math.max(0, q - 1.15) ** 1.8 : 0, ver = !en && u > T.macro - .3; for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, n = nido[i], c = estela[i]; n.visible = ver; c.visible = ver; if (!ver) continue; const ap = 1 - .32 * smooth(.035, 0, q); n.pos[0] = CH[0] + s * sep * lerp(1, ap, 1); n.pos[1] = CH[1]; n.pos[2] = 0; n.scale = [ap, 1 + (1 - ap) * .35, 1 + (1 - ap) * .35]; n.dirty = true; bolas[i].spin([0, 0, 0], [.2, .3, 1], s * (q * 5 + 1)); c.pos[0] = n.pos[0] + s * .93; c.pos[1] = CH[1]; c.rot[1] = i ? 0 : Math.PI; c.dirty = true; c.mat.u.uP = .55 + .9 * smooth(1.2, 0, q); }
      if (ver) { luz(pts[0], -sep - .3, CH[1] + .1, .25, AZUL, .8); luz(pts[1], sep + .3, CH[1] + .1, .25, NARANJA, .8); luz(pts[5], .2, 1.6, 1.4, [1, 1, 1], 2.2); luz(hl[4], ...CH, [1, .8, .9], .003 + .022 * smooth(.4, 0, q)); hl[4].radius = .3; }

      // --- choque, trazas y corazón ---
      const lat = latido(u) * (1 + .5 * (1 - easeOut((u - T.corazon - .6) / 1.2)) * amor); traza.visible = en; ondas[0].visible = ondas[1].visible = en && e < 2.4; onda.u.uE = Math.max(0, e); mH.u.uE = Math.max(0, e) ; mH.u.uK = easeInOut(clamp((u - T.corazon) / 1.9)); mH.u.uL = u > T.corazon + 1.9 ? latido(u) : 1; mH.u.uG = en ? .85 + 1.6 * Math.exp(-e * 2) : 0;
      const foto_ = smooth(T.corazon + 1.35, T.corazon + 1.9, u); retrato.visible = foto_ > .001; if (retrato.visible) { mP.u.uV = foto_; retrato.scale = easeOut(foto_) * latido(u); retrato.pos[2] = .35; retrato.dirty = true; }
      const gr = clamp((u - T.sigma) / .8); grafica.visible = gr > 0; holo.u.uV = gr; if (en) { luz(pts[2], 0, lerp(1.2, AMOR[1], amor), 1.2 + amor * 1.5, amor > .5 ? ROSA : [.8, .75, 1], 900 * Math.exp(-e * 2.2) + 150 * amor * lat); luz(hl[4], 0, lerp(CH[1], AMOR[1], amor), 0, ROSA, .35 * amor + 2 * Math.exp(-e * 2.5)); hl[4].radius = 3; }

      // --- cerca de Lucas: rotativos y resplandor de la consola ---
      if (!dentro && u < T.macro || en) { const z = YO[2] + .74; if (g < 0) { for (let i = 0; i < 2; i++) { const x = i ? .86 : -.86, a = giro + i * 1.6; luz(pts[i], x + Math.sin(a) * .35, 1.32, z + Math.cos(a) * .35, [1, .36, .04], 1.1 * pot); luz(hl[i], x, 1.14, z, [1, .36, .04], .006 * pot * (1 + Math.cos(a))); hl[i].radius = .12; } luz(pts[5], .1, 1.35, YO[2] + 1.15, [.45, .7, 1], .10 + .16 * pot); } else luz(pts[5], G0[0] + 1.2, 1.9, G0[2] + 2.6, [1, .92, .85], 3.2); }

      // --- silueta de Paul: aguanta hasta que la abrazan ---
      figura.visible = g >= 0; if (figura.visible) { const c = u - T.cae, k = c < 0 ? .015 * Math.sin(u * 2) : Math.min(1.5, .02 + .10 * c + 1.05 * c * c * c + .5 * c * c), bote = c > 1.02 ? .06 * Math.exp(-(c - 1.02) * 5) * Math.abs(Math.sin((c - 1.02) * 14)) : 0; trs(Ma, [G0[0] + .60, .012, G0[2] + .12], [0, -.45, 0], 1); const t = -(k - bote), co = Math.cos(t), si = Math.sin(t); for (let i = 0; i < 3; i++) { const y = Ma[4 + i], z = Ma[8 + i]; MF[i] = Ma[i]; MF[4 + i] = y * co + z * si; MF[8 + i] = z * co - y * si; } MF[12] = Ma[12]; MF[13] = Ma[13]; MF[14] = Ma[14]; MF[15] = 1; figura.dirty = true; }
      lluvia.visible = u > T.sigma; mC.u.uE = Math.max(0, u - T.sigma);

      // --- túnel ---
      if (dentro) { const v = u - T.tunel, d = dist(v), alto = 1.52 + .05 * Math.sin(v * 5); C.enTunel(d, .04, alto, bT.pos); bT.dirty = true; bolaT.spin([0, 0, 0], [Math.cos(d / C.R), .15, -Math.sin(d / C.R)], d * .9); uT.uBola[0] = bT.pos[0]; uT.uBola[1] = bT.pos[1]; uT.uBola[2] = bT.pos[2]; for (const o of tunel.children) if (o.mat?.u.uBola) o.mat.u.uBola = uT.uBola; mTP.u.uBola = uT.uBola; const rap = clamp(V(v) / 40); C.enTunel(d - 1.28, .04, alto, cola.pos); cola.rot[1] = d / C.R + Math.PI; cola.dirty = true; estela[0].mat.u.uP = .15 + 1.1 * rap; C.enTunel(d, -.4, 2.7, a3); luz(pts[5], ...a3, [1, 1.04, 1.1], 3.4); C.enTunel(d - 1.1, -.2, 1.9, a3); luz(pts[6], ...a3, [.6, .75, 1], 1.2); cab.rot[1] = clamp((dV + .9 - d) * .0 + lerp(-.05, 1.05, smooth(1.7, 2.75, v)), -.3, 1.05); cab.rot[0] = .12 - .1 * smooth(1.5, 2.2, v); cab.dirty = true; }

      // --- rótulos ---
      if (u > 16.4) una('houston', () => hud?.place({ name: 'Houston…', sub: '…tenemos un Paul', extra: 'En órbita sobre el centro del campo' })); if (u > 19.3) una('corto', () => hud?.place(false));
      if (u > .5) una('nombre', () => hud?.place({ name: 'Lucas', sub: 'Ingeniero aeroespacial. En órbita por Paul.', extra: 'De Galicia al CERN · Del CERN a Ámsterdam · Siempre en bici' })); if (u > 4.2) una('fuera', () => hud?.place(false)); const cartel = en ? 1 : u > 1 ? 0 : -1; if (cartel !== puesto) { puesto = cartel; if (cartel >= 0) pantallas(cartel); }
      if (u > T.tunel + 1.45) una('c', () => hud?.place({ name: '99,9999991 %', sub: 'de la velocidad de la luz', extra: 'El resto es culpa de la vaca' })); if (u > T.anillo - .1) una('c2', () => hud?.place(false)); if (u > T.hombros + .15) una('ultima', () => hud?.breaking('Paul no ha querido hacer declaraciones'));
    },
    camara(u) {
      const e = u - T.choque;
      if (u < T.detalle) { const k = easeInOut(u / T.detalle); return ojo(lerp(1.5, .55, k), lerp(1.75, 1.52, k), lerp(14.3, 12.5, k), lerp(-1.25, -.95, k), lerp(1.12, 1.26, k), 9, lerp(38, 33, k), lerp(5.2, 3.4, k), .02); }
      if (u < T.arranca) { const z = u > T.boton ? Math.exp(-(u - T.boton) * 7) * .018 : 0; return ojo(-.72 + Math.sin(u * 90) * z, 1.44 + Math.cos(u * 77) * z, 10.42, -.12, 1.10, 9.45, 38, 1.1, .02); }
      if (u < T.tunel) { const k = (u - T.arranca) / .55; return ojo(1.7, .8, 12.9 - k * .3, .1, 3.4 + k * 1.2, 7, 58, 0, 0, .05 * wobble(u * 9)); }
      if (u < T.anillo) { const v = u - T.tunel, d = dist(v), l = smooth(1.38, 1.75, v) * (1 - smooth(2.65, 2.9, v)), rap = clamp(V(v) / 60); C.enTunel(d - lerp(1.75, 1.35, l), lerp(-.22, .30, l), lerp(1.68, 1.62, l), a3); C.enTunel(d + lerp(6, .9, l), lerp(-.05, -.34, l), lerp(1.45, 1.40, l), b3); return ojo(a3[0], a3[1] + wobble(u * 14, 3) * .02 * rap, a3[2], b3[0], b3[1], b3[2], lerp(60 + 22 * rap, 52, l), l > .5 ? 1.5 : 0, l > .5 ? .012 : 0, .06 * Math.sin(v * 1.7) * rap); }
      if (u < T.macro) { const w = u - T.anillo, F = .02 + (u - T.boton) * .16 + w * w * .055, k = easeInOut(clamp((w - 1.15) / 1.35)); enAnillo(F - .05, 15, a3); a3[1] = 34; enAnillo(F + .02, 0, b3); b3[1] -= 5; for (let i = 0; i < 3; i++) { a3[i] = lerp(a3[i], [6, 3.2, 13][i], k); b3[i] = lerp(b3[i], CH[i], smooth(0, .7, k)); } return ojo(...a3, ...b3, lerp(64, 48, k), 0, 0, lerp(-.28, 0, k)); }
      if (u < T.choque) { const k = (u - T.macro) / (T.choque - T.macro); return ojo(lerp(.30, .05, k), lerp(.80, .69, k), lerp(2.0, 1.4, k), 0, .62, 0, 34, lerp(1.98, 1.36, k), .03); }
      if (u < T.brazos) { const k = easeOut(e / 5), z = Math.exp(-e * 2.6) * .12; return ojo(lerp(-1.2, .5, k) + Math.sin(u * 70) * z, 1.15 + Math.cos(u * 83) * z, lerp(16.6, 15.4, k), 0, lerp(3.6, 5.5, smooth(.2, 2.4, e)), 0, 54); }
      if (u < T.abrazo) { const k = (u - T.brazos) / 2.7; return ojo(lerp(-.9, -.3, k), 1.05, lerp(13.7, 13.2, k), .35, 2.55, 9, 50); }
      const k = (u - T.abrazo) / 6; return ojo(G0[0] + lerp(1.5, 1.0, k), lerp(1.55, 1.35, k), G0[2] + lerp(4.7, 3.9, k), G0[0] + lerp(.34, .22, k), 1.0, G0[2], 32, lerp(4.8, 4.0, k), .014);
    },
  };
}
