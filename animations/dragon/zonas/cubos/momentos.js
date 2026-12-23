// Pol, Joan y Ana dicen que sí a la Arenita. Una zona por amigo, con cortes dentro; segundos, cámara y actores en momentos-guion.js.
//   import { momentoCubos, planosMomentos } from './zonas/cubos/index.js';   motor({ zona: momentoCubos('/datos/', 'pol') })
// La carpeta de datos lleva además derrumbe.json, torre.json y sus losas: las hacen ../bloques/tools/derrumbe.mjs y malla.mjs --parche.
import { v } from '../../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../../motor/webgpu/comun.wgsl.js';
import { dragon as lee } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import { BRILLA, GALLETA, QUIENES, ap, gira, momento, por } from './momentos-guion.js';
import { HORAS, COMUN, DENSIDAD, AMBIENTE, PANORAMA, FONDO } from './cubos.wgsl.js';
import { alrededor, creaMundo, leeMundo, mapaDeNubes } from './mundo.js';
import { creaCubos, creaFiguras, pielPequena, soloPiel } from './vivos.js';

const FPS = 60, CARAS = 65536, LEJOS = [0, -900, 0], UNO = [1, 0, 0, 0, 1, 0, 0, 0, 1], recto = (g) => [0, Math.sin(g / 2), 0, Math.cos(g / 2)], json = (b) => JSON.parse(new TextDecoder().decode(b));
// Huesos de las personas, en el orden en que los trae su GLB
const CABEZA = 3, BRAZO = 8, ANTEBRAZO = 9, MUSLOS = [[6, 7, 'Muslo_L', 1], [10, 11, 'Muslo_R', -1]], PICO = 12;

/** Una galleta con pepitas, dibujo propio de 16 × 16 */
function galleta() {
  const T = new Uint8Array(1024), pepitas = [[4, 4], [9, 3], [12, 7], [6, 8], [10, 11], [4, 11], [8, 13]];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, y - 7.5); if (r > 7.6) continue; const pepita = pepitas.some(([a, b]) => x >= a && x <= a + 1 && y >= b && y <= b + 1), k = (r > 6.4 ? 0.78 : 1) * (0.93 + 0.07 * ((x * 7 + y * 13) % 3)); T.set([...(pepita ? [70, 40, 26] : [214, 150, 84]).map((c) => c * k), 255], (y * 16 + x) * 4); }
  return T;
}

/** Una figura con lo que manda el guion en cada fotograma: { clip: [nombre, segundo], viene: [nombre, segundo, cuánto], p, g, cabeza: [gira, agacha], brazo, paso, cae }. */
async function actor(url, { quien, fuera = [], solo, en }, dur, baja) {
  const n = Math.round(dur * FPS) + 2, Q = Array.from({ length: n }, (_, i) => en(Math.min(dur, i / FPS))), clips = [...new Set(Q.flatMap((q) => [q.clip[0], ...(q.viene?.[2] > 0 ? [q.viene[0]] : [])]))], LARGO = 8 * FPS;
  const L = Object.fromEntries(await Promise.all(clips.map(async (clip) => [clip, await lee(url(`${quien}-cubos.glb`), { fps: FPS, clip, dragon: { pos: Array(LARGO).fill([0, 0, 0]), quat: Array(LARGO).fill([0, 0, 0, 1]) } }, baja.cuenta)]))), f0 = L[clips[0]], { nh } = f0, m = nh * 12, H = new Float32Array(n * m);
  const suma = (o, [clip, s], k) => { const x = Math.min(LARGO - 1.01, Math.max(0, s * FPS)), i = Math.floor(x), f = x - i, h = L[clip].H; for (let j = 0; j < m; j++) H[o + j] += k * (h[i * m + j] * (1 - f) + h[(i + 1) * m + j] * f); };
  const eje = (nombre, [clip, s]) => L[clip].hueso(nombre)(s);
  // gira un hueso alrededor de c, dentro de la figura: H = R · (H − c) + c
  const mueve = (o, j, R, c, d = [0, 0, 0]) => { const h = o + j * 12, A = [0, 1, 2].map((r) => Array.from(H.subarray(h + r * 4, h + r * 4 + 4))); for (let k = 0; k < 4; k++) { const w = ap(R, [0, 1, 2].map((r) => A[r][k] - (k === 3 ? c[r] : 0))); for (let r = 0; r < 3; r++) H[h + r * 4 + k] = w[r] + (k === 3 ? c[r] + d[r] : 0); } };
  Q.forEach((q, f) => {
    const o = f * m, k = q.viene?.[2] || 0; suma(o, q.clip, 1 - k); if (k > 0) suma(o, q.viene, k); const manda = k > 0.5 ? q.viene : q.clip;
    if (q.cabeza?.some(Boolean)) mueve(o, CABEZA, por(gira([0, 1, 0], q.cabeza[0]), gira([1, 0, 0], q.cabeza[1])), eje('Cabeza', manda));
    if (q.brazo) { const c = eje('Brazo_R', manda), R = gira([1, 0, 0], -q.brazo); mueve(o, BRAZO, R, c); mueve(o, ANTEBRAZO, R, c); }
    if (q.paso) for (const [a, b, nombre, lado] of MUSLOS) { const c = eje(nombre, manda), R = gira([1, 0, 0], 0.95 * lado * q.paso); mueve(o, a, R, c); mueve(o, b, R, c); }
    if (q.cae) mueve(o, PICO, gira([1, 0, 0], -q.cae.gira), q.cae.mano, q.cae.d);
    for (let j = 0; j < nh; j++) mueve(o, j, gira([0, 1, 0], q.g), [0, 0, 0], q.p);
  });
  return { ...f0, H, nf: n, partes: f0.partes.filter((p) => !fuera.includes(p.nombre) && (!solo || solo.includes(p.nombre))), sitio: Q[0].p };
}

