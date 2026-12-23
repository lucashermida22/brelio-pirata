// node animations/convocados/alvaro/tools/hacer.mjs  → rehace assets/moto.glb
import { creaMoto } from '../moto-modelo.js';
import { hornea, escribe } from './glb.mjs';
const A = new URL('../assets/', import.meta.url).pathname, m = creaMoto(); console.time('moto'); hornea(m.nodos, { omite: ['cristal'] }); console.log((escribe(`${A}moto.glb`, m.nodos, m.MATES) / 1e6).toFixed(1), 'MB'); console.timeEnd('moto');
