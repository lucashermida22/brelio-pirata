// Los amigos de los memes con cuerpo entero: Mati (camiseta negra, pantalón blanco ancho, chanclas y muleta) y Álvaro (mono de moto).
// Cuerpos y cabezas de los jugadores, ropa pintada en el sombreador, careta de cartón con su imagen tal cual y posado libre hueso a hueso.
import { m4, mulM, fromQT, clamp, norm, sub, cross, dot, len } from '../engine/math.js';
import { cylinder, sphere, tube, merge, transform, box } from '../engine/shapes.js';
import { trs } from '../engine/math.js';
const F5 = (S) => [0, 1, 2, 3, 4].flatMap((k) => [`${S} Finger${k}`, `${S} Finger${k}1`]);
const RAMA = {}; for (const S of ['L', 'R']) { RAMA[S + ' Hand'] = F5(S); RAMA[S + ' Forearm'] = [S + ' Hand', ...F5(S)]; RAMA[S + ' UpperArm'] = [S + ' Forearm', ...RAMA[S + ' Forearm']]; RAMA[S + ' Clavicle'] = [S + ' UpperArm', ...RAMA[S + ' UpperArm']]; RAMA[S + ' Foot'] = [S + ' Toe0']; RAMA[S + ' Calf'] = [S + ' Foot', S + ' Toe0']; RAMA[S + ' Thigh'] = [S + ' Calf', ...RAMA[S + ' Calf']]; }
RAMA.Neck = ['Head']; RAMA.Spine2 = ['Neck', 'Head', ...['L', 'R'].flatMap((S) => [S + ' Clavicle', ...RAMA[S + ' Clavicle']])]; RAMA.Spine1 = ['Spine2', ...RAMA.Spine2]; RAMA.Spine = ['Spine1', ...RAMA.Spine1]; RAMA.Pelvis = ['Spine', ...RAMA.Spine, ...['L', 'R'].flatMap((S) => [S + ' Thigh', ...RAMA[S + ' Thigh']])];
const qrot = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (v, a) => { const n = norm(v), s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
const entre = (a, b) => { const u = norm(a), v = norm(b), c = cross(u, v), d = clamp(dot(u, v), -1, 1); return len(c) < 1e-6 ? [0, 0, 0, 1] : eje(c, Math.acos(d)); };

// Posador: se parte de un clip y se retuercen huesos. Todo en el espacio del cuerpo (metros, mirando a +Z).
export function posador(PK, X) {
  const I = PK.skel.index, B = PK.skel.bind, nb = PK.skel.names.length, A = PK.anim, api = {
    clip(name, t, k = 1) {        // copia el fotograma (k < 1: mezcla con lo que hubiera)
      const c = PK.clips[name], f = t * c.fps, r = c.row + (c.loop ? ((f % c.frames) + c.frames) % c.frames : clamp(f, 0, c.frames - 1.001)), y = Math.floor(r), w = r - y;
      for (let j = 0; j < nb; j++) { const p = (y * nb + j) * 8, n = p + nb * 8, q = [0, 0, 0, 0], T = [0, 0, 0], o = j * 8; let d = 0, l = 0; for (let i = 0; i < 4; i++) d += A[p + i] * A[n + i]; for (let i = 0; i < 4; i++) q[i] = A[p + i] * (1 - w) + A[n + i] * w * (d < 0 ? -1 : 1); for (let i = 0; i < 3; i++) T[i] = A[p + 4 + i] * (1 - w) + A[n + 4 + i] * w;
        if (k < 1) { const c0 = [B[j * 16 + 12], B[j * 16 + 13], B[j * 16 + 14]]; l = Math.hypot(...q); const qa = q.map((v) => v / l), pa = qrot(qa, c0).map((v, i) => v + T[i]), qb = [X[o], X[o + 1], X[o + 2], X[o + 3]], pb = qrot(qb, c0).map((v, i) => v + X[o + 4 + i]); let e = 0; for (let i = 0; i < 4; i++) e += qa[i] * qb[i]; for (let i = 0; i < 4; i++) q[i] = qb[i] * (1 - k) + qa[i] * k * (e < 0 ? -1 : 1); l = Math.hypot(...q); const v = qrot(q.map((z) => z / l), c0); for (let i = 0; i < 3; i++) T[i] = pb[i] * (1 - k) + pa[i] * k - v[i]; }
        l = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) X[o + i] = q[i] / l; for (let i = 0; i < 3; i++) X[o + 4 + i] = T[i]; }
      return api;
    },
    pos(b) { const j = I[b], o = j * 8, v = qrot([X[o], X[o + 1], X[o + 2], X[o + 3]], [B[j * 16 + 12], B[j * 16 + 13], B[j * 16 + 14]]); return [v[0] + X[o + 4], v[1] + X[o + 5], v[2] + X[o + 6]]; },
    q(b, q, p = api.pos(b)) { for (const n of [b, ...(RAMA[b] || [])]) { const o = I[n] * 8, r = qmul(q, [X[o], X[o + 1], X[o + 2], X[o + 3]]), l = Math.hypot(...r), v = qrot(q, [X[o + 4] - p[0], X[o + 5] - p[1], X[o + 6] - p[2]]); for (let i = 0; i < 4; i++) X[o + i] = r[i] / l; for (let i = 0; i < 3; i++) X[o + 4 + i] = v[i] + p[i]; } return api; },
    gira(b, ax, a) { return api.q(b, eje(ax, a)); },                                // gira el hueso y lo que cuelga de él
    mueve(v) { for (let j = 0; j < nb; j++) for (let i = 0; i < 3; i++) X[j * 8 + 4 + i] += v[i]; return api; },
    // lleva el extremo de un brazo o una pierna a `meta` doblando la articulación hacia `polo`
    alcanza(S, meta, polo, pierna = false) {
      const [a, b, c] = pierna ? [S + ' Thigh', S + ' Calf', S + ' Foot'] : [S + ' UpperArm', S + ' Forearm', S + ' Hand'], pa = api.pos(a), pb = api.pos(b), pc = api.pos(c), l1 = len(sub(pb, pa)), l2 = len(sub(pc, pb)), d0 = sub(meta, pa), D = clamp(len(d0), Math.abs(l1 - l2) + .02, (l1 + l2) * .995), dir = norm(d0);
      let pl = sub(polo, dir.map((v) => v * dot(polo, dir))); pl = norm(pl); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), codo = [0, 1, 2].map((i) => pa[i] + dir[i] * x + pl[i] * h), fin = [0, 1, 2].map((i) => pa[i] + dir[i] * D);
      api.q(a, entre(sub(pb, pa), sub(codo, pa))); api.q(b, entre(sub(api.pos(c), api.pos(b)), sub(fin, api.pos(b)))); return api;
    },
    puño(S, k = 1) { const s = S === 'L' ? 1 : -1, w = api.pos(S + ' Hand'), f = api.pos(S + ' Finger2'), th = api.pos(S + ' Finger0'), dir = norm(sub(f, w)), lado = norm(cross(dir, sub(th, w))), ax = norm(cross(lado, dir)); for (let i = 1; i < 5; i++) { api.gira(`${S} Finger${i}`, ax, s * 1.25 * k); api.gira(`${S} Finger${i}1`, ax, s * 1.3 * k); } return api; },
  }; return api;
}

