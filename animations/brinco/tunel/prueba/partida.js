// Partida de prueba, solo para ver el túnel suelto: la de verdad es ../../partida.js. Misma forma de juego.ve y de avisos.
import { forma, curva, sitio } from '../forma.js';
const PASO = 1 / 60;
export function partida({ madejas = [6, 5, 5, 5, 5, 4] } = {}) {
  const oyen = new Set(), cogidas = new Set(), total = madejas.reduce((a, b) => a + b, 0), ve = { tramo: 'tunel', de: 30, madejas, total }; let resto = 0, a, b;
  const nace = () => ({ d: 0, lado: 0, alto: 0, v: 13, vl: 0, va: 0, s: 0, salto: 0, estado: 'corre', sEstado: 0, rozadas: 0 }), avisa = (que, x = {}) => { for (const f of oyen) f({ que, t: b.s, pos: ve.pos, ...x }); };
  const paso = (e, m) => {
    const n = { ...e, s: e.s + PASO, sEstado: e.sEstado + PASO }, va = forma.ancho(e.d, total) - 1.1, cambia = (x) => { if (n.estado !== x) { n.estado = x; n.sEstado = 0; } };
    n.v += (20 - n.v) * PASO * 0.9; n.d = Math.min(forma.largo, n.d + n.v * PASO); n.vl += ((m.der - m.izq) * 34 - n.vl * 4.2) * PASO; if (Math.abs(n.lado) > va) n.vl -= Math.sign(n.lado) * ((Math.abs(n.lado) - va) * 95 + 6) * PASO; n.lado += n.vl * PASO;
    if (n.alto <= 0 && n.estado !== 'vuela') { if (m.salto) { n.salto = Math.min(1, n.salto + PASO / 0.7); cambia('carga'); } else if (e.estado === 'carga') { n.va = 6.5 + 7 * n.salto; cambia('vuela'); b = n; avisa('salta', { fuerza: n.salto }); } else { n.salto = 0; cambia('corre'); } }
    if (n.estado === 'vuela') { n.va -= 24 * PASO; n.alto += n.va * PASO; if (n.alto <= 0) { n.alto = 0; b = n; avisa('cae', { fuerza: Math.min(1, -n.va / 14) }); n.va = 0; cambia('corre'); } }
    if (Math.floor(n.d / 1.9) !== Math.floor(e.d / 1.9) && n.alto <= 0) { b = n; avisa('pisa', { pata: Math.floor(n.d / 1.9) % 4, fuerza: 0.5 }); }
    forma.madejas.forEach((m, i) => { if (!cogidas.has(i) && Math.abs(m.d - n.d) < 1.2 && Math.abs(m.lado - n.lado) < 1.3 && Math.abs(m.alto - n.alto) < 1.5) { cogidas.add(i); madejas[m.color]++; ve.total++; b = n; avisa('madeja', { color: m.color, total: ve.total }); } });
    forma.lunas.forEach((l) => { if (e.d < l.d && n.d >= l.d) avisa('roza', { cual: l.cual }); }); return n;
  };
  const mira = (k) => { const x = (c) => a[c] + (b[c] - a[c]) * k, d = x('d'), c = curva(d), antes = ve.pos; Object.assign(ve, { s: x('s'), d, lado: x('lado'), alto: x('alto'), estado: b.estado, sEstado: b.sEstado, rapidez: b.v, zancada: d, muelle: b.estado === 'carga' ? b.salto : 0, salto: b.salto, ladea: Math.max(-1, Math.min(1, b.vl / 9)), suelo: b.alto <= 0, giro: Math.atan2(c.t[0], c.t[2]), arriba: c.n, voltereta: b.estado === 'vuela' && b.salto > 0.35 ? Math.min(1, b.sEstado / 0.8) * 2 * Math.PI : 0 }); ve.pos = sitio(d, ve.lado, ve.alto); ve.posAnt = antes || ve.pos; };
  const pon = (d) => { cogidas.clear(); a = b = { ...nace(), d, v: d > 20 ? 20 : 13, s: d / 20 }; ve.pos = null; mira(1); }; pon(0);
  return { ve, cogida: (i) => cogidas.has(i), oye: (f) => { oyen.add(f); return () => oyen.delete(f); }, pon, sigue(dt, m) { resto += dt; while (resto >= PASO) { a = b; b = paso(a, m); resto -= PASO; } mira(resto / PASO); return b.d >= forma.largo; } };
}
