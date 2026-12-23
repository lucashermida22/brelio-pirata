// Dos personas sentadas de espaldas en el muro del prado, con una manta a medias. Cuerpos genéricos de Rocketbox (MIT), vistos siempre por detrás: no retratan a nadie.
//   const D = await buildDos(E)      D.root · D.paso(v) segundo de la escena · D.sitio { pos, yaw }
// La manta se cae de verdad: tools/rapitan_manta.js la simula sobre estos dos cuerpos y guarda cómo queda (assets/rapitan-manta.bin).
import { lerp, smooth } from '../engine/math.js';
import { posador } from '../memes/cuerpos.js';
import { bmp } from './rapitan-cielo.js';
const U = { ella: new URL('../assets/ana-persona.pack', import.meta.url).href, ellaC: new URL('../assets/ana-persona-c.webp', import.meta.url).href, ellaN: new URL('../assets/ana-persona-n.webp', import.meta.url).href, el: new URL('../assets/gags.pack', import.meta.url).href, elC: new URL('../assets/gags-c.webp', import.meta.url).href, manta: new URL('../assets/rapitan-manta.bin', import.meta.url).href };
export const SITIO = { pos: [-51, -2.466, 1.0], yaw: -.107 }, MANTA = [64, 44];      // malla de la manta

// mechones: el pelo de estos cuerpos es liso y a contraluz parecería un casco
const PELO = `void pelo(inout Surface s,vec3 tono){ vec3 q=vOP; float f=noise(vec3(q.x*230.,q.y*14.,q.z*230.))*.6+noise(vec3(q.x*90.+3.,q.y*8.,q.z*90.))*.4,h=noise(vec3(q.x*230.,q.y*14.,q.z*230.)+31.); s.albedo*=tono*(.45+1.15*f); s.rough=.62; s.sheen=.35; s.sss=0.; s.normal=normalize(s.normal+.55*vec3(f-.5,.0,h-.5)); }`;
// ropa de abrigo pintada encima de la que traen; piel y pelo, los suyos
const ELLA_S = `void surf(inout Surface s){ int k=int(vCol.r*2.55+.5); vec3 a=texture(uMap,vUV).rgb,q=vOP; if(k==0&&vUV.x>.224&&vUV.x<.443&&vUV.y<.753){ float l=clamp(a.r/.72,.35,1.25); a=vec3(.50,.40,.27)*l*(.80+.20*sin(q.y*520.)*sin(q.x*420.)); } else if(k==0&&a.b>a.r*1.05) a*=.55; s.albedo=a; s.ao=1.; float piel=smoothstep(1.12,1.32,a.r/max(a.g,.004))*smoothstep(1.02,1.18,a.g/max(a.b,.004))*smoothstep(.03,.10,a.r)*(k==2?0.:1.); if(k==0&&q.y>1.) piel*=step(.45,vUV.x)+step(vUV.x,.22); s.sss=.4*piel; s.rough=mix(.85,.5,piel); s.sheen=(1.-piel)*.35; if(k>0&&piel<.5) pelo(s,vec3(1.)); }`;
const EL_S = `void surf(inout Surface s){ vec3 a=texture(uRopa,vUV).rgb; float g=dot(a,vec3(.3,.6,.1)),piel=smoothstep(1.45,1.8,a.r/max(a.b,.004))*smoothstep(.13,.24,a.r); bool cab=vUV.x>.25; if(!cab&&a.b>a.r*1.12&&g>.12){ a=vec3(.040,.055,.075)*(.35+1.3*g/.42); piel=0.; } else if(!cab&&a.b>a.r){ a=vec3(.030,.034,.045)*(.5+6.*g); piel=0.; } s.albedo=a; s.ao=1.; s.sss=.4*piel; s.rough=mix(.88,.5,piel); s.sheen=(1.-piel)*.4; if(cab&&vOP.y>1.52){ vec3 n=s.normal; float nuca=smoothstep(1.565,1.60,vOP.y+.02*noise(vOP*70.)); if(vOP.z<.055){ vec3 m=a; s.albedo=mix(m,vec3(.050,.034,.024),nuca); if(nuca>.5) pelo(s,vec3(1.)); s.sss*=1.-nuca; } } }`;
// manta de lana a cuadros, con flecos
const MANTA_S = `void surf(inout Surface s){ vec2 q=vUV*vec2(1.62,.86); vec2 g=q/.115,f=abs(fract(g)-.5),i=floor(g); float a=mod(i.x,3.)<1.?1.:0.,b=mod(i.y,3.)<1.?1.:0.,l=step(.44,f.x)*step(.5,fract(i.x*.5)*2.)+step(.44,f.y)*step(.5,fract(i.y*.5)*2.); vec3 c=mix(vec3(.33,.055,.045),vec3(.055,.045,.050),(a+b)*.5); c=mix(c,vec3(.62,.50,.34),clamp(l,0.,1.)*.55); c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.12); float hx=sin(q.x*1500.+q.y*1500.),n=noise(q*160.); float d=exp(-length(vWP-uCam)*.35); c*=.74+.34*n+.10*hx*d; s.albedo=c*.95; s.rough=.95; s.sheen=.55; s.ao=vCol.r; s.normal=normalize(s.normal+d*.30*vec3(noise(q*210.)-.5,noise(q*210.+9.)-.5,noise(q*210.+17.)-.5)); }`;