/** Las caras sueltas del guion: el bloque de arena, los trocitos, las cajas y la construcción que se cae */
function sueltas(G, D, blanca, tostada) {
  const centra = (caras) => caras.map(([p, u, w, uv, dibujo, fl]) => [p.map((x) => x - 0.5), u, w, uv, dibujo, fl & ~32]), C = D.caras.map(centra), S = Object.fromEntries(Object.entries(D.sueltos).map(([n, c]) => [n, centra(c)])), BL = G.bloque ? D.bloques : [], TODO = [255, 255, 255], EJES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const pinta = (w, caras, p, R, l, col = TODO, luz = 240) => { for (const [a, b, c, uv, dibujo, fl] of caras) w.cara(ap(R, a).map((x, i) => x * l + p[i]), ap(R, b).map((x) => x * l), ap(R, c).map((x) => x * l), dibujo, uv, col, fl, luz); };
  // Un bloque quieto da siempre las mismas caras: se guardan sus bytes, antes de caer y ya en el suelo
  const quietos = [new Map(), new Map()], fijo = (w, n, cual, b, q) => { let u = quietos[cual].get(n); if (!u) { const a = w.n * 32; pinta(w, C[b[4]], q ? q.p : [b[0] + 0.5, b[1] + 0.5, b[2] + 0.5], q ? q.R : UNO, 1); quietos[cual].set(n, w.u.slice(a, w.n * 32)); return; } w.u.set(u, w.n * 32); w.n += u.length / 32; };
  return {
    centro: G.centro || G.actores[0].en(0).p,
    pon(w, t) {
      const a = G.arena?.(t); if (a) pinta(w, S[a.dibujo || 'arena'], a.p, UNO, a.lado);
      for (const [p, l, col, g, tipo] of G.trozos(t)) {
        const R = gira([0.6, 0.64, 0.48], g), E = EJES.map((e) => ap(R, e.map((x) => x * l))), fl = tipo & BRILLA ? 2 : 0;
        if (!(tipo & GALLETA)) { w.cubo(p, ...E, blanca, col, fl, 240); continue; }
        // cuatro capas muy juntas: redonda y con grosor
        for (let i = 0; i < 4; i++) w.cubo(p.map((x, q) => x + E[1][q] * (i - 1.5) * 0.05), E[0], E[1].map((x) => x * 0.05), E[2], tostada, i === 0 || i === 3 ? col : col.map((x) => x * 0.7), fl | 32, 240, i === 0 ? 1 : i === 3 ? 2 : 3);
      }
      for (const [p, E, col, tipo] of G.cajas?.(t) || []) w.cubo(p, ...E, blanca, col, tipo === BRILLA ? 2 : 0, 240);
      if (G.paredes) for (const [p, col, luz] of G.paredes.lista) pinta(w, S[G.paredes.dibujo], p, UNO, t >= G.paredes.desde ? 1 : 0, col, luz);
      BL.forEach((b, n) => { const q = G.bloque(b, n, t); if (!q) fijo(w, n, 0, b); else if (q.quieto) fijo(w, n, 1, b, q); else pinta(w, C[b[4]], q.p, q.R, 1); });
    },
  };
}

