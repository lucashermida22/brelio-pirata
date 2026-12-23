// Plano del desierto para «Convocados» (24 a 26 s): el dragón salta una duna a ras, revienta la arena y su sombra le sigue por el suelo.  /pruebas/desierto/plano.html
//   ?quieto y window.pinta(segundo) para sacarlo fotograma a fotograma
import { crea, MAXIMA } from '../../motor/webgpu/index.js';
import { zonaDesierto } from '../../motor/webgpu/desierto/zona.js';
import { creaEstela } from '../../motor/webgpu/desierto/estela.js';
import { ENCIMA } from '../../motor/webgpu/desierto/encima.wgsl.js';
import { dragonLibre, DUR } from '../volar/dragon.js';

const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'); document.body.prepend(canvas);
const TOTAL = 2, CRUZA = +(q.get('cruza') || 0.95), V = 46, RAS = +(q.get('ras') || 5.5), SITIO = (q.get('sitio') || '-2204.2,1045.6').split(',').map(Number);      // cresta que salta
const G = (+(q.get('mira') || 141) * Math.PI) / 180, MIRA = [Math.cos(G), Math.sin(G)], VA = [MIRA[1], -MIRA[0]];      // la cámara mira a las mesas y el dragón vuela hacia la izquierda
const POLVO = +(q.get('polvo') || 0.02), LEJOS = +(q.get('lejos') || 50), VIENTO = [0.95, -0.31]; let alto, techo = null; const T0 = -4, HZ = 60;

// Altura de vuelo: lo más alto del suelo bajo las alas, suavizado a lo largo del recorrido
function prepara() {
  const n = (TOTAL + 1 - T0) * HZ, s = []; for (let i = 0; i < n; i++) { const d = (T0 + i / HZ - CRUZA) * V; let m = -1e9; for (let w = -9; w <= 9; w += 3) for (let e = -4; e <= 10; e += 2) m = Math.max(m, alto(SITIO[0] + VA[0] * (d + e) - VA[1] * w, SITIO[1] + VA[1] * (d + e) + VA[0] * w)); s.push(m); }
  const g = 13; techo = s.map((_, i) => { let a = 0, b = 0; for (let j = -g * 2; j <= g * 2; j++) { const k = Math.exp(-((j / g) ** 2)); a += s[Math.min(n - 1, Math.max(0, i + j))] * k; b += k; } return a / b; }); techo = techo.map((x, i) => Math.max(x, s[i] - 2.5) + RAS);
}
const sitio = (t) => { const d = (t - CRUZA) * V, x = Math.min(techo.length - 1.001, Math.max(0, (t - T0) * HZ)), i = Math.floor(x), f = x - i; return [SITIO[0] + VA[0] * d, techo[i] * (1 - f) + techo[i + 1] * f, SITIO[1] + VA[1] * d]; };
const ruta = (t) => { if (t < T0) return null; const a = sitio(t - 0.02), b = sitio(t + 0.02); return { pos: sitio(t), vel: a.map((x, i) => (b[i] - x) / 0.04) }; };
const mul = (p, s) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]];
function dragon(t) {
  const { pos, vel } = ruta(t), g = Math.atan2(vel[0], vel[2]) / 2, c = -Math.atan2(vel[1], Math.hypot(vel[0], vel[2])) * 0.45, a = -0.13 + 0.1 * Math.sin(t * 2.1);
  return { pos, quat: mul(mul([0, Math.sin(g), 0, Math.cos(g)], [Math.sin(c), 0, 0, Math.cos(c)]), [0, 0, Math.sin(a), Math.cos(a)]), fase: (((t * 1.25) / DUR + 0.12) % 1 + 1) % 1 };
}
// La cámara corre con él, algo más despacio: entra por la derecha y acaba adelantándola por la izquierda
function camara(t) {
  const d = (t - CRUZA) * V * 0.86 + 4, x = SITIO[0] + VA[0] * d - MIRA[0] * LEJOS, z = SITIO[1] + VA[1] * d - MIRA[1] * LEJOS, p = sitio(t), p1 = sitio(CRUZA), y = p1[1] + 1.2 + (p[1] - p1[1]) * 0.12, tiembla = (f, k) => Math.sin(t * f + k) * 0.5 + Math.sin(t * f * 2.3 + k * 3) * 0.25;
  return { pos: [x + tiembla(5, 1) * 0.18, y + tiembla(6, 2) * 0.16, z], target: [x + MIRA[0] * LEJOS - VA[0] * 4 + tiembla(4, 4) * 0.35, y - 5.5 + (p[1] - p1[1]) * 0.35 + tiembla(5, 5) * 0.25, z + MIRA[1] * LEJOS - VA[1] * 4], fov: +(q.get('fov') || 40), near: 0.5, far: 120000 };
}

