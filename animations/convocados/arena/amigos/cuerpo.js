// Dirige una figura por encima de su clip: camina, se agacha, mira y mueve brazos sin rehacer el GLB. Lo usa carga.js como plano.gesto.
//   Todos los giros van en radianes y en los ejes de la figura: X a su izquierda, Y arriba, Z al frente. Las claves son [segundo, …] y se enlazan con suavidad.
const NOMBRES = {      // el mismo hueso en los tres esqueletos: personas, Mati y los de cubos
  pelvis: ['Pelvis', 'Mati Pelvis', 'Cadera'], tronco: ['Spine1', 'Mati Spine1', 'Torso'], cuello: ['Neck', 'Mati Neck'], cabeza: ['Head', 'Mati Head', 'Cabeza'],
  mano_L: ['Hand_L', 'Mati L Hand', 'mano_L'], mano_R: ['Hand_R', 'Mati R Hand', 'mano_R'],
  ...Object.fromEntries(['L', 'R'].flatMap((l) => [['brazo', 'UpperArm', 'Brazo'], ['antebrazo', 'Forearm', 'Antebrazo'], ['muslo', 'Thigh', 'Muslo'], ['pierna', 'Calf', 'Pierna'], ['pie', 'Foot', '-']].map(([n, a, b]) => [`${n}_${l}`, [`${a}_${l}`, `Mati ${l} ${a}`, `${b}_${l}`]]))),
};
const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]], eje = (e, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[e] = Math.sin(a / 2); return q; }, euler = (x, y, z) => por(por(eje(1, y), eje(0, x)), eje(2, z));
export const clave = (K, t, e = 1) => { let i = K.findIndex((c) => c[0] > t); if (i < 0) return K.at(-1)[e] || 0; if (!i) return K[0][e] || 0; const a = K[i - 1], b = K[i], u = (t - a[0]) / (b[0] - a[0]); return (a[e] || 0) + ((b[e] || 0) - (a[e] || 0)) * u * u * (3 - 2 * u); };
const recta = (K, t, e) => { let i = K.findIndex((c) => c[0] > t); if (i < 0) return K.at(-1)[e] || 0; if (!i) return K[0][e] || 0; const a = K[i - 1], b = K[i]; return (a[e] || 0) + ((b[e] || 0) - (a[e] || 0)) * (t - a[0]) / (b[0] - a[0]); };

/** ruta: [[segundo, x, y, z, giro, como]]; como: 'salto' (parábola de la altura que se diga en el hueco siguiente), 'cae' (acelera), 'sube' (sale disparado y se frena arriba), o nada (anda). Da dónde está y cuánto lleva andado. */
export function camino(ruta) {
  const en = (t) => {
    let i = ruta.findIndex((c) => c[0] > t); if (i < 0) i = ruta.length; if (!i) return ruta[0].slice(1, 5); if (i === ruta.length) return ruta.at(-1).slice(1, 5);
    const a = ruta[i - 1], b = ruta[i], u = (t - a[0]) / (b[0] - a[0]), s = b[5] === 'frena' ? 1 - (1 - u) ** 2 : u, k = u * u * (3 - 2 * u), y = b[5] === 'cae' ? a[2] + (b[2] - a[2]) * u * u : b[5] === 'sube' ? b[2] - (b[2] - a[2]) * (1 - u) ** 2 : a[2] + (b[2] - a[2]) * u + (b[5] === 'salto' ? 4 * b[6] * u * (1 - u) : 0);
    return [a[1] + (b[1] - a[1]) * s, y, a[3] + (b[3] - a[3]) * s, a[4] + (b[4] - a[4]) * k];
  };
  const paso = 1 / 60, largo = [0]; for (let t = paso; t < ruta.at(-1)[0] + 1; t += paso) { const a = en(t - paso), b = en(t); let i = ruta.findIndex((c) => c[0] > t); largo.push(largo.at(-1) + (i > 0 && ruta[i][5] ? 0 : Math.hypot(b[0] - a[0], b[2] - a[2]))); }
  const andado = (t) => largo[Math.min(largo.length - 1, Math.max(0, Math.round(t / paso)))], ritmo = (t) => (andado(t + .08) - andado(t - .08)) / .16;
  return { en, andado, ritmo };
}

/** f: { ruta, mira: [[t, giro, inclina, ladea]], agacha: [[t, cuánto]], ladea: [[t, x, y, z]] (todo el cuerpo), huesos: { brazo_L: [[t, x, y, z]] }, zancada (metros por paso doble), flota: su clip no pisa el suelo,
 *  coge: { mano: 'L' | 'R', brazo: [[t, cuánto, x, y, z]], antebrazo: [[t, cuánto, x, y, z]] }: hacia dónde apuntan de verdad, haga lo que haga el clip (x, hacia fuera),
 *  alza: [[t, cuánto levanta la cara]], cabezon: lo que se agranda la cabeza, fijo o [[t, cuánto]] } */
