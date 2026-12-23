// La expansión de dominio de Álvaro: basta, mudra, esfera, dominio y enchufe. Contrato: docs/SAGRADA-PIEZAS.md
export async function crearDominio(D) {
  const { T, De, c_ } = D, hueco = (tx) => (u, v) => { De.abre(1); De.feria(1); D.cam = c_([0, 1.7, 40 - v * .4], [0, 5, 20], 58); D.di(u, u - v, () => D.rot('stand', tx)); };
  return { planos: T.basta ? { basta: hueco('BASTA.'), mudra: hueco('EXPANSIÓN DE DOMINIO…'), esfera: hueco('(esfera)'), dominio: hueco('SAGRADA RAVEMILIA'), enchufe: hueco('¿LICENCIA?') } : {}, en: {}, relleno: {}, piezas: [],
    // sala(u, k): deja la nave convertida en discoteca en este fotograma. La llama cada plano de rave.js; k 0…1 es la fuerza de las luces
    sala(u, k = 1) { De.abre(0); De.feria(k); } };
}
