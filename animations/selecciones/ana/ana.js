// «ana» / «nana»: Ana aparece en el foso de la Ciudadela de Jaca, Jaime I salta por encima y se emite un documental sobre Aragón, para ella.
// Aquí solo está la dirección: qué mundo y qué hace cada pieza en cada segundo. El reloj y los planos están en tiempos.json (con él se mezcla también media/selecciones/ana.mp3) y las cámaras en camaras.js.
// «guion» es el segundo del guion viejo que toca en cada momento: con él siguen numerados los rótulos y las locuras.
import { clamp, lerp, smooth, easeInOut, curve, wobble, m4, trs, mulM } from '../engine/math.js';
import { loadFont } from '../people/kits.js';
import { buildPaisaje } from './paisaje.js';
import { buildMapa } from './mapa.js';
import { buildAtrezo } from './atrezo.js';
import { buildOro } from './oro.js';
import { buildJinete } from './jinete.js';
import { buildCaballo } from './caballo.js';
import { buildBurro, buildTeruel } from './memes-aragon.js';
import { buildJaca } from './jaca.js';
import { buildPilar } from './pilar.js';
import { buildLocuras, TL } from './locuras.js';
import { crearRotulos } from './rotulos.js';
import { buildPrologo } from './prologo.js';
import * as Cam from './camaras.js';

export const T = Cam.T, DE = Cam.DE;
const SEGUIDO = new Set(['jaca', 'aerea']);      // planos que siguen al anterior sin corte de cámara
const ESC = .94;      // escala del caballo: el rey tiene que imponer

// Sol, relleno y sombras para lo que se pone en el foso de Jaca (Ana, el rey): sus materiales ya llevan la luz dentro y no reciben sombra, así que la recoge una lámina a ras de suelo
function luzFoso(E, Jc) {
  const AZ = 100 * Math.PI / 180, EL = 17 * Math.PI / 180, D = Jc.sol?.dir || [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)], F = Jc.sol?.color || [6.6, 4.35, 2.45], { pos: p, yaw } = Jc.sitio, sol = { pos: [0, 0, 0], target: [0, 0, 0], color: F, angle: 12, soft: .25, size: .9, shadow: true, focus: { c: [0, 0, 0], r: 7 }, on: 1 }, s = Math.sin(yaw), c = Math.cos(yaw);
  const cielo = { pos: [p[0] + s * 34 - c * 14, p[1] + 26, p[2] + c * 34 + s * 14], target: [p[0], p[1] + 1, p[2]], color: [5.4, 5.6, 6.2].map((v) => v * .18), angle: 24, soft: .6, size: 6, shadow: false, on: 1 };      // el cielo, por el lado del objetivo
  const lamina = E.obj({ geo: E.geo({ position: new Float32Array([-6, 0, -46, 6, 0, -46, 6, 0, 16, -6, 0, 16]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array(8), index: new Uint16Array([0, 2, 1, 0, 3, 2]) }), pos: [p[0], p[1] + .012, p[2]], rot: [0, yaw, 0], mat: E.mat({ name: 'sombra del foso', blend: 'alpha', cast: false, uniforms: { uDir: D }, glsl: 'float shadow(int i,vec3 wp,vec3 n,vec3 L);', surf: 'void surf(inout Surface s){ float k=shadow(0,vWP,vec3(0.,1.,0.),uDir); s.albedo=vec3(0.); s.rough=1.; s.emissive=vec3(.010,.013,.010); s.alpha=(1.-k)*.62; }' }) });
  Jc.look.lights = [sol, cielo]; Jc.look.shadowFocus = sol.focus; return { root: lamina, sigue(q, r) { for (let i = 0; i < 3; i++) { sol.focus.c[i] = sol.target[i] = q[i] + (i === 1 ? .8 : 0); sol.pos[i] = sol.target[i] + D[i] * 100; } sol.focus.r = r; } };
}

