// Para cuentas largas mientras se ve otra escena: cada pocos milisegundos deja pasar un fotograma, y nada da tirones.
//   const pausa = descanso(); for (…) { …; if (pausa.toca) await pausa(); }
export function descanso(ms = 5) {
  let desde = performance.now();
  const pausa = () => new Promise((r) => { setTimeout(() => { desde = performance.now(); r(); }, 0); });
  return Object.defineProperty(pausa, 'toca', { get: () => performance.now() - desde > ms });
}
