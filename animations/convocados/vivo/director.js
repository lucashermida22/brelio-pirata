// Lleva las escenas en vivo. Las del motor común se preparan antes de empezar, hasta donde dé la memoria; las de otro motor, en su hilo y con la película en marcha.
// La que ya ha pasado se suelta, un rato después del corte y poco a poco, y en su sitio se prepara la siguiente.
// Mientras una no está lista (o si falla) devuelve null y se ve negro: la película no espera nunca.
// Alrededor de un corte con `cambio` (cambios/index.js) pinta las dos escenas a la vez: la que se ve la devuelve cuadro() y la otra queda en `otra`.
// Las del motor común comparten dos lienzos, uno por puesto; las de otro motor (otros.js) traen el suyo, que se crea al prepararlas y se tira al soltarlas.
import { TRAMOS, cual } from './tramos.js';
import { cambioEn, dura } from './cambios/index.js';
import { pinza } from './util.js';

const luego = (s) => new Promise((r) => setTimeout(r, s * 1000));

const FORMA = { cine: 1 / 2.388, tele: 9 / 16 };

export function director(m, Z, { memoria = 1.4, avisa = () => {}, comunes, lienzo } = {}) {
  const nombreDe = (z) => Object.keys(Z).find((n) => Z[n].zona === z), rotas = new Set(), estrenadas = new Set(); let i = -1, enMarcha = false, quiero = [], fin = false, fresco = false, ensayo = 0, otra = null, hace = '';
  const asiento = [nombreDe(m.zona), null], cortes = [true, true], vivos = [false, false]; // qué escena tiene cada puesto del motor común
  const nombres = Object.keys(Z), aparte = new Map(), lista = (n) => (Z[n].otro ? !!aparte.get(n)?.e : m.lista(Z[n].zona)); let medida = [1280, 720, 1], enPantalla = [];
  const ocupada = (n) => enPantalla.some((q) => q === n || Z[q].con === n) || (!Z[n].otro && m.zona === Z[n].zona);
  // otro motor: su lienzo y su gráfica, aparte. Si la gráfica se pierde, esa escena sale en vídeo
  async function monta(n) {
    const c = lienzo(), a = { c, e: null }; aparte.set(n, a);
    try { const e = await Z[n].otro(c, { ancho: medida[0], alto: medida[0] * FORMA.tele, dpr: medida[2], presta }); if (fin) return e.fuera(); a.e = e; a.tam = 0; } catch (x) { c.remove(); aparte.delete(n); throw x; }
  }
  // la escena que lleva dentro una zona del motor común (el juego cutre, la cascada) la pinta siempre en el segundo puesto, para que su lienzo no cambie
  function presta(n) {
    const z = Z[n].zona; return { lienzo: comunes[1], tam() {}, espera: m.espera, datos: () => m.datos(), fuera() {}, pinta(s, dt, corte) { if (!lista(n)) return false; const de = m.puesto; sienta(n, 1); m.reparte(1); const ya = m.cuadro(s, Math.max(dt, 1e-3), { ...(z.cam?.(s) ?? m.cam(s)), corte: corte || cortes[1] }); if (ya) { cortes[1] = false; vivos[1] = true; estrenadas.add(n); } if (de !== 1) m.en(de, comunes[de]); return ya; } };
  }
  const desmonta = (n) => { const a = aparte.get(n); if (!a) return; aparte.delete(n); a.c.remove(); a.e?.fuera(); };
  const suelta = async (n) => { if (Z[n].otro) desmonta(n); else await m.suelta(Z[n].zona).catch(() => {}); estrenadas.delete(n); };
  // las que hacen falta desde aquí en adelante, hasta llenar la memoria
  function planea(desde) {
    // antes de empezar, solo las del motor común y las que llevan una dentro: las de otro motor se cargan en su hilo sin que se note. Con la película en marcha, por orden de salida
    const L = [], salen = [...new Set(TRAMOS.slice(desde).map((T) => T.zona))].filter((n) => n && !rotas.has(n) && (enMarcha || !Z[n].otro || Z[n].antes)); let peso = 0;
    const va = (n) => { if (L.includes(n)) return true; if (L.length && peso + Z[n].peso > memoria) return false; peso += Z[n].peso; L.push(n); return true; };
    for (const n of salen) if ((Z[n].con && !va(Z[n].con)) || !va(n)) break;
    // Los tres workers de Three arrancan durante los recortes y se conservan hasta su escena.
    if(enMarcha)for(const n of ['alvaro','lucas','jordi'])if(salen.includes(n)&&!L.includes(n))L.push(n);
    quiero = L; trabajo();
  }
  let faena = null; const trabajo = () => (faena ??= prepara().finally(() => { faena = null; }));
  async function prepara() {
    while (!fin) {
      for (const n of nombres) if (!quiero.includes(n) && lista(n) && !ocupada(n)) { if (enMarcha) { await luego(1.5); if (fin || quiero.includes(n) || ocupada(n)) continue; } const k = asiento.indexOf(n); if (k >= 0) asiento[k] = null; hace = `suelta ${n}`; await suelta(n); hace = ''; }
      const n = quiero.find((q) => !lista(q) && !rotas.has(q)); if (!n || fin) break;
      const t0 = performance.now(); hace = `prepara ${n}`;
      try { await (Z[n].otro ? monta(n) : m.prepara(Z[n].zona)); avisa(`${n}: ${((performance.now() - t0) / 1000).toFixed(1)} s`); } catch (e) { if (!fin) { rotas.add(n); console.warn(`[convocados] «${n}» no sale: ${e.message}`); } }
      hace = '';
    }
  }
  // sienta la escena en un puesto (en el suyo, si ya lo tiene) y deja el motor en él
  const sienta = (n, k) => { m.en(k, comunes[k]); if (m.zona === Z[n].zona && asiento[k] === n) return; const ya = asiento.indexOf(n); if (ya >= 0) asiento[ya] = null; m.entra(Z[n].zona); asiento[k] = n; cortes[k] = true; vivos[k] = false; };
  const entra = (n, k = m.puesto) => { const ya = asiento.indexOf(n); if (ya >= 0) k = ya; sienta(n, k); return k; };
  // cuando el motor común no está en pantalla, pinta a escondidas la escena suya que viene después, para que su primer fotograma no se atasque
  function estrena(j) {
    const n = TRAMOS.slice(j).find((q) => q.zona && !Z[q.zona].otro)?.zona; if (!n || !lista(n) || estrenadas.has(n)) return;
    entra(n, enPantalla.some((q) => Z[q].con) ? 0 : m.puesto); const L = Z[n].calienta || [TRAMOS.find((q) => q.zona === n).s(0)], s = L[ensayo], c = Z[n].zona.cam?.(s) ?? m.cam(s);
    if (m.cuadro(s, 1 / 60, { ...c, corte: true }) && ++ensayo >= L.length) { ensayo = 0; estrenadas.add(n); }
  }
  const ajusta = (a) => { const k = medida.join(); if (a.tam !== k) { a.tam = k; a.e.tam(...medida); } };
  // la de otro motor pinta en su hilo y llega un fotograma tarde: un poco antes del corte se le pide el primero, para que ya esté puesto. La que lleva dentro la cascada necesita unos cuantos
  function espia(S) { const a = aparte.get(S.zona); if (!a?.e || (a.visto === i && (!Z[S.zona].con || ++a.van > 8)) || (Z[S.zona].con && asiento[1] && enPantalla.includes(asiento[1]))) return; if (a.visto !== i) { a.visto = i; a.van = 0; } try { ajusta(a); a.e.pinta(S.s(0), 1 / 60); } catch { /* se verá al entrar */ } }
  // un fotograma del tramo T en el segundo t de la película. Vale también un poco antes de que empiece y un poco después de que acabe
  function pinta(T, t, dt, forma, k, mueve, menos) {
    if (!lista(T.zona)) return null; const x = t - T.de, s = T.s(x), paso = Math.max(dt, 1e-3), brinca = Math.abs(s - (T.ult ?? s)) > 0.3; T.ult = s;      // un corte dentro de la misma escena
    if (Z[T.zona].otro) {
      const a = aparte.get(T.zona);
      try { ajusta(a); a.e.pinta(s, paso, mueve?.(x, {})); } catch (e) { rotas.add(T.zona); console.warn(`[convocados] «${T.zona}» se ha parado: ${e.message}`); desmonta(T.zona); return null; }
      return { lienzo: a.c, fresco: true };
    }
    k = entra(T.zona, k); m.reparte(menos ? 0.5 : 1); estrenadas.add(T.zona); let c = Z[T.zona].zona.cam?.(s) ?? m.cam(s); if (mueve) c = mueve(x, c);
    const fov = 2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * pinza(forma / FORMA[T.alto], 0.5, 2)) * 180 / Math.PI;
    // si la gráfica aún va con lo anterior no pinta: se queda lo último que hubiera, y el corte se da en el siguiente
    const ya = m.cuadro(s, paso, { ...c, fov, corte: cortes[k] || brinca || c.corte }); if (ya) { cortes[k] = false; vivos[k] = true; }
    return vivos[k] ? { lienzo: comunes[k], fresco: ya } : null;
  }
  return {
    rotas, get listas() { return nombres.filter(lista); },
    /** La escena que toca en t y aún no está lista, o '' si no hay que esperar a ninguna. */
    falta(t) { const n = TRAMOS[cual(t)].zona; return n && !rotas.has(n) && !lista(n) ? n : ''; },
    /** Lo que se está preparando o soltando ahora, para saber de quién es un tirón. */
    get hace() { return hace; },
    /** Si el lienzo que ha dado cuadro() se acaba de pintar: el de WebGPU solo se puede copiar entonces. */
    get fresco() { return fresco; },
    /** Prepara lo que quepa desde t y pinta a escondidas unos segundos de cada escena, para que luego ninguna dé un tirón. cuenta(hechas, todas) */
    async prepara(t, cuenta = () => {}) {
      planea(cual(t)); const suyas = () => quiero.filter((n) => lista(n) || rotas.has(n)).length, avance = setInterval(() => cuenta(suyas() * 0.9, quiero.length), 200);
      try {
        await trabajo(); let hechas = 0;
        for (const n of quiero) {
          if (fin) return; cuenta(quiero.length * 0.9 + 0.1 * hechas++, quiero.length); if (Z[n].otro || !lista(n)) continue; entra(n);
          const L = [...(Z[n].calienta || []), ...TRAMOS.filter((q) => q.zona === n).flatMap((q) => [0, 0.5, 0.97].map((k) => q.s(k * (q.a - q.de))))];
          for (const s of L) { m.cuadro(s, 1 / 60, { ...(Z[n].zona.cam?.(s) ?? m.cam(s)), corte: true }); await m.espera(); if (fin) return; }
          estrenadas.add(n);
        }
        const T = TRAMOS.slice(cual(t)).find((q) => q.zona && lista(q.zona) && !Z[q.zona].otro); if (T) entra(T.zona);
        cuenta(1, 1);
      } finally { clearInterval(avance); enMarcha = true; planea(cual(t)); }
    },
    /** Pinta el segundo t. forma: alto entre ancho del lienzo. Devuelve el lienzo que toca ver, o null si no hay ninguno. */
    cuadro(t, dt, salta, forma) {
      const j = cual(t); fresco = false; otra = null; if (salta) { cortes.fill(true); ensayo = 0; } if (j !== i) { i = j; ensayo = 0; planea(j); }
      const T = TRAMOS[j], S = TRAMOS[j + 1], C = cambioEn(TRAMOS, j, t), O = C && (C.tras ? C.conA && TRAMOS[C.j - 1] : C.conB && S), cam = (q) => { const f = C && (q === TRAMOS[C.j] ? C.suyo.camaraB : C.suyo.camaraA); return f && ((x, c) => f(C.x, c, C.t) ?? c); }, hora = (q) => { const f = C && (q === TRAMOS[C.j] ? C.suyo.relojB : C.suyo.relojA); return f ? TRAMOS[C.j].de + f(C.t) : t; };
      enPantalla = [T.zona, O?.zona].filter(Boolean);
      if (S?.zona && S.zona !== T.zona && S.de - (dura(S)?.antes || 0) - t < 0.8) espia(S);
      // el puesto que se ve no se toca: la otra va al libre. Y mientras corren dos, la que entra lleva menos puntos
      const mio = T.zona && !Z[T.zona].otro && lista(T.zona) ? asiento.indexOf(T.zona) : -1, libre = mio >= 0 ? 1 - mio : 1 - m.puesto;
      if (O?.zona && O.zona !== T.zona) { const r = pinta(O, hora(O), dt, forma, libre, cam(O), !C.tras); if (r) otra = { ...r, entra: !C.tras }; }
      const r = T.zona ? pinta(T, hora(T), dt, forma, mio >= 0 ? mio : asiento.indexOf(O?.zona) === m.puesto ? 1 - m.puesto : m.puesto, cam(T), !!O && C.tras) : null;
      if (!r || Z[T.zona].otro) { if (!C) estrena(T.zona ? j + 1 : j); }      // no se ve el motor común: es el momento de estrenar a escondidas la que viene
      fresco = !!r?.fresco; return r?.lienzo || null;
    },
    /** Mientras dura un cambio, la escena que no manda: { lienzo, fresco, entra: si es la que viene }. */
    get otra() { return otra; },
    tam(...a) { medida = a; const k = m.puesto; for (const q of [1 - k, k]) { m.en(q, comunes[q]); m.tam(...a); } },
    fuera() { fin = true; for (const n of [...aparte.keys()]) desmonta(n); m.fuera(); },
  };
}
