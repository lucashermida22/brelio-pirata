// Pol, Joan y Ana dicen que sí a la Arenita. Una zona por amigo, con cortes dentro; segundos, cámara y actores en momentos-guion.js.
//   import { momentoCubos, planosMomentos } from './zonas/cubos/index.js';   motor({ zona: momentoCubos('/datos/', 'pol') })
// La carpeta de datos lleva además derrumbe.json, torre.json y sus losas: las hacen ../bloques/tools/derrumbe.mjs y malla.mjs --parche.
import { descanso } from '../../../../motor/webgpu/descanso.js';
import { v } from '../../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../../motor/webgpu/comun.wgsl.js';
import { dragon as lee } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import { BRILLA, GALLETA, QUIENES, ap, apunta, gira, momento, por } from './momentos-guion.js';
import { HORAS, COMUN, DENSIDAD, AMBIENTE, PANORAMA, FONDO } from './cubos.wgsl.js';
import { alrededor, creaMundo, leeMundo, mapaDeNubes } from './mundo.js';
import { creaCubos, creaFiguras, pielPequena, soloPiel } from './vivos.js';

const FPS = 60, CARAS = 65536, LEJOS = [0, -900, 0], UNO = [1, 0, 0, 0, 1, 0, 0, 0, 1], cuaternion = (g, x = 0, z = 0) => { const [a, b, c, d, e, f] = [g, x, z].flatMap((q) => [Math.sin(q / 2), Math.cos(q / 2)]), X = b * c, Y = a * d, Z = -a * c, W = b * d; return [X * f + Y * e, Y * f - X * e, Z * f + W * e, W * f - Z * e]; }, json = (b) => JSON.parse(new TextDecoder().decode(b));
// Huesos de las personas, en el orden en que los trae su GLB
const CABEZA = 3, BRAZO = 8, ANTEBRAZO = 9, MUSLOS = [[6, 7, 'Muslo_L', 1], [10, 11, 'Muslo_R', -1]], PICO = 12;

/** Una galleta con pepitas, dibujo propio de 16 × 16 */
function galleta() {
  const T = new Uint8Array(1024), pepitas = [[4, 4], [9, 3], [12, 7], [6, 8], [10, 11], [4, 11], [8, 13]];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, y - 7.5); if (r > 7.6) continue; const pepita = pepitas.some(([a, b]) => x >= a && x <= a + 1 && y >= b && y <= b + 1), k = (r > 6.4 ? 0.78 : 1) * (0.93 + 0.07 * ((x * 7 + y * 13) % 3)); T.set([...(pepita ? [70, 40, 26] : [214, 150, 84]).map((c) => c * k), 255], (y * 16 + x) * 4); }
  return T;
}

// Huesos del dragón: [hueso, último de los que lleva detrás, dónde está en reposo]
const CUELLO = [[19, 26, [0, 0.2, 2.0]], [20, 26, [0, 0.6, 3.0]], [22, 25, [0, 1.3, 4.8]]], TESTA = [23, 25, [0, 1.5, 5.7]], ZARPA = [27, 30, [0.6, -0.3, 1.4], [1.0, -2.7, 1.4]];

