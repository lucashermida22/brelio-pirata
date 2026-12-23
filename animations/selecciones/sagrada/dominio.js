// La expansión de dominio de Álvaro: basta, mudra, esfera, dominio y enchufe. Contrato: docs/SAGRADA-PIEZAS.md
// El decorado de la rave está en rave-escenario.js y las marcas finas en rave-tiempos.js (segundos desde T.basta)
//   sala(u, k, { mando })  deja la nave convertida en discoteca en este fotograma: decorado, luces, niebla y revelado. k: fuerza (exposición); mando: −1…1, inclina los láseres
//   arriba(u, clip)        Álvaro, de pie en lo alto de la torre. Llamar antes de A.flush() si además sale Mati; si no, lo hace él
//   bandera({ w, h, palo }) otra bandera alemana con palo, para quien la quiera llevar
import './dominio.css';
import { m4, lerp, clamp, smooth, norm, cross, sub, dot } from '../engine/math.js';
import { coloca } from '../memes/cosas.js';
import { montado } from '../memes/alvaro.js';
import { creaMano } from './mano.js';
import { buildDominio } from './rave-escenario.js';
import { R, RAVE, PULSO } from './rave-tiempos.js';

const PI = Math.PI, DER = PI / 2, ENV = 'sagrada ravemilia', CLAVES = ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus'];
const lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

