// Abre las fotos de una especie y las sube con sus reducciones. El color se promedia solo donde hay hoja, para que el fondo no lo ensucie.
// La transparencia se promedia tal cual: de lejos dice qué parte del punto tapa la hoja, y el sombreador la reparte entre fotogramas.
const reduce = (d, n) => {      // d: RGBA de n x n, el color ya al cuadrado
  const m = n >> 1, o = new Float32Array(m * m * 4);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
    const i = (y * 2 * n + x * 2) * 4, l = [i, i + 4, i + n * 4, i + n * 4 + 4], q = (y * m + x) * 4; let s = 0; for (const j of l) s += d[j + 3] + 0.004;
    for (let c = 0; c < 3; c++) { let a = 0; for (const j of l) a += d[j + c] * (d[j + 3] + 0.004); o[q + c] = a / s; } o[q + 3] = (d[l[0] + 3] + d[l[1] + 3] + d[l[2] + 3] + d[l[3] + 3]) / 4;
  } return o;
};
/** Devuelve { color, relieve }, dos texturas de capas. relieve: normal en xy, cuánta luz deja pasar en z. */
export async function abreFotos(k, donde, especie, { lado: N, capas }) {
  const lee = async (f, w) => { const im = await k.foto(k.url(donde(`${especie}-${f}.webp`))), c = new OffscreenCanvas(w, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); im.close(); return x.getImageData(0, 0, w, c.height).data; };
  const [a, b] = await Promise.all([lee('color', N * 2), lee('relieve', N)]), niveles = Math.log2(N) - 1, uso = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
  // Echar las cuentas lleva un rato: una capa cada vez, dejando pasar fotogramas entre medias, para que la escena que se está viendo no dé tirones.
  const hechas = [], pausa = () => new Promise((r) => { setTimeout(r, 6); });
  for (let c = 0; c < capas; c++) {
    let d = new Float32Array(N * N * 4), r = new Float32Array(N * N * 4); await pausa();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4, i = ((c * N + y) * N * 2 + x) * 4, j = ((c * N + y) * N + x) * 4, al = a[i + N * 4] / 255; for (let e = 0; e < 3; e++) { d[q + e] = (a[i + e] / 255) ** 2; r[q + e] = b[j + e] / 255; } d[q + 3] = r[q + 3] = al; }
    for (let l = 0, n = N; l < niveles; l++, n >>= 1) {
      if (l < 2) await pausa();
      const u = new Uint8Array(n * n * 4), w = new Uint8Array(n * n * 4); for (let i = 0; i < u.length; i++) { u[i] = i % 4 === 3 ? d[i] * 255 : Math.sqrt(d[i]) * 255; w[i] = r[i] * 255; }
      hechas.push([c, l, n, u, w]); d = reduce(d, n); r = reduce(r, n);
    }
  }
  const hace = () => {
    const color = k.deTodas.tex(N, N, 'rgba8unorm-srgb', uso, { capas, niveles }), relieve = k.deTodas.tex(N, N, 'rgba8unorm', uso, { capas, niveles });
    for (const [c, l, n, u, w] of hechas) for (const [t, dat] of [[color, u], [relieve, w]]) k.G.queue.writeTexture({ texture: t, mipLevel: l, origin: [0, 0, c] }, dat, { bytesPerRow: n * 4 }, [n, n]);
    return [color, relieve].map(k.deTodas.aprieta);
  };
  let par; const de = k.url(donde(`${especie}-color.webp`)), [color, relieve] = [0, 1].map((i) => k.comparte(`árbol ${de} ${i}`, () => (par ??= hace())[i]));      // la misma especie en dos zonas, una vez
  return { color, relieve };
}
