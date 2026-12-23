// La rival: juega con las mismas reglas, el mismo oro y la misma bolsa. Elige una build según lo que le va saliendo, ahorra, sube de nivel, coloca y reparte objetos.
import { PIEZAS, BUILDS, PRECIO, EXP, esComponente, objeto } from './datos.js';

const papel = (p) => PIEZAS[p.id].papel;
export class IA {
  constructor(j, azar) { this.j = j; this.azar = azar; this.build = null; this.fija = null; }      // fija: una build obligada, para probar el equilibrio
  valor(id, B) { const i = B.piezas.indexOf(id); return i < 0 ? 0 : 10 - i * .6 + (B.lleva.includes(id) ? 4 : 0) + PIEZAS[id].coste * .8; }
  elige() { if (this.fija) { this.build = this.fija; return; } const j = this.j, pts = (B) => j.todas.reduce((s, p) => s + this.valor(p.id, B) * 3 ** (p.est - 1), 0) + (B === this.build ? 12 : 0) + this.azar() * 6; this.build = BUILDS.map((B) => [pts(B), B]).sort((a, b) => b[0] - a[0])[0][1]; }
  quiere(id) { const j = this.j, B = this.build; if (j.subiria(id)) return 100; const n = j.copias(id) + 3 * j.copias(id, 2); if (j.copias(id, 3)) return 0; const v = this.valor(id, B); if (!v) return j.todas.length < j.nivel ? 2 : n ? 1 : 0; return v + n * 3; }
  /** Su turno entero, de una vez. Devuelve lo que ha hecho, para poder enseñarlo con calma. */
  juega(ronda) {
    const j = this.j; if (!this.build || ronda < 6) this.elige(); const guarda = j.vida < 14 || ronda >= 8 ? 0 : ronda < 2 ? 10 : Math.min(50, 10 * Math.min(3, ronda - 1)); this.compra();
    if (j.vida < 28 || ronda % 2 === 0 || j.oro > guarda + 12) { while (j.nivel < Math.min(8, 4 + Math.ceil(ronda / 2)) && j.oro - PRECIO.exp >= Math.min(guarda, 20)) { const falta = Math.ceil((EXP[j.nivel] - j.exp) / PRECIO.expDa) * PRECIO.exp; if (falta > j.oro) break; if (!j.compraExp()) break; } }
    let n = 0; while (j.oro - PRECIO.tirada >= guarda && n++ < 25) { if (!j.actualiza()) break; this.compra(); } this.coloca(); this.reparte(); this.coloca(); return this;
  }
  compra() {
    const j = this.j; for (let v = 0; v < 6; v++) {
      const L = j.tienda.map((x, i) => [i, x?.id ? this.quiere(x.id) : x?.sorpresa ? (x.sorpresa === 'lata' ? 50 : x.sorpresa === 'coronitas' ? (j.vida < 30 ? 9 : 0) : x.sorpresa === 'tombola' ? 8 : 4) : 0]).filter(([, p]) => p > 1).sort((a, b) => b[1] - a[1]); let algo = false;
      for (const [i] of L) { const x = j.tienda[i], c = x?.id ? PIEZAS[x.id].coste : 0; if (!x || (x.id && j.oro < c)) continue; if (x.id && !j.banco.includes(null) && !j.subiria(x.id)) this.hazSitio(x.id); if (j.compra(i)) { algo = true; break; } } if (!algo) break;
    }
  }
  hazSitio(id) { const j = this.j, L = j.banco.filter(Boolean).map((p) => [this.valor(p.id, this.build) * p.est + 3 * j.copias(p.id, p.est), p]).sort((a, b) => a[0] - b[0]); if (L.length && L[0][0] < this.quiere(id)) j.vende(L[0][1].uid); }
  /** Las mejores, una de cada; los muros delante, los que disparan detrás y en las esquinas. */
  coloca() {
    const j = this.j, nota = (p) => (this.valor(p.id, this.build) + 5 + PIEZAS[p.id].coste * 1.5) * 1.75 ** (p.est - 1) + p.objetos.length * 6, L = j.todas.sort((a, b) => nota(b) - nota(a)), eq = []; for (const p of L) if (eq.length < j.cabe && !eq.some((q) => q.id === p.id)) eq.push(p); for (const p of L) if (eq.length < j.cabe && !eq.includes(p)) eq.push(p);
    for (const p of [...j.enMesa]) if (!eq.includes(p)) { const i = j.banco.indexOf(null); if (i >= 0) j.mueve(p.uid, { banco: i }); else j.vende(p.uid); }
    for (const p of eq) { const s = j.busca(p.uid); if (s && s.banco != null) { const h = j.libre(papel(p) === 'lejos'); if (h) j.mueve(p.uid, h); } }
    const F = { muro: [], carga: [], lejos: [] }; for (const p of eq) F[papel(p)].push(p); const va = [...F.muro.map((p, i) => [p, 4, [3, 4, 2, 5, 1, 0, 6][i]]), ...F.carga.map((p, i) => [p, i < 3 - F.muro.length ? 4 : 5, [1, 5, 3, 2, 4, 0, 6][i]]), ...F.lejos.map((p, i) => [p, 7, [0, 6, 1, 5, 2, 4, 3][i]])];
    if (this.lado && this.azar() < .5) for (const v of va) v[2] = 6 - v[2]; for (const [p, f, c] of va) if (j.busca(p.uid)) j.mueve(p.uid, { f, c });
  }
  reparte() {
    const j = this.j, B = this.build; let n = 0; while (j.objetos.length && n++ < 20) {
      let hecho = false; for (const [id, L] of Object.entries(B.quiere)) { const p = j.enMesa.filter((q) => q.id === id).sort((a, b) => b.est - a.est)[0]; if (!p || p.objetos.length >= 3) continue; for (const x of L) { if (p.objetos.includes(x)) continue; const k = j.objetos.indexOf(x); if (k >= 0) { hecho = j.equipa(k, p.uid); break; } const [a, b] = objeto(x).receta, i = j.objetos.indexOf(a), m = j.objetos.findIndex((y, z) => y === b && z !== i); if (i >= 0 && m >= 0) { hecho = j.mezcla(i, m); break; } } if (hecho) break; } if (hecho) continue;
      // si nada encaja, con tres componentes o más junta los dos primeros que den algo que no sea un rasgo repetido
      const C = j.objetos.map((x, i) => [x, i]).filter(([x]) => esComponente(x)); if (C.length >= 3) { j.mezcla(C[0][1], C[1][1]); continue; } const k = j.objetos.findIndex((x) => !esComponente(x)); if (k < 0) break; const o = objeto(j.objetos[k]), duro = (o.da.res || 0) + (o.da.vida || 0) / 8 > 20, p = j.enMesa.filter((q) => q.objetos.length < 3 && j.vale(q, j.objetos[k])).sort((a, b) => (papel(b) === 'muro') * (duro ? 9 : -9) - (papel(a) === 'muro') * (duro ? 9 : -9) + PIEZAS[b.id].coste * b.est - PIEZAS[a.id].coste * a.est)[0]; if (!p || !j.equipa(k, p.uid)) break;
    }
  }
}
