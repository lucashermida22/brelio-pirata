// El minijuego de Brinco: junta partida, mando, cámara, tramos, modelo y sonido. Contrato en CONTRATO.md.
//   const b = await creaBrincoJuego({ canvas, avisa, oye, alSalir });   b.fuera()
//   manual: true  no arranca el bucle: se lleva con b.pasa(teclas, n) y b.pinta(), para fotos y pruebas
import { crea } from '../../motor/webgpu/index.js';
import { compas } from '../../motor/webgpu/compas.js';
import { creaPartida, PASO } from './partida.js';
import { creaMando } from './mando.js';
import { creaCamara } from './camara.js';
import { creaPiezas, conPiezas } from './piezas.js';
import { creaMarcador } from './marcador.js';
import { creaMarca } from './marca.js';

// Cada hilo deja su carpeta; el tramo que aún no está se salta.
const TRAMOS = import.meta.glob(['./prado/{forma,zona}.js', './tunel/{forma,zona}.js', './torre/{forma,zona}.js', './nether/{forma,zona}.js', './casa/{forma,zona}.js']), OTROS = import.meta.glob(['./brinco/index.js', './sonido/index.js']);
const ORDEN = ['prado', 'tunel', 'torre', 'nether', 'casa'], TAPADO = 0.35 /* lo que sigue el color puesto con el tramo nuevo ya pintándose debajo: lo que tarde la gráfica en cogerlo no se ve */, TUNEL = 0.75, CUBOS = new Set(['torre', 'nether', 'casa']), FUNDE = 0.45;
// En el túnel a Brinco lo alumbra la nebulosa, con un reflejo rosa de la pista
const ALLI = `fn ambienteB(p: vec3f, N: vec3f) -> vec3f { return cielo(N, 6.) * .9 + vec3f(.34, .30, .42) + vec3f(.55, .22, .40) * sat(-N.y * .6 + .3) + vec3f(.5, .8, 1.) * .8 * pow(1. - abs(dot(N, M.f.xyz)), 3.); }\n`;

