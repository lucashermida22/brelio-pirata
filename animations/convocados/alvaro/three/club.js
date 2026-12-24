// El club: suelo negro que refleja, una pared curva de rayas de neón, aros en el suelo y la gente. Todo lo demás es negro, como en la intro del juego de baile.
import { T, S, u } from './luz.js';
import { foco, tebeo, datos, nada } from './tinta.js';
import { creaPublico } from './publico.js';
import * as R from '../tiempos.js';
const { Fn, vec2, vec3, vec4, float, uniform, mix, smoothstep, abs, fract, floor, sin, length, positionWorld: P, cameraPosition, normalize, texture } = S;
const c = (...a) => new T.Color(...a), MAGENTA = c(1, .03, .42), ROJO = c(1, .03, .07), VIOLETA = c(.50, .05, 1), AMBAR = c(1, .50, .12), CIAN = c(.05, .85, .75), AZUL = c(.12, .28, 1), CREMA = c(1, .62, .30);
// por corte: [rayas de arriba, rayas de abajo, inclinación, cuántas]
const LUCES = { salta: [ROJO, MAGENTA, .05, .9], llanta: [ROJO, VIOLETA, 0, .5], carta: [ROJO, MAGENTA, -.10, .75], corro: [VIOLETA, MAGENTA, 0, .6], final: [MAGENTA, VIOLETA, 0, .8] }, BAILA = [[AMBAR, CREMA, .16, .5], [MAGENTA, VIOLETA, 0, .9], [CIAN, AZUL, -.14, .6], [ROJO, AMBAR, .05, 1], [VIOLETA, MAGENTA, .20, .6], [CIAN, CIAN, 0, .9], [AMBAR, ROJO, -.18, .7], [MAGENTA, ROJO, .05, 1]], COLORES = [[ROJO, MAGENTA], [VIOLETA, MAGENTA], [CIAN, AZUL], [MAGENTA, VIOLETA]];
export async function creaClub(espejo) {
  const E = new T.Scene(), A = uniform(c()), B = uniform(c()), incl = uniform(0), cuantas = uniform(1), lleno = uniform(0), golpe = uniform(0), pulso = uniform(0), suelo_ = uniform(0), tenue = uniform(1), malla = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; E.add(o); return o; };
  E.background = c(0, 0, 0);
  const raya = (x, a) => { const w = S.fwidth(x), f = abs(fract(x).sub(.5)); return mix(smoothstep(float(a).add(w), float(a).sub(w).max(0), f), a * 2, smoothstep(.35, .8, w)); };
  const enciende = (i, y) => { const t = floor(pulso.mul(2)), az = fract(sin(i.mul(12.98).add(t.mul(3.7))).mul(43758.5)); return smoothstep(cuantas.mul(1.05), cuantas.mul(.9), y).mul(S.step(az, cuantas.mul(.75).add(.25))); };
  // pared
  { const m = new T.MeshBasicNodeMaterial({ side: T.BackSide }); m.colorNode = Fn(() => { const an = S.atan(P.x, P.z.negate()), y = P.y.add(sin(an).mul(incl).mul(7)).toVar(), x = y.div(.21), i = floor(x), k = y.div(8.5), en = enciende(i, k), col = mix(B, A, smoothstep(.15, .55, k)), l = raya(x, .20).mul(S.step(0, y)); return vec4(col.mul(l.mul(en).mul(golpe.mul(1.0).add(1.05))).add(col.mul(lleno).mul(l.mul(.5).add(.42)).mul(smoothstep(11, 2, y).mul(.6).add(.4))), 1); })(); m.mrtNode = nada(); malla(new T.CylinderGeometry(9.5, 9.5, 12, 96, 1, true).translate(0, 6, 0), m); }
  // suelo
  const m = new T.MeshBasicNodeMaterial(); m.colorNode = Fn(() => { const r = length(P.xz), x = r.div(.17), i = floor(x), fuera = smoothstep(3.55, 3.75, r), aro = raya(x, .20).mul(fuera).mul(enciende(i.negate(), r.sub(3.6).div(6))).add(smoothstep(.030, .012, abs(r.sub(3.35))).mul(1.2)), aro2 = smoothstep(.035, .012, abs(r.sub(.62).sub(golpe.oneMinus().mul(.25)))).mul(golpe), col = mix(B, A, smoothstep(4, 8, r));
    return vec4(espejo(P).mul(.34).mul(mix(1, .5, lleno)).add(col.mul(aro.mul(golpe.mul(1.1).add(1.1)).add(aro2.mul(2)).mul(suelo_))).add(col.mul(lleno).mul(smoothstep(9, 1, r).mul(.16).add(.10))).add(col.mul(.018)), 1); })(); m.mrtNode = nada(); const suelo = malla(new T.CircleGeometry(9.5, 96).rotateX(-Math.PI / 2), m);
  const gente = await creaPublico(E, 150, { color: (alb, N, v) => tebeo(alb, N, v).mul(tenue), datos: (N, a) => datos(N, a.mul(.8).add(.1)) });
  // la gente: detrás, en arco; y en el corro, bailando alrededor de Álvaro
  const FONDO = Array.from({ length: 110 }, (_, i) => { const a = (R.azar(i * 1.7) - .5) * 5.2, r = 4.6 + 3.8 * R.azar(i * 3.1); return { a, r, x: Math.sin(a) * r, z: -Math.cos(a) * r, alto: .92 + .16 * R.azar(i * 5.7), id: i }; });
  const DELANTE = Array.from({ length: 26 }, (_, i) => { const x = (i % 13 - 6) * .62 + (R.azar(i * 2.3) - .5) * .3, z = 4.7 - (i > 12 ? .75 : 0) + (R.azar(i * 4.1) - .5) * .4; return { x, z, alto: .92 + .16 * R.azar(i * 7.7), id: 200 + i }; }).filter((g) => Math.abs(g.x - .3) > .55);
  const CORRO = Array.from({ length: 8 }, (_, i) => { const a = .42 + i / 8 * 2 * Math.PI; return { x: Math.sin(a) * 2.45, z: Math.cos(a) * 2.45, a, id: 300 + i }; });
  function pon(s) {
    const p = R.plano(s), q = R.pulso(s), medio = Math.floor(q.b * 2 + 1e-6), baila = p.id === 'baila', corro = p.id === 'corro';
    const [a, b, i, n] = baila ? BAILA[p.n] : corro ? [...COLORES[Math.floor(p.b - 1 + 1e-6) & 3], 0, .55 + .25 * (medio % 2)] : LUCES[p.id] || LUCES.final; A.value.copy(a); B.value.copy(b); incl.value = i; cuantas.value = n; golpe.value = q.k; pulso.value = q.b;
    // cada medio pulso se da la vuelta: o figura iluminada sobre negro, o silueta sobre color
    const fl = p.id === 'salta' ? .55 + .35 * (medio % 2 ? 0 : 1) : baila ? (p.n % 2 ? 1 - medio % 2 : medio % 2) * (BAILA[p.n][0] === MAGENTA || BAILA[p.n][0] === VIOLETA ? 1 : .55) : corro ? .5 * (medio % 2) : p.id === 'final' ? .32 : p.id === 'carta' ? .12 : 0; lleno.value = fl; suelo_.value = corro || p.id === 'final' ? 1.2 : .7;
    foco.sil.value = p.id === 'salta' ? .0 : baila ? (fl > 0 ? .95 : 0) : corro ? .8 * fl : 0; foco.fondo.value.copy(b).multiplyScalar(.03); foco.izq.value.copy(a).multiplyScalar(.9); foco.der.value.copy(b).multiplyScalar(.9);
    tenue.value = baila || p.id === 'final' ? .30 : 1; foco.frente.value.set(...(p.id === 'llanta' ? [.8, .6, .2] : [.45, .65, .75]));
    const E1 = p.id === 'salta'; foco.dir.value.set(...(E1 ? [.1, .8, -.6] : p.id === 'llanta' ? [.8, .6, .2] : [.55, .65, .6])); foco.color.value.set(...(E1 ? [.42, .40, .85] : [1, .93, .80])); foco.sombra.value.set(...(E1 ? [.10, .08, .22] : [.22, .13, .34]));
    if (p.id !== 'carta') for (const g of FONDO) { if (corro || (baila && p.n % 2)) break; const salta = Math.max(0, Math.sin((q.b % 1) * Math.PI)) * .10 * (g.id % 3 ? 1 : 0); gente.mete(g.id % 4, g.x, salta, g.z, E1 ? Math.PI * (R.azar(g.id * 9) < .5 ? 1 : .8) : Math.atan2(-g.x, -g.z), g.alto, q.b + R.azar(g.id) * .2, Math.floor(R.azar(g.id * 5.3) * 6), R.azar(g.id * 2.7), R.azar(g.id * 4.7)); }
    if (E1) for (const g of DELANTE) gente.mete(g.id % 4, g.x, 0, g.z, Math.PI + (R.azar(g.id * 3.9) - .5) * .5, g.alto, q.b + R.azar(g.id) * .3, Math.floor(R.azar(g.id * 6.1) * 6), R.azar(g.id * 2.7), R.azar(g.id * 4.7));
    if (corro) for (const g of CORRO) gente.mete((g.id + (g.id >> 2)) % 4, g.x, 0, g.z, Math.atan2(-g.x, -g.z), 1, q.b + (g.id % 2) * 2, (g.id * 5) % 6, R.azar(g.id * 2.7), R.azar(g.id * 4.7));
    gente.cierra();
  }
  return { E, pon, suelo };
}
