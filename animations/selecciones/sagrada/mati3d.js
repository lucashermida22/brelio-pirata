// Mati en 3D, dibujado a lo JoJo: tinta, sombras planas y colores imposibles. También es su Stand gigante de luz dorada.
//   const M = await creaMati(E, { pack, stand })   pack: X.jug.pack, el de los jugadores (de ahí salen los clips); sin él, lo carga.   scene.add(M.root)
//   M.P                                     posador, igual que el de los amigos: clip, gira, mueve, q, alcanza, puño, pos (mira a +Z, metros, pies en y = 0, 1,97 m)
//   M.pose(nombre, k = 1, t = 0)            poses hechas (POSES); k < 1 la mezcla con lo que hubiera
//   M.set({ pos, yaw, scale, matrix, visible })
//   M.paleta(nombre | [a, b, k])            PALETAS: normal, magenta, cian, naranja, sepia, noche, oro
//   M.luz([x, y, z], brillo = 1)            hacia dónde está la luz (mundo) y cuánto se aclara para la exposición de la escena
//   M.look({ gafas: 0..1 brillo de las lentes, trama: 0..1, trazo: grosor })
//   M.muleta({ mano: 'L' | 'R' | null, dir: [x, y, z], pos })      la pone en la mano, con la caña hacia abajo por -dir
//   M.hueso(nombre)                         matriz del hueso en el grupo, para colgarle cosas
//   M.flush(cam)                            una vez por fotograma, al final
// Modelo: tools/mati3d.py. Licencias en CREDITOS-mati3d.txt.
import { m4, clamp, norm, sub, cross, dot, len, lerp } from '../engine/math.js';
import { cylinder, sphere, merge, transform } from '../engine/shapes.js';
import { trs } from '../engine/math.js';
import { posador, apoyo, qrot, qmul } from '../memes/cuerpos.js';

