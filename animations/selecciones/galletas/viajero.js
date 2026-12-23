// El motor sabe cuánto se ha movido cada nodo, pero no cada copia de un tropel: si la cámara corre a su lado, cree que están quietas en el suelo y les borra lo fino (cara, patas, respaldos) con el desenfoque.
//   const V = viajero(objetos)     V.foto() una vez al empezar cada fotograma · V.en(pos) al colocar: lo avanzado desde el fotograma anterior se apunta en su matriz previa
// Vale para nodos que no se mueven y cuyas copias avanzan todas a la vez. Un salto grande es un cambio de plano, no velocidad.
export function viajero(objs, salto = 3) {
  const a = [0, 0, 0], b = [0, 0, 0]; let seguido = false, puesto = false;
  return {
    foto() { seguido = puesto; puesto = false; for (let j = 0; j < 3; j++) a[j] = b[j]; },
    en(p) { puesto = true; for (let j = 0; j < 3; j++) b[j] = p[j]; const v = seguido && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < salto; for (const o of objs) for (let j = 0; j < 3; j++) o.prev[12 + j] = o.world[12 + j] - (v ? b[j] - a[j] : 0); },
  };
}
