// Las escenas del vídeo «Convocados» que pasan en este valle: hecho.html?escena=valle, cascada o todos.
// Cada una es el plano que ya entiende crea(), con lo suyo cambiado.
const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('Falta ' + u); return r.json(); }, aqui = import.meta.url.replace(/[^/]*$/, 'escenas/');
// los planos están encuadrados a 2,39:1; el clip va a 16:9 y las bandas las pone el montaje, así que se abre el ángulo para que dentro de ellas quede el mismo encuadre
const abre = (p, k = (1280 / 720) ** -1 * (1280 / 536)) => { p.camara.fov = p.camara.fov.map((f) => 2 * Math.atan(Math.tan(f * Math.PI / 360) * k) * 180 / Math.PI); return p; };
const quieta = { rompe: 1e3, centro: [-17.7, 74, -426], hueco_radio: [[0, 0], [1, 0]] };
export const ESCENAS = {
  // la cascada al amanecer; entre 2,6 y 4,6 s, una sombra enorme cruza por detrás del agua
  async valle() {
    const p = abre(await json(aqui + 'valle.json')), n = p.camara.pos.length; p.ritmo = Array(n).fill(1); p.roca = aqui + 'acantilados.pack'; p.agua = { ...quieta, sombra: [2.6, 3.2, 4.0, 4.6], talla: 1.9, aletea: .22 };
    p.dragon.pos = Array.from({ length: n }, (_, i) => { const u = Math.min(1, Math.max(0, (i / p.fps - 2.4) / 2.4)); return [-42 + 40 * u, 84 + 32 * u, -446]; }); p.exposicion = [[0, .40], [5, .46]]; p.tono = [[.90, .98, 1.10], [1.08, .99, .90]]; return { plano: p, dragon: null };
  },
  // los seis en fila en el prado, con el dragón sentado detrás y la cascada al fondo. Las figuras se piden a `figuras` porque pesan y viven con su escena
  async todos(base, figuras) {
    const p = await json(aqui + 'todos.json'), n = p.camara.pos.length, [X, Z, G] = [131, -62, .18], Y = 2.5, c = Math.cos(G), s = Math.sin(G), al = ([x, y, z]) => [X + x * c + z * s, y, Z - x * s + z * c], suelo = (q) => { const w = al(q); w[1] += Y; return w; };
    // un grupo de amigos, no un catálogo: cada uno a su distancia y girado hacia otro. mira = [segundo, giro de la cabeza, inclina]
    const como = {
      Alex: [[-2.9, 0, -.7], .48, 1, [[0, -.35], [1.1, -.35], [1.6, .25], [2.8, .25], [3.4, .22], [4.6, .22], [5.2, -.4, -.05]]],
      Pol: [[-1.72, 0, .22], .24, .97, [[0, -.15], [2.4, -.15], [3.0, .5], [4.5, .55], [5.1, -.15]]],
      Ana: [[-.52, 0, -.12], -.2, .94, [[0, .1], [.7, -.45], [1.9, -.45], [2.6, .42, .08], [3.7, .42, .08], [4.4, .42], [5.0, .15]]],
      Joan: [[.66, 0, .16], -.3, 1.02, [[0, .2, .1], [3.0, .2, .15], [3.3, -.55], [4.5, -.55], [5.0, .3]]],
      'Álvaro': [[2.02, 0, -.62], -.42, 1.04, [[0, .4], [.8, .4], [1.4, .95], [2.7, .95], [3.4, -.35], [4.5, -.35], [5.2, .4]]],
      Mati: [[3.05, 0, .1], -.34, 1.05, [[0, .25], [3.3, .25], [3.9, -.35], [4.7, -.35], [5.4, .3]]],
    }; for (const f of p.fila) [f.pos, f.giro, f.talla, f.mira] = como[f.quien];
    // el dragón se asoma por encima, los mira de lado a lado, no entiende nada y se encoge de hombros
    p.tramos = [{ clip: 'sentado', desde: 0, hasta: 2.1 }, { clip: 'confuso', desde: 2.1, hasta: 4.95 }, { clip: 'hombros', desde: 4.95, hasta: 9 }]; p.dragon.mira = [[0, 0, 0], [1.6, 0, 0], [2.7, -.1, .5], [4.3, .1, .6], [5.0, 0, .35], [6, 0, .2]];
    p.camara.pos = p.camara.pos.map(suelo); p.camara.target = p.camara.target.map(suelo); p.dragon.pos = p.dragon.pos.map(suelo); const S = Math.sin(G / 2), C = Math.cos(G / 2); p.dragon.quat = p.dragon.quat.map(([x, y, z, w]) => [C * x + S * z, C * y + S * w, C * z - S * x, C * w - S * y]);
    p.ritmo = Array(n).fill(1); p.roca = aqui + 'acantilados.pack'; p.agua = { ...quieta }; p.exposicion = [[0, .5], [7, .5]]; p.tono = [[.99, .96, 1.02], [1.1, .99, .84]]; p.despeja = p.fila.map((f) => suelo(f.pos)).concat([p.dragon.pos[0], suelo([-4, 0, 4]), suelo([4, 0, 4]), suelo([-5, 0, -6]), suelo([7, 0, -6])]).concat([-4, 0, 4].flatMap((d) => Array.from({ length: 9 }, (_, i) => [X - .841 * (i * 9 + 6), Y + 1 + .391 * (i * 9 + 6) , Z - .374 * (i * 9 + 6) + d * 1.6])), Array.from({ length: 16 }, (_, i) => { const k = (i * 9 + 18) / 397; return [X - 149 * k, Y + 8, Z - 368 * k]; })); p.prado = { centro: [X + 2 * s, Z + 2 * c], radio: 30, n: 260000 };   // y que ningún árbol les quite el sol
    const de = { Alex: ['alex-pie', 'escena'], Pol: ['pol-cubos', 'fila'], Ana: ['ana-cubos', 'fila'], Joan: ['joan-cubos', 'fila'], 'Álvaro': ['alvaro-pie', 'escena'], Mati: ['mati', 'fila', ['Stand']] };
    p.actores = p.fila.map((f) => ({ url: `${figuras}${de[f.quien][0]}.glb`, clip: de[f.quien][1], quita: de[f.quien][2], pos: al([f.pos[0], -.03, f.pos[2]]), giro: G + f.giro, talla: f.talla, mira: f.mira }));
    p.prado.pies = p.actores.map((a) => ({ x: a.pos[0], z: a.pos[2], giro: a.giro, r: .5 })); { const q = p.dragon.pos[0]; p.prado.pies.push({ x: q[0], z: q[2] + 1.5, giro: G, r: 2.6 }); } return { plano: p, opciones: { luz: 0 } };
  },
  // el plano de siempre, con una chispa que parece una brasa en el sitio del balón
  async cascada(base) { const p = abre(await json(base + 'plano.json')); p.chispa = { pos: p.balon.pos, visible: p.balon.visible }; return { plano: p }; },
};