export async function crear({ E, M, S, X, ctx, au, url }) {
  const son = url ? fetch(url('selecciones/ana.mp3')).then((r) => r.blob()).catch(() => null) : null; loadFont?.();
  const [P, Ma, A, O, J, C, B, Te, Jc, Pi] = await Promise.all([buildPaisaje(E, { q: 1 }), buildMapa(E, { q: 1 }), buildAtrezo(E, { q: 1 }), buildOro(E, { q: 1 }), buildJinete(E), buildCaballo(E), buildBurro(E), buildTeruel(E), buildJaca(E, { q: 1 }), buildPilar(E)]), L = await buildLocuras(E, { P, A, C, J, q: 1 });
  const N = await buildPrologo(E, { sitio: Jc.sitio, T, url, capa: ctx.fx || ctx.stage });
  const foso = luzFoso(E, Jc), root = E.group(), gO = E.group(), rey = E.group(); gO.add(O.root); rey.add(C.root, J.root); root.add(P.root, Ma.root, A.root, Jc.root, Pi.root, L.campo, gO, rey); P.root.add(B.root); Jc.root.add(N.root, foso.root); Te.root.scale = 1.25; Te.asienta(Ma); Ma.root.add(Te.root);
  const R = crearRotulos(ctx.fx || ctx.stage);

  // ---- mundos: cada uno con su luz, su niebla, su revelado y sus reflejos ----
  const MUNDO = { monte: [P.root, P.look, 'ana-monte'], sala: [A.root, A.look, 'ana-sala'], mapa: [Ma.root, Ma.look, 'ana-mapa'], jaca: [Jc.root, Jc.look, 'ana-monte'], pilar: [Pi.root, Pi.look, 'ana-pilar'] }; let base = null, mundo = '', reflejos = false;
  const copia = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));
  const NEUTRO = { exposure: 1, bloom: .05, streak: .1, vignette: .3, contrast: .16, sat: 1, tint: [1, 1, 1], lift: [0, 0, 0], grain: .015, black: 0, ao: 1, aoRadius: .5 };
  function guarda() { base = { lights: E.lights, points: E.points, halos: E.halos, ambient: E.ambient, envSpec: E.envSpec, envDiff: E.envDiff, clear: E.clear, shadowFocus: E.shadowFocus, env: E.env, fog: copia(E.fog), post: copia(E.post), near: E.cam.near, far: E.cam.far }; }
  function repon() { for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus', 'env']) E[k] = base[k]; Object.assign(E.fog, copia(base.fog)); Object.assign(E.post, copia(base.post)); E.cam.near = base.near; E.cam.far = base.far; }
  function luces(K) { E.lights = K.lights; E.points = K.points; E.halos = K.halos; E.ambient = K.ambient; E.envSpec = K.envSpec; E.envDiff = K.envDiff; E.clear = K.clear; E.shadowFocus = K.shadowFocus; Object.assign(E.fog, copia(K.fog)); Object.assign(E.post, copia(base.post), NEUTRO, K.post); E.post.flash[3] = 0; }
  function ve(n) { if (n === mundo) return; mundo = n; for (const k in MUNDO) MUNDO[k][0].visible = k === n; L.campo.visible = n === 'pilar'; luces(MUNDO[n][1]); E.setEnv(MUNDO[n][2]); }
  // reflejos de cada mundo, uno por toma
  const q3 = [0, 0, 0], TOMAS = [
    () => { ve('monte'); E.setEnv('studio'); P.cams.cresta(0, 0); E.captureEnv(P.look.capture, 'ana-monte'); },
    () => { ve('pilar'); E.setEnv('studio'); sitioOro(); for (let k = 0; k < 3; k++) q3[k] = O.capture[k]; Cam.enSitio({ pos: q3, target: [0, 0, 0] }, ORO); E.captureEnv(q3, 'ana-oro'); },
    () => { ve('sala'); E.setEnv('studio'); A.set('nobles'); A.update(0); E.captureEnv(A.look.capture, 'ana-sala'); },
    () => { ve('mapa'); E.setEnv('studio'); Ma.set('aragon', 1); Ma.cams.jaime(0); E.captureEnv(Ma.look.capture, 'ana-mapa'); },
    () => { ve('pilar'); E.setEnv('studio'); Pi.cams.rio(0, 0); E.captureEnv(Pi.look.capture, 'ana-pilar'); },
  ];
  function toma(f) { const v = [gO, rey, B.root, Te.root, L.monte, L.sala].map((o) => [o, o.visible]); for (const [o] of v) o.visible = false; f(); for (const [o, x] of v) o.visible = x; mundo = ''; }
  function refleja() { if (reflejos) return; reflejos = true; TOMAS.forEach(toma); }
  // Ensayo con el partido aún en pantalla: se estrena todo en la tarjeta y se toman los reflejos, uno por fotograma, para que al levantar la cortina no haya parón.
  // Cada toma apaga el partido, dibuja en sus propios destinos y lo deja todo como estaba.
  async function ensaya() {
    const sigue = () => !ctx.isOpen || ctx.isOpen(), foto = () => new Promise((r) => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); });
    root.visible = false; E.scene.add(root); const c = await E.calienta(root); if (c) console.debug('[selecciones] ana: ensayo', JSON.stringify(c));
    for (const f of TOMAS) { await foto(); if (!sigue()) return; const v = [...new Set([...E.scene.children, ...Object.values(X), ...Object.values(X.fx || {})].map((o) => o?.root || o).filter((o) => o && 'visible' in o))].map((o) => [o, o.visible]); guarda(); for (const o of E.scene.children) o.visible = o === root; toma(f); repon(); for (const [o, x] of v) o.visible = x; }
    reflejos = true;
  }

  // ---- el oro, en la orilla del Ebro, delante del Pilar ----
  const ORO = Pi.spots?.oro || { pos: [-60, 0, -190], yaw: Math.PI }, solPi = Pi.sol, dirPi = solPi.pos.map((v, i) => v - solPi.target[i]);
  function apuntaPilar(x, y, z, r) { [x, y, z].forEach((v, i) => { solPi.focus.c[i] = solPi.target[i] = v; solPi.pos[i] = v + dirPi[i]; }); solPi.focus.r = r; }
  function sitioOro() { gO.pos = [...ORO.pos]; gO.rot = [0, ORO.yaw, 0]; gO.dirty = true; L.campo.pos = [...ORO.pos]; L.campo.rot = [0, ORO.yaw, 0]; L.campo.dirty = true; O.opciones.confeti.uCaida[2] = -60; O.relleno([.62, .50, .36], ORO.yaw); O.contraluz(dirPi, [0, 0, 0]); }

  // ---- el rey a caballo ----
  const mR = m4(), mP = m4(), v3 = [0, 0, 0], r3 = [0, 0, 0], CERO = [0, 0, 0], pose = {}, poseJ = {};
  // caballo y jinete con el mismo clip salvo que se diga otro; en el galope el rey bota con la silla
  function cabalga(x, y, z, yaw, pitch, c, j = {}, esc = 1) {
    v3[0] = x; v3[1] = y; v3[2] = z; r3[0] = r3[2] = 0; r3[1] = yaw; trs(mR, v3, r3, ESC); r3[0] = -pitch; r3[1] = 0; mulM(C.root.matrix, mR, trs(mP, CERO, r3, 1));
    pose.clip = c.clip; pose.t = c.t; pose.clip2 = c.clip2 || null; pose.t2 = c.t2 || 0; pose.blend = c.blend || 0; C.set(pose); const f = C.fase * .5, g = (k, t) => (k === 'galope' ? t + f : t);
    poseJ.clip = j.clip || c.clip; poseJ.t = j.clip ? j.t : g(c.clip, c.t); poseJ.clip2 = c.clip2 || null; poseJ.t2 = c.clip2 ? g(c.clip2, c.t2 || 0) : 0; poseJ.blend = c.blend || 0; J.set(poseJ); C.monta(J, esc); C.root.dirty = J.root.dirty = true;
  }
  // encabritarse desde quieto: t0 = segundo en que empieza; a los .9 s está arriba y a los 3,2 vuelve a estar en el suelo
  const est = {}; function encabrita(u, t0) { const w = u - t0; if (w < 0 || w > 3.2) { est.clip = 'quieto'; est.t = u; est.clip2 = null; est.blend = 0; } else { est.clip = 'encabritado'; est.t = w; est.clip2 = 'quieto'; est.t2 = u; est.blend = Math.max(1 - smooth(0, .18, w), smooth(2.85, 3.2, w)); } return est; }

  // ---- cámara ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 2000, up: [0, 1, 0] }; let ojo = cam;
  const cabeza = new Float32Array(16), mira = [0, 0, 0];
  const pon = (px, py, pz, tx, ty, tz, fov, focus = 0, aperture = 0, roll = 0, near = .1, far = 2000) => { cam.pos[0] = px; cam.pos[1] = py; cam.pos[2] = pz; cam.target[0] = tx; cam.target[1] = ty; cam.target[2] = tz; cam.fov = fov; cam.focus = focus; cam.aperture = aperture; cam.roll = roll; cam.near = near; cam.far = far; return cam; };
  const tMapa = curve(40.1, 1.3, 41.2, 3.2, 42.6, 5.25, 43.4, 6.1, 45.1, 8.0, 46.9, 9.7), tImp = curve(53.6, .25, 54.5, 1.25, 55.4, 2.3, 56.2, 3.25, 56.7, 4.25, 57.2, 4.6), g0 = { pos: [0, 0, 0], yaw: 0, pitch: 0 }, bPri = [...P.spots.primer.pos];
  { const s = P.spots.galope(1.1, g0).pos, x = s[0] - 6, z = s[2] - 26; B.root.pos = [x, P.height(x, z) + .15, z]; B.root.rot = [0, .12, 0]; B.lado = 1; B.root.dirty = true; }

  const oR = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 }, monta = (o, c = {}, j = {}) => cabalga(o.pos[0], o.pos[1], o.pos[2], o.yaw, o.pitch, { clip: 'galope', t: o.t, ...c }, j), cabezaRey = [0, 0, 0], enCabeza = () => { const h = J.jointW('Head', cabeza); for (let i = 0; i < 3; i++) cabezaRey[i] = h[12 + i]; return cabezaRey; };
  const dato = { rey: oR.pos, cabeza: cabezaRey, ana: N.cabeza(), yaw: 0 }, dura = (id) => { const i = Cam.PLANOS.findIndex((p) => p.id === id); return (Cam.PLANOS[i + 1]?.t ?? Cam.FIN) - T[id]; };
  // PROVISIONAL: planos del foso hasta que lleguen los de camaras.js
  const PV = (() => { const p = N.sitio, y = Jc.sitio.yaw, sn = Math.sin(y), cs = Math.cos(y), w = (x, h, z) => [p[0] + x * cs + z * sn, p[1] + h, p[2] - x * sn + z * cs], A0 = Cam.ANA, loc = { rey: [0, 0, 0], cabeza: [0, 0, 0] }, l = (q, o) => { const x = q[0] - p[0], z = q[2] - p[2]; o[0] = A0[0] + x * cs - z * sn; o[1] = q[1] - p[1]; o[2] = A0[2] + x * sn + z * cs; return o; }, fuera = (c) => { for (const v of [c.pos, c.target]) { const q = w(v[0] - A0[0], v[1], v[2] - A0[2]); for (let i = 0; i < 3; i++) v[i] = q[i]; } return c; };
    const foso = (u) => { const f = smooth(3.4, 3.8, u); return { pos: w(.6, .5, 9), target: w(.25, 1.0, 0), fov: 13, focus: lerp(3.4, 9, f), aperture: .03, roll: 0, near: .1, far: 60000 }; };
    return { ciervo: foso, foso: (u) => foso(9), jaca: (u) => { const a = foso(5.2), b = Jc.cams.vuelo(u, 1), k = smooth(5.2, 9, u); return { ...a, pos: a.pos.map((v, i) => lerp(v, b.pos[i], i === 1 ? k ** .7 : k * k)), target: a.target.map((v, i) => lerp(v, b.target[i], k * k)), fov: lerp(13, 46, smooth(5.2, 7, u)), focus: 0, aperture: 0 }; }, reyFoso: (u, J_, o) => { Cam.reyCampo(u, o); const q = w(o.pos[0] - A0[0], o.pos[1], o.pos[2]); for (let i = 0; i < 3; i++) o.pos[i] = q[i]; o.yaw = y; return o; }, foco: (u, d) => fuera(Cam.foco(u, { rey: l(d.rey, loc.rey), cabeza: l(d.ana, loc.cabeza) })), salto: (u, d) => fuera(Cam.salto(u, { rey: l(d.rey, loc.rey) })) }; })();
  // cada plano: [mundo, (u, v, g) => cámara]   u: segundo · v: desde que empieza el plano · g: segundo del guion viejo
  const HACE = {
    // el foso de la Ciudadela: un ciervo, Ana, y la cámara sube hasta ver Jaca
    ciervo: ['jaca', (u) => { rey.visible = false; N.paso(u); Jc.ciervo?.set({ cabeza: smooth(2.85, 3.25, u), t: u }); Jc.ciervos?.huye(0); foso.sigue(N.sitio, 7); return PV.ciervo(u, Jc, dato); }],
    jaca: ['jaca', (u) => { rey.visible = false; N.paso(u); Jc.ciervo?.set({ cabeza: 1, t: u }); foso.sigue(N.sitio, 7); return PV.jaca(u, Jc, dato); }],
    // tiembla el suelo: el rey llega por detrás y salta por encima de los dos, de Ana y de la cámara
    foco: ['jaca', (u, v) => { PV.reyFoso(u, Jc, oR); rey.visible = v > .25; monta(oR); N.paso(u, oR.pos); Jc.ciervo?.set({ cabeza: 1, t: u }); Jc.ciervos?.huye(v); foso.sigue(N.sitio, 16); return PV.foco(u, dato); }],
    salto: ['jaca', (u) => { PV.reyFoso(u, Jc, oR); monta(oR); N.paso(u, oR.pos); Jc.ciervos?.huye(9); foso.sigue(oR.pos, 7); return PV.salto(u, dato); }],
    // ¡PAM! el casco en la hierba del Pirineo, y de ahí al vuelo sin cortar
    hierba: ['monte', (u) => { Cam.reyHierba(u, P, oR); monta(oR); P.cams.aerea(0, 0); const c = Cam.entrada(u, P); if (u < T.hierba + 3) P.apunta(oR.pos[0], oR.pos[1] + 1, oR.pos[2], 9); return c; }],
    aerea: ['monte', (u, v) => { rey.visible = false; P.cams.aerea(v, v / dura('aerea')); return Cam.entrada(u, P); }],
    castillo: ['monte', (u) => Cam.castillo(u, P)],
    nobles: ['sala', (u, v) => A.cams.nobles(v)],
    campana: ['sala', (u, v) => A.cams.campana(v)],
    petronila: ['sala', (u, v) => A.cams.petronila(v)],
    mesa: ['sala', (u, v) => A.cams.mesa(v)],
    // y entonces llega él
    cresta: ['monte', (u) => { Cam.reyCresta(u, P, oR); monta(oR, oR.encabrita ? encabrita(u, oR.encabrita) : { clip: oR.clip }); enCabeza(); return Cam.cresta(u, P, dato); }],
    // rey a los cinco años
    nino: ['monte', (u) => { const p = P.spots.primer.pos; cabalga(p[0], p[1], p[2], P.spots.primer.yaw, 0, { clip: 'quieto', t: u }, {}, .46); enCabeza(); return Cam.nino(u, P, dato); }],
    mapa: ['mapa', (u, v, g) => { Ma.set('aragon', 1); Ma.set('mallorca', (g - 41.05) / .8); Ma.set('menorca', (g - 41.3) / .8); Ma.set('valencia', (g - 42.45) / .8); Ma.set('cataluna', (g - 44.95) / .9); const k = clamp((g - 43.5) / .55); Te.root.visible = k > 0; Te.set(k); Te.update(Math.max(0, g - 43.5)); return Ma.cams.jaime(tMapa(g)); }],
    // la flecha: a galope, el prado pasa de largo. Lo primero, el cepo, lo pone locuras.js
    flecha: ['monte', (u, v, g) => { const p = P.spots.primer; if (g < TL.cepo[1]) { for (let k = 0; k < 3; k++) p.pos[k] = bPri[k]; return P.cams.primer(0, 0); }
      const s = v * 6.5, y = p.yaw; p.pos[0] = bPri[0] - Math.sin(y) * (20 - s); p.pos[2] = bPri[2] - Math.cos(y) * (20 - s); p.pos[1] = P.height(p.pos[0], p.pos[2]); for (let k = 0; k < 3; k++) oR.pos[k] = p.pos[k]; cabalga(p.pos[0], p.pos[1] - .12, p.pos[2], y, 0, { clip: 'galope', t: u }, { clip: 'flecha', t: g - 47 }); enCabeza(); dato.yaw = y; return Cam.flecha(u, P, dato); }],
    imperio: ['mapa', (u, v, g) => { for (const n of ['aragon', 'mallorca', 'menorca', 'valencia', 'cataluna']) Ma.set(n, 1); Te.root.visible = false; Ma.barcos(0); Ma.set('cerdena', (g - 54.35) / .8); Ma.set('sicilia', (g - 55.25) / .8); Ma.set('napoles', (g - 56.05) / .8); Ma.set('atenas', (g - 56.55) / .7); return Ma.cams.imperio(tImp(g)); }],
    pez: ['mapa', (u, v, g) => { Ma.pez(.06 + (g - 58) * .72 / 1.3); return Ma.cams.pez(v); }],
    // casi mil años de reyes, castillos y batallas… y un burro que no se aparta
    galope: ['monte', (u, v) => { B.root.visible = true; B.update(u, v + 2.3); const g = P.spots.galope(v, g0); cabalga(g.pos[0], g.pos[1], g.pos[2], g.yaw, g.pitch, { clip: 'galope', t: u }); return P.cams.galope(v, v / 7); }],
    // el último galope entra en Zaragoza: El Pilar, las letras de oro, la corona y la fiesta, todo en la misma orilla
    pilar: ['pilar', (u, v) => { Pi.update(u); llega(v, oR); const k = oR.quieto || 0; cabalga(oR.pos[0], oR.pos[1], oR.pos[2], oR.yaw, oR.pitch, { clip: 'galope', t: u, clip2: 'quieto', t2: u, blend: k }); apuntaPilar(oR.pos[0], oR.pos[1] + 1, oR.pos[2], 12); return (Pi.cams.llegada || Pi.cams.rio)(u, v / dura('pilar')); }],
    ana: ['pilar', oro], corona: ['pilar', oro], final: ['pilar', oro],
    // y vuelta al foso, como si nada
    foso: ['jaca', (u, v) => { rey.visible = false; N.calma(v); Jc.ciervo?.set({ cabeza: smooth(1.9, 2.3, v), t: u }); Jc.ciervos?.huye(0); foso.sigue(N.sitio, 7); return PV.foso(u, Jc, dato); }],
  };
  const PLANOS = Cam.PLANOS.map((p) => ({ id: p.id, t: p.t, cortes: p.cortes, mundo: HACE[p.id][0], hace: HACE[p.id][1] }));
  // las letras, la corona y la fiesta de la orilla, con el reloj nuevo. El rey espera a un lado y al final se encabrita
  function oro(u) {
    sitioOro(); gO.visible = true; const f = T.final, c = DE.corona.fuerte; O.update(u); O.letras((u - T.ana - .8) / .9); O.corona((u - c + 1.05) / 1.2); O.banderas((u - f - .5) / 1.2); O.confeti(u - f - .4, u > f + .2 ? 1 : 0); apuntaPilar(ORO.pos[0], ORO.pos[1] + 2, ORO.pos[2], u < f ? 12 : 20); E.setEnv('ana-oro');
    llega(T.ana - T.pilar, oR); cabalga(oR.pos[0], oR.pos[1], oR.pos[2], oR.yaw, 0, encabrita(u, DE.final.fuerte - .9)); return Cam.enSitio(u < T.corona ? Cam.letras(u) : u < f ? Cam.corona(u) : Cam.final(u), ORO);
  }
  // el galope entra en Zaragoza y se para: v en segundos desde T.pilar
  function llega(v, o) { const g = Pi.spots?.galope; if (g) { g(v, o); return o; } const s = Math.sin(ORO.yaw), c = Math.cos(ORO.yaw), d = Math.min(0, -(2.9 - v) * 11), x = -7.4 + d, z = 2.2; o.pos[0] = ORO.pos[0] + x * c + z * s; o.pos[1] = ORO.pos[1]; o.pos[2] = ORO.pos[2] - x * s + z * c; o.yaw = ORO.yaw + Math.PI / 2; o.pitch = 0; o.quieto = smooth(2.5, 2.9, v); return o; }

  // cortes: principio de cada plano y los de dentro
  let plano = -1, trozo = -1, loco = '', pista = null;
  await Promise.all([Promise.race([son, new Promise((r) => setTimeout(r, 4000))]), ensaya()]); root.remove(); root.visible = true;

  return {
    root, dur: Cam.FIN, sinFondo: true, aparte: true, corte: ['ruido', 'tele'],
    entra() { guarda(); plano = trozo = -1; loco = ''; pista = null; mundo = ''; refleja(); repon(); },
    paso(u, dt) {
      if (!pista && u < T.foso) pista = au?.music?.('ana', { at: u }) || null;      // la imagen manda: si el fichero llega tarde, entra ya por su segundo
      let i = 0; while (i < PLANOS.length - 1 && u >= PLANOS[i + 1].t) i++; const { id, t: t0, mundo: n, hace, cortes } = PLANOS[i], v = u - t0, g = Cam.guion(u), z = cortes.reduce((a, c) => a + (u >= c), 0), nuevo = i !== plano; if ((nuevo && !SEGUIDO.has(id)) || (!nuevo && z !== trozo)) E.cut(); plano = i; trozo = z;
      ve(n); if (nuevo) { gO.visible = B.root.visible = Te.root.visible = false; rey.visible = n === 'monte' || n === 'pilar' || id === 'salto'; if (id === 'castillo' || id === 'aerea') rey.visible = false; N.root.visible = n === 'jaca'; if (n !== 'jaca') N.fuera(); J.nino(id === 'nino'); if (id !== 'flecha') for (let k = 0; k < 3; k++) P.spots.primer.pos[k] = bPri[k]; if (n === 'monte') E.setEnv('ana-monte'); else if (n === 'pilar') E.setEnv('ana-pilar'); if (id !== 'pez') Ma.pez(0); }
      if (n === 'sala') A.update(u); if (n === 'mapa') Ma.update(u); if (n === 'jaca') Jc.update(u);
      ojo = L.paso(g, hace(u, v, g)); if (L.corte !== loco) { loco = L.corte; E.cut(); } if (n === 'monte') P.update(u, dt, S); else if (n === 'sala') Object.assign(E.post, A.look.post);
      const F = E.post.flash, pam = (t, k, r) => (u > t ? k * Math.exp(-(u - t) * r) : 0); F[0] = 1; F[1] = .95; F[2] = .85; F[3] = Math.max(pam(DE.hierba.fuerte - .05, .75, 9), pam(DE.cresta.fuerte, .35, 9), pam(DE.corona.fuerte, .35, 8)); E.post.shutter = dt > 0 ? clamp(.0095 / dt, .04, .6) : .5; R.paso(g, u);
    },
    camara() { return ojo; },
    sal() { L.sal(); R.fuera(); N.fuera(); mundo = ''; for (const k in MUNDO) MUNDO[k][0].visible = false; for (let k = 0; k < 3; k++) P.spots.primer.pos[k] = bPri[k]; Ma.barcos(0); repon(); E.post.flash[3] = 0; },
    dispose() { R.fuera(); N.fuera(); },
  };
}
