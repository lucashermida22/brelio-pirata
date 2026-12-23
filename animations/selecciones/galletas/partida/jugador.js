// Un jugador (persona o IA): oro, experiencia, tienda, banquillo, tablero y objetos. Las dos partes usan exactamente las mismas reglas.
// Cada acción devuelve true/false (o un motivo en `ultimo`) y avisa con `aviso(tipo, datos)` para que la pantalla lo cuente.
import { PIEZAS, PROB, EXP, NIVEL_MAX, BOLSA, PRECIO, CORTA, RASGOS, SORPRESAS, PROB_SORPRESA, SUELTOS, racha, venta, combina, esComponente, objeto } from './datos.js';

/** La bolsa común: las copias que compra uno no las encuentra el otro. */
export function creaBolsa() { const n = {}; for (const id in PIEZAS) n[id] = BOLSA[PIEZAS[id].coste - 1]; return n; }
let uid = 0;

export class Jugador {
  constructor({ nombre, bolsa, azar, aviso = () => {} }) {
    Object.assign(this, { nombre, bolsa, azar, aviso, vida: CORTA.vida, oro: CORTA.oro, nivel: CORTA.nivel, exp: 0, racha: 0, tienda: [], fijada: false, banco: Array(CORTA.banquillo).fill(null), mesa: new Map(), objetos: [], cierzo: false, insiste: 0, ultimo: '' });
  }
  no(motivo) { this.ultimo = motivo; this.aviso('no', { motivo }); return false; }

  // ── dónde está cada pieza ── sitio: { banco: i } o { f, c } con f de 4 a 7
  get enMesa() { return [...this.mesa.values()]; }
  get todas() { return [...this.enMesa, ...this.banco.filter(Boolean)]; }
  get cabe() { return this.nivel + this.enMesa.filter((p) => p.objetos.includes('coronita')).length; }
  busca(u) { const i = this.banco.findIndex((p) => p?.uid === u); if (i >= 0) return { banco: i }; for (const [k, p] of this.mesa) if (p.uid === u) { const [f, c] = k.split(',').map(Number); return { f, c }; } return null; }
  en(s) { return s.banco != null ? this.banco[s.banco] : this.mesa.get(s.f + ',' + s.c) || null; }
  pon(s, p) { if (s.banco != null) this.banco[s.banco] = p; else if (p) this.mesa.set(s.f + ',' + s.c, p); else this.mesa.delete(s.f + ',' + s.c); }