export const momentoCubos = (base = 'datos/', quien = 'pol', { hora = 'tarde', ver = 380 } = {}) => {
  const G = momento(quien), { dur } = G, dra = (t) => ({ ...G.dragon.en(t), hasta: 99 });
  return {
    id: `momento-${quien}`, base,
    async carga({ url, baja }) {
      const n = Math.round(dur * FPS) + 2, t = Array.from({ length: n }, (_, i) => Math.min(dur, i / FPS)), cam = t.map((x) => G.camara(x)), D = G.dragon ? t.map(dra) : [], h = HORAS[G.dim === 'nether' ? 'nether' : hora];
      const pl = { fps: FPS, dur, camara: { pos: cam.map((c) => c[0]), target: cam.map((c) => c[1]), fov: cam.map((c) => c[2]) }, dragon: { pos: G.dragon ? D.map((d) => d.p) : t.map(() => LEJOS), quat: G.dragon ? D.map((d) => recto(d.g)) : t.map(() => [0, 0, 0, 1]) }, tramos: G.dragon ? [{ desde: -99, clip: 'vuela' }, { desde: -D[0].s, clip: G.dragon.clip }] : [] };
      const [cambios, derrumbe] = await Promise.all([G.cambios && baja(url(G.cambios)).then((b) => Object.fromEntries(json(b).losas.map((l) => [l.f.replace(/-[^-_]+\.gz$/, '.gz'), l]))), baja(url('derrumbe.json')).then(json)]);
      const [mundo, dr, ...figuras] = await Promise.all([leeMundo({ url, baja }, G.dim, pl.camara.pos.filter((_, i) => i % 30 === 0), ver, cambios || {}), G.dragon && lee(url('dragon.glb'), pl, baja.cuenta), ...G.actores.map((q) => actor(url, q, dur, baja))]); if (dr) dr.plano = pl;
      return { plano: pl, mundo, dr, figuras, derrumbe, partes: dr && pielPequena(dr), hora: h, solar: alrededor(h.sol, pl.camara), esol: h.luz, lejos: 1100, comun: COMUN(h, ver), densidad: DENSIDAD(h), diafragma: [[0, h.exposicion], [1, h.exposicion]] };
    },
    async monta(k) {
      const { L0, HDR, tex, capa, pinta, una, niveles, datos: { mundo, dr, figuras, partes, derrumbe, hora: h } } = k, X = GPUTextureUsage; k.pintado = PINTADO;
      const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(PANORAMA(h), [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie); k.pon(14, mapaDeNubes(k));
      const [suelo, criatura, vivas, pFon] = await Promise.all([creaMundo(k, mundo, h.luz[0] ? h.sol : null, CARAS), dr && creaDragon({ ...k, pinta: (code, ...r) => k.pinta(code.replaceAll('solMontana(', 'solConNube('), ...r) }, dr, { ambiente: AMBIENTE(false) }), creaFiguras(k, figuras), pinta(FONDO, capa(L0), { n: 'cielo de cubos', pro: 'mira' })]);
      const blanca = suelo.nueva(new Uint8Array(1024).fill(255)), piel = creaCubos(k, dr, partes, { quien: G.dragon ? dra : () => null, suelto: suelo.suelto, nueva: suelo.nueva, gana: G.dim === 'nether' ? 3.2 : 2, mas: sueltas(G, derrumbe, blanca, suelo.nueva(galleta())) });
      // la sombra móvil abarca a las figuras o lo que diga el guion; si el dragón está cerca, también a él
      const foco = { prepara(f) { const q = G.foco?.(f.t), s = figuras[0].sitio, p = f.foco.pos, d = G.dragon ? Math.hypot(...p.map((x, i) => x - s[i])) : 99; f.foco.pos = q ? q.p : d < 40 ? v.mezcla(p, s, 0.5) : s; f.foco.radio = q ? q.radio : d < 40 ? d / 2 + 9 : 9; } };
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
