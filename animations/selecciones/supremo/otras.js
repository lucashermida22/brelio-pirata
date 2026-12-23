// Los que se escapan del videomarcador: coches de choque (feria), coches de Fast & Furious, boxeadores (ring) y titanes. Son las mallas de esas animaciones, pasadas a nuestro motor con tools/supremo_modelos.mjs.
import { m4 } from '../engine/math.js';
import { coloca } from '../memes/cosas.js';
const URLS = Object.fromEntries([['coches', new URL('../assets/supremo-coches.pack', import.meta.url)], ['boxeador', new URL('../assets/supremo-boxeador.pack', import.meta.url)], ['titanA', new URL('../assets/supremo-titanA.pack', import.meta.url)], ['titanB', new URL('../assets/supremo-titanB.pack', import.meta.url)]].map(([k, u]) => [k, u.href]));
// El color va en raíz cuadrada y el alfa dice de qué está hecho: 255 pintura · 200 mate · 150 metal · 100 barniz · 50 luz
const SURF = `void surf(inout Surface s){ vec3 c=vCol.rgb*vCol.rgb; float a=vCol.a*255.; s.albedo=c; s.rough=.62; s.metal=0.; s.ao=1.;
 if(a>230.){ s.albedo=c*uTin; s.rough=.34; s.clear=uBarniz; } else if(a>175.){ s.rough=.6; } else if(a>125.){ s.metal=1.; s.rough=.2; } else if(a>75.){ s.rough=.12; s.clear=1.; } else { s.emissive=c*uLuz; s.albedo=vec3(0.); } }`;
const CARA = `void surf(inout Surface s){ vec2 q=vUV*2.-1.; float r=dot(q,q); s.alpha=r<1.?1.:0.; vec3 c=texture(uF,vUV).rgb; s.albedo=vec3(0.); s.emissive=r>.88?vec3(1.):c; }`;
const PINTURA = [[.85, .02, .10], [.02, .32, .85], [.95, .55, .02], [.16, .70, .06], [.42, .06, .80], [.90, .16, .01]];

async function foto(E, src) {      // la foto tal cual, recortada al cuadrado
  const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode(); const c = document.createElement('canvas'), l = Math.min(im.naturalWidth, im.naturalHeight); c.width = c.height = 256; c.getContext('2d').drawImage(im, (im.naturalWidth - l) / 2, (im.naturalHeight - l) / 2, l, l, 0, 0, 256, 256); return E.tex(c, { wrap: 'clamp' });
}

export async function createOtras(E, url) {
  const [PC, PB, PA, PZ, ...fotos] = await Promise.all([E.pack(URLS.coches), E.pack(URLS.boxeador), E.pack(URLS.titanA), E.pack(URLS.titanB), ...[1, 2, 3, 4, 5, 6].map((i) => foto(E, url(`jugadores/p${i}.jpg`)))]);
  const root = E.group(), mat = (tin, barniz = 1, luz = 5) => E.mat({ name: 'de otra animación', side: 'double', uniforms: { uTin: tin, uBarniz: barniz, uLuz: luz }, surf: SURF }), G = PC.geo;
  const quad = E.geo({ position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) });
  const nuevo = (o) => { root.add(o); o.visible = false; return o; };
  const choques = PINTURA.map((c, i) => ({ o: nuevo(E.obj({ geo: G.choque, mat: mat(c) })), cara: nuevo(E.obj({ geo: quad, mat: E.mat({ name: 'cara', unlit: true, cast: false, side: 'double', alphaTest: .5, uniforms: { uF: fotos[i] }, surf: CARA }) })), p: [0, 0, 0], k: 1 }));
  const veloces = [[.80, .30, .01], [.02, .12, .60], [.65, .65, .68]].map((c) => nuevo(E.obj({ geo: G.veloz, mat: mat(c) })));
  const boxeadores = [[[.80, .02, .02], fotos[1]], [[.02, .12, .75], fotos[3]]].map(([c, f]) => nuevo(E.crew(PB, { count: 1, meshes: [{ geo: 'cuerpo', mat: mat(c, .4) }, { geo: 'cara', mat: E.mat({ name: 'cara de boxeador', side: 'double', uniforms: { uF: f }, surf: 'void surf(inout Surface s){ s.albedo=texture(uF,vUV).rgb; s.rough=.6; s.emissive=s.albedo*.12; }' }) }] })));
  const titanes = [PA, PZ].map((P) => nuevo(E.crew(P, { count: 1, bounds: [0, 0, 0, 1e5], meshes: [{ geo: 'cuerpo', mat: mat([1, 1, 1], 0) }] })));
  const crew = (g, s) => { g.visible = true; g.set(0, s); g.flush(); };
  return {
    root, choques, veloces,
    apaga() { root.visible = false; for (const n of root.children) n.visible = false; },
    // coche de choque i; la cara de quien conduce mira siempre a cámara, como en la feria
    choque(i, pos, yaw, k = 1, cab = 0, lado = 0) { root.visible = true; const c = choques[i % choques.length]; c.o.visible = c.cara.visible = true; c.o.matrix = coloca(m4(), pos, yaw, cab, lado, [0, 0, 0], k); c.p = pos; c.k = k; },
    veloz(i, pos, yaw, cab = 0, lado = 0) { root.visible = true; const o = veloces[i]; o.visible = true; o.matrix = coloca(m4(), pos, yaw, cab, lado); },
    boxea(i, pos, yaw, clip, t, x) { root.visible = true; crew(boxeadores[i], { pos, yaw, clip, t, ...x }); },
    puño(i, lado = 'R') { const m = boxeadores[i].joint(0, 'ha' + lado); return [m[12], m[13], m[14]]; },
    titan(i, pos, yaw, k, clip, t) { root.visible = true; crew(titanes[i], { pos, yaw, scale: k, clip, t }); },
    mira(cam) { for (const c of choques) if (c.cara.visible) { const p = [c.p[0], c.p[1] + 1.62 * c.k, c.p[2]], d = [0, 1, 2].map((j) => cam.pos[j] - p[j]); c.cara.matrix = coloca(m4(), p, Math.atan2(d[0], d[2]), 0, 0, [0, 0, 0], .62 * c.k); } },
  };
}