export function cuerpo(f) {
  const via = camino(f.ruta); let N = null;
  const busca = (c) => { N = {}; for (const [n, l] of Object.entries(NOMBRES)) { const i = c.nodos.findIndex((x) => l.includes(x.name)); if (i >= 0) N[n] = i; } };
  return { via, gesto(c, t) {
    if (!N) busca(c); const { loc, padre } = c;
    const mundo = (i) => { let q = [0, 0, 0, 1]; for (; i >= 0; i = padre[i]) q = por(loc[i].rotation, q); return q; };
    const gira = (n, x, y, z) => { const i = N[n]; if (i === undefined || !(x || y || z)) return; const P = mundo(padre[i]); loc[i].rotation = por(por(por(inv(P), euler(x, y, z)), P), loc[i].rotation); };
    // la suela más baja, desde los pies de la figura: agacharse o andar no la despega del suelo
    const gir = (q, [x, y, z]) => por(por(q, [x, y, z, 0]), inv(q)).slice(0, 3), punto = (i, p) => { for (; i >= 0; i = padre[i]) { const l = loc[i]; p = gir(l.rotation, p.map((x, e) => x * l.scale[e])).map((x, e) => x + l.translation[e]); } return p; };
    const suela = () => Math.min(...['L', 'R'].map((l) => (N[`pie_${l}`] === undefined ? punto(N[`pierna_${l}`], [0, -.3, 0]) : punto(N[`pie_${l}`], [0, 0, 0]))[1])), antes = f.flota ? .1 : suela();
    if (f.ladea) gira('pelvis', ...[1, 2, 3].map((e) => clave(f.ladea, t, e)));
    // andar: las piernas siguen a los metros andados, así los pies no patinan
    const v = Math.min(1, via.ritmo(t) / 1.2), z = f.zancada || 1.35, fa = via.andado(t) / z * Math.PI * 2, am = v * (f.abre || .5);
    if (v > .01) for (const [l, d] of [['L', 0], ['R', Math.PI]]) { const s = Math.sin(fa + d), dobla = Math.max(0, Math.cos(fa + d)) * am * 1.5; gira(`muslo_${l}`, -s * am - dobla * .35, 0, 0); gira(`pierna_${l}`, dobla, 0, 0); gira(`pie_${l}`, s * am * .4 - dobla * .3, 0, 0); if (!f.quietos) gira(`brazo_${l}`, s * am * .8, 0, 0); }
    const a = f.agacha ? clave(f.agacha, t) : 0; if (a) { for (const l of ['L', 'R']) { gira(`muslo_${l}`, -a, 0, l === 'L' ? .12 * a : -.12 * a); gira(`pierna_${l}`, 2 * a, 0, 0); gira(`pie_${l}`, -a, 0, 0); } gira('tronco', a * .5, 0, 0); }
    for (const [n, K] of Object.entries(f.huesos || {})) gira(n, ...[1, 2, 3].map((e) => clave(K, t, e)));
    const baja = suela() - antes; if (Math.abs(baja) > 1e-4) { const i = N.pelvis, d = gir(inv(padre[i] < 0 ? [0, 0, 0, 1] : mundo(padre[i])), [0, -baja, 0]); loc[i].translation = Array.from(loc[i].translation, (x, e) => x + d[e]); }
    if (f.mira) { const [g, i0, l] = [1, 2, 3].map((e) => clave(f.mira, t, e)), i = i0 - (f.alza ? clave(f.alza, t) : 0), k = N.cuello === undefined ? 0 : .35; if (k) gira('cuello', i * k, g * k, l * k); gira('cabeza', i * (1 - k), g * (1 - k), l * (1 - k)); }
    if (f.cabezon) { const k = Array.isArray(f.cabezon) ? clave(f.cabezon, t) : f.cabezon; loc[N.cabeza].scale = Array.from(loc[N.cabeza].scale, (x) => x * k); }
    if (f.coge) for (const [n, hijo] of [['brazo', 'antebrazo'], ['antebrazo', 'mano']]) {
      const K = f.coge[n], k = clave(K, t), l = f.coge.mano, i = N[`${n}_${l}`], h = N[`${hijo}_${l}`]; if (!k) continue;
      const uno = (v) => { const m = Math.hypot(...v); return v.map((x) => x / m); }, P = mundo(padre[i]), a = uno(gir(mundo(i), Array.from(loc[h].translation))), b = uno([clave(K, t, 2) * (l === 'L' ? 1 : -1), clave(K, t, 3), clave(K, t, 4)]);
      const cos = Math.max(-.999, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), ang = Math.acos(Math.min(1, cos)); if (ang < 1e-3) continue;
      const e = uno([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), s = Math.sin(ang * k / 2), q = [...e.map((x) => x * s), Math.cos(ang * k / 2)];
      loc[i].rotation = por(por(por(inv(P), q), P), loc[i].rotation);
    }
    f.mas?.(c, t, { gira, N, por, mundo });
  } };
}
/** Un hueso, inclinado hacia delante en los ejes de su padre. */
export const inclina = (q, a, lado = 0, rueda = 0) => por(euler(a, lado, rueda), q);
export { recta };
