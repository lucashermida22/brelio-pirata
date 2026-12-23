// Monta los cambios de escena encima de la película: un lienzo que solo se ve alrededor de cada corte y mezcla las dos escenas, vivas.
// Le da igual quién las pinte (el motor común, three.js o un dibujo): copia los lienzos en cada fotograma. Los dibujos, en cambios/; cuándo, en ../guion.json.
import { TRAMOS, cual } from './tramos.js';
import { COMUN } from './cambios/comun.glsl.js';
import { CAMBIOS, cambioEn } from './cambios/index.js';

const VS = `#version 300 es
out vec2 u; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; u = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
const ANCHO = 2560;

export function paso(lienzo) {
  const g = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return null;
  const textura = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, null); return t; };
  function programa(cuerpo) {      // se piden todos a la vez y se recogen al usarlos: así el navegador los prepara en paralelo
    const p = g.createProgram(); for (const [tipo, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, COMUN + cuerpo + '\nvoid main() { sale = mezcla(u, x); }']]) { const x = g.createShader(tipo); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); } g.linkProgram(p); let L = null;
    return () => { if (!L) { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) + g.getAttachedShaders(p).map((x) => g.getShaderInfoLog(x)).join('')); L = Object.fromEntries(['A', 'B', 'aC', 'aA', 'aB', 'x', 'fase', 't', 'seg', 'D'].map((n) => [n, g.getUniformLocation(p, n)])); } g.useProgram(p); return L; };
  }
  const tria = g.createVertexArray(), hazlos = {}; g.bindVertexArray(tria); for (const [n, c] of Object.entries(CAMBIOS)) if (c.glsl) hazlos[n] = programa(c.glsl);
  const tA = textura(), tB = textura(); let fA = 0, fB = 0, hayA = false, hayB = false, seVe = false, forma = 16 / 9, rota = false;
  lienzo.addEventListener('webglcontextlost', () => { rota = true; lienzo.style.visibility = 'hidden'; });
  const D = new Float32Array(384);
  const sube = (t, de, niveles) => { if (!de.width) return 0; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, de); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, niveles ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (niveles) g.generateMipmap(g.TEXTURE_2D); return de.width / de.height; };
  function dibuja(L, v) { [tA, tB].forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); }); g.activeTexture(g.TEXTURE0); g.uniform1i(L.A, 0); g.uniform1i(L.B, 1); for (const k in v) g.uniform1f(L[k], v[k]); g.bindVertexArray(tria); g.drawArrays(g.TRIANGLES, 0, 3); }
  const muestra = (si) => { if (si !== seVe) { seVe = si; lienzo.style.visibility = si ? 'visible' : 'hidden'; } return si; };
  // Si una de las dos aún no está, se queda lo último que hubiera de ella; hasta que no hay de las dos, no se enseña
  function junta(C, t, ve, otra) {
    const [a, b] = C.tras ? [otra, ve] : [ve, otra];
    if (a?.fresco) { const f = sube(tA, a.lienzo, C.suyo.niveles); if (f) { fA = f; hayA = true; } } if (b?.fresco) { const f = sube(tB, b.lienzo, C.suyo.niveles); if (f) { fB = f; hayB = true; } } if (!hayA || !hayB) return false;
    g.viewport(0, 0, lienzo.width, lienzo.height); if (C.suyo.pinta) { C.suyo.pinta(g, { A: tA, B: tB, x: C.x, t: C.t, ancho: lienzo.width, alto: lienzo.height }); return true; }
    const haz = hazlos[C.nombre]; if (!haz) return false; const L = haz(); if (C.suyo.datos) { D.fill(0); D.set(C.suyo.datos(C.t, forma)); g.uniform4fv(L.D, D); } dibuja(L, { aC: forma, aA: fA, aB: fB, x: C.x, fase: +C.tras, t, seg: C.t }); return true;
  }
  return {
    /** Compila y estrena todos los dibujos. Se llama con la película parada. */
    calienta() {
      lienzo.width = 64; lienzo.height = 36; g.viewport(0, 0, 64, 36);
      for (const n in hazlos) try { dibuja(hazlos[n](), { aC: 1.78, aA: 1.78, aB: 1.78, x: 0.5, fase: 0, t: 0 }); } catch (e) { delete hazlos[n]; console.warn(`[convocados] sin la transición «${n}»: ${e.message}`); } g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    },
    tam(w, h, dpr) { const k = Math.min(dpr, ANCHO / w), a = Math.round(w * k), b = Math.round(h * k); forma = w / h; if (lienzo.width !== a || lienzo.height !== b) { lienzo.width = a; lienzo.height = b; } },
    /** de: el lienzo que se ve, o null; nuevo: si acaba de pintarse (el de un motor solo se puede copiar en el mismo fotograma en que pinta); otra: la segunda escena, como la da el director */
    cuadro(t, de, nuevo, salta, otra) {
      if (rota) return false; const C = cambioEn(TRAMOS, cual(t), t); if (salta || !C) hayA = hayB = false;
      return muestra(!!C && junta(C, t, de && { lienzo: de, fresco: nuevo }, otra));
    },
    fuera() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