export async function buildDos(E, { manta = true } = {}) {
  const [PA, ac, an, PB, bc, mb] = await Promise.all([E.pack(U.ella), bmp(U.ellaC), bmp(U.ellaN), E.pack(U.el), bmp(U.elC), manta ? fetch(U.manta).then((r) => r.arrayBuffer()) : null]), root = E.group({ pos: SITIO.pos, rot: [0, SITIO.yaw, 0] });
  const CA = E.crew(PA, { count: 1, live: true, meshes: [{ geo: 'cuerpo', mat: E.mat({ name: 'rapitan-ella', side: 'double', alphaTest: .45, map: E.tex(ac, { wrap: 'clamp' }), normalMap: E.tex(an, { srgb: false, wrap: 'clamp' }), glsl: PELO, surf: ELLA_S }) }] }), CB = E.crew(PB, { count: 1, live: true, meshes: [{ geo: 'fan', mat: E.mat({ name: 'rapitan-el', side: 'double', alphaTest: .4, uniforms: { uRopa: E.tex(bc, { wrap: 'clamp' }) }, glsl: PELO, surf: EL_S }) }] }), A = posador(PA, CA.pose(0)), B = posador(PB, CB.pose(0)); root.add(CA, CB);
  const pA = [.215, 0, .02], pB = [-.225, 0, 0], sA = 1, sB = 1.02;
  // sentados con las piernas colgando por delante del muro; arriba 0–1: de mirar al valle a mirar el cielo; junta 0–1: la cabeza de ella en el hombro de él
  function sienta(P, v, { arriba, junta, ella }) {
    const l = (s) => (s === 'L' ? 1 : -1), res = Math.sin(v * 1.45 + (ella ? 0 : 1.7)) * .004; P.clip('idle', 0); const p = P.pos('Pelvis'); P.mueve([-p[0], .115 - p[1], -.02 - p[2]]);
    for (const s of ['L', 'R']) { P.alcanza(s, [l(s) * .11 + (ella ? .015 : 0), -.38, .40 + (ella ? .02 * Math.sin(v * .8 + (s === 'L' ? 0 : 2)) : 0)], [l(s) * .08, 1, .4], true); }
    P.gira('Spine', [1, 0, 0], .10).gira('Spine', [0, 0, 1], ella ? .10 : -.035).gira('Spine1', [1, 0, 0], .05 - .10 * arriba * 0 + res).gira('Spine2', [0, 0, 1], ella ? .06 : -.02);
    const h = P.pos('Spine2'); for (const s of ['L', 'R']) { P.alcanza(s, [l(s) * .10 + h[0] * .5, .17, .34], [l(s) * .8, -.6, -.35]); P.puño(s, .4); }
    P.gira('Neck', [1, 0, 0], -.02 - .16 * arriba).gira('Head', [1, 0, 0], -.02 - .30 * arriba); if (ella) P.gira('Neck', [0, 0, 1], .10 + .12 * junta).gira('Head', [0, 0, 1], .02 + .20 * junta).gira('Head', [0, 1, 0], -.10 * junta); else P.gira('Neck', [0, 0, 1], -.03 - .07 * junta).gira('Head', [0, 0, 1], -.10 * junta).gira('Head', [0, 1, 0], .10 * (1 - arriba));
  }
  if (mb) { // la manta: enteros de 16 bits, décimas de milímetro
    const [nu, nv] = MANTA, q = new Int16Array(mb), n = nu * nv, P = new Float32Array(n * 3), UV = new Float32Array(n * 2), C = new Uint8Array(n * 4), I = []; for (let i = 0; i < n * 3; i++) P[i] = q[i] / 10000; const L = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i; UV[k * 2] = i / (nu - 1); UV[k * 2 + 1] = j / (nv - 1); if (i < nu - 1 && j < nv - 1) I.push(k, k + nu, k + nu + 1, k, k + nu + 1, k + 1); }
    const N = new Float32Array(n * 3); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), w = [0, 1, 2].map((k) => P[c + k] - P[a + k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const t of [a, b, c]) for (let k = 0; k < 3; k++) N[t + k] += m[k]; }
    // en el fondo de los pliegues entra menos luz: cuánto se hunde cada punto respecto a sus vecinos
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i, l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; let h = 0, c = 0; for (const [a, b] of [[-3, 0], [3, 0], [-2, 2], [2, 2], [-2, -2], [2, -2]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= nu || y >= nv) continue; const m = y * nu + x; for (let t = 0; t < 3; t++) h += (P[m * 3 + t] - P[k * 3 + t]) * N[k * 3 + t] / l; c++; } C[k * 4] = 255 * Math.min(1, Math.max(.35, 1 - Math.max(0, h / c) * 22)); C[k * 4 + 3] = 255; }
    const geo = E.geo({ position: P, normal: N, uv: UV, color: C, index: new Uint16Array(I) }); root.add(E.obj({ geo, mat: E.mat({ name: 'rapitan-manta', side: 'double', uniforms: {}, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=smoothstep(.35,1.,aUV.y)*smoothstep(.0,.25,abs(aPos.x))*.004; P+=normalize(aNrm)*(.004+k*sin(uTime*1.7+aPos.x*9.+aPos.y*5.)); }`, surf: MANTA_S }) }));
  }
  const pon = (C, p, s) => { C.set(0, { pos: p, yaw: 0, scale: s, visible: true }); C.flush(); };
  const api = { root, sitio: SITIO, A, B, pA, pB, sA, sB,
    paso(v) { const arriba = smooth(12.6, 16.2, v), junta = smooth(8.4, 11.6, v); sienta(A, v, { arriba, junta, ella: true }); sienta(B, v, { arriba: smooth(12.2, 15.4, v), junta, ella: false }); pon(CA, pA, sA); pon(CB, pB, sB); } };
  api.paso(0); return api;
}
