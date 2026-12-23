// Quién pinta cada tramo. peso: gigas que ocupa en la gráfica con lo compartido ya puesto (medidos con las fotos encogidas; desierto, Álvaro, Lucas, Jordi, partida y ojo, a ojo); calienta: segundos que se pintan a escondidas antes de estrenarla.
// antes: se prepara antes de empezar, aunque sea de otro motor; con: la zona del motor común que pinta dentro de la suya.
// Con `otro` en vez de `zona`, la escena no va en el motor común: trae el suyo y su propio lienzo (otros.js).
import { cascada } from '../../dragon/motor/cascada.js';
import { japon, pozaDeAlex } from '../../dragon/zonas/japon/index.js';
import { cubos, momentoCubos } from '../../dragon/zonas/cubos/index.js';
import { momento } from '../../dragon/zonas/cubos/momentos-guion.js';
import { mati } from '../mati/zona.js';
import { CALIENTA } from '../mati/acto.js';
import { creaArenita, CORTE } from '../../../pruebas/desierto/arenita-zona.js';
import { ojo } from '../ojo/vivo/zona.js';
import { arena } from './arena.js';
import { CUBOS } from './tramos.js';
import { aparte, cutre, grupo } from './otros.js';

const DATOS = '/media/convocados/cubos/';      // el mundo de cubos no va al repo: si falta, ese trozo sale en negro
const desierto = () => { const { zona, camara, ANTES } = creaArenita(); let u = 0; return { ...zona, cam(t) { const corte = (u - ANTES < CORTE) !== (t - ANTES < CORTE); u = t; return { ...camara(t - ANTES), corte }; } }; };
const dice = (quien) => {      // la cámara de cada uno: toma avisa de los cortes; y un vistazo a escondidas a cada plano
  const { planos, camara } = momento(quien), cortes = planos.filter((p) => p.corta), toma = (t) => cortes.findLast((p) => t >= p.desde - 0.05)?.nombre;
  return { zona: { ...momentoCubos(DATOS, quien), cam(t) { const [pos, target, fov] = camara(t); return { pos, target, fov, near: 0.3, far: 3000, toma: quien + toma(t) }; } }, peso: 0.3, calienta: cortes.map((p) => p.desde + 0.1) };
};
export const zonas = () => ({
  grupo: { otro: grupo, antes: true, peso: 0 },
  cutre: { otro: cutre, antes: true, con: 'cascada', peso: 0.1 },
  cascada: { zona: cascada(), peso: 0.2 },
  desierto: { zona: desierto(), peso: 0.4, calienta: [9, 9.5, 21, 25] },
  pueblo: { zona: japon(), peso: 0.1 },
  poza: { zona: pozaDeAlex(), peso: 0.2 },
  ...Object.fromEntries(CUBOS.map((tramo, i) => [`cubos${i}`, { zona: cubos(DATOS, { tramo }), peso: i ? 0.1 : 0.3 }])),
  pol: dice('pol'), joan: dice('joan'), ana: dice('ana'),
  mati: { zona: mati(), peso: 0.1, calienta: CALIENTA },
  alvaro: { otro: aparte('alvaro'), peso: 0.8 },
  lucas: { otro: aparte('lucas'), peso: 0.5 },
  jordi: { otro: aparte('jordi'), peso: 0.4 },
  partida: { ...arena(), peso: 0.5 },
  ojo: { zona: ojo(), peso: 0.2 },
});
