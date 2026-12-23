// Pinta una transición con las dos escenas vivas: en cada fotograma copia los dos lienzos y los junta con el dibujo que toque.
//   const M = mezclador(lienzo); M.tam(1920, 1080); M.cuadro('gota', t, { A, B });   t: segundos desde el corte (antes, en negativo). A y B, lienzos o imágenes
// Cada cambio es un fichero: antes y tras (segundos), glsl con vec4 mezcla(vec2 u, float s), datos(t) → números para D[], y si quiere camaraA, camaraB (t, cámara) y relojA, relojB (t) → segundo de la escena desde el corte.
import * as gota from './gota.js';
import * as bokeh from './bokeh.js';
import * as bombo from './bombo.js';
import * as voltereta from './voltereta.js';
import * as grano from './grano.js';
import * as suelo from './suelo.js';
import * as latigo from './latigo.js';
import { COMUN } from '../pasos.glsl.js';

export const CAMBIOS = { voltereta, grano, gota, suelo, latigo, bokeh, bombo };
const HUECOS = 96;      // vec4 de datos por fotograma
const VS = `#version 300 es
out vec2 u; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; u = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
// además de vA y vB, leídas en un nivel más borroso
const NIVEL = `uniform vec4 D[${HUECOS}];
vec3 miraN(sampler2D q, vec2 p, float n) { return textureLod(q, 1. - abs(1. - mod(p, 2.)), n).rgb; }
vec3 vAl(vec2 p, float n) { return miraN(A, p, n); }
vec3 vBl(vec2 p, float n) { return miraN(B, p, n); }
`;

export function mezclador(lienzo) {
  const g = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) throw new Error('Este navegador no tiene WebGL 2');
  g.bindVertexArray(g.createVertexArray());
  const programa = (cuerpo) => { const p = g.createProgram(); for (const [tipo, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, COMUN + NIVEL + cuerpo]]) { const x = g.createShader(tipo); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); } g.linkProgram(p); return p; };
  const hechos = Object.fromEntries([...Object.entries(CAMBIOS).map(([n, c]) => [n, c.glsl + 'void main() { sale = mezcla(u, x); }']), ['a', 'void main() { sale = vec4(vA(u), 1); }'], ['b', 'void main() { sale = vec4(vB(u), 1); }']].map(([n, c]) => [n, programa(c)])), sitios = new Map();
  const usa = (n) => { const p = hechos[n]; if (!sitios.has(n)) { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(`${n}: ${g.getProgramInfoLog(p)}${g.getAttachedShaders(p).map((x) => g.getShaderInfoLog(x)).join('')}`); sitios.set(n, Object.fromEntries(['A', 'B', 'aC', 'aA', 'aB', 'x', 't', 'D'].map((k) => [k, g.getUniformLocation(p, k)]))); } g.useProgram(p); return sitios.get(n); };
  const foto = () => ({ t: g.createTexture(), w: 0, h: 0 }), T = { A: foto(), B: foto() }, D = new Float32Array(HUECOS * 4);
  function sube(q, de, niveles) {
    const w = de.naturalWidth || de.width, h = de.naturalHeight || de.height; if (!w) return false; g.bindTexture(g.TEXTURE_2D, q.t);
    if (w !== q.w || h !== q.h) { g.deleteTexture(q.t); q.t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, q.t); g.texStorage2D(g.TEXTURE_2D, 7, g.RGBA8, w, h); for (const [k, v] of [[g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); q.w = w; q.h = h; }
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, de); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, niveles ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (niveles) g.generateMipmap(g.TEXTURE_2D); return true;
  }
  return {
    tam(w, h) { lienzo.width = w; lienzo.height = h; },
    /** nombre: el cambio, o 'a' o 'b' para enseñar una sola. Un lienzo de motor solo se puede copiar en el fotograma en que se ha pintado: si no hay nuevo, se pasa null y vale el anterior. */
    cuadro(nombre, t, { A, B }) {
      const L = usa(nombre), dos = nombre in CAMBIOS; if (A) sube(T.A, A, dos); if (B) sube(T.B, B, dos);
      ['A', 'B'].forEach((k, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, T[k].t); g.uniform1i(L[k], i); }); g.activeTexture(g.TEXTURE0);
      const forma = lienzo.width / lienzo.height, c = CAMBIOS[nombre]; if (c) { D.fill(0); D.set(c.datos(t, forma)); g.uniform4fv(L.D, D); }
      g.uniform1f(L.aC, forma); g.uniform1f(L.aA, T.A.w / T.A.h || forma); g.uniform1f(L.aB, T.B.w / T.B.h || forma); g.uniform1f(L.x, t); g.uniform1f(L.t, t + 10); g.viewport(0, 0, lienzo.width, lienzo.height); g.drawArrays(g.TRIANGLES, 0, 3);
    },
    /** Comprueba y estrena los dibujos, para que el primero no se atasque. */
    calienta() { for (const n in hechos) { usa(n); this.cuadro(n, 0, {}); } g.finish(); },
    fuera() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
