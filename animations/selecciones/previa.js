// Montar por adelantado, con la portada en pantalla: la película entera y, detrás, las escenas secretas que más papeletas tienen de salir. Al lanzarla no queda nada que esperar.
// La portada manda: se trabaja a trozos cortos y solo cuando nadie está tocando nada (`espera`, de app/versus/previa.js). Se monta con el lienzo pequeño, que así ocupa poco, y crece al lanzarla.
//   const P = prepara(ctx, { espera, cuantas })   ctx: lo que hay antes de lanzar (equipos, url, kit, fx) · espera(largo): promesa que se cumple cuando se puede seguir · cuantas: escenas secretas
//   P.lista (la película ya está) · P.fin (promesa: ya está todo) · await P.play(ctx de verdad) · P.tira()
import { ls } from '../../app/util.js';
import { monta, montaEscena, play } from './play.js';
import { SECRETOS } from './secretos/index.js';

const CLAVE = 'selecciones-escenas', DE_SERIE = ['sagrada', 'galletas'];
const ultimas = () => { const L = ls.json(CLAVE, []); return [...new Set([...(Array.isArray(L) ? L : []), ...DE_SERIE])].map((id) => SECRETOS.find((d) => d.id === id && d.previa)).filter(Boolean); };
export function recuerda(id) { const L = ls.json(CLAVE, []); ls.setJson(CLAVE, [id, ...(Array.isArray(L) ? L : []).filter((x) => x !== id)].slice(0, 4)); }

export function prepara(antes, { espera, cuantas = 0 }) {
  const capa = document.createElement('div'); capa.className = 'sel-previa'; capa.setAttribute('aria-hidden', 'true'); capa.inert = true; document.body.append(capa);
  let real = null, tirada = false, prisa = false, motor = null, P = null, fallo = null, alLanzar; const cierres = [], entradas = [], parados = new Set();
  // el ctx que ven la película y las escenas es siempre este: antes de lanzar contesta por su cuenta, y después pasa los recados al de verdad
  const ctx = {
    ...antes, fx: capa, stage: capa, isOpen: () => !tirada && (!real || real.isOpen()), later: (f, ms) => (real ? real.later(f, ms) : setTimeout(f, ms)),
    onClose: (f) => { if (real) real.onClose(f); else cierres.push(f); }, alEntrar: (f) => { if (real) f(); else entradas.push(f); },
  };
  // Con la portada, cada trozo espera a que se pueda. Lanzada antes de tiempo, la película se acaba a toda prisa, y la escena a medias se queda quieta para no dar tirones hasta que se teclee algo.
  // `obra`: montar algo (bloquea un rato), frente a estrenarlo en la tarjeta, que va por migajas y no molesta. Si se tira, no se contesta nunca: quien esperaba se va con ella
  // Van en fila: si varias piezas se montan a la vez, cada una sale en su propio hueco y no todas seguidas en el mismo
  let fila = Promise.resolve(); const turno = async (obra = true) => {
    if (!real && !tirada) await (fila = fila.then(() => (real || tirada ? 0 : Promise.race([espera(obra), lanzada]))));
    if (tirada) return new Promise(() => {}); if (real && obra && P?.haciendo.size && !prisa) return new Promise((r) => parados.add(r));
  }, lanzada = new Promise((r) => { alLanzar = r; });
  const pelicula = (async () => { P = await monta(ctx, { turno, size: [640, 360, 1], alMotor: (E) => { motor = E; E.canvas.addEventListener('webglcontextlost', () => { if (!real && !tirada) mano.alFallar?.(); }); } }); if (!P || tirada) return; if (!real) { await Promise.race([P.M.ensaya(() => !real && !tirada), lanzada]); mano.lista = !tirada && !real; } })().catch((e) => { fallo = e; if (!tirada) console.warn('[selecciones] por adelantado', e); });
  const fin = pelicula.then(async () => {
    if (!P || fallo) return; P.corre = () => { prisa = true; for (const r of parados) r(); parados.clear(); };      // han tecleado algo: ya no se queda nada quieto, que la escena que entra también puede montar cosas por el camino
    for (const d of ultimas().slice(0, cuantas)) { if (tirada || real) return; const t0 = performance.now(); try { await montaEscena(ctx, P, d); console.debug(`[selecciones] por adelantado, ${d.id}: ${Math.round(performance.now() - t0)} ms`); if (d.musica) await P.au.trae(d.musica); } catch (e) { if (!tirada) console.warn('[selecciones] por adelantado: ' + d.id, e); } }
  });
  const mano = {
    lista: false, fin,
    async play(c) {
      real = c; if (motor) motor.poco = false; P?.au.start(); alLanzar();
      if (!mano.lista) await pelicula; if (!c.isOpen()) return mano.tira(); if (!P || fallo) { if (fallo) console.warn('[selecciones] por adelantado', fallo); capa.remove(); return play(c); }
      const { E } = P.M; P.au.start(); capa.classList.add('puesta'); capa.inert = false; capa.removeAttribute('aria-hidden'); c.fx.append(capa); for (const f of cierres.splice(0)) c.onClose(f); for (const f of entradas.splice(0)) f();
      E.resize(); c.onClose(() => { tirada = true; parados.clear(); capa.remove(); }); return play(c, P);
    },
    tira() { if (tirada) return; tirada = true; parados.clear(); if (P) P.tira(); else motor?.dispose(); capa.remove(); for (const f of cierres.splice(0)) f(); },
  };
  return mano;
}
