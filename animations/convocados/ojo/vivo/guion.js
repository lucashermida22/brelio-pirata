// Qué hace el ojo en cada segundo. Es la escena de después del final (253,4 a 262,4 de «La llamada de la Arenita», tras tres segundos de negro).
// Con claro = true se repite el plano de Blender (../escena.py), con sus segundos y su luz: solo sirve para compararlos.
export const DUR = 9;
export const MARCAS = { latido: 0.2, chispa: 0.45, abre: 1, abierto: 3, pupila: 3.3, letrero: 5.2, cierra: 7.9 };
export const LETRERO = { texto: 'Continuará', de: MARCAS.letrero, a: 8.02 };
export const sube = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const { sin, cos, exp, min, max, PI } = Math;

const sitio = (s) => { const k = (s - 1) / 1.9; return [-2.3 + 4.6 * k, 0.95 - 1.75 * k + 0.95 * k * k + 0.05 * sin(s * 7.3), 1.75 + 0.45 * k]; };
function deBlender(s) {
  const va = sube(2.45, 2.52, s), vuelve = sube(3.25, 3.33, s);
  return { abre: min(1.03, 0.1 * sube(1.42, 1.6, s) * (1 - sube(1.62, 1.8, s)) + sube(1.86, 2.2, s) * (1 + 0.035 * sin((s - 1.9) * 9) * exp(-max(0, s - 1.9) * 4))), pupila: 1.75 - sube(2.12, 2.75, s) + 0.1 * sube(3, 3.8, s) + 0.02 * sin(s * 5.3),
    iris: [0.035 * va - 0.03 * vuelve + 0.002 * sin(s * 9), -0.012 * va + 0.01 * vuelve], sitio, oro: sube(0.95, 1.35, s) * (1 - sube(2.75, 3.15, s)), noche: 1, ambiente: 1 + 0.25 * sube(2, 3, s), letra: 0 };
}
// la chispa cruza despacio, casi se para delante de la pupila y se apaga: es la luz que la cierra
const vuela = (t) => { const k = 1 + 1.9 * (0.86 * sube(-0.6, 4.1, t) + 0.14 * sube(3.6, 5.2, t)); return sitio(k); };
function deCine(t) {
  const M = MARCAS, cierra = sube(M.cierra, M.cierra + 0.12, t), va = sube(3.12, 3.19, t), fuera = sube(M.cierra + 0.06, M.cierra + 0.42, t), duda = sube(4.55, 4.62, t);
  // se despega un poco, se para, y se abre del todo
  const abre = (0.2 * sube(M.abre, 1.65, t) + 0.8 * sube(1.75, M.abierto, t)) * (1 - 0.05 * sube(6.4, 7.4, t)) * (1 - cierra);
  return { abre, pupila: 1.85 - 1.12 * sube(M.pupila, M.pupila + 0.75, t) + 0.12 * sube(4.2, 5.2, t) + 0.015 * sin(t * 5.3), iris: [0.03 * (1 - va) - 0.012 * va + 0.018 * duda + 0.002 * sin(t * 9), 0.02 * (1 - va) - 0.004 * va], sitio: vuela,
    oro: sube(M.chispa, 1.15, t) * (1 - sube(4.6, 5.3, t)), noche: sube(1.6, 4.4, t) * (1 - fuera), ambiente: 0.25 + sube(2.2, 4.8, t), letra: sube(M.letrero, M.letrero + 0.7, t) * (1 - sube(M.cierra, LETRERO.a, t)) };
}
export function estado(t, claro = false) {
  const e = claro ? deBlender(t) : deCine(t), agua = 0.8 + 0.2 * sin(t * 5.1) * sin(t * 8.7 + 1);
  return { ...e, cierre: 1 - min(1, max(0, e.abre)), chispa: e.sitio(t), titila: 1 + 0.14 * sin(t * 31) * sin(t * 17), frio: 620 * agua * e.noche, ambiente: 0.42 * e.ambiente * e.noche };
}
export function camara(t, claro = false) {      // quieta: solo respira hacia dentro
  const k = claro ? sube(-1.2, 4.6, t) : 0.5 + 0.35 * sube(-2, 10, t), ancho = 3.95 - 0.95 * k, ob = [0.03, 0.05 - 0.03 * k - (claro ? 0 : 0.04), 0.7], a = (-15 + 5 * k) * PI / 180, e = (5 - 2.5 * k) * PI / 180, D = 10.3;
  return { pos: [ob[0] + D * sin(a) * cos(e), ob[1] + D * sin(e), ob[2] + D * cos(a) * cos(e)], target: ob, fov: 2 * Math.atan((ancho * 9) / 32 / D) * 180 / PI, near: 1, far: 60, giro: 4 * PI / 180, toma: 'ojo' };
}