/** Una figura, o el dragón, con lo que manda el guion en cada fotograma: { clip: [nombre, segundo], viene: [nombre, segundo, cuánto], p, g, inclina, ladea, cabeza: [gira, agacha], brazo, coge: { brazo, d, k }, paso, cae, cuello, testa, zarpa }. */
async function actor(url, { quien, fuera = [], solo, en }, dur, baja) {
  const n = Math.round(dur * FPS) + 2, Q = Array.from({ length: n }, (_, i) => en(Math.min(dur, i / FPS))), clips = [...new Set(Q.flatMap((q) => [q.clip[0], ...(q.viene?.[2] > 0 ? [q.viene[0]] : [])]))], LARGO = 8 * FPS, total = clips.length * LARGO;
  // los clips que usa, uno detrás de otro, en una sola lectura
  const f0 = await lee(url(quien === 'dragon' ? 'dragon.glb' : `${quien}-cubos.glb`), { fps: FPS, clip: clips[0], dragon: { pos: Array(total).fill([0, 0, 0]), quat: Array(total).fill([0, 0, 0, 1]) }, tramos: [{ desde: -99, clip: clips[0] }, ...clips.map((clip, i) => ({ desde: i * 8, clip }))] }, baja.cuenta), { nh, H: B } = f0, m = nh * 12, H = new Float32Array(n * m), donde = (clip, s) => clips.indexOf(clip) * LARGO + Math.min(LARGO - 1.01, Math.max(0, s * FPS));
  const suma = (o, [clip, s], k) => { const x = donde(clip, s), i = Math.floor(x), f = x - i; for (let j = 0; j < m; j++) H[o + j] += k * (B[i * m + j] * (1 - f) + B[(i + 1) * m + j] * f); };
  const eje = (nombre, [clip, s]) => f0.hueso(nombre)(donde(clip, s) / FPS), va = (o, j, [x, y, z]) => [0, 4, 8].map((r) => { const h = o + j * 12 + r; return H[h] * x + H[h + 1] * y + H[h + 2] * z + H[h + 3]; });
  // gira un hueso alrededor de c, dentro de la figura: H = R · (H − c) + c + d
  const mueve = (o, j, R, c, d = [0, 0, 0]) => { const h = o + j * 12; for (let k = 0; k < 4; k++) { const w = k === 3, x = H[h + k] - (w ? c[0] : 0), y = H[h + 4 + k] - (w ? c[1] : 0), z = H[h + 8 + k] - (w ? c[2] : 0); for (let r = 0; r < 3; r++) H[h + r * 4 + k] = R[r * 3] * x + R[r * 3 + 1] * y + R[r * 3 + 2] * z + (w ? c[r] + d[r] : 0); } };
  const dobla = (o, [a, b, reposo], [gy, gx, gz = 0], k) => { const c = va(o, a, reposo), R = por(gira([0, 1, 0], gy * k), por(gira([1, 0, 0], gx * k), gira([0, 0, 1], gz * k))); for (let j = a; j <= b; j++) mueve(o, j, R, c); };
  // el brazo llega hasta la punta estirándose como goma; la zarpa conserva su tamaño
  const alarga = (o, { punta, hombro, k, talla = 1 }) => {
    const [a, b, r0, r1] = ZARPA, c0 = va(o, a, r0), w0 = va(o, b, r1), p = w0.map((x, i) => x + (punta[i] - x) * k), c1 = hombro || c0, V = v.menos(w0, c0), W = v.menos(p, c1), L = Math.hypot(...V), M = Math.hypot(...W), e = V.map((x) => x / L), f = W.map((x) => x / M), x = v.cruz(e, f), s = Math.hypot(...x), R = s < 1e-5 ? UNO : gira(x.map((q) => q / s), Math.atan2(s, v.punto(e, f))), T = UNO.map((u, i) => u * talla + (M / L - talla) * e[Math.floor(i / 3)] * e[i % 3]), S = por(R, T), Z = R.map((u) => u * talla);
    for (let j = a; j < b; j++) mueve(o, j, S, c0, c1.map((q, i) => q - c0[i])); mueve(o, b, Z, w0, p.map((q, i) => q - w0[i]));
  };
  const pausa = descanso();
  for (const [f, q] of Q.entries()) {
    if (pausa.toca) await pausa(); const o = f * m, k = q.viene?.[2] || 0; suma(o, q.clip, 1 - k); if (k > 0) suma(o, q.viene, k); const manda = k > 0.5 ? q.viene : q.clip;
    if (q.cabeza?.some(Boolean)) mueve(o, CABEZA, por(gira([0, 1, 0], q.cabeza[0]), gira([1, 0, 0], q.cabeza[1])), eje('Cabeza', manda));
    if (q.brazo) { const c = eje('Brazo_R', manda), R = gira([1, 0, 0], -q.brazo); mueve(o, BRAZO, R, c); mueve(o, ANTEBRAZO, R, c); }
    if (q.coge?.k > 0) { const c = eje('Brazo_R', manda), R = apunta(q.coge.brazo, q.coge.d, q.coge.k); mueve(o, BRAZO, R, c); mueve(o, ANTEBRAZO, R, c); }      // el brazo derecho, que en el clip va hacia brazo, hacia d
    if (q.paso) for (const [a, b, nombre, lado] of MUSLOS) { const c = eje(nombre, manda), R = gira([1, 0, 0], 0.95 * lado * q.paso); mueve(o, a, R, c); mueve(o, b, R, c); }
    if (q.cae) mueve(o, PICO, gira([1, 0, 0], -q.cae.gira), q.cae.mano, q.cae.d);
    if (q.cuello) for (const h of CUELLO) dobla(o, h, q.cuello, 1 / 3);
    if (q.testa) dobla(o, TESTA, q.testa, 1);
    const R = por(gira([0, 1, 0], q.g), por(gira([1, 0, 0], q.inclina || 0), gira([0, 0, 1], q.ladea || 0))); for (let j = 0; j < nh; j++) mueve(o, j, R, [0, 0, 0], q.p);
    if (q.zarpa?.k > 0) alarga(o, q.zarpa);
  }
  return { ...f0, H, nf: n, Q, partes: f0.partes.filter((p) => !fuera.includes(p.nombre) && (!solo || solo.includes(p.nombre))), sitio: Q[0].p };
}

