// Monta las transiciones encima de la película: un lienzo que solo se ve alrededor de cada corte y mezcla la escena que sale con la que entra.
// Le da igual quién las pinte (el motor común, three.js o el vídeo): copia el lienzo que toque en cada fotograma. Los dibujos, en pasos.glsl.js; cuándo, en tramos.js.
import { TRAMOS, cual } from './tramos.js';
import { COMUN, FIN, PASOS } from './pasos.glsl.js';
import { CAMBIOS, cambioEn } from './cambios/index.js';

const VS = `#version 300 es
out vec2 u; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; u = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
const COPIA = `void main() { sale = vec4(vA(u), 1); }`;
const JUNTAS = `void main() { sale = mezcla(u, x); }`;
const ANCHO = 2560, MINI = [320, 180], CADA = 1.9;      // de cada 1,9 s se guarda una miniatura, para rebobinar

export function paso(lienzo) {
  const g = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return null;
  const hazlos = {}, textura = (w, h) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); return t; };
  function programa(cuerpo) {      // se piden todos a la vez y se recogen al usarlos: así el navegador los prepara en paralelo
    const p = g.createProgram(); for (const [tipo, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, COMUN + cuerpo]]) { const x = g.createShader(tipo); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); } g.linkProgram(p); let L = null;
    return () => { if (!L) { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) + g.getAttachedShaders(p).map((x) => g.getShaderInfoLog(x)).join('')); L = Object.fromEntries(['A', 'B', 'R', 'aC', 'aA', 'aB', 'x', 'fase', 't', 'vistos'].map((n) => [n, g.getUniformLocation(p, n)])); } g.useProgram(p); return L; };
  }
  g.bindVertexArray(g.createVertexArray()); for (const [n, c] of Object.entries(PASOS)) hazlos[n] = programa(c + FIN); for (const [n, c] of Object.entries(CAMBIOS)) if (c.glsl) hazlos[`+${n}`] = programa(c.glsl + JUNTAS);
  const copia = programa(COPIA), tA = textura(1, 1), tB = textura(1, 1), tR = textura(MINI[0] * 8, MINI[1] * 8), cuadro = g.createFramebuffer(); let fA = 0, fB = 0, listoB = false, deA = -1, minis = [], ultima = -9, seVe = false, forma = 16 / 9, rota = false;
  g.bindFramebuffer(g.FRAMEBUFFER, cuadro); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tR, 0); g.bindFramebuffer(g.FRAMEBUFFER, null);
  lienzo.addEventListener('webglcontextlost', () => { rota = true; lienzo.style.visibility = 'hidden'; });
  const sube = (t, de) => { const w = de.videoWidth || de.width, h = de.videoHeight || de.height; if (!w || (de.readyState !== undefined && de.readyState < 2)) return 0; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, de); return w / h; };
  function dibuja(L, v) { [tA, tB, tR].forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); }); g.activeTexture(g.TEXTURE0); g.uniform1i(L.A, 0); g.uniform1i(L.B, 1); g.uniform1i(L.R, 2); for (const k in v) g.uniform1f(L[k], v[k]); g.drawArrays(g.TRIANGLES, 0, 3); }
  const muestra = (si) => { if (si !== seVe) { seVe = si; lienzo.style.visibility = si ? 'visible' : 'hidden'; } return si; };
  // qué transición toca en el segundo t: { j, el tramo que entra; x; tras }
  function toca(t) {
    const j = cual(t), T = TRAMOS[j], S = TRAMOS[j + 1];
    if (T.paso && t < T.de + T.paso[2]) return { j, T, x: (t - T.de) / T.paso[2], tras: 1 };
    if (S?.paso && t >= S.de - S.paso[1]) return { j: j + 1, T: S, x: 1 - (S.de - t) / S.paso[1], tras: 0 };
    return null;
  }
  // las dos escenas vivas. Si una aún no está, se queda lo que hubiera: hasta que no hay de las dos, no se enseña
  let hayA = false, hayB = false;
  function junta(C, t, ve, otra, salta) {
    if (salta) hayA = hayB = false; const [a, b] = C.tras ? [otra, ve] : [ve, otra];
    if (a?.fresco) { const f = sube(tA, a.lienzo); if (f) { fA = f; hayA = true; } } if (b?.fresco) { const f = sube(tB, b.lienzo); if (f) { fB = f; hayB = true; } } if (!hayA || !hayB) return false;
    g.viewport(0, 0, lienzo.width, lienzo.height); if (C.suyo.pinta) { C.suyo.pinta(g, { A: tA, B: tB, x: C.x, t, ancho: lienzo.width, alto: lienzo.height }); return true; }
    const haz = hazlos[`+${C.nombre}`]; if (!haz) return false; dibuja(haz(), { aC: forma, aA: fA, aB: fB, x: C.x, fase: +C.tras, t, vistos: minis.length }); return true;
  }
  return {
    toca,
    /** Compila y estrena todos los dibujos. Se llama con la película parada. */
    calienta() { lienzo.width = 64; lienzo.height = 36; g.viewport(0, 0, 64, 36); for (const n in hazlos) try { for (const fase of [0, 1]) dibuja(hazlos[n](), { aC: 1.78, aA: 1.78, aB: 1.78, x: 0.5, fase, t: 0, vistos: 0 }); } catch (e) { delete hazlos[n]; console.warn(`[convocados] sin la transición «${n}»: ${e.message}`); } g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
    tam(w, h, dpr) { const k = Math.min(dpr, ANCHO / w), a = Math.round(w * k), b = Math.round(h * k); forma = w / h; if (lienzo.width !== a || lienzo.height !== b) { lienzo.width = a; lienzo.height = b; } },
    /** de: el lienzo o el vídeo que se ve; nuevo: si acaba de pintarse (el de un motor solo se puede copiar en el mismo fotograma en que pinta) */
    cuadro(t, de, nuevo, salta, otra) {
      if (rota) return false; const C = cambioEn(TRAMOS, cual(t), t); if (C) return muestra(junta(C, t, { lienzo: de, fresco: nuevo }, otra, salta)); hayA = hayB = false;
      const P = toca(t); if (salta) deA = -1;
      if (!P) {
        if (nuevo && Math.abs(t - ultima) > CADA && t < 86) { const f = sube(tA, de); if (f) { ultima = t; const n = minis.findIndex((m) => m > t), i = n < 0 ? minis.length : minis.length; if (i < 64 && (n < 0)) { minis.push(t); g.bindFramebuffer(g.FRAMEBUFFER, cuadro); g.viewport((i % 8) * MINI[0], Math.floor(i / 8) * MINI[1], ...MINI); dibuja(copia(), { aC: 16 / 9, aA: f, aB: 1, x: 0, fase: 0, t: 0, vistos: 0 }); g.bindFramebuffer(g.FRAMEBUFFER, null); } } }
        return muestra(false);
      }
      const n = P.T.paso[0], haz = hazlos[n]; if (!haz) return muestra(false);
      if (!P.tras) { listoB = false; if (deA !== P.j || (nuevo && !(n === 'tinta' && P.x > 0.05))) { const f = nuevo ? sube(tA, de) : 0; if (f) { fA = f; deA = P.j; } } if (deA !== P.j) return muestra(false); }
      else { if (deA !== P.j) return muestra(false); if (nuevo) { const f = sube(tB, de); if (f) { fB = f; listoB = true; } } if (!listoB) { if (!fB) fB = fA; return seVe; } }
      g.viewport(0, 0, lienzo.width, lienzo.height); dibuja(haz(), { aC: forma, aA: fA || forma, aB: fB || forma, x: Math.min(1, Math.max(0, P.x)), fase: P.tras, t: t - P.T.de + 10, vistos: minis.length });
      return muestra(true);
    },
    fuera() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
