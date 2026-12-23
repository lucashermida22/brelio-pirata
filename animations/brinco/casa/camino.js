// Por dónde se vuelve a casa: del portal del arco de cobre, por la orilla del lago y el bosque, hasta la puerta. El alto sale del terreno.
import { AGUA, alto } from './terreno.js';
import { creaPista } from './pista.js';
import { paso } from './ruido.js';
export const ARCO = [84, -104];      // dónde está el arco, con el portal dentro
const PLANO = [[83.5, -103], [83.5, -92], [76, -80], [60, -77], [38, -88], [12, -96], [-14, -84], [-36, -80], [-58, -72], [-68, -52], [-56, -32], [-36, -28], [-18, -40], [-4, -47], [8, -43], [13, -33], [12, -21], [8.6, -12], [7.4, -7.5], [4.5, -1.6]];
// el suelo más alto bajo la carretera, alisado, para que no se hunda ni dé tirones
const guia = creaPista(PLANO.map(([x, z]) => [x, 0, z]), { peralte: 0 }), n = guia.pos.length, techo = guia.pos.map(([x, , z]) => { let m = -99; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) m = Math.max(m, alto(Math.floor(x + a), Math.floor(z + b)), AGUA + 1); return m + 1.5; });
const ancho = techo.map((_, i) => { let m = -99; for (let k = -10; k <= 10; k++) m = Math.max(m, techo[Math.min(n - 1, Math.max(0, i + k))]); return m; }), liso = ancho.map((_, i) => { let s = 0, w = 0; for (let k = -26; k <= 26; k++) { const g = Math.exp(-((k / 12) ** 2)); s += ancho[Math.min(n - 1, Math.max(0, i + k))] * g; w += g; } return s / w; });
// sobre el lago va en alto, por encima de los árboles, para ver la casa al otro lado antes de llegar
const lomo = (d) => -28 + 32 * paso(16, 104, d) - 7 * paso(170, 236, d);
const puntos = []; for (let i = 0; i < n - 22; i += 14) puntos.push([guia.pos[i][0], Math.max(liso[i], lomo(i / 2)), guia.pos[i][2]]); puntos.push([7.6, 0.06, -7.5], [5.4, 0.04, -4], [4.5, 0.02, -1.6]);
export const pista = creaPista(puntos, { peralte: 3 });
