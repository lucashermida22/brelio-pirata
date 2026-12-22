// Iluminación base de la noche: cuatro torres de focos con sombra, niebla baja y halos. La usan play.js y las fotos de prueba.
export function nightRig(E, { level = 1, city = false } = {}) {
  const col = [1.3, 1.27, 1.2], C = [[96, 47, 78], [-96, 47, 78], [96, 47, -78], [-96, 47, -78]];
  const key = C.map((p, i) => ({ pos: p, target: [p[0] * .08, 0, p[2] * .08], color: i === 0 ? col.map((x) => x * 1.35) : i === 2 ? col.map((x) => x * 1.1) : [...col], angle: 48, soft: .5, size: 5, shadow: true, on: level }));
  E.lights = key;
  E.halos = C.map((p) => ({ pos: [p[0], p[1] - 1, p[2]], color: [.5, .53, .6].map((x) => x * .55), radius: 3, on: level }));
  E.fog = { color: [.018, .023, .034], density: city ? .00055 : .0011, falloff: .018, base: 0 };
  E.ambient = [.012, .014, .02]; E.envSpec = 1; E.envDiff = 1;
  return { key, set(k) { for (const l of key) l.on = k; for (const h of E.halos) h.on = k; } };
}
