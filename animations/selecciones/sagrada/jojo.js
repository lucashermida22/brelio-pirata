// Mati en modo JoJo dentro de «sagrada»: primera vez (mati, posa, sepia), segunda (para, poses, stand, zawarudo, punos, listo) y el estilo, que también usa la visita a la rave.
// Contrato: docs/SAGRADA-PIEZAS.md. Mientras un plano no esté aquí, sagrada.js sigue con el anterior.
export async function crearJojo(D) {
  return { planos: {}, en: {}, relleno: {}, piezas: [],
    // viste(u, k, paleta): pone el estilo JoJo encima del plano que sea; k 0…1
    viste(u, k = 1, paleta = 0) { D.post.sat = 1 + .6 * k; D.post.tint = [[1.15, .85, 1.2], [.85, 1.15, 1], [1.2, 1.05, .7]][paleta % 3]; } };
}
