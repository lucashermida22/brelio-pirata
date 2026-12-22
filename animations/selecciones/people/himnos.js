// Himnos de broma, uno por selección: tres versos propios (nada de las letras de verdad) y una nota al pie.
// '·' separa sílabas y el espacio, palabras. Una sílaba con la vocal triplicada («LOOO») dura el doble.
export const HIMNOS = {
  es: { versos: ['LO LO LO LO', 'LO LO LO LO', 'LO LO LO LOOO'], nota: 'Letra: en trámite' },
  ar: { versos: ['Che, la pe·lo·ta es mí·a', 'y sin a·sa·do no jue·go.', '¡Tra·é car·bón, que ya es·tá!'], nota: 'Percusión: la tapa de la parrilla' },
  br: { versos: ['Meu a·mor, ho·je não trei·no,', 'que hay sam·ba y hay chur·ras·co.', 'Y la pe·lo·ta… já e·ra.'], nota: 'Arreglos: el del pandero' },
  fr: { versos: ['Oh là là, mon pau·vre pain,', 'se lo ha co·mi·do el por·te·ro.', '¡Trai·gan que·so y man·te·qui·lla!'], nota: 'Coro: la cola de la panadería' },
  pt: { versos: ['Ai, ai, ai, meu ba·ca·lhau,', 'se que·dó en el ves·tua·rio.', '¡O·bri·ga·do por na·da!'], nota: 'Voz solista: el portero suplente' },
  en: { versos: ['Oh, my tea! Oh, my toast!', 'Se me en·frí·an en la ban·da', 'y e·so sí que es u·na fal·ta.'], nota: 'Grabado en el pub, segunda ronda' },
  de: { versos: ['Mei·ne Wurst, mein Bier: ka·putt.', 'Lle·gó pun·tual el des·cui·do,', 'mi·nu·to u·no, se·gun·do tres.'], nota: 'Cronometrado dos veces' },
  it: { versos: ['Mam·ma mi·a, che pas·tic·cio:', 'sa·qué la fal·ta al den·te.', 'Pi·do cam·bio y car·bo·na·ra.'], nota: 'Coro: la nonna y sus primas' },
  nl: { versos: ['Vi·ne en bi·ci al par·ti·do', 'y ya lle·gué re·ven·ta·do.', '¡Lek·ker! Cer·ve·za y al ban·co.'], nota: 'Timbre de bici: el utillero' },
  hr: { versos: ['Aj·me, aj·me, mo·ja lop·ta:', 'cua·dri·tos en la ca·mi·se·ta', 'y ja·que ma·te en la ba·rra.'], nota: 'Tablas: ni hablar' },
  uy: { versos: ['Con el ma·te en u·na ma·no', 'y el ter·mo de·ba·jo del bra·zo,', 'ba·jé a mar·car, bo, y no su·bí.'], nota: 'Termo: el capitán' },
  mx: { versos: ['¡Ó·ra·le, que yo sí jue·go!', 'Dos ta·cos y sal·go de on·ce,', 'tres ta·cos y ya no sal·go.'], nota: 'Salsa: de la que pica' },
  jp: { versos: ['¡Chot·to mat·te, por fa·vor!', 'Me a·ga·ché a a·tar·me la bo·ta', 'y a·hí si·go des·de a·bril.'], nota: 'Sigue agachado, gracias' },
  ma: { versos: ['Sa·fi, sa·fi, ya no co·rro:', 'que co·rra, si quie·re, el ba·lón.', 'Yo voy sir·vien·do el té.'], nota: 'Segunda tetera, por favor' },
  co: { versos: ['Par·ce, me so·nó la cum·bia', 'y to·do el es·ta·dio bai·ló.', '¡Qué gol ni qué o·cho cuar·tos!'], nota: 'Baile: todo el banquillo' },
  sc: { versos: ['Och, my kilt, my bon·nie kilt,', 'se le·van·ta con el vien·to', 'y la gra·da pi·de el VAR.'], nota: 'Gaita: afinada, dicen' },
  no: { versos: ['Uff da, uff da, ¡qué ca·lor!', 'Es·ta·mos a ba·jo ce·ro', 'y he ve·ni·do en man·ga cor·ta.'], nota: 'Vestuario: con la ventana abierta' },
  pl: { versos: ['O·je·ju, pro·szę, u·no más.', 'Ca·len·té co·mien·do pie·ro·gi', 'y en·tré al cam·po ro·dan·do.'], nota: 'Hinchada: mucha. De comer' },
};
const SIN_PAIS = { versos: ['La la la, no me la sé,', 'pe·ro mue·vo bien la bo·ca', 'y me pon·go muy so·lem·ne.'], nota: 'Letra: se admiten propuestas' };

// Himno de un país (objeto o id), ya partido: { versos: [[{ s, pega }]], nota }. pega = va unida a la sílaba anterior
export function himnoDe(pais) {
  const h = HIMNOS[pais?.id ?? pais] || SIN_PAIS;
  return { nota: h.nota, versos: h.versos.map((v) => v.split(' ').flatMap((p) => p.split('·').map((s, i) => ({ s, pega: i > 0 })))) };
}

// Reparto en el tiempo: [{ verso, silaba, s, t0, t1 }] en segundos desde que sale el rótulo (sirve también para mover las bocas)
export function compas(himno, dur = 10) {
  const ini = Math.min(1, dur * 0.1), fin = Math.min(0.6, dur * 0.06), peso = (s) => (/(\p{L})\1\1/u.test(s) ? 2 : 1), n = himno.versos.flat().reduce((a, x) => a + peso(x.s), 0) + (himno.versos.length - 1) * 1.5, golpe = (dur - ini - fin) / n, out = [];
  let t = ini; himno.versos.forEach((v, verso) => { v.forEach((x, silaba) => { const d = golpe * peso(x.s); out.push({ verso, silaba, s: x.s, t0: t, t1: t + d }); t += d; }); t += golpe * 1.5; });
  return out;
}
