// Cuándo toca pintar: unos 60 fotogramas por segundo, repartidos por igual, vaya la pantalla a 60, 120, 144 o 360 Hz.
//   const toca = compas(); … en requestAnimationFrame(ahora): if (!toca(ahora)) return;
export function compas(tope = 60) {
  const pasos = []; let antes = 0, ultimo = -1e9;
  return (ahora) => {
    if (antes) { pasos.push(ahora - antes); if (pasos.length > 40) pasos.shift(); } antes = ahora;
    const p = [...pasos].sort((a, b) => a - b)[Math.floor(pasos.length / 4)] || 1000 / tope;      // los pasos cortos son los de la pantalla; los largos, fotogramas perdidos
    const cada = Math.max(1, Math.floor(1000 / p / tope + 0.4));
    if (ahora - ultimo < (cada - 0.5) * p) return false;
    ultimo = ahora; return true;
  };
}
