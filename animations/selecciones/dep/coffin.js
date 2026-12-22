// El ataúd: caoba barnizada, molduras, asas de latón, balón dorado, bandera de la selección que se va y placa con epitafio.
import { BOX, half } from './coreo.js';
import { merge, tube, sphere, box, cylinder, at, transform, smoothNormals, card } from '../engine/shapes.js';
import { trs, m4 } from '../engine/math.js';

export const EPITAFIOS = ['Se fue como vivió: sin defender', 'Aquí yace la defensa', 'Murió de un contraataque', 'Descansa en paz, que corriendo no', 'El VAR confirmó el fallecimiento',
  'Jugaron como nunca, palmaron como siempre', 'Falleció en el calentamiento', 'No fue penalti. Fue peor', 'Sus amigos nunca le pasaban el balón', 'Pidió el cambio y no llegó', 'Lo suyo era el pádel', 'Se lesionó atándose las botas'];

const OUT = [...BOX.prof.map(([z, x]) => [x, z]), ...BOX.prof.slice().reverse().map(([z, x]) => [-x, z])];      // contorno visto desde arriba

// contorno × perfil [[saliente, altura],…]: cada cara con su canto vivo y las molduras suaves
function loft(prof, cap) {
  const n = OUT.length, p = [], N = [], u = [], ix = [], dir = [], sg = Math.sign(OUT.reduce((s, a, i) => { const b = OUT[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
  for (let i = 0; i < n; i++) { const a = OUT[i], b = OUT[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); dir.push([dz / l * sg, -dx / l * sg, l]); }
  const off = (i, d) => { const a = dir[(i + n - 1) % n], b = dir[i], k = 1 + a[0] * b[0] + a[1] * b[1]; return [OUT[i][0] + (a[0] + b[0]) / k * d, OUT[i][1] + (a[1] + b[1]) / k * d]; };
  const sn = prof.slice(1).map((q, k) => { const e = q[0] - prof[k][0], h = q[1] - prof[k][1], l = Math.hypot(e, h) || 1; return [h / l, -e / l]; });
  for (let i = 0; i < n; i++) { let v = 0;
    for (let k = 0; k < sn.length; k++) {
      const A = prof[k], B = prof[k + 1], mix = (q) => { const o = sn[q]; if (!o || o[0] * sn[k][0] + o[1] * sn[k][1] < .55) return sn[k]; const x = o[0] + sn[k][0], y = o[1] + sn[k][1], l = Math.hypot(x, y); return [x / l, y / l]; }, na = mix(k - 1), nb = mix(k + 1), o = p.length / 3, h = Math.hypot(B[0] - A[0], B[1] - A[1]);
      for (const [q, m, vv] of [[A, na, v], [B, nb, v + h]]) for (const [j, uu] of [[i, 0], [(i + 1) % n, dir[i][2]]]) { const w = off(j, q[0]); p.push(w[0], q[1], w[1]); N.push(dir[i][0] * m[0], m[1], dir[i][1] * m[0]); u.push(uu, vv); }
      sg < 0 ? ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); v += h;
    } }
  for (const [q, up] of cap) { const o = p.length / 3; for (let i = 0; i < n; i++) { const w = off(i, q[0]); p.push(w[0], q[1], w[1]); N.push(0, up, 0); u.push(w[1], w[0]); } for (let i = 1; i < n - 1; i++) (up > 0) === (sg < 0) ? ix.push(o, o + i, o + i + 1) : ix.push(o, o + i + 1, o + i); }
  return { position: new Float32Array(p), normal: new Float32Array(N), uv: new Float32Array(u), index: new Uint32Array(ix) };
}
const BASE = [[-.03, 0], [.012, 0], [.018, .006], [.018, .022], [.012, .030], [.004, .034], [.001, .046]], LID = [[0, .222], [-.006, .225], [-.006, .229], [.016, .231], [.022, .238], [.022, .248], [.016, .256], [.004, .262], [-.002, .272], [-.03, .300], [-.036, .312], [-.042, .315], [-.05, .322], [-.062, .326]];
const PROF = [...BASE, ...LID];

function brass() {
  const L = [], Z = [.68, 0, -.68];
  for (const s of [-1, 1]) for (const z of Z) {
    const x = (d, q) => s * (half(q) + d), a = z - .1, b = z + .1;
    const path = []; for (let i = 0; i <= 10; i++) { const k = i / 10, q = a - .02 + (b - a + .04) * k; path.push([x(.052, q), .135 - .012 * Math.sin(Math.PI * k), q]); } L.push(tube(path, .0105, 10));
    for (const q of [a, b]) { L.push(at(box(.012, .075, .042), x(.004, q), .145, q), tube([[x(.004, q), .152, q], [x(.03, q), .158, q], [x(.05, q), .15, q], [x(.053, q), .135, q]], .0085, 8)); for (const e of [-1, 1]) L.push(at(sphere(.0055, 8, 6), x(.011, q), .145 + e * .028, q)); }
    for (const e of [a - .024, b + .024]) L.push(at(sphere(.0145, 12, 8), x(.052, e), .135, e));
  }
  for (const [x, z] of OUT) { const k = Math.hypot(x, z), dx = x / k * .012, dz = z / k * .012; L.push(at(cylinder(.019, .019, .036, 12), x + dx * .5, .017, z + dz * .5), at(sphere(.0125, 10, 6), x - dx * .8, .3, z - dz * .8)); }
  // peana del balón, a los pies
  L.push(at(cylinder(.05, .036, .022, 28), 0, .336, .84), at(cylinder(.03, .034, .014, 24), 0, .352, .84));
  return merge(L.map((g) => ({ ...g, color: undefined })));
}

function flagGeo(z0, z1) {
  const NU = 72, NV = 60, p = [], u = [], ix = [], drop = .235;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const q = i / NU, z = z1 + (z0 - z1) * q, h = half(z), v = j / NV * 2 - 1, s = Math.sign(v) || 1;          // v: -1 (lado -X) … 1
    const top = h - .062, e1 = .034, e2 = .062, tot = top + e1 + e2 + .02 + drop; let d = Math.abs(v) * tot, x, y; const w = .5 + .5 * Math.sin(z * 9 + s);
    if (d < top) { x = d; y = .3295; } else if ((d -= top) < e1) { const k = d / e1; x = top + .034 * k; y = .3295 - .024 * k * k; } else if ((d -= e1) < e2) { const k = d / e2; x = top + .034 + .052 * k; y = .3055 - .043 * k; } else { d -= e2; const k = Math.min(1, d / .02); x = h + .0245 + .004 * k; y = .2625 - d; const f = Math.max(0, d - .015) / drop; x += f * (.009 + .017 * (Math.sin(z * 21 + s * 1.3 + Math.sin(z * 7) * 1.4) * .5 + .5)) - f * .006; y += f * f * .012 * w; }
    const wr = d < top ? .0012 * Math.sin(z * 34 + x * 11) * Math.sin(x * 23 - z * 5) : 0;
    p.push(s * x, y + .0022 + wr, z); u.push(q, j / NV);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1; ix.push(a, c, b, b, c, c + 1); }
  const g = { position: new Float32Array(p), uv: new Float32Array(u), index: new Uint32Array(ix) };
  return smoothNormals(g);
}

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function paintFlag(country) {
  const c = cv(1024, 720), g = c.getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(0, 0, 1024, 720);
  if (country?.flag) { g.save(); country.flag(g, 0, 0, 1024, 720); g.restore(); } else { ['#b01020', '#f0c010', '#b01020'].forEach((q, i) => { g.fillStyle = q; g.fillRect(0, [0, 180, 540][i], 1024, [180, 360, 180][i]); }); }
  // crespón negro en la esquina
  g.save(); g.translate(884, 150); g.fillStyle = '#0b0b0d'; for (const s of [-1, 1]) { g.save(); g.rotate(s * .32); g.beginPath(); g.moveTo(-13, 0); g.lineTo(13, 0); g.lineTo(17, 104); g.lineTo(0, 90); g.lineTo(-17, 104); g.fill(); g.restore(); g.beginPath(); g.ellipse(s * 27, -10, 27, 16, s * -.35, 0, 7); g.fill(); } g.beginPath(); g.arc(0, -4, 12, 0, 7); g.fill(); g.restore();
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 3; g.setLineDash([7, 5]); g.strokeRect(9, 9, 1006, 702);
  return c;
}
function paintPlaque(name, sub, epi) {
  const W = 1024, H = 512, c = cv(W, H), g = c.getContext('2d'), F = '"Playfair Display", Georgia, "Times New Roman", "DejaVu Serif", serif'; const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#e2b45a'); gr.addColorStop(.5, '#d8a548'); gr.addColorStop(1, '#c9953c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#3a2408'; g.lineWidth = 7; g.strokeRect(24, 24, W - 48, H - 48); g.lineWidth = 2.5; g.strokeRect(38, 38, W - 76, H - 76);
  for (const [x, y] of [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]]) { g.fillStyle = '#6b4712'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const line = (t, y, px, st, mx) => { let s = px; do g.font = `${st} ${s}px ${F}`; while (g.measureText(t).width > mx && (s -= 3) > 14); g.fillStyle = 'rgba(255,236,180,.55)'; g.fillText(t, W / 2, y + 2.5); g.fillStyle = '#241303'; g.fillText(t, W / 2, y); };
  line('D. E. P.', 146, 92, '700', 560); line(name.toUpperCase(), 268, 118, '700', W - 150); if (sub) line(sub, 334, 40, '400', W - 170); line(`«${epi}»`, 424, 54, 'italic 400', W - 130); return c;
}

export function buildCoffin(E, { country, name, sub, epitafio }) {
  const g = E.group();
  const wood = E.mat({ name: 'caoba', color: [1, 1, 1], roughness: .34, glsl: `
vec3 caoba(vec3 p,vec3 n,out float poro){ vec3 a=abs(n); vec2 q=a.y>.6?p.xz:a.x>.6?vec2(p.y*1.2+3.,p.z):vec2(p.x+7.,p.y); if(a.z>.75) q=vec2(p.y+11.,p.x*1.4);
 float w=fbm(vec2(q.x*7.,q.y*1.1))*2.4; float r=.5+.5*sin((q.x*34.+w*5.)); float f=noise(vec2(q.x*420.,q.y*9.+w)); float m=fbm(vec2(q.x*24.+w,q.y*2.2)); poro=smoothstep(.62,.95,noise(vec2(q.x*760.,q.y*22.)));
 float ch=.75+.5*noise(vec2(q.x*3.,q.y*6.5+w)); vec3 c=mix(vec3(.030,.0068,.0032),vec3(.158,.036,.0125),clamp(m*.75+r*.25,0.,1.)); c*=mix(.8,1.15,f)*ch; return c*(1.-.45*poro); }`,
    surf: `void surf(inout Surface s){ float po; s.albedo=caoba(vOP,normalize(vN),po)*1.15; s.rough=.36+.15*po; s.clear=1.; s.normal=normalize(s.normal+.012*(vec3(noise(vOP*19.),noise(vOP*19.+7.),noise(vOP*19.+13.))-.5)); s.ao=mix(.55,1.,smoothstep(.225,.232,vOP.y)+1.-smoothstep(.2,.224,vOP.y)); s.ao*=mix(.6,1.,smoothstep(.03,.07,vOP.y)+1.-smoothstep(.022,.034,vOP.y)); }` });
  const gold = E.mat({ name: 'latón', color: [.86, .56, .2], metalness: 1, roughness: .2, surf: `void surf(inout Surface s){ float g=noise(vOP*70.); s.rough=.17+.16*g*g; s.albedo*=mix(.72,1.05,noise(vOP*24.)); }` });
  g.add(E.obj({ geo: loft(PROF, [[[-.062, .326], 1], [[-.03, 0], -1]]), mat: wood }), E.obj({ geo: brass(), mat: gold }));
  // balón dorado: pentágonos y costuras a partir de los 12 vértices del icosaedro
  const ball = E.mat({ name: 'balón dorado', color: [.9, .6, .2], metalness: 1, roughness: .2, glsl: `
const float K=.5257311,L=.8506508; vec3 ico(int i){ return i<4?vec3(0.,(i&1)==0?K:-K,(i&2)==0?L:-L):i<8?vec3((i&1)==0?K:-K,(i&2)==0?L:-L,0.):vec3((i&2)==0?L:-L,0.,(i&1)==0?K:-K); }`,
    surf: `void surf(inout Surface s){ vec3 n=normalize(vOP-vec3(0.,.4275,.84)); float a=-1.,b=-1.,c=-1.; for(int i=0;i<12;i++){ float d=dot(n,ico(i)); if(d>a){ c=b; b=a; a=d; } else if(d>b){ c=b; b=d; } else if(d>c) c=d; } float pe=a-.5*(b+c)*.5-.655; float e=min(abs(pe),pe<0.?abs(b-c)*.6+max(0.,.0):1.); float seam=smoothstep(.0,.022,e); s.albedo*=pe>0.?vec3(.32,.26,.2):vec3(1.); s.rough=pe>0.?.42:.16; s.ao=mix(.35,1.,seam); s.rough=mix(.6,s.rough,seam); }` });
  g.add(E.obj({ geo: at(sphere(.075, 40, 24), 0, .4275, .84), mat: ball }));
  const fm = E.mat({ name: 'bandera', map: E.tex(paintFlag(country), { wrap: 'clamp' }), color: [.86, .86, .86], roughness: .72, side: 'double', surf: `void surf(inout Surface s){ vec2 w=vUV*vec2(900.,640.); float t=sin(w.x*3.14159)*sin(w.y*3.14159); float fd=1.-smoothstep(150.,500.,length(uCam-vWP)*60.); s.albedo*=1.-.12*fd*(.5+.5*t); s.sheen=.35; s.rough=.62; float hd=smoothstep(.27,.1,vOP.y); s.ao=mix(1.,.72,hd*(.5+.5*sin(vOP.z*21.))); }` });
  g.add(E.obj({ geo: flagGeo(-.72, .66), mat: fm }));
  const pm = E.mat({ name: 'placa', map: E.tex(paintPlaque(name, sub, epitafio), { wrap: 'clamp' }), metalness: 1, roughness: .3, surf: `void surf(inout Surface s){ float ink=1.-smoothstep(.02,.12,lum(s.albedo)); s.metal=1.-ink; s.rough=mix(.26+.1*noise(vUV*vec2(900.,8.)),.7,ink); }` });
  const m = m4(), front = transform(card(.3, .15), trs(m, [0, .135, 1.0225], [0, 0, 0], 1)), lid = transform(card(.262, .131), trs(m4(), [0, .3275, -.875], [-Math.PI / 2, 0, 0], 1));
  g.add(E.obj({ geo: merge([front, lid]), mat: pm }), E.obj({ geo: merge([transform(box(.316, .166, .006), trs(m4(), [0, .135, 1.0192], [0, 0, 0], 1)), transform(box(.274, .002, .143), trs(m4(), [0, .3263, -.875], [0, 0, 0], 1))]), mat: gold }));
  return g;
}