export async function crearDominio(D) {
  const { E, T, K, De, A, Mo, Pp, AA, q, c_, toma } = D; if (!T.basta) return { planos: {}, en: {}, relleno: {}, piezas: [], sala() {}, arriba() {} };
  const S = await K.pieza('dominio', () => buildDominio(E, { q, nave: De })), cartel = D.Ge.cartel('¿LICENCIA?', { w: 1.25, h: .5, color: '#b3201a', alto: 1.75, postes: true }), Ct = await K.pieza('cartel licencia', () => cartel), Ma = await K.pieza('mano', () => creaMano(E, { q }));
  const suyo = Object.fromEntries(CLAVES.map((k) => [k, De.look[k]])), C = RAVE.centro; let puesto = false, foto = false;
  // luces de la penumbra: una llave blanca fría y un contra violeta
  const llave = { pos: [-1.6, 3.1, 30.6], target: [0, 1.2, 28], color: [0, 0, 0], angle: 30, soft: .6, size: .6, shadow: false, on: 1 }, canto = { pos: [1.8, 2.4, 26], target: [0, 1.2, 28], color: [0, 0, 0], angle: 34, soft: .6, size: .6, shadow: false, on: 1 };
  const negro = { lights: [llave, canto], points: [], halos: [], ambient: [.006, .004, .014], envSpec: .12, envDiff: .05, clear: [0, 0, 0], shadowFocus: { c: [0, 1, 28], r: 4 }, fog: { color: [0, 0, 0], density: 0, falloff: 0, base: 0 } };
  const pon = (n, v) => { if (n.visible !== v) n.visible = v; };
  // cambia la luz de la nave por otra; `antes` la devuelve a su sitio en el fotograma siguiente
  const pisa = (L, env) => { puesto = true; for (const k of CLAVES) De.look[k] = L[k]; Object.assign(E.fog, L.fog, { color: [...L.fog.color] }); if (env) E.setEnv(env); };
  const partes = (salon, esfera, llamas) => { K.ve(S, true); pon(S.salon, salon); pon(S.esfera, esfera); pon(S.llamas, llamas); pon(S.cristales, false); };
  // reflejos del dominio: se retratan una sola vez, en un corte a negro
  const retrata = () => { if (E.envs.get(ENV)) return; const vis = E.scene.children.map((n) => [n, n.visible]), raiz = S.root.parent, hijos = raiz.children.map((n) => [n, n.visible]), g = [E.lights, E.points, E.halos, E.ambient, E.envSpec, E.envDiff, E.clear, E.shadowFocus, E.env], niebla = { ...E.fog, color: [...E.fog.color] }; for (const [n] of vis) n.visible = n === raiz; for (const [n] of hijos) n.visible = n === S.root; partes(true, false, false); S.pon(14); const L = S.look; Object.assign(E, { lights: L.lights, points: L.points, halos: L.halos, ambient: L.ambient, envSpec: L.envSpec, envDiff: L.envDiff, clear: L.clear, shadowFocus: L.shadowFocus }); Object.assign(E.fog, L.fog, { color: [...L.fog.color] }); E.setEnv('studio'); E.captureEnv(S.captura, ENV);
    for (const [n, v] of [...vis, ...hijos]) n.visible = v; [E.lights, E.points, E.halos, E.ambient, E.envSpec, E.envDiff, E.clear, E.shadowFocus, E.env] = g; Object.assign(E.fog, niebla); };
  const sala = (u, k = 1, o = {}) => { const r = u - T.basta; retrata(); De.feria(0); De.abre(0); pon(De.root, false); partes(true, false, false); S.pon(r, o); pisa(S.look, ENV); const f = D.post.flash; Object.assign(D.post, S.look.post); D.post.flash = f; D.post.exposure *= k; };

  // ---- Álvaro ----
  const solo = () => D.nadie();
  // la mano derecha hacia arriba, con el corazón cruzado por delante del índice; k: 0 mano abierta, 1 dedos cruzados
  const cruza = (P, meta, k) => {
    P.alcanza('R', meta, [-1, -.7, .1]); const h = P.pos('R Hand'), d = norm(sub(P.pos('R Finger2'), h)), up = norm([.10, 1, .10]), e = cross(d, up), l = Math.hypot(...e); if (l > 1e-4) P.gira('R Hand', e, Math.acos(clamp(dot(d, up), -1, 1)));
    const a = norm(sub(P.pos('R Finger1'), P.pos('R Finger4'))), ang = Math.atan2(a[2], a[0]); P.gira('R Hand', up, ang - lerp(PI, PI * 1.0, k));       // el dorso, hacia la cámara
    const lado = norm(sub(P.pos('R Finger1'), P.pos('R Finger3'))), fr = norm(cross(lado, up)); for (const n of [3, 4]) P.gira(`R Finger${n}`, lado, 1.45 * k).gira(`R Finger${n}1`, lado, 1.5 * k); P.gira('R Finger0', lado, .5 * k).gira('R Finger01', lado, .5 * k);
    P.gira('R Finger1', fr, .17 * k).gira('R Finger2', fr, -.17 * k).gira('R Finger2', lado, -.13 * k).gira('R Finger1', lado, .05 * k); return P;
  };
  const arriba = (u, clip = 'cheer1') => { const P = A.P[AA].clip(clip, u * 1.2); K.ve(A, true); A.set(AA, { pos: [0, S.cima, RAVE.cima[2]], yaw: 0, matrix: null, visible: true }); A.flush(); return P; };
  // el del flotador, tirado donde cayó, y los coches de choque: todo clavado en cuanto Álvaro levanta la mano
  const quietos = (r) => { const s = Math.min(r, R.basta); D.coches(T.basta + s, 8.6 + s, 1); D.X.gags?.libre?.((g) => D.flota(g, coloca(m4(), [-5.5, .35, 31], 5.1, -6.5, 0, [0, .9, 0], 1), 'vuela', T.basta + s)); };

  const planos = {
    // 1 · La moto, dentro
    basta(u, v) {
      De.abre(1); De.feria(1); quietos(v); const k = clamp(v / 1.7), d = 1 - (1 - k) ** 1.9, z = lerp(53, C[2], d), der = smooth(1.0, 1.62, v), x = .5 * Math.sin(k * PI) + .0, cae = .34 * smooth(.95, 1.25, v) * (1 - smooth(1.5, 1.85, v)); solo();
      montado(K, A, Mo, coloca(m4(), [x, .0, z], PI + DER * .92 * der, 0, -cae), (53 - z) / .31, { brazo: smooth(1.66, R.basta, v), mira: -.9 * der, pie: smooth(1.6, 1.85, v), t: u }); A.flush();
      K.ve(Pp, v > 1.05); Pp.set(v - 1.05, [x - .4, .05, z + 1.2], .8); D.L.push({ pos: [x + 1.5, 2.6, z - 2.5], color: [16, 13, 11], radius: 9 });
      D.cam = v < 1.0 ? K.tiembla(toma(v, { pos: [-1.5, .45, 41.5], target: [.1, 1.1, 50], fov: 52 }, { pos: [-1.5, .5, 41.0], target: [.4, .9, 36], fov: 60 }), u, .5) : K.tiembla(toma((v - 1) / 2, { pos: [-2.4, .5, 24.0], target: [0, 1.1, 29], fov: 54 }, { pos: [-1.3, .7, 25.0], target: [.05, 1.35, 28.4], fov: 46 }), u, .9 * Math.exp(-Math.max(0, v - 1.5) * 4));
      D.di(u, T.basta + R.basta, () => D.rot('grito abajo', 'BASTA.')); D.di(u, T.mudra - .06, D.fuera);
    },
    // 2 · La señal
    mudra(u, v) {
      const f = smooth(R.llama - R.senal, R.llama - R.senal + .5, v), k = smooth(.25, .75, v); if (v < .1) retrata(); pon(De.root, false); partes(false, true, true); S.esfera.pon(12, 0, false); solo(); const base = [-.02, 1.16 + .004 * Math.sin(v * 1.6), C[2] + .16], c = [0, 1, 2].map((i) => base[i] + Ma.punta[i]); K.ve(Ma, true); Ma.root.pos = base; Ma.root.rot = [.06, .16, .05]; Ma.root.dirty = true; Ma.cruza(k); S.llamas.coloca([c[0], c[1] - .20, c[2] - .10], f * (.55 + .07 * Math.sin(v * 21)), .40); pisa(negro, E.envs.get(ENV) ? ENV : 'studio'); llave.color = [.0062, .0060, .0072].map((x) => x * (1 - .4 * f)); canto.color = [.003 + .010 * f, .001 + .002 * f, .008 + .034 * f]; D.L.push({ pos: [c[0] + .1, c[1] + .12, c[2] - .22], color: [.5 * f, .12 * f, 1.6 * f], radius: 2.5 });
      Object.assign(D.post, S.look.post, { flash: [1, 1, 1, 0], exposure: 1, vignette: .6 }); D.cam = toma(v / 3, { pos: [c[0] + .05, c[1] + .02, c[2] + .72], target: [c[0], c[1] - .060, c[2]], fov: 23, focus: .70, aperture: .02 }, { pos: [c[0] + .02, c[1] + .01, c[2] + .56], target: [c[0], c[1] - .042, c[2]], fov: 23, focus: .54, aperture: .02 });
      D.di(u, T.mudra + 1.15, () => D.rot('susurro', '«Expansión de dominio…»')); D.di(u, T.esfera - .05, D.fuera);
    },
    // 3 · La esfera
    esfera(u, v) {
      const cam = toma(v / 2.5, { pos: [0, 1.5, 41.5], target: [0, 3.6, 28], fov: 58 }, { pos: [0, 1.25, 36.2], target: [0, 2.6, 28], fov: 46 }), r = v < .12 ? .6 * smooth(0, .12, v) : .6 + 60 * ((v - .12) / 1.05) ** 2.6, dentro = r > Math.hypot(cam.pos[0], cam.pos[1], cam.pos[2] - C[2]) + .25; D.cam = K.tiembla(cam, u, .8 * smooth(.1, .8, v) * (1 - smooth(1.1, 1.6, v)));
      if (dentro) { pon(De.root, false); partes(false, true, false); S.esfera.pon(34, smooth(.62, .86, v)); pisa(negro, 'studio'); llave.color = [0, 0, 0]; canto.color = [.002, .0006, .008]; Object.assign(D.post, S.look.post, { flash: [1, 1, 1, 0], exposure: 1 }); } else { De.abre(1); De.feria(1); quietos(9); partes(false, true, false); S.esfera.pon(r, 0); D.L.push({ pos: [0, 1, C[2] + r + 1], color: [14, 3, 48], radius: 8 + r }); D.post.exposure *= lerp(1, .62, smooth(0, .7, v)); }
      const P = A.P[AA].clip('idle', u * .4); solo(); cruza(P, [-.16, 1.34, .34], 1); P.alcanza('L', [.34, .92, .10], [1, -.2, -.6]).puño('L', .7); K.ve(A, dentro || v < .25); A.set(AA, { pos: [0, 0, C[2]], yaw: 0, matrix: null, visible: true }); A.flush(); D.di(u, T.basta + R.nombre, () => D.rot('dominio', '領域展開', 'SAGRADA', 'RAVEMILIA')); D.di(u, T.dominio - .02, D.fuera);
    },
    // 4 · El dominio decora
    dominio(u, v) {
      sala(u, 1, { mando: D.rave?.mando?.(u) }); solo(); const cam = toma(v / 3.33, { pos: [1.2, .7, 24.5], target: [0, 3.2, 12], fov: 62 }, { pos: [-1.6, 2.5, 37.5], target: [0, 7.4, 12], fov: 60 }); if (v > PULSO) D.rave?.publico?.(u, { pasillo: [cam.pos[0], cam.pos[2], 0, 15, .9, 2.4] }); arriba(u); D.cam = K.tiembla(cam, u, .5 * S.uF[1]);
    },
    // 9 · El pavo tira del cable
    enchufe(u, v) {
      const r = u - T.basta, B = RAVE.pavo, cam = toma(v / 1.05, { pos: [.9, .75, 38.9], target: [1.45, 1.2, 34], fov: 56 }, { pos: [1.0, .72, 38.5], target: [1.5, 1.15, 34], fov: 54 }), roto = r >= R.rompe, tira = smooth(R.tiron - .22, R.tiron + .06, r); solo();
      if (r < R.tiron) foto = false; else if (!foto) { foto = true; S.cristales.guarda(); }                                                                // el último fotograma con luz es el que se rompe
      if (roto) { De.abre(1); partes(false, false, false); pon(S.cristales, r < R.rompe + 2.4); S.cristales.pon(r - R.rompe, cam, D.post.exposure); D.post.flash[3] = .18 * Math.exp(-(r - R.rompe) * 12); } else { sala(u, 1, { mando: D.rave?.mando?.(u) }); D.rave?.publico?.(Math.min(u, T.basta + R.tiron), { pasillo: [cam.pos[0], cam.pos[2], 1.6, 24, .9, 2.2] }); arriba(u); }
      D.pavo({ pos: [B[0] + .25 * tira, 0, B[2]], yaw: lerp(.95, .15, tira), clip: r < R.tiron ? 'mira' : 'tarjeta', t: r < R.tiron ? u % D.DP.mira : Math.min(2.5, .35 + r - R.tiron), objeto: '' }); if (!roto) { let p = null; if (tira > .02) { const o = D.P.joint('manoD'); p = lerp3(S.toma, [o[12], o[13], o[14]], tira); } S.cable.lleva(p, [0, 0, 1.2 * tira]); }
      K.ve(Ct, true); Ct.root.pos = [B[0] - 2.75, 0, B[2] - .6]; Ct.root.rot = [0, .22, 0]; Ct.root.dirty = true; D.L.push({ pos: [1.2, 2.3, 38.6], color: roto ? [2.5, 2, 1.6] : [6, 5, 4], radius: 7 });
      if (roto) { const w = r - R.balon; if (w > -.1) D.jugadores((i) => ({ pos: [-3.5 + (i % 5) * 1.5 - (i % 2) * .4, 0, 22 + (i >> 1) * 1.6 + Math.max(0, w) * 6.4], yaw: 0, clip: w > 0 ? 'run' : 'idle', t: u + i * .37 }), Math.min(D.KN, 7)); }
      D.cam = K.tiembla(cam, u, 1.6 * (Math.exp(-Math.abs(r - R.tiron) * 9) + (roto ? Math.exp(-(r - R.rompe) * 5) : 0))); D.di(u, T.basta + R.balon, () => D.rot('grito abajo', '¿Y EL BALÓN?')); D.di(u, T.tira - .05, D.fuera);
    },
  };
  return { planos, en: {}, relleno: {}, piezas: [S, Ct, Ma], sala, arriba, bandera: S.bandera, escenario: S,
    antes(u) { if (!puesto) return; puesto = false; Object.assign(De.look, suyo); if (u >= T.basta && u < T.tira) { Object.assign(E.fog, De.look.fog, { color: [...De.look.fog.color] }); E.setEnv(E.envs.get('sagrada dentro') || 'studio'); } },
    sal() { Object.assign(De.look, suyo); puesto = foto = false; } };
}
