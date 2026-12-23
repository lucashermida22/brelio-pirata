// La partida: a pasos fijos, sin gráfica ni reloj de pared. Mismas teclas, misma partida. Contrato en CONTRATO.md.
//   const p = creaPartida(forma);  p.paso({ x, z, salta }, rumbo)      x: derecha, z: delante, de -1 a 1; rumbo: hacia dónde mira la cámara
//   p.estado(k)   lo que ven las piezas, entre el paso anterior (0) y el último (1)
import { metros, PISA as APOYA } from './brinco/mueve.js';
export const PASO = 1 / 60;
const G = 26, CORRE = 9, TUNEL = 22, BAJO = 1.5, ALTO = 7, CARGA = 0.8, RADIO = 0.75, CUERPO = 1.6, PISA = 0.6;
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), mezcla = (a, b, k) => a + (b - a) * k, mezcla3 = (a, b, k) => a.map((x, i) => mezcla(x, b[i], k));
const corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hacia = (x, meta, paso) => (x < meta ? Math.min(meta, x + paso) : Math.max(meta, x - paso));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function creaPartida(forma, { madejas = [0, 0, 0, 0, 0, 0], de = 0, avisa = () => {} } = {}) {
  const tunel = forma.id === 'tunel', hay = forma.madejas || [], cogida = hay.map(() => false);
  const e = { tramo: forma.id, s: 0, pos: [0, 0, 0], arriba: [0, 1, 0], giro: 0, vel: [0, 0, 0], rapidez: 0, zancada: 0, fase: 0, ladea: 0, estado: 'quieto', sEstado: 0, muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [...madejas], total: madejas.reduce((a, b) => a + b, 0), de: de + hay.length, d: 0, lado: 0, alto: 0, cubos: 0, aPuerta: undefined };
  let n = 0, aire = 0, prisa = 0, vuela = 0, vy = 0, vLado = 0, antesSalta = false, firme = null, llega = null, proximoE = 0, acabado = false; const rozadas = new Set();
  const di = (que, mas) => avisa({ que, t: e.s, pos: [...e.pos], ...mas });
  const pon = (q) => { if (e.estado !== q) { e.estado = q; e.sEstado = 0; } };

  // el suelo del tramo y lo alto de las cajas que quedan a un paso
  function piso(x, z, y) {
    let h = forma.suelo(x, z, y);
    for (const c of forma.cajas || []) if (x > c.min[0] - 0.3 && x < c.max[0] + 0.3 && z > c.min[2] - 0.3 && z < c.max[2] + 0.3 && c.max[1] <= y + PISA && c.max[1] > h) h = c.max[1];
    return h;
  }
  function choca() {
    for (const c of forma.cajas || []) {
      if (e.pos[1] >= c.max[1] - PISA || e.pos[1] + CUERPO <= c.min[1]) continue;
      const cx = lim(e.pos[0], c.min[0], c.max[0]), cz = lim(e.pos[2], c.min[2], c.max[2]), dx = e.pos[0] - cx, dz = e.pos[2] - cz, l = Math.hypot(dx, dz);
      if (l >= RADIO) continue;
      let nx, nz, fuera;
      if (l > 1e-6) { nx = dx / l; nz = dz / l; fuera = RADIO - l; }
      else { const o = [[c.max[0] - e.pos[0], 1, 0], [e.pos[0] - c.min[0], -1, 0], [c.max[2] - e.pos[2], 0, 1], [e.pos[2] - c.min[2], 0, -1]].sort((a, b) => a[0] - b[0])[0]; [fuera, nx, nz] = o; fuera += RADIO; }
      e.pos[0] += nx * fuera; e.pos[2] += nz * fuera; const v = e.vel[0] * nx + e.vel[2] * nz; if (v < 0) { e.vel[0] -= nx * v; e.vel[2] -= nz * v; }
    }
  }
  const despega = () => { const c = e.muelle, h = BAJO + (ALTO - BAJO) * c * c; vy = Math.sqrt(2 * G * h); vuela = (2 * vy) / G; e.salto = c; e.muelle = 0; e.suelo = false; aire = 0; prisa = 0; e.voltereta = 0; pon('vuela'); di('salta', { fuerza: c }); if (c > 0.5) di('galleta'); };
  function muelle(salta) {      // se aprieta, se encoge; al soltar, sale. Un toque rápido un poco antes de caer también cuenta
    prisa = salta && !antesSalta ? 0.14 : Math.max(0, prisa - PASO); const tarde = !e.suelo && e.estado === 'cae' && !e.salto && aire < 0.1;
    if (e.suelo && salta) { if (!e.muelle) di('carga'); e.muelle = Math.min(1, Math.max(0.001, e.muelle + PASO / CARGA)); pon('carga'); }
    else if (e.suelo && (e.muelle > 0 || prisa > 0) || tarde && prisa > 0) despega();
    antesSalta = salta;
  }
  const galope = (v) => {      // cada pata suena en el punto de la zancada en que el modelo la apoya
    const f0 = e.fase; e.zancada += v * PASO; e.fase += (v * PASO) / metros(v); if (!e.suelo || v <= 0.6) return;
    APOYA.forEach((q, pata) => { if (Math.floor(e.fase - q) > Math.floor(f0 - q)) di('pisa', { pata, fuerza: lim(v / CORRE, 0.2, 1) }); });
  };
  const cayendo = () => { if (e.salto > 0.35) e.voltereta = 2 * Math.PI * suave(lim((aire - 0.08) / Math.max(0.2, vuela * 0.8), 0, 1)); };
  const suave = (x) => x * x * (3 - 2 * x);
  const toca = (v) => { e.suelo = true; aire = 0; e.voltereta = 0; vy = 0; pon('posa'); di('cae', { fuerza: lim(v / 20, 0, 1) }); };
  const asienta = () => { if (e.suelo && !e.muelle && !(e.estado === 'posa' && e.sEstado < 0.18)) pon(e.rapidez > 0.4 ? 'corre' : 'quieto'); };

  function libre({ x = 0, z = 0, salta = false }, rumbo) {
    const l = Math.hypot(x, z), k = l > 1 ? 1 / l : 1, sx = Math.sin(rumbo), cx = Math.cos(rumbo), top = CORRE * (e.muelle > 0 ? 0.45 : 1);      // la derecha de la cámara es (-cos, sin)
    const qx = (sx * z - cx * x) * k * top, qz = (cx * z + sx * x) * k * top, ac = (e.suelo ? (l > 0.05 ? 34 : 42) : 14) * PASO, dx = qx - e.vel[0], dz = qz - e.vel[2], dl = Math.hypot(dx, dz), f = dl > ac ? ac / dl : 1;
    e.vel[0] += dx * f; e.vel[2] += dz * f; e.rapidez = Math.hypot(e.vel[0], e.vel[2]);
    let gira = 0; if (l > 0.05) { gira = lim(corto(Math.atan2(qx, qz) - e.giro), -9 * PASO, 9 * PASO); e.giro = corto(e.giro + gira); }
    e.ladea = hacia(e.ladea, lim(gira / PASO / 4, -1, 1) * lim(e.rapidez / CORRE, 0, 1), 5 * PASO);
    muelle(salta);
    if (!e.suelo) { aire += PASO; if (llega) e.cubos = Math.min(1, e.s / (llega.tarda * 0.95)); vy -= llega ? llega.g * PASO : G * PASO * (vy < 0 ? 1.15 : 1); e.pos[1] += vy * PASO; cayendo(); if (vy < 0 && e.estado === 'vuela' && aire > vuela * 0.75) pon('cae'); }
    e.pos[0] += e.vel[0] * PASO; e.pos[2] += e.vel[2] * PASO; choca();
    const h = piso(e.pos[0], e.pos[2], e.pos[1]);
    if (e.suelo) { if (h < e.pos[1] - PISA) { e.suelo = false; aire = 0; vy = 0; e.salto = 0; vuela = 0.6; pon('cae'); if (e.muelle) e.muelle = 0; } else e.pos[1] = h; }
    else if (vy <= 0 && e.pos[1] <= h) { const v = -vy; e.pos[1] = h; if (llega) { llega = null; e.cubos = 1; } toca(v); }
    if (e.suelo && n % 20 === 0 && [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => Math.abs(piso(e.pos[0] + a, e.pos[2] + b, e.pos[1]) - e.pos[1]) < 1.6)) firme = { pos: [...e.pos], giro: e.giro };
    if (e.pos[1] < (forma.vacio ?? -30)) { const s = firme || forma.nace; e.pos = [...s.pos]; e.giro = s.giro; e.vel = [0, 0, 0]; vy = 0; e.muelle = 0; e.suelo = true; e.voltereta = 0; pon('quieto'); di('vuelve'); }
    if (forma.cubos) e.cubos = Math.max(e.cubos, lim((e.pos[2] - forma.cubos[0]) / (forma.cubos[1] - forma.cubos[0]), 0, 1)); e.vel[1] = e.suelo ? 0 : vy; galope(e.rapidez); asienta();
    hay.forEach((m, i) => { if (!cogida[i] && (m.pos[0] - e.pos[0]) ** 2 + (m.pos[1] - e.pos[1] - 1) ** 2 + (m.pos[2] - e.pos[2]) ** 2 < 1.7 ** 2) { cogida[i] = true; e.madejas[m.color]++; e.total++; di('madeja', { color: m.color, total: e.total, pos: [...m.pos] }); } });
    const p = forma.puerta; if (p) e.aPuerta = Math.hypot(...p.pos.map((q, i) => q - e.pos[i])); if (p && !acabado && Math.hypot(...p.pos.map((q, i) => q - e.pos[i])) < p.radio + 0.5) { acabado = true; di('puerta', { tramo: e.tramo }); }
  }

  function coloca() { const c = forma.curva(e.d), r = cruz(c.t, c.n); e.pos = [0, 1, 2].map((i) => c.p[i] + r[i] * e.lado + c.n[i] * e.alto); e.arriba = [...c.n]; e.giro = Math.atan2(c.t[0], c.t[2]); e.adelante = [...c.t]; return c; }
  function pista({ x = 0, salta = false }) {
    const an = forma.ancho(e.d, e.total) - 0.8, d0 = e.d, antes = e.pos; e.rapidez = hacia(e.rapidez, TUNEL * (e.muelle > 0 ? 0.85 : 1), 14 * PASO); e.d += e.rapidez * PASO;
    vLado = hacia(vLado, x * 9, 45 * PASO); e.lado += vLado * PASO; if (Math.abs(e.lado) > an) { e.lado = hacia(e.lado, Math.sign(e.lado) * an, 14 * PASO); if (vLado * e.lado > 0) vLado = 0; }
    e.ladea = hacia(e.ladea, -vLado / 9, 6 * PASO); muelle(salta);
    if (!e.suelo) { aire += PASO; vy -= G * PASO; e.alto += vy * PASO; cayendo(); if (e.alto <= 0) { const v = -vy; e.alto = 0; toca(v); } }
    coloca(); e.vel = e.pos.map((q, i) => (q - antes[i]) / PASO); galope(e.rapidez); asienta();
    hay.forEach((m, i) => { if (!cogida[i] && Math.abs(m.d - e.d) < 1.2 && Math.abs(m.lado - e.lado) < 1.4 && Math.abs(m.alto - e.alto) < 1.5) { cogida[i] = true; e.madejas[m.color]++; e.total++; di('madeja', { color: m.color, total: e.total, pos: [...m.pos] }); } });
    (forma.lunas || []).forEach((l, i) => { if (!rozadas.has(i) && e.d >= l.d && Math.abs(l.lado - e.lado) < (l.cerca ?? 4)) { rozadas.add(i); di('roza', { cual: l.cual }); } });
    while (forma.estilos?.[proximoE] && e.d >= forma.estilos[proximoE].d) { const { d, ...q } = forma.estilos[proximoE++]; di('estilo', { estilo: q.todo, cambio: q }); }
    if (!acabado && e.d >= forma.largo) { acabado = true; di('puerta', { tramo: e.tramo }); } if (d0 === e.d) e.rapidez = 0;
  }

  if (tunel) { e.rapidez = 12; coloca(); } else { e.pos = [...forma.nace.pos]; e.giro = forma.nace.giro; const h = piso(e.pos[0], e.pos[2], e.pos[1] + 1), alto = forma.nace.pos[1] - h;
    if (alto > 2) { const tarda = forma.nace.tarda || 3; llega = { tarda, g: (2 * alto) / tarda ** 2 }; e.suelo = false; aire = 1; e.estado = 'cae'; } else e.pos[1] = h;      // si nace en lo alto, cae despacio mientras se vuelve de cubos
    e.cubos = forma.id === 'casa' && !llega && !forma.cubos ? 1 : 0; if (forma.cubos) e.vel = [Math.sin(e.giro) * CORRE, 0, Math.cos(e.giro) * CORRE];      // sale del túnel lanzado firme = { pos: [e.pos[0], h, e.pos[2]], giro: e.giro };
  }
  const copia = () => ({ ...e, pos: [...e.pos], vel: [...e.vel], arriba: [...e.arriba], madejas: [...e.madejas] }); let ant = copia();
  return {
    forma, cogida, e, get acabado() { return acabado; },
    paso(teclas, rumbo = 0) { ant = copia(); n++; e.s = n * PASO; e.sEstado += PASO; (tunel ? pista : libre)(teclas, rumbo); },
    estado(k) { const o = { ...e, madejas: e.madejas }; for (const q of ['pos', 'vel', 'arriba']) o[q] = mezcla3(ant[q], e[q], k); for (const q of ['s', 'rapidez', 'zancada', 'fase', 'ladea', 'muelle', 'd', 'lado', 'alto', 'cubos']) o[q] = mezcla(ant[q], e[q], k); o.giro = ant.giro + corto(e.giro - ant.giro) * k; o.adelante = tunel ? [...e.adelante] : [Math.sin(o.giro), 0, Math.cos(o.giro)]; o.voltereta = e.voltereta < ant.voltereta ? e.voltereta : mezcla(ant.voltereta, e.voltereta, k); if (Math.hypot(...e.pos.map((q, i) => q - ant.pos[i])) > 3) o.pos = [...e.pos]; return o; },
  };
}
