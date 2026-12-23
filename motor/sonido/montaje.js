// Junta varias escenas con guion, cada una en su mundo, en una sola película con cortes entre ellas.
//   const guion = montaje([{ nombre: 'cascada', en: 0, dur: 12, guion: g1 }, { nombre: 'pueblo', en: 12, dur: 7, guion: g2, adelanto: .3 }], { fuentes, toques });
// Cada guion cuenta su propio tiempo desde 0 y tiene sus propias coordenadas; aquí se recoloca todo. Sus fuentes pasan a llamarse «nombre/fuente» y solo existen cerca de su plano.
//   zona: qué eco lleva el plano; si no se dice, el que se llame como él. Si su donde(t) ya da una zona, manda esa.
//   adelanto: segundos antes del corte en que empiezan a subir sus fuentes planas (el ambiente). Para que haya algo que oír, su toque tiene que empezar en t negativo.
//   cola: en una fuente plana, segundos que sigue sonando después del corte mientras se apaga. Para un golpe que tapa el cambio.
// El segundo argumento es lo que no se corta nunca, como una música de punta a punta: fuentes, toques y donde(t) en el tiempo de la película.
// Las tomas no se renombran, para poder compartirlas entre planos.
export function montaje(planos, comun = {}) {
  const P = [...planos].sort((a, b) => a.en - b.en).map((p, i, L) => { const dur = p.dur ?? p.guion.dur; return { zona: p.nombre, adelanto: 0, ...p, dur, fin: Math.min(p.en + dur, L[i + 1]?.en ?? Infinity) }; });
  const fuentes = { ...comun.fuentes }, toques = [...(comun.toques || [])], cortes = [], planas = [], corre = (f, en) => f && ((t) => f(t - en));
  for (const p of P) {
    const n = (k) => `${p.nombre}/${k}`, g = p.guion; if (p.en > 0) cortes.push(p.en); for (const c of g.cortes || []) if (p.en + c < p.fin) cortes.push(p.en + c);
    for (const [k, o] of Object.entries(g.fuentes)) { fuentes[n(k)] = { ...o, vive: [p.en - p.adelanto, p.fin + (o.plana && o.cola || 0)] }; if (o.plana) planas.push([n(k), k, p, o.cola || 0]); }
    for (const q of g.toques) if (p.en + q.t < p.fin) toques.push({ ...q, t: p.en + q.t, fuente: n(q.fuente), curva: corre(q.curva, p.en), ritmo: corre(q.ritmo, p.en) });
  }
  return {
    dur: P.at(-1).fin, fuentes, toques, cortes: cortes.sort((a, b) => a - b), planos: P,
    donde(t) {
      const p = P.findLast((x) => x.en <= t) || P[0], d = p.guion.donde(t - p.en), s = { ...comun.donde?.(t), camara: d.camara, zona: d.zona || { [p.zona]: 1 } };
      for (const k in d) if (k !== 'camara' && k !== 'zona') s[`${p.nombre}/${k}`] = d[k];
      // lo que no tiene sitio no lo calla el cambio de cámara: hay que decirle cuándo le toca
      for (const [k, corto, x, cola] of planas) { const sube = x === p ? 1 : x.adelanto && t < x.en ? Math.max(0, 1 - (x.en - t) / x.adelanto) : cola && t >= x.fin ? Math.max(0, 1 - (t - x.fin) / cola) : 0; s[k] = { vol: sube * (x === p ? d[corto]?.vol ?? 1 : 1) }; } return s;
    },
  };
}
