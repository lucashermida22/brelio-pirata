// Una carrera de mentira con los mismos avisos y el mismo «ve» que la de verdad, para oír y probar el sonido sin gráfica.
// paso(dt, { salta, lado }) · ir(tramo) · total(n) · cerca()
export const LARGO = { prado: 640, tunel: 640, torre: 200, nether: 200, casa: 280 }, ORDEN = Object.keys(LARGO);
const G = 26, GIRO = 2 * Math.PI / .42, PUNTA = { tunel: 24 };
export const ESTILOS = [[0, 'foto'], [130, 'manga'], [260, 'neon'], [390, 'grabado'], [520, 'foto']];
const c = (que, d, mas = {}) => ({ que, d, ...mas });
export const COSAS = {
  prado: [c('rampa', 60, { v: 17 }), c('oveja', 125), c('oveja', 140), c('oveja', 155), c('muro', 190), c('turbo', 250), c('muro', 262), c('oveja', 305), c('rampa', 335, { v: 13 }), c('turbo', 380), c('turbo', 415), c('turbo', 450), c('muro', 460), c('muro', 490), c('muro', 520), c('bota', 555), c('bota', 585), c('rampa', 612, { v: 15 })],
  tunel: [c('luna', 40), c('aro', 70), c('aro', 88), c('aro', 106), c('luna', 170), c('rampa', 200, { v: 14 }), c('duro', 245), c('luna', 300), c('aro', 320), c('aro', 335), c('rampa', 420, { v: 16 }), c('luna', 440), c('luna', 540), c('turbo', 560), c('rampa', 590, { v: 13 })],
  torre: [c('bota', 40), c('bota', 65), c('muro', 110), c('turbo', 138), c('muro', 150), c('rampa', 170, { v: 14 })], nether: [c('duro', 45), c('rampa', 80, { v: 13 }), c('muro', 125), c('turbo', 150)], casa: [c('rampa', 40, { v: 14 }), c('muro', 90), c('turbo', 138), c('muro', 150), c('rampa', 190, { v: 17 })],
};

