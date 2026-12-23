// Espontáneos: lo que pasa por detrás mientras la tele enfoca a los que cantan. Un gag por hueco de la formación, nunca dos iguales seguidos.
// buildGags(E, { F, larga, rnd }) → { root, update(t), cam(t), titular(t), plan(F, larga), sfx, ids, trigger(id, t0) }   (qué hay y por qué: SECRETOS.md, fuera del repositorio)
// Cada gag es una función del segundo u de su hueco (0–10): de 0 a 5 cruza el fondo, y de 7,6 a 10 pasa lo gordo, que es cuando lo pincha la realización.
import { clamp, lerp, smooth, hex, m4, trs, mulM, invert, qAxis, qMul, quatM, wobble } from '../engine/math.js';
import { plane, card, transform } from '../engine/shapes.js';
import * as C from './gags-cosas.js';

const URLS = { pack: new URL('../assets/gags.pack', import.meta.url).href, c: new URL('../assets/gags-c.webp', import.meta.url).href, n: new URL('../assets/gags-n.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const ZANCADA = .12, TAU = Math.PI * 2, DER = Math.PI / 2, REPARTO = { segur: 4, medico: 2, jardin: 1, sport: 1, fan: 2 };

// ropa: zonas del atlas de cada avatar (celda local, v hacia abajo) recoloreadas según el papel (vInst.x)
const GENTE = `
uniform float uQuien;
void surf(inout Surface s){
  vec3 a=texture(uMap,vUV).rgb; vec2 c=fract(vUV*vec2(4.,3.)); float x=abs(c.x-.5), L=lum(a); int k=int(uQuien+.5), o=int(vInst.x+.5); bool cab=vCol.r>.5; s.albedo=a; s.ao=1.; s.rough=.72; s.sheen=.12;
  bool piel=cab||(a.r>.10&&a.r>a.b*1.75&&a.r<a.g*4.5&&c.y>.5);
  if(k==0&&!cab&&o==0&&x<.172&&c.y<.79){ float f=clamp(L/.075,.55,1.5); float b=step(abs(vOP.y-1.12),.026)+step(abs(vOP.y-1.02),.026); s.albedo=mix(vec3(.62,.86,.02)*f,vec3(.62,.64,.66),b); s.emissive=vec3(.10,.15,.0)*f*(1.-b); s.rough=mix(.7,.3,b); }
  if(k==0&&o==1&&!piel) s.albedo=a*.35;
  if(k==0&&o==2&&!piel&&!cab) s.albedo=vec3(.055,.10,.20)*clamp(L/.012,.55,1.5);
  if(k==1&&o==1&&!cab&&!piel&&c.y<.45&&x>.2) s.albedo=vec3(.62)*clamp(L/.012,.6,1.25);
  if(k==2&&o==1&&!cab&&!piel) s.albedo=vec3(.045,.085,.19)*clamp(L/.02,.5,1.7);
  if(k==3&&!cab){
    bool torso=(x<.172&&c.y<.925)||(x<.25&&c.y>.27&&c.y<.63), pant=x>.212&&c.y<.215, media=x>.232&&c.y>.305&&c.y<.55; float t=clamp(texture(uNrm,vUV).g*1.6+.1,.6,1.25);
    if(o==1){ vec3 sk=vec3(.40,.155,.072)*(.9+.2*noise(vOP*9.)); if(torso||pant){ float h=smoothstep(.10,.0,abs(vOP.x))*smoothstep(.20,.0,abs(vOP.y-1.27))*step(0.,vOP.z); s.albedo=sk*(1.-.55*h*noise(vOP*420.)); vec2 q=vec2(abs(vOP.x)-.092,vOP.y-1.275); if(vOP.z>0.) s.albedo=mix(s.albedo,vec3(.17,.045,.03),smoothstep(.014,.010,length(q))); piel=true; }
      if(pant&&c.y<.15||(torso&&vOP.y<.985)){ s.albedo=vec3(.80,.06,.30)*t; piel=false; } if(media) s.albedo=mix(vec3(.75),vec3(.02,.06,.4),step(.5,fract(c.y*22.)))*t; }
    if(o==2){ if(torso) s.albedo=vec3(.72,.86,.03)*t; else if(pant||media) s.albedo=vec3(.012)*t; }
  }
  if(k==3&&o==3){ s.albedo=vec3(.62,.50,.34)*(.9+.15*noise(vOP*60.)); piel=false; }
  if(k==4&&!cab){ bool ropa=!piel;
    if(o==1&&ropa){ if((x<.2||c.y>.42)&&c.y<.92) s.albedo=mix(vec3(.72,.70,.66),vec3(.62,.015,.03),step(.5,fract(vOP.y*11.)))*clamp(L/.40,.6,1.2); }
    if(o==3){ if(vOP.y<.085){ s.albedo=vec3(.42,.20,.12); piel=true; } else if(ropa) s.albedo=vec3(.022,.026,.045)*clamp(L/.12,.6,1.4); } }
  if(k==4&&o==2){ float f=noise(vOP*150.)*.6+noise(vOP*420.)*.4; s.albedo=mix(vec3(.030,.014,.006),vec3(.10,.050,.022),f); s.rough=.95; s.sheen=.5; piel=false; s.normal=normalize(s.normal+.5*(vec3(noise(vOP*190.),noise(vOP*190.+7.),noise(vOP*190.+13.))-.5)); }
  if(k==4&&o==4&&!piel){ float r=smoothstep(.42,.5,abs(fract(atan(vOP.x,vOP.z+.02)*7.)-.5)); s.albedo=mix(vec3(.30,.47,.70),vec3(.80,.82,.86),r)*clamp(L/.40,.65,1.2); }
  if(piel){ s.sss=.5; s.rough=.5; s.sheen=0.; }
}`;
const COSAS = `void surf(inout Surface s){ float m=vCol.a; s.ao=1.; s.albedo=vCol.rgb; if(m>.9){ s.rough=.82; s.sheen=.25; } else if(m>.7){ s.rough=.22; s.clear=.9; s.sss=.25; } else if(m>.5){ s.rough=.32; s.metal=.85; } else { s.emissive=vCol.rgb*6.; } }`;

export async function buildGags(E, { F = null, larga = false, rnd = Math.random } = {}) {
  const [P, tc, tn] = await Promise.all([E.pack(URLS.pack), bmp(URLS.c), bmp(URLS.n)]), V = P.extras.clips, inv = {}; for (const b of ['Head', 'Pelvis', 'Spine2']) { const j = P.skel.index[b]; inv[b] = invert(m4(), P.skel.bind.subarray(j * 16, j * 16 + 16)); }
  const root = E.group(), g = E.group(); g.visible = false; root.add(g);
  const nrm = E.tex(tn, { srgb: false }), gente = E.mat({ name: 'espontáneo', map: E.tex(tc), normalMap: nrm, normalScale: 1, roughness: .7, uniforms: { uQuien: 0, uNrm: nrm }, surf: GENTE });
  const R = {}; let turno = 0; for (const [i, k] of Object.keys(REPARTO).entries()) { const c = E.crew(P, { meshes: [{ geo: k, mat: gente }], count: REPARTO[k] }); c.objs[0].u = { uQuien: i }; c.visible = false; c.usados = 0; g.add(c); R[k] = c; }
  const cosa = E.mat({ name: 'atrezo', surf: COSAS }), hechas = {}, props = [];
  /** Objeto del atrezo por nombre (se construye la primera vez) */
  const obj = (n, make = () => ({ geo: C[n](), mat: cosa })) => { if (!hechas[n]) { const o = E.obj({ cull: false, static: false, ...make() }); o.matrix = m4(); o.visible = false; g.add(o); props.push(o); hechas[n] = o; } return hechas[n]; };

  // ---- escenario del gag en marcha: centro, lado y utilidades; x va de izquierda a derecha si lado = 1 ----
  const T = { x: 0, z: 0, d: 1 }, X = (x) => T.x + T.d * x, Z = (z) => T.z + z, J = m4(), Q = m4();
  const pon = (k, i, x, z, yaw, clip, t, extra) => { const c = R[k]; c.usados |= 1 << i; c.set(i, { pos: [X(x), extra?.y || 0, Z(z)], yaw: T.d * yaw, clip, t, clip2: null, blend: 0, matrix: null, visible: true, scale: 1, ...extra }); };
  const mete = (o, m) => { if (m !== o.matrix) o.matrix.set(m); o.visible = true; o.dirty = true; return o; };
  const lleva = (k, i, hueso, n) => { R[k].joint(i, hueso, J); return mete(obj(n), mulM(Q, J, inv[hueso])); };          // cosa puesta en un hueso (modelada en la postura de reposo)
  const donde = (k, i, hueso) => { R[k].joint(i, hueso, J); return [J[12], J[13], J[14]]; };
  const coloca = (n, p, yaw = 0, pitch = 0, roll = 0, s = 1) => mete(obj(n), quatM(Q, qMul(qMul(qAxis([0, 1, 0], T.d * yaw), qAxis([1, 0, 0], pitch)), qAxis([0, 0, 1], T.d * roll)), p, s));
  /** Cuerpo volcado en bloque alrededor de un punto de su altura */
  const volcado = (x, y, z, yaw, tilt, piv = .9) => { const m = m4(), a = m4(), b = m4(); quatM(a, qMul(qAxis([0, 1, 0], T.d * yaw), qAxis([1, 0, 0], tilt)), [X(x), y, Z(z)]); b[13] = -piv; return mulM(m, a, b); };
  const pasos = (clip, dist) => dist / V[clip].v;                                  // para que los pies no patinen: el reloj del clip va con los metros
  const frena = (v, t, tau) => v * tau * (1 - Math.exp(-Math.max(0, t) / tau));     // metros que resbala desde que cae

  const pixel = () => ({ geo: card(1, 1), mat: E.mat({ name: 'mosaico', blend: 'alpha', side: 'double', unlit: true, cast: false, uniforms: { uT: 0 }, surf: `void surf(inout Surface s){ vec2 n=vec2(8.,5.),i=floor(vUV*n); float h=hash21(i+floor(uT*9.)*3.),w=hash21(i*1.7+floor(uT*9.)); vec3 c=mix(vec3(.55,.24,.13),vec3(.85,.10,.33),step(.5,h)); c=mix(c,vec3(.86,.48,.33),step(.72,w)); s.albedo=c*(.55+.5*w)*.55; s.alpha=.97; }` }), order: 3 });
  const cebra = () => ({ geo: plane(14, 4.2), mat: E.mat({ name: 'paso de cebra', blend: 'alpha', cast: false, roughness: .85, surf: `void surf(inout Surface s){ float b=step(fract(vUV.x*11.+.25),.5); float d=fbm(vWP.xz*2.3)*.7+noise(vWP.xz*60.)*.5; s.albedo=vec3(.72); s.alpha=b*smoothstep(.12,.5,d)*.93; }` }), order: 1 });
  const cartel = () => { const k = document.createElement('canvas'); k.width = 512; k.height = 400; const c = k.getContext('2d'); c.fillStyle = '#c29a63'; c.fillRect(0, 0, 512, 400); c.fillStyle = 'rgba(90,55,20,.16)'; for (let i = 0; i < 50; i++) c.fillRect(0, i * 8, 512, 2); c.fillStyle = '#1b120b'; c.textAlign = 'center'; c.font = '900 92px system-ui, sans-serif'; ['¿HABÍAS', 'VISTO', 'AL OSO?'].forEach((s, i) => c.fillText(s, 256, 118 + i * 104, 480)); return { geo: transform(card(.66, .52), trs(m4(), [0, 1.14, .255], [0, 0, 0], 1)), mat: E.mat({ name: 'cartel', map: E.tex(k, { wrap: 'clamp' }), roughness: .85, side: 'double' }) }; };
  const siega = () => ({ geo: plane(1, 1), mat: E.mat({ name: 'franja segada', blend: 'alpha', cast: false, roughness: .9, uniforms: { uL: 1 }, surf: `void surf(inout Surface s){ float n=noise(vWP.xz*vec2(5.,70.)); s.albedo=mix(vec3(.075,.17,.028),vec3(.12,.24,.045),n); s.alpha=.62*smoothstep(0.,.05,vUV.y)*smoothstep(1.,.95,vUV.y)*(.75+.35*n); }` }), order: 1 });
  const brizna = () => ({ geo: C.briznas(), mat: E.mat({ name: 'briznas al vuelo', side: 'double', cast: false, roughness: .8, uniforms: { uE: [0, 0, 1, 0] }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float T=1.15,a=fract(uE.w/T+uv.x),e=a*T,b=uv.x*40.,g=uv.y*6.283; vec2 c=mat2(cos(g+e*9.),-sin(g+e*9.),sin(g+e*9.),cos(g+e*9.))*P.xy; vec3 v=vec3((fract(b)-.5)*2.2-uE.z*.6,1.6+2.4*fract(b*1.7),2.2+4.2*fract(b*2.3)); P=vec3(uE.x-uE.z*uE.y*e,.16,.45)+v*e*vec3(1.,1.,exp(-e*.7))-vec3(0.,4.6*e*e,0.)+vec3(c.x*cos(g),c.y,c.x*sin(g)); P.y=max(P.y,.012); }`, surf: 'void surf(inout Surface s){ s.albedo=mix(vec3(.05,.15,.015),vec3(.13,.28,.03),vUV.y); s.sss=.3; }' }) });
  const ganso = () => ({ geo: C.oca(), mat: E.mat({ name: 'oca', side: 'double', roughness: .7, uniforms: { uG: [0, 0, 0] }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ if(uv.x!=0.){ float r=max(0.,abs(P.x)-.10),a=uG.x*(.5+r); P.x=sign(P.x)*(.10+r*cos(a)*mix(.22,1.,uG.z)); P.y+=r*sin(a); P.z-=r*(1.-uG.z)*.7; } if(uv.y!=0.){ float k=.32-P.y; P.z+=k*.55*sin(uG.y+uv.y*1.5708); P.y+=max(0.,cos(uG.y+uv.y*1.5708))*.07*step(P.y,.12); } }`, surf: COSAS.replace('s.ao=1.;', 's.ao=1.; if(vUV.x!=0.) s.normal=normalize(vec3(0.,.55,.8));') }) });
  /** El de rayas: está en todos los gags, junto a las vallas del fondo; encontrarlo es cosa del que mira */
  const rayas = (u, h) => { const sem = Math.abs(Math.sin(h.a * 12.9898 + 4.1) * 43758.5) % 1, x = lerp(-11, 11, sem); R.fan.usados |= 2; R.fan.set(1, { pos: [T.x * .4 + x, 0, -33.4], yaw: 0, clip: sem > .5 ? 'saluda' : 'mira', t: u, blend: 0, matrix: null, visible: true, scale: 1, data: [1, 0, 0, 0] }); lleva('fan', 1, 'Head', 'gorroWally'); };

  // ---- los gags ----
  const G = {
    // corre, resbalan los dos de seguridad y él termina bailando
    flotador: { corto: 5.2, final: 1, z: -8, sfx: [[1.2, 'publico_uh', .7], [6, 'silbato_seguridad', .5], [8.05, 'tropezon', .7], [8.7, 'chapoteo', .8], [9.0, 'publico_gol', .5]],
      titular: 'Un aficionado confunde el estadio con la piscina municipal',
      paso(u) {
        const v = 5.7, giro = 5.2, B = u > giro, fin = smooth(8.7, 9.3, u), x = B ? 17.5 - v * (Math.min(u, 9) - giro) - .5 * Math.min(1, Math.max(0, u - 8.6)) : -15 + 6.1 * u, z = B ? .35 * Math.sin(u * 1.3) : -1.4, s = B ? -1 : 1, d = Math.abs(x);
        pon('sport', 0, x, z, B ? lerp(-DER, 0, fin) : DER, 'flota', pasos('flota', d * .8), { data: [1, 0, 0, 0], clip2: 'baila', t2: u, blend: fin });
        const c = donde('sport', 0, 'Pelvis'), y = B ? lerp(-DER, 0, fin) : DER; c[1] += .10; coloca('flotador', c, y, Math.sin(u * 17) * .07, Math.sin(u * 8.5) * .10); lleva('sport', 0, 'Head', 'gafasNadar');
        const m = hechas.mosaico || obj('mosaico', pixel), e = E.cam.pos, a = Math.atan2(e[0] - c[0], e[2] - c[2]); m.mat.u.uT = u; mete(m, trs(Q, [c[0] + Math.sin(a) * .56, c[1] - .24, c[2] + Math.cos(a) * .56], [0, a, 0], [.62, .38, 1]));
        for (const [j, det, cae] of [[0, 2.3, 8.05], [1, 4.0, 8.62]]) { const k = B && u > cae, x0 = B ? 17.5 - v * ((k ? cae : u) - giro) + det : x - det - .6, xs = k ? x0 - frena(v, u - cae, .40) : x0; pon('segur', j, xs, z + (j ? .55 : -.35), s * DER, k ? 'patina' : j ? 'corre' : 'vuela', k ? u - cae : pasos(j ? 'corre' : 'vuela', Math.abs(xs)), { data: [0, 0, 0, 0] }); }
      },
      cam: (u) => { const x = 17.5 - 5.7 * (Math.min(u, 9) - 5.2); return { pos: [lerp(1.8, -2.6, smooth(7.4, 9.4, u)), 1.15, 8.2], target: [x + lerp(1.1, .9, smooth(8.8, 9.6, u)), .98, 0], fov: lerp(33, 27, smooth(8.7, 9.8, u)) }; } },

    // dos de la mudanza cruzan con el sofá y el entendido encima; el de delante va de espaldas y tropieza, y el entendido sale volando… y se une al partido
    sofa: { corto: 5.4, final: 1, z: -7.5, sfx: [[8.1, 'tropezon', .9], [8.15, 'publico_ooh', .8], [9.2, 'publico_risa', .5]],
      titular: 'El que más sabe de fútbol ha bajado del sofá. Con sofá.',
      paso(u) {
        const v = 2.9, cae = 8.1, B = u > 5, k = u > cae, w = u - cae, s = B ? 1 : -1, x = B ? -9.6 + v * (Math.min(u, cae) - 5) : 8.5 - v * u, xs = k ? x + frena(v, w, .22) : x, bote = .02 * Math.sin(u * 13);
        const hd = k ? lerp(.80, .13, smooth(.10, .34, w)) : .80 + bote, ht = k ? lerp(.80, .13, smooth(.42, .72, w)) : .80 - bote, roll = s * Math.atan2(hd - ht, 2.1), y = (hd + ht) / 2, ad = pasos('carga', Math.abs(xs)), L = V.carga.dur * 40;
        coloca('sofa', [X(xs), y, Z(0)], 0, 0, roll);
        pon('segur', 0, x + s * 1.42 + (k ? .25 * smooth(0, .5, w) : 0), 0, -s * DER, k ? 'patina' : 'carga', k ? w : L - ad, { data: [2, 0, 0, 0] });
        pon('segur', 1, x - s * 1.42 + (k ? frena(v, w, .2) : 0), 0, s * DER, 'carga', ad, { data: [2, 0, 0, 0], clip2: 'risa', t2: Math.max(0, w), blend: smooth(.7, 1.1, w) });
        const t0 = .30, tv = w - t0, vuelo = .82, asiento = y + .47;                       // la pelvis de las posturas sentadas está a .59
        if (tv < 0) { pon('fan', 0, xs, .02, 0, 'patria', u, { y: asiento - .59, data: [4, 0, 0, 0] }); coloca('pizza', [X(xs) + T.d * s * -.36, asiento - .02, Z(.12)], .3, 0, roll); }
        else {
          const f = Math.min(1, tv / vuelo), px = x + frena(v, t0, .22) + s * (3.4 * Math.min(tv, vuelo) + 5.6 * Math.max(0, tv - vuelo)), alto = .55 + 3.6 * tv - 4.9 * tv * tv, py = tv < vuelo ? Math.max(0, alto) : 0;
          pon('fan', 0, px, .1, s * DER, tv < vuelo ? 'patria' : 'huye', tv < vuelo ? u : pasos('huye', (tv - vuelo) * 5.6), { data: [4, 0, 0, 0], clip2: 'huye', t2: .2, blend: tv < vuelo ? smooth(0, .4, tv) : 0, matrix: volcado(px, py + .95, .1, lerp(0, s * DER, smooth(0, .3, tv)), TAU * smooth(.02, .98, f), .95) });
          const c = Math.min(tv, 1.05); coloca('pizza', [X(x + s * (.5 + 2.1 * c)), Math.max(.03, .75 + 4.4 * c - 4.9 * c * c), Z(.5 + .5 * c)], 2 * c, tv < 1.05 ? 7 * c : 0, 0);
        }
      },
      cam: (u) => { const k = smooth(8.4, 9.9, u); return { pos: [lerp(-2.6, .6, k), 1.25, 7.2], target: [lerp(-9.6 + 2.9 * (Math.min(u, 8.4) - 5), 5.2, smooth(8.2, 10.1, u)), lerp(1.05, 1.25, k), 0], fov: 37 }; } },

    // un pato hinchable de cuatro metros suelto con el viento: arrolla a uno, da la última vuelta y se queda mirando, tan tranquilo
    pato: { corto: 5.6, final: 1, z: -11, sfx: [[6.4, 'pato', .6], [7.95, 'publico_ooh', .8], [8.0, 'tropezon', .8], [9.15, 'balon', .6], [9.4, 'pato', .9]],
      titular: 'Un pato de cuatro metros busca a su dueño. Se ruega que no corra.',
      paso(u) {
        const B = u > 5, v = 5.2, para = 9.1, q = Math.min(u, para), x = B ? 18 - v * (q - 5) + (u > 8.5 ? .5 * v * (q - 8.5) ** 2 * .8 : 0) : -19 + 6.6 * u, s = B ? -1 : 1, fin = B ? smooth(8.7, 9.3, u) : 0, xf = 18 - v * (para - 5) + .5 * v * .36 * .8, an = B ? (x - xf) / 1.62 : x / 1.62, [, hy, hz] = C.PATO.cabeza;
        const salto = B && u > 8.95 ? .28 * Math.abs(Math.sin((u - 8.95) * 6)) * Math.exp(-(u - 8.95) * 3) : Math.abs(Math.sin((u - 8.95) * 2.35)) ** .8 * .75, gel = B && u > 8.95 ? .10 * Math.sin((u - 8.95) * 16) * Math.exp(-(u - 8.95) * 3.2) : 0;
        const apoyo = Math.max(1.32, C.PATO.rc - (hy * Math.cos(an) - hz * Math.sin(-an))), yaw = lerp(s * DER, s * .35, fin);
        const p = [X(x), apoyo * (1 - gel) + salto, Z(Math.sin(u * .9) * .8)]; mete(obj('pato'), trs(Q, p, [0, T.d * yaw, 0], [1 + gel * .5, 1 - gel, 1 + gel * .5])); if (Math.abs(an) > .001) mulM(hechas.pato.matrix, Q, quatM(J, qAxis([1, 0, 0], s * (B ? -an : an))));
        const cae = 7.95; for (const [j, det] of [[0, 3.0], [1, 4.3], [2, 5.4]]) { const c = B && j === 0 && u > cae, xl = B ? 18 - v * (u - 5) : x, xa = xl + s * det * (B && j ? 1 + .12 * Math.max(0, u - 7.6) : 1), x0 = 18 - v * (cae - 5) - det, chafado = c ? smooth(.30, .42, u - cae - .05) : 0, xs = c ? x0 - frena(v, u - cae, .22) : xa;
          pon('segur', j, xs, (j - 1) * .9, s * DER, c ? 'arrastra' : 'huye', c ? u : pasos('huye', Math.abs(xs)) + j * .2, { data: [0, 0, 0, 0], ...(c ? { scale: [1 + .35 * chafado, lerp(1, .38, chafado), 1 + .12 * chafado] } : null) }); }
      },
      cam: (u) => ({ pos: [lerp(-4.5, -5.4, smooth(7.6, 10, u)), .7, 10.5], target: [lerp(18 - 5.2 * (Math.min(u, 9) - 5) - 1.6, -1.9, smooth(8.4, 9.3, u)), 1.75, 0], fov: lerp(42, 38, smooth(8.8, 10, u)) }) },
    // cuatro cruzan en fila un paso de cebra que nadie había pintado: blanco, negro, descalzo y con el paso cambiado, vaquero. No se mira a otro lado
    abbey: { corto: 4, final: 1, fijo: 1, z: -5, sfx: [[8.2, 'palmas', .4], [9.05, 'flashes', .5]], titular: 'Prohibido cruzar el campo. Menos por aquí.',
      paso(u) {
        const v = 1.25, q = Math.min(u, 9.05) + Math.max(0, u - 9.8), x = -11.3 + v * q + .02, fila = [['jardin', 0, -1.95, 0, 1], ['fan', 0, -.68, .5, 3], ['segur', 0, .62, 0, 1], ['medico', 0, 1.92, 0, 1]], paso = V.anda.dur;
        obj('cebra', cebra); coloca('cebra', [X(0), .014, Z(0)]); for (const [k, i, dx, fase, o] of fila) pon(k, i, x + dx, 0, DER, 'anda', (q - 9.05) * v / V.anda.v + paso * (ZANCADA + fase) + paso * 20, { data: [o, 0, 0, 0] });
      },
      cam: (u) => ({ pos: [.1, 1.45, lerp(7.2, 6.6, smooth(7.6, 9.2, u))], target: [.05, .92, 0], fov: 33 }) },

    // hay un oso haciendo el paso lunar y casi nadie lo ve
    oso: { corto: 4.4, final: 1, z: -7, sfx: [[8.7, 'publico_ooh', .5], [9.2, 'publico_risa', .5]], titular: 'Cuente los pases. ¿Ha visto algo raro?',
      paso(u) {
        const v = 1.15, q = Math.min(u, 8.45), x = 9.6 - v * q, g = smooth(8.35, 8.75, u), y = lerp(DER, 0, g); pon('fan', 0, x, 0, y, 'anda', u * 1.15, { data: [2, 0, 0, 0], clip2: 'idle', t2: u, blend: g });
        lleva('fan', 0, 'Head', 'oso'); obj('cartel', cartel); lleva('fan', 0, 'Spine2', 'cartel');
      },
      cam: (u) => { const x = 9.6 - 1.15 * Math.min(u, 8.45); return { pos: [x * .5 - .6, 1.35, lerp(6.2, 4.9, smooth(8.5, 9.6, u))], target: [x - .1 * (1 - smooth(8.3, 8.8, u)), 1.12, 0], fov: lerp(36, 32, smooth(8.6, 9.8, u)) }; } },

    // el jardinero tiene tajo y no piensa parar por un himno; eso sí, lo siega con respeto
    cesped: { corto: 5.4, final: 1, z: -7.5, sfx: [[0, 'zumbido', .5], [2, 'zumbido', .5], [4, 'zumbido', .5], [6, 'zumbido', .6], [8, 'zumbido', .8], [9, 'publico_risa', .4]], titular: 'El césped no se corta solo',
      paso(u) {
        const v = 2.3, B = u > 5, x = B ? -9.6 + v * (u - 5) : 9 - v * u, s = B ? 1 : -1, x0 = B ? -22 : 22, z = B ? 1.5 : 0, tr = .012 * Math.sin(u * 41), y = .13 + tr; coloca('cortacesped', [X(x), tr * .5, Z(z)], s * DER, 0, .012 * Math.sin(u * 33));
        pon('jardin', 0, x - s * .42, z, s * DER, 'volante', u * .5, { y, clip2: 'patria', t2: u, blend: smooth(6.6, 7.4, u), data: [0, 0, 0, 0] });
        { const h = smooth(6.6, 7.4, u); if (h < .45) lleva('jardin', 0, 'Head', 'sombreroPaja'); else { R.jardin.joint(0, 'R Hand', J); const o = obj('sombreroPaja'), S = T.d * s; mete(o, mulM(m4(), trs(m4(), [J[12] + S * .11, J[13] - .02, J[14]], [0, S * DER, 0], 1), trs(m4(), [0, 0, -1.70], [DER, 0, 0], 1))); } }
        for (const [n, a, b, zz] of [['siega', x0, x, z], ...(B ? [['siega2', 22, -22, 0]] : [])]) mete(obj(n, siega), trs(Q, [X((a + b) / 2), .011, Z(zz)], [0, 0, 0], [Math.abs(b - a), 1, 1.02]));
        const g = mete(obj('briznas', brizna), trs(Q, [T.x, 0, Z(z)], [0, 0, 0], 1)); g.mat.u.uE = [T.d * x, v, T.d * s, u];
      },
      cam: (u) => { const x = -9.6 + 2.3 * (u - 5); return { pos: [lerp(-1.6, 1.9, smooth(7.4, 10, u)), lerp(.62, .95, smooth(8, 10, u)), 5.6], target: [x + .15, .95, 1.5], fov: 38 }; } },

    // la mascota, una croqueta, hace lo que hacen las croquetas
    croqueta: { corto: 5.2, final: 1, z: -7, sfx: [[6, 'silbato_seguridad', .4], [8.2, 'publico_uh', .8], [8.45, 'tropezon', .7], [9.2, 'palmas', .6]], titular: 'La croqueta hace la croqueta',
      paso(u) {
        const B = u > 5, x = B ? -4.2 : -14 + 3.5 * u, cae = 7.95, w = u - cae;
        const tumba = (px, y, z, a, r) => { const m = m4(), k = m4(), t = m4(); quatM(k, qMul(qAxis([0, 0, 1], T.d * a), qAxis([0, 1, 0], T.d * r)), [X(px), y, Z(z)]); t[13] = -(y > .3 && r ? 1.44 : 0); return mulM(m, k, t); }, rod = Math.max(0, w - .5), dz = Math.min(5.28, 1.9 * rod + .9 * rod * rod);
        if (w < .5) pon('sport', 0, x, 0, B ? 0 : DER, B ? 'baila' : 'tonto', B ? u : pasos('tonto', 3.5 * u), { data: [3, 0, 0, 0], ...(w > 0 ? { clip2: 'idle', t2: 1, blend: smooth(0, .15, w), matrix: tumba(x, .42 * (w / .5) ** 2, 0, -DER * (w / .5) ** 2, 0) } : null) });
        else pon('sport', 0, x, 0, 0, 'idle', 1, { data: [3, 0, 0, 0], matrix: tumba(x + 1.44, .42 + .03 * Math.abs(Math.sin(dz * 3.7)), dz, -DER, dz / .42 + 1e-4) });
        lleva('sport', 0, 'Spine2', 'croqueta');
        if (!B) { for (const [j, det] of [[0, 1.6], [1, 2.9]]) pon('segur', j, x - 4 - det, j * .8 - .5, DER, 'corre', pasos('corre', Math.abs(x - 4 - det)), { data: [0, 0, 0, 0] }); }
        else for (const [j, det, y0] of [[0, 0, 7.4], [1, -1.1, 7.7]]) { const q = Math.max(0, u - y0) * 4, L = 4.6, g = smooth(L - .9, L + .2, q), avz = Math.max(0, q - L) * .62; if (q > 0) pon('segur', j, x + 1.0 + det - L + Math.min(q, L), -1.3 - j * .5 + avz, lerp(DER, 0, g), 'corre', pasos('corre', q), { data: [0, 0, 0, 0] }); }
      },
      cam: (u) => { const r = Math.max(0, u - 8.45), d = 1.9 * r + .9 * r * r; return { pos: [-3.0, lerp(1.25, .62, smooth(8.2, 9, u)), 7.4], target: [lerp(-4.0, -3.2, smooth(8, 8.6, u)), lerp(1.15, .7, smooth(8, 8.6, u)), Math.min(4, d * .8)], fov: 36 }; } },

    // una oca persigue al árbitro. Él hace lo que sabe: sacarle la roja. Ella recurre
    oca: { corto: 5.4, final: 1, z: -7.5, sfx: [[1.5, 'bocina', .3], [8.35, 'silbato', .8], [9.15, 'pato', .9], [9.4, 'pato', .9], [9.3, 'publico_risa', .6]], titular: 'Roja directa a una oca. La oca va a recurrir.',
      paso(u) {
        const v = 5, B = u > 5, p0 = 8.0, p1 = 9.35, s = B ? -1 : 1, freno = (t) => (t < p0 ? v * (t - 5) : v * (p0 - 5) + v * .16 * (1 - Math.exp(-(t - p0) / .16))) + Math.max(0, t - p1) * 5.6, x = B ? 15 - freno(u) : -15 + v * u, g = B ? smooth(8.05, 8.35, u) * (1 - smooth(9.3, 9.5, u)) : 0;
        const y = B ? lerp(-DER, DER * .82, g) : DER; pon('sport', 0, x, 0, y, 'huye', pasos('huye', B ? freno(u) * 1.0 : v * u), { data: [2, 0, 0, 0], clip2: 'selfi', t2: 1 + u * .2, blend: g });
        if (g > .4) { const m = lleva('sport', 0, 'Head', 'tarjeta'); R.sport.joint(0, 'R Hand', J); mulM(Q, J, trs(m4(), [.13, .02, .03], [0, 0, DER], 1)); m.matrix.set(Q); m.dirty = true; }
        const det = B ? lerp(1.5, 1.25, smooth(8.2, 8.6, u)) : 1.9, xo = B && u > p0 ? 15 - freno(p0) + v * 0 + det + .25 - (u > 9.2 ? 4.8 * (u - 9.2) : 0) - .55 * smooth(8, 8.4, u) : x - s * det, quieta = B ? smooth(8.0, 8.3, u) * (1 - smooth(9.15, 9.25, u)) : 0;
        const o = mete(obj('ganso', ganso), trs(Q, [X(xo), .10 * Math.abs(Math.sin(u * 14)) * (1 - quieta), Z(.05)], [0, T.d * s * DER, 0], 1.45)); o.mat.u.uG = [.25 + .85 * Math.sin(u * lerp(26, 15, quieta)), u * 24 * (1 - quieta), 1];
      },
      cam: (u) => { const x = u < 8 ? 15 - 5 * (u - 5) : lerp(0, -1.2, smooth(9.3, 10, u)); return { pos: [lerp(1.8, .2, smooth(7.6, 9, u)), 1.0, lerp(6.6, 5.4, smooth(8, 9, u))], target: [x - .25, lerp(1.0, .98, smooth(8, 8.6, u)), 0], fov: 36 }; } },

    // aterriza en el estadio que no era y el viento se lo lleva
    parapente: { corto: 5, final: 1, z: -10, sfx: [[.5, 'viento', .6], [6, 'viento', .7], [8.3, 'balon', .5], [8.7, 'publico_ooh', .8], [8.85, 'tropezon', .8]], titular: '«Perdonen, ¿esto es Benidorm?»',
      paso(u) {
        const B = u > 5.2, toca = 8.25, w = u - toca, x = B ? -13 + 4.1 * (Math.min(u, toca) - 5.2) : -17 + 5 * u, y = B ? 9 * (1 - (Math.min(u, toca) - 5.2) / (toca - 5.2)) ** 1.35 : 10.5 - .55 * u, ba = .10 * Math.sin(u * 1.9), rumbo = lerp(.75, DER, smooth(7.6, 8.5, u));
        if (w < 0) { pon('fan', 0, x, 0, rumbo, 'cuelga', u, { data: [0, 0, 0, 0], y, matrix: volcado(x, y + .95, 0, rumbo, -.10 + ba * .5, .95) }); coloca('parapente', [X(x), y + .95, Z(0)], rumbo, -.12 + ba * .5, ba); return; }
        const cor = .55, k = smooth(.15, .7, w), d = 4.1 * Math.min(w, cor) + Math.max(0, w - cor) * 1.2 + 2.2 * Math.max(0, w - cor) ** 2, sue = smooth(cor, cor + .22, w), xx = x + d;
        pon('fan', 0, xx, 0, rumbo, w < cor + .12 ? 'corre' : 'arrastra', w < cor + .12 ? pasos('corre', d) * 1.3 : u, { data: [0, 0, 0, 0], ...(w < cor + .12 ? { matrix: volcado(xx, .9 - .35 * sue, 0, rumbo, .9 * sue, .9) } : { y: .02 * Math.abs(Math.sin(u * 19)) }) });
        coloca('parapente', [X(xx), lerp(.95, .30, sue), Z(0)], rumbo + .06 * Math.sin(u * 5), lerp(-.12, 1.22, k), .10 * Math.sin(u * 6.5));
      },
      cam: (u) => { const x = u < 8.25 ? -13 + 4.1 * (u - 5.2) : -.5 + 2.6 * (u - 8.25), y = 9 * Math.max(0, 1 - (u - 5.2) / 3.05) ** 1.35; return { pos: [lerp(-1.5, 2.6, smooth(8.2, 10, u)), 1.2, 11.5], target: [x + lerp(.4, 1.8, smooth(8.3, 9, u)), lerp(y + 3.4, 1.8, smooth(8.2, 8.8, u)), 0], fov: lerp(56, 42, smooth(8.2, 9, u)) }; } },

    // el de rayas se cuela a hacerse la foto con las estrellas; la seguridad llega a tiempo… de salir en ella
    selfi: { corto: 5, final: 0, z: 5.1, sfx: [[8.1, 'flashes', .5], [8.3, 'silbato_seguridad', .4], [9.35, 'flashes', .8], [9.45, 'publico_risa', .4]], titular: 'Ya sabemos dónde estaba',
      paso(u) {
        const x = u < 6.4 ? -7.4 + 1.12 * Math.min(u, 6.4) : -.24, g = smooth(6.6, 7.1, u); pon('fan', 0, x, 0, lerp(DER, Math.PI, g), 'chulo', pasos('chulo', x + 8), { data: [1, 0, 0, 0], clip2: 'selfi', t2: 1.2 + .3 * Math.sin(u), blend: g }); lleva('fan', 0, 'Head', 'gorroWally');
        R.fan.joint(0, 'R Hand', J); const m = obj('movil'); mete(m, trs(Q, [J[12] + J[0] * .10, J[13] + J[1] * .10 + .05, J[14] + J[2] * .10], [-.2, Math.PI, .08], 1.1)); m.visible = g > .3;
        for (const [j, det, y0] of [[0, .78, 8.05], [1, -.86, 8.35]]) { const s = det > 0 ? -1 : 1, q = Math.min(u, y0 + .75), xs = det - s * 4.2 * (y0 + .75 - q), k = smooth(y0 + .62, y0 + .95, u); if (u > y0 - 1.4) pon('segur', j, xs, .30, lerp(s * DER, Math.PI + det * .25, k), 'corre', pasos('corre', Math.abs(xs)), { data: [0, 0, 0, 0], clip2: j ? 'selfi' : 'viva', t2: u, blend: k }); }
      }, solo: 1,
      cam: (u) => ({ pos: [lerp(.5, .1, smooth(7.6, 9.5, u)), 1.62, lerp(-2.3, -2.9, smooth(8, 9.2, u))], target: [-.05, 1.36, 1.2], fov: 38 }) },
  };

  // ---- programación: un gag por hueco. Los himnos duran 10, 6,7 o 5 s según las selecciones que haya: el gag se cuadra por el final, que es cuando sale en pantalla ----
  const ids = Object.keys(G), agenda = [], sfx = []; let ult = '';
  const suena = (h) => { for (const [u, name, gain, pan = 0] of G[h.id].sfx || []) { const t = h.a + u; if (t >= h.i && t < h.b) sfx.push({ t, name, gain, pan: pan * h.d }); } if (h.kind === 'himno') sfx.push({ t: h.b - 2.4, name: 'g_' + h.id, gain: 1 }); sfx.sort((p, r) => p.t - r.t); };
  const elige = (kind) => { const vale = ids.filter((k) => k !== ult && (kind === 'himno' || G[k].final)), nuevos = vale.filter((k) => !agenda.some((h) => h.id === k)), L = nuevos.length ? nuevos : vale; return (ult = L[Math.floor(rnd() * L.length) % L.length] || ids[0]); };
  function plan(f, larga2 = larga) {
    agenda.length = sfx.length = 0; larga = larga2; const centro = (team) => { const L = (f?.slots || []).filter((s) => s.team === team); return L.length ? clamp((L[0].x + L[L.length - 1].x) / 2, -12, 12) : 0; };
    for (const h of f?.huecos || []) { const id = elige(h.kind); agenda.push({ id, a: h.kind === 'final' ? h.a - G[id].corto : h.b - 10, i: h.a, b: h.b, x: h.kind === 'final' ? 0 : centro(h.team), d: rnd() < .5 ? -1 : 1, kind: h.kind }); }
    agenda.forEach(suena); ensaya(); return agenda;
  }
  const activo = (t) => agenda.findLast((h) => t >= h.i && t < h.b), pos = (h) => { T.x = h.x; T.d = G[h.id].fijo ? 1 : h.d; T.z = G[h.id].z; };

  /** Un pase en vacío de lo programado: así su atrezo existe ya cuando el motor compila los shaders y no hay tirones en mitad de un himno */
  function ensaya() { const n = props.length; for (const h of agenda) { pos(h); G[h.id].paso(8.7, h.a + 8.7); if (!G[h.id].solo) rayas(8.7, h); } for (const o of props) o.visible = false; for (const k in R) R[k].visible = false; g.visible = false; if (n && props.length > n) E.compile?.(g); }

  function update(t) {
    const h = activo(t); if (!h) { g.visible = false; return; }
    g.visible = true; pos(h); for (const k in R) R[k].usados = 0; for (const o of props) o.visible = false;
    G[h.id].paso(t - h.a, t); if (!G[h.id].solo) rayas(t - h.a, h);
    for (const k in R) { const c = R[k]; c.visible = c.usados > 0; if (!c.visible) continue; for (let i = 0; i < c.count; i++) if (!(c.usados >> i & 1)) c.set(i, { visible: false }); c.flush(); }
  }
  /** Plano de la realización para el gag en marcha (o null) */
  function cam(t) {
    const h = activo(t); if (!h || !G[h.id].cam) return null; pos(h); const c = G[h.id].cam(t - h.a), w = (s) => wobble(t * 1.1, s) * .035;
    const p = [X(c.pos[0]) + w(1), c.pos[1] + w(2), Z(c.pos[2])], o = [X(c.target[0]) + w(3), c.target[1] + w(4), Z(c.target[2])]; return { pos: p, target: o, fov: c.fov, focus: Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]), aperture: .008, gag: h.id };
  }
  /** Lanza un gag a mano (para pruebas o teclas) */
  function trigger(id, t0, { x = 0, d = 1, dur = 10, desde = 0 } = {}) { const h = { id, a: t0 - desde, i: t0, b: t0 + dur - desde, x, d, kind: 'libre' }; agenda.push(h); suena(h); return h; }
  plan(F);
  /** Rótulo de última hora para el gag en marcha */
  const titular = (t) => { const h = activo(t); return h ? G[h.id].titular : null; };
  /** Para otras escenas: un fotograma con todo el reparto y el atrezo a su disposición, en coordenadas del campo. fn({ pon, lleva, coloca, donde, mete, obj, volcado, hacer }) */
  const hacer = { ganso, cartel };
  function libre(fn) {
    g.visible = true; T.x = T.z = 0; T.d = 1; for (const k in R) R[k].usados = 0; for (const o of props) o.visible = false;
    fn({ pon, lleva, coloca, donde, mete, obj, volcado, hacer });
    for (const k in R) { const c = R[k]; c.visible = c.usados > 0; if (!c.visible) continue; for (let i = 0; i < c.count; i++) if (!(c.usados >> i & 1)) c.set(i, { visible: false }); c.flush(); }
  }
  return { root, update, cam, titular, plan, trigger, sfx, ids, agenda, libre };
}
export default buildGags;
