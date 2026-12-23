// La carrera: Brinco corre solo por una curva; se esquiva, se salta y se gira en el aire. A pasos fijos y sin gráfica. Reglas en CONTRATO.md.
//   const p = creaCarrera(forma, { madejas, de, reloj, avisa });  p.paso({ x, z, salta });  p.estado(k)      z < 0 es S: derrapa en el suelo y pica en el aire
//   El tacto (por qué cada número): «Cómo se siente» en CONTRATO.md; se mide con  node animations/brinco/tools/tacto.mjs
import { metros, PISA as APOYA } from './brinco/mueve.js';
export const PASO = 1 / 60;
const G = 26, SALTO = 10.4, SOSTIENE = 0.2, TARDE = 0.12, VUELTA = 0.5, PREMIO = [0, 0.7, 1.7, 3, 4.2, 5], TOPE = 5, R = 4, DOS = 2 * Math.PI, CHISPA = [0.45, 1], EMPUJE = [0, 0.5, 1.2], COSTADO = [Math.cos(0.96), Math.sin(0.96)];
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), mezcla = (a, b, k) => a + (b - a) * k, corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hacia = (x, meta, paso) => (x < meta ? Math.min(meta, x + paso) : Math.max(meta, x - paso));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

/** Suelos añadidos: rampas que lanzan, tejados y puentes. l: [{ d0, d1, lado, medio, h0, h1 }], metros sobre la curva */
export function conRampas(l, base = () => 0) {
  return (d, lado, alto = 1e3) => { let h = base(d, lado, alto); for (const r of l) if (d >= r.d0 && d <= r.d1 && Math.abs(lado - r.lado) <= r.medio + 0.35) { const k = (d - r.d0) / (r.d1 - r.d0), y = (r.h0 || 0) + (r.h1 - (r.h0 || 0)) * k ** 1.6; if (y > h && y <= alto + 0.9) h = y; } return h; };
}
/** Un punto del mundo a tantos metros de carrera, a la derecha y por encima de la curva */
export function sitio(forma, d, lado = 0, alto = 0) { const c = forma.curva(d), r = cruz(c.t, c.n); return [0, 1, 2].map((i) => c.p[i] + r[i] * lado + c.n[i] * alto); }

