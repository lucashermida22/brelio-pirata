// La lluvia parada de la escena 5. gotas() → [x, y, z, tamaño] de cada gota
import { azar } from './acto.js';
export function gotas(n = 1500) { const o = []; for (let i = 0; o.length < n * 4; i++) { const x = (azar(i * 4 + 1) - .5) * 15, y = azar(i * 4 + 2) * 6.5, z = -8 + azar(i * 4 + 3) * 15.5; if (Math.hypot(x, z) < .75 && y < 2.4) continue; o.push(x, y, z, .6 + azar(i * 4 + 4) * 1.1); } return Float32Array.from(o); }