/** El dibujo del portal: remolino morado de 16 × 16 que casa por los bordes */
const remolino = () => { const o = new Uint8Array(1024), d = Math.PI / 8; for (let i = 0; i < 256; i++) { const x = i & 15, y = i >> 4, k = 0.5 + 0.22 * Math.sin(x * d + 1.6 * Math.sin(y * d)) + 0.2 * Math.sin(2 * y * d - x * d + 1.2 * Math.cos(x * d)) + 0.08 * Math.sin(5 * x * d + 3 * y * d); o.set([70 + 120 * k, 14 + 60 * k * k, 150 + 105 * k, 255].map((v) => Math.max(0, Math.min(255, v))), i * 4); } return o; };

/** Las caras sueltas del guion: el bloque de arena, los trocitos, las cajas y la construcción que se cae */
function sueltas(G, D, blanca, tostada, morada) {
  const centra = (caras) => caras.map(([p, u, w, uv, dibujo, fl]) => [p.map((x) => x - 0.5), u, w, uv, dibujo, fl & ~32]), C = D.caras.map(centra), S = Object.fromEntries(Object.entries(D.sueltos).map(([n, c]) => [n, centra(c)])), BL = G.bloque ? D.bloques : [], TODO = [255, 255, 255], EJES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const pinta = (w, caras, p, R, l, col = TODO, luz = 240, mas = 0) => { for (const [a, b, c, uv, dibujo, fl] of caras) w.cara(ap(R, a).map((x, i) => x * l + p[i]), ap(R, b).map((x) => x * l), ap(R, c).map((x) => x * l), dibujo, uv, col, fl | mas, luz); };
  // Uno que cae solo cambia de sitio y de giro: lo demás de cada cara se copia ya escrito. Son miles a la vez
  const moldes = C.map(() => null), cae = (w, cual, p, R) => {
    const caras = C[cual]; if (w.n + caras.length > w.max) return; let m = moldes[cual]; if (!m) { const a = w.n; pinta(w, caras, p, R, 1); moldes[cual] = w.u.slice(a * 32, w.n * 32); return; }
    w.u.set(m, w.n * 32); const x = (p[0] - w.g.x) * 64, y = p[1] * 64, z = (p[2] - w.g.z) * 64, d = w.v, r = (q, i) => R[i * 3] * q[0] + R[i * 3 + 1] * q[1] + R[i * 3 + 2] * q[2], c = (q) => Math.max(-127, Math.min(127, Math.round(q * 64)));
    for (const [a, u, v] of caras) { const n = w.n++, o = n * 32; w.h[n * 16] = Math.round(x + r(a, 0) * 64); w.h[n * 16 + 1] = Math.round(y + r(a, 1) * 64); w.h[n * 16 + 2] = Math.round(z + r(a, 2) * 64); for (let i = 0; i < 3; i++) { d.setInt8(o + 6 + i, c(r(u, i))); d.setInt8(o + 9 + i, c(r(v, i))); } }
  };
  // Un bloque quieto da siempre las mismas caras: se guardan sus bytes, antes de caer y ya en el suelo. Van contados desde el centro de la lista (w.g): si cambia, no valen
  const quietos = [new Map(), new Map(), new Map()]; let centro = ''; const fijo = (w, n, cual, b, q) => { let u = quietos[cual].get(n); if (!u) { const a = w.n * 32; pinta(w, C[b[4]], q ? q.p : [b[0] + 0.5, b[1] + 0.5, b[2] + 0.5], q ? q.R : UNO, 1); quietos[cual].set(n, w.u.slice(a, w.n * 32)); return; } w.u.set(u, w.n * 32); w.n += u.length / 32; };
  return {
    centro: G.centro || G.actores[0].en(0).p,
    pon(w, t) {
      const g = `${w.g.x},${w.g.z}`; if (g !== centro) { centro = g; for (const m of quietos) m.clear(); }
      const a = G.arena?.(t); if (a) pinta(w, S[a.dibujo || 'arena'], a.p, UNO, a.lado);
      for (const [p, l, col, g, tipo] of G.trozos(t)) {
        const R = gira([0.6, 0.64, 0.48], g), E = EJES.map((e) => ap(R, e.map((x) => x * l))), fl = tipo & BRILLA ? 2 : 0;
        if (!(tipo & GALLETA)) { w.cubo(p, ...E, blanca, col, fl, 240); continue; }
        // cuatro capas muy juntas: redonda y con grosor
        for (let i = 0; i < 4; i++) w.cubo(p.map((x, q) => x + E[1][q] * (i - 1.5) * 0.05), E[0], E[1].map((x) => x * 0.05), E[2], tostada, i === 0 || i === 3 ? col : col.map((x) => x * 0.7), fl | 32, 240, i === 0 ? 1 : i === 3 ? 2 : 3);
      }
      for (const [p, E, col, tipo] of G.cajas?.(t) || []) w.cubo(p, ...E, blanca, col, tipo === BRILLA ? 2 : 0, 240);
      for (const [p, l, col] of G.luces?.(t) || []) w.cubo(p, [l, 0, 0], [0, l / 5, 0], [0, 0, l], blanca, col, 2, 240);
      for (const [d, p, col, luz, l, R] of G.fijos?.(t) || []) { if (S[d]) { pinta(w, S[d], p, R || UNO, l, col, luz); continue; } const k = l * (0.86 + 0.14 * Math.sin(t * 2.6 + p[1] * 1.7 + (p[0] + p[2]) * 0.9)), z = d === 'portalZ'; if (l) w.cubo(p, [z ? l : 0.12, 0, 0], [0, l, 0], [0, 0, z ? 0.12 : l], morada, col.map((x) => x * k), 2, 240); }
      if (G.paredes) for (const [p, col, luz] of G.paredes.lista) pinta(w, S[G.paredes.dibujo], p, UNO, t >= G.paredes.desde ? 1 : 0, col, luz);
      BL.forEach((b, n) => { const q = G.bloque(b, n, t); if (!q) fijo(w, n, 0, b); else if (q.quieto) fijo(w, n, q.quieto, b, q); else cae(w, b[4], q.p, q.R); });
    },
  };
}

