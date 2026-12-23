// Dónde se pone la cámara. Las de «foto» son el sitio exacto desde el que se hizo la foto real con la que se compara.
const NORTE = (g) => { const a = g * Math.PI / 180; return [Math.sin(a), -Math.cos(a)]; };      // rumbo de mapa → x, z
const quieta = (x, z, sobre, rumbo, fov, sube = 0) => (t, f) => { const y = f.alto(x, z) + sobre, d = NORTE(rumbo); return { pos: [x, y, z], target: [x + d[0] * 1000, y + sube * 1000, z + d[1] * 1000], fov }; };
export const SITIOS = {
  monumento: { cero: 1590, cielo: 'cumulos', sol: 235, exposicion: 0.3, aire: { turbio: 1.3, nubes: 0.3, alto: 2600, tam: 9000, viento: [10, 0, 3] } },
  yosemite: { cero: 1200, cielo: 'tarde', sol: 245, exposicion: 0.4, aire: { turbio: 1.6 } },
};
// UTM del sitio a metros desde su centro (este 581500, norte 4097500)
const mv = (e, n) => [e - 581500, 4097500 - n];
export const VISTAS = {
  monumento: {
    mitten: { nombre: 'West Mitten', cam: quieta(...mv(578980, 4093390), 14, 62, 38, 0.03) },
    carretera: { nombre: 'Milla 13', cam: quieta(...mv(589790, 4106730), 4, 222, 24, 0.012) },
    vuelo: { nombre: 'Vuelo', cam: (t, f) => { const a = mv(585500, 4101500), x = a[0] - t * 38, z = a[1] + t * 30, y = f.alto(x, z) * 0 + 190 + 25 * Math.sin(t * 0.13), r = NORTE(228 + 10 * Math.sin(t * 0.07)); return { pos: [x, y, z], target: [x + r[0] * 1000, y - 45, z + r[1] * 1000], fov: 48 }; } },
    alto: { nombre: 'Desde arriba', cam: (t) => { const a = mv(584000, 4096200), r = NORTE(290 + t * 0.6); return { pos: [a[0], 900, a[1]], target: [a[0] + r[0] * 1000, 720, a[1] + r[1] * 1000], fov: 50 }; } },
  },
};
VISTAS.yosemite = VISTAS.monumento;