const ROPA = `
void arruga(inout Surface s,vec4 n4,float k){ vec2 t=n4.xy*2.-1.; t.y=-t.y; s.normal=perturb(s.normal,vWP,vUV,vec3(t*k,sqrt(max(.05,1.-dot(t,t))))); }`;
// ropa ancha: se infla la malla una vez al montar (el pantalón de Mati es dos tallas más grande)
function viste(D, q) {
  const n = D.position.length / 3, P = new Float32Array(D.position), C = D.color, k = D.normal instanceof Int16Array ? 4 : 3, e = k === 4 ? 1 / 32767 : 1, N = new Float32Array(n * 3), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) N[i * 3 + j] = D.normal[i * k + j] * e;
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], zz = P[i * 3 + 2], z = Math.round(C[i * 4] / 16); let f = 0;
    if (q === 0 && z !== 8 && y < 1.03 && y > .12 && Math.abs(x) < .33 && !(z > 0 && z < 5)) {      // pernera: tubo ancho y liso alrededor del eje de la pierna, con pliegues que caen
      const s = x < 0 ? -1 : 1, cx = s * (.092 + .028 * sm(.9, .1, y)), cz = -.012 + .01 * sm(.6, .5, y), dx = x - cx, dz = zz - cz, r = Math.hypot(dx, dz) || 1e-4, a = Math.atan2(dz, dx * s), w = sm(.88, .74, y), R = (.128 - .012 * sm(.35, .14, y) + .010 * sm(.5, .4, y)) * (1 + (.035 + .05 * sm(.7, .2, y)) * Math.sin(a * 6 + y * 4 + s) + .03 * Math.sin(a * 11 - y * 7)), rr = r + (Math.max(R, r) - r) * w + .024 * (1 - w) * sm(1.03, .97, y);
      P[i * 3] = cx + dx / r * rr; P[i * 3 + 2] = cz + dz / r * rr; const ny = N[i * 3 + 1] * (1 - w), t = Math.cos(a * 6 + y * 4 + s) * .28 * w, ux = dx / r, uz = dz / r; N[i * 3] = ux - uz * t; N[i * 3 + 1] = ny; N[i * 3 + 2] = uz + ux * t; continue; }
    if (q === 0 && z > 0 && z < 5) f = .016 * sm(1.4, 1, y); else if (q === 1 && z !== 8 && (z > 0 || y < 1.03)) f = .009;
    for (let j = 0; j < 3; j++) P[i * 3 + j] += N[i * 3 + j] * f; }
  return { ...D, position: P, normal: N };
}
const SURF = `void surf(inout Surface s){ int z=int(vCol.r*255./16.+.5),q=int(vInst.x+.5); vec4 n4=texture(uBodyN,vUV); vec3 d=texture(uBody,vUV).rgb; float ao=vCol.g; s.ao=ao; vec3 o=vOP; bool pierna=o.y<1.03&&abs(o.x)<.33; float f=pow(max(d.g/.2159,.02),.6);
  if(q==0){                                   // Mati
    if(pierna&&o.y>.135&&z!=8){ float w=noise(vec3(o.x*30.,o.y*6.,o.z*30.)); s.albedo=vec3(.74,.71,.66)*mix(.62,1.,ao)*(.86+.2*w); s.rough=.9; s.sheen=.6; s.normal=normalize(s.normal+.55*vec3(noise(vec3(o.x*26.,o.y*5.+o.x*8.,o.z*26.))-.5,(noise(vec3(o.x*9.,o.y*9.,o.z*9.)+5.)-.5)*.6,noise(vec3(o.x*22.,o.y*6.,o.z*22.)+9.)-.5)); if(o.y>.93) s.albedo*=.8+.2*sin(atan(o.x,o.z)*90.); }
    else if(pierna&&(z==8||o.y<=.135)){ s.albedo=uTone[int(vInst.y+.5)].rgb*vec3(.19,.115,.075); s.rough=.5; s.sss=.6; float ti=abs(abs(o.x)-.135-(o.z-.10)*.12)-.018; if(o.y<.022||(o.y<.10&&o.z>.0&&o.z<.17&&abs(ti)<.012)){ s.albedo=vec3(.012); s.rough=.7; s.sss=0.; } }
    else if(z>0&&z<5){ s.albedo=vec3(.014,.014,.017)*(.5+f); s.rough=.82; s.sheen=.35; arruga(s,n4,1.5); if(!gl_FrontFacing) s.albedo*=.4; }
    else { s.albedo=d*uTone[int(vInst.y+.5)].rgb*mix(.75,1.,ao); s.rough=.44; s.sss=.6; arruga(s,n4,1.1); }
  } else {                                    // Álvaro: chupa de cuero burdeos con franjas, vaqueros y botas negras
    if(z==8||(pierna&&o.y<.26)){ s.albedo=vec3(.016,.015,.015); s.rough=.38; s.clear=.3; }
    else if(pierna){ float t=sin(o.x*900.+o.y*900.)*.5+.5; s.albedo=mix(vec3(.028,.048,.105),vec3(.075,.11,.19),smoothstep(.3,.8,noise(o*vec3(13.,5.,13.)))*.7+t*.12)*(.45+.6*f)*mix(.6,1.,ao); s.rough=.85; arruga(s,n4,1.4); if(o.y>.90) { s.albedo=vec3(.02,.012,.008); s.rough=.4; } }
    else { float fr=step(.0,.012-abs(abs(o.x)-.30))+step(0.,.010-abs(abs(o.x)-.335)); s.albedo=mix(vec3(.17,.010,.020),vec3(.8,.76,.7),clamp(fr,0.,1.))*(.55+.5*f); s.rough=.34; s.clear=.35; arruga(s,n4,1.9); s.normal=normalize(s.normal+.25*(vec3(noise(o*70.),noise(o*70.+7.),noise(o*70.+15.))-.5)); if(abs(o.x)<.006&&o.z>0.){ s.albedo=vec3(.6); s.metal=1.; s.rough=.3; } if(abs(o.x)>.545){ s.albedo=vec3(.018); s.rough=.5; s.clear=.1; } if(!gl_FrontFacing) s.albedo*=.4; }
  } }`;
