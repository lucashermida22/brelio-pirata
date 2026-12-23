// El combate: 8×7 casillas, cada pieza va a por la que tiene más cerca, pega, junta maná y lanza su habilidad. Lógica pura y con semilla: la pantalla solo escucha `ev`.
//   const B = new Combate({ yo, el, semilla })     yo, el: { mesa: [{ id, est, objetos, f, c, uid, vida?… }], rasgos: [{ id, paso }], cierzo }   las dos partes en coordenadas propias (f de 4 a 7)
//   B.avanza(dt) · B.ev: lo ocurrido desde la última lectura (vacíalo tú) · B.fin: null o { gana: 0 | 1 | -1, vivos: [n, n] }
import { PIEZAS, ESTRELLA, RASGOS, CORTA, FILAS, COLS, dist, vecinas, enPlano, espejo, objeto } from './datos.js';
import { creaAzar } from './azar.js';

export const PASO = 1 / 30, ANDA = .42;      // segundos por casilla
const CURA_BAJA = .33, INF = 1e9, k3 = (v, est) => v[est - 1];

export class Combate {
  constructor({ yo, el, semilla = 1 }) {
    this.t = 0; this.resto = 0; this.azar = creaAzar(semilla); this.ev = []; this.cola = []; this.fin = null; this.U = [];
    [yo, el].forEach((J, lado) => { for (const p of J.mesa) this.entra(p, lado, J); });
    [yo, el].forEach((J, lado) => this.rasgos(J, lado));
    for (const u of this.U) { u.vida = u.vidaMax; u.mana = Math.min(u.manaMax - 1, u.mana); if (this.lleva(u, 'corona')) this.escuda(u, u.vidaMax * .2, 8); if (u.id === 'sarrio') this.programa(.35, () => this.salta(u)); }
  }
  entra(p, lado, J) {
    const d = PIEZAS[p.id], e = p.est - 1, [f, c] = lado ? espejo(p.f, p.c) : [p.f, p.c];
    const u = { i: this.U.length, uid: p.uid, id: p.id, est: p.est, lado, f, c, d, objetos: p.objetos || [], suyos: J.suyos?.get(p.uid) || d.rasgos, vidaMax: d.vida * ESTRELLA.vida[e] * (p.fuerza || 1), ad: d.ad * ESTRELLA.ad[e] * (p.fuerza || 1), as: d.as, ap: 1, res: d.res, alcance: d.alcance, manaMax: d.mana[1], mana: d.mana[0], manaS: d.papel === 'lejos' ? 2 : 0, adx: 1, asx: 1, roba: 0, crit: .25,
      escudos: [], quieta: 0, aturde: 0, espera: .15 + .12 * (this.U.length % 4), libre: 0, traba: 0, ocupada: 0, quema: null, herida: 0, blando: 0, ritmo: null, blanco: null, va: null, viva: true, oculta: 0, hecho: 0, encaja: 0, cura: 0, golpes: 0, lanzadas: 0, usado: {}, tozudo: 0, reloj: {} };
    let mas = 1; for (const x of u.objetos) { const a = objeto(x).da, ef = objeto(x).e; u.vidaMax += a.vida || 0; u.adx += a.ad || 0; u.asx += a.as || 0; u.ap += a.ap || 0; u.res += a.res || 0; u.manaS += a.mana || 0; if (ef === 'pincha') mas += .06; if (ef === 'hoguera') mas += .08; if (ef === 'jamon') mas += .18; if (ef === 'voto') u.mana += 20; if (ef === 'ibon') u.mana += 10; } u.vidaMax *= mas; this.U.push(u); return u;
  }
  lleva(u, e) { return u.objetos.some((x) => objeto(x).e === e); }
  es(u, r) { return u.suyos.includes(r); }
  de(lado) { return this.U.filter((u) => u.viva && u.lado === lado); }
  rasgos(J, lado) {
    const T = {}; for (const r of J.rasgos || []) if (r.paso) T[r.id] = RASGOS[r.id].v[r.paso - 1]; (this.T ||= [])[lado] = T; if (J.cierzo) (this.cierzo ||= [])[1 - lado] = J.cierzo;
    for (const u of this.de(lado)) { if (T.aragon && this.es(u, 'aragon')) { u.adx += T.aragon; u.ap += T.aragon; } if (T.hambre && this.es(u, 'hambre')) u.roba += T.hambre; if (T.muro) u.res += this.es(u, 'muro') ? T.muro : 10; if (T.escandalo && this.es(u, 'escandalo')) u.manaS += T.escandalo; if (T.carga && this.es(u, 'carga')) u.asx += T.carga; if (T.scout) this.escuda(u, T.scout, INF); }
  }
  programa(d, fn) { this.cola.push({ t: this.t + d, fn }); }
  di(k, o = {}) { this.ev.push({ k, t: this.t, ...o }); }