const U = { pack: new URL('../assets/mati3d.pack', import.meta.url).href, cara: new URL('../assets/mati3d-cara.webp', import.meta.url).href, jug: new URL('../assets/players.pack', import.meta.url).href };
const h = (s) => [1, 3, 5].map((i) => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
// por zona: [luz, sombra] · piel, negro, blanco, oro, goma, pelo, ojo, lente, rojo, forro · tinta al final
const PAL = {
  normal: [['#e2a679', '#9c5743'], ['#2c2b3c', '#0b0a12'], ['#fbf3e2', '#a99bb5'], ['#ffd34d', '#b8641c'], ['#2c2b36', '#0b0a10'], ['#24232f', '#060509'], ['#ffffff', '#c9c4d6'], ['#cfeaff', '#9fb6d6'], ['#ff3340', '#8c0f25'], ['#8a3bc4', '#431a72'], '#07050a'],
  magenta: [['#ffb0b8', '#c2307e'], ['#5b1a6e', '#1d0630'], ['#fff2c4', '#ee6aa0'], ['#8df5d4', '#1c9a9c'], ['#5b1a6e', '#1d0630'], ['#4a2fd0', '#16083f'], ['#ffffff', '#ffd0e0'], ['#fff7a8', '#ff9d5c'], ['#ffe14a', '#e0601c'], ['#18c3c0', '#0a5c80'], '#16031c'],
  cian: [['#d9c2ff', '#6a4fd0'], ['#123f86', '#050f33'], ['#eafff6', '#4fc3d9'], ['#ff9ad0', '#c42a86'], ['#123f86', '#050f33'], ['#0fa7a0', '#04283f'], ['#ffffff', '#c6f2ff'], ['#ffb3e2', '#d049b8'], ['#ff5fae', '#a0125f'], ['#ffd13d', '#d0701a'], '#030a24'],
  naranja: [['#ffd28a', '#e0602a'], ['#5a2a8a', '#1a0a38'], ['#fff6d8', '#b58ae0'], ['#b7f04a', '#3f9a2c'], ['#5a2a8a', '#1a0a38'], ['#c4246a', '#3c0630'], ['#ffffff', '#ffe2b8'], ['#a8fff0', '#3cb7c8'], ['#38e0d0', '#0e7a90'], ['#ff3d6e', '#8f0f48'], '#1c0626'],
  sepia: [['#e2bf86', '#9a6a3a'], ['#5a4126', '#24170b'], ['#f3deb0', '#b08a55'], ['#e8c070', '#94632a'], ['#4a341e', '#1d1208'], ['#4a341e', '#1a1007'], ['#f8e8c0', '#d0b080'], ['#f8e8c0', '#c09a60'], ['#b0743a', '#5a3214'], ['#94683a', '#4a2f16'], '#170d05'],
  noche: [['#7f86c8', '#2f2a6a'], ['#1c1c3c', '#06060f'], ['#b9c2f0', '#4a4a98'], ['#ffd35a', '#7a4a4a'], ['#16162c', '#050509'], ['#201f48', '#040309'], ['#f2f4ff', '#8890d0'], ['#ffffff', '#c9b8ff'], ['#ff3355', '#5a1040'], ['#6a35c0', '#2a1260'], '#030208'],
  oro: [['#ffd75e', '#c4661a'], ['#f2a92e', '#8a3a12'], ['#fff2ac', '#e09a30'], ['#fffbe0', '#ffb84a'], ['#e08a24', '#74300e'], ['#ffc640', '#a04a12'], ['#ffffff', '#fff0b0'], ['#ffffff', '#ffe98a'], ['#ffffff', '#ffc060'], ['#ff9a34', '#a03c10'], '#4a1a06'],
};
export const PALETAS = Object.keys(PAL);
const plana = (n) => { const p = PAL[n], a = new Float32Array(44), b = new Float32Array(40); for (let i = 0; i < 10; i++) { a.set(h(p[i][0]), i * 4); b.set(h(p[i][1]), i * 4); } a.set(h(p[10]), 40); return [a, b]; };

const GL = `
float azar2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
`;
const SURF = `void surf(inout Surface s){ gDir=1.; int z=int(vCol.r*255./16.+.5); vec3 N=normalize(vN),V=normalize(uCam-vWP); if(!gl_FrontFacing) N=-N;
 vec3 li=uClaro[z].rgb,os=uOscuro[z].rgb,tin=uClaro[10].rgb; float ao=vCol.g,px=max(length(fwidth(vOP)),1e-6),d=dot(N,uSol)*.5+.5,nv=max(dot(N,V),0.);
 float m=d*mix(.55,1.,smoothstep(.15,.85,ao))-.10*vCol.b; float e=max(fwidth(m),.004);
 bool tela=z==1||z==2; float corte=z==5?.60:z==1?.62:.50; float luz=smoothstep(corte-e,corte+e,m);
 vec3 c=mix(os,li,luz);
 // segundo escalón: brillo, y sombra propia aún más honda
 float alto=smoothstep(.90-e,.90+e,m); if(z==0) c=mix(c,mix(li,vec3(1.,.96,.86),.45),alto*.8); else if(z==2) c=mix(c,vec3(1.),alto*.7);
 // trama: trazos de tinta que se afinan hacia la luz
 float g=dot(vOP,normalize(vec3(.62,1.,.35)))*uPaso,w=fwidth(g),ray=abs(fract(g+.06*sin(dot(vOP,vec3(31.,17.,23.))))-.5)*2.; float hondo=smoothstep(corte-.02,corte-.24,m),tr=1.-smoothstep(hondo*.62-w,hondo*.62+w,ray); tr*=uTrama*(1.-smoothstep(.5,1.3,w))*step(.01,hondo); if(z==0||z==2) c=mix(c,tin,tr*.72);
 // surcos dibujados: el relieve de la malla convertido en línea
 float su=z==0&&vUV.x<0.?smoothstep(.50,.68,vCol.b)*.85:0.; c=mix(c,tin,su);
 if(z==1){ float f=pow(1.-nv,2.5); c=mix(c,uClaro[1].rgb*2.2+vec3(.02,.02,.05),smoothstep(.42,.50,f*(.4+d))); }
 if(z==5){ float q=vUV.y*7.+floor(vUV.y*7.)*.3,k=fract(q),br=smoothstep(.30,.36,m+.10*sin(vUV.x*9.+floor(q)*2.1)-.25); vec3 azul=uClaro[5].rgb; c=mix(uOscuro[5].rgb,azul,br); float hilo=smoothstep(.10,.0,abs(k-.5)-.10*(1.-vUV.x)); float bri=smoothstep(.12,.0,abs(dot(N,normalize(uSol+V))-.93+.05*sin(q*3.))-.02); c=mix(c,azul*3.+vec3(.05,.05,.09),bri*step(.02,vUV.x)*step(vUV.x,.9)); c=mix(c,tin,hilo*.8*step(.2,vUV.x)); }
 if(z==3){ float r=dot(reflect(-V,N),normalize(uSol+vec3(0.,.4,0.))); c=mix(c,vec3(1.,.98,.86),smoothstep(.72,.76,r)); c=mix(c,os*.5,smoothstep(.12,.06,abs(r+.05))); }
 if(z==4) c=mix(c,uClaro[4].rgb*2.4,smoothstep(.86,.90,d)*.7);
 if(vUV.x>=0.&&vUV.x<=1.&&(z==0||z==6)){ vec4 t=texture(uCara,vUV); if(z==6){ c=mix(uClaro[6].rgb,uOscuro[6].rgb,1.-luz); } c=mix(c,z==0?mix(os,tin,t.r):tin,t.a); }
 if(uLuzOro>0.){ float f=pow(1.-nv,2.); c=c*(1.+uLuzOro*.6)+uClaro[3].rgb*f*uLuzOro*1.4; }
 s.albedo=c*uBrillo; }`;
const LENTE = `void surf(inout Surface s){ gDir=1.; vec2 u=vUV; float f=smoothstep(.02,.05,fract(u.x*.8-u.y*.55+.18)-.30)*smoothstep(.62,.59,fract(u.x*.8-u.y*.55+.18)); vec3 c=mix(uOscuro[7].rgb,uClaro[7].rgb,smoothstep(-.1,1.1,u.y)); s.albedo=mix(c,vec3(1.),max(f*.8,uGafas))*uBrillo; s.alpha=max(mix(.02,.16,f),uGafas); }`;
const BORDE = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P+=N*uGrueso*aCol.a*1.275; }`;
const BORDE_S = `void surf(inout Surface s){ gDir=1.; s.albedo=uClaro[10].rgb*uBrillo; }`;

// ---- poses: se parte de un clip y se retuerce. [x, y, z] en metros del cuerpo ----
const X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1];
export const POSES = {
  // quieto y plantado, apoyado en la muleta
  planta: { mul: [.04, 1, .05], suelo: true, f(P, t) { P.clip('idle', t); P.gira('Spine1', X_, -.10).gira('Head', X_, -.02).gira('Head', Y_, .10); P.alcanza('L', [.44, 1.13, .16], [.7, -.1, -.8]).agarra('L', [.04, 1, .05]).puño('R', .7); } },
  // la muleta al sol y el otro brazo cruzado por el pecho
  heroe: { mul: [-.35, -1, -.12], f(P, t) { P.clip('idle', 0); P.gira('Pelvis', Z_, -.12).gira('Spine', Z_, .16).gira('Spine1', Z_, .14).gira('Spine1', Y_, -.45).gira('Head', Y_, .75).gira('Head', Z_, -.12); P.alcanza('L', [.44, 2.18, .10], [1, .1, -.3]).agarra('L', [.35, 1, .12]); P.alcanza('R', [-.16, 1.66, .30], [-1, .25, -.1]); P.alcanza('R', [-.22, .13, -.16], [-.5, 0, 1], true).alcanza('L', [.40, .11, .12], [.8, 0, 1], true); } },
  // cae del cielo panza abajo: la cabeza por delante, brazos y piernas al viento (el cuerpo gira sobre la pelvis, a 1 m del origen)
  caida: { f(P, t) { const w = (a, b) => Math.sin(t * a + b); P.clip('idle', 0); P.gira('Spine', X_, -.22).gira('Spine1', X_, -.22).gira('Head', X_, -.45); P.alcanza('L', [.86, 1.80 + .05 * w(17, 0), -.16], [.3, -.6, -.8]).alcanza('R', [-.80, 1.92 + .05 * w(19, 1), -.10], [-.3, -.6, -.8]); P.alcanza('L', [.46, .42 + .04 * w(15, 2), -.52], [.6, 0, 1], true).alcanza('R', [-.34, .22 + .04 * w(16, 3), -.30], [-.6, 0, 1], true); P.gira('L Foot', X_, .7).gira('R Foot', X_, .7); P.gira('Pelvis', X_, 1.12).gira('Pelvis', Z_, .10 * w(3, 0)); } },
  // la mano abierta ante la cara, la cadera quebrada y la muleta a la espalda
  trio: { mul: [.72, .62, -.30], f(P, t) { P.clip('idle', 0); P.gira('Pelvis', Z_, .20).gira('Spine', Z_, -.20).gira('Spine1', Z_, -.22).gira('Spine1', Y_, .42).gira('Spine1', X_, -.12).gira('Head', Y_, -.30).gira('Head', Z_, .20).gira('Head', X_, .10); P.alcanza('R', [-.13, 1.60, .37], [-1, -.35, .1]); P.palma('R', [.10, 1, -.05], [.25, -.1, -1]); P.puño('R', 1, [.05, .12, .42, .60], .1); P.alcanza('L', [.62, 1.10, -.22], [.8, .3, -.6]).agarra('L', [.72, .62, -.30]); P.alcanza('L', [.30, .13, .22], [.7, 0, 1], true).alcanza('R', [-.32, .11, -.14], [-.8, 0, .8], true); } },
  // el Stand se levanta: brazos abiertos, pecho fuera, barbilla arriba
  stand: { f(P, t) { const r = .012 * Math.sin(t * 1.7); P.clip('idle', 0); P.gira('Spine', X_, -.10 - r).gira('Spine1', X_, -.16 - r).gira('Head', X_, .20); P.alcanza('L', [.80, 1.22 + r, .12], [.5, .1, -1]).alcanza('R', [-.80, 1.22 + r, .12], [-.5, .1, -1]); for (const S of ['L', 'R']) { const s = S === 'L' ? 1 : -1; P.palma(S, [s * .75, -.6, .25], [-s * .2, .1, 1]); P.puño(S, 1, [.12, .22, .34, .46], .2); } P.alcanza('L', [.27, .11, .04], [.5, 0, 1], true).alcanza('R', [-.27, .11, .04], [-.5, 0, 1], true); } },
  // ráfaga de puñetazos: siete golpes por brazo y segundo, alternados
  puños: { f(P, t) { const v = t * 7, g = (f) => { f -= Math.floor(f); return f < .28 ? 1 - (1 - f / .28) ** 3 : (1 - (f - .28) / .72) ** 1.6; }, a = g(v), b = g(v + .5), az = (n, i) => { const s = Math.sin(Math.floor(n) * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s) - .5; }, giro = (b - a) * .38; P.clip('idle', 0); P.gira('Pelvis', X_, .10).gira('Spine1', X_, .12).gira('Spine1', Y_, giro).gira('Head', Y_, -giro).gira('Head', X_, -.10);
    for (const [S, s, k, n] of [['L', 1, a, v], ['R', -1, b, v + .5]]) { P.alcanza(S, [s * lerp(.36, .14 + .22 * az(n, 1), k), lerp(1.22, 1.50 + .36 * az(n, 2), k), lerp(.02, .88, k)], [s, -.35, -.2]).puño(S, 1); } P.alcanza('L', [.26, .13, .30], [.4, 0, 1], true).alcanza('R', [-.30, .14, -.30], [-.4, 0, 1], true); } },
  // saca el balón con dos dedos, sin mirar demasiado. El balón cuelga de M.pinza('R')
  dedos: { mul: [.06, 1, -.04], suelo: true, f(P, t) { P.clip('idle', 0); P.gira('Spine1', Y_, .30).gira('Head', Y_, -.52).gira('Head', X_, .06); P.alcanza('L', [.44, 1.13, .02], [.7, -.1, -.8]).agarra('L', [.06, 1, -.04]); P.alcanza('R', [-.42, 1.44, .52], [-.8, -.7, -.1]); P.palma('R', [-.25, .05, 1], [1, -.15, .2]); P.puño('R', 1, [.42, 1, 1.05, 1.1], .55); } },
  // «Listo»: de espaldas, mira por encima del hombro, con el balón en la palma: M.palma('R')
  listo: { mul: [.05, 1, .05], suelo: true, f(P, t) { P.clip('idle', t); P.gira('Spine', Y_, -.18).gira('Spine1', Y_, -.36).gira('Neck', Y_, -.35).gira('Head', Y_, -.62).gira('Head', X_, -.06); P.alcanza('L', [.42, 1.13, .14], [.7, -.1, -.8]).agarra('L', [.05, 1, .05]); P.alcanza('R', [-.50, 1.42, -.06], [-.4, -1, .1]); P.palma('R', [-.75, .25, -.45], [0, 1, 0]); P.puño('R', 1, [.22, .16, .18, .26], .1); } },
  // clac, clac: anda despacio con la muleta, que se clava con cada paso de la derecha. Un ciclo dura 2 s; no avanza solo: 1,15 m por ciclo
  camina: { mul: [0, 1, 0], suelo: true, f(P, t, M) { const c = t / 2, f = c - Math.floor(c); P.clip('walk2', c * 38 / 30); P.gira('Spine1', X_, -.12).gira('Head', X_, -.04); const z = .18 + .20 * Math.cos(f * 2 * Math.PI); P.alcanza('L', [.45, 1.13 + .02 * Math.max(0, -Math.sin(f * 2 * Math.PI)), z], [.7, -.1, -.8]); const d = [.02, 1, .30 * Math.cos(f * 2 * Math.PI) * -.55]; P.agarra('L', d).puño('R', .6); M.mul = d; } },
};

const at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
export async function creaMati(E, { pack = null, stand = false } = {}) {
  const [PK, J, iC] = await Promise.all([E.pack(U.pack), pack || E.pack(U.jug), fetch(U.cara).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]), root = E.group(), [cl, os] = plana(stand ? 'oro' : 'normal'), sol = norm([-.5, .75, .6]);
  const com = { uClaro: cl, uOscuro: os, uBrillo: 1 };
  const MP = E.mat({ name: 'mati3d', unlit: true, side: 'double', glsl: GL, surf: SURF, uniforms: { ...com, uSol: sol, uCara: E.tex(iC, { srgb: false, wrap: 'clamp' }), uTrama: 1, uPaso: 95, uLuzOro: stand ? 1 : 0 } });
  const MB = E.mat({ name: 'mati3d-tinta', unlit: true, side: 'back', cast: false, vert: BORDE, surf: BORDE_S, uniforms: { ...com, uGrueso: .003 } });
  const ML = E.mat({ name: 'mati3d-lentes', unlit: true, blend: 'alpha', side: 'double', cast: false, surf: LENTE, uniforms: { ...com, uGafas: 0 } });
  const crew = E.crew(PK, { count: 1, live: true, meshes: [{ geo: 'mati', mat: MP }, { geo: 'mati', mat: MB }, { geo: 'lentes', mat: ML }] }); root.add(crew);
  // clips de los jugadores en su cuerpo: mismos giros, sus propias medidas
  const X = crew.pose(0), P = posador(PK, X), nb = PK.skel.names.length, tmp = new Float32Array(nb * 8), PJ = posador(J, tmp), B = PK.skel.bind, BJ = J.skel.bind, I = PK.skel.index, IJ = J.skel.index, talla = B[13] / BJ[13], c0 = (M, j) => [M[j * 16 + 12], M[j * 16 + 13], M[j * 16 + 14]];
  const padre = (n) => { const S = n.slice(0, 2), k = n.slice(2); return { Pelvis: null, Spine: 'Pelvis', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' }[n] ?? ({ Clavicle: 'Spine2', UpperArm: S + 'Clavicle', Forearm: S + 'UpperArm', Hand: S + 'Forearm', Thigh: 'Pelvis', Calf: S + 'Thigh', Foot: S + 'Calf', Toe0: S + 'Foot' }[k] || (k.length === 8 ? n.slice(0, -1) : k.startsWith('Finger') ? S + 'Hand' : null)); }, PA = PK.skel.names.map((n) => { const p = padre(n); return p ? I[p] : -1; });
  P.clip = (n, t = 0, k = 1) => {
    if (k < 1) throw new Error('mati3d: para mezclar, usa M.pose o M.mezcla'); PJ.clip(n, t); const pos = [];
    PK.skel.names.forEach((b, j) => { const o = j * 8, q = IJ[b] * 8, Q = [tmp[q], tmp[q + 1], tmp[q + 2], tmp[q + 3]], c = c0(B, j), p = PA[j]; let w; if (p < 0) { const a = PJ.pos(b), r = c0(BJ, IJ[b]); w = [0, 1, 2].map((i) => c[i] + (a[i] - r[i]) * talla); } else { const op = p * 8, cp = c0(B, p), v = qrot([X[op], X[op + 1], X[op + 2], X[op + 3]], sub(c, cp)); w = pos[p].map((x, i) => x + v[i]); } pos[j] = w; const r = qrot(Q, c); X.set(Q, o); for (let i = 0; i < 3; i++) X[o + 4 + i] = w[i] - r[i]; X[o + 7] = 0; });
    return P;
  };
  // puño: los dedos se doblan hacia la palma y el pulgar cierra por delante. dedos: cuánto se dobla cada uno (índice, corazón, anular, meñique), si no es un puño entero
  P.puño = (S, k = 1, dedos = [1, 1, 1, 1], pulgar = 1) => { const p = (f) => P.pos(`${S} Finger${f}`), w = P.pos(S + ' Hand'), a = norm(sub(p(2), w)), n = norm(cross(a, sub(p(1), p(4)))).map((v) => v * (S === 'L' ? 1 : -1)), ax = cross(a, n), lado = norm(sub(p(4), p(1))); for (let i = 1; i < 5; i++) { const q = k * dedos[i - 1]; P.gira(`${S} Finger${i}`, ax, 1.35 * q); P.gira(`${S} Finger${i}1`, ax, 1.55 * q); } const d = norm(sub(p('01'), p(0))), u = k * pulgar; P.gira(S + ' Finger0', cross(d, norm([0, 1, 2].map((i) => n[i] + lado[i] * .5))), .55 * u); P.gira(S + ' Finger01', cross(norm(sub(P.pos(S + ' Finger01'), P.pos(S + ' Finger0'))), lado), 1.0 * u); return P; };
  // agarra la caña: gira la muñeca hasta que el hueco del puño queda a lo largo de dir (índice hacia dir) y cierra la mano
  P.agarra = (S, dir, tope = 1.15) => { const p = (f) => P.pos(`${S} Finger${f}`), u = norm(sub(p(1), p(4))), d = norm(dir), e = cross(u, d), a = Math.acos(clamp(dot(u, d), -1, 1)); if (a > .01) P.gira(S + ' Hand', e, Math.min(a, tope)); return P.puño(S, 1, [.92, .96, 1, 1.04], 1.1); };
  // orienta la mano entera: los dedos hacia `hacia` y la palma mirando a `cara`
  P.palma = (S, hacia, cara) => { const p = (f) => P.pos(`${S} Finger${f}`), w = P.pos(S + ' Hand'), e = (a, b) => { a = norm(a); b = norm(b); const c = cross(a, b), d = clamp(dot(a, b), -1, 1); if (len(c) > 1e-4) P.gira(S + ' Hand', c, Math.acos(d)); }; e(sub(p(2), w), hacia); const a = norm(sub(p(2), w)), n = norm(cross(a, sub(p(1), p(4)))).map((v) => v * (S === 'L' ? 1 : -1)), k = sub(cara, a.map((v) => v * dot(cara, a))), s = dot(cross(n, norm(k)), a); P.gira(S + ' Hand', a, Math.atan2(s, dot(n, norm(k)))); return P; };
  // centro del hueco del puño y dirección de la caña, en el grupo
  const hueco = (S) => { const f = (n) => { const m = M.hueso(`${S} ${n}`); return [m[12], m[13], m[14]]; }, a = f('Finger2'), b = f('Finger21'), c = f('Finger3'), d = f('Finger31'), i = f('Finger1'), k = f('Finger4'), w = f('Hand'), eje = norm(sub(i, k)), n = norm(cross(norm(sub(a, w)), eje)).map((v) => v * (S === 'L' ? 1 : -1)); return [[0, 1, 2].map((j) => (a[j] + b[j] + c[j] + d[j]) / 4 + n[j] * .020 * esc - norm(sub(a, w))[j] * .012 * esc), eje]; };
  // mezcla en rotaciones, con las articulaciones siempre unidas
  const mezcla = (A, k) => { const pos = []; for (let j = 0; j < nb; j++) { const o = j * 8, q = [0, 0, 0, 0]; let d = 0; for (let i = 0; i < 4; i++) d += A[o + i] * X[o + i]; for (let i = 0; i < 4; i++) q[i] = A[o + i] * (1 - k) * (d < 0 ? -1 : 1) + X[o + i] * k; const l = Math.hypot(...q) || 1, Q = q.map((v) => v / l), c = c0(B, j), p = PA[j]; let w; if (p < 0) { const a = qrot([A[o], A[o + 1], A[o + 2], A[o + 3]], c), b = qrot([X[o], X[o + 1], X[o + 2], X[o + 3]], c); w = [0, 1, 2].map((i) => (a[i] + A[o + 4 + i]) * (1 - k) + (b[i] + X[o + 4 + i]) * k); } else { const v = qrot(pos[p][1], sub(c, c0(B, p))); w = pos[p][0].map((x, i) => x + v[i]); } pos[j] = [w, Q]; } pos.forEach(([w, Q], j) => { const o = j * 8, r = qrot(Q, c0(B, j)); X.set(Q, o); for (let i = 0; i < 3; i++) X[o + 4 + i] = w[i] - r[i]; }); };

  // muleta: caña de aluminio con su botón rojo, dibujada igual que él. Origen en la empuñadura, la punta hacia -Y
  const mu = E.group(), pon = (g, c, s, tr = 1) => { const geo = E.geo(g); const u = { ...com, uZ: c, uSol: sol, uGrueso: .003 }; mu.add(E.obj({ geo, bounds: [0, -.45, 0, .8], mat: E.mat({ name: 'muleta3d', unlit: true, uniforms: u, surf: `void surf(inout Surface s){ gDir=1.; vec3 N=normalize(vN),V=normalize(uCam-vWP); int z=int(uZ+.5); float d=dot(N,uSol)*.5+.5; vec3 c=mix(uOscuro[z].rgb,uClaro[z].rgb,step(.5,d)); float r=dot(reflect(-V,N),uSol); c=mix(c,vec3(1.),step(.82,r)*${s}); s.albedo=c*uBrillo; }` }) })); const b = E.obj({ geo, bounds: [0, -.45, 0, .8], mat: E.mat({ name: 'muleta3d-tinta', unlit: true, side: 'back', cast: false, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P+=N*uGrueso*.8; }`, surf: BORDE_S, uniforms: u }) }); mu.add(b); };
  pon(merge([at(cylinder(.0135, .0135, .66, 14), [0, -.45, 0]), at(cylinder(.0100, .0100, .34, 14), [0, -.84, 0])]), 2, '1.'); pon(merge([at(cylinder(.024, .020, .18, 16), [0, -.045, 0]), at(cylinder(.0185, .0185, .026, 14), [0, -.59, 0]), at(cylinder(.0165, .0165, .026, 14), [0, -.77, 0]), at(cylinder(.015, .028, .07, 16), [0, -1.02, 0])]), 4, '.5'); pon(at(sphere(.020, 16, 10), [0, .052, 0]), 8, '1.'); root.add(mu);
  const mats = [MP, MB, ML, ...mu.children.map((o) => o.mat)]; let esc = 1, muEst = null, grosor = 1; const ult = new Float32Array(X.length);
  const M = {
    root, P, crew, PK, talla, mu, mats,
    set(o) { if (o.matrix) esc = Math.hypot(o.matrix[0], o.matrix[1], o.matrix[2]); else if (o.scale !== undefined) esc = typeof o.scale === 'number' ? o.scale : o.scale[1]; crew.set(0, { ...o, matrix: o.matrix || null }); root.visible = crew.state[0].visible; return M; },
    pose(n, k = 1, t = 0) { const p = POSES[n]; if (!p) throw new Error('mati3d: no hay pose ' + n); if (k < 1) ult.set(X); const e = { mul: p.mul }; p.f(P, t, e); if (k < 1) mezcla(ult, k); if (k > .5) muEst = p.mul ? { mano: 'L', dir: e.mul, suelo: p.suelo } : null; return M; },
    paleta(n) { const [a, b, k] = Array.isArray(n) ? n : [n, n, 0], A = plana(a), C = plana(b); for (let i = 0; i < cl.length; i++) cl[i] = lerp(A[0][i], C[0][i], k); for (let i = 0; i < os.length; i++) os[i] = lerp(A[1][i], C[1][i], k); return M; },
    luz(d, b) { if (d) sol.splice(0, 3, ...norm(d)); if (b !== undefined) for (const m of mats) m.u.uBrillo = b; return M; },
    look(o) { if (o.gafas !== undefined) ML.u.uGafas = o.gafas; if (o.trama !== undefined) MP.u.uTrama = o.trama; if (o.trazo !== undefined) grosor = o.trazo; return M; },
    muleta(o) { muEst = o; return M; },
    hueso: (b, out = m4()) => crew.joint(0, b, out),
    // dónde sujeta algo la mano, en el grupo: pinza = entre el índice y el pulgar; palma = el centro de la palma, `r` por encima (radio de lo que se apoye)
    pinza(S) { const a = M.hueso(`${S} Finger11`), b = M.hueso(`${S} Finger01`), w = M.hueso(`${S} Hand`), m = [0, 1, 2].map((i) => (a[12 + i] + b[12 + i]) / 2), d = norm([0, 1, 2].map((i) => m[i] - w[12 + i])); return m.map((v, i) => v + d[i] * .035 * esc); },
    palma(S, r = 0) { const f = (n) => { const m = M.hueso(`${S} ${n}`); return [m[12], m[13], m[14]]; }, w = f('Hand'), a = f('Finger2'), n = norm(cross(norm(sub(a, w)), sub(f('Finger1'), f('Finger4')))).map((v) => v * (S === 'L' ? 1 : -1)); return [0, 1, 2].map((i) => w[i] * .25 + a[i] * .75 + n[i] * (.02 * esc + r)); },
    flush(cam = E.cam) {
      crew.flush(); mu.visible = !!muEst && (muEst.mano || muEst.pos) && !stand;
      if (mu.visible) { const [p, e] = muEst.mano ? hueco(muEst.mano) : [null, [0, 1, 0]]; let d = muEst.dir; if (d) { const w = crew.state[0]; if (!w.matrix && w.yaw) { const c = Math.cos(w.yaw), s = Math.sin(w.yaw); d = [c * d[0] + s * d[2], d[1], c * d[2] - s * d[0]]; } } d = norm(d || e.map((v) => v * (muEst.vuelta ? -1 : 1))); const o = muEst.pos || p; mu.matrix = apoyo(o, d, [0, 0, 1], esc);
        if (muEst.suelo && d[1] > .3) { const w = crew.state[0], y0 = w.matrix ? w.matrix[13] : w.pos[1], k = clamp((o[1] - y0) / d[1] / (1.055 * esc), .85, 1.12); for (let i = 4; i < 7; i++) mu.matrix[i] *= k; } }     // la caña telescópica se ajusta para tocar el suelo
      const w = crew.state[0], c = w.matrix ? [w.matrix[12], w.matrix[13], w.matrix[14]] : w.pos, dist = Math.max(.3, len(sub(cam.pos, [c[0], c[1] + esc, c[2]]))), g = grosor * clamp(dist * Math.tan((cam.fov || 40) * Math.PI / 360) * .0030 / esc, .0008, .02); for (const m of mats) if (m.u.uGrueso !== undefined) m.u.uGrueso = g;
    },
  };
  P.clip('idle', 0); M.set({ pos: [0, 0, 0], yaw: 0 }); M.flush(); return M;
}
