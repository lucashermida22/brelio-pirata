// Lleva las escenas en vivo. Las del motor común se preparan antes de empezar, hasta donde dé la memoria; las de otro motor, en su hilo y con la película en marcha.
// La que ya ha pasado se suelta, un rato después del corte y poco a poco, y en su sitio se prepara la siguiente.
// Mientras una no está lista (o si falla) devuelve null y se ve el vídeo de base: la película no espera nunca.
// Las del motor común comparten lienzo; las de otro motor (otros.js) traen el suyo, que se crea al prepararlas y se tira al soltarlas.
import { TRAMOS, cual } from './tramos.js';
import { pinza } from './util.js';

const luego = (s) => new Promise((r) => setTimeout(r, s * 1000));

const FORMA = { cine: 1 / 2.388, tele: 9 / 16 };

export function director(m, Z, { memoria = 3.2, avisa = () => {}, comun, lienzo } = {}) {
  const rotas = new Set(), estrenadas = new Set(); let i = -1, enMarcha = false, quiero = [], fin = false, corte = true, vivo = false, fresco = false, ensayo = 0, vista = m.zona;
  const nombres = Object.keys(Z), aparte = new Map(), lista = (n) => (Z[n].otro ? !!aparte.get(n)?.e : m.lista(Z[n].zona)); let medida = [1280, 720, 1], enPantalla = null;
  // otro motor: su lienzo y su gráfica, aparte. Si la gráfica se pierde, esa escena sale en vídeo
  async function monta(n) {
    const c = lienzo(), a = { c, e: null }; aparte.set(n, a);
    try { const e = await Z[n].otro(c, { ancho: medida[0], alto: medida[0] * FORMA.tele, dpr: medida[2] }); if (fin) return e.fuera(); a.e = e; a.tam = 0; } catch (x) { c.remove(); aparte.delete(n); throw x; }
  }
  const desmonta = (n) => { const a = aparte.get(n); if (!a) return; aparte.delete(n); a.c.remove(); a.e?.fuera(); };
  const suelta = async (n) => { if (Z[n].otro) desmonta(n); else await m.suelta(Z[n].zona).catch(() => {}); estrenadas.delete(n); };
  // las que hacen falta desde aquí en adelante, hasta llenar la memoria
  function planea(desde) {
    const L = [], vienen = [...new Set(TRAMOS.slice(desde).map((T) => T.zona))].filter((n) => n && !rotas.has(n)); let peso = 0;
    for (const otro of [false, true]) for (const n of vienen) { if (!!Z[n].otro !== otro || (otro && !enMarcha)) continue; if (L.length && peso + Z[n].peso > memoria) break; peso += Z[n].peso; L.push(n); }
    quiero = L; trabajo();
  }
  let faena = null; const trabajo = () => (faena ??= prepara().finally(() => { faena = null; }));
  async function prepara() {
    while (!fin) {
      for (const n of nombres) if (!quiero.includes(n) && lista(n) && (Z[n].otro ? n !== enPantalla : Z[n].zona !== vista)) { if (enMarcha) { await luego(1.5); if (fin || quiero.includes(n) || n === enPantalla || Z[n].zona === vista) continue; } await suelta(n); }
      const n = quiero.find((q) => !lista(q) && !rotas.has(q)); if (!n || fin) break;
      const t0 = performance.now();
      try { await (Z[n].otro ? monta(n) : m.prepara(Z[n].zona)); avisa(`${n}: ${((performance.now() - t0) / 1000).toFixed(1)} s`); } catch (e) { if (!fin) { rotas.add(n); console.warn(`[convocados] «${n}» sale en vídeo: ${e.message}`); } }
    }
  }
  const entra = (n) => { if (m.zona !== Z[n].zona) { m.entra(Z[n].zona); vista = Z[n].zona; corte = true; } };
  // cuando el motor común no está en pantalla, pinta a escondidas la escena suya que viene después, para que su primer fotograma no se atasque
  function estrena(j) {
    const n = TRAMOS.slice(j).find((q) => q.zona && !Z[q.zona].otro)?.zona; if (!n || !lista(n) || estrenadas.has(n)) return;
    entra(n); const L = Z[n].calienta || [TRAMOS.find((q) => q.zona === n).s?.(0) ?? 0], s = L[ensayo], c = Z[n].zona.cam?.(s) ?? m.cam(s);
    if (m.cuadro(s, 1 / 60, { ...c, corte: true }) && ++ensayo >= L.length) { ensayo = 0; estrenadas.add(n); }
  }
  const ajusta = (a) => { const k = medida.join(); if (a.tam !== k) { a.tam = k; a.e.tam(...medida); } };
  // la de otro motor pinta en su hilo y llega un fotograma tarde: un poco antes del corte se le pide el primero, para que ya esté puesto
  function espia(S) { const a = aparte.get(S.zona); if (!a?.e || a.visto === i) return; a.visto = i; try { ajusta(a); a.e.pinta(S.s ? S.s(0) : 0, 1 / 60); } catch { /* se verá al entrar */ } }
  return {
    rotas, get listas() { return nombres.filter(lista); },
    /** Si el lienzo que ha dado cuadro() se acaba de pintar: el de WebGPU solo se puede copiar entonces. */
    get fresco() { return fresco; },
    /** Prepara lo que quepa desde t y pinta a escondidas unos segundos de cada escena, para que luego ninguna dé un tirón. cuenta(hechas, todas) */
    async prepara(t, cuenta = () => {}) {
      planea(cual(t)); const suyas = () => quiero.filter((n) => lista(n) || rotas.has(n)).length, avance = setInterval(() => cuenta(suyas() * 0.9, quiero.length), 200);
      try {
        await trabajo(); let hechas = 0;
        for (const n of quiero) {
          if (fin) return; cuenta(quiero.length * 0.9 + 0.1 * hechas++, quiero.length); if (Z[n].otro || !lista(n)) continue; entra(n);
          const L = [...(Z[n].calienta || []), ...TRAMOS.filter((q) => q.zona === n).flatMap((q) => [0, 0.5, 0.97].map((k) => { const x = k * (q.a - q.de); return q.s ? q.s(x) : x; }))];
          for (const s of L) { m.cuadro(s, 1 / 60, { ...(Z[n].zona.cam?.(s) ?? m.cam(s)), corte: true }); await m.espera(); if (fin) return; }
          estrenadas.add(n);
        }
        const T = TRAMOS.slice(cual(t)).find((q) => q.zona && lista(q.zona) && !Z[q.zona].otro); if (T) entra(T.zona);
        cuenta(1, 1);
      } finally { clearInterval(avance); enMarcha = true; planea(cual(t)); }
    },
    /** Pinta el segundo t. forma: alto entre ancho del lienzo. Devuelve el lienzo que toca ver, o null si toca el vídeo. */
    cuadro(t, dt, salta, forma) {
      const j = cual(t), T = TRAMOS[j]; fresco = false; if (j !== i || salta) { corte = true; ensayo = 0; if (j !== i) { i = j; vivo = false; planea(j); } }
      const S = TRAMOS[j + 1]; if (S && S.zona !== T.zona && S.de - t < 0.8) espia(S);
      if (!T.zona) {      // hay vídeo: es el momento de estrenar a escondidas la que viene, para que el primer fotograma no se atasque
        enPantalla = null; estrena(j); return null;
      }
      enPantalla = T.zona; if (!lista(T.zona)) return null; const x = t - T.de, s = T.s ? T.s(x) : x;
      if (Z[T.zona].otro) {
        const a = aparte.get(T.zona);
        try { ajusta(a); a.e.pinta(s, Math.max(dt, 1e-3)); } catch (e) { rotas.add(T.zona); console.warn(`[convocados] «${T.zona}» se ha parado: ${e.message}`); desmonta(T.zona); return null; }
        estrena(j + 1); fresco = true; return a.c;
      }
      entra(T.zona); estrenadas.add(T.zona); const de = Z[T.zona].zona.cam?.(s) ?? m.cam(s), c = T.cam ? T.cam(x, de) : de;
      const fov = 2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * pinza(forma / FORMA[T.alto], 0.5, 2)) * 180 / Math.PI;
      // si la gráfica aún va con lo anterior no pinta: se queda lo último que hubiera, y el corte se da en el siguiente
      if (m.cuadro(s, Math.max(dt, 1e-3), { ...c, fov, corte: corte || c.corte, velo: T.velo?.(x) })) { corte = false; vivo = fresco = true; }
      return vivo ? comun : null;
    },
    tam(...a) { medida = a; m.tam(...a); },
    fuera() { fin = true; for (const n of [...aparte.keys()]) desmonta(n); m.fuera(); },
  };
}
