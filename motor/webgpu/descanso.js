// Para cuentas largas mientras se ve otra escena: cada pocos milisegundos deja pasar un fotograma, y nada da tirones.
//   const pausa = descanso(); for (…) { …; if (pausa.toca) await pausa(); }
//   await pausa.foto();      // antes de subir una foto a la gráfica: una por fotograma
// El turno es de todos: si se cargan ocho figuras a la vez, van de una en una y no gastan sus milisegundos las ocho seguidas.
const cola = [], { port1, port2 } = new MessageChannel(); let desde = 0, libre = true;      // un mensaje y no setTimeout, que encadenado espera 4 ms de más
const pide = (hueco) => new Promise((r) => { cola.push([r, hueco]); if (libre) { libre = false; port2.postMessage(0); } });
port1.onmessage = () => {
  const x = cola.shift(); if (!x) { libre = true; return; }
  desde = performance.now(); x[0](); if (x[1]) setTimeout(() => port2.postMessage(0), x[1]); else port2.postMessage(0);
};
export function descanso(ms = 5) {
  return Object.defineProperty(Object.assign(() => pide(0), { foto: () => pide(16) }), 'toca', { get: () => performance.now() - desde > ms });
}
