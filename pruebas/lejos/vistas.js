// Dónde se pone la cámara. Las de «foto» son el sitio exacto desde el que se hizo la foto real con la que se compara.
const NORTE = (g) => { const a = g * Math.PI / 180; return [Math.sin(a), -Math.cos(a)]; };      // rumbo de mapa → x, z
const quieta = (x, z, sobre, rumbo, fov, sube = 0) => (t, f) => { const y = f.alto(x, z) + sobre, d = NORTE(rumbo); return { pos: [x, y, z], target: [x + d[0] * 1000, y + sube * 1000, z + d[1] * 1000], fov }; };
export const SITIOS = {
  monumento: { cero: 1590, cielo: 'cumulos', sol: 245, exposicion: 0.25, aire: { turbio: 1.3, nubes: 0.3, alto: 2600, tam: 9000, viento: [10, 0, 3] } },
  yosemite: { cero: 1200, cielo: 'cumulos', sol: 230, exposicion: 0.4, aire: { turbio: 1.8, nubes: 0.25, alto: 3200, tam: 6000, viento: [8, 0, 3] } },
};
// UTM del sitio a metros desde su centro (este 581500, norte 4097500)
const mv = (e, n) => [e - 581500, 4097500 - n];
export const VISTAS = {
  monumento: {
    mitten: { nombre: 'West Mitten', cam: quieta(...mv(578980, 4093390), 14, 62, 38, 0.03) },
    // el mismo sitio que la foto «Monument Valley 2» de Wikimedia, sacado de lo que asoma detrás: Sentinel Mesa a la izquierda, las agujas y Brigham's Tomb
    foto: { nombre: 'Como la foto', cam: quieta(...mv(579768, 4092876), 16, 28, 35, 0.058) },
    carretera: { nombre: 'Milla 13', cam: quieta(...mv(589790, 4106730), 4, 222, 24, 0.012) },
    vuelo: { nombre: 'Vuelo', cam: (t, f) => { const a = mv(585500, 4101500), x = a[0] - t * 38, z = a[1] + t * 30, y = f.alto(x, z) * 0 + 190 + 25 * Math.sin(t * 0.13), r = NORTE(228 + 10 * Math.sin(t * 0.07)); return { pos: [x, y, z], target: [x + r[0] * 1000, y - 45, z + r[1] * 1000], fov: 48 }; } },
    alto: { nombre: 'Desde arriba', cam: (t) => { const a = mv(584000, 4096200), r = NORTE(290 + t * 0.6); return { pos: [a[0], 900, a[1]], target: [a[0] + r[0] * 1000, 720, a[1] + r[1] * 1000], fov: 50 }; } },
  },
};
// Yosemite: este 267600, norte 4179400
const yo = (e, n) => [e - 267600, 4179400 - n];
VISTAS.yosemite = {
  // el mirador de verdad, con la lente de la foto «Bridalveil Fall» del USGS: rumbo y ángulo sacados de Half Dome y Clouds Rest
  foto: { nombre: 'Como la foto', cam: quieta(...yo(264015, 4177631), 12, 85.1, 16.7, 0.0813) },
  tunel: { nombre: 'Tunnel View', cam: quieta(...yo(265880, 4177260), 45, 63, 50, 0.02) },
  vuelo: { nombre: 'Vuelo', cam: (t) => { const a = yo(264200, 4177900), r = NORTE(72 + 6 * Math.sin(t * 0.07)), x = a[0] + t * 40, z = a[1] - t * 14; return { pos: [x, 1080, z], target: [x + r[0] * 1000, 1010, z + r[1] * 1000], fov: 48 }; } },
  cresta: { nombre: 'La cresta', cam: (t) => { const a = yo(272500, 4180500), r = NORTE(82 + t * 0.6); return { pos: [a[0], 1650, a[1]], target: [a[0] + r[0] * 1000, 1590, a[1] + r[1] * 1000], fov: 40 }; } },
};
