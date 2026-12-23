// Fotogramas de máxima calidad: se dibuja en grande, se reduce y se hace la media, en luz y no en color de pantalla, de varios instantes del obturador.
//   const graba = grabadora(escena, canvas, { ancho, alto, doble, tomas, fps, dura }); await graba(i, 'image/png')
export function grabadora(e, cv, { ancho = 1920, alto = 1080, doble = 2, tomas = 8, fps = 30, dura = 9, abierto = .5 } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto }), g = c.getContext('2d', { willReadFrequently: true }), n = ancho * alto, S = new Float32Array(n * 3), luz = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
  g.imageSmoothingQuality = 'high'; e.tam(ancho, alto, doble);
  const h = (k, b) => { let r = 0, f = 1; for (k++; k; k = Math.floor(k / b)) r += (f /= b) * (k % b); return r - .5; };          // reparte los dibujos dentro del píxel
  const graba = async (i, tipo = 'image/png', calidad = .97) => {
    S.fill(0); const paso = abierto / fps / tomas; let I; for (let k = 0; k < tomas; k++) { e.pinta(Math.min(dura - 1e-3, i / fps + (k + .5) * paso), undefined, paso, [h(k, 2), h(k, 3)]); g.drawImage(cv, 0, 0, ancho, alto); I = g.getImageData(0, 0, ancho, alto); const D = I.data; for (let p = 0, q = 0; q < n * 3; p += 4, q += 3) { S[q] += luz[D[p]]; S[q + 1] += luz[D[p + 1]]; S[q + 2] += luz[D[p + 2]]; } }
    const D = I.data; for (let p = 0, q = 0; q < n * 3; p += 4, q += 3) for (let j = 0; j < 3; j++) D[p + j] = Math.round(255 * Math.pow(S[q + j] / tomas, 1 / 2.2)); g.putImageData(I, 0, 0); return c.toDataURL(tipo, calidad);
  };
  return Object.assign(graba, { total: Math.round(dura * fps), ancho, alto, doble, tomas, fps });
}