const CARETA = `void surf(inout Surface s){ s.ao=vCol.g; if(vCol.r>.75){ s.albedo=texture(uFoto,vec3(vUV,vInst.x)).rgb; s.rough=.5; } else if(vCol.r>.25){ s.albedo=vec3(.42,.27,.145)*(.7+.5*noise(vOP*vec3(900.,60.,900.))); s.rough=.92; } else { s.albedo=vec3(.8); s.rough=.8; } }`;

// recorte cuadrado de cada imagen del repo (el mismo que usan las otras animaciones)
const CARAS = [['mati/hero.jpg', 200, 8, 170], ['alvaro/alvaro.jpg', 118, 48, 202]];
const imagen = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const CABEZA = [2, 0], TALLA = [[1.17, 1.05, 1.17], [1.04, 1.01, 1.04]];

export async function createAmigos(E, J, url) {
  const PK = J.pack, n = 2, u = J.bodies.objs[0].mat.u, mHead = J.root.children.find((c) => c !== J.bodies && c.objs)?.objs[0].mat, root = E.group();
  const fotos = E.tex({ width: 512, height: 512, layers: n, format: 'rgba8' }, { srgb: true, wrap: 'clamp' }), cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  const IM = await Promise.all(CARAS.map((c) => imagen(url(c[0])))); IM.forEach((im, i) => { const [, x, y, w] = CARAS[i]; g.fillStyle = '#eee'; g.fillRect(0, 0, 512, 512); g.imageSmoothingQuality = 'high'; if (im) g.drawImage(im, x, y, w, w, 0, 0, 512, 512); fotos.layer(i, cv, i === n - 1); });
  const ropa = E.mat({ name: 'amigos', color: [1, 1, 1], side: 'double', uniforms: { uBody: u.uBody, uBodyN: u.uBodyN, uTone: u.uTone }, glsl: ROPA, surf: SURF }), careta = E.mat({ name: 'amigos (careta)', color: [1, 1, 1], uniforms: { uFoto: fotos }, glsl: '', surf: CARETA });
  const C = CABEZA.map((h, i) => { const c = E.crew(PK, { count: 1, live: true, meshes: [{ geo: E.geo(viste(PK.data.body, i)), mat: ropa }, { geo: J.bodies.objs[1].geo, mat: careta }, { geo: 'head' + h, mat: mHead }] }); root.add(c); return c; });
  const P = C.map((c) => posador(PK, c.pose(0)));
  const api = {
    root, P, crews: C,
    set(i, o) { const c = C[i], q = c.state[0], r = { visible: true, scale: TALLA[i], ...o, data: [i, CABEZA[i], .3 + i * .3, 1] }; r.matrix = o.matrix || trs(m4(), o.pos || q.pos, [0, o.yaw ?? q.yaw, 0], r.scale); c.set(0, r); c.visible = c.state[0].visible; },
    hueso: (i, b, out = m4()) => C[i].joint(0, b, out),
    flush() { for (const c of C) if (c.visible) c.flush(); },
  };
  for (let i = 0; i < n; i++) { P[i].clip('idle', 0); api.set(i, { visible: false }); } api.flush(); return api;
}

