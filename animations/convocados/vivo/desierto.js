// El dragón sobrevuela las dunas a ras: diez segundos y medio seguidos, sin tocar el suelo. El vuelo es el de pruebas/desierto/vuelo-zona.js.
// El segundo de la zona va diez por delante del suyo: la arena que ya flota antes del corte tiene su hora.
import { creaVuelo } from '../../../pruebas/desierto/vuelo-zona.js';

export function desierto() { const v = creaVuelo(); return { ...v.zona, cam: (t) => v.camara(t - v.ANTES) }; }
