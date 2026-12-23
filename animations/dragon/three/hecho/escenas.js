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
  async todos(base, figuras, toma) {
    const p = await json(aqui + 'todos.json'), n = p.camara.pos.length, [X, Z, G] = [131, -62, .18], Y = 2.5, c = Math.cos(G), s = Math.sin(G), al = ([x, y, z]) => [X + x * c + z * s, y, Z - x * s + z * c], suelo = (q) => { const w = al(q); w[1] += Y; return w; };
    // un grupo de amigos, no un catálogo: cada uno a su distancia y girado hacia otro. mira = [segundo, giro de la cabeza, inclina]
    const como = {
      Alex: [[-2.9, 0, -.7], .48, 1, [[0, -.35], [1.1, -.35], [1.6, 0], [2.8, 0], [3.4, 0], [4.6, 0], [5.2, -.4, -.05]]],
      Pol: [[-1.72, 0, .22], .24, .97, [[0, -.15], [2.4, -.15], [3.0, .08], [4.5, .08], [5.1, -.15]]],
      Ana: [[-.52, 0, -.12], -.2, .94, [[0, .1], [.7, -.45], [1.9, -.45], [2.6, .42, .08], [3.7, .42, .08], [4.4, .42], [5.0, .15]]],
      Joan: [[.66, 0, .16], -.3, 1.02, [[0, .2, .1], [3.0, .2, .15], [3.3, -.55], [4.5, -.55], [5.0, .3]]],
      'Álvaro': [[2.02, 0, -.62], -.42, 1.04, [[0, .4], [.8, .4], [1.4, .95], [2.7, .95], [3.4, -.35], [4.5, -.35], [5.2, .4]]],
      Mati: [[3.05, 0, .1], -.34, 1.05, [[0, .25], [3.3, .25], [3.9, -.35], [4.7, -.35], [5.4, .3]]],
    }; for (const f of p.fila) [f.pos, f.giro, f.talla, f.mira] = como[f.quien];
    // el dragón se asoma por encima, los mira de lado a lado, no entiende nada y se encoge de hombros
    p.tramos = [{ clip: 'sentado', desde: 0, hasta: 2.1 }, { clip: 'confuso', desde: 2.1, hasta: 4.95 }, { clip: 'hombros', desde: 4.95, hasta: 9 }]; p.dragon.mira = [[0, 0, 0], [1.6, 0, 0], [2.7, -.1, .5], [4.3, .1, .6], [5.0, 0, .35], [6, 0, .2]]; toma?.(p);
    p.camara.pos = p.camara.pos.map(suelo); p.camara.target = p.camara.target.map(suelo); p.dragon.pos = p.dragon.pos.map(suelo); const S = Math.sin(G / 2), C = Math.cos(G / 2); p.dragon.quat = p.dragon.quat.map(([x, y, z, w]) => [C * x + S * z, C * y + S * w, C * z - S * x, C * w - S * y]);
    p.ritmo = Array(p.camara.pos.length).fill(1); p.roca = aqui + 'acantilados.pack'; p.agua = { ...quieta }; p.exposicion = [[0, .5], [99, .5]]; p.bruma_suave = 1; p.tono = [[.99, .96, 1.02], [1.1, .99, .84]]; p.despeja = p.fila.map((f) => suelo(f.pos)).concat([p.dragon.pos[0], suelo([-4, 0, 4]), suelo([4, 0, 4]), suelo([-5, 0, -6]), suelo([7, 0, -6])]).concat([-4, 0, 4].flatMap((d) => Array.from({ length: 9 }, (_, i) => [X - .841 * (i * 9 + 6), Y + 1 + .391 * (i * 9 + 6) , Z - .374 * (i * 9 + 6) + d * 1.6])), Array.from({ length: 16 }, (_, i) => { const k = (i * 9 + 18) / 397; return [X - 149 * k, Y + 8, Z - 368 * k]; })); p.prado = { centro: [X + 2 * s, Z + 2 * c], radio: 30, n: 260000, ...p.prado };   // y que ningún árbol les quite el sol
    const de = { Alex: ['alex-pie', 'escena'], Pol: ['pol-cubos', 'fila'], Ana: ['ana-cubos', 'fila'], Joan: ['joan-cubos', 'fila'], 'Álvaro': ['alvaro-pie', 'escena'], Mati: ['mati', 'fila', ['Stand']] };
    p.actores = p.fila.map((f) => ({ url: `${figuras}${de[f.quien][0]}.glb`, clip: de[f.quien][1], quita: de[f.quien][2], pos: al([f.pos[0], -.03, f.pos[2]]), giro: G + f.giro, talla: f.talla, mira: f.mira, ejes: G, ...f.mas }));
    p.prado.pies = p.actores.map((a) => { const f = a.anda?.at(-1) || [0, 0, 0, 0]; return { ...a, pos: [a.pos[0] + f[1] * c + f[3] * s, 0, a.pos[2] - f[1] * s + f[3] * c] }; }).map((a) => ({ x: a.pos[0], z: a.pos[2], giro: a.giro, r: .5 })); { const q = p.dragon.pos[0]; p.prado.pies.push({ x: q[0], z: q[2] + 1.5, giro: G, r: 2.6 }); } return { plano: p, opciones: { luz: 0 } };
  },
  // segunda toma, 9 s: la cámara sale de detrás del grupo y les da la vuelta mientras el dragón baja a por la galleta de Ana; cada uno reacciona a su manera
  todos2(base, figuras) {
    const D = 9, como = {
      Pol: [[-2.1, 0, 1.7], -.3, .97, [[0, -.5], [1.6, -.5], [2.8, .1, -.05], [3.8, .1, -.05], [4.3, .75, -.1], [5.6, .75, -.1], [6.6, .3, 0]], { huesos: { Brazo_L: [[0, -1.75, .25, 0], [6, -1.75, .25, 0], [7, -1.9, .1, 0]] }, cosas: [{ en: 'mano_L', caja: [.16, .3, .025], color: 0x15171c, pos: [0, .02, .06] }], reloj: [[0, 0], [2, 0], [4, 1.9], [9, 6.9]] }],
      Alex: [[-4.4, 0, -1.9], .55, 1, [[0, 0], [4.2, 0], [4.8, .3], [6, .3], [6.8, -.3]], { reloj: [[0, .4], [2, 1.2], [9, 6.9]] }],
      Ana: [[-1.0, 0, -2.4], 2.3, .94, [[0, 0]], { clip: 'galletas', anda: [[0, 0, 0, 0, 0], [6.1, 0, 0, 0, 0], [6.9, .1, 0, .25, -2.1]], reloj: [[0, 0], [2.0, .3], [4.2, 2.6], [6.2, 4.6], [9, 5.9]] }],
      Joan: [[1.0, 0, -.7], -.15, 1.02, [[0, .1, .1], [4.4, .1, .1], [4.6, .9, -.15], [4.85, .9, -.15], [5.2, .1, 0]], { huesos: { Brazo_L: [[4.65, 0, 0, 0], [4.9, -2.5, 0, .5], [7.0, -2.3, 0, .5], [7.8, -.4, 0, 0]] }, anda: [[4.7, 0, 0, 0, 0], [4.88, 0, .42, .55, 0], [5.08, -.1, 0, 1.15, -.1], [5.5, -.15, 0, 1.3, -.1]], reloj: [[0, 0], [4.7, 3.0], [9, 6.2]] }],
      'Álvaro': [[2.3, 0, -2.0], -.7, 1.04, [[0, .3], [3.2, .3], [4.0, -.9, -.25], [5.9, -.9, -.25], [6.8, .5]], { anda: [[4.4, 0, 0, 0, 0], [5.0, .35, 0, .45, .1], [9, .35, 0, .45, .1]], reloj: [[0, 0], [9, 6.9]] }],
      Mati: [[3.6, 0, 1.6], -.3, 1.05, [[0, 0]], { clip: 'escena5', quita: ['Stand', 'Mati_careta', 'Carta'], reloj: [[0, 5.6], [2.5, 6.0], [5, 6.9], [9, 7.5]] }],
    // segundo, ángulo alrededor del grupo (0 = de frente; negativo = por la izquierda), distancia, altura, y a dónde mira
    }, cam = [[0, -80, 10.5, 1.15, -.2, 2.1, -.5], [1.6, -66, 9.4, 1.1, -.2, 1.9, -.5], [3.2, -46, 9, 1.1, 0, 1.9, -.8], [4.6, -26, 9.6, 1.12, .2, 2.3, -1.2], [6.2, -4, 11, 1.15, .4, 2.8, -1.8], [7.4, 6, 12, 1.15, .4, 2.95, -2], [9, 9, 12.4, 1.12, .4, 3, -2]];
    return ESCENAS.todos(base, figuras, (p) => {
      const n = Math.round(D * p.fps) + 1, larga = (a) => Array.from({ length: n }, (_, i) => a[Math.min(a.length - 1, i)]), k = cam.length - 1, en = (t, e) => { let i = cam.findIndex((c) => c[0] > t); if (i < 0) i = k; const g = (j) => cam[Math.min(k, Math.max(0, j))], a = g(i - 1), b = g(i), h = b[0] - a[0], u = Math.min(1, (t - a[0]) / h), d = (j) => { const x = g(j - 1), y = g(j + 1); return (y[e] - x[e]) / (y[0] - x[0]); }; return (2 * u ** 3 - 3 * u * u + 1) * a[e] + (u ** 3 - 2 * u * u + u) * h * d(i - 1) + (3 * u * u - 2 * u ** 3) * b[e] + (u ** 3 - u * u) * h * d(i); };
      p.dur = D; p.dragon.pos = larga(p.dragon.pos); p.dragon.quat = larga(p.dragon.quat); p.camara.fov = larga([36]);
      p.camara.pos = larga([0]).map((_, i) => { const t = i / p.fps, a = en(t, 1) * Math.PI / 180, r = en(t, 2); return [Math.sin(a) * r, en(t, 3), Math.cos(a) * r - .2]; }); p.camara.target = larga([0]).map((_, i) => [4, 5, 6].map((e) => en(i / p.fps, e)));
      for (const f of p.fila) [f.pos, f.giro, f.talla, f.mira, f.mas] = como[f.quien];
      p.tramos = [{ clip: 'sentado', desde: 0, hasta: 6.5 }, { clip: 'hombros', desde: 6.5, hasta: 99 }]; p.dragon.mira = [[0, -.15, .1], [2.6, -.15, .2], [4.1, -.42, 1.5], [5.1, -.38, 1.55], [6.1, 0, .5], [7, 0, .1]];
      p.prado = { radio: 34, n: 330000 };
    });
  },
  // el plano de siempre, con una chispa que parece una brasa en el sitio del balón
  async cascada(base) { const p = abre(await json(base + 'plano.json')); p.chispa = { pos: p.balon.pos, visible: p.balon.visible }; return { plano: p }; },
};
