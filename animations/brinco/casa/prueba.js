// Partida mínima para probar la llegada sola: lo justo del contrato (juego.ve y juego.oye). La de verdad la lleva partida.js.
import { forma } from './forma.js';
import { FIN } from './camino.js';

const DT = 1 / 60, R = 0.75, pasa = (v, a, b) => Math.min(b, Math.max(a, v)), vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function creaPartida() {
  const oyen = [], teclas = new Set(), ve = {}, avisa = (que, mas) => { for (const fn of oyen) fn({ que, t: ve.s, pos: ve.pos, tramo: 'casa', ...mas }); }; let cam, giraCam, sube, llego;
  const pon = (e) => { ve.sEstado = ve.estado === e ? ve.sEstado : 0; ve.estado = e; };
  function nace() { const p = [...forma.nace.pos]; Object.assign(ve, { tramo: 'casa', s: 0, pos: p, posAnt: [...p], arriba: [0, 1, 0], giro: forma.nace.giro, giroAnt: 0, vel: [0, 0, 0], rapidez: 7, zancada: 0, ladea: 0, estado: 'corre', sEstado: 0, muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [5, 5, 5, 5, 5, 5], total: 30, de: 30, d: 0, lado: 0, alto: 0, cubos: 0 }); cam = null; giraCam = 0; sube = 0.28; llego = false; }
  // solo: corre por la carretera, salta al final y, ya abajo, va a la puerta
  const solo = () => { const [x, y, z] = ve.pos; if (z < FIN - 0.4 && y > 9) { const g = Math.atan2(forma.nace.pos[0] * 0 + (cx(z + 3) - x), 3); return { va: 1, hacia: g, salta: z > FIN - 2.2 }; } if (!ve.suelo && y > 6) return { va: 0.75, hacia: Math.atan2(2.5 - x, 5) }; if (llego) return { va: 0 }; const fuera = z > -2 && (y > 1.5 || Math.abs(x - 4.5) > 0.5); const m = fuera ? [4.5 + (y > 1.5 ? 2 : 0), -5.5] : [4.5, -0.6]; return { va: Math.hypot(m[0] - x, m[1] - z) < 0.3 ? 0 : 0.55, hacia: Math.atan2(m[0] - x, m[1] - z) }; };
  const cx = (z) => { let a = 0, n = 0; for (let x = -16; x < 16; x += 0.5) if (forma.suelo(x, z, 60) > 9) { a += x; n++; } return n ? a / n : 0; };
  const mando = () => { const d = (a, b) => (teclas.has(a) || teclas.has(b) ? 1 : 0), ad = d('KeyW', 'ArrowUp') - d('KeyS', 'ArrowDown'), la = d('KeyA', 'ArrowLeft') - d('KeyD', 'ArrowRight'); return { va: ad || la ? 1 : 0, hacia: giraCam + Math.atan2(la, ad), salta: teclas.has('Space') }; };
  let manual = false;
  function paso() {
    const o = manual ? mando() : solo(); ve.s += DT; ve.sEstado += DT; const quiere = llego ? 0 : o.va * 8.5; ve.rapidez += pasa(quiere - ve.rapidez, -26 * DT, 18 * DT);
    if (o.va && !llego) { const e = vuelta(o.hacia - ve.giro), g = pasa(e, -5.5 * DT, 5.5 * DT); ve.giro += g; ve.ladea += (pasa(g / DT / 5, -1, 1) * Math.min(1, ve.rapidez / 6) - ve.ladea) * 0.12; } else ve.ladea *= 0.9;
    let [x, y, z] = ve.pos; const vx = Math.sin(ve.giro) * ve.rapidez, vz = Math.cos(ve.giro) * ve.rapidez; ve.vel[0] = vx; ve.vel[2] = vz; x += vx * DT; z += vz * DT;
    if (ve.suelo && o.salta && !llego) { ve.vel[1] = 8.5; ve.suelo = false; ve.salto = 0.6; pon('vuela'); avisa('salta', { fuerza: 0.6 }); }
    for (const c of forma.cajas) { if (y + 1.6 <= c.min[1] || y + 0.6 >= c.max[1]) continue; const px = pasa(x, c.min[0], c.max[0]), pz = pasa(z, c.min[2], c.max[2]), dx = x - px, dz = z - pz, l = Math.hypot(dx, dz); if (l >= R) continue; if (l > 1e-4) { x = px + (dx / l) * R; z = pz + (dz / l) * R; } else { const s = [[x - c.min[0] + R, -1, 0], [c.max[0] - x + R, 1, 0], [z - c.min[2] + R, 0, -1], [c.max[2] - z + R, 0, 1]].sort((a, b) => a[0] - b[0])[0]; x += s[0] * s[1]; z += s[0] * s[2]; } }
    const s = forma.suelo(x, z, y); if (!ve.suelo) { ve.vel[1] -= 22 * DT; y += ve.vel[1] * DT; ve.voltereta = ve.salto > 0.35 ? Math.min(2 * Math.PI, ve.sEstado * 6.2) : 0; if (ve.vel[1] < 0 && ve.estado === 'vuela' && ve.voltereta >= 6.28) { ve.salto = 0; ve.voltereta = 0; pon('cae'); } if (y <= s) { const f = pasa(-ve.vel[1] / 18, 0, 1); y = s; ve.vel[1] = 0; ve.suelo = true; ve.voltereta = ve.salto = 0; pon('posa'); avisa('cae', { fuerza: f }); } }
    else if (s < y - 0.7) { ve.suelo = false; ve.vel[1] = 0; pon('cae'); } else y += (s - y) * 0.35;
    if (ve.suelo && !(ve.estado === 'posa' && ve.sEstado < 0.25)) pon(ve.rapidez > 0.4 ? 'corre' : 'quieto'); if (ve.suelo) ve.zancada += ve.rapidez * DT;
    if (y < forma.vacio) { ({ pos: [x, y, z] } = forma.nace); ve.vel[1] = 0; avisa('vuelve'); } ve.pos = [x, y, z]; const [c0, c1] = forma.cubos; ve.cubos = Math.max(ve.cubos, pasa((z - c0) / (c1 - c0), 0, 1));
    if (!llego && Math.hypot(...ve.pos.map((v, i) => v - forma.puerta.pos[i])) < forma.puerta.radio) { llego = true; avisa('puerta'); }
    const f = [Math.sin(ve.giro), Math.cos(ve.giro)]; if (!manual) giraCam += vuelta(ve.giro * (y > 8 || !llego ? 1 : 1) - giraCam) * 0.03; else if (o.va) giraCam += vuelta(ve.giro - giraCam) * 0.012 * Math.max(0, Math.cos(ve.giro - giraCam) + 0.6);
    const di = 7.5, q = [x - Math.sin(giraCam) * di * Math.cos(sube), y + 1.6 + di * Math.sin(sube), z - Math.cos(giraCam) * di * Math.cos(sube)]; cam = cam ? cam.map((v, i) => v + (q[i] - v) * 0.12) : q; cam[1] = Math.max(cam[1], forma.suelo(cam[0], cam[2], cam[1] + 3) + 0.6); void f;
  }
  const P = { juego: { ve, oye: (fn) => oyen.push(fn) }, camara: () => ({ pos: [...cam], target: [ve.pos[0] + Math.sin(giraCam) * 2, ve.pos[1] + 1.7, ve.pos[2] + Math.cos(giraCam) * 2], fov: 58, near: 0.15, far: 3000 }), nace, avanza(dt) { ve.posAnt = [...ve.pos]; ve.giroAnt = ve.giro; for (let r = (P.resto = (P.resto || 0) + dt); r >= DT; r -= DT, P.resto = r) paso(); }, hasta(t) { if (t < ve.s) nace(); while (ve.s < t - 1e-6) { ve.posAnt = [...ve.pos]; ve.giroAnt = ve.giro; paso(); } } };
  if (typeof addEventListener === 'function') { addEventListener('keydown', (e) => { if (/^(Key[WASD]|Arrow|Space)/.test(e.code)) { teclas.add(e.code); manual = true; e.preventDefault(); } }); addEventListener('keyup', (e) => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear()); addEventListener('mousemove', (e) => { if (e.buttons) { giraCam -= e.movementX * 0.005; sube = pasa(sube + e.movementY * 0.004, -0.1, 1.2); } }); }
  nace(); paso(); return P;
}
