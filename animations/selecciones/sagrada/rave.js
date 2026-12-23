// La gente de la rave: jacuzzi, fiesta, visita y drop. El decorado lo pone D.dominio.sala(u) y el estilo de Mati, D.jojo.viste(u). Contrato: docs/SAGRADA-PIEZAS.md
export async function crearRave(D) {
  const { T, c_ } = D, hueco = (tx, jojo) => (u, v) => { D.dominio.sala(u); D.cam = c_([3, 1.7, 38 - v * .4], [0, 5, 20], 58); if (jojo) D.jojo.viste(u); D.di(u, u - v, () => D.rot('stand', tx)); };
  return { planos: T.basta ? { jacuzzi: hueco('¿ESTO ES BERLÍN?'), fiesta: hueco('TODOS A BAILAR'), visita: hueco('(MATI)', true), drop: hueco('144 AÑOS PARA ESTE DROP') } : {}, en: {}, relleno: {}, piezas: [] };
}
