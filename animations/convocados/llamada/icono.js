// El dragón es la llamada: su icono (icono.svg) y cómo tiembla mientras suena. Quién llama a quién y cuándo, en `llamadas` de ../guion.json.
import SVG from './icono.svg?raw';

const [DRAGON, HUECOS] = [...SVG.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
/** El dibujo, para meterlo en la página. Colores: --fondo y --dragon */
export const ICONO = SVG.replace(/<!--.*?-->/gs, '');
/** Lo pinta en un lienzo, con el centro en x, y */
export function pintaIcono(c, x, y, radio, fondo = '#ffc75f', dragon = '#1b1410') {
  c.save(); c.translate(x, y); c.scale(radio / 48, radio / 48); c.fillStyle = fondo; c.beginPath(); c.arc(0, 0, 48, 0, 7); c.fill(); c.translate(-50, -50); c.fillStyle = dragon; c.fill(new Path2D(DRAGON)); c.fillStyle = fondo; c.fill(new Path2D(HUECOS)); c.beginPath(); c.arc(83, 41, 1.7, 0, 7); c.fill(); c.restore();
}
/** Como un móvil que vibra: dos tirones y un descanso. t: segundos desde que empieza a sonar. De -1 a 1 */
export function tiembla(t) { const k = t % 1.5, u = k < 0.4 ? k / 0.4 : k > 0.55 && k < 0.95 ? (k - 0.55) / 0.4 : 0; return t < 0 ? 0 : Math.sin(u * Math.PI) * Math.sin(t * 62); }