let ahora = 0;
// El polvo que lo envuelve: un tubo de aire sucio que corre con él, también entre él y la cámara. La altura se cuenta desde la cámara, que va a ras de cresta.
const wg = (l) => `vec2f(${l.map((x) => x.toFixed(4)).join(', ')})`;
const NIEBLA = `let dq = p.xz - ${wg(SITIO)}; let dl = dot(dq, ${wg(VA)}) - ${V.toFixed(1)} * (M.t.x - ${(10 + CRUZA).toFixed(3)}); let dw = dot(dq, ${wg(MIRA)}); let dh = p.y - M.cam.y;
  if (dl < 24. && dl > -170. && abs(dw) < 60.) { let dn = textureSampleLevel(tRui, sRep, vec3f(p.x + 3. * M.t.x, p.y * 1.6, p.z) / 46., 0.).b * .6 + textureSampleLevel(tRui, sRep, p / 15., 0.).b * .4; d += ${POLVO} * smoothstep(24., -14., dl) * smoothstep(-170., -60., dl) * exp(-dw * dw / 520.) * exp(-max(dh + 3., 0.) / 5.5) * smoothstep(.28, .72, dn) * 1.9; }`;
const zona = zonaDesierto({ niebla: NIEBLA, base: new URL('../../motor/webgpu/desierto/assets', location.href).href, mas: async (k, d) => { alto = d.alto; prepara(); return [{ prepara(f) { ahora = f.t - 10; } }, await dragonLibre(k, () => dragon(ahora), { ambiente: ENCIMA }), await creaEstela(k, { alto, viento: VIENTO, ruta: (t) => ruta(t - 10) })]; } });
try {
  const m = await crea({ canvas, zona, escala: +(q.get('escala') || 1), ajustes: { ...(q.has('foto') ? { ...MAXIMA, lejos: 2048, cielo: 4096, rebotes: 3 } : { sombra: 2048, lejos: +(q.get('luz') || 1024), cielo: +(q.get('cielo') || 1024), rebotes: +(q.get('rebotes') || 2) }) } }); m.tam(+(q.get('w') || 1280), +(q.get('h') || 720), 1);
  // el segundo del motor va diez por delante, para que lo de antes del corte también tenga su arena en el aire
  window.pinta = async (t, dt = 1 / 30, corte = false) => { while (!m.cuadro(t + 10, dt, { ...camara(t), corte })) await m.espera(); await m.espera(); };
  // modo foto: m.retrato reparte las muestras por el tiempo que el obturador está abierto
  m.cam = (t) => camara(t - 10); window.retrata = (i, muestras = 48) => m.retrato(i / 30 + 10, { muestras });
  window.foto = (c = 0.95) => canvas.toDataURL('image/jpeg', c); window.listo = true;
  if (!q.has('quieto')) { const t0 = performance.now(); let a = 0; const va = () => { requestAnimationFrame(va); const t = ((performance.now() - t0) / 1000) % TOTAL; m.cuadro(t + 10, 1 / 60, { ...camara(t), corte: t < a }); a = t; }; va(); }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); }