export function creaCarrera(forma, { madejas = [0, 0, 0, 0, 0, 0], de = 0, reloj = 0, calma = false, avisa = () => {} } = {}) {      // calma: de paseo, sin bola detrás y sin castigos
  const MAS = calma ? 6 : 12, hay = forma.madejas || [], cogida = hay.map(() => false), cosas = forma.cosas || [], gastada = cosas.map(() => false), punta = forma.punta || 24, piso = forma.piso || (() => 0), rozadas = new Set();
  const e = { tramo: forma.id, s: 0, reloj, pos: [0, 0, 0], arriba: [0, 1, 0], adelante: [0, 0, 1], giro: 0, vel: [0, 0, 0], rapidez: punta * 0.8, zancada: 0, fase: 0, ladea: 0, estado: 'corre', sEstado: 0, muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [...madejas], total: madejas.reduce((a, b) => a + b, 0), de: de + hay.length,
    d: 0, lado: 0, alto: 0, cubos: /^(torre|nether|casa)$/.test(forma.id) ? 1 : 0, aPuerta: forma.largo, turbo: 0, vueltas: 0, derrapa: 0, chispa: 0, carga: 0, giraEnAire: false, susto: false, calma, caza: forma.madeja && !calma ? { d: -R - 10, lejos: 14, giro: 0, radio: R, y: 0, pos: [0, 0, 0] } : null };
  let n = 0, vy = 0, vSuelo = 0, vLado = 0, antes = false, aire = 0, sube = 0, ang = 0, prisa = 0, libreDe = 0, torpe = 0, lio = 0, cae = 0, acabado = false, proximoE = 0, proximoC = 0, cuesta = 0, avisado = false, saltado = false, vBola = 0, seco = false, llanoSalto = false, sobre = false, pelo = 0, clava = 0;
  const CLAVA = { choca: 4, tortazo: 5, rompe: 3, lia: 6 };      // pasos que se queda todo clavado en un golpe: el parón es lo que hace que se note
  const di = (que, mas) => { if (!calma) clava = Math.max(clava, que === 'truco' && mas.vueltas > 1 ? 3 : CLAVA[que] || 0); avisa({ que, t: e.s, pos: [...e.pos], ...mas }); }, pon = (q) => { if (e.estado !== q) { e.estado = q; e.sEstado = 0; } }, premia = (s) => { e.turbo = Math.min(TOPE, e.turbo + s); };
  const llano = () => { ang = 0; e.voltereta = 0; e.giraEnAire = false; };

  function tropieza(f, que, mas) {
    if (calma) { suelta(false); libreDe = 1.3; if (que === 'choca') { e.rapidez *= 0.8; di(que, mas); if (e.suelo) { e.suelo = false; saltado = true; aire = sube = 0; vSuelo = 0; llanoSalto = seco = true; vy = 5; e.vueltas = 0; llano(); e.salto = 0.2; pon('vuela'); } } else pon('posa'); return; }      // un botecito, y a seguir
    e.rapidez *= f; e.turbo = 0; torpe = 0.5; suelta(false); libreDe = 1.3; di(que, mas); if (e.suelo) pon('tropieza'); }
  function salta(fuerza = SALTO) { suelta(); llanoSalto = seco = vSuelo <= 3; sobre = false; vy = Math.max(0, lanza()) + fuerza * (vSuelo > 3 ? 0.55 : 1); e.suelo = false; saltado = true; aire = 0; sube = SOSTIENE; prisa = 0; e.vueltas = 0; llano(); e.salto = 0.6; pon('vuela'); di('salta', { fuerza: 0.6 }); }
  const lanza = () => (vSuelo > 3 ? Math.min(20, vSuelo * 1.9) : 0);
  function aterriza(h) {
    const v = -vy, resto = ang % DOS, bien = resto < 1 || resto > DOS - 1.5; if (resto > DOS - 1.5) e.vueltas++; e.alto = h; e.suelo = true; vy = 0; vSuelo = 0; seco = false; di('cae', { fuerza: lim(v / 20, 0, 1) }); const c = e.vueltas; e.vueltas = 0; llano();
    if (!bien) return tropieza(0.45, 'tortazo'); pon('posa');
    // la voltereta paga si hay algo en juego: rampa, rebote o un muro por debajo. En llano no da nada; si no, aporrear ESPACIO gana a jugar bien
    if (c && (!llanoSalto || sobre)) { const t = PREMIO[Math.min(c, PREMIO.length - 1)] * (llanoSalto ? 0.7 : 1); premia(t); e.rapidez = Math.max(e.rapidez, punta + MAS * 0.6); di('truco', { vueltas: c, turbo: t }); }
    if (prisa > 0) salta();
  }
  function bota(i, fuerza) { seco = llanoSalto = false; vy = fuerza; e.suelo = false; saltado = true; aire = 0; sube = 0; if (ang % DOS > DOS - 1.5) e.vueltas++; llano(); e.salto = 1; pon('vuela'); premia(0.25); di('bota', { i, que2: cosas[i].que }); }

  // derrape: al soltarlo, turbo según lo cargado. Se paga solo si se suelta queriendo, no con un golpe
  function suelta(paga = true) {
    if (!e.derrapa) return; const n = e.chispa; e.derrapa = e.chispa = e.carga = 0; if (paga && n) { premia(EMPUJE[n]); e.rapidez = Math.max(e.rapidez, punta + MAS * 0.5); di('derrape', { nivel: n, turbo: EMPUJE[n] }); }
  }
  // pasar rozando algo que tira da un empujón: esquivar por poco renta más que ir por lo ancho
  function porLosPelos(c, cl, i) {
    if (pelo > 0 || libreDe > 0 || c.que === 'bota') return; const l = Math.abs(e.lado - cl) - c.medio - 0.45, a = e.alto - (c.base ?? 0) - (c.alto ?? 1);
    if (a < -0.3 && l > 0 && l < 0.8) { pelo = 0.5; premia(0.35); di('pelo', { i }); }
  }

  function tropiezos(d0) {
    for (let i = 0; i < cosas.length; i++) {
      const c = cosas[i]; if (gastada[i] || Math.abs(c.d - e.d) > 6) continue; const cl = c.mueve ? c.mueve(e.s) : c.lado;
      if (c.que === 'aro') { if (d0 < c.d && e.d >= c.d && Math.hypot(e.lado - cl, e.alto + 1 - c.alto) < c.medio) { gastada[i] = true; premia(0.6); di('aro', { i }); } continue; }
      if (d0 < c.d && e.d >= c.d && c.que !== 'turbo') { if (!e.suelo && Math.abs(e.lado - cl) < c.medio + 0.45) sobre = true; porLosPelos(c, cl, i); }
      if (Math.abs(e.d - c.d) > (c.largo ?? 0.5) + 0.6 || Math.abs(e.lado - cl) > c.medio + 0.45) continue;
      const b = c.base ?? 0, a = e.alto - b, y = c.alto ?? 1;
      if (c.que === 'turbo') { if (a < 0.6) { gastada[i] = true; premia(0.8); di('turbo', { i }); } continue; }
      if (a > y + 0.1 || a < -2) continue;
      if ((c.que === 'oveja' || c.que === 'bota') && !e.suelo && vy < 0 && a > y * 0.3) { bota(i, c.fuerza ?? (c.que === 'bota' ? 17 : 11.5)); continue; }
      if (a > y - 0.3) continue;
      if (e.turbo > 0 && c.que !== 'duro') { gastada[i] = true; di('rompe', { i }); continue; }
      if (libreDe > 0) { if (c.que === 'muro') { gastada[i] = true; di('rompe', { i }); } continue; }
      if (c.que === 'oveja' || c.que === 'muro') gastada[i] = true; tropieza(c.que === 'oveja' ? 0.65 : 0.5, 'choca', { i });
    }
  }

  function persigue() {
    const c = e.caza; if (!c) return; const encima = (forma.sustos || []).some(([a, b]) => e.d > a - 34 && e.d < b);      // en los sustos llega a tres metros (sin girar la cámara: de cara, A y D irían al revés), pero solo pilla a quien tropieza
    const v0 = lio > 0 ? 9 : encima && torpe <= 0 ? Math.max(punta * 0.8, e.rapidez + (c.lejos - 3) * 1.5) : c.lejos > 13 ? e.rapidez + (c.lejos - 13) * 0.9 : punta * (c.lejos < 6 ? 0.97 : 1.05);
    const v = e.s < 0.6 ? 0 : v0; if (n === 36) di('gigante', { fuerza: 1, lejos: c.lejos }); c.d += v * PASO; c.giro += (v * PASO) / R; c.lejos = e.d - c.d - R;
    const h = Math.max(0, piso(c.d, 0, c.y + 0.5)), y0 = c.y;      // también salta por las rampas, y al caer tiembla todo
    if (h >= c.y - 0.05) { if (vBola < -5) di('gigante', { fuerza: lim(-vBola / 16, 0, 1) * lim(1.2 - c.lejos / 24, 0, 1), lejos: c.lejos }); c.y = h; vBola = Math.min(13, Math.max(0, (h - y0) / PASO)); } else { vBola -= G * PASO; c.y = Math.max(h, c.y + vBola * PASO); }
    c.pos = sitio(forma, c.d, 0, R + c.y + (e.s < 0.6 ? 30 * (1 - (e.s / 0.6) ** 2) : 0));
    if (!lio && c.y < 1.5 && c.lejos < 0.6 && !acabado && libreDe <= 0) { suelta(false); lio = 1.3; e.turbo = 0; e.vueltas = 0; llano(); e.suelo = false; let q = 5; while (q-- && e.total > 0) { const k = e.madejas.indexOf(Math.max(...e.madejas)); e.madejas[k]--; e.total--; } di('lia', { total: e.total }); }
    const cerca = c.lejos < 8; if (cerca && !avisado) di('peligro'); avisado = cerca;
  }
  function liado() {      // pegado al costado de la gigante, el que da a la cámara: baja por delante, pasa por debajo, sube por detrás y sale disparado
    lio -= PASO; const c = e.caza, k = 1 - Math.max(0, lio) / 1.3, a = Math.PI / 2 - k * DOS * 0.95, s = e.lado < 0 ? -1 : 1, r = (R + 0.2) * COSTADO[0]; e.d = c.d + Math.sin(a) * r; e.alto = c.y + R + Math.cos(a) * r; e.lado = s * (R + 0.2) * COSTADO[1]; e.rapidez = 9; pon('liado');
    const q = forma.curva(e.d), w = cruz(q.t, q.n), n0 = q.n.map((x, i) => (x * Math.cos(a) + q.t[i] * Math.sin(a)) * COSTADO[0] + w[i] * s * COSTADO[1]); coloca(n0, q.t.map((x, i) => x * Math.cos(a) - q.n[i] * Math.sin(a)));
    if (lio <= 0) { lio = 0; e.d = c.d + R + 5; e.alto = 6; e.lado = s * 1.5; e.rapidez = punta + 6; vy = 9; vLado = 0; saltado = true; sube = 0; aire = 0; libreDe = 2; pon('vuela'); coloca(); di('escupe'); }
  }
  function coloca(arriba, adelante) {
    const c = forma.curva(e.d), r = cruz(c.t, c.n), v = Math.max(6, e.rapidez); e.pos = [0, 1, 2].map((i) => c.p[i] + r[i] * e.lado + c.n[i] * e.alto); e.arriba = arriba || [...c.n];
    e.adelante = adelante || norma(c.t.map((x, i) => x + r[i] * (vLado / v + e.derrapa * 0.4) + c.n[i] * cuesta)); if (!arriba && cuesta) e.arriba = norma(cruz(e.adelante, cruz(c.n, e.adelante))); e.giro = Math.atan2(e.adelante[0], e.adelante[2]);
  }

  function corre({ x = 0, z = 0, salta: tecla = false }) {
    const baja = z < -0.5; pelo = Math.max(0, pelo - PASO);
    const d0 = e.d, pos0 = e.pos, pulsa = tecla && !antes; antes = tecla; libreDe = Math.max(0, libreDe - PASO); torpe = Math.max(0, torpe - PASO); prisa = Math.max(0, prisa - PASO);
    if (lio > 0) { liado(); e.vel = e.pos.map((q, i) => (q - pos0[i]) / PASO); return; }
    if (cae > 0) { cae -= PASO; e.rapidez = 0; e.alto = Math.max(e.alto - PASO * 3, piso(e.d, e.lado, 1e3)); coloca(); if (cae <= 0) { e.rapidez = punta * 0.7; vy = 0; } return; }
    const top = (punta + (e.turbo > 0 ? MAS : 0)) * (torpe > 0 ? 0.6 : 1); e.turbo = Math.max(0, e.turbo - PASO); e.rapidez = hacia(e.rapidez, top, (e.rapidez < top ? (e.turbo > 0 ? 60 : 30) : 9) * PASO);
    const q0 = forma.curva(e.d - 2), q1 = forma.curva(e.d + 2), c0 = forma.curva(e.d), r0 = cruz(c0.t, c0.n), tuerce = lim([0, 1, 2].reduce((a, i) => a + ((q1.t[i] - q0.t[i]) / 4) * r0[i], 0), -0.05, 0.05);      // cuánto dobla la pista hacia la derecha, en radianes por metro
    e.d += (e.rapidez * PASO) / lim(1 - tuerce * e.lado, 0.8, 1.25);      // por dentro de la curva se recorre menos
    const an = forma.ancho(e.d, e.total) - 0.8; const quiere = Math.sign(x);
    if (e.suelo && baja && quiere && !e.derrapa && torpe <= 0) { e.derrapa = quiere; di('derrapa', { lado: quiere }); } else if (e.derrapa && !baja) suelta();
    const fuera = e.suelo ? lim(-tuerce * e.rapidez ** 2 * 0.45, -2.8, 2.8) : 0;      // la curva echa hacia fuera: hay que llevar a Brinco, no solo esquivar
    const va = e.derrapa ? e.derrapa * (quiere === e.derrapa ? 6.5 : quiere ? -3.5 : 1.8) + fuera * 0.4 : x * (9.5 + e.rapidez * 0.12) + fuera, frena = vLado * va < 0 || Math.abs(va) < Math.abs(vLado);
    vLado = hacia(vLado, va, (e.suelo ? (frena ? 125 : 90) : frena ? 80 : 60) * PASO);      // cambiar de lado o parar es más rápido que arrancar
    if (e.derrapa && e.suelo) { e.carga += PASO * (Math.abs(vLado) > 1 ? 1 : 0.35) * (tuerce * e.derrapa > 0.004 ? 1.35 : 0.85); const n = e.carga >= CHISPA[1] ? 2 : e.carga >= CHISPA[0] ? 1 : 0; if (n > e.chispa) { e.chispa = n; di('chispa', { nivel: n }); } }
    e.lado += vLado * PASO; if (Math.abs(e.lado) > an) { e.lado = hacia(e.lado, Math.sign(e.lado) * an, 16 * PASO); if (vLado * e.lado > 0) vLado = 0; }
    e.ladea = hacia(e.ladea, e.derrapa ? -e.derrapa * 1.15 : -vLado / 11, 9 * PASO);
    let h = piso(e.d, e.lado, e.alto); if (e.suelo) {
      if (h < e.alto - 0.7) { const v = lanza(); if (pulsa && v) salta(); else { suelta(); seco = llanoSalto = false; e.suelo = false; saltado = false; aire = 0; sube = 0; vy = v; e.vueltas = 0; llano(); e.salto = v ? 1 : 0; pon(v ? 'vuela' : 'cae'); if (v) di('salta', { fuerza: 1 }); } }
      else { vSuelo = (h - e.alto) / PASO; e.alto = h; if (pulsa) salta(); }
      cuesta = hacia(cuesta, e.suelo ? lim(vSuelo / Math.max(8, e.rapidez), -0.6, 0.6) : 0, 5 * PASO);
    } else {
      aire += PASO; cuesta = hacia(cuesta, 0, 2 * PASO); const falta = vy < 0 ? (e.alto - h) / -vy : 9;
      if (pulsa) { if (!saltado && aire < TARDE) salta(); else if (falta < VUELTA * 0.72 && !e.giraEnAire) prisa = falta + 0.06; else e.giraEnAire = true; }      // si ya no da tiempo a girar, cuenta como el salto siguiente
      if (sube > 0 && tecla && !e.giraEnAire) { sube -= PASO; vy += G * PASO; } else sube = 0;
      if (e.giraEnAire) { const a0 = ang; const queda = ((DOS - (ang % DOS)) / DOS) * VUELTA, ayuda = !tecla && vy < 0 && queda > falta && queda < falta * 1.7 ? queda / Math.max(PASO, falta) : 1;      // si le falta un poco para acabar, gira más deprisa
        ang += (DOS * PASO * ayuda) / VUELTA; if (Math.floor(ang / DOS) > Math.floor(a0 / DOS)) { e.vueltas++; di('vuelta', { vueltas: e.vueltas }); if (!tecla || falta < VUELTA * 0.45) { ang = Math.floor(ang / DOS) * DOS; e.giraEnAire = false; } } e.voltereta = ang % DOS; }
      if (vy < 0 && e.estado === 'vuela') pon('cae');
      const pica = baja && !e.giraEnAire, peso = pica ? 3 : !seco ? (vy < 0 ? 1.1 : 1) : vy < -1.5 ? 1.75 : Math.abs(vy) <= 1.5 && tecla ? 0.7 : 1.2; if (pica) sube = 0;      // el salto propio sube ligero, se aguanta un pelo arriba y cae con peso; las rampas vuelan como siempre
      vy = Math.max(-34, vy - G * PASO * peso); e.alto += vy * PASO;
      if (vy <= 0 && e.alto <= h) aterriza(h);
    }
    if (e.alto < -9) { let q = e.d + 1; while (q < forma.largo && !(Number.isFinite(piso(q, 0, 1e3)) && Number.isFinite(piso(q + 4, 0, 1e3)))) q++; e.d = q + 2; e.lado = vLado = 0; e.alto = piso(e.d, 0, 1e3) + 3.4; e.suelo = false; vy = 0; cae = calma ? 0.35 : 0.8; e.turbo = 0; e.vueltas = 0; llano(); libreDe = 2.5; pon('cae'); if (e.caza) e.caza.d = Math.min(e.caza.d, e.d - R - 30); di('vuelve'); }
    tropiezos(d0); coloca(); e.vel = e.pos.map((q, i) => (q - pos0[i]) / PASO);
    const f0 = e.fase; e.zancada += e.rapidez * PASO; e.fase += (e.rapidez * PASO) / metros(e.rapidez) / Math.max(1, e.rapidez / 13); if (e.suelo) { APOYA.forEach((q, pata) => { if (Math.floor(e.fase - q) > Math.floor(f0 - q)) di('pisa', { pata, fuerza: lim(e.rapidez / 20, 0.3, 1) }); }); if (!(e.estado === 'posa' && e.sEstado < 0.18) && !(torpe > 0 && e.estado === 'tropieza')) pon('corre'); }
    hay.forEach((m, i) => { if (!cogida[i] && Math.abs(m.d - e.d) < 1.4 && Math.abs(m.lado - e.lado) < 1.7 && Math.abs(m.alto - e.alto) < 2) { cogida[i] = true; e.madejas[m.color]++; e.total++; di('madeja', { i, color: m.color, total: e.total, pos: [...m.pos] }); } });
    (forma.lunas || []).forEach((l, i) => { if (!rozadas.has(i) && e.d >= l.d && Math.abs(l.lado - e.lado) < (l.cerca ?? 4)) { rozadas.add(i); di('roza', { cual: l.cual }); } });
    while (forma.estilos?.[proximoE] && e.d >= forma.estilos[proximoE].d) { const { d, ...q } = forma.estilos[proximoE++]; di('estilo', { estilo: q.todo, cambio: q }); }
    if (forma.cortes?.[proximoC] <= e.d) { proximoC++; di('portal'); }
    e.aPuerta = Math.max(0, forma.largo - e.d); if (!acabado && e.d >= forma.largo) { acabado = true; di('puerta', { tramo: e.tramo }); }
  }
  for (const c of cosas) c.base ??= Number.isFinite(piso(c.d, c.lado || 0, 1e3)) && c.que !== 'aro' ? piso(c.d, c.lado || 0, 1e3) : 0;
  e.alto = piso(0, 0, 1e3); coloca(); if (e.caza) persigue(); const copia = () => ({ ...e, pos: [...e.pos], vel: [...e.vel], arriba: [...e.arriba], adelante: [...e.adelante], madejas: [...e.madejas], caza: e.caza && { ...e.caza } }); let ant = copia();
  return {
    forma, cogida, gastada, e, get acabado() { return acabado; },
    paso(teclas) { ant = copia(); if (clava > 0) { clava--; return; } n++; e.s = n * PASO; if (!acabado) e.reloj += PASO; e.sEstado += PASO; if (!acabado) { corre(teclas); persigue(); } else { e.rapidez = 0; pon('quieto'); } forma.paso?.(e, PASO, di); },
    estado(k) {
      const o = { ...e }, m3 = (a, b) => a.map((x, i) => mezcla(x, b[i], k)); for (const q of ['pos', 'vel', 'arriba', 'adelante']) o[q] = m3(ant[q], e[q]); for (const q of ['s', 'reloj', 'rapidez', 'zancada', 'fase', 'ladea', 'd', 'lado', 'alto', 'turbo', 'aPuerta']) o[q] = mezcla(ant[q], e[q], k);
      if (e.sEstado > ant.sEstado) o.sEstado = mezcla(ant.sEstado, e.sEstado, k); o.giro = ant.giro + corto(e.giro - ant.giro) * k; o.voltereta = e.voltereta < ant.voltereta ? e.voltereta : mezcla(ant.voltereta, e.voltereta, k); if (Math.hypot(...e.pos.map((q, i) => q - ant.pos[i])) > 4) { o.pos = [...e.pos]; o.d = e.d; }
      if (e.caza) o.caza = { ...e.caza, d: mezcla(ant.caza.d, e.caza.d, k), giro: mezcla(ant.caza.giro, e.caza.giro, k), lejos: mezcla(ant.caza.lejos, e.caza.lejos, k), pos: m3(ant.caza.pos, e.caza.pos) }; return o;
    },
  };
}
