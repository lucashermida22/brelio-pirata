// El balón del plano 2: baja la escalera a botes y cae en la poza. La cámara y el dragón vienen de assets/plano.json, que hace el tráiler.
const BOTES = 13, bota = (t) => {      // un bote cada dos o tres peldaños y, al final, a la poza
  if (t > 4.1) { const k = Math.min(1, (t - 4.1) / 0.9); return [3.2 * (1 - k), 61.9 + 3.2 * 4 * k * (1 - k) - 1.9 * k, -527 + 12 * k]; }
  const u = t / 4.1, z = -604 + 77 * (0.35 * u + 0.65 * u * u), pie = 61.9 + Math.min(1, Math.max(0, (-540 - z) / 100)) * 58.6, b = (u * BOTES) % 1; return [-2 + 5 * u + Math.sin(u * 9) * (1 - u), pie + 4 * b * (1 - b) * (1.1 + 1.2 * u), z];
};
export const balon = ({ fps, camara }) => ({ pos: camara.pos.map((_, i) => bota(i / fps)), visible: [[0, 5]] });