  // ── daño, curas y escudos ──
  prorroga() { return Math.max(0, this.t - CORTA.prorroga); }
  dana(de, a, n, { hab = false, fijo = false, crit = false } = {}) {
    if (!a.viva || a.oculta > this.t || this.fin) return 0; if (crit) n *= 1.4; if (de) { n *= 1 + .1 * this.prorroga(); if (this.lleva(de, 'gigantes') && a.vidaMax > 1500) n *= 1.2; }
    if (!fijo) { const r = a.res * (a.blando > this.t ? .7 : 1); n *= 100 / (100 + r); } let q = n; for (const s of a.escudos) { if (s.hasta < this.t) continue; const x = Math.min(s.n, q); s.n -= x; q -= x; if (q <= 0) break; } a.escudos = a.escudos.filter((s) => s.n > 0 && s.hasta >= this.t); a.vida -= q;
    if (de) { de.hecho += n; const r = de.roba; if (r) this.sana(de, n * r); if (this.lleva(de, 'comparte')) { const m = this.de(de.lado).filter((x) => x !== de).sort((x, y) => x.vida / x.vidaMax - y.vida / y.vidaMax)[0]; if (m) this.sana(m, n * .2); } } a.encaja += n;
    this.di('dano', { a: a.i, de: de?.i, n: Math.round(n), hab, crit, fijo }); if (a.d.papel === 'muro') this.junta(a, Math.min(12, n * .025)); this.sufre(a, de); if (a.vida <= 0) this.cae(a, de); return n;
  }
  /** Lo que se dispara al bajar de cierta vida o al recibir un golpe. */
  sufre(a, de) {
    const v = a.vida / a.vidaMax, una = (e, bajo) => a.vida > 0 && v <= bajo && !a.usado[e] && this.lleva(a, e) && (a.usado[e] = true); if (una('cachirulo', .6)) this.escuda(a, a.vidaMax * .4, 5); if (una('voto', .4)) { this.escuda(a, a.vidaMax * .2, 5); this.junta(a, 15); } if (una('noche', .4)) { a.oculta = this.t + .7; this.sana(a, (a.vidaMax - a.vida) * .2); this.di('oculta', { a: a.i }); }
    if (this.lleva(a, 'tozudo')) this.terco(a); if (de && de.lado !== a.lado && this.lleva(a, 'pincha') && (a.reloj.pincha || 0) <= this.t) { a.reloj.pincha = this.t + 2; for (const x of this.cerca(a, 1, 1 - a.lado)) this.dana(null, x, 100); this.di('pincha', { a: a.i }); }
  }
  terco(u) { if (u.tozudo < 25) { u.tozudo++; u.adx += .02; u.ap += .02; } }
  sana(u, n) { if (!u.viva) return; if (u.herida > this.t) n *= 1 - CURA_BAJA; n *= 1 - Math.min(.7, .1 * this.prorroga()); const x = Math.min(n, u.vidaMax - u.vida); if (x <= 0) return; u.vida += x; u.cura += x; if (x > 40) this.di('cura', { a: u.i, n: Math.round(x) }); }
  escuda(u, n, d) { u.escudos.push({ n, hasta: this.t + d }); this.di('escudo', { a: u.i, n: Math.round(n) }); }
  escudo(u) { return u.escudos.reduce((s, x) => s + (x.hasta >= this.t ? x.n : 0), 0); }
  para(u, s) { if (!u.viva || u.oculta > this.t) return; s *= 1 - Math.min(.7, .1 * this.prorroga()); u.aturde = Math.max(u.aturde, this.t + s); this.di('aturde', { a: u.i, s }); }
  prende(de, a, s) { a.quema = { hasta: this.t + s, de, sig: Math.min(a.quema?.sig ?? INF, this.t + 1) }; a.herida = Math.max(a.herida, this.t + s); }
  junta(u, n) { if (u.traba > this.t || !u.viva) return; u.mana = Math.min(u.manaMax, u.mana + n); }
  marca(de, a, hab) { if (this.lleva(de, 'cierzo')) a.blando = this.t + 5; if (hab ? this.lleva(de, 'migas') : this.lleva(de, 'quema')) this.prende(de, a, hab ? 10 : 5); }
  /** Daño de habilidad: con el poder de quien la lanza y las marcas de sus objetos. */
  hiere(de, a, n, o = {}) { if (!a.viva) return; this.marca(de, a, true); return this.dana(de, a, n, { hab: true, ...o }); }
  cae(a, de) {
    if (!a.viva) return; if (a.id === 'galleta' && a.est === 3 && !a.usado.vuelve) { a.usado.vuelve = true; a.vida = a.vidaMax * .5; a.quema = null; this.di('levanta', { a: a.i }); return; }
    a.viva = false; a.vida = 0; this.di('muere', { a: a.i, de: de?.i }); const h = this.T[a.lado]?.horno; if (h && this.es(a, 'horno')) { this.di('estalla', { a: a.i }); for (const x of this.cerca(a, 1, 1 - a.lado)) this.dana(a, x, h, { hab: true }); }
  }
  comido(a, de) { a.escudos = []; a.usado.vuelve = true; const n = a.vida; de.hecho += n; a.encaja += n; this.di('traga', { a: a.i, de: de.i }); a.vida = 0; this.cae(a, de); }

