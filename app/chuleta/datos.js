// Las cartas de la chuleta, montadas con el registro de atajos (app/atajos.js). Aquí no se escribe ninguna palabra: se añaden allí.
import { ATAJOS, CARTAS as MAZO, FONDO } from '../atajos.js';
const visible = (a) => !a.secreta && !a.igual && !a.prefijo;
const linea = (a) => ({ k: [a.palabra, ...ATAJOS.filter((b) => b.anim === a.anim && b.igual === a.palabra).map((b) => b.palabra)], que: a.que, espera: a.espera, ...(a.jugador ? { libre: true } : { anim: a.anim }) });
// las palabras sin frase van juntas en una línea; el resto, una por línea
function lista(L) {
  const sueltas = L.filter((a) => !a.que), R = L.filter((a) => a.que).map(linea);
  if (sueltas.length) R.unshift({ varias: sueltas.map((a) => a.palabra), anim: sueltas[0].anim, espera: Math.max(...sueltas.map((a) => a.espera || .6)) });
  return R;
}
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
/** nombre(anim) → cómo se llama la animación en el selector */
export const cartas = (nombre) => MAZO.map((c, i) => {
  const L = ATAJOS.filter((a) => visible(a) && (a.carta || 'demas') === c.id), anims = [...new Set(L.map((a) => a.anim))];
  return { ...c, num: ROMANOS[i], lista: c.id === 'demas' ? anims.flatMap((id) => [{ sub: nombre(id).split(' · ')[0] }, ...lista(L.filter((a) => a.anim === id))]) : lista(L) };
});
const S = ATAJOS.filter((a) => a.secreta);
export const SORPRESAS = { palabras: S.length, fondo: FONDO.length };
// lo que se gana con la revancha
export const SECRETAS = [
  { num: '★', titulo: 'Las secretas', donde: 'Noche de Selecciones', tono: 'noche', lista: [...new Set(S.map((a) => a.anim))].flatMap((id) => lista(S.filter((a) => a.anim === id))) },
  { num: '?', titulo: 'Las de fondo', donde: 'Salen solas, detrás de los himnos y en la final', tono: 'noche', lista: FONDO.map((que) => ({ nota: que })) },
];
