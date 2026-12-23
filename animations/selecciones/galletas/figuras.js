// Los que se apuntan al campamento: el castillo con piernas, la cabeza, el gnomo y las sillas (con los modelos de ana/locuras.js), los amigos con uniforme y foto, y la guitarra de Ana.
//   castillo(E, L) → { g, pon({ pos, yaw, talla, fase, agacha }) }     cabezon(E, L) · gnomo(E, L) → grupo     sillas(E, L, n) → { o, set(i, { pos, yaw, cabeceo, ladeo, talla, fase, vivo }), sube(n) }
//   amigos(E, { url, T }) → { root, n, set(i, { pos, yaw, clip, t, ladeo, cabeceo, bota, estira }), flush() }     guitarra(E) → objeto: base de la caja en el origen, mástil hacia +Y, cuerdas hacia +Z
import { m4, trs, clamp } from '../engine/math.js';
import { box, cylinder, grid, merge, paint, torus, transform } from '../engine/shapes.js';
import { createPlayers } from '../people/players.js';
import { alHueso } from '../secretos/lucas-cosas.js';
import { ropaScout, sombreroScout, PANOLETA } from './scout.js';
import { panoleta } from './tablero.js';

const busca = (g, n) => { let r = null; const ve = (o) => { if (r) return; if (o.mat?.name === n) r = o; else o.children.forEach(ve); }; ve(g); return r; }, todos = (g, n, L = []) => { if (g.mat?.name === n) L.push(g); g.children.forEach((c) => todos(c, n, L)); return L; };
const copia = (E, o, mas) => E.obj({ geo: o.geo, mat: o.mat, bounds: o.bounds, static: false, ...mas });

export function castillo(E, L) {      // en metros del original: 1 = castillo de verdad, con la planta de los pies en y = 0
  const g = E.group(), cu = E.group(), pi = E.group({ scale: .95 }), patas = [], de = (n) => busca(L.monte, 'loc-' + n), ti = todos(L.monte, 'loc-tiras'), me = todos(L.monte, 'loc-media'), emp = me.find((o) => o.geo !== me[0].geo); g.add(cu, pi);
  for (const o of busca(L.monte, 'loc-terron').parent.children) cu.add(copia(E, o, { pos: [...o.pos], rot: [...o.rot] }));
  for (const s of [-1, 1]) { const cadera = E.group({ pos: [s * 10, 25.2, 0] }), rodilla = E.group({ pos: [0, -9.6, 0] }), tobillo = E.group({ pos: [0, -9.6, 0] }); cadera.add(copia(E, de('calzon')), copia(E, de('cinta')), rodilla); rodilla.add(copia(E, me[0]), copia(E, ti[0], { pos: [0, -9.6, 0] }), tobillo); tobillo.add(...(ti[1] ? [copia(E, ti[1])] : []), ...(emp ? [copia(E, emp)] : []), copia(E, de('alpargata')), copia(E, de('suela'))); pi.add(cadera); patas.push({ cadera, rodilla, tobillo, s }); }
  const pata = (p, dz, dy) => { const d = Math.min(19.1, Math.hypot(dz, dy)), a = Math.atan2(dz, dy), b = Math.acos(clamp(d / 19.2, -1, 1)); p.cadera.rot[0] = -(a + b); p.rodilla.rot[0] = 2 * b; p.tobillo.rot[0] = a - b; p.cadera.dirty = p.rodilla.dirty = p.tobillo.dirty = true; };
  return { g, pon({ pos, yaw = 0, talla = .034, fase = null, agacha = 0, ladeo = 0, patada = 0 }) {      // fase: baila, un paso por unidad · agacha 0–1: dobla las rodillas; 1,6: sentado en el suelo · patada 0–1: hasta dónde sube el pie
    g.pos = [...pos]; g.rot = [0, yaw, ladeo]; g.scale = talla; g.dirty = true; const f = fase === null ? 0 : Math.sin(fase * Math.PI); for (const p of patas) { const k = fase === null ? 0 : Math.max(0, f * p.s); pata(p, k * (4 + 13 * patada) + agacha * 7 + Math.max(0, agacha - 1) * 16, 18.6 - k * (5 + 13 * patada) - agacha * 9.5); }
    pi.pos[1] = -agacha * 9.5; pi.dirty = true; cu.pos[1] = 29.5 - agacha * 9.5 - (fase === null ? 0 : 1.1 * (1 - Math.abs(f))); cu.rot[2] = f * .06; cu.rot[0] = .10 * Math.min(1, agacha); cu.dirty = true; } };
}
export function cabezon(E, L) { const g = E.group(); g.add(copia(E, busca(L.campo, 'loc-busto2')), copia(E, busca(L.campo, 'loc-cachirulo2'))); return g; }
export function gnomo(E, L) { const g = E.group(); g.add(copia(E, busca(L.sala, 'loc-enano'))); return g; }
export function sillas(E, L, n) {
  const S = busca(L.monte, 'loc-silla'), M = new Float32Array(n * 16), D = new Float32Array(n * 4), o = E.obj({ geo: S.geo, mat: S.mat, instances: M, inst: D, cull: false, bounds: [0, 0, 0, 1e5], static: false }), r = [0, 0, 0];
  return { o, set(i, { pos, yaw = 0, cabeceo = 0, ladeo = 0, talla = 1.5, fase = 0, vivo = 0 }) { r[0] = cabeceo; r[1] = yaw; r[2] = ladeo; trs(M.subarray(i * 16, i * 16 + 16), pos, r, talla); D[i * 4] = fase; D[i * 4 + 1] = vivo; D[i * 4 + 2] = (i * .37) % 1; D[i * 4 + 3] = .5 * ladeo; }, sube(k = n) { o.visible = k > 0; if (k) o.setInstances(M, k, D); } };
}

