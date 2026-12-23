// node animations/convocados/alvaro/tools/hacer.mjs  → rehace assets/moto.glb y assets/calle.glb
import { creaMoto } from '../moto-modelo.js';
import { MODULOS, GENTE } from '../ciudad-modelo.js';
import { hornea } from './horno.mjs';
import { escribe } from './glb.mjs';
const A = new URL('../assets/', import.meta.url).pathname, gris = { color: [.5, .5, .5], rough: .6, metal: 0 }, cero = { pos: [0, 0, 0], rot: [0, 0, 0], padre: null };
const m = creaMoto(); hornea(m.nodos, { omite: ['cristal'] }); console.log('moto', (escribe(`${A}moto.glb`, m.nodos, m.MATES) / 1e6).toFixed(1), 'MB');
const N = [], mates = {}, mete = (nombre, P, o) => { const n = { ...cero, nombre, partes: Object.entries(P).map(([mat, geo]) => { mates[mat] ??= gris; return { mat, geo }; }) }; hornea([n], o); N.push(n); };
for (const q of ['', '~']) for (const [k, P] of Object.entries(MODULOS(q ? .35 : 1))) if (!q || !/cascote|bolardo|farola/.test(k)) mete(k + q, P, { paso: .035, lejos: .55, rayos: 48, omite: ['cristal', 'cono'] });
for (const [q, paso] of [['', .024], ['~', .045]]) GENTE(paso).forEach((g, i) => mete(`gente${i}${q}`, { gente: g }, { paso: .025, lejos: .3, rayos: 40 }));
console.log('calle', (escribe(`${A}calle.glb`, N, mates) / 1e6).toFixed(1), 'MB', N.length, 'piezas');
