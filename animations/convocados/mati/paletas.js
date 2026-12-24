// Colores de Mati dibujado: por zona, [luz, sombra]; al final, la tinta. Son los de selecciones/sagrada/mati3d.js.
export const ZONAS = ['piel', 'negro', 'blanco', 'oro', 'goma', 'pelo', 'ojo', 'lente', 'rojo', 'forro'];
export const PALETAS = {
  normal: [['#e2a679', '#9c5743'], ['#2c2b3c', '#0b0a12'], ['#fbf3e2', '#a99bb5'], ['#ffd34d', '#b8641c'], ['#2c2b36', '#0b0a10'], ['#2b2628', '#080607'], ['#ffffff', '#c9c4d6'], ['#cfeaff', '#9fb6d6'], ['#ff3340', '#8c0f25'], ['#8a3bc4', '#431a72'], '#07050a'],
  magenta: [['#ffb0b8', '#c2307e'], ['#5b1a6e', '#1d0630'], ['#fff2c4', '#ee6aa0'], ['#8df5d4', '#1c9a9c'], ['#5b1a6e', '#1d0630'], ['#4a2fd0', '#16083f'], ['#ffffff', '#ffd0e0'], ['#fff7a8', '#ff9d5c'], ['#ffe14a', '#e0601c'], ['#18c3c0', '#0a5c80'], '#16031c'],
  cian: [['#d9c2ff', '#6a4fd0'], ['#123f86', '#050f33'], ['#eafff6', '#4fc3d9'], ['#ff9ad0', '#c42a86'], ['#123f86', '#050f33'], ['#0fa7a0', '#04283f'], ['#ffffff', '#c6f2ff'], ['#ffb3e2', '#d049b8'], ['#ff5fae', '#a0125f'], ['#ffd13d', '#d0701a'], '#030a24'],
  naranja: [['#ffd28a', '#e0602a'], ['#5a2a8a', '#1a0a38'], ['#fff6d8', '#b58ae0'], ['#b7f04a', '#3f9a2c'], ['#5a2a8a', '#1a0a38'], ['#c4246a', '#3c0630'], ['#ffffff', '#ffe2b8'], ['#a8fff0', '#3cb7c8'], ['#38e0d0', '#0e7a90'], ['#ff3d6e', '#8f0f48'], '#1c0626'],
  sepia: [['#e2bf86', '#9a6a3a'], ['#5a4126', '#24170b'], ['#f3deb0', '#b08a55'], ['#e8c070', '#94632a'], ['#4a341e', '#1d1208'], ['#4a341e', '#1a1007'], ['#f8e8c0', '#d0b080'], ['#f8e8c0', '#c09a60'], ['#b0743a', '#5a3214'], ['#94683a', '#4a2f16'], '#170d05'],
  noche: [['#7f86c8', '#2f2a6a'], ['#1c1c3c', '#06060f'], ['#b9c2f0', '#4a4a98'], ['#ffd35a', '#7a4a4a'], ['#16162c', '#050509'], ['#201f48', '#040309'], ['#f2f4ff', '#8890d0'], ['#ffffff', '#c9b8ff'], ['#ff3355', '#5a1040'], ['#6a35c0', '#2a1260'], '#030208'],
  oro: [['#ffd75e', '#c4661a'], ['#f2a92e', '#8a3a12'], ['#f3bd45', '#b9651b'], ['#fffbe0', '#ffb84a'], ['#e08a24', '#74300e'], ['#ffc640', '#a04a12'], ['#ffffff', '#fff0b0'], ['#ffffff', '#ffe98a'], ['#ffffff', '#ffc060'], ['#ff9a34', '#a03c10'], '#4a1a06'],
};
// el dragón, [luz, sombra]: lomo, panza, cuernos y garras, boca, membrana del ala y canto de luz; al final, la tinta
export const DRAGON = [['#5a36c9', '#170a3a'], ['#ff9fc4', '#a02a7e'], ['#fff1b8', '#d9762c'], ['#ff3a52', '#6d0c30'], ['#1fc9c2', '#0b4a78'], ['#ffd34d', '#ff5fae'], '#0b0218'];
export const lineal = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
// 21 colores de 4 números, como los espera mati.wgsl.js: 0-9 luz, 10-19 sombra, 20 tinta. Se puede mezclar de una paleta a otra
export function colores(de, a = de, k = 0, out = new Float32Array(84)) {
  const L = (p, i) => lineal(i === 20 ? p[10] : p[i % 10][i < 10 ? 0 : 1]), A = PALETAS[de], B = PALETAS[a]; for (let i = 0; i < 21; i++) { const x = L(A, i), y = L(B, i); for (let c = 0; c < 3; c++) out[i * 4 + c] = x[c] + (y[c] - x[c]) * k; out[i * 4 + 3] = 1; } return out;
}
