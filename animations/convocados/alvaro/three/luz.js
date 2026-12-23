// La luz de la calle, escrita como cuentas (TSL): farolas repetidas cada 17 m, faro de la moto, neón de la rave y niebla de lluvia. Pasarla a WGSL es copiar cada función.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { FAROLAS } from '../ciudad-modelo.js';
export { T, S };
const { Fn, vec2, vec3, vec4, float, uniform, mix, smoothstep, dot, normalize, max, min, pow, floor, fract, sin, cos, abs, exp, length, clamp, mx_noise_float, positionWorld, cameraPosition } = S;
export const u = { s: uniform(0), radio: uniform(500), centro: uniform(new T.Vector2()), pulso: uniform(0), golpe: uniform(0), energia: uniform(0), moto: uniform(new T.Vector3()), foco: uniform(new T.Vector3()), piloto: uniform(new T.Vector3()), frente: uniform(new T.Vector3(0, 0, 1)), aire: uniform(0), corte: uniform(1), reflejo: uniform(0) };
export const CALIDO = vec3(1, .56, .22), VIOLETA = vec3(.30, .05, 1), CIAN = vec3(.03, .70, 1), ROSA = vec3(1, .04, .34), LIMA = vec3(.40, 1, .04), AMBAR = vec3(1, .48, .03);
export const azar21 = Fn(([p]) => { const q = fract(p.xyx.mul(.1031)).toVar(); q.addAssign(dot(q, q.yzx.add(33.33))); return fract(q.x.add(q.y).mul(q.z)); });
export const ruido = (p) => mx_noise_float(p).mul(.5).add(.5);
export const neon = Fn(([k]) => { const x = fract(k).mul(5), f = smoothstep(.25, .75, fract(x)), i = floor(x), L = [VIOLETA, ROSA, AMBAR, LIMA, CIAN, VIOLETA]; const c = vec3(0).toVar(); for (let j = 0; j < 5; j++) c.addAssign(mix(L[j], L[j + 1], f).mul(S.step(abs(i.sub(j)), .5))); return c.mul(u.corte); });
export const lejosDe = (P) => length(P.xz.sub(u.centro));
export const calle = (P) => smoothstep(.0, 2.5, u.radio.sub(lejosDe(P)));                       // 1 = sigue siendo calle, 0 = ya es rave
export const borde = (P) => exp(abs(lejosDe(P).sub(u.radio)).mul(-.55)).mul(smoothstep(3.9, 4.05, u.s)).mul(smoothstep(5.5, 5.1, u.s));
// una lámpara: difusa + brillo GGX
const punto = (L, c, P, N, V, alb, rug, alcance) => { const d = L.sub(P).toVar(), l2 = dot(d, d).toVar(), l = d.div(S.sqrt(l2)).toVar(), w = max(0, float(1).sub(l2.div(alcance * alcance))), at = w.mul(w).div(l2.add(.35)), nl = max(dot(N, l), 0), h = normalize(l.add(V)), nh = max(dot(N, h), 0), a = rug.mul(rug), a2 = a.mul(a), q = nh.mul(nh).mul(a2.sub(1)).add(1), D = a2.div(q.mul(q).mul(3.1416)), F = float(.04).add(pow(float(1).sub(max(dot(V, h), 0)), 5).mul(.96)); return alb.div(3.1416).add(min(D.mul(F).mul(.5), 6)).mul(c).mul(at).mul(nl); };
export const farolas = Fn(([P, N, V, alb, rug]) => {
  const c = vec3(0).toVar(), K = FAROLAS.cada; for (const s of [-1, 1]) { const o = s > 0 ? K / 2 : 0, k = floor(P.z.sub(o).div(K)); for (const j of [0, 1]) c.addAssign(punto(vec3(s * FAROLAS.x, FAROLAS.alto, k.add(j).mul(K).add(o)), CALIDO.mul(30), P, N, V, alb, rug, 17)); } return c.mul(calle(P));
});
export const faro = Fn(([P, N, V, alb, rug]) => { const L = u.foco, d = P.sub(L), l = length(d), dir = d.div(max(l, .01)), cono = smoothstep(.80, .985, dot(dir, normalize(u.frente.add(vec3(0, -.10, 0))))); return punto(L, vec3(1, .86, .66).mul(60), P, N, V, alb, rug, 40).mul(cono).add(punto(u.piloto, vec3(1, .03, .02).mul(.7), P, N, V, alb, rug, 5).mul(smoothstep(0, -.4, dot(P.sub(u.piloto), u.frente)))); });
// neón: bandas de color que corren por la calle con el bombo; vienen de las dos fachadas y de la torre
export const fiesta = Fn(([P, N, V, alb, rug]) => {
  const b = u.pulso, k = float(1).sub(calle(P)).mul(u.energia.mul(.6).add(.4)), c = vec3(0).toVar(); for (const s of [-1, 1]) { const q = floor(P.z.div(9)); for (const j of [0, 1]) c.addAssign(punto(vec3(s * 6.8, 5.5, q.add(j).mul(9)), neon(q.add(j).mul(.2).add(floor(b.div(2)).mul(.2)).add(s * .15)).mul(u.golpe.mul(13).add(3.5)), P, N, V, alb, rug, 14)); }
  c.addAssign(punto(vec3(0, 11, u.centro.y.sub(22)), VIOLETA.mul(u.golpe.mul(170).add(60)), P, N, V, alb, rug, 45)); c.addAssign(punto(vec3(1.5, 5.5, u.moto.z.add(4)), vec3(1, .86, .74).mul(46), P, N, V, alb, rug, 11).mul(smoothstep(3.6, .6, length(P.xz.sub(u.moto.xz))))); return c.mul(k);
});
export const cieloLuz = (P, N, alb) => alb.mul(mix(vec3(.010, .009, .010), vec3(.013, .016, .028), N.y.mul(.5).add(.5))).mul(1.6);
export const luces = (P, N, V, alb, rug, ao = float(1)) => farolas(P, N, V, alb, rug).mul(ao.mul(.75).add(.25)).add(faro(P, N, V, alb, rug)).add(fiesta(P, N, V, alb, rug).mul(ao.mul(.6).add(.4))).add(cieloLuz(P, N, alb).mul(ao)).add(VIOLETA.mul(1.6).add(vec3(.5, .3, .6)).mul(borde(P)).mul(alb.add(.05)).mul(smoothstep(2, 60, u.radio).mul(1.6).add(.25)));
export const cielo = Fn(([d]) => { const y = max(d.y, 0), n = ruido(vec3(d.x.div(y.add(.25)).mul(1.4), d.z.div(y.add(.25)).mul(1.4), u.s.mul(.03))), n2 = ruido(vec3(d.x.div(y.add(.25)).mul(4), d.z.div(y.add(.25)).mul(4), 3)); const no = mix(vec3(.052, .034, .024), vec3(.006, .008, .014), smoothstep(0, .55, y)).mul(n.mul(1.1).add(n2.mul(.35)).add(.25)), ra = mix(vec3(.12, .02, .26), vec3(.010, .004, .040), smoothstep(0, .7, y)).mul(n.mul(1.3).add(.3)).mul(u.golpe.mul(.7).add(.7)); return mix(no, ra, smoothstep(3.75, 4.2, u.s)); });
// niebla de lluvia: lo lejano se va al color del aire
export const aire = Fn(([c, P]) => { const d = P.sub(cameraPosition), l = length(d), k = float(1).sub(exp(l.mul(-.0062))), h = exp(max(P.y, 0).mul(-.035)), fr = smoothstep(3.75, 4.2, u.s), col = mix(vec3(.040, .026, .018), vec3(.030, .007, .070).mul(u.golpe.mul(.8).add(.7)), fr); return mix(c, col, k.mul(h.mul(.6).add(.4)).mul(mix(1, .75, fr))); });
