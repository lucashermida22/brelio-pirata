// El fuerte de Rapitán de noche, en dos tomas lentas: la fachada con la Luna al lado y, después, de la explanada al cielo.
//   const R = await buildRapitan(E, { q, capa, url, texto })     capa: dónde van los rótulos (opcional) · texto: una frase al final, la pone quien llama; sin ella no sale nada
//   R.root · await R.prepara() (reflejos, una vez) · R.entra() pone luces, aire y revelado · const cam = R.paso(v) coloca todo en el segundo v (0…R.dura) · R.rotula(v) · R.sal() lo deja todo como estaba
// Reloj propio desde 0. Empieza y acaba en negro. Sonido: media/selecciones/rapitan.mp3, desde el segundo 0, sin nada más encima.
import { clamp, lerp, smooth, wobble } from '../engine/math.js';
import { buildCielo } from './rapitan-cielo.js';
import { buildFuerte } from './rapitan-fuerte.js';
import { buildDos } from './rapitan-dos.js';

export const DURA = 52.6;
const CORTE = 9.7, NEGRO = [.4, 3.4, 49.4, 52.2], LETRA = [43.0, 45.4, 48.8, 50.8], TRAZOS = 31.2, G = Math.PI / 180, ANTES = ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'env', 'shadowFocus', 'clear'];
// toma: segundo, sitio (este, arriba, sur), rumbo y altura de la mirada, campo vertical
const TOMAS = [[
  [0, -23, -9.3, 58.4, 67, 10.5, 50], [4.4, -17.5, -9.5, 57.8, 55, 10.5, 47], [10.2, -6.8, -9.75, 55.8, 38, 10.5, 43],
], [
  [8.6, -69.5, 5.9, -18.5, 109, 6.5, 48],
  [13.6, -67.4, 4.9, -16.3, 117, 6, 48],
  [18.2, -60.6, 1.6, -10.4, 148, 4.5, 49],
  [22.4, -52, -1.2, -4.3, 183, 5, 50],
  [25.4, -51.15, -1.72, -2.35, 192, 12, 55],
  [30.4, -50.82, -2.12, -0.95, 197, 33, 69],
  [36.1, -50.76, -2.2, -0.62, 198, 41, 75],
  [52.6, -50.73, -2.24, -0.46, 197, 47, 79],
]];
const FOCO = [{ c: [8, -6, 38], r: 36 }, { c: [-47, -1, 2], r: 26 }];
const pasa = (v, c) => { const TOMA = TOMAS[v < CORTE ? 0 : 1], n = TOMA.length; let i = 0; while (i < n - 2 && v > TOMA[i + 1][0]) i++; const p = (j) => TOMA[clamp(j, 0, n - 1)], a = p(i), b = p(i + 1), h = b[0] - a[0], k = clamp((v - a[0]) / h), m = (j) => { if (j <= 0 || j >= n - 1) return 0; const l = p(j - 1), q = p(j), r = p(j + 1), d1 = (q[c] - l[c]) / (q[0] - l[0]), d2 = (r[c] - q[c]) / (r[0] - q[0]); return d1 * d2 <= 0 ? 0 : 2 * d1 * d2 / (d1 + d2); }, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * h * m(i) + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * h * m(i + 1); };

