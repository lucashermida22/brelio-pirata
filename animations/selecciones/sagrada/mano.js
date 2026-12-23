// La mano de la expansión de dominio, en primer plano: guante negro con el índice y el corazón cruzados y el pulgar sujetando los otros dos.
// La malla del cuerpo de Álvaro no da para tanto detalle, así que esta se esculpe al cargar: cápsulas fundidas y mallado por «surface nets».
//   const M = creaMano(E, { q });  M.root   (metros; muñeca en el origen, dedos hacia +Y, palma hacia +Z)
//   M.cruza(k)   0 dedos rectos, 1 cruzados      M.punta   punto alto del cruce, en su espacio
import { tube, merge, transform, cylinder } from '../engine/shapes.js';
import { m4, trs, clamp, lerp } from '../engine/math.js';

const capsula = (p, [a, b, ra, rb]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], h = clamp((d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return Math.hypot(e[0] - d[0] * h, e[1] - d[1] * h, e[2] - d[2] * h) - lerp(ra, rb, h); };
const funde = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const cadena = (P, R) => P.slice(1).map((b, i) => [P[i], b, R[i], R[i + 1]]);

// cascos: listas de cápsulas; dentro de cada uno se funden con k, y entre ellos solo un poco, para que se vea dónde acaba cada dedo
async function malla(respira, cascos, paso, k = .9, junta = .22) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of cascos.flat()) for (const [p, r] of [[c[0], c[2]], [c[1], c[3]]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r - paso * 2); hi[i] = Math.max(hi[i], p[i] + r + paso * 2); }
  const f = (p) => cascos.reduce((a, C) => funde(a, C.reduce((b, c) => funde(b, capsula(p, c), k), 1e3), junta), 1e3), [X, Y, Z] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / paso) + 1), V = new Float32Array(X * Y * Z), at = (x, y, z) => x + X * (y + Y * z);
  for (let z = 0; z < Z; z++) for (let y = (await respira(), 0); y < Y; y++) for (let x = 0; x < X; x++) V[at(x, y, z)] = f([lo[0] + x * paso, lo[1] + y * paso, lo[2] + z * paso]);
  const id = new Int32Array(X * Y * Z).fill(-1), pos = [], ix = [];
  for (let z = 0; z < Z - 1; z++) for (let y = (await respira(), 0); y < Y - 1; y++) for (let x = 0; x < X - 1; x++) { let n = 0; const s = [0, 0, 0]; for (let e = 0; e < 12; e++) { const ax = e >> 2, u = (ax + 1) % 3, w = (ax + 2) % 3, a = [0, 0, 0]; a[u] = e & 1; a[w] = (e >> 1) & 1; const b = [...a]; b[ax] = 1; const va = V[at(x + a[0], y + a[1], z + a[2])], vb = V[at(x + b[0], y + b[1], z + b[2])]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); a[ax] = t; n++; for (let i = 0; i < 3; i++) s[i] += a[i]; } if (!n) continue; id[at(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + s[0] / n) * paso, lo[1] + (y + s[1] / n) * paso, lo[2] + (z + s[2] / n) * paso); }
  for (let z = 1; z < Z - 1; z++) for (let y = (await respira(), 1); y < Y - 1; y++) for (let x = 1; x < X - 1; x++) for (let ax = 0; ax < 3; ax++) { const d = [0, 0, 0]; d[ax] = 1; const a = V[at(x, y, z)] < 0, b = V[at(x + d[0], y + d[1], z + d[2])] < 0; if (a === b) continue; const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1; const q = [id[at(x - u[0] - w[0], y - u[1] - w[1], z - u[2] - w[2])], id[at(x - w[0], y - w[1], z - w[2])], id[at(x, y, z)], id[at(x - u[0], y - u[1], z - u[2])]]; if (a) ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ix.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  const n = pos.length / 3, N = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), e = .06;      // la normal sale del propio campo; en el color va la oclusión: cuánto hueco hay a 0,5 y 1,2 cm
  for (let i = 0; i < n; i++) { if (i % 200 === 0) await respira(); const p = pos.slice(i * 3, i * 3 + 3), g = [0, 1, 2].map((j) => { const a = [...p], b = [...p]; a[j] += e; b[j] -= e; return f(a) - f(b); }), l = Math.hypot(...g) || 1, m = g.map((v) => v / l), ao = clamp(.5 * f(p.map((v, j) => v + m[j] * .5)) / .5 + .5 * f(p.map((v, j) => v + m[j] * 1.2)) / 1.2); for (let j = 0; j < 3; j++) { N[i * 3 + j] = m[j]; col[i * 3 + j] = ao; } }
  return { position: new Float32Array(pos.map((v) => v * .01)), normal: N, uv, color: col, index: new Uint32Array(ix) };
}

