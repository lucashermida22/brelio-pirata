// Copa Lerelio: dos muletas cruzadas y una rótula sujetan una copa de dos asas sobre un aro de malaquita. Diseño propio.
// Mide 0,60 m. buildTrophy trae la copa («cup») y el podio con frontal de LED («stage»); podium es la altura de la tarima.
import { grid, sphere, sweep, merge, transform, box, tube, plane, card } from '../engine/shapes.js';
import { trs, m4, hex, clamp } from '../engine/math.js';

const TAU = Math.PI * 2, GRIP = .455;
const M = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => trs(m4(), p, r, typeof s === 'number' ? [s, s, s] : s);
const kind = (g, k) => { const n = g.position.length / 3, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) u[i * 2] = k; return { ...g, uv2: u, uv: g.uv || new Float32Array(n * 2) }; };
// curva suave por puntos (Catmull-Rom centrípeta, sin rizos en los codos)
function smoothPath(P, n) {
  const D = P[0].length, T = [0]; for (let i = 1; i < P.length; i++) T.push(T[i - 1] + Math.sqrt(Math.hypot(...P[i].map((v, k) => v - P[i - 1][k])) + 1e-9)); const out = [];
  for (let q = 0; q < n; q++) { const t = T[T.length - 1] * q / (n - 1); let i = 0; while (i < P.length - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], x = clamp((t - T[i]) / h), a = P[i], b = P[i + 1], pa = P[Math.max(0, i - 1)], pb = P[Math.min(P.length - 1, i + 2)], ta = T[i + 1] - T[Math.max(0, i - 1)], tb = T[Math.min(P.length - 1, i + 2)] - T[i];
    out.push(Array.from({ length: D }, (_, k) => { const m0 = (b[k] - pa[k]) / ta * h, m1 = (pb[k] - a[k]) / tb * h, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a[k] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * b[k] + (x3 - x2) * m1; })); }
  return out;
}
const turn = (prof, seg, lobes) => { const g = grid(seg, prof.length - 1, (u, v) => { const [r, y] = prof[Math.round(v * (prof.length - 1))], a = u * TAU, k = lobes ? lobes(r, y, a) : r; return [Math.sin(a) * k, y, Math.cos(a) * k]; }, { closeU: true }); for (let i = 0; i < g.normal.length; i += 3) { const l = Math.hypot(g.normal[i], g.normal[i + 1], g.normal[i + 2]) || 1; g.normal[i] /= l; g.normal[i + 1] /= l; g.normal[i + 2] /= l; } return g; };

// grabados: alturas en un lienzo → mapa de normales. Fila de arriba: friso de la copa; fila de abajo: aro de la base
function engraving() {
  const W = 2048, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (s, x, y, z, w) => { g.font = `700 ${z}px Georgia, "Times New Roman", "Liberation Serif", serif`; g.fillText(s, x, y, w); };
  const plaster = (x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 3; g.beginPath(); g.roundRect(-r, -r * .36, r * 2, r * .72, r * .36); g.stroke(); g.fillRect(-r * .33, -r * .24, r * .66, r * .48); for (const q of [-.72, -.5, .5, .72]) for (const w of [-.14, .14]) { g.beginPath(); g.arc(q * r, w * r, r * .055, 0, 7); g.fill(); } g.restore(); };
  const leaf = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -l * .32, l, 0); g.quadraticCurveTo(l * .5, l * .32, 0, 0); g.fill(); g.restore(); };
  for (let k = 0; k < 2; k++) { const x = k * W / 2; text('CAMPEONES DE LA PACHANGA', x + W / 4 + 28, 64, 50, 740); plaster(x + 34, 64, 42, .785); plaster(x + 34, 64, 42, -.785); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const w of [-1, 1]) leaf(x + 34 + s * (52 + i * 15), 64 + w * 4, (s > 0 ? 0 : Math.PI) + w * .8 * s, 24); }
  g.lineWidth = 4; for (const y of [9, 119]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let i = 0; i < 128; i++) { g.beginPath(); g.arc(i * 16 + 8, 18, 3, 0, 7); g.arc(i * 16 + 8, 110, 3, 0, 7); g.fill(); }
  for (let k = 0; k < 4; k++) { text('COPA LERELIO', (k + .5) * W / 4, 193, 74, 420); leaf(k * W / 4 + 4, 193, 0, 22); leaf(k * W / 4 - 4, 193, Math.PI, 22); }
  const s = g.getImageData(0, 0, W, H).data, h = new Float32Array(W * H), b = new Float32Array(W * H); for (let i = 0; i < W * H; i++) h[i] = s[i * 4] / 255;
  for (let q = 0; q < 2; q++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = y * W + ((x + W - 1) % W), r = y * W + ((x + 1) % W); b[i] = (h[l] + 2 * h[i] + h[r]) / 4; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; h[i] = (b[Math.max(0, y - 1) * W + x] + 2 * b[i] + b[Math.min(H - 1, y + 1) * W + x]) / 4; } }
  const d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, gx = (h[y * W + ((x + 1) % W)] - h[y * W + ((x + W - 1) % W)]) * 2.6, gy = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) * 2.6, l = 1 / Math.sqrt(gx * gx + gy * gy + 1); d[i * 4] = (-gx * l * .5 + .5) * 255; d[i * 4 + 1] = (-gy * l * .5 + .5) * 255; d[i * 4 + 2] = l * 255; d[i * 4 + 3] = h[i] * 255; }
  return { width: W, height: H, data: d, format: 'rgba8' };
}

