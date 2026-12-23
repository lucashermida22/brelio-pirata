// Las reglas del pulso contra Mati, sin pantalla ni sonido: se pueden probar con node (scripts/pulso.mjs).
//   const P = pulso(asalto, { flojo })   asalto: 0, 1, 2 · flojo: cuántas veces seguidas se ha perdido (Mati afloja)
//   P.toca()      un toque      P.paso(dt) → lista de lo que acaba de pasar: 'pica', 'picado', 'ojo', 'clava', 'clavado', 'fallo', 'para', 'sigue', 'gana', 'pierde', 'aprieta'
//   P.x           −1 perdido … 0 centro … 1 ganado      P.momento   null | { tipo: 'quieto' | 'clava' | 'tiempo', t, dur }
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

// mati: toques por segundo que hay que hacer para aguantarle · momentos: a los cuántos segundos llega cada uno
// orgullo: cuánto se contagia de tu ritmo (0 nada, 1 imposible) · minimo: momentos que tienen que haber pasado antes de poder ganarle
export const ASALTOS = [
  { titulo: 'Calentamiento', mati: 3.6, orgullo: .68, minimo: 0, momentos: [] },
  { titulo: 'Mati hace trampas', mati: 5.0, orgullo: .80, minimo: 3, momentos: [[2.6, 'quieto'], [6.0, 'clava'], [9.2, 'quieto'], [12.4, 'clava'], [15.8, 'quieto'], [19, 'clava']] },
  { titulo: 'Mati gigante', mati: 5.8, orgullo: .82, minimo: 4, momentos: [[2.4, 'clava'], [5.2, 'tiempo'], [10.4, 'quieto'], [13.6, 'clava'], [17, 'tiempo'], [22, 'clava']] },
];
export const DURA = { quieto: 1.7, clava: 1.5, tiempo: 2.6 };
export const AVISO = .45;      // en «quieto», lo que se perdona hasta que da tiempo a parar
export const DIANA = [.86, 1.22];      // en «clava», cuándo hay que dar (s)
const TOQUE = .062, TOPE = 13;      // lo que empuja un toque; más de 13 por segundo no cuentan (dos dedos llegan; un autoclic no gana más)

export function pulso(asalto, { flojo = 0 } = {}) {
  const A = ASALTOS[asalto], mati = A.mati * Math.max(.3, 1 - .16 * flojo); let t = 0, x = 0, v = 0, i = 0, cola = [], fin = null, reciente = [], guardados = 0, hecho = false, apretado = false, susto = 0;
  const P = {
    asalto, get x() { return x; }, get v() { return v; }, get t() { return t; }, get fin() { return fin; }, momento: null, get guardados() { return guardados; }, get ritmo() { return reciente.length; },
    toca() {
      if (fin) return false; const m = P.momento;
      if (m?.tipo === 'quieto') { if (m.t > AVISO && !hecho) { hecho = true; v -= 1.0; cola.push('picado'); } return false; }
      if (m?.tipo === 'clava') { if (hecho) return false; hecho = true; if (m.t >= DIANA[0] && m.t <= DIANA[1]) { v += 1.35; cola.push('clavado'); } else { v -= .45; cola.push('fallo'); } return true; }
      reciente = reciente.filter((q) => t - q < 1); if (reciente.length >= TOPE) return false; reciente.push(t);
      if (m?.tipo === 'tiempo') { guardados++; return true; }
      v += TOQUE * 2.6; return true;
    },
    paso(dt) {
      if (fin) return []; t += dt; reciente = reciente.filter((q) => t - q < 1); let m = P.momento;
      if (m) {
        m.t += dt; if (m.t >= m.dur) {
          if (m.tipo === 'quieto' && !hecho) { v += .75; cola.push('ojo'); } if (m.tipo === 'clava' && !hecho) { v -= .3; cola.push('fallo'); }
          if (m.tipo === 'tiempo') { v += Math.min(1.7, guardados * .085); cola.push('sigue'); } P.momento = m = null;
        }
      } else if (i < A.momentos.length && t >= A.momentos[i][0]) { const tipo = A.momentos[i++][1]; hecho = false; guardados = 0; P.momento = m = { tipo, t: 0, dur: DURA[tipo] }; cola.push({ quieto: 'pica', clava: 'clava', tiempo: 'para' }[tipo]); }
      // Mati empuja siempre, menos cuando pasa algo especial. Cuando va perdiendo aprieta, y cuando va ganando se confía
      if (m?.tipo === 'tiempo') { v *= Math.exp(-dt * 9); x = clamp(x - .07 * dt); }
      else {
        const ritmo = t < 1 ? reciente.length / Math.max(.35, t) : reciente.length, terco = Math.max(0, ritmo - mati) * A.orgullo * Math.max(.4, 1 - .12 * flojo), cansa = Math.max(.35, 1 - Math.max(0, t - 26) * .03), animo = susto > 0 ? 1.55 : x < -.5 ? .74 : 1, F = (mati + terco) * cansa * animo * TOQUE * 2.6; susto -= dt; if (!m) v -= F * dt;
        if (x > .5 && !apretado) { apretado = true; susto = 1.7; v -= .35; cola.push('aprieta'); } v *= Math.exp(-dt * 2.6); x = clamp(x + v * dt * 1.15, -1, i >= A.minimo && !m ? 1 : .92); if (x === .92) v = Math.min(v, 0);
      }
      if (x >= 1) { fin = 'gana'; cola.push('gana'); } else if (x <= -1) { fin = 'pierde'; cola.push('pierde'); }
      const c = cola; cola = []; return c;
    },
  };
  return P;
}
