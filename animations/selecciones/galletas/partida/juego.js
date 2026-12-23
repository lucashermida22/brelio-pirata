// La partida corta: rondas, fases y daño, sin gráficos. La pantalla llama a `avanza(dt)` y lee; las acciones van directas a `J.yo`.
//   const J = new Partida({ semilla, aviso })     J.fase: 'prepara' | 'llega' | 'combate' | 'recoge' | 'fin' · J.queda: segundos de la fase · J.yo, J.el: Jugador · J.B: Combate en marcha · J.orbes
//   ventaja: oro de más (o de menos) que recibe el rival en cada ronda; así cada revancha se ajusta a quien juega
import { CORTA, RONDAS, DANO_FASE, SUELTOS, SORPRESAS } from './datos.js';
import { Jugador, creaBolsa } from './jugador.js';
import { Combate } from './combate.js';
import { IA } from './ia.js';
import { creaAzar } from './azar.js';

/** Galletas sueltas de las rondas de monte: [pieza, estrellas, fila, columna, fuerza] */
const MONTE = { '1-1': [['galleta', 1, 4, 2, .55], ['galleta', 1, 4, 4, .55], ['galleta', 1, 5, 3, .55]], '3-1': [['galleton', 1, 4, 3, 1.1], ['galleta', 1, 4, 1, 1], ['galleta', 1, 4, 5, 1], ['galleta', 1, 5, 2, 1], ['galleta', 1, 5, 4, 1]] };

export class Partida {
  constructor({ semilla = 1, aviso = () => {}, nombres = ['Ana', 'Don Galletón'], bots = false, ventaja = 0 } = {}) {
    this.azar = creaAzar(semilla); this.aviso = aviso; this.bolsa = creaBolsa(); const mk = (nombre, i) => new Jugador({ nombre, bolsa: this.bolsa, azar: creaAzar(semilla * 7 + i), aviso: (k, d) => aviso(k, { ...d, lado: i }) });
    this.yo = mk(nombres[0], 0); this.el = mk(nombres[1], 1); this.ia = new IA(this.el, creaAzar(semilla * 13 + 5)); this.ia.lado = 1; this.ventaja = ventaja; if (bots) this.ia2 = new IA(this.yo, creaAzar(semilla * 17 + 3)); this.n = -1; this.orbes = []; this.B = null; this.resumen = null; this.ganador = null; this.siguiente();
  }
  get ronda() { return RONDAS[Math.min(this.n, RONDAS.length - 1)]; }
  cambia(f, q) { this.fase = f; this.queda = this.dura = q; this.aviso('fase', { fase: f, ronda: this.ronda }); }
  siguiente() {
    this.n++; this.B = null; if (this.n) { this.yo.nuevaRonda(); this.el.nuevaRonda(); this.el.oro = Math.max(0, this.el.oro + this.ventaja); } else { this.yo.tira(false); this.el.tira(false); } this.cambia('prepara', this.n ? CORTA.prepara : CORTA.primera); this.piensa = 2.5 + this.azar() * 3;
  }
  orbe(x, y, da) { const o = { id: (this.nOrbe = (this.nOrbe || 0) + 1), x, y, ...da }; this.orbes.push(o); this.aviso('orbe', o); }
  coge(id) { const i = this.orbes.findIndex((o) => o.id === id); if (i < 0) return null; const [o] = this.orbes.splice(i, 1); this.yo.oro += o.oro || 0; if (o.objeto) this.yo.objetos.push(o.objeto); this.aviso('coge', o); return o; }
  cogeTodo() { for (const o of [...this.orbes]) this.coge(o.id); }
  listo() { if (this.fase === 'prepara') this.queda = Math.min(this.queda, .01); }
  ladoDe(j, m = null) { const suyos = new Map(j.enMesa.map((p) => [p.uid, j.rasgosDe(p)])); return { mesa: m || [...j.mesa].map(([k, p]) => { const [f, c] = k.split(',').map(Number); return { ...p, f, c }; }), rasgos: m ? [] : j.rasgos(), suyos, cierzo: j.cierzo ? SORPRESAS.cierzo : null }; }
  empieza() {
    this.ia.juega(this.n); this.ia2?.juega(this.n); this.yo.completa(); this.el.completa(); const monte = this.ronda.monte && MONTE[this.ronda.id].map(([id, est, f, c, fuerza], i) => ({ uid: -1 - i, id, est, f, c, fuerza, objetos: [] })), sem = Math.floor(this.azar() * 1e9);
    this.monte = !!monte; this.B = new Combate({ yo: this.ladoDe(this.yo), el: this.ladoDe(this.el, monte), semilla: sem }); this.yo.cierzo = this.el.cierzo = false; this.cambia('llega', CORTA.llegada);
  }
  acaba() {
    const { gana, vivos } = this.B.fin, D = DANO_FASE[this.ronda.fase], r = { gana, vivos, monte: this.monte, dano: [0, 0] };
    if (this.monte) { const S = [...SUELTOS]; const n = this.ronda.id === '1-1' ? 3 : 2, da = []; for (let i = 0; i < n; i++) da.push(S.splice(Math.floor(this.azar() * S.length), 1)[0]); if (gana === 0) da.forEach((x, i) => this.orbe(1.5 + i * 2, 1.2 + (i % 2), { objeto: x, oro: 1 })); for (let i = 0; i < n; i++) { this.el.objetos.push(SUELTOS[Math.floor(this.azar() * SUELTOS.length)]); this.el.oro++; } }
    else { for (const [i, j] of [this.yo, this.el].entries()) { const pierde = gana !== i; j.anota(!pierde); if (pierde) { r.dano[i] = D + (gana < 0 ? 0 : vivos[1 - i]); j.vida = Math.max(0, j.vida - r.dano[i]); } } const x = this.azar(); this.orbe(3, 2, x < .5 ? { objeto: x < .06 ? 'panoleta' : this.azar.de(SUELTOS) } : { oro: 3 }); if (this.azar() < .5) this.el.objetos.push(this.azar.de(SUELTOS)); else this.el.oro += 3; }
    this.resumen = r; this.aviso('resultado', r); this.cambia('recoge', CORTA.recoge);
  }
  avanza(dt) {
    if (this.fase === 'fin') return; if (this.fase === 'combate') { this.B.avanza(dt); this.queda = Math.max(0, CORTA.prorroga - this.B.t); if (this.B.fin) this.acaba(); return; } this.queda -= dt;
    if (this.fase === 'prepara' && this.piensa && this.dura - this.queda > this.piensa) { this.piensa = 0; this.ia.juega(this.n); this.aviso('rival'); }
    if (this.queda > 0) return; if (this.fase === 'prepara') this.empieza(); else if (this.fase === 'llega') this.cambia('combate', CORTA.prorroga); else if (this.fase === 'recoge') { this.cogeTodo(); if (!this.yo.vida || !this.el.vida) { this.ganador = this.yo.vida ? 0 : this.el.vida ? 1 : this.B.fin.vivos[0] >= this.B.fin.vivos[1] ? 0 : 1; this.cambia('fin', 0); } else this.siguiente(); }
  }
}