export async function creaMano(E, { q = 1 } = {}) {
  const paso = q >= .6 ? .20 : .30, root = E.group(), M = E.group(); root.add(M);
  const palma = [...[[2.5, 8.7], [.8, 9.1], [-.9, 8.8], [-2.5, 8.0]].map(([x, y], i) => [[x * .45, .6, 0], [x, y, 0], 1.55, 1.08 - i * .03]), [[0, .8, 0], [0, -6, 0], 2.0, 2.2], [[1.6, 2.0, .6], [2.5, 4.4, 1.3], 1.5, 1.35]];
  const anular = cadena([[-.9, 8.8, 0], [-.95, 10.1, 2.1], [-.9, 7.3, 3.5], [-.9, 5.9, 2.2]], [1.0, .98, .90, .82]), menique = cadena([[-2.5, 8.0, 0], [-2.65, 9.1, 1.8], [-2.6, 6.7, 3.0], [-2.5, 5.5, 1.9]], [.92, .88, .80, .74]), pulgar = cadena([[2.5, 4.0, 1.2], [3.1, 6.2, 2.9], [1.3, 7.7, 4.5], [-.5, 7.9, 5.0]], [1.35, 1.12, 1.0, .90]);
  // cada dedo que se cruza, recto y con la base en el origen: se inclina con cruza()
  const dedo = (l, r, dz, lado) => [cadena([[0, -.6, 0], [0, l * .52, dz * .55], [lado * .25, l * .80, dz], [lado * .55, l, dz * .9]], [r * 1.10, r, r * .92, r * .80])];
  const cuero = E.mat({ name: 'guante', surf: 'void surf(inout Surface s){ vec3 o=vOP*100.; float g=noise(o*9.),h=noise(o*23.); float ar=noise(vec3(o.x*1.2,o.y*3.4,o.z*1.2)); s.albedo=vec3(.014,.013,.017)*(.75+.5*g); s.rough=.40+.18*h; s.clear=.25; s.ao=.25+.75*vCol.r; s.normal=normalize(s.normal+.16*(vec3(g,noise(o*9.+7.),noise(o*9.+13.))-.5)+.30*(1.-vCol.r)*(vec3(ar,noise(o*2.6+5.),noise(o*2.6+9.))-.5)); }' });
  const manga = E.mat({ name: 'manga de moto', surf: 'void surf(inout Surface s){ vec3 o=vOP*100.; float w=noise(vec3(o.x*.6,o.y*1.3,o.z*.6)),b=step(abs(o.y+10.2),.55)+step(abs(o.y+12.2),.55); s.albedo=mix(vec3(.17,.010,.020),vec3(.8,.76,.7),clamp(b,0.,1.))*(.75+.4*w); s.rough=.34; s.clear=.3; s.ao=1.; s.normal=normalize(s.normal+.35*(vec3(w,noise(o*1.1+4.),noise(o*1.1+8.))-.5)); }' }), at = (g, p) => transform(g, trs(m4(), p, [0, 0, 0], 1));
  M.add(E.obj({ geo: await malla(E.respira, [palma, anular, menique, pulgar], paso), mat: cuero }), E.obj({ geo: merge([at(cylinder(.031, .040, .20, 36), [0, -.145, 0]), at(tube(Array.from({ length: 33 }, (_, i) => [Math.cos(i / 16 * Math.PI) * .030, 0, Math.sin(i / 16 * Math.PI) * .030]), .0035, 8), [0, -.046, 0])]), mat: manga }));
  const ind = E.obj({ geo: await malla(E.respira, dedo(8.4, 1.0, .5, -1), paso), mat: cuero, static: false }), cor = E.obj({ geo: await malla(E.respira, dedo(9.6, 1.02, -.7, 1), paso), mat: cuero, static: false }); ind.pos = [.025, .090, .002]; cor.pos = [.008, .094, -.004]; M.add(ind, cor);
  const cruza = (k) => { ind.rot = [lerp(0, .10, k), 0, lerp(-.06, .36, k)]; cor.rot = [lerp(0, -.12, k), 0, lerp(.02, -.27, k)]; ind.dirty = cor.dirty = true; }; cruza(1);
  return { root, cruza, punta: [.012, .135, 0] };
}
