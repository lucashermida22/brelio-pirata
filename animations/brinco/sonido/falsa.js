// Una partida de mentira con los mismos avisos y el mismo «ve» que la de verdad, para oír y probar el sonido sin gráfica.
// paso(dt, { corre, muelle }) · ir('prado' | 'tunel' | 'casa') · total(n)
const PRADO = 200, ESTILOS = [[0, 'foto'], [70, 'manga'], [140, 'neon'], [210, 'grabado'], [280, 'foto']], LUNAS = [35, 105, 175, 245, 315, 330, 345], LARGO = 400;
export const G = 22;

export function creaFalsa() {
  const oidos = new Set(), ve = { tramo: 'prado', s: 0, pos: [0, 0, 0], posAnt: [0, 0, 0], arriba: [0, 1, 0], giro: 0, vel: [0, 0, 0], rapidez: 0, zancada: 0, ladea: 0, estado: 'quieto', sEstado: 0, muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [0, 0, 0, 0, 0, 0], total: 0, de: 30, d: 0, lado: 0, alto: 0, aPuerta: PRADO };
  let t = 0, pata = 0, sig = 9, est = 0, lun = 0, sale = -1, acabado = false, hecho = false;
  const avisa = (que, mas = {}) => { for (const f of oidos) f({ que, t, pos: [...ve.pos], ...mas }); }, pasa = (e) => { if (ve.estado !== e) { ve.estado = e; ve.sEstado = 0; } };
  function ir(tramo) {
    Object.assign(ve, { tramo, s: 0, pos: [0, tramo === 'casa' ? 14 : 0, 0], vel: [0, 0, 0], rapidez: tramo === 'tunel' ? 12 : 0, suelo: tramo !== 'casa', muelle: 0, d: 0, alto: 0, estado: tramo === 'casa' ? 'vuela' : 'quieto', sEstado: 0, cubos: tramo === 'casa' ? 0 : undefined, aPuerta: tramo === 'prado' ? PRADO : undefined }); sig = 9; est = lun = 0; sale = -1; acabado = hecho = false;
    if (tramo === 'prado') { ve.total = 0; ve.madejas.fill(0); } avisa('entra', { tramo });
  }
  function coge() { if (ve.total >= ve.de) return; const c = ve.total % 6; ve.madejas[c]++; ve.total++; avisa('madeja', { color: c, total: ve.total }); }
  function puerta() { avisa('puerta', { tramo: ve.tramo }); sale = ve.tramo === 'prado' ? .9 : .4; if (ve.tramo === 'casa') { acabado = true; sale = 5; } }
  function paso(dt, m = {}) {
    t += dt; ve.s += dt; ve.sEstado += dt; ve.posAnt = [...ve.pos];
    if (sale > 0) { sale -= dt; if (sale <= 0) { if (acabado) { avisa('fin'); acabado = false; sale = -1; hecho = true; } else ir(ve.tramo === 'prado' ? 'tunel' : 'casa'); } if (ve.tramo !== 'tunel') { ve.rapidez *= .9; return; } }
    const tun = ve.tramo === 'tunel'; if (ve.tramo === 'casa' && ve.cubos < 1) { ve.cubos = Math.min(1, ve.cubos + dt / 3.4); return; }
    const meta = tun ? 20 : m.corre ? (ve.estado === 'carga' ? 3 : 8.5) : 0; ve.rapidez += (meta - ve.rapidez) * (1 - Math.exp(-dt / .25)); if (ve.rapidez < .05) ve.rapidez = 0; const z = ve.rapidez * dt; ve.pos[2] += z; ve.vel[2] = ve.rapidez; ve.d = tun ? ve.d + z : 0;
    if (ve.suelo) {
      if (m.muelle) { if (ve.estado !== 'carga') { pasa('carga'); ve.muelle = 0; avisa('carga'); } ve.muelle = Math.min(1, ve.muelle + dt / .9); }
      else if (ve.estado === 'carga') { ve.salto = ve.muelle; ve.muelle = 0; ve.vel[1] = 5 + 9 * ve.salto; ve.suelo = false; pasa('vuela'); avisa('salta', { fuerza: ve.salto }); if (ve.salto > .6) avisa('galleta'); }
      else pasa(ve.rapidez > .4 ? 'corre' : 'quieto');
      ve.zancada += z; const n = Math.floor(ve.zancada / (tun ? 1.5 : .85)); if (n !== pata && ve.estado !== 'quieto') { pata = n; avisa('pisa', { pata: n % 4, fuerza: .4 + .3 * (n % 2) + ve.rapidez / 60 }); }
    } else { ve.vel[1] -= G * dt; ve.pos[1] += ve.vel[1] * dt; if (ve.vel[1] < 0) pasa('cae'); if (ve.pos[1] <= 0) { const f = Math.min(1, -ve.vel[1] / 14); ve.pos[1] = 0; ve.vel[1] = 0; ve.suelo = true; pasa('posa'); avisa('cae', { fuerza: f }); } } ve.alto = tun ? ve.pos[1] : 0;
    if (ve.tramo === 'prado') { ve.aPuerta = Math.max(0, PRADO - ve.pos[2]); if (ve.pos[2] > sig) { sig += sig % 30 > 24 ? 9 : 5; coge(); } if (ve.pos[2] >= PRADO) puerta(); }
    if (tun && sale < 0) { while (est < ESTILOS.length && ve.d >= ESTILOS[est][0]) { if (est) avisa('estilo', { estilo: ESTILOS[est][1] }); ve.estilo = ESTILOS[est++][1]; } while (lun < LUNAS.length && ve.d >= LUNAS[lun]) avisa('roza', { cual: lun++ }); if (ve.d >= LARGO) puerta(); }
    if (ve.tramo === 'casa' && ve.pos[2] > 24 && !acabado && !hecho) puerta();
  }
  return { ve, oye: (f) => { oidos.add(f); return () => oidos.delete(f); }, paso, ir, total: (n) => { ve.total = n; for (let i = 0; i < 6; i++) ve.madejas[i] = Math.floor((n + 5 - i) / 6); }, cae: () => { ve.pos[1] = 0; ve.suelo = true; avisa('vuelve'); } };
}
/** Una partida entera sin manos: qué se pulsa en cada segundo */
export const SOLA = (s, ve) => (ve.tramo === 'prado' ? { corre: s > 2.6, muelle: (s > 6 && s < 6.35) || (s > 9.5 && s < 10.6) || (s > 14.6 && s < 15.6) || (s > 19 && s < 20.2) } : ve.tramo === 'tunel' ? { muelle: ve.s % 6 > 4.6 && ve.s % 6 < 5.2 } : { corre: ve.suelo && ve.s > 8.6, muelle: false });
