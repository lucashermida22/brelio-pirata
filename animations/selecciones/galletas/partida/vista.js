// Lo que se ve de la partida jugable: piezas, combate, tu ciervo, orbes y barras. Lee la Partida (juego.js) y el estado de la mano (`ui`), y no decide nada.
//   const V = creaVista(E, J)     J: la partida dibujada (../partida.js), de donde salen fichas, arena y cámara
//   V.paso(dt, G, ui) → cámara en medidas del tablero · V.dibuja(g, w, h, G, ui): barras, números y orbes, en un lienzo 2D · V.suelo(px, py, w, h) → [x, z] · V.quien(px, py, w, h, lado) → pieza
import { AN, FILA } from '../partida-laminas.js';
import { enPlano, PIEZAS } from './datos.js';
import { creaFx, FUEGO, ORO, ROSA, AZUL, TIERRA, VERDE, MIGA } from './fx.js';

const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), suave = (a, b, x) => { const k = lim((x - a) / (b - a)); return k * k * (3 - 2 * k); }, mez = (a, b, k) => a + (b - a) * k, R = Math.random;
export const mundo = (x, y) => [(x - 3.25) * AN, y * AN - 5.5 * FILA], casa = (f, c) => mundo(...enPlano(f, c)), asiento = (i) => [(i - 4) * 2.1, 6], aPlano = (x, z) => [x / AN + 3.25, (z + 5.5 * FILA) / AN];
/** La casilla que queda debajo de un punto del suelo, o null. */
export function casillaEn(x, z) { let m = null, d = 1.65; for (let f = 0; f < 8; f++) for (let c = 0; c < 7; c++) { const [a, b] = casa(f, c), k = Math.hypot(a - x, b - z); if (k < d) { d = k; m = { f, c }; } } return m; }
export const asientoEn = (x, z) => { const i = Math.round(x / 2.1 + 4); return Math.abs(z - 6) < 1.25 && i >= 0 && i < 9 ? { banco: i } : null; };

const ALTO = { castillo: 3.5, cabezon: 3.0, rey: 3.5, gnomo: 2.5, silla: 2.4, ana: 2.9, ciervo: 3.0, galleta: 2.3, galleton: 3.8, sarrio: 2.7, tambor: 2.8 }, TALLA = [1, 1.13, 1.3], GALLETA = new Set(['galleta', 'galleton']);
const TIRO = { gnomo: FUEGO, tambor: ORO, cabezon: AZUL, ana: ORO }, PORTAL = [0, 3.2, -14.6], LUZ = [[.62, .68, .74], [.18, .75, .35], [.12, .42, 1], [.72, .16, 1], [1, .62, .10]];
export const HOJA = ['navaja', 'castanuelas', 'cencerro', 'adoquin', 'bocadillo', 'cantimplora', 'panoleta', 'espada', 'gigantes', 'filo', 'noche', 'cachirulo', 'lanza', 'tamborrada', 'jotera', 'tozudez', 'ternasco', 'cierzo', 'campana', 'corona', 'migas', 'baculo', 'muralla', 'hoguera', 'voto', 'jamon', 'caldo', 'ibon', 'eCarga', 'eEscandalo', 'eAragon', 'eMuro', 'eHambre', 'eScout', 'coronita', 'moneda'];
export const LAMINA_OBJETOS = new URL('../../assets/partida-objetos.webp', import.meta.url).href;
const img = new Image(); img.src = LAMINA_OBJETOS;

/** La postura según quién sea, de qué lado esté y qué haga. */
function postura(id, lado, que, dx = 0) {
  if (GALLETA.has(id)) return [{ quieto: lado || id === 'galleton' ? 0 : 5, anda: 1, ataca: 2, encaja: 3, cae: 4, fiesta: 0, alza: id === 'galleton' ? 5 : 2 }[que], 1];
  if (que === 'anda') return !lado && Math.abs(dx) < .02 ? [1, 1] : [2, dx > 0 ? -1 : 1]; if (que === 'ataca' || que === 'alza') return lado ? [4, 1] : [3, dx < -.15 ? -1 : 1];
  return [{ quieto: lado ? 0 : 1, encaja: 5, cae: 5, fiesta: 4 }[que], 1];
}

