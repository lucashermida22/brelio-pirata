// Lo que comparten las escenas de los memes: piezas 3D que se montan la primera vez que hacen falta, rótulos, sonidos y utilidades de cámara.
import './memes.css';
import { m4, mulM, lerp, clamp, smooth, wobble } from '../engine/math.js';
import { freno, sonando as despiertos } from '../reloj.js';
import { createAmigos, createMuleta, apoyo } from './cuerpos.js';
import { createTiburon } from './tiburon.js';
import * as C from './cosas.js';
import * as F from './fuego.js';
const SON = Object.fromEntries(Object.entries(import.meta.glob('../assets/memes-*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.match(/memes-(\w+)\.mp3/)[1], v]));

export function createKit(o) {
  const { E, M, S, X, ctx, au } = o, root = E.group(), hechas = new Map(), sonando = new Set(); let capa = null, guia = null, dormidas = [];
  const arranca = (a) => freno.luego(() => { if (sonando.has(a)) a.play?.().catch(() => {}); }), manda = (a, desde) => { if (a) guia = { a, desde, u: K.u || 0 }; return a; };      // guia: la música que lleva el compás de la escena
  const pieza = (k, f) => { if (!hechas.has(k)) hechas.set(k, (async () => { const r = await f(); const n = r.root || r; root.add(n); n.visible = false; return r; })()); return hechas.get(k); };
  const K = {
    ...o, root, C, F, apoyo,
    // piezas
    amigos: () => pieza('amigos', () => createAmigos(E, X.jug, o.url)), muleta: () => pieza('muleta', () => createMuleta(E)), tiburon: () => pieza('tiburon', () => createTiburon(E)),
    aleta: async () => { const T = await K.tiburon(); return pieza('aleta', () => T.aleta); }, montana: () => pieza('montana', () => C.createMontana(E)), moto: () => pieza('moto', () => C.createMoto(E)),
    rueda: async () => { const m = await K.moto(); return pieza('rueda', () => { const g = E.group(); g.add(m.suelta); return g; }); },
    trozos: (k, p) => pieza('trozos ' + k, () => C.createTrozos(E, p)), polvo: (k, p) => pieza('polvo ' + k, () => F.createPolvo(E, p)), onda: (k = '', p) => pieza('onda ' + k, () => C.createOnda(E, p)), explosion: (k = '', p) => pieza('explosion ' + k, () => F.createExplosion(E, p)), rampa: () => pieza('rampa', () => C.createRampa(E)), hongo: (p) => pieza('hongo', () => F.createHongo(E, p)), letras: (k, l) => pieza('letras ' + k, () => C.createLetras(E, l)), pieza,
    apaga() { for (const n of root.children) n.visible = false; },
    ve(p, v = true) { const n = p.root || p; if (n.visible !== v) n.visible = v; },
    // rótulos: DOM por encima del 3D. Se quitan solos al acabar la escena
    rotulo(cls, ...trozos) { if (!capa || !capa.isConnected) { capa = document.createElement('div'); capa.className = 'mm'; (ctx.fx || document.body).append(capa); } const e = document.createElement('div'); e.className = 'mm-r ' + cls; for (const t of trozos) { if (typeof t === 'string') { const b = document.createElement('b'); b.textContent = t; e.append(b); } else e.append(t); } capa.append(e); return e; },
    quita(e) { if (!e) return; e.classList.add('fuera'); setTimeout(() => e.remove(), 400); },
    limpia() { capa?.remove(); capa = null; for (const a of sonando) { try { a.pause(); } catch {} } sonando.clear(); guia = null; K.u = 0; },
    // sonidos propios (assets/memes-*.mp3) y canciones del repo; todo se corta al terminar la escena
    suena(k, { gain = .9, desde = 0 } = {}) { if (!SON[k]) return; const a = new Audio(SON[k]); a.volume = clamp(gain); a.currentTime = desde; sonando.add(a); arranca(a); a.onended = () => sonando.delete(a); return a; },
    // la música de una escena: si va encima de la película, la de la película baja hasta que acaba (seg)
    banda(k, { gain = .85, desde = 0, seg = 0 } = {}) { if (seg) K.baja(seg); return manda(K.suena(k, { gain, desde }), desde); }, baja(seg) { o.au.duck?.(1, seg); },
    para(a, seg = .3) { if (!a) return; if (guia?.a === a) guia = null; const v = a.volume, t0 = performance.now(), f = () => { const k = (performance.now() - t0) / (seg * 1000); if (k >= 1) { a.pause(); sonando.delete(a); } else { a.volume = v * (1 - k); setTimeout(f, 30); } }; f(); },
    // segundo de la escena que se está oyendo, para que la imagen vaya con la música (reloj.js), y la música al segundo u
    oye: () => (guia && !guia.a.paused && !guia.a.seeking && guia.a.readyState > 2 && guia.a.currentTime > guia.desde ? guia.a.currentTime - guia.desde + guia.u : null), suenaEn(u) { if (guia) guia.a.currentTime = Math.max(0, u - guia.u + guia.desde); },
    async cancion(k, { gain = .8, desde = 0 } = {}) { const a = await ctx.audio?.(k); if (!a || !ctx.isOpen()) return; a.volume = clamp(gain); try { a.currentTime = desde; } catch {} sonando.add(a); arranca(a); return manda(a, desde); },
    // rótulos de la retransmisión: se apartan mientras una escena roba el plano
    tele(v) { const r = document.querySelector('.nh'); if (r) { r.style.transition = 'opacity .2s'; r.style.opacity = v ? '' : '0'; } },
    // jugadores
    n: M.elenco.length, jug(i, s) { const q = X.jug?.bodies.state[i]; if (!q) return; const r = { ...s }; if (!r.matrix) { const p = r.pos || q.pos, k = r.scale ?? q.scale ?? 1; r.matrix = C.coloca(m4(), p, r.yaw ?? q.yaw, 0, 0, [0, 0, 0], k); } X.jug.set(i, r); }, flush() { X.jug?.flush(); }, sitio: (i) => { if (K.win && K.base?.[i]) return [...K.base[i].pos]; const s = M.F.slots?.[i]; return s ? [s.x, 0, s.z] : [(i - (M.elenco.length - 1) / 2) * .66, 0, 8]; },
    // plano fijo de frente en el que caben todos los jugadores
    frente(u, { y = 1.15, aire = 1.2, fov = 38, sube = 0 } = {}) { const w = (K.n - 1) * .33 + aire, d = Math.max(4.6, w / (Math.tan(fov * Math.PI / 360) * 1.7)); return { pos: [Math.sin(u * .3) * .5, y - .2, (K.win ? 1.2 : 8.4) + d], target: [0, y + sube, K.win ? 0 : 8], fov, roll: 0, focus: 0, aperture: 0, near: .1, far: 1500 }; },
    por: (a, b) => mulM(m4(), a, b),
    luces(P = [], L = []) { E.points = [...(E.points || []), ...P]; if (L.length) E.lights = [...E.lights, ...L].slice(0, 8); },
    // cámara: plano entre dos tomas con suavizado, y temblor
    toma: (k, a, b) => { const m = smooth(0, 1, k), q = (u, v) => (Array.isArray(u) ? u.map((x, i) => lerp(x, v[i], m)) : lerp(u ?? 0, v ?? u ?? 0, m)); return { pos: q(a.pos, b.pos), target: q(a.target, b.target), fov: q(a.fov, b.fov), roll: q(a.roll || 0, b.roll || 0), focus: 0, aperture: 0, near: .1, far: 1500 }; },
    tiembla(c, t, k) { if (k <= 0) return c; const w = (s, f) => wobble ? Math.sin(t * f + s) * .6 + Math.sin(t * f * 1.73 + s * 2.1) * .4 : 0; c.pos = [c.pos[0] + w(1, 31) * k * .12, c.pos[1] + w(2, 37) * k * .12, c.pos[2] + w(3, 29) * k * .08]; c.target = [c.target[0] + w(4, 33) * k * .2, c.target[1] + w(5, 41) * k * .2, c.target[2]]; c.roll = (c.roll || 0) + w(6, 27) * k * .014; return c; },
  };
  const cama = { duerme() { dormidas = [...sonando].filter((a) => !a.paused); for (const a of dormidas) a.pause(); }, despierta() { for (const a of dormidas) if (sonando.has(a)) a.play().catch(() => {}); dormidas = []; } }; despiertos.add(cama); ctx.onClose?.(() => despiertos.delete(cama));
  return K;
}
// momento justo en que un reloj cruza la marca m
export const cruza = (u, dt, m) => u >= m && u - dt < m;
