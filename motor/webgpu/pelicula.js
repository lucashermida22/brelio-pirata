// Varios planos seguidos, cada uno en su zona: prepara el siguiente mientras se ve este, cambia en el corte y suelta lo que ya no hace falta.
//   const p = pelicula(m, [{ zona, dur: 12, sale: { color: [1, .9, .7], s: .5 } }, { zona: otra, dur: 7, entra: { color: [1, 1, 1], s: .3 } }]);
//   t = p.cuadro(t, dt);    en cada fotograma. Devuelve el segundo que ha pintado: si la zona siguiente no está lista, espera en el último fotograma.
// PLANO  { zona, dur, desde = 0 (segundo de la zona en que empieza), entra, sale }.   entra y sale: fundido desde o hacia un color, en segundos; con queda, el color aguanta ese tiempo hasta el corte. Sin ellos, corte seco.
// La misma zona puede salir en varios planos: solo se monta una vez mientras siga haciendo falta.
export function pelicula(m, planos, { memoria = 3 } = {}) {
  const ini = []; let dur = 0; for (const p of planos) { ini.push(dur); dur += p.dur; }
  const cual = (t) => { let i = planos.length - 1; while (i && t < ini[i]) i--; return i; }, sig = (i) => (i + 1) % planos.length;
  let visto = -1, fallo = null, limpia = Promise.resolve();
  const pide = (i) => { if (!m.lista(planos[i].zona)) m.prepara(planos[i].zona).catch((e) => { fallo = e; }); };
  // en memoria, la que se ve, la siguiente y las últimas vistas, hasta `memoria` zonas: si caben todas, volver al principio no carga nada. La siguiente se pide cuando la vieja ya se ha soltado.
  let vistas = [];
  function entra(i) {
    visto = i; const zona = planos[i].zona; vistas = [zona, ...vistas.filter((z) => z !== zona)]; const quedan = [...new Set([zona, planos[sig(i)].zona, ...vistas])].slice(0, Math.max(2, memoria));
    limpia = limpia.then(() => Promise.all([...new Set(planos.map((p) => p.zona))].filter((z) => !quedan.includes(z)).map((z) => m.suelta(z)))).then(() => { if (visto === i) pide(sig(i)); }).catch((e) => { fallo = e; });
  }
  const suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  return {
    dur, planos, ini,
    get plano() { return visto; },
    cuadro(t, dt, corte = false) {
      if (fallo) throw fallo;
      t = Math.min(dur - 1e-3, Math.max(0, t)); let i = cual(t);
      if (i !== visto) {
        if (m.lista(planos[i].zona)) { m.entra(planos[i].zona); entra(i); corte = true; }
        else { pide(i); if (visto < 0) return t; i = visto; t = ini[i] + planos[i].dur - 1e-3; }
      }
      const p = planos[i], x = t - ini[i], cam = m.cam(x + (p.desde || 0)), a = p.entra ? 1 - suave(x / p.entra.s) : 0, b = p.sale ? suave(1 - (p.dur - (p.sale.queda || 0) - x) / p.sale.s) : 0;
      m.cuadro(x + (p.desde || 0), dt, { ...cam, corte, velo: b > a ? [...p.sale.color, b] : a > 0 ? [...p.entra.color, a] : null });
      return t;
    },
  };
}
