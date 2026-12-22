// Piezas comunes de los efectos: mallas de tiras y tarjetas, tablas de datos en textura, atlas animados y luces compartidas.
// Todo se calcula en la tarjeta a partir de un reloj (uT): el mismo segundo da siempre la misma imagen.
export const img = (f) => { let p; return () => (p ||= fetch(f).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))); };
const ATLAS = {
  humo: img(new URL('../../assets/fx-humo.webp', import.meta.url).href), llama: img(new URL('../../assets/fx-llama.webp', import.meta.url).href),
};
export const precargaFx = () => Promise.all(Object.values(ATLAS).map((f) => f()));

// atlas de 8×8 fotogramas; mientras no ha llegado, uListo = 0 y no se pinta nada
export function atlas(E, name) {
  const t = E.tex(null, { srgb: false, wrap: 'clamp', aniso: 1 }), a = { u: { uAt: t, uListo: 0 }, mat: null, listo: null };
  a.listo = ATLAS[name]().then((i) => { t.update(i); t.pending = false; if (a.mat) a.mat.u.uListo = 1; }).catch((e) => console.error('[selecciones] atlas ' + name, e)); return a;
}

// tiras: n cintas de seg tramos. aPos = (lado ±1, 0 cabeza … 1 cola, nº)
export function strips(n, seg) {
  const v = (seg + 1) * 2, P = new Float32Array(n * v * 3), U = new Float32Array(n * v * 2), I = new Uint32Array(n * seg * 6); let p = 0, q = 0;
  for (let i = 0; i < n; i++) { const b = i * v; for (let k = 0; k <= seg; k++) for (let s = 0; s < 2; s++) { P[p * 3] = s * 2 - 1; P[p * 3 + 1] = k / seg; P[p * 3 + 2] = i; U[p * 2] = s; U[p * 2 + 1] = k / seg; p++; } for (let k = 0; k < seg; k++) { const a = b + k * 2; I[q++] = a; I[q++] = a + 1; I[q++] = a + 3; I[q++] = a; I[q++] = a + 3; I[q++] = a + 2; } }
  return { position: P, normal: new Float32Array(P.length), uv: U, index: I };
}
// tarjetas: aPos = (±1, ±1, nº); uv con el origen arriba a la izquierda, como las imágenes
export function quads(n) {
  const P = new Float32Array(n * 12), U = new Float32Array(n * 8), I = new Uint32Array(n * 6), X = [-1, 1, 1, -1], Y = [-1, -1, 1, 1];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { P[(i * 4 + k) * 3] = X[k]; P[(i * 4 + k) * 3 + 1] = Y[k]; P[(i * 4 + k) * 3 + 2] = i; U[(i * 4 + k) * 2] = X[k] * .5 + .5; U[(i * 4 + k) * 2 + 1] = .5 - Y[k] * .5; } I.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6); }
  return { position: P, normal: new Float32Array(P.length), uv: U, index: I };
}
// tabla de datos: filas de «cols» vec4
export function table(E, cols, rows) {
  const D = new Float32Array(cols * rows * 4), src = { width: cols, height: rows, data: D, format: 'rgba32f' }, tex = E.tex(src, { filter: 'nearest', mips: false, wrap: 'clamp', srgb: false });
  return { D, tex, row(i, ...v) { D.set(v.flat(), i * cols * 4); }, send() { tex.update(src); } };
}

export const V = (outs) => `#ifdef VERTEX
uniform vec4 uRes;
${outs.replace(/(flat )?(vec\d|float) /g, '$1out $2 ')}
// tamaño de un píxel a la distancia de p
float px(vec3 p){ return 2.*uRes.w*distance(p,uCam)/length(vec3(uVP[0][1],uVP[1][1],uVP[2][1])); }
float reloj(float t){ return t-(uTimeC-uTime); }
#else
${outs.replace(/(flat )?(vec\d|float) /g, '$1in $2 ')}
vec4 libro(sampler2D s,vec2 uv,float f){ uv=clamp(uv,.006,.994); f=clamp(f,0.,63.); float a=floor(f),b=min(a+1.,63.); return mix(texture(s,(vec2(mod(a,8.),floor(a/8.))+uv)/8.),texture(s,(vec2(mod(b,8.),floor(b/8.))+uv)/8.),f-a); }
#endif`;

// luces que los fuegos y las llamaradas prestan al humo: 6 puntos (pos, color)
const L = new WeakMap(); export const NL = 6;
export function luces(E) { let l = L.get(E); if (!l) L.set(E, l = { P: new Float32Array(NL * 4), C: new Float32Array(NL * 4), set(i, p, c, k = 1) { this.P.set(p, i * 4); for (let j = 0; j < 3; j++) this.C[i * 4 + j] = c[j] * k; }, off(i) { this.C.fill(0, i * 4, i * 4 + 4); } }); return l; }
export const esWin = (S, o) => o ?? (S?.mode === 'win' || (S?.win !== null && S?.win !== undefined));
export const HIDE = 'P=vec3(0.,-9e4,0.);';