// las nueve plazas del banquillo: losas de piedra con el borde claro; se encienden cuando llevas una pieza en la mano
const S_LOSA = `void surf(inout Surface s){ vec2 p=abs(vUV*2.-1.)*vec2(1.,.84); vec2 q=max(p-vec2(.70,.54),0.); float d=length(q)-.22, dentro=smoothstep(.02,-.02,d), borde=smoothstep(.05,.0,abs(d+.03)); s.albedo=vec3(0.); s.emissive=mix(mix(vec3(.012,.018,.022),vec3(.10,.42,.16),vInst.x),mix(vec3(.34,.42,.40),vec3(.5,1.,.6),vInst.x),borde); s.alpha=max(dentro*mix(.74,.80,vInst.x),borde*.85)*vInst.y; }`;
function creaLosas(E, K) {
  const m = new Float32Array(9 * 16), d = new Float32Array(9 * 4), geo = E.geo({ position: new Float32Array([-1, .015, .84, 1, .015, .84, 1, .015, -.84, -1, .015, -.84]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
  for (let i = 0; i < 9; i++) { const [x, z] = asiento(i); m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1; m[i * 16 + 12] = x; m[i * 16 + 14] = z - .3; } const o = E.obj({ geo, mat: K.pinta({ blend: 'alpha', name: 'partida-losa', surf: S_LOSA }), instances: m, inst: d, order: 0, cull: false, bounds: [0, 0, 0, 1e4], static: false });
  return { o, pinta(luz, sitio, alfa) { for (let i = 0; i < 9; i++) { d[i * 4] = i === sitio ? 1 : luz ? .16 : 0; d[i * 4 + 1] = alfa; } o.setInstances(m, 9, d); } };
}

export function creaVista(E, J) {
  const K = J.K, root = E.group(), X = creaFx(E), losas = creaLosas(E, K), libres = {}, D = new Map(), nums = [], tics = []; root.add(losas.o, X.root); let t = 0, vista = '', B0 = null, tiembla = 0, tT = 0, entra = 9;
  const nueva = (id) => { const f = K.ficha(id, ALTO[id]); f.o.visible = false; root.add(f.o); return f; }, pide = (id) => (libres[id] ||= []).pop() || nueva(id), deja = (d) => { d.f.o.visible = false; (libres[d.id] ||= []).push(d.f); };
  for (const id in ALTO) libres[id] = [nueva(id)];
  const mio = { x: 0, z: 3.6, ax: 0, az: 3.6, y: 0, id: 'ciervo', alto: 1.55, f: pide('ciervo'), mira: 1, dice: null, lado: 0, cae: -9 }, suyo = { x: 0, z: -10, ax: 0, az: -10, y: 0, id: 'galleta', alto: 1.6, f: pide('galleta'), mira: 1, dice: null, lado: 1, sig: 3 };
  // ---- cámara ---- siempre la misma, como en el juego: el tablero entero, el banquillo y sitio abajo para la tienda
  const cam = { pos: [0, 24.6, 16.2], target: [0, 0, .55], fov: 41 }, real = { pos: [0, 0, 0], target: [0, 0, 0], fov: 41, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] }, OJO = [0, 24.6, 16.2], MIRA = [0, 0, .55]; let ejes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], tan = .37, as = 1.78;
  const sacude = (f) => { tiembla = Math.max(tiembla * Math.exp(-(t - tT) * 7), f); tT = t; };
  function camara() {
    const v = lim(entra / 1.7), k = 1 - (1 - v) ** 3, s = tiembla * Math.exp(-(t - tT) * 7) * Math.sin((t - tT) * 62); for (let j = 0; j < 3; j++) { cam.pos[j] = mez([0, 34, -3][j], OJO[j], k); cam.target[j] = mez([0, 0, -5][j], MIRA[j], k); } cam.pos[1] += s; cam.target[1] += s * .8; cam.pos[0] += s * .4;
    as = E.canvas.width / Math.max(1, E.canvas.height); tan = Math.tan(41 * Math.PI / 360) * Math.max(1, 1.62 / as); cam.fov = 2 * Math.atan(tan) * 180 / Math.PI; const z = [0, 1, 2].map((j) => cam.pos[j] - cam.target[j]), l = Math.hypot(...z); for (let j = 0; j < 3; j++) z[j] /= l; const h = Math.hypot(z[0], z[2]), x = [z[2] / h, 0, -z[0] / h], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]]; ejes = [x, y, z];
  }
  function pantalla(x, y, z, w, h) { const p = [x - cam.pos[0], y - cam.pos[1], z - cam.pos[2]], a = (e) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2], d = -a(ejes[2]); return [(.5 + .5 * a(ejes[0]) / (d * tan * as)) * w, (.5 - .5 * a(ejes[1]) / (d * tan)) * h, h / (2 * d * tan)]; }
  function suelo(px, py, w, h, alto = 0) { const a = (px / w * 2 - 1) * tan * as, b = (1 - py / h * 2) * tan, d = [0, 1, 2].map((j) => ejes[0][j] * a + ejes[1][j] * b - ejes[2][j]), k = (alto - cam.pos[1]) / Math.min(-1e-3, d[1]); return [cam.pos[0] + d[0] * k, cam.pos[2] + d[2] * k]; }
  function quien(px, py, w, h) { let m = null, mz = -1e9; for (const d of D.values()) { if (!d.toca || d.alfa < .5) continue; const a = pantalla(d.x, d.y, d.z, w, h), e = d.alto * a[2], dx = Math.abs(px - a[0]), dy = a[1] - py; if (dx < e * .36 + 4 && dy > -e * .16 && dy < e * .92 && d.z > mz) { mz = d.z; m = d; } } return m; }

  // ---- letras que saltan ----
  const di = (x, y, z, txt, c, s = 1, d = .8) => { nums.push({ x: x + (R() - .5) * .9, y, z: z - .3, txt, c, s, d, t }); if (nums.length > 90) nums.shift(); };

  // ---- lo que pasa en el combate, a dibujos ----
  const de = (B, i) => D.get(clave(B.U[i])), clave = (u) => (u.lado ? 'r' : 'u') + u.uid, pie = (d) => [d.x, 0, d.z], pecho = (d) => [d.x, d.alto * .45, d.z + .3], plano = (p) => { const [x, z] = mundo(p[0], p[1]); return [x, 0, z]; };
  function hecho(B, e, oye) {
    const d = e.a != null ? de(B, e.a) : null, m = e.en != null ? de(B, e.en) : null, u = e.a != null ? B.U[e.a] : null; if (e.k !== 'fin' && !d) return; const P = PINTA[e.k]; P?.(e, d, m, u, B); oye?.(e, u, d);
  }
  const PINTA = {
    golpe(e, d, m, u) { if (!m) return; const dx = m.x - d.x, dz = m.z - d.z, l = Math.hypot(dx, dz) || 1; d.da = { t: t + e.sale - .06, dx: dx / l, dz: dz / l, cerca: e.vuelo ? .25 : 1 }; if (e.vuelo) X.vuela([d.x + dx / l * .8, d.alto * .5, d.z + dz / l * .8], [m.x - dx / l * .4, m.alto * .45, m.z - dz / l * .4], e.vuelo, TIRO[u.id] || ORO, .32, u.id === 'gnomo', e.sale); else X.tajo([d.x + dx * .75, m.alto * .45 + .2, d.z + dz * .75 + .3], u.lado ? [1, .42, .30] : ORO, d.alto * .42, e.sale); },
    dano(e, d, m, u) { d.th = t; d.fuerte = e.hab && !e.fijo; const p = pecho(d); if (e.fijo) { X.chispas(p, FUEGO, 3, 2, .12); di(d.x, d.alto * .7, d.z, String(e.n), '#ff9a4a', .62, .6); return; } X.impacto(p, e.hab ? [1, .9, .6] : u.lado ? ORO : ROSA, e.hab ? 1.5 : e.crit ? 1.1 : .75); if (GALLETA.has(u.id)) X.migas(p, e.hab ? 7 : 2, e.hab ? 5 : 3, .13); di(d.x, d.alto * .75, d.z, String(e.n), u.lado ? (e.hab ? '#7ecbff' : e.crit ? '#ff9d2e' : '#ffe9b0') : (e.hab ? '#e08bff' : '#ff8f77'), e.crit ? 1.15 : e.hab ? Math.min(1.7, 1 + e.n / 1500) : .72); },
    cura(e, d) { di(d.x, d.alto * .8, d.z, '+' + e.n, '#8dff7a', .72); X.brasas(pie(d), VERDE, 3, 1.2, .3); },
    escudo(e, d) { X.anillo(pie(d), [.9, .95, 1], 1.5, .4); },
    aturde(e, d) { d.sordo = t + e.s; }, oculta(e, d) { X.polvo(pie(d), 8, 1.6, [.35, .35, .6]); d.oculto = t + .7; }, pincha(e, d) { X.anillo(pie(d), TIERRA, 2.8, .3); },
    ritmo(e, d) { d.ritmo = t + 4; X.columna(pie(d), ORO, .7, .5); }, crece(e, d) { di(d.x, d.alto * .9, d.z, '+' + e.n, '#8dff7a', .95); d.infla = t; }, salto(e, d) { X.polvo(pie(d), 6, 1.4, TIERRA); }, levanta(e, d) { X.columna(pie(d), ORO, 1.3, .9); X.anillo(pie(d), ORO, 2.4); di(d.x, d.alto, d.z, '¡Otra vez!', '#ffe08a', .9, 1.1); d.cae = 0; },
    traga(e, d) { d.comido = true; X.migas(pecho(d), 26, 6.5, .2); di(d.x, d.alto, d.z, '¡Ñam!', '#ffe08a', 1.4, 1.1); }, estalla(e, d) { X.impacto(pecho(d), FUEGO, 2.4); X.anillo(pie(d), FUEGO, 3); X.migas(pecho(d), 26, 7, .2); sacude(.10); },
    muere(e, d, m, u) { d.cae = t; if (GALLETA.has(u.id)) X.migas([d.x, 1.1, d.z], 16, 5, .18); X.polvo(pie(d), 6, 1.4, GALLETA.has(u.id) ? MIGA : TIERRA); },
    lanza(e, d, m, u) { d.hab = { t: t + e.pre, pre: e.pre }; if (m) { d.hdx = m.x - d.x; } di(d.x, d.alto * 1.02, d.z, u.d.hab, u.lado ? '#ffb7c9' : '#fff3cd', .9, 1.0); X.columna(pie(d), u.lado ? ROSA : ORO, .9, e.pre + .2); },
    hab(e, d, m, u, B) { HAB[e.id]?.(e, d, m, u, B); },
  };
  const HAB = {
    gnomo(e, d) { const [x, z] = casa(e.f, e.c); X.vuela([d.x + .4, d.alto * .85, d.z], [x, .4, z], e.vuelo, FUEGO, .55, true); X.impacto([x, .9, z], FUEGO, 2.2, e.vuelo); X.anillo([x, 0, z], FUEGO, 2.7, .5, e.vuelo); X.chispas([x, .8, z], FUEGO, 14, 7, .2, e.vuelo); if (e.est > 1) { X.fuego([x, 0, z], 2.0, 1.4 + e.est, e.vuelo); X.brasas([x, 0, z], FUEGO, 12, 2.6, 2, e.vuelo); } },
    silla(e, d, m) { if (!m) return; const p = pecho(m); for (const a of [.12, .62]) X.tajo([p[0], p[1], p[2] + .3], AZUL, 1.8, 0, a); X.impacto(p, AZUL, 1.7); if (e.est === 3) X.anillo(pie(m), AZUL, 3); d.salta = { t, x: m.x, z: m.z, d: .4 }; },
    galleta(e, d, m) { if (!m) return; X.impacto(pecho(m), ORO, 1.5); X.tajo(pecho(m), ORO, 1.6); X.migas(pecho(m), 8, 5, .16); d.da = { t: t - .03, dx: (m.x - d.x) / 2.6, dz: (m.z - d.z) / 2.6, cerca: 1.4 }; },
    sarrio(e, d, m) { if (!m) return; X.polvo(pie(m), 5, 1.4, TIERRA); X.impacto(pecho(m), ORO, 1.3); X.tajo([m.x, m.alto * .6, m.z + .3], ORO, 1.5); d.bote = { t, x0: d.vx ?? d.x, z0: d.vz ?? d.z, x: m.x, z: m.z }; d.vx = m.x; d.vz = m.z; },
    tambor(e, d) { const r = e.est === 3 ? 13 : 5.6; for (let i = 0; i < 3; i++) X.anillo(pie(d), i % 2 ? [.75, .25, 1] : ORO, r * (.6 + .2 * i), .55, i * .13); X.polvo(pie(d), 10, 2.6, TIERRA); X.impacto(pecho(d), ORO, 1.6); sacude(.12 + .06 * e.est); },
    rey(e, d) { const a = plano(e.de), b = plano(e.hasta); for (let i = 0; i < 9; i++) { const k = i / 8, p = [mez(a[0], b[0], k), 0, mez(a[2], b[2], k)]; X.polvo(p, 3, 1.3, TIERRA, k * e.d); X.pon({ en: k * e.d, d: .32, p: [p[0], 1.6, p[2]], v: [(R() - .5) * 2, .5, (R() - .5) * 2], r: .3, c: ORO, k: 0 }); if (i % 3 === 1) X.tajo([p[0], 1.5, p[2] + .5], ORO, 2, k * e.d); } X.anillo(b, ORO, 2.6, .4, e.d); sacude(.14); },
    ciervo(e, d, m) { if (!m) return; X.impacto(pecho(m), [1, .85, .5], 1.9); X.migas(pecho(m), 10, 5, .17); d.da = { t: t - .03, dx: (m.x - d.x) / 2.6, dz: (m.z - d.z) / 2.6, cerca: 1.3 }; },
    cabezon(e, d) { const a = [d.x, d.alto * .62, d.z], b = plano(e.hasta), l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = 10, abre = e.est === 3 ? [-.55, 0, .55] : [0]; for (const g of abre) { const c = Math.cos(g), s = Math.sin(g), v = [(b[0] - a[0]) * c - (b[2] - a[2]) * s, (b[0] - a[0]) * s + (b[2] - a[2]) * c]; X.rayo(a, [a[0] + v[0], .15, a[2] + v[1]], .62, .5 + .12 * e.est); for (let i = 1; i <= n; i++) { const k = i / n, p = [a[0] + v[0] * k, .05, a[2] + v[1] * k]; if (l * k > 22) break; X.fuego(p, .9, 1.1, .06 + k * .3); X.chispas([p[0], .4, p[2]], FUEGO, 3, 5, .17, .06 + k * .3); } } sacude(.10); },
    galleton(e, d) { const p = [d.x, 0, d.z + (d.lado ? 1.2 : -1.2)], r = e.est === 3 ? 6 : 3.6; X.anillo(p, ROSA, r, .6); X.anillo(p, ROSA, r * .65, .45, .07); X.polvo(p, 14, 3.4, [.80, .55, .60]); X.impacto([p[0], .6, p[2]], ROSA, 2.2); X.chispas([p[0], .6, p[2]], ROSA, 14, 8, .2); sacude(.28); },
    castillo(e, d) { const [x, z] = casa(e.f, e.c), p = [x, 0, z], r = e.r * 2.6 + .6; X.anillo(p, [1, .3, .15], r, e.d); X.anillo(p, ORO, r, .6, e.d); X.anillo(p, [1, .5, .2], r * .7, .5, e.d + .07); X.polvo(p, 18, 4.2, TIERRA, e.d); X.impacto([x, .5, z + .4], ORO, 2.4, e.d); X.migas([x, .4, z], 10, 6, .18, e.d); d.mazo = t + e.d; tics.push([t + e.d, () => sacude(.42)]); },
    ana(e, d) { const y = d.lado ? 0 : Math.PI; X.grito([d.x, 0, d.z], y); X.anillo(pie(d), ORO, 4, .5); X.impacto([d.x, 2.2, d.z], ORO, 2.4); for (let i = 0; i < 26; i++) { const g = (R() - .5) * 1.8 + y, w = 14 + R() * 10; X.pon({ en: R() * .35, d: .6 + R() * .3, p: [d.x, .6 + R() * 2.4, d.z], v: [Math.sin(g) * w, 1 + R() * 2, Math.cos(g) * w], r: .28, c: ORO, k: 0 }); } sacude(.34); },
  };

  // ---- una pieza quieta: espera, viene de arrastrarla o vuelve a su sitio ----
  const e0 = { x: 0, y: 0, z: 0, pos: 0, vuelta: 1, sq: 0, inc: 0, golpe: 0, brillo: 0, alfa: 1 };
  function trae(key, p, lado, x, z) { let d = D.get(key); if (d && d.id !== p.id) { deja(d); D.delete(key); d = null; } if (!d) { d = { key, uid: p.uid, id: p.id, lado, f: pide(p.id), x, z, y: 0, nace: t, th: -9, est: p.est, sordo: 0, alfa: 1 }; D.set(key, d); } d.lado = lado; if (d.est !== p.est) { d.est = p.est; d.sube = t; } d.alto = ALTO[p.id] * TALLA[p.est - 1] * (key[0] === 'b' ? .85 : 1); d.objetos = p.objetos; d.usada = true; d.b = null; d.toca = false; return d; }
  function pinta(d, n) { d.f.alto = d.alto; e0.x = d.x; e0.z = d.z; e0.y = Math.max(0, d.y); e0.alfa = d.alfa; d.f.pon(e0, t); if (d.alfa > .02 && n < 32) { K.corros.pon(n, d.x, 0, d.z, d.alfa * lim(1 - d.y / 7) * Math.min(1, d.alto / 3)); return n + 1; } return n; }
  const cero = () => { e0.sq = e0.inc = e0.golpe = e0.brillo = 0; e0.vuelta = 1; };
  function quieta(d, x, z, dt, ui, banco, fiesta) {
    cero(); const lleva = ui.lleva?.uid === d.uid && !ui.mirando; let y = 0; if (lleva) { x = ui.lleva.x; z = ui.lleva.z; y = .9; } const k = 1 - Math.exp(-dt * (lleva ? 30 : 15)), dx = (x - d.x) * k; d.x += dx; d.z += (z - d.z) * k; const antes = d.y; d.y += (y - d.y) * k; if (antes > .3 && d.y <= .3 && !lleva) { d.posa = t; X.polvo([d.x, 0, d.z], 5, 1.1, TIERRA); }
    const lejos = Math.hypot(x - d.x, z - d.z), v = t - (d.posa ?? -9), n = t - d.nace, s = t - (d.sube ?? -9); let q = 'quieto'; if (!lleva && lejos > .5) q = 'anda'; if (fiesta || s < 1.1 || n < .45) q = 'fiesta'; const [p, vu] = postura(d.id, banco ? 1 : d.lado, q, dx); e0.pos = p; e0.vuelta = vu;
    if (v < .6) e0.sq = .26 * Math.exp(-v * 9) * Math.cos(v * 24); if (n < .5) { e0.sq += .3 * Math.exp(-n * 8) * Math.cos(n * 20); e0.golpe = Math.exp(-n * 9); } if (s < 1.2) { e0.brillo = Math.exp(-s * 2); e0.golpe = Math.exp(-s * 7); d.y += Math.abs(Math.sin(s * 6)) * .5 * (1 - s / 1.2) * dt * 10; } if (fiesta) d.y = Math.abs(Math.sin(t * 6.5 + d.uid)) * .7; if (lleva) { e0.inc = Math.max(-.2, Math.min(.2, -dx * .4)); e0.brillo = .35; } if (ui.sobre === d.uid && !lleva) e0.golpe = Math.max(e0.golpe, .16); if (ui.objeto && ui.sobre === d.uid) e0.brillo = .8; d.alfa = 1; d.toca = !lleva;
  }
  // ---- una pieza en el combate ----
  function lucha(d, u, B, dt, G) {
    cero(); const [px, py, al] = B.sitio(u), [x, z] = mundo(px, py), dx = x - (d.lx ?? x), dz = z - (d.lz ?? z); d.lx = x; d.lz = z; const nx = x, nz = z; d.y = al; d.b = u; d.toca = u.viva; let q = 'quieto', vdx = dx; const anda = !!u.va; if (d.x === undefined) d.x = nx; const kk = 1 - Math.exp(-dt * 26); d.bx = mez(d.bx ?? nx, nx, kk); d.bz = mez(d.bz ?? nz, nz, kk); d.x = d.bx; d.z = d.bz; d.alfa = 1;
    const paso = t * (d.alto > 3.3 ? 13 : 17) + u.i; if (anda && u.viva) { q = 'anda'; if (!al) d.y += Math.abs(Math.sin(paso)) * (d.id === 'cabezon' ? .8 : .28); e0.sq = .05 * Math.cos(paso * 2); e0.inc = .04 * Math.sin(paso); if (Math.abs(dx) < Math.abs(dz) * .35 && !u.lado) vdx = 0; }
    const g = d.da; if (g && u.viva) { const v = t - g.t; if (v > -.16 && v < .3) { const k = (v < 0 ? -.45 * suave(-.16, -.02, v) : Math.exp(-v * 10) * (v < .05 ? v / .05 : 1)) * g.cerca * .95; d.x += g.dx * k; d.z += g.dz * k; if (v > -.10) { q = 'ataca'; vdx = g.dx; } e0.sq += v < 0 ? .08 : -.06 * k; } }
    const h = d.hab; if (h && u.viva) { const v = t - h.t, a = h.pre; if (v > -a && v < .75) { q = v < 0 ? 'alza' : 'ataca'; vdx = d.hdx || 0; e0.brillo = v < 0 ? suave(-a, 0, v) * .9 : .9 * Math.exp(-v * 5); e0.sq += v < 0 ? .10 * suave(-a, 0, v) : -.12 * Math.exp(-v * 7); d.crece = 1 + .16 * suave(-a, 0, v) * (1 - suave(.4, .75, v)); if (d.id === 'cabezon' && v > 0 && v < .6) e0.inc = .02 * Math.sin(t * 70) - .04; if (d.id === 'ciervo' && v > .1) q = 'fiesta'; } else d.crece = 1; }
    if (d.mazo) { const v = t - d.mazo; if (v > 0 && v < .5) e0.sq += .34 * Math.exp(-v * 9) * Math.cos(v * 26); }
    const s = d.salta; if (s) { const v = (t - s.t) / s.d; if (v < 1) { const k = Math.sin(v * Math.PI); d.x += (s.x - d.x) * k * .8; d.z += (s.z - d.z) * k * .8; d.y += k * 1.6; } } const b = d.bote; if (b) { const v = (t - b.t) / .16; if (v < 1) { d.x = mez(b.x0, b.x, v); d.z = mez(b.z0, b.z, v); d.y = 1.8 * Math.sin(v * Math.PI); q = 'ataca'; } else if (v < 2) { d.x = mez(b.x, d.bx, v - 1); d.z = mez(b.z, d.bz, v - 1); d.y = 1.2 * Math.sin((v - 1) * Math.PI); } else { d.bote = null; d.vx = d.vz = undefined; } }
    const w = t - d.th; if (w < .5) { e0.golpe = (d.fuerte ? .85 : .5) * Math.exp(-w * 16); if (u.viva) { e0.sq += (d.fuerte ? .20 : .07) * Math.exp(-w * 9) * Math.cos(w * 30); if (d.fuerte && w < .3) d.y += .7 * Math.sin(w / .3 * Math.PI); } } if (d.sordo > t && u.viva) { q = 'encaja'; e0.inc = .06 * Math.sin(t * 7 + u.i); } if (d.oculto > t) d.alfa = .25; if (u.gordo) d.alto *= 1 + Math.min(.55, .14 * u.gordo); const inf = t - (d.infla ?? -9); if (inf < .5) e0.sq -= .14 * Math.exp(-inf * 6) * Math.sin(inf * 30); d.alto *= d.crece || 1; if (d.ritmo > t && R() < dt * 5) X.brasas(pie(d), ORO, 1, 1.4, .1); if (u.quema && R() < dt * 9) X.brasas(pie(d), FUEGO, 1, 1.4, .1);
    if (G.fase === 'recoge' && u.viva) { q = 'fiesta'; d.y = Math.abs(Math.sin(t * 6.5 + u.i)) * .8; e0.sq = .08 * Math.cos(t * 13 + u.i * 2); }
    if (!u.viva) { q = 'cae'; const v = t - (d.cae || t); d.y = 1.6 * Math.max(0, Math.sin(lim(v / .32) * Math.PI)); d.z += (u.lado ? -.7 : .9) * lim(v / .32); e0.sq = .30 * Math.exp(-v * 8) * Math.cos(v * 22); e0.brillo = 0; d.alfa = d.comido ? 0 : 1 - suave(.75, 1.25, v); }
    const [p, vu] = postura(d.id, u.lado, q, vdx); e0.pos = p; e0.vuelta = vu;
  }
  // ---- la llegada: se abre un remolino al fondo y salen disparados, uno detrás de otro; las galletas sueltas llueven ----
  const espera = (i) => 1.05 + i * .13;
  function llegada(d, u, i, q, monte) { const [x, z] = casa(u.f, u.c), v = (q - (monte ? .4 + i * .16 : espera(i))) / (monte ? .32 : .5); d.lx = d.bx = x; d.lz = d.bz = z; cero(); d.alfa = v > 0 ? 1 : 0; d.b = u; d.toca = v > 1; const k = lim(v); if (monte) { d.x = x; d.z = z; d.y = 14 * (1 - k * k); } else { d.x = mez(PORTAL[0], x, k); d.z = mez(PORTAL[2], z, k); d.y = PORTAL[1] * (1 - k) + 3.4 * Math.sin(k * Math.PI); } if (k < 1) { d.toco = false; e0.sq = -.16; e0.pos = postura(d.id, 1, monte ? 'encaja' : 'fiesta')[0]; if (k > 0 && R() < .6) X.pon({ d: .3, p: [d.x, d.y + 1, d.z], v: [0, 0, 0], r: .3, c: monte ? MIGA : AZUL, k: 2 }); } else { if (!d.toco) { d.toco = true; d.cayo = t; const g = d.id === 'galleton' ? 2.2 : 1; X.polvo([x, 0, z], 7, 1.6 * g, TIERRA); X.anillo([x, 0, z], [1, .35, .2], 1.8 * g, .4); sacude(.05 * g); V.oye?.({ k: 'llega' }, u); } const w = t - d.cayo; e0.sq = .30 * Math.exp(-w * 9) * Math.cos(w * 24); e0.pos = postura(d.id, 1, 'quieto')[0]; } }
  // ---- los jugadores ----
  function camina(a, dt, n) {
    const dx = a.ax - a.x, dz = a.az - a.z, l = Math.hypot(dx, dz), v = Math.min(l, 9.5 * dt); cero(); if (l > .05) { a.x += dx / l * v; a.z += dz / l * v; if (Math.abs(dx) > .1) a.mira = dx > 0 ? -1 : 1; } const anda = l > .12, c = t - (a.cae ?? -9), f = t * 15; a.y = anda ? Math.abs(Math.sin(f)) * .35 : 0; e0.sq = anda ? .06 * Math.cos(f * 2) : 0; e0.inc = anda ? .05 * Math.sin(f) : 0; if (anda && R() < dt * 8) X.polvo([a.x, 0, a.z], 1, .5, TIERRA);
    if (c < .55) { a.y = 26 * (1 - lim(c / .55) ** 2); e0.sq = -.2; } else if (c < 1.4) e0.sq = .4 * Math.exp(-(c - .55) * 7) * Math.cos((c - .55) * 22); const g = a.id === 'galleta', baila = a.dice && t - a.dice.t < 1.8; if (baila) { a.y = Math.abs(Math.sin(t * 9)) * .6; } e0.pos = g ? (anda ? 1 : baila ? 2 : 0) : anda ? 2 : baila ? 4 : 0; e0.vuelta = g ? 1 : a.mira; a.f.alto = a.alto; e0.x = a.x; e0.y = a.y; e0.z = a.z; e0.alfa = 1; a.f.pon(e0, t); a.f.o.visible = true; if (n < 32) K.corros.pon(n++, a.x, 0, a.z, .55 * lim(1 - a.y / 9)); return n;
  }

  const V = {
    root, X, D, cam, real, mio, suyo, pantalla, suelo, quien, sacude, di, oye: null,
    get t() { return t; },
    /** El principio: cae el ciervo del cielo y las casillas se encienden en ola. */
    abre() { entra = 0; mio.cae = t + .55; mio.x = mio.ax = 0; mio.z = mio.az = 2.2; tics.push([t + 1.1, () => { X.anillo([0, 0, 2.2], ORO, 9, .8); X.anillo([0, 0, 2.2], [1, .5, .2], 5, .6); X.polvo([0, 0, 2.2], 22, 4.5, TIERRA); X.impacto([0, .6, 2.2], ORO, 3); X.chispas([0, .6, 2.2], ORO, 26, 10, .24); sacude(.6); V.ola = t; V.oye?.({ k: 'aterriza' }); }]); },
    vete(x, z) { mio.ax = Math.max(-12.6, Math.min(12.6, x)); mio.az = Math.max(-14.5, Math.min(5.2, z)); X.pon({ d: .4, p: [mio.ax, .08, mio.az], r: .8, c: VERDE, k: 3 }); },
    dice(quien, txt) { (quien ? suyo : mio).dice = { t, txt }; },
    cayo(uid) { const d = D.get('u' + uid); if (d) d.nace = t; },
    estrella(uid, est, deDonde) { tics.push([t + .05, () => { const d = D.get('u' + uid); if (!d) return; const c = est === 3 ? ORO : [.8, .92, 1]; X.columna(pie(d), c, 1.3 + .4 * est, 1); X.anillo(pie(d), c, 2 + est, .6); X.impacto(pecho(d), c, 1.4 + .5 * est); X.chispas(pecho(d), c, 10 * est, 6, .2); if (est === 3) { X.confeti(70, 12); sacude(.3); } for (const q of deDonde) if (q.sitio) { const [x, z] = q.sitio.banco != null ? asiento(q.sitio.banco) : casa(q.sitio.f, q.sitio.c); X.vuela([x, 1, z], [d.x, 1.2, d.z], .22, c, .4); } }]); },
    paso(dt, G, ui) {
      t += dt; entra += dt; for (let i = tics.length - 1; i >= 0; i--) if (t >= tics[i][0]) tics.splice(i, 1)[0][1]();
      const B = G.B, mira = ui.mirando && !(B && G.fase !== 'prepara') ? 1 : 0, ahora = mira + '|' + (B && G.fase !== 'prepara' ? 'b' : 'p'); camara(); J.vacia(); J.mirada(cam, -1); K.fondo.visible = K.hierba.visible = K.arena.visible = true; K.hierba.mat.u.uPaso = K.hierba.mat.u.uMalla = K.fondo.mat.u.uPaso = 0; X.paso(t, cam);
      for (const d of D.values()) d.usada = false; if (ahora[0] !== vista[0]) for (const [k, d] of [...D]) { deja(d); D.delete(k); } vista = ahora; let n = 0;
      const casas = K.uCas, luz = (f, c, col, k) => { const j = ((7 - f) * 7 + c) * 4; for (let i = 0; i < 3; i++) casas[j + i] += (col[i] - casas[j + i]) * Math.min(1, k); casas[j + 3] = Math.max(casas[j + 3], k); };
      const j = mira ? G.el : G.yo, pelea = B && !mira && G.fase !== 'prepara' && G.fase !== 'fin', fie = G.fase === 'fin' && G.ganador === 0;
      if (pelea) {
        if (B !== B0) { B0 = B; for (const d of D.values()) { d.lx = d.lz = d.bx = d.bz = undefined; d.da = d.hab = d.bote = d.salta = d.mazo = null; d.th = -9; d.sordo = d.oculto = d.ritmo = 0; d.cae = 0; d.comido = false; d.crece = 1; d.vx = undefined; } } const q = G.fase === 'llega' ? G.dura - G.queda : 9; let r = 0;
        if (G.fase === 'llega') { if (!G.monte && q < 2.6) { if (q > .15 && R() < dt * 26) { const a = R() * 6.28, w = 2.4 * R(); X.pon({ d: .5, p: [PORTAL[0] + Math.cos(a) * w, .3 + R() * 4, PORTAL[2] + Math.sin(a) * w * .5], v: [-Math.cos(a) * 3, 2, 0], r: .22, c: R() < .5 ? AZUL : ROSA, k: 2 }); X.pon({ d: .45, p: [0, .1, PORTAL[2]], r: 3.6 * (.6 + R() * .5), c: R() < .5 ? AZUL : [.6, .3, 1], k: 3 }); X.pon({ d: .4, p: PORTAL, r: 2.6, c: [.5, .6, 1], k: 6 }); X.columna([(R() - .5) * 3, 0, PORTAL[2]], AZUL, .7, .6); } if (!V.abrio) { V.abrio = true; sacude(.2); V.oye?.({ k: 'portal' }); } } } else V.abrio = false;
        // primero nacen todas (los golpes de este instante buscan a quien los recibe) y luego se cuenta lo ocurrido
        for (const u of B.U) { const [x, z] = casa(u.f, u.c); trae(clave(u), u, u.lado, x, z); } for (const e of B.ev.splice(0)) hecho(B, e, V.oye);
        B.U.forEach((u) => { const d = D.get(clave(u)); if (u.lado && q < 9) llegada(d, u, r++, q, G.monte); else if (q < 9) { const [x, z] = casa(u.f, u.c); quieta(d, x, z, dt, SIN, false, q < .7); d.lx = d.bx = d.x; d.lz = d.bz = d.z; d.b = u; } else lucha(d, u, B, dt, G); n = pinta(d, n); });
      } else {
        B0 = null; for (const [k, p] of j.mesa) { const [f, c] = k.split(',').map(Number), [x, z] = casa(f, c), d = trae((mira ? 'r' : 'u') + p.uid, p, 0, x, z); if (B0 === null && d.bx !== undefined) { d.bx = d.lx = undefined; d.cae = 0; } quieta(d, x, z, dt, ui, false, fie); n = pinta(d, n); luz(f, c, LUZ[PIEZAS[p.id].coste - 1], ui.lleva?.uid === p.uid ? .1 : .34); }
      }
      if (!mira || !pelea) j.banco.forEach((p, i) => { if (!p) return; const [x, z] = asiento(i), k = (mira ? 'r' : 'u') + p.uid; if (pelea && B.U.some((u) => !u.lado && u.uid === p.uid)) return; const d = trae(k, p, 0, x, z); quieta(d, x, z, dt, ui, true, fie); n = pinta(d, n); });
      for (const [k, d] of [...D]) if (!d.usada) { deja(d); D.delete(k); }
      if (ui.lleva && ui.destino?.f != null) luz(ui.destino.f, ui.destino.c, ui.destino.no ? [1, .2, .12] : [.35, 1, .6], .95); if (V.ola) { const w = t - V.ola; if (w < 1.6) for (let f = 0; f < 8; f++) for (let c = 0; c < 7; c++) { const [x, z] = casa(f, c), k = Math.exp(-(((Math.hypot(x, z - 2.2) - w * 15) / 1.9) ** 2)) * Math.exp(-w * .8); if (k > .03) luz(f, c, [1, .66, .18], k * 1.3); } } if (pelea && G.fase === 'llega' && !G.monte) { const q = G.dura - G.queda; for (let c = 0; c < 7; c++) for (let f = 0; f < 4; f++) luz(f, c, [1, .25, .2], .35 * suave(.3 + f * .15, .7 + f * .15, q) * (1 - suave(2.4, 3.1, q))); }
      K.arena.mat.u.uRed = ui.lleva ? 2.4 : pelea ? .55 : 1.25;
      // jugadores: cada uno en su tablero; en el combate, los dos en el mismo
      if (!mira) n = camina(mio, dt, n); else mio.f.o.visible = false; const junto = pelea && !G.monte && (G.fase !== 'llega' || G.dura - G.queda > .8); if (junto && !suyo.vino) { suyo.vino = true; suyo.x = PORTAL[0]; suyo.z = PORTAL[2]; suyo.ax = 8.6; suyo.az = -9; } if (!junto) suyo.vino = false; if (junto || mira) { if ((suyo.sig -= dt) < 0) { suyo.sig = 2 + R() * 4; suyo.ax = (R() - .5) * 18; suyo.az = mira ? 2 + R() * 2.5 : -13 + R() * 4; } n = camina(suyo, dt, n); } else suyo.f.o.visible = false;
      // orbes: se cogen pasando por encima
      if (!mira) for (const o of [...G.orbes]) { o.t0 ??= t; const [x, z] = mundo(o.x, o.y); if (t - o.t0 > .5 && Math.hypot(mio.x - x, mio.z - z) < 1.35) { X.impacto([x, .8, z], o.objeto ? AZUL : ORO, 1.8); X.chispas([x, .8, z], o.objeto ? AZUL : ORO, 16, 6, .2); G.coge(o.id); } }
      losas.pinta(!!ui.lleva, ui.lleva ? ui.destino?.banco ?? -1 : -1, lim((entra - .6) / .5)); K.corros.cierra(n); K.barras.cierra(0); for (let i = nums.length - 1; i >= 0; i--) if (t - nums[i].t > nums[i].d) nums.splice(i, 1);
      return cam;
    },

    // ---- lo que va encima, en 2D ----
    dibuja(g, w, h, G, ui) {
      g.clearRect(0, 0, w, h); const U = Math.min(w, h * 1.7778) / 100; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; const mira = ui.mirando && !(G.B && G.fase !== 'prepara'), alma = lim((entra - 1.3) / .4);
      montones(g, w, h, U, mira ? G.el : G.yo, -11.2, 3.4, -2.3, 0, alma); if (G.B && G.fase !== 'prepara' && !G.monte && !mira) montones(g, w, h, U, G.el, 11.2, -13, 2.3, 1, 1);
      if (!mira) for (const o of G.orbes) { const [x, z] = mundo(o.x, o.y), v = t - (o.t0 ?? t), y = v < .5 ? 5 * (1 - (v / .5) ** 2) : .75 + .15 * Math.sin(v * 4), a = pantalla(x, y, z, w, h), r = a[2] * .55, c = o.objeto ? ['#dff3ff', '#3f9bff', '#0c2f7a'] : ['#fff6cf', '#ffc13a', '#8a5206'], s = pantalla(x, 0, z, w, h); g.fillStyle = '#0006'; g.beginPath(); g.ellipse(s[0], s[1], r, r * .4, 0, 0, 7); g.fill(); let q = g.createRadialGradient(a[0], a[1], r * .4, a[0], a[1], r * 2.4); q.addColorStop(0, c[1] + 'aa'); q.addColorStop(1, c[1] + '00'); g.fillStyle = q; g.beginPath(); g.arc(a[0], a[1], r * 2.4, 0, 7); g.fill(); q = g.createRadialGradient(a[0] - r * .3, a[1] - r * .35, r * .1, a[0], a[1], r); q.addColorStop(0, c[0]); q.addColorStop(.5, c[1]); q.addColorStop(1, c[2]); g.fillStyle = q; g.beginPath(); g.arc(a[0], a[1], r, 0, 7); g.fill(); }
      const L = [...D.values()].filter((d) => d.alfa > .5 && (!d.b || d.b.viva)).sort((a, b) => a.z - b.z); if (alma > 0) { g.globalAlpha = alma; for (const d of L) barra(g, d, w, h, U, G); g.globalAlpha = 1; }
      for (const a of [mio, suyo]) if (a.f.o.visible && a.dice) { const v = t - a.dice.t; if (v > 2.2) { a.dice = null; continue; } const p = pantalla(a.x + K.uY[0] * 2, a.y + K.uY[1] * a.alto * 1.15, a.z + K.uY[2] * a.alto, w, h), k = v < .15 ? v / .15 : v > 2 ? (2.2 - v) / .2 : 1; g.save(); g.translate(p[0], p[1]); g.scale(k, k); g.font = `800 ${U * 1.7}px SairaSel, "Plus Jakarta Sans", sans-serif`; const m = g.measureText(a.dice.txt).width / 2 + U * 1; g.fillStyle = '#fffaf0'; g.strokeStyle = '#2a1a0a'; g.lineWidth = U * .22; g.beginPath(); g.moveTo(-U * .7, -U * .55); g.lineTo(0, U * .5); g.lineTo(U * .7, -U * .55); g.roundRect(-m, -U * 3.4, m * 2, U * 2.9, U * .9); g.stroke(); g.fill(); g.fillStyle = '#2a1a0a'; g.fillText(a.dice.txt, 0, -U * 1.9); g.restore(); }
      for (const q of nums) { const v = t - q.t, k = v / q.d, a = pantalla(q.x, q.y + 1.3 * (1 - Math.exp(-v * 3.2)), q.z, w, h), s = 1 + .9 * Math.exp(-v * 15); g.globalAlpha = 1 - suave(.7, 1, k); g.font = `800 ${U * 1.75 * q.s * s}px SairaSel, "Plus Jakarta Sans", sans-serif`; g.lineWidth = U * .34 * q.s; g.strokeStyle = '#1a0b10'; g.strokeText(q.txt, a[0], a[1]); g.fillStyle = q.c; g.fillText(q.txt, a[0], a[1]); } g.globalAlpha = 1;
    },
    objeto(g, id, x, y, s) { const i = HOJA.indexOf(id); if (i >= 0 && img.complete && img.naturalWidth) g.drawImage(img, i % 6 * 192, Math.floor(i / 6) * 192, 192, 192, x, y, s, s); },
  };
  const SIN = { lleva: null, sobre: null };
  // el oro que guarda cada uno, a la vista: un montón por cada 10, hasta cinco
  function montones(g, w, h, U, j, x, z, dz, lado, alma) {
    const n = Math.min(5, Math.floor(j.oro / 10)); (V.mon ||= [[], []]); const M = V.mon[lado]; for (let i = 0; i < 5; i++) { const s = M[i] ||= { k: 0 }; s.k += ((i < n ? 1 : 0) - s.k) * .16; const a = pantalla(x, 0, z + dz * i, w, h), r = a[2] * .62; g.globalAlpha = alma; g.strokeStyle = '#f2bd4b55'; g.lineWidth = U * .12; g.fillStyle = '#0b121466'; g.beginPath(); g.ellipse(a[0], a[1], r * 1.15, r * .6, 0, 0, 7); g.fill(); g.stroke(); if (s.k < .03) continue; const alto = 6; for (let c = 0; c < alto; c++) { const y = a[1] - r * .23 * c * s.k, xx = a[0] + Math.sin(c * 2.1 + i) * r * .07; g.fillStyle = '#7b4c08'; g.beginPath(); g.ellipse(xx, y + r * .13, r * .8 * s.k, r * .42 * s.k, 0, 0, 7); g.fill(); g.fillStyle = c === alto - 1 ? '#ffe28a' : '#e0a22c'; g.beginPath(); g.ellipse(xx, y, r * .8 * s.k, r * .42 * s.k, 0, 0, 7); g.fill(); if (c === alto - 1) { g.strokeStyle = '#b67a16'; g.lineWidth = U * .1; g.beginPath(); g.ellipse(xx, y, r * .52 * s.k, r * .26 * s.k, 0, 0, 7); g.stroke(); } } } g.globalAlpha = 1;
  }
  const ESTR = [[.5, 0], [.62, .34], [.98, .36], [.7, .58], [.8, .95], [.5, .74], [.2, .95], [.3, .58], [.02, .36], [.38, .34]];
  function estrella(g, x, y, s, c) { g.beginPath(); ESTR.forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s))); g.closePath(); g.lineWidth = s * .28; g.strokeStyle = '#1a0f04'; g.stroke(); g.fillStyle = c; g.fill(); }
  function barra(g, d, w, h, U, G) {
    const y = d.alto * .95, a = pantalla(d.x + K.uY[0] * y, d.y + K.uY[1] * y, d.z + K.uY[2] * y, w, h), u = d.b && G.B ? d.b : null, an = U * (4.6 + .35 * d.est), x = a[0] - an / 2, yy = a[1] - U * 1.5, al = U * .72, D0 = PIEZAS[d.id]; g.fillStyle = '#0a0f10'; g.beginPath(); g.roundRect(x - U * .1, yy - U * .1, an + U * .2, U * 1.22, U * .16); g.fill(); let v = 1, esc = 0, m = D0.mana[0] / D0.mana[1], max = D0.vida * [1, 1.8, 3.24][d.est - 1];
    if (u) { esc = G.B.escudo(u); max = u.vidaMax; const T = Math.max(max, u.vida + esc); v = Math.max(0, u.vida) / T; esc /= T; m = u.mana / u.manaMax; max = T; } d.rastro = Math.max(v, (d.rastro ?? v) - .012); g.fillStyle = '#ffd9a0'; g.fillRect(x, yy, an * Math.min(1, d.rastro), al); g.fillStyle = d.lado || (d.key[0] === 'r') ? '#d8392b' : d.id === 'ana' ? '#f2b02e' : '#3fbf43'; g.fillRect(x, yy, an * v, al); g.fillStyle = '#fff5'; g.fillRect(x, yy, an * v, al * .35); if (esc > 0) { g.fillStyle = '#eef4ffdd'; g.fillRect(x + an * v, yy, an * esc, al); } g.fillStyle = '#0007'; const paso = 300; for (let i = paso; i < max && max / paso < 40; i += paso) g.fillRect(x + an * i / max, yy, Math.max(.6, U * .05), i % 1500 ? al * .55 : al); g.fillStyle = '#12233a'; g.fillRect(x, yy + al + U * .06, an, U * .24); g.fillStyle = m > .98 ? '#bfe6ff' : '#3d92f0'; g.fillRect(x, yy + al + U * .06, an * lim(m), U * .24);
    const s = U * (d.est === 3 ? 1.35 : 1.15), c = ['#cf8a55', '#e6eef2', '#ffcf4d'][d.est - 1]; for (let i = 0; i < d.est; i++) estrella(g, a[0] + (i - d.est / 2) * s * .95, yy - s * 1.02, s, c); const O = d.objetos || []; O.forEach((id, i) => { const q = U * 1.35, ox = a[0] + (i - O.length / 2) * q * 1.06, oy = yy + U * 1.2; g.fillStyle = '#0a0f10'; g.fillRect(ox - U * .07, oy - U * .07, q + U * .14, q + U * .14); V.objeto(g, id, ox, oy, q); });
    if (u && d.sordo > t) for (let i = 0; i < 3; i++) { const q = t * 5 + i * 2.1; estrella(g, a[0] + Math.cos(q) * U * 1.7 - U * .4, yy - U * 2.4 + Math.sin(q) * U * .5, U * .8, '#ffe36b'); }
  }
  return V;
}
