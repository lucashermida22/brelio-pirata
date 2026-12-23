// El prado de lana. El paisaje es del hilo del túnel (paisaje.js), lo que crece y los ovillos, del hilo de Brinco (../cosas/); aquí se juntan. La forma, en forma.js.
import { QUIETA } from '../formas.js';
import { creaCencerro } from '../tunel/cencerro.js';
import { creaCosas, creaHilos } from '../cosas/index.js';
import { creaGiganta } from '../cosas/giganta.js';
import { creaMadejas } from '../cosas/ovillos.js';
import { creaCarrera } from '../cosas/carrera.js';
import { siembra } from '../cosas/prado.js';
import { creaPaisaje } from './paisaje.js';
import { alto, camino, BARRANCO, LARGO, cencerro, forma } from './forma.js';

const empina = (x, z) => Math.max(Math.abs(alto(x + 2, z) - alto(x - 2, z)), Math.abs(alto(x, z + 2) - alto(x, z - 2))) >= 3.6;      // en plena pared, un pino parece que flota
const libre = (x, z, m) => Math.abs(x - camino(z)) > 8.2 + m && !empina(x, z), paisaje = creaPaisaje({ alto, camino, LARGO, BARRANCO });
export const zona = (juego, base) => ({
  id: 'prado', base,
  carga: async () => ({ plano: QUIETA, ...paisaje.datos }),
  async monta(k) {
    const suelo = await paisaje.monta(k, juego);      // lo primero: pone el cielo
    const { cosas, cuerdas } = siembra({ alto, camino, libre, LARGO, partes: { muros: [], casetas: [], almiares: [] }, hueco: BARRANCO });
    const [ovillos, plantas, cuerda, bicho, giganta, carrera, boca] = await Promise.all([creaMadejas(k, juego, { sitios: forma.madejas }), creaCosas(k, { fijas: cosas }), creaHilos(k, { tope: cuerdas.length, nudos: 8, trozos: 14, lados: 5 }), juego.brinco(k), creaGiganta(k, juego, { suelo: alto }), creaCarrera(k, juego, forma), creaCencerro(k, { pos: [cencerro.pos[0], cencerro.pos[1] + 2.6, cencerro.pos[2] - 2], radio: 5 })]);
    cuerda.pon(cuerdas); const { sombra: _, ...vallas } = cuerda;
    return [bicho, giganta, carrera, ovillos, plantas, vallas, boca, ...suelo];
  },
});
