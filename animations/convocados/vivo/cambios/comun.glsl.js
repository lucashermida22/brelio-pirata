// Lo que tienen a mano todos los dibujos de cambios/: las dos escenas, vA(u) y vB(u), y cuatro cosas de uso corriente. u va de 0 a 1, con el cero abajo a la izquierda.
export const COMUN = `#version 300 es
precision highp float;
uniform sampler2D A, B; uniform float aC, aA, aB, x, fase, t, seg; uniform vec4 D[96]; out vec4 sale; in vec2 u;
const float PI = 3.14159265;
float az(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 az2(vec2 p) { float n = az(p); return vec2(n, az(p + n + 7.1)); }
float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ru(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s / .97; }
float sua(float a, float b, float v) { return smoothstep(a, b, v); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// las escenas pueden tener otra forma que la pantalla: mandan los lados, y lo que falte arriba y abajo es negro. Fuera, espejo
vec3 mira(sampler2D q, vec2 p, float a) { p = 1. - abs(1. - mod(p, 2.)); p.y = (p.y - .5) * a / aC + .5; return abs(p.y - .5) > .5 ? vec3(0) : texture(q, p).rgb; }
vec3 vA(vec2 p) { return mira(A, p, aA); }
vec3 vB(vec2 p) { return mira(B, p, aB); }
vec3 miraN(sampler2D q, vec2 p, float a, float n) { p = 1. - abs(1. - mod(p, 2.)); p.y = (p.y - .5) * a / aC + .5; return abs(p.y - .5) > .5 ? vec3(0) : textureLod(q, p, n).rgb; }
vec3 vAl(vec2 p, float n) { return miraN(A, p, aA, n); }
vec3 vBl(vec2 p, float n) { return miraN(B, p, aB, n); }
// acercarse a c dejando estela: z es cuánto queda de la imagen
vec3 lanzaA(vec2 p, vec2 c, float z, float e) { vec3 s = vec3(0); float d = az(p * 917. + t); for (int i = 0; i < 12; i++) s += vA(c + (p - c) * z * (1. - e * (float(i) + d) / 12.)); return s / 12.; }
vec3 lanzaB(vec2 p, vec2 c, float z, float e) { vec3 s = vec3(0); float d = az(p * 917. + t); for (int i = 0; i < 12; i++) s += vB(c + (p - c) * z * (1. - e * (float(i) + d) / 12.)); return s / 12.; }
vec4 opaco(vec3 c) { return vec4(c, 1); }
vec4 capa(vec3 c, float a) { a = clamp(a, 0., 1.); return vec4(c * a, a); }
`;
