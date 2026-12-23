// La pradera del campamento, al pie de la muralla sureste de la Ciudadela de Jaca: el césped de fuera del foso, con el baluarte y el Pirineo detrás.
//   const P = buildPradera(E, Jc)      Jc: buildJaca(E)
//   P.root                             césped de cerca, hierba suelta y la cordillera nevada del fondo: se añade junto a Jc.root
//   P.look                             la luz de aquí, con la forma de Jc.look (los materiales de Jaca llevan la luz dentro; lo que se planta encima necesita sol y sombra de verdad)
//   P.pos, P.yaw, P.mundo([a, y, b])   metros del campamento a mundo: a hacia la derecha de quien mira a la muralla, b hacia él · P.alto(a, b) altura del suelo · P.apunta(x, y, z, r) sombra nítida ahí
import { clamp, lerp, rng, smooth } from '../engine/math.js';
import { grid } from '../engine/shapes.js';
import { BULTO } from './amarres.js';

const SITIO = [-30, 48], YAW = .25, A0 = -17, A1 = 18, B0 = -6, B1 = 27;
// el mismo verde que el césped de Jaca (verdeDe, en ana/jaca.js), para que no se note dónde empieza el de cerca
const VERDE = `vec3 verde(vec2 p){ float g=noise(p/19.)*.55+noise(p/6.3+7.)*.45; vec3 v=mix(vec3(.066,.118,.022),vec3(.120,.158,.034),g); return mix(v,vec3(.155,.150,.052),smoothstep(.60,.86,noise(p/11.+31.))*.55)*vec3(.86,1.06,.86); }`;
const CESPED_S = `void surf(inout Surface s){ vec2 p=vWP.xz,q=vUV; float d=length(uCam-vWP),c=smoothstep(26.,3.,d),n1=noise(p*3.1),n2=noise(p*11.),n3=noise(p*46.),n4=noise(p*vec2(130.,60.)); vec3 v=verde(p)*(1.+(n1*.5+n2*.5-.5)*.8)*(1.+c*(n3*.6+n4*.6-.6)*.9); float ca=smoothstep(.60,.80,noise(p/2.3+3.)*.6+n1*.3+n3*.12); v=mix(v,vec3(.27,.215,.135)*(.75+.5*n3),ca*.42); s.albedo=v; s.rough=.95; s.ao=1.; s.sheen=.15; s.normal=bulto(s.normal,vWP,(n2*.02+n3*.008+n4*.004)*c); float b=min(min(q.x,1.-q.x),min(q.y,1.-q.y)); s.alpha=smoothstep(.02,.20,b+(noise(p*.45)-.5)*.10+(n1-.5)*.05); }`;
const HIERBA_V = `out vec3 vG; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=iMat[3].xyz,w=(uModel*vec4(c,1.)).xyz; float h=iData.x*smoothstep(24.,13.,length(uCam-w)),a=iData.y*6.2832,g=(sin(uTime*2.1+w.x*.5+w.z*.3)*.10+.05*sin(uTime*4.7+iData.y*20.))*aPos.y*aPos.y; vec2 r=vec2(cos(a),sin(a)); P=vec3(r.x*aPos.x+r.y*aPos.z+g,aPos.y,r.y*aPos.x-r.x*aPos.z+g*.5)*vec3(.055+h*.8,h,.055+h*.8); N=normalize(vec3(r.y*.45,1.,-r.x*.45)); vG=vec3(aPos.y,iData.zw); }`;
const HIERBA_S = `in vec3 vG; void surf(inout Surface s){ vec3 v=verde(vWP.xz)*mix(.75,1.25,vG.y); v=mix(v,vec3(.27,.22,.10),step(.93,vG.z)*.7); s.albedo=v*mix(.55,1.35,vG.x); s.rough=.75; s.sss=.7; s.ao=mix(.55,1.,vG.x); s.normal=normalize(vec3(0.,1.,0.)+.35*normalize(vN)); }`;