  // ── tienda ──
  sorteo() {
    const n = PROB[this.nivel], r = this.azar;
    return Array.from({ length: CORTA.huecos }, () => {
      const con = [0, 1, 2, 3, 4].filter((c) => n[c] && Object.keys(PIEZAS).some((id) => PIEZAS[id].coste === c + 1 && this.bolsa[id] > 0)); if (!con.length) return null;
      const c = r.peso(con, (k) => n[k]) + 1, id = r.peso(Object.keys(PIEZAS).filter((k) => PIEZAS[k].coste === c && this.bolsa[k] > 0), (k) => this.bolsa[k]); this.bolsa[id]--; return { id };
    });
  }
  devuelve() { for (const x of this.tienda) if (x?.id) this.bolsa[x.id]++; this.tienda = []; }
  tira(sorpresa = true) { this.devuelve(); this.tienda = this.sorteo(); this.insiste = 0; if (sorpresa && this.azar() < PROB_SORPRESA) { const i = Math.floor(this.azar() * CORTA.huecos), x = this.tienda[i]; if (x) this.bolsa[x.id]++; this.tienda[i] = { sorpresa: this.azar.peso(Object.keys(SORPRESAS), (k) => SORPRESAS[k].peso) }; } }
  actualiza() { if (this.oro < PRECIO.tirada) return this.no('oro'); this.oro -= PRECIO.tirada; this.fijada = false; this.tira(); this.aviso('tirada'); return true; }
  fija() { this.fijada = !this.fijada; this.aviso('fija', { si: this.fijada }); return true; }
  compraExp() { if (this.nivel >= NIVEL_MAX) return this.no('nivel'); if (this.oro < PRECIO.exp) return this.no('oro'); this.oro -= PRECIO.exp; this.aviso('exp'); this.ganaExp(PRECIO.expDa); return true; }
  ganaExp(n) { this.exp += n; while (this.nivel < NIVEL_MAX && this.exp >= EXP[this.nivel]) { this.exp -= EXP[this.nivel]; this.nivel++; this.aviso('nivel', { nivel: this.nivel }); } if (this.nivel >= NIVEL_MAX) this.exp = 0; }
  copias(id, est = 1) { return this.todas.filter((p) => p.id === id && p.est === est).length; }
  /** Estrellas que saldrían al comprar esa carta (0 si solo es una copia más). */
  subiria(id) { return this.copias(id) >= 2 ? (this.copias(id, 2) >= 2 ? 3 : 2) : 0; }
  compra(i) {
    const x = this.tienda[i]; if (!x) return false; if (x.sorpresa) return this.compraSorpresa(i);
    const d = PIEZAS[x.id]; if (this.oro < d.coste) return this.no('oro');
    const hueco = this.banco.indexOf(null); if (hueco < 0 && !this.subiria(x.id)) return this.no('banco');
    this.oro -= d.coste; this.tienda[i] = null; const p = { uid: ++uid, id: x.id, est: 1, objetos: [] };
    if (hueco >= 0) this.banco[hueco] = p; this.aviso('compra', { i, id: x.id, uid: p.uid, banco: hueco }); this.junta(x.id, hueco < 0 ? p : null); return true;
  }
  compraSorpresa(i) {
    const k = this.tienda[i].sorpresa, s = SORPRESAS[k]; if (this.oro < s.coste) return this.no('oro');
    if (k === 'lata' && ++this.insiste < 3) { this.aviso('lata', { i, van: this.insiste }); return true; }
    this.oro -= s.coste; this.tienda[i] = null; let da = null;
    if (k === 'coronitas') this.vida = Math.min(CORTA.vida, this.vida + s.vida); else if (k === 'cierzo') this.cierzo = true; else { da = k === 'lata' && this.azar() < .4 ? 'panoleta' : this.azar.de(SUELTOS); this.objetos.push(da); }
    this.insiste = 0; this.aviso('sorpresa', { i, k, da }); return true;
  }
  /** Tres iguales se hacen una con más estrellas. Se queda en el sitio de la que esté en el tablero y con los objetos de las tres. */
  junta(id, suelta = null) {
    for (let est = 1; est < 3; est++) {
      const L = this.todas.filter((p) => p.id === id && p.est === est); if (suelta && est === 1) L.push(suelta); if (L.length < 3) continue;
      const orden = (p) => { const s = this.busca(p.uid); return !s ? 2 : s.banco == null ? 0 : 1; }; L.sort((a, b) => orden(a) - orden(b)); const [q, ...resto] = L.slice(0, 3), de = resto.map((p) => ({ uid: p.uid, sitio: this.busca(p.uid) }));
      for (const p of resto) { const s = this.busca(p.uid); if (s) this.pon(s, null); } q.est++; const obj = resto.flatMap((p) => p.objetos); for (const x of obj) if (!this.pone(q, x)) this.objetos.push(x);
      this.aviso('estrella', { uid: q.uid, id, est: q.est, de });
    }
  }
  vende(u) { const s = this.busca(u), p = s && this.en(s); if (!p) return false; this.pon(s, null); const da = venta(PIEZAS[p.id].coste, p.est); this.oro += da; this.bolsa[p.id] += 3 ** (p.est - 1); this.objetos.push(...p.objetos); this.aviso('venta', { uid: u, id: p.id, sitio: s, da }); return true; }