export const momentoCubos = (base = 'datos/', quien = 'pol', { hora = 'tarde', ver = 380 } = {}) => {
  const G = momento(quien), { dur } = G, suyo = G.actores.find((q) => q.quien === 'dragon'), dra = suyo && ((t) => ({ ...suyo.en(Math.min(dur, t)), hasta: 99 }));
  return {
    id: `momento-${quien}`, base,
    async carga({ url, baja }) {
      const n = Math.round(dur * FPS) + 2, t = Array.from({ length: n }, (_, i) => Math.min(dur, i / FPS)), cam = t.map((x) => G.camara(x)), h = HORAS[G.dim === 'nether' ? 'nether' : hora];
      const pl = { fps: FPS, dur, camara: { pos: cam.map((c) => c[0]), target: cam.map((c) => c[1]), fov: cam.map((c) => c[2]) }, dragon: { pos: t.map(() => LEJOS), quat: t.map(() => [0, 0, 0, 1]) }, tramos: [] };
      const [cambios, derrumbe] = await Promise.all([G.cambios && baja(url(G.cambios)).then((b) => Object.fromEntries(json(b).losas.map((l) => [l.f.replace(/-[^-_]+\.gz$/, '.gz'), l]))), baja(url('derrumbe.json')).then(json)]);
      const [mundo, ...todos] = await Promise.all([leeMundo({ url, baja }, G.dim, pl.camara.pos.filter((_, i) => i % 30 === 0), ver, cambios || {}), ...G.actores.map((q) => actor(url, q, dur, baja))]), dr = todos[G.actores.indexOf(suyo)], figuras = todos.filter((q) => q !== dr);
      if (dr) { pl.dragon = { pos: dr.Q.map((q) => q.p), quat: dr.Q.map((q) => cuaternion(q.g, q.inclina, q.ladea)) }; dr.plano = pl; }
      return { plano: pl, mundo, dr, figuras, derrumbe, partes: dr && pielPequena(dr), hora: h, solar: alrededor(h.sol, pl.camara), esol: h.luz, lejos: 1100, comun: COMUN(h, ver), densidad: DENSIDAD(h), diafragma: [[0, h.exposicion], [1, h.exposicion]] };
    },
    async monta(k) {
      const { L0, HDR, tex, capa, pinta, una, niveles, datos: { mundo, dr, figuras, partes, derrumbe, hora: h } } = k, X = GPUTextureUsage; k.pintado = PINTADO;
      const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(PANORAMA(h), [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie); k.pon(14, mapaDeNubes(k));
      const [suelo, criatura, vivas, pFon] = await Promise.all([creaMundo(k, mundo, h.luz[0] ? h.sol : null, CARAS), dr && creaDragon({ ...k, pinta: (code, ...r) => k.pinta(code.replaceAll('solMontana(', 'solConNube('), ...r) }, dr, { ambiente: AMBIENTE(false) }), creaFiguras(k, figuras), pinta(FONDO, capa(L0), { n: 'cielo de cubos', pro: 'mira' })]);
      const blanca = suelo.nueva(new Uint8Array(1024).fill(255)), piel = creaCubos(k, dr, partes, { quien: dra || (() => null), suelto: suelo.suelto, nueva: suelo.nueva, gana: G.dim === 'nether' ? 4.4 : 2, mas: sueltas(G, derrumbe, blanca, suelo.nueva(galleta()), suelo.nueva(remolino())) });
      // la sombra móvil abarca a las figuras o lo que diga el guion; si el dragón está cerca, también a él
      const foco = { prepara(f) { const q = G.foco?.(f.t), s = figuras[0].sitio; f.foco.pos = q ? q.p : s; f.foco.radio = q ? q.radio : 9; } };
      return [criatura && soloPiel(criatura), foco, piel, vivas, suelo, { opaco(q) { q.setPipeline(pFon); q.draw(3); } }];
    },
  };
};
/** Los planos de los tres, en orden, para pelicula.js: cada corte del guion es un plano y los de un amigo comparten zona. golpes: { nombre: segundo contado desde el plano } */
export const planosMomentos = (base, mas) => Object.keys(QUIENES).flatMap((quien) => {
  const { planos, golpes } = momento(quien), zona = momentoCubos(base, quien, mas), L = [];
  for (const p of planos) { if (p.corta || !L.length) L.push({ nombre: `La Arenita, ${quien}: ${p.nombre}`, zona, dur: 0, desde: p.desde, golpes: {} }); L.at(-1).dur += p.dur; }
  for (const [n, s] of Object.entries(golpes)) { const p = L.findLast((q) => s >= q.desde - 1e-6); p.golpes[n] = s - p.desde; }
  return L;
});