export function creaFalsa() {
  const oidos = new Set(), ve = { tramo: 'prado', s: 0, pos: [0, 0, 0], arriba: [0, 1, 0], giro: 0, vel: [0, 0, 0], estado: 'corre', sEstado: 0, muelle: 0, salto: 0, voltereta: 0, madejas: [0, 0, 0, 0, 0, 0], total: 0, de: 60, lado: 0, alto: 0, rapidez: 18, suelo: true, zancada: 0, d: 0, turbo: 0, vueltas: 0, reloj: 0, giraEnAire: false, caza: { d: -26, lejos: 26, giro: 0, radio: 4 }, estilo: 'foto' };
  let t = 0, vy = 0, i = 0, pata = 0, hilo = 20, est = 1, sale = -1, fin = false, antes = false, gig = -26, alerta = false, seguidas = 0; const rotas = new Set();
  const avisa = (que, mas = {}) => { for (const f of oidos) f({ que, t, pos: [...ve.pos], ...mas }); }, pasa = (e) => { if (ve.estado !== e) { ve.estado = e; ve.sEstado = 0; } };
  const lanza = (v, fuerza) => { vy = v; ve.suelo = false; ve.vueltas = 0; ve.voltereta = 0; ve.salto = fuerza; pasa('vuela'); }, corre = (s) => { ve.turbo = Math.max(ve.turbo, s); avisa('turbo'); };
  function ir(tramo) {
    Object.assign(ve, { tramo, s: 0, pos: [0, 0, 0], d: 0, alto: 0, lado: 0, suelo: true, voltereta: 0, vueltas: 0, turbo: 0, estilo: 'foto', cubos: tramo === 'torre' ? 0 : ORDEN.indexOf(tramo) > 2 ? 1 : undefined, caza: tramo === 'prado' || tramo === 'nether' ? { d: 0, lejos: 26, giro: 0, radio: 4 } : null, aPuerta: LARGO[tramo] }); gig = tramo === 'nether' ? -14 : -26; i = 0; est = 1; hilo = 20; sale = -1; fin = false; vy = 0; rotas.clear(); pasa('corre');
    if (tramo === 'prado') { ve.total = 0; ve.madejas.fill(0); ve.reloj = 0; } avisa('entra', { tramo });
  }
  function cosa(o, n) {
    if (o.que === 'rampa') { if (ve.suelo) { lanza(o.v, .8); avisa('salta', { fuerza: .9 }); avisa('galleta'); } }
    else if (o.que === 'turbo') { if (ve.suelo) corre(.8); } else if (o.que === 'aro') { avisa('aro', { i: n }); corre(.6); } else if (o.que === 'luna') avisa('roza', { cual: n });
    else if (o.que === 'oveja' || o.que === 'bota') { if (ve.alto > .4 && vy < 0) { avisa('bota', { i: n, que2: o.que }); lanza(o.que === 'oveja' ? 10 : 15, .6); } else if (ve.suelo) choca(n); }
    else if (ve.alto < 1.1) { if (ve.turbo > 0 && o.que === 'muro') { rotas.add(n); avisa('rompe', { i: n }); } else choca(n); }
  }
  const choca = (n) => { avisa('choca', { i: n }); ve.rapidez *= .5; pasa('tropieza'); };
  function paso(dt, m = {}) {
    t += dt; ve.s += dt; ve.sEstado += dt; const pulsa = m.salta && !antes; antes = !!m.salta;
    if (sale > 0) { sale -= dt; if (sale <= 0 && !fin) ir(ORDEN[ORDEN.indexOf(ve.tramo) + 1]); if (sale <= 0 && fin) { avisa('fin'); sale = -1; } ve.rapidez *= fin ? .85 : 1; return; } if (fin) return;
    ve.reloj += dt; ve.turbo = Math.max(0, ve.turbo - dt); if (ve.cubos < 1) ve.cubos = Math.min(1, ve.cubos + dt / 3.4);
    if (ve.estado === 'liado') { if (ve.sEstado > 1.5) { avisa('escupe'); lanza(9, .5); gig = ve.d - 26; } else return; }
    const meta = (PUNTA[ve.tramo] || 18) + (ve.turbo > 0 ? 12 : 0); ve.rapidez += (meta - ve.rapidez) * (1 - Math.exp(-dt / (ve.rapidez < meta ? .5 : .3))); ve.d += ve.rapidez * dt; ve.pos[2] = ve.d; ve.aPuerta = LARGO[ve.tramo] - ve.d; ve.lado += ((m.lado || 0) * 4 - ve.lado) * dt * 4;
    if (ve.suelo) {
      if (pulsa) { lanza(9.5, .4); avisa('salta', { fuerza: .4 }); } else if (ve.sEstado > .35 || ve.estado === 'vuela') pasa('corre');
      ve.zancada += ve.rapidez * dt; const n = Math.floor(ve.zancada / 2); if (n !== pata) { pata = n; avisa('pisa', { pata: n % 4, fuerza: .7 }); }
    } else {
      vy -= G * dt; ve.alto += vy * dt; ve.giraEnAire = !!m.salta && ve.sEstado > .12; if (ve.giraEnAire) { ve.voltereta += GIRO * dt; if (ve.voltereta >= 2 * Math.PI) { ve.voltereta -= 2 * Math.PI; ve.vueltas++; } }
      if (ve.alto <= 0) { ve.alto = 0; ve.suelo = true; const f = Math.min(1, -vy / 20), mal = ve.voltereta > .8 && ve.voltereta < 5.5, n = ve.vueltas + (ve.voltereta >= 5.5 ? 1 : 0); ve.voltereta = 0; ve.giraEnAire = false; avisa('cae', { fuerza: f }); if (mal) { avisa('tortazo'); ve.rapidez /= 3; pasa('tropieza'); } else { pasa('posa'); if (n) { const s = [0, .7, 1.7, 3][Math.min(3, n)]; avisa('truco', { vueltas: n, turbo: s }); corre(s); } } ve.vueltas = 0; }
    } ve.pos[1] = ve.alto; ve.vel[1] = ve.suelo ? 0 : vy;
    const L = COSAS[ve.tramo]; while (i < L.length && ve.d >= L[i].d) { cosa(L[i], i); i++; }
    if (ve.d > hilo) { hilo += ++seguidas % 5 ? 4 : 22; if (ve.total < ve.de) { const k = Math.floor(ve.total / 5) % 6; ve.madejas[k]++; ve.total++; avisa('madeja', { color: k, total: ve.total }); } }
    if (ve.tramo === 'tunel') while (est < ESTILOS.length && ve.d >= ESTILOS[est][0]) { ve.estilo = ESTILOS[est++][1]; avisa('estilo', { estilo: ve.estilo }); }
    if (ve.caza) { gig += (ve.tramo === 'nether' ? 21.5 : 20.6) * dt; gig = Math.max(gig, ve.d - 34); const x = ve.d - gig; ve.caza = { d: gig, lejos: x, giro: gig / 4, radio: 4 }; if (x < 8 && !alerta) { alerta = true; avisa('peligro'); } if (x > 11) alerta = false; if (x < 1 && ve.suelo) { avisa('lia'); pasa('liado'); } }
    if (ve.d >= LARGO[ve.tramo]) { avisa('puerta', { tramo: ve.tramo }); if (ve.tramo === 'casa') { fin = true; sale = 5; avisa('meta', { tiempo: ve.reloj - ve.total * .1, medalla: 'oro', record: true }); } else sale = ve.tramo === 'prado' || ve.tramo === 'tunel' ? .6 : .15; }
  }
  return { ve, rotas, oye: (f) => { oidos.add(f); return () => oidos.delete(f); }, paso, ir, cerca: () => { gig = ve.d - 9; }, total: (n) => { ve.total = n; for (let k = 0; k < 6; k++) ve.madejas[k] = Math.min(5, Math.max(0, Math.floor((n - k * 5) / 2))); } };
}
/** La carrera entera sin manos. Vuelve qué se pulsa en cada paso; a propósito falla un truco en el prado y se deja alcanzar en el nether */
export function creaSola() {
  let gira = false;
  return (ve) => {
    if (!ve.suelo) { const w = ve.vel[1], T = (w + Math.sqrt(w * w + 2 * G * Math.max(0, ve.alto))) / G; if (ve.sEstado < .12) { gira = ve.salto > .5; return {}; } const falla = ve.tramo === 'prado' && ve.d > 335 && ve.d < 365; if (falla) return { salta: true }; const falta = (2 * Math.PI - ve.voltereta) / GIRO; if (ve.voltereta < .3 && (T < .47 || !gira)) return {}; return { salta: ve.voltereta > .3 ? falta > .02 : true }; }
    const o = COSAS[ve.tramo].find((x) => x.d > ve.d && x.d < ve.d + ve.rapidez * .5 && ['muro', 'duro', 'oveja', 'bota'].includes(x.que)); if (!o) return {}; const x = (o.d - ve.d) / ve.rapidez;
    if (ve.tramo === 'nether' && o.que === 'duro') return {}; if (o.que === 'muro' && ve.turbo > x) return {}; return { salta: x < (o.que === 'muro' || o.que === 'duro' ? .3 : .62) && ve.sEstado > .05 };
  };
}