// ---- los amigos ---- [nombre, imagen del repo, recorte cuadrado: x, y, lado]. La foto se imprime tal cual en la careta
const AMIGOS = [['Mati', 'mati/hero.jpg', 200, 8, 170], ['Lucas', 'jugadores/p2.jpg'], ['Alex', 'jugadores/p1.jpg'], ['Álvaro', 'alvaro/alvaro.jpg', 118, 48, 202], ['Pol', 'jugadores/p4.jpg']];
const imagen = (src) => new Promise((r) => { if (!src) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const recorte = (im, x, y, l) => { if (!im || l === undefined) return im; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, l, l, 0, 0, 512, 512); return c; };
const css = (c, k = 1) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, (v * k) ** (1 / 2.2)))).join()})`;
// uniforme sobre el atlas de las equipaciones: pecho, espalda, mangas, pantalón, medias y botas
function uniforme(g, _c, { name = '' } = {}, S = 1024) {
  g.setTransform(S / 1024, 0, 0, S / 1024, 0, 0); const azul = css([.225, .385, .56]), osc = css([.225, .385, .56], .55), mar = css([.020, .030, .066], 1.6); g.fillStyle = azul; g.fillRect(0, 0, 1024, 832); g.fillStyle = mar; g.fillRect(512, 576, 512, 256);
  g.strokeStyle = osc; g.lineWidth = 3; g.strokeRect(243, 60, 26, 520); g.fillStyle = '#e9e4d6'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(256, 120 + i * 80, 5, 0, 7); g.fill(); }
  for (const x of [96, 316]) { g.strokeRect(x, 200, 100, 118); g.beginPath(); g.moveTo(x, 236); g.lineTo(x + 50, 252); g.lineTo(x + 100, 236); g.stroke(); } g.fillStyle = css(PANOLETA.pano, 1.3); g.fillRect(100, 176, 92, 18); g.fillStyle = '#231507'; g.font = '700 15px Anton,Impact,sans-serif'; g.textAlign = 'center'; g.fillText(name.toUpperCase(), 146, 191);
  g.fillStyle = mar; g.fillRect(0, 832, 256, 192); g.fillStyle = css(PANOLETA.cenefa, 1.5); g.fillRect(0, 846, 256, 12); g.fillStyle = css(PANOLETA.pano, 1.2); g.fillRect(0, 862, 256, 12); g.fillStyle = css([.10, .045, .018]); g.fillRect(256, 832, 256, 192); g.setTransform(1, 0, 0, 1, 0, 0);
}
export async function amigos(E, { url = null, T }) {
  const n = AMIGOS.length, fotos = await Promise.all(AMIGOS.map(async ([, f, x, y, l]) => recorte(await imagen(url && url(f)), x, y, l))), people = AMIGOS.map(([name], i) => ({ name, photo: fotos[i], emoji: '🏕️', head: i % 6, country: { led: ['#ffd23f'] } }));
  const J = await createPlayers(E, { people, paintKit: uniforme, seed: 4 }), root = E.group(), P = J.pack, ropa = ropaScout(E, T), pano = E.mat({ name: 'pañoleta de amigo', side: 'double', surf: 'void surf(inout Surface s){ float n=noise(vOP*90.)*.5+noise(vOP*300.)*.5; s.albedo=vCol.rgb*vCol.rgb*(.75+.4*n); s.rough=.88; s.sheen=.35; s.sss=.15; s.ao=1.; }' });
  const gp = panoleta(), co = new Uint8Array(gp.position.length / 3 * 4); for (let i = 0; i < co.length; i++) co[i] = i % 4 === 3 ? 255 : Math.sqrt(gp.color[i] / 255) * 255; gp.color = co;
  const X = E.crew(P, { count: n, meshes: [{ geo: E.geo(alHueso(transform(gp, trs(m4(), [0, 1.505, .005], [.12, 0, 0], [.118, .20, .150])), P, 'Spine2')), mat: pano }] }), H = E.crew(P, { count: 2, meshes: [sombreroScout(P, ropa.mat, E, -.03)] }); root.add(J.root, X, H);
  const v = [0, 0, 0], r = [0, 0, 0];
  return { root, n, J, set(i, { pos, yaw = 0, clip = 'anthem', t = 0, clip2 = null, t2 = 0, blend = 0, ladeo = 0, cabeceo = 0, bota = 0, estira = 0, visible = true, mask = true }) { v[0] = pos[0]; v[1] = pos[1] + bota; v[2] = pos[2]; r[0] = cabeceo; r[1] = yaw; r[2] = ladeo; const q = { matrix: trs(m4(), v, r, estira ? [1 - estira * .5, 1 + estira, 1 - estira * .5] : 1), clip, t, clip2, t2, blend, visible, scale: 1 }; J.set(i, { ...q, mask }); X.set(i, q); if (i === 0 || i === 3) H.set(i ? 1 : 0, q); }, flush() { J.flush(); X.flush(); H.flush(); } };
}

export function guitarra(E) {
  const ancho = (v) => Math.sin(Math.PI * clamp(v, .004, .996)) ** .45 * (.148 + .046 * Math.cos(Math.PI * 2 * (v - .22) * 1.25)), AL = .48, F = .046, L = [], q = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s)), z = (g, c, a = 1) => L.push(paint(g, c, a));
  z(grid(16, 40, (u, v) => [(u * 2 - 1) * ancho(v), v * AL, F]), [1, 0, 0]); z(grid(16, 40, (u, v) => [(u * 2 - 1) * ancho(v), v * AL, -F], { flip: true }), [.6, 0, 0]); for (const s of [-1, 1]) z(grid(4, 40, (u, v) => [s * ancho(v), v * AL, (u * 2 - 1) * F * s * -1]), [.6, 0, 0]);
  z(q(cylinder(.043, .043, .002, 32), [0, .305, F], [Math.PI / 2, 0, 0]), [0, 0, 0]); z(q(torus(.051, .004, 36, 6), [0, .305, F + .0005], [Math.PI / 2, 0, 0], [1, .3, 1]), [.2, .5, 0]); z(q(box(.15, .020, .012), [0, .115, F + .006]), [.2, 0, 0]);
  z(q(box(.054, .40, .012), [0, .60, F + .006]), [.2, 0, 0]); z(q(box(.046, .33, .018), [0, .635, F - .008]), [.6, 0, 0]); z(q(box(.070, .17, .016), [0, .875, F - .010], [-.18, 0, 0]), [.6, 0, 0]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) z(q(cylinder(.007, .007, .03, 10), [s * .044, .83 + i * .045, F - .012], [0, 0, Math.PI / 2]), [0, 1, 0]);
  for (let i = 0; i < 6; i++) z(q(box(.0012, .69, .0012), [(i - 2.5) * .0085, .455, F + .0145]), [0, 1, 0]);
  return E.obj({ geo: E.geo(merge(L)), static: false, mat: E.mat({ name: 'guitarra', side: 'double', surf: 'void surf(inout Surface s){ float v=noise(vOP*vec3(190.,5.,60.)),m=fbm(vOP*9.); vec3 c=vCol.r>.8?mix(vec3(.62,.36,.13),vec3(.78,.50,.20),v):vCol.r>.4?mix(vec3(.17,.060,.020),vec3(.30,.115,.035),v):vCol.r>.1?vec3(.035,.018,.010):vec3(.008); if(vCol.g>.8){ c=vec3(.75,.70,.58); s.metal=.6; } else if(vCol.g>.3) c=mix(vec3(.45,.03,.03),vec3(.75,.55,.12),step(0.,sin(atan(vOP.x,vOP.y-.305)*40.))); s.albedo=c*(.8+.3*m); s.rough=.32; s.clear=.6; s.ao=1.; if(vCol.r<.05&&vCol.g<.05){ s.clear=0.; s.rough=1.; } }' }) });
}