  // ── casillas ──
  quien(f, c) { return this.U.find((u) => u.viva && u.f === f && u.c === c); }
  cerca(u, r, lado) { return this.U.filter((x) => x.viva && x !== u && x.lado === lado && dist(u, x) <= r); }
  hueco(cerca, max = 9) { let m = null, d = INF; for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) { const k = dist(cerca, { f, c }); if (k < d && k <= max && k > 0 && !this.quien(f, c)) { d = k; m = { f, c }; } } return m; }
  lleva_a(u, h, d, alto = 0) { const de = { f: u.f, c: u.c }; u.f = h.f; u.c = h.c; u.va = { de, t0: this.t, d, alto }; u.quieta = Math.max(u.quieta, this.t + d); }
  salta(u) { if (!u.viva) return; const E = this.de(1 - u.lado).sort((a, b) => dist(u, b) - dist(u, a))[0], h = E && this.hueco(E); if (!h) return; this.lleva_a(u, h, .5, 3); u.blanco = E; this.di('salto', { a: u.i }); }
  /** Dónde está ahora mismo, en el plano (x en casillas, y en filas), a mitad de paso incluida. */
  sitio(u) { const b = enPlano(u.f, u.c); if (!u.va) return [...b, 0]; const k = Math.min(1, (this.t + this.resto - u.va.t0) / u.va.d), a = enPlano(u.va.de.f, u.va.de.c); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, u.va.alto * 4 * k * (1 - k)]; }

  busca(u) { let m = null, d = INF; for (const x of this.U) if (x.viva && x.lado !== u.lado && x.oculta <= this.t) { const k = dist(u, x) - (x === u.blanco ? .5 : 0); if (k < d) { d = k; m = x; } } return m; }
  /** Primer paso del camino más corto hasta tener a alguien a tiro. */
  camino(u) {
    const ocup = new Set(this.U.filter((x) => x.viva && x !== u).map((x) => x.f * COLS + x.c)), E = this.U.filter((x) => x.viva && x.lado !== u.lado && x.oculta <= this.t), vis = new Map([[u.f * COLS + u.c, null]]), Q = [[u.f, u.c]];
    for (let i = 0; i < Q.length; i++) { const [f, c] = Q[i]; if (i && E.some((e) => dist({ f, c }, e) <= u.alcance)) { let k = f * COLS + c, p; while ((p = vis.get(k)) !== u.f * COLS + u.c) k = p; return [Math.floor(k / COLS), k % COLS]; } const L = vecinas(f, c).filter(([y, x]) => !vis.has(y * COLS + x) && !ocup.has(y * COLS + x)); if (u.lado) L.reverse(); for (const [y, x] of L) { vis.set(y * COLS + x, f * COLS + c); Q.push([y, x]); } } return null;
  }

  // ── el reloj ──
  avanza(dt) { this.resto += dt; while (this.resto >= PASO && !this.fin) { this.resto -= PASO; this.t += PASO; this.tic(); } }
  velocidad(u) { let v = u.as * u.asx * (1 + .1 * this.prorroga()); if (u.ritmo && u.ritmo.hasta > this.t) v *= 1 + u.ritmo.n; const z = this.cierzo?.[u.lado]; if (z && this.t < z.dura) v *= 1 - z.frena; return Math.min(5, v); }
  tic() {
    const q = this.cola.filter((x) => x.t <= this.t); if (q.length) { this.cola = this.cola.filter((x) => x.t > this.t); for (const x of q) x.fn(); }
    const seg = Math.floor(this.t) !== Math.floor(this.t - PASO); for (const u of this.U) if (u.viva) { this.junta(u, u.manaS * PASO); if (u.quema) { if (u.quema.hasta < this.t) u.quema = null; else if (u.quema.sig <= this.t) { u.quema.sig += 1; this.dana(u.quema.de, u, u.vidaMax * .01, { fijo: true, hab: true }); if (!u.viva) continue; } } if (seg) this.segundo(u); this.mueve(u); }
    const v = [this.de(0).length, this.de(1).length]; if (!v[0] || !v[1]) this.fin = { gana: v[0] ? 0 : v[1] ? 1 : -1, vivos: v }; else if (this.t >= CORTA.tope) this.fin = { gana: -1, vivos: v }; if (this.fin) this.di('fin', this.fin);
  }
  segundo(u) {
    const s = Math.floor(this.t); if (this.lleva(u, 'furia')) u.asx += .07; if (this.lleva(u, 'baculo') && s % 5 === 0) u.ap += .2; if (this.lleva(u, 'caldo')) this.sana(u, (u.vidaMax - u.vida) * .02);
    if (this.lleva(u, 'hoguera') && s % 2 === 0) { const L = this.cerca(u, 2, 1 - u.lado); if (L.length) this.prende(u, this.azar.de(L), 10); }
  }
  mueve(u) {
    if (u.va && this.t >= u.va.t0 + u.va.d) u.va = null; if (u.aturde > this.t || u.quieta > this.t || u.ocupada > this.t || this.t < u.espera) return;
    if (!u.blanco?.viva || u.blanco.oculta > this.t || dist(u, u.blanco) > u.alcance) u.blanco = this.busca(u); const E = u.blanco; if (!E) return;
    if (dist(u, E) > u.alcance) { if (u.mana >= u.manaMax && ['tambor', 'ana', 'castillo'].includes(u.id)) return this.lanza(u, E); const p = this.camino(u); if (!p) { u.quieta = this.t + .12; return; } const z = this.cierzo?.[u.lado], f = z && this.t < z.dura ? 1 + z.frena : 1; this.lleva_a(u, { f: p[0], c: p[1] }, ANDA * f); this.di('anda', { a: u.i }); return; }
    if (u.mana >= u.manaMax) return this.lanza(u, E); if (this.t >= u.libre) this.golpea(u, E);
  }
  golpea(u, E) {
    const cad = 1 / this.velocidad(u), sale = Math.min(.18, cad * .3), vuelo = u.alcance > 1 ? .08 + .05 * dist(u, E) : 0; u.libre = this.t + cad; u.golpes++; this.di('golpe', { a: u.i, en: E.i, sale, vuelo });
    this.programa(sale + vuelo, () => { if (!u.viva && !vuelo) return; const crit = this.azar() < u.crit; this.marca(u, E, false); this.dana(u, E, u.ad * u.adx, { crit }); if (!u.viva) return; this.junta(u, { muro: 5, carga: 10, lejos: 7 }[u.d.papel] + (this.lleva(u, 'lanza') ? 5 : 0) + (this.lleva(u, 'ternasco') ? 3 : 0)); if (this.lleva(u, 'tozudo')) this.terco(u); });
  }

  // ── habilidades ── cada una se anuncia (`lanza`), y su efecto llega `pre` segundos después (`hab`)
  lanza(u, E) { const pre = PRE[u.id]; u.mana = 0; u.traba = this.t + pre + .9; u.ocupada = this.t + pre + .45; u.libre = this.t + pre + .5; u.lanzadas++; this.di('lanza', { a: u.i, en: E.i, id: u.id, est: u.est, pre }); this.programa(pre, () => { if (!u.viva || this.fin) return; if (!E.viva) E = this.busca(u); if (E) HAB[u.id](this, u, E, u.d, u.est); }); }
}

