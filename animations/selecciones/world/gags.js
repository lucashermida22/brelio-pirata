// Espontáneos: lo que pasa por detrás mientras la tele enfoca a los que cantan. Un gag por hueco de la formación, nunca dos iguales seguidos.
// buildGags(E, { F, larga, rnd }) → { root, update(t), cam(t), titular(t), plan(F, larga), sfx, ids, trigger(id, t0) }   (qué hay y por qué: SECRETOS.md, fuera del repositorio)
// Cada gag es una función del segundo u de su hueco (0–10): de 0 a 5 cruza el fondo, y de 7,6 a 10 pasa lo gordo, que es cuando lo pincha la realización.
import { clamp, lerp, smooth, hex, m4, trs, mulM, invert, qAxis, qMul, quatM, wobble } from '../engine/math.js';
import { plane, card } from '../engine/shapes.js';
import * as C from './gags-cosas.js';

const URLS = { pack: new URL('../assets/gags.pack', import.meta.url).href, c: new URL('../assets/gags-c.webp', import.meta.url).href, n: new URL('../assets/gags-n.webp', import.meta.url).href };
const bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const TAU = Math.PI * 2, DER = Math.PI / 2, REPARTO = { segur: 4, medico: 2, jardin: 1, sport: 1, fan: 2 };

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
  if(k==4&&!cab){ bool ropa=!piel;
    if(o==1&&ropa){ if((x<.2||c.y>.42)&&c.y<.92) s.albedo=mix(vec3(.72,.70,.66),vec3(.62,.015,.03),step(.5,fract(vOP.y*11.)))*clamp(L/.40,.6,1.2); }
    if(o==3&&ropa) s.albedo=vec3(.018,.02,.028)*clamp(L/.12,.6,1.4); }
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
  const cartel = () => { const k = document.createElement('canvas'); k.width = 512; k.height = 320; const c = k.getContext('2d'); c.fillStyle = '#b98a55'; c.fillRect(0, 0, 512, 320); c.fillStyle = 'rgba(90,55,20,.18)'; for (let i = 0; i < 40; i++) c.fillRect(0, i * 8, 512, 2); c.fillStyle = '#1b120b'; c.textAlign = 'center'; c.font = '900 62px system-ui, sans-serif'; ['¿CUÁNTOS', 'PASES HAS', 'CONTADO?'].forEach((s, i) => c.fillText(s, 256, 96 + i * 78)); return { geo: card(.56, .35), mat: E.mat({ name: 'cartel', map: E.tex(k, { wrap: 'clamp' }), roughness: .85, side: 'double' }) }; };

  // ---- los gags ----
  const G = {
    // corre, resbalan los dos de seguridad y él termina bailando
    flotador: { corto: 5.2, final: 1, z: -8, sfx: [[1.2, 'publico_uh', .7], [8.67, 'balon', .5], [9.0, 'publico_gol', .5]],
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
    sofa: { corto: 5.4, final: 1, z: -7.5, sfx: [[8.1, 'publico_uh', .8], [8.35, 'balon', .7], [9.0, 'publico_gol', .5]],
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
    pato: { corto: 5.6, final: 1, z: -11, sfx: [[1, 'viento', .5], [7.95, 'publico_uh', .8], [8.0, 'balon', .8], [9.15, 'balon', .6]],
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
  };

  // ---- programación: un gag por hueco. Los himnos duran 10, 6,7 o 5 s según las selecciones que haya: el gag se cuadra por el final, que es cuando sale en pantalla ----
  const ids = Object.keys(G), agenda = [], sfx = []; let ult = '';
  const suena = (h) => { for (const [u, name, gain, pan = 0] of G[h.id].sfx || []) { const t = h.a + u; if (t >= h.i && t < h.b) sfx.push({ t, name, gain, pan: pan * h.d }); } sfx.sort((p, r) => p.t - r.t); };
  const elige = (kind) => { const vale = ids.filter((k) => k !== ult && (kind === 'himno' || G[k].final)), nuevos = vale.filter((k) => !agenda.some((h) => h.id === k)), L = nuevos.length ? nuevos : vale; return (ult = L[Math.floor(rnd() * L.length) % L.length] || ids[0]); };
  function plan(f, larga2 = larga) {
    agenda.length = sfx.length = 0; larga = larga2; const centro = (team) => { const L = (f?.slots || []).filter((s) => s.team === team); return L.length ? clamp((L[0].x + L[L.length - 1].x) / 2, -12, 12) : 0; };
    for (const h of f?.huecos || []) { const id = elige(h.kind); agenda.push({ id, a: h.kind === 'himno' ? h.b - 10 : h.a - G[id].corto, i: h.a, b: h.b, x: h.kind === 'final' ? 0 : centro(h.team), d: rnd() < .5 ? -1 : 1, kind: h.kind }); }
    agenda.forEach(suena); return agenda;
  }
  plan(F);
  const activo = (t) => agenda.findLast((h) => t >= h.i && t < h.b), pos = (h) => { T.x = h.x; T.d = h.d; T.z = G[h.id].z; };

  function update(t) {
    const h = activo(t); if (!h) { g.visible = false; return; }
    g.visible = true; pos(h); for (const k in R) R[k].usados = 0; for (const o of props) o.visible = false;
    G[h.id].paso(t - h.a, t);
    for (const k in R) { const c = R[k]; c.visible = c.usados > 0; if (!c.visible) continue; for (let i = 0; i < c.count; i++) if (!(c.usados >> i & 1)) c.set(i, { visible: false }); c.flush(); }
  }
  /** Plano de la realización para el gag en marcha (o null) */
  function cam(t) {
    const h = activo(t); if (!h || !G[h.id].cam) return null; pos(h); const c = G[h.id].cam(t - h.a), w = (s) => wobble(t * 1.1, s) * .035;
    const p = [X(c.pos[0]) + w(1), c.pos[1] + w(2), Z(c.pos[2])], o = [X(c.target[0]) + w(3), c.target[1] + w(4), Z(c.target[2])]; return { pos: p, target: o, fov: c.fov, focus: Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]), aperture: .008, gag: h.id };
  }
  /** Lanza un gag a mano (para pruebas o teclas) */
  function trigger(id, t0, { x = 0, d = 1, dur = 10, desde = 0 } = {}) { const h = { id, a: t0 - desde, i: t0, b: t0 + dur - desde, x, d, kind: 'libre' }; agenda.push(h); suena(h); return h; }
  /** Rótulo de última hora para el gag en marcha */
  const titular = (t) => { const h = activo(t); return h ? G[h.id].titular : null; };
  return { root, update, cam, titular, plan, trigger, sfx, ids, agenda };
}
export default buildGags;