  // ── colocar ──
  mueve(u, a) {
    const de = this.busca(u); if (!de) return false; if (a.banco == null && (a.f < 4 || a.f > 7 || a.c < 0 || a.c > 6)) return false; if (a.banco != null && (a.banco < 0 || a.banco >= CORTA.banquillo)) return false;
    const p = this.en(de), otra = this.en(a); if (otra === p) return false; if (de.banco != null && a.banco == null && !otra && this.mesa.size >= this.cabe) return this.no('lleno');
    this.pon(de, null); this.pon(a, null); this.pon(a, p); if (otra) this.pon(de, otra); this.sobra(); this.aviso('mueve', { uid: u, de, a, otra: otra?.uid }); return true;
  }
  /** La tecla W: del banquillo al tablero y al revés. */
  alterna(u) {
    const s = this.busca(u); if (!s) return false; if (s.banco == null) { const i = this.banco.indexOf(null); return i < 0 ? this.no('banco') : this.mueve(u, { banco: i }); }
    if (this.mesa.size >= this.cabe) return this.no('lleno'); const h = this.libre(PIEZAS[this.en(s).id].alcance > 1); return h ? this.mueve(u, h) : false;
  }
  libre(detras) { const F = detras ? [7, 6, 5, 4] : [4, 5, 6, 7]; for (const f of F) for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!this.mesa.has(f + ',' + c)) return { f, c }; return null; }
  /** Si al quitar la coronita sobra gente, la última vuelve al banquillo. */
  sobra() { while (this.mesa.size > this.cabe) { const i = this.banco.indexOf(null), [k, p] = [...this.mesa].at(-1); this.mesa.delete(k); if (i >= 0) this.banco[i] = p; else { this.oro += venta(PIEZAS[p.id].coste, p.est); this.bolsa[p.id] += 3 ** (p.est - 1); this.objetos.push(...p.objetos); } } }
  /** Al empezar el combate, si falta gente sale el primero del banquillo. */
  completa() { for (const p of [...this.banco]) if (p && this.mesa.size < this.cabe) this.alterna(p.uid); }

  // ── objetos ── tres por pieza; dos componentes en la misma pieza se combinan
  pone(p, x) {
    if (esComponente(x)) { const i = p.objetos.findIndex(esComponente), y = i >= 0 ? combina(p.objetos[i], x) : null; if (y) { if (!this.vale(p, y)) return false; p.objetos[i] = y; this.aviso('combina', { uid: p.uid, x: y }); return true; } }
    if (p.objetos.length >= 3 || !this.vale(p, x)) return false; p.objetos.push(x); return true;
  }
  vale(p, x) { const e = objeto(x).emblema; return !e || !this.rasgosDe(p).includes(e); }
  rasgosDe(p) { return [...PIEZAS[p.id].rasgos, ...p.objetos.map((x) => objeto(x).emblema).filter(Boolean)]; }
  equipa(i, u) { const x = this.objetos[i], s = this.busca(u); if (!x || !s) return false; const p = this.en(s); if (!this.pone(p, x)) return this.no('objeto'); this.objetos.splice(i, 1); this.aviso('equipa', { uid: u, x }); return true; }
  mezcla(i, j) { const x = i !== j && combina(this.objetos[i], this.objetos[j]); if (!x) return false; this.objetos[Math.min(i, j)] = x; this.objetos.splice(Math.max(i, j), 1); this.aviso('combina', { x }); return true; }

  // ── rasgos ── cuentan piezas distintas en el tablero
  rasgos() {
    const n = {}, visto = new Set(); for (const p of this.enMesa) for (const r of this.rasgosDe(p)) { const k = r + p.id; if (visto.has(k)) continue; visto.add(k); n[r] = (n[r] || 0) + 1; }
    return Object.entries(n).map(([id, k]) => { const P = RASGOS[id].pasos, paso = P.filter((x) => k >= x).length; return { id, n: k, paso, sigue: P[paso] || P.at(-1), tope: paso === P.length }; }).sort((a, b) => b.paso - a.paso || b.n - a.n || a.id.localeCompare(b.id));
  }

  // ── entre rondas ──
  ingreso() { const interes = Math.min(PRECIO.interesMax, Math.floor(this.oro / PRECIO.interes)), r = racha(Math.abs(this.racha)); return { base: CORTA.ingreso, interes, racha: r, total: CORTA.ingreso + interes + r }; }
  cobra() { const i = this.ingreso(); this.oro += i.total; this.aviso('cobra', i); return i; }
  anota(gana) { this.racha = gana ? Math.max(0, this.racha) + 1 : Math.min(0, this.racha) - 1; if (gana) this.oro += PRECIO.victoria; }
  nuevaRonda() { this.cobra(); this.ganaExp(PRECIO.expRonda); if (this.fijada) this.fijada = false; else this.tira(); }
}
