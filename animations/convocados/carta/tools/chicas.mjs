// Las siete cartas que el dragón reparte en la arena, pintadas una vez con el mismo sombreador:  node chicas.mjs  → arena/assets/cartas.webp
// Van sin foto: la cara la pone arena/amigos/cartas.js al cargar, desde media/.
import { abre } from './motor.mjs'; import { writeFileSync } from 'node:fs';
const { p, cierra } = await abre('/animations/convocados/carta/tools/foto.html');
const url = await p.evaluate(async () => {
  const W = 256, H = 384, S = 3, a = document.createElement('canvas'), g = a.getContext('2d'); a.width = W * 7; a.height = H; g.imageSmoothingQuality = 'high';
  for (const [i, [id, color]] of [['alex', 'plata'], ['pol', 'oro'], ['joan', 'plata'], ['ana', 'oro'], ['alvaro', 'oro'], ['mati', 'prisma'], ['lucas', 'oro']].entries()) {
    const im = new Image(); im.src = await window.foto(W * S, H * S, id, color, { t: 9, giro: [0, 0], alto: 1, halo: 0, fondo: '#241a14', sinFoto: 1 }); await im.decode(); g.drawImage(im, i * W, 0, W, H);
  }
  return a.toDataURL('image/webp', .9);
});
writeFileSync(new URL('../../arena/assets/cartas.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64')); await cierra();