function crutch() {      // muleta de las de toda la vida, 25 cm, en pie sobre su taco
  const rod = (P, r, n = 18) => tube(smoothPath(P, n), r, 10), L = [];
  for (const s of [-1, 1]) L.push(rod([[s * .0035, .075, 0], [s * .010, .115, 0], [s * .0195, .165, 0], [s * .0225, .205, 0], [s * .021, .243, 0]], .0036, 22));
  L.push(rod([[0, .012, 0], [0, .06, 0], [0, .112, 0]], .0048, 5), transform(sphere(1, 20, 12), M([0, .010, 0], [0, 0, 0], [.0085, .010, .0085])), rod([[-.021, .178, 0], [-.007, .1785, 0], [.007, .1785, 0], [.021, .178, 0]], .0058, 8));
  L.push(transform(sphere(1, 28, 14), M([0, .248, 0], [0, 0, 0], [.031, .0085, .0088]))); for (const y of [.085, .098, .110]) L.push(transform(sphere(1, 12, 8), M([0, y, .0045], [0, 0, 0], [.0028, .0028, .0022])));
  return merge(L);
}

export function buildTrophy(E, { S, podium = true, colors = S?.led } = {}) {
  const G = [], gold = (g) => G.push(kind(g, 0));
  gold(turn(smoothPath([[0, .0005], [.086, .0005], [.0925, .002], [.0935, .006], [.0900, .0095], [.0872, .0105]], 18), 72));
  G.push(kind(turn(smoothPath([[.0872, .0105], [.0885, .016], [.0865, .034], [.0825, .050], [.0800, .0535]], 14), 72), 1));
  gold(turn(smoothPath([[.0800, .0535], [.0822, .0555], [.0818, .058], [.0785, .0590]], 8), 72));
  G.push(kind(turn([[.0785, .0590], [.0775, .0660], [.0765, .0735], [.0755, .0810]], 72), 3));
  gold(turn(smoothPath([[.0755, .0810], [.0782, .0826], [.0778, .0848], [.070, .0868], [.052, .0905], [.036, .098], [.025, .110], [.019, .126], [.0165, .150], [.0150, .200], [.0165, .250], [.0205, .278], [.030, .292], [.0335, .297], [.030, .303], [.022, .306]], 60), 56));
  const lob = (r, y, a) => r * (1 + .040 * Math.pow(Math.abs(Math.cos(a * 10)), .7) * clamp((y - .306) / .02) * clamp((.418 - y) / .035));
  gold(turn(smoothPath([[.022, .306], [.046, .3135], [.070, .331], [.0865, .362], [.0935, .400], [.0950, .4215], [.0985, .4235], [.0985, .4275], [.0955, .4295]], 52), 160, lob));
  G.push(kind(turn([[.0955, .4295], [.0962, .4500], [.0972, .4720], [.0985, .4960], [.0998, .5160]], 96), 2));
  gold(turn(smoothPath([[.0998, .5160], [.1030, .5178], [.1030, .5218], [.1005, .5240], [.1025, .545], [.1085, .568], [.1190, .5855], [.1250, .5915], [.1262, .5965], [.1225, .5995], [.1165, .5950], [.1055, .568], [.0985, .530], [.0945, .450], [.0880, .390], [.066, .345], [.03, .330], [0, .328]], 72), 96));
  // rosetas del cáliz y tapa bajo la copa
  for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; gold(transform(sphere(1, 10, 6), M([Math.sin(a) * .0985, .5198, Math.cos(a) * .0985], [0, a, 0], [.0052, .0036, .0035]))); }
  // muletas cruzadas, por delante y por detrás del fuste
  const cr = crutch(); for (const s of [-1, 1]) for (const f of [0, 1]) gold(transform(cr, M([s * .0745, .0795, (f ? -1 : 1) * (.0225 + (s > 0 ? .0062 : 0))], [0, f ? Math.PI : 0, (f ? -1 : 1) * s * .575])));
  // la rótula: abombada, con su cresta, y una tirita en cruz por cada lado
  for (const f of [1, -1]) {
    gold(transform(grid(40, 26, (u, v) => { const a = u * TAU, b = v * Math.PI, sb = Math.sin(b), x = sb * Math.sin(a), y = Math.cos(b), z = sb * Math.cos(a), k = 1 + .10 * Math.max(0, -y) * (1 - Math.abs(x)) + .05 * Math.cos(a * 2); return [x * .0325 * k * (1 + .10 * y), y * .0355 * (y < 0 ? 1.16 : .96), z * .0140 * (1 + .10 * Math.exp(-x * x * 30))]; }, { flip: true }), M([0, .2015, f * .0335])));
    for (const q of [-1, 1]) G.push(kind(transform(grid(16, 8, (u, v) => { const x = (u - .5) * 2, y = (v - .5) * 2, r = Math.hypot(x * .024, y * .0062); const e = Math.pow(Math.max(Math.abs(x), 0), 6), w = y * .0066 * Math.sqrt(Math.max(0, 1 - e * .9)); return [x * .0215, w, .0156 * Math.sqrt(Math.max(0, 1 - x * x * .44 - y * y * .03)) - .0148 + (q > 0 ? .0007 : 0)]; }, { flip: false }), M([0, .2025, f * .0492], [0, f > 0 ? 0 : Math.PI, q * .785])), 4));
  }
  // asas: suben desde la panza, se abren y rematan en voluta
  const P = smoothPath([[.0850, .358, 0], [.108, .352, 0], [.142, .371, 0], [.168, .415, 0], [.178, .468, 0], [.166, .517, 0], [.138, .541, 0], [.112, .532, 0], [.1035, .512, 0], [.113, .497, 0], [.1245, .5025, 0], [.1245, .5125, 0], [.1185, .5145, 0]], 90), oval = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return [Math.cos(a) * .0092, Math.sin(a) * .0066]; });
  const hnd = sweep(oval, P, { closed: true, scale: (t) => (.72 + .55 * Math.sin(Math.PI * clamp(t * 1.25))) * (1 - .62 * clamp((t - .72) / .28)) }); for (let i = 0; i < hnd.normal.length; i += 3) { const l = Math.hypot(hnd.normal[i], hnd.normal[i + 1], hnd.normal[i + 2]) || 1; hnd.normal[i] /= l; hnd.normal[i + 1] /= l; hnd.normal[i + 2] /= l; }
  for (const s of [0, Math.PI]) { gold(transform(hnd, M([0, 0, 0], [0, s, 0]))); const k = s ? -1 : 1; for (const [x, y, r] of [[.0875, .358, .0115], [.1185, .5118, .0062], [.1035, .5195, .0070]]) gold(transform(sphere(1, 18, 12), M([k * x, y, 0], [0, 0, 0], [r, r, r * 1.05]))); for (let i = 0; i < 5; i++) { const q = P[14 + i * 9]; gold(transform(sphere(1, 10, 8), M([k * (q[0] + .006), q[1], 0], [0, 0, 0], .0042 - i * .0004))); } }
  const tex = E.tex(engraving(), { srgb: false, aniso: 16 });
  const mat = E.mat({
    name: 'copa', color: [1, .73, .32], metalness: 1, roughness: .13, uniforms: { uEng: tex, uFoco: .9 },
    surf: `void surf(inout Surface s){ int k=int(vUV2.x+.5); float px=length(fwidth(vOP)), fine=clamp(1.-px*900.,0.,1.);
  vec3 q=vOP; float smudge=smoothstep(.45,.8,fbm(q*vec3(46.,38.,46.)));
  if(k==1){ // malaquita pulida: anillos de crecimiento deformados
    float a=atan(q.x,q.z); vec3 w=vec3(q.x,q.y*1.4,q.z)*34.; float f=fbm(w)*2.1+fbm(w*.43+7.)*1.6; float d=length(vec2(sin(a*3.+f*.8)*.6,q.y*26.+f)); float b=.5+.5*sin(d*17.+f*5.), c=.5+.5*sin(d*43.+f*9.);
    s.albedo=mix(vec3(.0025,.050,.028),vec3(.035,.36,.19),pow(b,1.5)*.75+c*.18); s.albedo=mix(s.albedo,vec3(.10,.55,.34),pow(b,9.)*.5); s.metal=0.; s.rough=.22; s.clear=1.; s.normal=normalize(s.normal+(vec3(noise(q*90.),noise(q*90.+9.),noise(q*90.+21.))-.5)*.012); return; }
  vec3 n=s.normal; float sc=noise(vec3(q.x*2600.,q.y*110.,q.z*2600.))+noise(vec3(q.x*180.,q.y*2300.,q.z*240.)+5.); n+=(sc-1.)*.030*fine*vec3(.6,1.,.6)*vec3(sign(sin(q.x*999.)),1.,1.);
  n+=(vec3(noise(q*31.),noise(q*31.+5.),noise(q*31.+11.))-.5)*.020;      // martillado a mano, casi imperceptible
  s.rough=.085+.10*smudge+.05*sc*fine; float dk=0.;
  if(k==2||k==3){ vec2 uv=k==2?vec2(vUV.x+.2637,(1.-vUV.y)*.5):vec2(vUV.x+.125,.5+(1.-vUV.y)*.5); vec4 t=texture(uEng,uv); vec3 tn=t.xyz*2.-1.; n=perturb(normalize(n),vWP,uv,vec3(tn.xy*1.3,tn.z)); dk=1.-smoothstep(.25,.9,t.a); s.rough=mix(s.rough,.42,dk); s.ao=mix(1.,.45,dk); }
  if(k==4){ float pad=smoothstep(.17,.155,abs(vUV.x-.5)); vec2 hh=fract(vec2(vUV.x*22.,vUV.y*5.))-.5; s.albedo=mix(vec3(.50,.010,.018),vec3(.80,.74,.66),pad); s.albedo*=1.-.6*smoothstep(.2,.1,length(hh))*(1.-pad); s.albedo=mix(vec3(1.,.66,.25),s.albedo,smoothstep(.0,.10,min(vUV.y,1.-vUV.y))); s.metal=1.-smoothstep(.06,.10,min(vUV.y,1.-vUV.y)); s.rough=.2; s.clear=1.; s.normal=normalize(n); return; }
  s.normal=normalize(n); s.albedo=mix(vec3(1.,.62,.205),vec3(.36,.20,.06),dk*.75); s.albedo*=mix(1.,.90,smudge); s.metal=1.;
  vec3 R=reflect(normalize(vWP-uCam),s.normal); float az=atan(R.x,R.z), wd=.012+s.rough*.10; float ring=smoothstep(wd,0.,abs(R.y-.42)-.035)*smoothstep(.10,.22,abs(fract(az*3.8197)-.5)+.12)+.6*smoothstep(wd*1.6,0.,abs(R.y-.12)-.02)+.35*smoothstep(-.1,-.9,R.y);
  s.emissive+=s.albedo*ring*uFoco*(1.-dk)*s.ao; }`,
  });
  // «cup» es lo que cogen las manos: su origen está entre las dos asas, así la matriz de las manos la coloca sola
  const root = E.group(), cup = E.group(), inner = E.group({ pos: [0, -GRIP, 0] }); inner.add(E.obj({ geo: merge(G), mat })); cup.add(inner);
  // dos cintas con los colores del campeón, atadas a las asas
  const C = colors || [hex('#c8102e'), hex('#ffc400')], rib = [], N = 26; for (const s of [-1, 1]) for (const f of [0, 1]) { const g = grid(4, N, (u, v) => [s * (.180 + (u - .5) * .024 * (.45 + .55 * clamp(v * 6)) + f * .006), .455 - v * (.30 - f * .06), .012 + f * .020]); const uv2 = new Float32Array(g.position.length / 3 * 2); for (let i = 0; i < uv2.length / 2; i++) { uv2[i * 2] = f + (s > 0 ? 0 : 1); uv2[i * 2 + 1] = s; } rib.push({ ...g, uv2 }); }
  const rm = E.mat({ name: 'cintas', side: 'double', roughness: .42, uniforms: { uA: C[0], uB: C[1], uWind: .5 }, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float v=uv.y,k=v*v,f=aUV2.x*.55; float w=uTime*3.1+f-v*6.; P.z+=(sin(w)*.030+sin(w*2.3+1.)*.012)*k*(.4+uWind)+.030*sin(v*9.+f)*v; P.x+=sin(w*.8+2.)*.022*k*(.4+uWind)+aUV2.y*.02*sin(v*7.+f)*v; float dz=cos(v*9.+f)*.27*v+cos(w)*-.18*k; if(v>0.) N=normalize(vec3(.25*sin(v*11.+f+uv.x*2.),dz,1.)); }`,
    surf: `void surf(inout Surface s){ float two=mod(vUV2.x+.5,2.); s.albedo=two<1.?uA:uB; s.albedo*=.92+.08*sin(vUV.y*900.); if(abs(vUV.x-.5)>.44) s.albedo=mix(s.albedo,vec3(1.,.72,.3),.7); if(vUV.y>.985-abs(vUV.x-.5)*.06) discard; s.sheen=.6; s.rough=.38; }` });
  for (const s of [-1, 1]) for (const [y, a, b, c] of [[.455, .0155, .010, .0150], [.4525, .008, .0075, .021]]) { const g = transform(sphere(1, 18, 12), M([s * .1775, y, .004], [0, 0, 0], [a, b, c])), n = g.position.length / 3; g.uv.fill(0); for (let i = 0; i < n; i++) g.uv[i * 2] = .5; const u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = y < .454 ? 1 : 0; u[i * 2 + 1] = 0; } rib.push({ ...g, uv2: u }); }   // el nudo
  inner.add(E.obj({ geo: merge(rib), mat: rm, bounds: [0, .3, 0, .4] }));
  const P1 = podium ? buildPodium(E, { colors: colors && [colors[0], colors[1] || colors[0]], ...(podium === true ? {} : podium) }) : null, h = P1 ? P1.top : 0; if (P1) root.add(P1.root); root.add(cup); cup.pos = [0, h + GRIP, 0];
  return {
    root, cup, stage: P1, podium: h, height: .6, gripY: GRIP, grip: [[-.176, .455, 0], [.176, .455, 0], [-.085, .03, 0], [.085, .03, 0]],      // asas (izq. y dcha. de quien mira) y base, para las manos
    setColors(a, b) { rm.u.uA = a; rm.u.uB = b || a; P1?.setColors([a, b || a]); }, set({ wind }) { if (wind !== undefined) rm.u.uWind = wind; }, update() {},
  };
}

// Podio: tarima negra brillante con escalón, cantos de luz y frontal de LED que recorre el texto
export function buildPodium(E, { w = 9, d = 3, h = .62, text = 'CAMPEONES', colors } = {}) {
  const root = E.group(), geos = [], K = (g, k) => { geos.push(kind(g, k)); }, r = .03;
  K(transform(box(w, .05, d), M([0, h - .025, 0])), 0); K(transform(box(w - .12, h - .05, d - .16), M([0, (h - .05) / 2, -.02])), 1);
  K(transform(box(w * .62, .05, .62), M([0, h * .5 - .025, d / 2 + .31])), 0); K(transform(box(w * .62 - .1, h * .5 - .05, .54), M([0, (h * .5 - .05) / 2, d / 2 + .29])), 1);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const y = h / 3 * (i + 1); K(transform(box(.32, .04, 1.3), M([s * (w / 2 + .16 + (1 - i) * .32), y - .02, -.2])), 0); K(transform(box(.32, y - .04, 1.24), M([s * (w / 2 + .16 + (1 - i) * .32), (y - .04) / 2, -.2])), 1); }
  for (const [y, z, l] of [[h - .056, d / 2 - .062, w - .1], [h * .5 - .056, d / 2 + .562, w * .62 - .08]]) K(transform(box(l, .012, .012), M([0, y, z])), 2);
  const top = E.mat({ name: 'podio', color: [.012, .013, .016], roughness: .12, uniforms: { uCol: hex('#ffcf5a') }, surf: `void surf(inout Surface s){ int k=int(vUV2.x+.5); if(k==2){ s.albedo=vec3(0.); s.emissive=uCol*7.; return; }
    if(k==1){ s.albedo=vec3(.010); s.rough=.55; vec2 q=vec2(vOP.x+vOP.z,vOP.y)*vec2(3.3,1.); s.rough+=.1*noise(q*40.); return; }
    float a=atan(vOP.x,vOP.z+.2),rr=length(vOP.xz+vec2(0.,.2)); float ray=smoothstep(.48,.5,abs(fract(a*16./6.28318)-.5)*1.); float g=smoothstep(.004,0.,abs(rr-1.15)-.012)+smoothstep(.004,0.,abs(rr-.55)-.02); if(s.normal.y>.7){ s.albedo=mix(vec3(.010,.011,.014),vec3(.85,.55,.18),clamp(g,0.,1.)); s.metal=clamp(g,0.,1.); s.rough=mix(.09+.16*smoothstep(.4,.8,fbm(vOP.xz*5.)),.25,s.metal); s.clear=1.; } else { s.albedo=vec3(.55,.36,.12); s.metal=1.; s.rough=.28; } }` });
  root.add(E.obj({ geo: merge(geos), mat: top }));
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const g = c.getContext('2d'), lh = h * .5 - .09; let cols = colors || [hex('#0d2f8c'), hex('#1b63d6')];
  const paint = (s) => { const css = (v) => `rgb(${v.map((x) => Math.round(255 * Math.pow(clamp(x), 1 / 2.2))).join(',')})`; const q = g.createLinearGradient(0, 0, 2048, 0); q.addColorStop(0, css(cols[0])); q.addColorStop(.5, css(cols[1] || cols[0])); q.addColorStop(1, css(cols[0])); g.fillStyle = q; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#fff'; g.font = '400 104px Anton, "Arial Narrow", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const u = s + '  ★  '; for (let i = 0; i < 4; i++) { g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.fillText(u, 256 + i * 512, 70, 500); g.restore(); } };
  paint(text); const tx = E.tex(c, { srgb: true, aniso: 16 });
  const led = E.mat({ name: 'podio-led', color: [.01, .01, .01], roughness: .35, uniforms: { uT: tx, uSz: [w * .62 - .14, lh], uGain: 3.4, uRep: 1 }, surf: `void surf(inout Surface s){ vec2 sz=vUV2.x>.5?uSz*vec2(1.5806,1.):uSz; vec2 uv=vec2(vUV.x*uRep*.5*sz.x/uSz.x*(uSz.y/sz.y)+uTime*.045,vUV.y); vec2 p=vUV*sz/.0085; vec2 fw=fwidth(p); vec3 col=texture(uT,(vec2(uv.x,(floor(vUV.y*sz.y/.0085)+.5)*.0085/sz.y))).rgb; if(max(fw.x,fw.y)>.6) col=texture(uT,uv).rgb;
    vec2 q=fract(p)-.5; float dt=smoothstep(.42,.30,length(q))*2.1; dt=mix(dt,1.,clamp(max(fw.x,fw.y)*1.6-.25,0.,1.)); s.emissive=col*uGain*dt*(.96+.04*sin(uTime*40.+vUV.y*30.)); s.albedo=vec3(.012); s.rough=.3; }` });
  const p1 = kind(transform(card(w * .62 - .14, lh), M([0, h * .25 - .02, d / 2 + .572])), 0), p2 = kind(transform(card((w * .62 - .14) * 1.5806, lh), M([0, h * .75 - .015, d / 2 - .058])), 1); root.add(E.obj({ geo: merge([p2, p1]), mat: led }));
  return { root, w, d, h, top: h, points: [], setText(s) { paint(s); tx.update(c); }, setColors(L) { cols = L; paint(text); tx.update(c); }, update() {} };
}
