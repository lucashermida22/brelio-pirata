// Himnos de broma, uno por selección: tres versos propios (nada de las letras de verdad) y una nota al pie.
// '·' separa sílabas y el espacio, palabras. Una sílaba con la vocal triplicada («LOOO») dura el doble.
export const HIMNOS = {
  es: { versos: ['LO LO LO LO', 'LO LO LO LO', 'LO LO LO LOOO'], nota: 'Letra: en trámite' },
  ar: { versos: ['Che, me cru·jió la ro·di·lla,', 'pe·ro el a·sa·do no es·pe·ra.', '¡Fi·sio, ve·ní, que no lle·go!'], nota: 'Percusión: mi menisco' },
  br: { versos: ['Meu jo·e·lho, meu a·mor,', 'a·guan·ta has·ta el des·can·so,', 'que lue·go hay chur·ras·co.'], nota: 'Arreglos: el fisio' },
  fr: { versos: ['Oh là là, mon pau·vre ge·nou,', 'ha he·cho crac co·mo un crois·sant.', '¡Trai·gan hie·lo y man·te·qui·lla!'], nota: 'Coro: la cola del ambulatorio' },
  pt: { versos: ['Ai, ai, ai, o meu me·nis·co', 'se fue a Lis·bo·a sin mí.', '¡O·bri·ga·do por na·da!'], nota: 'Voz solista: el portero suplente' },
  en: { versos: ['Oh, my knee! Oh, my back!', 'A las cin·co hay té con hie·lo:', 'té pa·ra mí, hie·lo al to·bi·llo.'], nota: 'Grabado en el pub, segunda ronda' },
  de: { versos: ['Mein Knie, mein Knie: ka·putt.', 'Lle·gó pun·tual la le·sión,', 'mi·nu·to u·no, se·gun·do tres.'], nota: 'Cronometrado por el fisio' },
  it: { versos: ['Mam·ma mi·a, la ca·vi·glia', 'cru·jió al den·te en el sa·que.', 'Pi·do cam·bio y car·bo·na·ra.'], nota: 'Coro: la sala de espera' },
  nl: { versos: ['Vi·ne en bi·ci al par·ti·do', 'y ya lle·gué re·ven·ta·do.', '¡Lek·ker! Cer·ve·za y al ban·co.'], nota: 'Timbre de bici: el utillero' },
  hr: { versos: ['Aj·me, aj·me, mo·je ko·lje·no:', 'cua·dri·tos en la ca·mi·se·ta', 'y pun·tos en la ro·di·lla.'], nota: 'Puntos de sutura: once' },
  uy: { versos: ['Con el ma·te en u·na ma·no', 'y la ro·di·lla en la o·tra,', 'ba·jé a mar·car, bo, y no su·bí.'], nota: 'Termo: el capitán' },
  mx: { versos: ['¡Ó·ra·le, que no me do·bla!', 'Dos ta·cos y sal·go de on·ce,', 'tres ta·cos y ya no sal·go.'], nota: 'Salsa: de la que pica' },
  jp: { versos: ['¡I·tai, i·tai, la ro·di·lla!', 'Me a·ga·ché a a·tar·me la bo·ta', 'y a·hí si·go des·de a·bril.'], nota: 'Sigue agachado, gracias' },
  ma: { versos: ['Sa·fi, sa·fi, ya no co·rro:', 'que co·rra, si quie·re, el ba·lón.', 'Yo voy sir·vien·do el té.'], nota: 'Segunda tetera, por favor' },
  co: { versos: ['Par·ce, me so·nó la ca·de·ra', 'y to·do el es·ta·dio bai·ló.', '¡Qué cum·bia de le·sión!'], nota: 'Baile: todo el banquillo' },
  sc: { versos: ['Och, my knee, my bon·nie knee,', 'con kilt se me ve la ven·da,', 'pe·ro la gai·ta ta·pa el crac.'], nota: 'Gaita: afinada, dicen' },
  no: { versos: ['Uff da, uff da, mi ro·di·lla.', 'No me pon·gáis más hie·lo,', 'que ya lo trai·go pues·to.'], nota: 'Vestuario: doce bajo cero' },
  pl: { versos: ['O·je·ju, mo·je ko·la·no.', 'Ca·len·té co·mien·do pie·ro·gi', 'y en·tré al cam·po ro·dan·do.'], nota: 'Hinchada: mucha. De comer' },
};
const SIN_PAIS = { versos: ['La la la, no me la sé,', 'pe·ro mue·vo bien la bo·ca', 'y me to·co la ro·di·lla.'], nota: 'Letra: se admiten propuestas' };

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