// ── el Pirineo nevado ── el relieve de Jaca acaba en los montes de delante; detrás asoma esta cordillera, inventada y algo más alta que la de verdad para que se vea por encima de la muralla
const CUMBRES_S = `void surf(inout Surface s){ vec3 p=vWP,n=normalize(vN); vec2 q=p.xz/1000.; float h=vUV.y,g=fbm(vec3(q*3.1,p.y/420.)),f=fbm(vec3(q*11.,p.y/110.)); vec3 b=normalize(n+vec3(g-.5,0.,f-.5)*1.1+vec3(f-.5)*.4); float nieve=smoothstep(.34,.54,h+(g-.5)*.42+(b.y-.6)*.55)*smoothstep(.42,.62,b.y+(f-.5)*.55),bosque=smoothstep(.34,.20,h+(g-.5)*.2); vec3 a=mix(vec3(.20,.175,.15)*(.6+.8*f),vec3(.045,.062,.030),bosque); a=mix(a,vec3(.62,.65,.71),nieve);
  vec3 c=a*(uSolC*max(dot(b,uSolD),0.)*.95+vec3(.36,.46,.66)*(.55+.45*b.y)); float t=length(p-uCam)*.001; vec3 T=exp(-vec3(.020,.028,.044)*t*1.15); s.albedo=vec3(0.); s.emissive=c*T+vec3(.50,.66,.92)*(1.-T)*mix(1.1,.75,h); }`;
function cumbres(E, Jc, pos) {
  const az = (x, y, s) => { const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }, cresta = (x, y) => { let q = 0, w = .5, f = 1, m = 1; for (let o = 0; o < 6; o++) { const r = 1 - Math.abs(az(x * f, y * f, o) * 2 - 1); q += r * r * w * m; m = clamp(r * 1.3, .3, 1); w *= .5; f *= 2.07; } return q; };
  const g = grid(320, 60, (u, v) => { const a = lerp(-1.5, 1.15, u), r = lerp(8600, 15500, v), x = pos[0] + Math.sin(a) * r, z = pos[2] - Math.cos(a) * r, e = Math.sin(Math.PI * Math.min(1, v * 1.25)) ** .8, k = .72 + .28 * Math.sin(a * 5.3 + 1.1) * Math.sin(a * 2.1 + .4); return [x, -120 + 3150 * e * k * (.22 + cresta(x / 3900, z / 3900)), z]; }); for (let i = 0; i < g.uv.length / 2; i++) g.uv[i * 2 + 1] = clamp((g.position[i * 3 + 1] + 120) / 2300);
  return E.obj({ geo: E.geo(g), cull: false, order: 50, mat: E.mat({ name: 'cumbres nevadas', unlit: true, side: 'double', cast: false, uniforms: { uSolD: Jc.sol.dir, uSolC: Jc.sol.color }, surf: CUMBRES_S }) });
}

