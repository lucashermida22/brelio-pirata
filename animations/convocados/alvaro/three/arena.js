// La arena que el dragón le echa encima. Todo sale de s: cada grano lleva escrito de dónde sale, a qué velocidad y qué hace al chocar (tiempos.js, grano).
import * as T from 'three/webgpu'; import * as S from 'three/tsl';
import * as R from '../tiempos.js';
const { Fn, vec2, vec3, vec4, float, pow, attribute, cameraPosition, normalize, cross, max, min, mix, smoothstep, exp, length, uv } = S;

export function creaArena({ cinta, luces, u, donde, granos = 34000, nubes = 230 }) {
  const camino = []; for (let i = 0; i <= 40; i++) camino.push(donde(R.ARENA + (R.ARENA_FIN - R.ARENA) * i / 40)); const dragon = (s) => camino[Math.round((s - R.ARENA) / (R.ARENA_FIN - R.ARENA) * 40)];
  // ordenados por cuándo salen: así solo se dibujan los que ya han salido
  const datos = (g, n, semilla) => {
    const Q = Array.from({ length: n }, (_, i) => Object.assign(R.grano(i + semilla, dragon), { tono: R.azar(i * 2.71 + semilla) })).sort((p, q) => p.sale - q.sale), A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    Q.forEach((q, i) => { A.set([...q.de, q.sale], i * 4); B.set([...q.v, q.tarda], i * 4); C.set([...q.sigue, q.tono], i * 4); }); g.setAttribute('de', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('vel', new T.InstancedBufferAttribute(B, 4)); g.setAttribute('sigue', new T.InstancedBufferAttribute(C, 4));
    const sale = Q.map((q) => q.sale); return (s) => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (sale[m] <= s) a = m + 1; else b = m; } return a; };
  };
  const de = attribute('de', 'vec4'), vel = attribute('vel', 'vec4'), sig = attribute('sigue', 'vec4');
  // sitio, velocidad y edad del grano: cae libre hasta la moto; después el aire lo frena y se queda atrás
  const vuelo = (roza) => { const t = u.s.sub(de.w), a = min(max(t, 0), vel.w), b = max(t.sub(vel.w), 0), e = exp(b.mul(-roza)), k = e.oneMinus().div(roza), cae = R.G / roza; const p = de.xyz.add(vel.xyz.mul(a)).add(vec3(0, a.mul(a).mul(-R.G / 2), 0)).add(sig.xyz.mul(k)).sub(vec3(0, b.sub(k).mul(cae), 0)), v = mix(vel.xyz.sub(vec3(0, a.mul(R.G), 0)), sig.xyz.mul(e).sub(vec3(0, e.oneMinus().mul(cae), 0)), S.step(vel.w, t)); return { t, b, p, v }; };
  const color = (s) => mix(vec3(.80, .52, .24), vec3(.96, .74, .42), s), luz = (p, c) => { const v = normalize(cameraPosition.sub(p)); return luces(p, normalize(v.add(vec3(0, .6, 0))), v, c, float(.9)).add(c.mul(vec3(1, .70, .38)).mul(.10)); };
  const abre = S.uniform(1), mg = new T.MeshBasicNodeMaterial({ side: T.DoubleSide }), G = cinta(granos, mg), nG = datos(G.geometry, granos, 0); {
    const { t, b, p, v } = vuelo(2.6), c = vec3(p.x, max(p.y, .008), p.z).toVar(), d = v.sub(vec3(0, 0, 14)), l = length(d).add(.01), w = normalize(cross(d, c.sub(cameraPosition)).add(vec3(1e-5))), lejos = length(c.sub(cameraPosition)), g = min(pow(sig.w, float(5)).mul(.006).add(.0021), lejos.mul(.0021)), viva = S.step(0, t).mul(smoothstep(1.5, 1.1, b)).mul(smoothstep(.16, .4, length(c.sub(cameraPosition)))), q = S.positionGeometry;
    mg.positionNode = c.add(d.div(l).mul(q.y).mul(g.add(min(l.mul(.0042), .055).mul(abre)).mul(viva))).add(w.mul(q.x.mul(g).mul(viva))); mg.colorNode = vec4(S.varying(luz(c, color(sig.w))), 1); }
  // el polvo que la envuelve: el dibujo del humo va en una textura pequeña, porque estas nubes llenan la pantalla
  const L = 128, px = new Uint8Array(L * L * 4), red = (x, y, k) => { const g = (i, j) => R.azar(((i % k) + k) % k * 7.3 + ((j % k) + k) % k * 131.7 + k), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { let n = 0; for (const [k, w] of [[5, .5], [11, .28], [23, .15], [47, .07]]) n += w * red(x / L * k, y / L * k, k); px.fill(Math.max(0, Math.min(255, (n - .22) * 1.7 * 255)), (y * L + x) * 4, (y * L + x) * 4 + 4); }
  const humo = new T.DataTexture(px, L, L); humo.wrapS = humo.wrapT = T.RepeatWrapping; humo.magFilter = T.LinearFilter; humo.minFilter = T.LinearMipmapLinearFilter; humo.generateMipmaps = true; humo.needsUpdate = true;
  const mn = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }), N = cinta(nubes, mn), nN = datos(N.geometry, nubes, 50000); N.renderOrder = 4; {
    const { t, b, p } = vuelo(1.7), c = vec3(p.x, max(p.y, .25), p.z), d = normalize(c.sub(cameraPosition)), r = normalize(cross(d, vec3(0, 1, 0))), a = cross(r, d), tam = b.mul(1.5).add(.35).add(sig.w.mul(.4)), q = S.positionGeometry, an = sig.w.mul(40).add(t.mul(.8)), x = q.x.mul(S.cos(an)).sub(q.y.mul(S.sin(an))), y = q.x.mul(S.sin(an)).add(q.y.mul(S.cos(an)));
    mn.mrtNode = S.mrt({ output: S.output, datos: vec4(0) }); mn.positionNode = c.add(r.mul(x.mul(tam))).add(a.mul(y.mul(tam))); const h = S.varying(luz(c, color(float(.6))).mul(.8)), op = S.varying(smoothstep(0, .12, t).mul(smoothstep(1.3, .2, b)).mul(smoothstep(.5, 1.8, length(c.sub(cameraPosition))))), se = S.varying(sig.w.mul(50));
    mn.colorNode = h; mn.opacityNode = Fn(() => { const f = uv().sub(.5), n = S.texture(humo, f.mul(.55).add(vec2(se.mul(.37), se.mul(.61)))).r; return smoothstep(.5, .05, length(f)).mul(n).mul(op).mul(.46); })(); }
  // lento: cuánto corre el tiempo (a cámara lenta las estelas son más cortas)
  let hay = false, falla = false; const ve = (si) => { G.visible = N.visible = si && hay && !falla; };
  return {
    pon: (s, lento = 1) => { abre.value = lento; hay = s > R.ARENA && s < R.ARENA_FIN + 1.9; G.geometry.instanceCount = nG(s); N.geometry.instanceCount = nN(s); ve(true); },
    ve,                                       // en el reflejo del suelo no se dibuja
    fuera: () => { falla = true; ve(false); }
  };
}