const GOLPE = { choca: 0.8, tortazo: 1, rompe: 0.5, derrape: 0.3 };      // cuánto sacude la cámara cada cosa
export async function creaBrincoJuego({ canvas, avisa = () => {}, oye, alSalir = () => {}, manual = false, ajustes = {}, escala = 0, senal, provisional = false, desde = 'prado', calma = true, ritmo = 0.4 } = {}) {      // calma: de paseo; false, la carrera. ritmo: a qué velocidad pasa el tiempo en el paseo (la música no cambia)
  const oidos = new Set(oye ? [oye] : []), hay = ORDEN.filter((t) => TRAMOS[`./${t}/zona.js`] && TRAMOS[`./${t}/forma.js`]), corta = new AbortController(); senal?.addEventListener('abort', () => corta.abort(), { once: true });
  const modelo = await (!provisional && OTROS['./brinco/index.js'] ? OTROS['./brinco/index.js']() : import('./provisional.js'));
  const ajusta = () => m.tam(canvas.clientWidth, canvas.clientHeight, Math.min(2, devicePixelRatio || 1));
  const citas = new Set(), espera = (s) => new Promise((r) => { citas.add({ s, r }); });      // segundos pintados, no de pared: si va lento, no se come nada
  let partida, camara, tramo, m, vivo = true, reloj = 0, resto = 0, ultimo = 0, funde = { k: 1, a: 0, color: [0, 0, 0] }, cambiando = false, posAnt = null, giroAnt = 0, corte = true, pide = 0, sonido = null, despeja = null, final = null;
  const juego = { ve: null, oye(fn) { oidos.add(fn); return () => oidos.delete(fn); }, cogida: (i) => partida.cogida[i], gastada: (i) => partida.gastada[i] };
  const marca = creaMarca(), marcador = manual || !canvas.parentElement ? null : creaMarcador(canvas.parentElement, { alPausar: () => pausa(), alModo: () => otroModo() }); let repite = null; if (marcador) oidos.add(marcador.oye);
  // cada zona recibe el juego con el Brinco que le toca, porque se prepara mientras aún se juega la anterior
  const para = (t) => Object.assign(Object.create(juego), { async brinco(k, mas) {
    const { forma } = await trae(t), b = await modelo.creaBrinco(k, juego, { aspecto: CUBOS.has(t) ? 'cubos' : 'lana', ambiente: t === 'tunel' ? ALLI : undefined, ...mas });
    return forma.curva ? conPiezas(b, await creaPiezas(k, juego, forma)) : b;
  } });
  const dice = (ev) => { if (ev.que === 'cae' || ev.que === 'gigante') camara?.golpe(ev.fuerza * (ev.que === 'gigante' ? 2 : 1)); else if (GOLPE[ev.que] && !(ev.nivel < 2)) camara?.golpe(GOLPE[ev.que]); if (ev.que === 'puerta') sigue().catch((e) => avisa(e.message)); if (ev.que === 'estilo' && !partida.forma.estilo) m?.estilo({ ...ev.cambio }); for (const f of oidos) f(ev); };
  const mira = () => { juego.ve = { ...partida.estado(resto / PASO) }; juego.ve.posAnt = posAnt || [...juego.ve.pos]; juego.ve.giroAnt = posAnt ? giroAnt : juego.ve.giro; juego.ve.fantasma = calma ? null : marca.fantasma(tramo, juego.ve.s); };
  let calienta = false; const hechos = new Map(), trae = (t) => { if (!hechos.has(t)) { const p = Promise.all([TRAMOS[`./${t}/forma.js`](), TRAMOS[`./${t}/zona.js`]()]).then(([f, z]) => ({ forma: f.forma, creaDespeja: f.creaDespeja, zona: z.zona(para(t), new URL(`./${t}/`, import.meta.url).href) })); hechos.set(t, p); p.catch(() => hechos.delete(t)); } return hechos.get(t); };
  async function abre(t, con) {
    const { forma, zona, creaDespeja } = await trae(t); if (m) await m.prepara(zona); if (!vivo) return;
    tramo = t; partida = creaPartida(forma, { ...con, calma, avisa: dice }); camara = creaCamara(partida); despeja = creaDespeja?.(); final = null; posAnt = null; corte = true; resto = reloj = 0; mira();
    if (!m) m = await crea({ canvas, zona, avisa, ajustes, escala, senal: corta.signal });
    else if (m.zona !== zona) { m.entra(zona); m.estilo(null); }
    if (!calienta) dice({ que: 'entra', t: 0, tramo: t, corre: !!forma.curva, pos: [...juego.ve.pos], total: partida.e.total, de: partida.e.de });
  }
  // medallas: la suma de cada tramo a buen paso; el oro no sale sin volteretas
  const metas = async () => { const f = await Promise.all(hay.map((t) => trae(t).then((x) => x.forma))), s = f.reduce((a, x) => a + (x.curva ? x.largo / (x.punta || 24) : 15), 0); return { oro: s * 0.62, plata: s * 0.74, bronce: s * 0.88 }; };
  // otra vez desde el prado: con R en cualquier momento, o con ESPACIO al final
  async function otraVez() { if (repite) { const f = repite; repite = null; return f(); } if (cambiando) return; cambiando = true; funde = { ...funde, a: 1, color: [0, 0, 0] }; await espera(FUNDE); if (!vivo) return; marca.empieza(); await abre(hay[0]); funde.a = 0; cambiando = false; }
  async function sigue() {
    if (cambiando) return; cambiando = true; const i = hay.indexOf(tramo), otra = hay[i + 1], { madejas, reloj: van, total, de } = partida.e, dif = calma ? null : marca.parcial(tramo, van); if (dif !== null && otra) dice({ que: 'parcial', dif });
    if (!otra) { const x = calma ? { total } : marca.acaba({ reloj: van, total, metas: await metas() }); await espera(partida.forma.final ? 2.4 : 0.6); if (!vivo) return; dice({ que: 'meta', t: van, pos: [...partida.e.pos], ...(calma ? {} : { metas: await metas() }), ...x }); await new Promise((r) => { repite = r; }); marca.empieza(); }
    funde = { ...funde, a: 1, color: !otra ? [0, 0, 0] : tramo === 'prado' ? [1.4, 0.7, 0.2] : tramo === 'tunel' ? [1, 1, 1] : [0.5, 0.12, 0.9] }; await espera(FUNDE * (otra ? 0.9 : 1.1)); if (!vivo) return;
    if (!otra) dice({ que: 'fin', t: van, pos: [...partida.e.pos], total, de });
    await abre(otra || hay[0], otra ? { madejas, de, reloj: van } : undefined); await espera(TAPADO); if (!vivo) return; funde.a = 0; cambiando = false;
  }
  // todo se prepara antes de dar el mando, y cada tramo pinta un fotograma: así no hay tirones jugando, ni al volver a empezar
  if (!hay.includes(desde)) desde = hay[0];
  if (manual) await abre(desde);
  else { calienta = true; for (const t of [...hay.filter((x) => x !== desde), desde]) { avisa(`Tejiendo: ${t === 'tunel' ? 'túnel' : t}`); await abre(t); if (!vivo) break; ajusta(); for (let i = 0; i < 2; i++) { pinta(); await m.espera(); } } calienta = false; marcador?.lista(); if (vivo) { funde.k = 1; posAnt = null; corte = true; dice({ que: 'entra', t: 0, tramo, corre: !!partida.forma.curva, pos: [...juego.ve.pos], total: 0, de: partida.e.de }); } }
  if (!vivo || corta.signal.aborted) { m?.fuera(); return null; }
  sonido = !manual && OTROS['./sonido/index.js'] ? await OTROS['./sonido/index.js']().then((x) => x.creaSonido(juego)).catch((e) => { console.error(e); return null; }) : null;
  const mando = manual ? null : creaMando(canvas, { alPrimero: () => sonido?.arranca(), alSalir, alPausar: () => pausa(), alModo: () => otroModo(), alRepetir: () => (sigueYa(), otraVez()).catch((e) => avisa(e.message)) }); let tecla = false;
  const paso = (teclas) => { if (repite && teclas.salta && !tecla) otraVez(); tecla = teclas.salta; partida.paso(calma && teclas.x ? { ...teclas, x: teclas.x * (camara.signo ?? 1) } : teclas, camara.rumbo); camara.paso(); if (!calma) marca.apunta(partida.e); };
  // lo que cada tramo añade a la cámara: que no la tapen las paredes y, al llegar a la puerta, un encuadre fijo para verla abrirse
  function encuadra(c, dt) {
    const p = juego.ve.pos, q = despeja ? { ...c, pos: despeja([p[0], p[1] + 1.6, p[2]], c.pos, dt) } : c, F = partida.forma.final; if (!F || !partida.acabado) return q;
    final ??= { k: 0, de: q }; final.k = Math.min(1, final.k + dt / 0.9); const k = final.k ** 2 * (3 - 2 * final.k), m = (a, b) => a + (b - a) * k; return { ...q, pos: final.de.pos.map((x, i) => m(x, F.pos[i])), target: final.de.target.map((x, i) => m(x, F.target[i])), fov: m(final.de.fov, F.fov) };
  }
  function pinta(dt = PASO) {
    funde.k += Math.sign(funde.a - funde.k) * Math.min(Math.abs(funde.a - funde.k), dt / FUNDE); mira();
    const vista = camara.vista(juego.ve, resto / PASO, canvas.width / canvas.height), c = { ...encuadra(vista, dt), corte: corte || !!vista.corte, velo: [...funde.color, funde.k * funde.k * (3 - 2 * funde.k)] };
    if (m.zona.id === tramo) partida.forma.estilo?.(m, juego.ve.d);
    if (manual && !partida.acabado) reloj = partida.e.s - dt;      // en las pruebas el reloj es el de la partida
    reloj += dt; if (m.cuadro(reloj, dt, c) === false) { reloj -= dt; return false; }
    for (const x of [...citas]) if ((x.s -= dt) <= 0) { citas.delete(x); x.r(); }
    posAnt = [...juego.ve.pos]; giroAnt = juego.ve.giro; corte = false; marcador?.cuadro(juego.ve); sonido?.cuadro?.(dt, c); return true;
  }
  // Pausa: P, el botón o cambiar de pestaña. La imagen se queda quieta y nítida, la música callada, y al volver cuenta tres
  let parada = 0, cuenta = 0;      // parada: fotogramas que faltan para dejar de pintar, y luego -1
  const sigueYa = () => { if (!parada) return; parada = 0; clearInterval(cuenta); cuenta = 0; ultimo = 0; marcador?.pausa(null); sonido?.pausa?.(false); };
  function pausa(si = !parada || !!cuenta) {
    if (si) { if (parada && !cuenta) return; clearInterval(cuenta); cuenta = 0; parada ||= 24; marcador?.pausa('⏸'); sonido?.pausa?.(true); return; }
    if (!parada || cuenta) return; let n = 3; marcador?.pausa(n); cuenta = setInterval(() => { if (--n) marcador?.pausa(n); else sigueYa(); }, 700);
  }
  // V o el botón: del paseo a la carrera y al revés, desde el principio
  const otroModo = () => { if (cambiando && !repite) return; calma = !calma; marcador?.modo(calma); sigueYa(); otraVez().catch((e) => avisa(e.message)); }, alOcultar = () => { if (document.hidden) pausa(true); }; marcador?.modo(calma);
  const api = { juego, pausa, get calma() { return calma; }, get ritmo() { return ritmo; }, set ritmo(x) { ritmo = x; }, get m() { return m; }, get partida() { return partida; }, get tramo() { return tramo; }, get camara() { return camara; }, pinta, pasa(teclas, n = 1) { for (let i = 0; i < n && !partida.acabado; i++) paso(typeof teclas === 'function' ? teclas(partida, camara) : teclas); }, ajusta,
    fuera() { vivo = false; cancelAnimationFrame(pide); removeEventListener('resize', ajusta); document.removeEventListener('visibilitychange', alOcultar); clearInterval(cuenta); mando?.fuera(); marcador?.fuera(); sonido?.para?.(); corta.abort(); m?.fuera(); } };
  if (manual) return api;
  ajusta(); addEventListener('resize', ajusta); document.addEventListener('visibilitychange', alOcultar); const toca = compas();
  const bucle = (ahora) => {
    if (!vivo) return; pide = requestAnimationFrame(bucle); if (!toca(ahora)) return; const dt = Math.min(0.1, (ahora - (ultimo || ahora)) / 1000); ultimo = ahora;
    if (parada) { if (parada > 0) { pinta(1e-4); if (!--parada) parada = -1; } return; }
    if (!cambiando || repite || partida.acabado) { resto += dt * (calma ? ritmo * (tramo === 'tunel' ? TUNEL : 1) : 1); for (let i = 0; i < 5 && resto >= PASO; i++) { paso(mando.lee()); resto -= PASO; } if (resto >= PASO) resto = 0; }
    pinta(dt || PASO);
  }; pide = requestAnimationFrame(bucle);
  return api;
}