export async function buildRapitan(E, { q = 1, capa = null, texto = null, manta = true } = {}) {
  const C = await buildCielo(E), [F, D] = await Promise.all([buildFuerte(E, { q, luna: C.luna }), buildDos(E, { manta })]), root = E.group(); root.add(C.root, F.root, D.root); root.visible = false;
  const L = C.luna, LUZ = 880, FAROL = 24, luces = [{ pos: L.map((x) => x * 4000), target: [0, 0, 0], color: [LUZ * .72, LUZ * .86, LUZ * 1.04], angle: 9, soft: .05, size: 22, shadow: true }];
  const look = { lights: luces, points: F.puerta.puntos.map((p) => ({ ...p, color: p.color.map((x) => x * FAROL) })), halos: [], ambient: [.028, .038, .064], envSpec: 0, envDiff: 0, shadowFocus: FOCO[1], clear: [0, 0, 0] };
  const rev = { exposure: 1.55, bloom: .07, streak: 0, vignette: .34, contrast: .74, sat: .95, tint: [.97, 1, 1.05], lift: [0, 0, 0], grain: .022, sharpen: .12, ca: 0, black: 0, ao: 1, aoRadius: .55, contacto: [0, 0], rebote: 0, aoSombra: .8, pelicula: 1, bar: 0, flash: [1, 1, 1, 0] };
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 47, roll: 0, focus: 0, aperture: 0, near: .3, far: 300000, up: [0, 1, 0] }; let antes = null, frase = null, plano = -1;
  const mira = (c, v) => { C.paso(v, c, { hondo: .30 + .70 * smooth(19, 31, v), figuras: v - TRAZOS, saturno: smooth(12.8, 14.8, v) * (1 - smooth(18, 19.8, v)), luce: 1 - .55 * smooth(LETRA[0] - 1, LETRA[1], v) }); F.paso(v, c); };
  const api = {
    root, dura: DURA, cielo: C, fuerte: F, dos: D, mira,
    async prepara() { E.setEnv('night'); },
    entra() { if (antes) return; antes = { post: { ...E.post }, fog: { ...E.fog } }; for (const k of ANTES) antes[k] = E[k]; for (const k in look) E[k] = look[k]; E.setEnv('night'); E.fog.density = 0; Object.assign(E.post, rev); root.visible = true; plano = -1; E.cut(); },
    paso(v) {
      api.entra(); v = clamp(v, 0, DURA); const w = v - 8.6, p = v < CORTE ? 0 : 1; if (p !== plano) { plano = p; E.shadowFocus = FOCO[p]; D.root.visible = p > 0; E.cut(); } D.paso(w < 6 ? Math.max(0, w) : Math.max(6, w - 2)); const s = v * .33, az = (pasa(v, 4) + wobble(s, 1) * .10) * G, al = (pasa(v, 5) + wobble(s, 2) * .08) * G, x = cam.pos, d = 50; for (let i = 0; i < 3; i++) x[i] = pasa(v, i + 1) + wobble(s, 5 + i) * .006;
      cam.target[0] = x[0] + Math.sin(az) * Math.cos(al) * d; cam.target[1] = x[1] + Math.sin(al) * d; cam.target[2] = x[2] - Math.cos(az) * Math.cos(al) * d;
      const as = E.canvas.width / Math.max(1, E.canvas.height), ab = clamp(1.6 / as, 1, 1.5); cam.fov = Math.min(92, 2 * Math.atan(Math.tan(pasa(v, 6) * G / 2) * ab) / G);
      // el ojo se hace a la oscuridad: las estrellas flojas van saliendo al mirar arriba
      E.post.exposure = rev.exposure * lerp(1, 1.18, smooth(20, 31, v)); E.post.black = Math.max(1 - smooth(NEGRO[0], NEGRO[1], v), smooth(NEGRO[2], NEGRO[3], v), smooth(CORTE - 1.3, CORTE - .1, v) * (1 - smooth(CORTE + .1, CORTE + 1.9, v))); mira(cam, v); return cam;
    },
    rotula(v) {
      if (!capa || !texto) return; const a = smooth(LETRA[0], LETRA[1], v) * (1 - smooth(LETRA[2], LETRA[3], v)); if (a <= 0) { frase?.remove(); frase = null; return; }
      if (!frase) { frase = document.createElement('div'); frase.textContent = texto; frase.style.cssText = 'position:absolute;left:0;right:0;top:24%;text-align:center;pointer-events:none;color:#f3eee2;font:italic 400 clamp(17px,2.5vw,40px)/1.3 Georgia,"Times New Roman",serif;letter-spacing:.05em;text-shadow:0 0 22px rgba(4,8,20,.75)'; capa.append(frase); }
      frase.style.opacity = (a * .92).toFixed(3);
    },
    sal() { root.visible = false; frase?.remove(); frase = null; if (!antes) return; for (const k of ANTES) E[k] = antes[k]; Object.assign(E.post, antes.post); Object.assign(E.fog, antes.fog); antes = null; E.cut(); },
  };
  return api;
}
