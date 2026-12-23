// Una partida de mentira para mirar a Brinco: cada función da juego.ve en el segundo t, sin teclas ni choques.
const NADA = { tramo: 'prado', pos: [0, 0, 0], arriba: [0, 1, 0], giro: 0, vel: [0, 0, 0], rapidez: 0, zancada: 0, ladea: 0, estado: 'quieto', muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [3, 3, 3, 3, 2, 2], total: 16, de: 30 };
const corre = (r, R = 0) => (t) => { const z = r * t, a = R ? z / R : 0; return { ...NADA, estado: 'corre', rapidez: r, zancada: z, giro: a, ladea: R ? Math.min(1, (r * r) / Math.abs(R) / 9) * Math.sign(R) : 0, pos: R ? [R * (1 - Math.cos(a)), 0, R * Math.sin(a)] : [0, 0, z], vel: [Math.sin(a) * r, 0, Math.cos(a) * r] }; };
/** Carga, sale, da la vuelta, cae y se queda mareado. fuerza de 0 a 1. */
const salto = (fuerza, aguanta = 1.3) => (t0) => {
  const g = 22, v0 = 7 + 9 * fuerza, vuelo = (2 * v0) / g, dur = 0.7 + aguanta + vuelo + 2.6, t = t0 % dur, u = t - 0.7 - aguanta, vz = 4.5, z0 = Math.floor(t0 / dur) * vz * vuelo;
  if (t < 0.7) return { ...NADA, pos: [0, 0, z0] }; if (u < 0) return { ...NADA, pos: [0, 0, z0], estado: 'carga', sEstado: t - 0.7, muelle: Math.min(1, Math.max(0, t - 0.95) / (aguanta - 0.3)) * fuerza };
  if (u < vuelo) { const vy = v0 - g * u, k = u / vuelo; return { ...NADA, estado: vy > 0 ? 'vuela' : 'cae', suelo: false, salto: fuerza, sEstado: u, pos: [0, v0 * u - (g / 2) * u * u, z0 + vz * u], vel: [0, vy, vz], rapidez: vz, zancada: z0 + vz * u, voltereta: fuerza > 0.35 ? 2 * Math.PI * Math.min(1, Math.max(0, k - 0.12) / 0.74) ** 1.05 : 0 }; }
  return { ...NADA, estado: u - vuelo < 0.25 ? 'posa' : 'quieto', sEstado: u - vuelo, pos: [0, 0, z0 + vz * vuelo], zancada: z0 + vz * vuelo };
};
/** Corre y a los 0,8 s se da de bruces, como en la carrera: 0,7 s torpe y vuelve a correr. */
const bruces = (t0) => { const t = t0 % 2.6, v = 18, z = Math.floor(t0 / 2.6) * 32 + (t < 0.8 ? v * t : v * 0.8 + 8 * Math.min(0.7, t - 0.8) + v * Math.max(0, t - 1.5)); return { ...NADA, estado: t > 0.8 && t < 1.5 ? 'tropieza' : 'corre', sEstado: t, rapidez: t > 0.8 && t < 1.5 ? 8 : v, zancada: z, fase: z / 4.4, pos: [0, 0, z], vel: [0, 0, 8] }; };
const lia = (t) => ({ ...NADA, estado: 'liado', sEstado: t, rapidez: 9, suelo: false, pos: [0, 0.6, 0] });
const deprisa = (r) => (t) => ({ ...corre(r)(t), fase: (r * t) / 3.1 / Math.max(1, r / 13) });
export const guiones = {  quieto: () => NADA, anda: corre(1.7), corre: corre(8), curva: corre(6.5, 9), salto: salto(0.32, 0.6), muelle: salto(0.9), carrera: deprisa(18), turbo: deprisa(30), bruces, liado: lia };
