// Montaje de prueba del estadio con sus luces propias (túnel). Lo usa shot.mjs: --mod tools/prueba-estadio.js --fn estadio
import { buildStadium } from '../world/stadium.js';
export async function estadio(E, o) { const s = await buildStadium(E, o); E.points = [...(E.points || []), ...s.points]; if (o.show) s.boards.show(o.show); return s; }
