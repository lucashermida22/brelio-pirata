// Aire de lo lejano, cielo de foto y sombra de las nubes. Es WGSL que la zona pone en `comun`, para que todas las piezas (dunas, montes, dragón) usen el mismo.
//   comun: aire({ cota: 1560, turbio: 1.2, nubes: 0.45, alto: 2200, tam: 7000, viento: [9, 0, 4] })
//     cota    altura sobre el mar del cero de la zona: arriba el aire es más fino y se ve más lejos
//     turbio  polvo y humedad: 1, día limpio; 3, calima; 8, neblina
//     nubes   parte del suelo en sombra de nube, de 0 a 1;  alto, tam, viento: de esas nubes, en metros y metros por segundo
// Da:  lejania(color, desde la cámara hasta el punto) → color con el aire por delante
//      nubeSol(p) → cuánto sol dejan pasar las nubes
//      cieloVivo(d, nivel) → el cielo de la zona con las nubes andando
// Coeficientes medidos a nivel del mar, por metro: Hillaire, «A Scalable and Production Ready Sky and Atmosphere Rendering Technique» (EGSR 2020).
const n = (x) => Number(x).toFixed(7), v3 = (l) => `vec3f(${l.map((x) => Number(x).toFixed(10)).join()})`;
export const aire = ({ cota = 0, turbio = 1, nubes = 0, alto = 2200, tam = 7000, viento = [9, 0, 4], borde = 0.09 } = {}) => /* wgsl */`
const AIRE_R = ${v3([5.802e-6, 13.558e-6, 33.1e-6].map((x) => x * Math.exp(-cota / 8000)))};      // aire limpio: azul
const AIRE_M = ${v3([4.2e-6, 4.4e-6, 4.6e-6].map((x) => x * turbio * Math.exp(-cota / 2400)))};      // polvo y humedad: casi gris
const VIENTO_N = ${v3(viento)};
fn camino(y0: f32, y1: f32, s: f32, H: f32) -> f32 { let a = exp(-y0 / H); let k = (y1 - y0) / H; return s * a * select((1. - exp(-k)) / k, 1. - k * .5, abs(k) < 1e-3); }
fn pasaAire(d0: vec3f) -> vec3f { let s = length(d0); let y = M.cam.y; return exp(-(AIRE_R * camino(y, y + d0.y, s, 8000.) + AIRE_M * camino(y, y + d0.y, s, 1200.))); }
// Lo que el aire quita al fondo lo pone de su luz. Con camino infinito tiene que salir el cielo del horizonte: por eso la luz del aire es la de ese cielo.
fn lejania(c: vec3f, d0: vec3f) -> vec3f {
  let T = pasaAire(d0); let d = normalize(vec3f(d0.x, 0., d0.z) + vec3f(1e-5, 0., 0.)); let h = cielo(normalize(vec3f(d.x, .035, d.z)), 4.5); return c * T + h * (1. - T);
}
fn nubeSol(p: vec3f) -> f32 {
  ${nubes > 0 ? `let q = p + M.sol.xyz * ((${n(alto)} - p.y) / max(M.sol.y, .08)) - VIENTO_N * M.t.x; let u = q.xz / ${n(tam)};
  let r = textureSampleLevel(tRui, sRep, vec3f(u * .37, .31), 0.).b * .62 + textureSampleLevel(tRui, sRep, vec3f(u * 1.31 + .4, .77), 0.).b * .28 + textureSampleLevel(tRui, sRep, vec3f(u * 4.7, .13), 0.).b * .10;
  return 1. - .86 * smoothstep(-${n(borde)}, ${n(borde)}, r - ${n(0.5 + (0.5 - nubes) * 0.36)});` : 'return 1.;'}
}
// Las nubes de la foto se llevan a un techo plano y el techo se mueve: encima corren, y en el horizonte casi no.
fn cieloVivo(d: vec3f, nivel: f32) -> vec3f {
  let y = max(d.y, .004); let cerca = smoothstep(.93, .75, dot(d, M.sol.xyz)); let p = d.xz / y - VIENTO_N.xz * (M.t.x / ${n(alto)}) * cerca * smoothstep(.0, .12, y); return cielo(normalize(vec3f(p.x, 1., p.y)), nivel);
}
`;