const PRE = { gnomo: .4, silla: .4, galleta: .25, sarrio: .3, tambor: .5, rey: .45, ciervo: .35, cabezon: .5, galleton: .7, castillo: .55, ana: .7 };
const lejosDeRecta = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l; return [Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l, k, l]; }, P = (u) => enPlano(u.f, u.c);
const HAB = {
  gnomo(B, u, E, d, e) {
    const L = [E]; if (e === 3) for (const x of B.de(1 - u.lado)) if (L.length < 3 && L.every((y) => dist(x, y) > 1)) L.push(x);
    for (const x of L) { const v = .25 + .05 * dist(u, x), f = x.f, c = x.c; B.di('hab', { a: u.i, id: 'gnomo', est: e, en: x.i, f, c, vuelo: v }); B.programa(v, () => { const S = B.U.filter((y) => y.viva && y.lado !== u.lado && dist(y, { f, c }) <= 1); for (const y of S) { B.hiere(u, y, k3(d.dano, e) * u.ap); if (e > 1) B.prende(u, y, 2 + 2 * e); } }); }
  },
  silla(B, u, E, d, e) { B.di('hab', { a: u.i, id: 'silla', est: e, en: E.i }); B.escuda(u, k3(d.escudo, e) * u.ap, 5); for (const x of e === 3 ? [E, ...B.cerca(E, 1, E.lado)] : [E]) { B.hiere(u, x, k3(d.dano, e) * u.ap); B.para(x, k3(d.aturde, e)); } },
  galleta(B, u, E, d, e) { B.di('hab', { a: u.i, id: 'galleta', est: e, en: E.i }); B.sana(u, k3(d.cura, e) * u.ap); const L = [E]; if (e > 1) { const o = B.cerca(u, 1, 1 - u.lado).find((x) => x !== E); if (o) L.push(o); } for (const x of L) B.hiere(u, x, u.ad * u.adx * k3(d.fuerza, e)); },
  sarrio(B, u, E, d, e) { let x = E; const ya = new Set(); for (let i = 0; i < k3(d.botes, e); i++) { ya.add(x); const y = x; B.programa(i * .16, () => { if (!u.viva || !y.viva) return; B.di('hab', { a: u.i, id: 'sarrio', est: e, en: y.i, i }); B.hiere(u, y, u.ad * u.adx * k3(d.fuerza, e)); }); const L = B.de(1 - u.lado).filter((z) => z !== x).sort((a, b) => ya.has(a) - ya.has(b) || dist(x, a) - dist(x, b)); if (!L.length) break; x = L[0]; } u.ocupada = B.t + k3(d.botes, e) * .16 + .1; },
  tambor(B, u, E, d, e) { const r = k3(d.radio, e); B.di('hab', { a: u.i, id: 'tambor', est: e, r }); for (const x of B.cerca(u, r, 1 - u.lado)) B.hiere(u, x, k3(d.dano, e) * u.ap); for (const x of [u, ...B.cerca(u, r, u.lado)]) { x.ritmo = { n: k3(d.ritmo, e), hasta: B.t + 4 }; B.di('ritmo', { a: x.i }); } },
  rey(B, u, E, d, e, vez = 0) {
    const a = P(u), t = P(E), l = Math.hypot(t[0] - a[0], t[1] - a[1]) || 1, m = [a[0] + (t[0] - a[0]) / l * 4.2, a[1] + (t[1] - a[1]) / l * 4.2]; let h = null, md = INF; for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) { if (B.quien(f, c)) continue; const p = enPlano(f, c), k = Math.hypot(p[0] - m[0], p[1] - m[1]); if (k < md) { md = k; h = { f, c }; } } if (!h) return;
    const b = enPlano(h.f, h.c), L = B.de(1 - u.lado).map((x) => [x, ...lejosDeRecta(P(x), a, b)]).filter(([x, q, k, n]) => x === E || (q < .8 && k > -.2 && k < n + .3)); B.di('hab', { a: u.i, id: 'rey', est: e, de: a, hasta: b, d: .34, vez }); B.lleva_a(u, h, .34);
    for (const [x, , k, n] of L) B.programa(.34 * Math.max(0, Math.min(1, k / n)), () => { B.hiere(u, x, u.ad * u.adx * k3(d.fuerza, e)); B.para(x, k3(d.aturde, e)); }); u.blanco = null; if (e === 3 && !vez) { u.ocupada = B.t + .9; B.programa(.5, () => { const y = u.viva && B.busca(u); if (y) HAB.rey(B, u, y, d, e, 1); }); }
  },
  ciervo(B, u, E, d, e) { B.di('hab', { a: u.i, id: 'ciervo', est: e, en: E.i }); B.hiere(u, E, k3(d.dano, e) * u.ap); if (E.viva && E.oculta <= B.t && E.vida / E.vidaMax < k3(d.traga, e)) B.comido(E, u); const n = k3(d.crece, e) * u.ap; u.vidaMax += n; u.vida += n; u.gordo = (u.gordo || 0) + 1; B.di('crece', { a: u.i, n: Math.round(n) }); },
  cabezon(B, u, E, d, e) { const a = P(u), t = P(E), l = Math.hypot(t[0] - a[0], t[1] - a[1]) || 1, b = [a[0] + (t[0] - a[0]) / l * 9, a[1] + (t[1] - a[1]) / l * 9]; B.di('hab', { a: u.i, id: 'cabezon', est: e, de: a, hasta: b, d: .5 }); u.ocupada = B.t + .6; for (const x of B.de(1 - u.lado)) { const [q, k] = lejosDeRecta(P(x), a, b); if (x === E || (k > 0 && (e === 3 ? q < k * 1.2 + .7 : q < .62))) B.programa(.06 + .05 * k, () => { B.hiere(u, x, k3(d.dano, e) * u.ap); B.para(x, k3(d.aturde, e)); }); } },
  galleton(B, u, E, d, e) { B.di('hab', { a: u.i, id: 'galleton', est: e, en: E.i }); B.escuda(u, k3(d.escudo, e) * u.ap, 5); const L = e === 3 ? B.cerca(u, 2, E.lado) : [E, ...B.cerca(E, 1, E.lado).filter((x) => dist(u, x) <= 1)]; for (const x of L) { B.hiere(u, x, k3(d.dano, e) * u.ap); B.para(x, k3(d.aturde, e)); } },
  castillo(B, u, E, d, e) {
    const r = k3(d.radio, e); let h = null, m = -1; const E2 = B.de(1 - u.lado); for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) { if (B.quien(f, c) && B.quien(f, c) !== u) continue; const n = E2.filter((x) => dist(x, { f, c }) <= r).length - dist(u, { f, c }) * .05; if (n > m) { m = n; h = { f, c }; } }
    B.di('hab', { a: u.i, id: 'castillo', est: e, f: h.f, c: h.c, d: .45, r }); if (h.f !== u.f || h.c !== u.c) B.lleva_a(u, h, .45, 4); u.ocupada = B.t + .8; u.oculta = B.t + .4; B.programa(.45, () => { for (const x of B.U) if (x.viva && x.lado !== u.lado && dist(x, h) <= r) { B.hiere(u, x, k3(d.dano, e) * u.ap); B.para(x, k3(d.aturde, e)); } });
  },
  ana(B, u, E, d, e) { B.di('hab', { a: u.i, id: 'ana', est: e }); for (const x of B.de(u.lado)) B.escuda(x, k3(d.escudo, e) * u.ap, 5); for (const x of B.de(1 - u.lado)) B.programa(.06 * dist(u, x), () => { B.hiere(u, x, k3(d.dano, e) * u.ap * (x.id === 'galleta' || x.id === 'galleton' ? 2 : 1)); B.para(x, k3(d.aturde, e)); }); },
};