export function buildPradera(E, Jc, { calvas = [], hierba = 30000 } = {}) {
  const s = Math.sin(YAW), c = Math.cos(YAW), pos = [SITIO[0], Jc.piso(...SITIO), SITIO[1]], root = E.group();
  const mundo = (p, o = [0, 0, 0]) => { const [a, y, b] = p; o[0] = pos[0] + a * c + b * s; o[1] = pos[1] + y; o[2] = pos[2] - a * s + b * c; return o; };
  // el suelo de Jaca va a saltos de 70 cm: aquí se alisa, y todo se apoya en el alisado
  const NA = 71, NB = 67, H = new Float32Array(NA * NB), da = (A1 - A0) / (NA - 1), db = (B1 - B0) / (NB - 1), W = [0, 0, 0]; { let G = H; for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) { mundo([A0 + i * da, 0, B0 + j * db], W); G[j * NA + i] = Jc.piso(W[0], W[2]) - pos[1]; } const X = new Float32Array(NA * NB); for (let k = 0; k < 6; k++) { for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) { let q = 0, w = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const m = clamp(i + x, 0, NA - 1), n = clamp(j + y, 0, NB - 1); q += G[n * NA + m]; w++; } X[j * NA + i] = q / w; } G.set(X); } for (let i = 0; i < H.length; i++) H[i] += .05; }
  const alto = (a, b) => { const u = clamp((a - A0) / da, 0, NA - 1.001), v = clamp((b - B0) / db, 0, NB - 1.001), i = u | 0, j = v | 0, x = u - i, y = v - j, k = j * NA + i; return (H[k] * (1 - x) + H[k + 1] * x) * (1 - y) + (H[k + NA] * (1 - x) + H[k + NA + 1] * x) * y; };
  root.pos = [...pos]; root.rot = [0, YAW, 0];
  root.add(E.obj({ geo: E.geo(grid(NA - 1, NB - 1, (u, v) => { const a = A0 + u * (A1 - A0), b = B0 + v * (B1 - B0); return [a, alto(a, b), b]; }, { flip: true })), order: 0, mat: E.mat({ name: 'césped del campamento', blend: 'alpha', cast: false, glsl: BULTO + VERDE, surf: CESPED_S }) }));
  { const R = rng(29), p = [], ix = [], M = new Float32Array(hierba * 16), D = new Float32Array(hierba * 4); for (let k = 0; k < 11; k++) { const x = (k / 5 - 1) * 1.1 + (R() - .5) * .3, z = R() * 1.7 - .85, o = p.length / 3; p.push(x - .05, 0, z, x + .05, 0, z, x + (R() - .5) * .5, .55 + R() * .45, z + (R() - .5) * .5); ix.push(o, o + 1, o + 2); }
    let n = 0; for (let i = 0; i < hierba * 3 && n < hierba; i++) { const a = A0 + 2 + R() * (A1 - A0 - 4), b = B0 + 1.5 + R() * (B1 - B0 - 3); if (R() > .30 + .70 * smooth(9, 1, Math.abs(a)) * smooth(-4, 6, b)) continue; if (calvas.some(([x, z, r]) => Math.hypot(a - x, b - z) < r * (.75 + .4 * R()))) continue; const o = n * 16; M[o] = M[o + 5] = M[o + 10] = M[o + 15] = 1; M[o + 12] = a; M[o + 13] = alto(a, b) - .008; M[o + 14] = b; D.set([.035 + .075 * R() * R() + (R() < .03 ? .08 : 0), R(), R(), R()], n * 4); n++; }
    root.add(E.obj({ geo: E.geo({ position: new Float32Array(p), normal: new Float32Array(p.length), index: new Uint16Array(ix) }), instances: M.subarray(0, n * 16), inst: D.subarray(0, n * 4), cull: false, bounds: [0, 0, 0, 1e4], mat: E.mat({ name: 'hierba del campamento', side: 'double', cast: false, glsl: VERDE, vert: HIERBA_V, surf: HIERBA_S }) })); }
  // luz: el sol de Jaca y un relleno suave de cielo por el lado del objetivo
  const F = Jc.sol.color, DS = Jc.sol.dir, sol = { pos: [0, 0, 0], target: [0, 0, 0], color: [...F], angle: 16, soft: .25, size: .9, shadow: true, focus: { c: [0, 0, 0], r: 13 }, on: 1 }, cielo = { pos: mundo([-16, 26, 40]), target: mundo([0, 1, 8]), color: [.30, .31, .345], angle: 30, soft: .6, size: 6, shadow: false, on: 1 };
  const apunta = (x, y, z, r) => { const f = sol.focus; f.c[0] = sol.target[0] = x; f.c[1] = sol.target[1] = y; f.c[2] = sol.target[2] = z; f.r = r; for (let i = 0; i < 3; i++) sol.pos[i] = f.c[i] + DS[i] * 100; };
  apunta(...mundo([0, 1, 6]), 13);
  const look = { ...Jc.look, lights: [sol, cielo], points: [], shadowFocus: sol.focus, fog: { ...Jc.look.fog }, post: { ...Jc.look.post, exposure: .46, contrast: .74 } };
  const todo = E.group(); todo.add(root, cumbres(E, Jc, pos));
  return { root: todo, look, pos, yaw: YAW, mundo, alto, apunta };
}