// Muleta de Mati: caña de aluminio, empuñadura negra y su botón rojo. Origen en la empuñadura, la punta hacia -Y.
export function createMuleta(E) {
  const at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s)), root = E.group(), o = (g, m) => root.add(E.obj({ geo: E.geo(g), mat: E.mat(m), bounds: [0, -.4, 0, .7] }));
  o(merge([at(cylinder(.0115, .0115, .62, 14), [0, -.42, 0]), at(cylinder(.0085, .0085, .3, 14), [0, -.76, 0])]), { name: 'muleta (aluminio)', color: [.72, .74, .77], metal: 1, roughness: .28 });
  o(merge([at(cylinder(.021, .017, .16, 16), [0, -.04, 0]), at(cylinder(.015, .015, .02, 14), [0, -.55, 0]), at(cylinder(.013, .013, .02, 14), [0, -.70, 0]), at(cylinder(.013, .023, .06, 16), [0, -.915, 0])]), { name: 'muleta (goma)', color: [.012, .012, .013], roughness: .6 });
  o(at(sphere(.0165, 16, 10), [0, .045, 0]), { name: 'muleta (botón)', color: [.75, .01, .01], roughness: .2, emissive: [.9, .02, .01] }); return root;
}
// matriz con origen en p y el eje Y mirando a `arriba` (para poner la muleta en la mano)
export function apoyo(p, arriba, frente = [0, 0, 1], s = 1) { const y = norm(arriba), x = norm(cross(y, frente)), z = cross(x, y), m = m4(); m.set([...x.map((v) => v * s), 0, ...y.map((v) => v * s), 0, ...z.map((v) => v * s), 0, ...p, 1]); return m; }
export { eje, qrot, qmul, fromQT, mulM };
