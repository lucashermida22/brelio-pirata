// La tienda canadiense de Ana: lona de algodón, dos mástiles, vientos y un aviso pintado a mano que nadie lee. Se la lleva la manada con Ana dentro.
//   const T = buildTienda(E)          T.root: la puerta mira a +Z, el faldón en y = 0
//   T.pon(t, { viento, suelta })      viento 0–1: cuánto flamea · suelta 0–1: de clavada en la hierba a llevada en volandas, con las piquetas colgando
import { cylinder, grid, merge, transform, tube, sphere } from '../engine/shapes.js';
import { m4, trs, rng, lerp } from '../engine/math.js';
import { lienzo, RUIDOS } from './scout.js';

export const TIENDA = { largo: 2.1, ancho: 1.7, alto: 1.42 };
const Z = TIENDA.largo / 2, W = TIENDA.ancho / 2, H = TIENDA.alto, F = .27, f = (v) => v.toFixed(4);

// aviso pintado con brocha, algo torcido y con chorretones
const aviso = () => lienzo(1024, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const R = rng(8), pinta = (t, y, px) => { g.font = `400 ${px}px Anton,Impact,"Arial Black",sans-serif`; const an = [...t].map((c) => g.measureText(c).width + px * .05), tot = an.reduce((a, b) => a + b, 0), k = Math.min(1, w * .92 / tot); let x = (w - tot * k) / 2; [...t].forEach((c, i) => { g.save(); g.translate(x + an[i] * k / 2, y + (R() - .5) * px * .09); g.rotate((R() - .5) * .10); g.scale(k * (.96 + R() * .08), 1); g.fillStyle = '#fff'; g.fillText(c, 0, 0); if (c !== ' ' && R() < .4) { const l = px * (.12 + R() * .35), d = (R() - .5) * an[i] * .5; g.fillRect(d, px * .28, px * .035, l); g.beginPath(); g.arc(d + px * .018, px * .28 + l, px * .032, 0, 7); g.fill(); } g.restore(); x += an[i] * k; }); };
  pinta('NO VENDEMOS', 150, 205); pinta('GALLETAS', 372, 205);
});

const COMUN = `const float Z=${f(Z)},W=${f(W)},H=${f(H)},F=${f(F)};
float rafaga(float z,float a){ return sin(z*5.2+uV.x*11.+a*2.1)*.6+sin(z*9.7+uV.x*17.3-a*3.7)*.4; }
float boca(float y){ return y<F?W:W*(H-y)/(H-F); }
vec3 techo(vec2 q){ float s=q.y<0.?-1.:1.,a=abs(q.y),k=min(a/.80,1.),b=max(a-.80,0.)/.20,z=q.x*Z,m=1.-q.x*q.x; vec3 n=normalize(vec3(s*(H-F),W,0.)); vec3 p=vec3(s*W*k,H-(H-F)*k,z); p.y-=.055*m*(1.-k)*(1.-.5*uV.y); p-=n*(.060*sin(k*3.1416)*m-.012*sin(q.x*9.4)*k)*(1.-1.6*uV.y);
 p+=n*uV.y*sin(k*3.1416)*(.050*rafaga(z,a)+.05); p.y=mix(p.y,F*(1.-b),step(1e-5,b)); if(b>0.){ float pi=1.-pow(abs(sin(q.x*4.712)),6.); p.x=s*(W+.030*b+b*(.018*sin(z*13.)+uV.y*pi*(.16+.13*rafaga(z*1.3,2.)))); p.y+=uV.y*b*(.10+.09*rafaga(z*1.2,4.))*uV.z; } return p; }
vec3 fondo(vec2 q){ float y=q.y*H; float w=boca(y); return vec3(q.x*w,y,-Z-.012*sin(q.x*7.+y*5.)-uV.y*.07*sin(q.y*3.1416)*(1.-q.x*q.x)*(1.+.6*rafaga(q.x,y*3.))); }
vec3 puerta(vec2 q){ float s=q.x<0.?-1.:1.,t=abs(q.x),y=q.y*H,w=boca(y); float ab=mix(.97,.36,smoothstep(.0,.55,1.-q.y)*smoothstep(-.25,.35,y)); float g=w*(1.-t*ab*1.02),pl=(1.-ab)*1.; float x=w-(w*ab)*t; x=w*(1.-t*(1.-.0)*mix(1.,.34,smoothstep(H,H*.62,y))); float cr=smoothstep(H,H*.7,y); return vec3(s*x,y,Z+.018+cr*(.045*sin(t*21.+y*2.)*(1.-.3*t)+.06*t)+uV.y*t*.10*rafaga(t*2.,y*4.+s)); }`;
const V = (fn) => ({ vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec2 q=aPos.xy; vec3 a=${fn}(q),b=${fn}(q+vec2(.004,0.)),c=${fn}(q+vec2(0.,q.y>.99?-.004:.004)); if(q.y>.99) c=2.*a-c; P=a; vec3 n=cross(b-a,c-a); float l=length(n); N=l>1e-10?n/l:vec3(0.,1.,0.); uv=q; }` });
const LONA = (tipo) => `void surf(inout Surface s){ vec3 q=vOP; float techo_=${tipo ? '0.' : '1.'}; vec2 m=${tipo ? `vec2(vUV.x*${f(W)},vUV.y*${f(H)})` : `vec2(vUV.x*${f(Z)},vUV.y*1.45)`}; float ma=fbm(m*3.1+${tipo * 7}.)*.6+fbm(m*11.)*.4,h=puntada(m,.0016),re=0.; vec3 c=vec3(.60,.52,.36)*(.80+.32*ma);
  ${tipo ? `float bajo=vUV.y*${f(H)};` : `float a=abs(vUV.y),bajo=(1.-a)*1.45; re=smoothstep(.052,.050,a)+smoothstep(.9665,.968,abs(vUV.x)); float cost=min(abs(abs(vUV.x)-.335),1.); float pe=max(smoothstep(.0022,.0008,abs(a-.0475)),smoothstep(.0022,.0008,abs(cost-.012)))*step(.35,fract((cost<.02?m.y:m.x)/.014)); c*=1.-.18*smoothstep(.012,.004,cost); c=mix(c,vec3(.070,.105,.052)*(.7+.6*ma),clamp(re,0.,1.)); c=mix(c,vec3(.70,.64,.50),pe*.7);
  vec2 u=vec2(vUV.x*sign(vUV.y),0.)*.5/.80+.5; u.y=(a-.10)/.62; if(u.y>0.&&u.y<1.&&abs(u.x-.5)<.5){ float k=texture(uAviso,vec2(vUV.y<0.?1.-u.x:1.-u.x,u.y)).r*smoothstep(.12,.42,noise(m*38.)*.6+noise(m*vec2(9.,160.))*.55); c=mix(c,vec3(.42,.022,.018)*(.75+.5*ma),k*.93); }`}
  float su=smoothstep(.34,.0,bajo+.12*(ma-.5)); c=mix(c,vec3(.16,.125,.070)*(.6+.8*ma),su*.75); c*=.90+.16*h; s.albedo=c; s.rough=.92; s.sheen=.25; s.sss=.75*(1.-clamp(re,0.,1.)*.7); s.ao=1.; s.normal=bulto(s.normal,vWP,h*.00025+.0035*fbm(m*7.)+.0012*noise(m*41.),1.); if(!gl_FrontFacing){ s.albedo*=vec3(.78,.70,.56); s.ao=.6; } }`;
const PALO = `void surf(inout Surface s){ vec3 q=vOP; float k=floor(vCol.r*3.+.5); if(k<.5){ float v=noise(vec3(q.x*70.,q.y*4.,q.z*70.)+q.zxy*3.); s.albedo=mix(vec3(.17,.095,.042),vec3(.38,.245,.125),v); s.rough=.6; } else if(k<1.5){ float t=.5+.5*sin(vUV.x*12.57+vUV.y*430.); s.albedo=vec3(.58,.50,.36)*(.5+.6*t); s.rough=.9; } else if(k<2.5){ s.metal=1.; s.albedo=vec3(.50,.49,.47)*(.6+.6*noise(q*60.)); s.rough=.38; } else { float n=noise(q*90.); s.albedo=mix(vec3(.055,.036,.018),vec3(.05,.12,.02),smoothstep(.55,.7,n)); s.rough=1.; } s.ao=1.; }`;
const CUERDA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float i=aCol.g*255.,k=aCol.b; if(aCol.a<.6){ float a=i*1.7,s=uV.z*uV.y; float z=k*k*s; P+=vec3(.30*sin(uV.x*7.3+a*3.-k*4.)*z,-uV.w*k*uV.z*0.+.45*z*(.4+.5*sin(uV.x*9.1+a-k*5.)),-.55*z+.12*cos(uV.x*8.+a)*z); } }`;

export function buildTienda(E) {
  const root = E.group(), uV = [0, 0, 0, 0], U = { uV, uAviso: E.tex(aviso(), { wrap: 'clamp' }) }, caja = [0, .7, 0, 4], tela = (nx, ny, x0, y0, fn, tipo) => root.add(E.obj({ geo: E.geo(grid(nx, ny, (a, b) => [lerp(x0, 1, a), lerp(y0, 1, b), 0])), cull: false, bounds: caja, mat: E.mat({ name: 'tienda ' + fn, side: 'double', uniforms: U, glsl: RUIDOS + COMUN, ...V(fn), surf: LONA(tipo) }) }));
  tela(72, 60, -1, -1, 'techo', 0); tela(28, 26, -1, 0, 'fondo', 1); tela(84, 34, -1, 0, 'puerta', 2);
  const L = [], R = rng(3), tinta = (g, k, i = 0, t = 0, suelto = false) => { const n = g.position.length / 3, C = new Uint8Array(n * 4); for (let j = 0; j < n; j++) { C[j * 4] = k * 85; C[j * 4 + 1] = i; C[j * 4 + 2] = (typeof t === 'function' ? t(j) : t) * 255; C[j * 4 + 3] = suelto ? 120 : 255; } return { ...g, color: C, uv2: undefined }; }, en = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
  for (const s of [-1, 1]) { L.push(tinta(en(cylinder(.021, .019, H + .05, 14), [0, (H + .05) / 2, s * (Z - .02)]), 0), tinta(en(cylinder(.008, .006, .09, 10), [0, H + .065, s * (Z - .02)]), 2)); }
  L.push(tinta(en(cylinder(.017, .017, 2 * Z + .16, 12), [0, H - .028, 0], [Math.PI / 2, 0, 0]), 0));
  // vientos: del alero y de la punta de los mástiles a la hierba, con su tensor y su piqueta
  let i = 0; const viento = (a, b) => { i++; const N = 22, P = Array.from({ length: N }, (_, j) => { const k = j / (N - 1); return a.map((v, q) => lerp(v, b[q], k) - (q === 1 ? .05 * Math.sin(k * Math.PI) : 0)); }), g = tube(P, .0042, 7), n = g.position.length / 3, porAnillo = n / N; L.push(tinta(g, 1, i, (j) => Math.floor(j / porAnillo) / (N - 1), true)); L.push(tinta(en(cylinder(.011, .009, .20, 9), [b[0], b[1] - .02, b[2]], [0, 0, a[0] < b[0] ? -.35 : .35]), 2, i, 1, true)); const t = sphere(.038, 10, 7); for (let j = 0; j < t.position.length; j++) t.position[j] *= .75 + .5 * R(); L.push(tinta(en(t, [b[0], b[1] - .10, b[2]], [0, R() * 6, 0], [1.1, .8, 1]), 3, i, 1, true)); };
  for (const s of [-1, 1]) for (const z of [-.98, 0, .98]) viento([s * (W + .005), F + .02, z * Z], [s * (W + .72), .02, z * (Z + .25)]); viento([0, H + .03, Z], [0, .02, Z + 1.15]); viento([0, H + .03, -Z], [0, .02, -Z - 1.15]);
  root.add(E.obj({ geo: E.geo(merge(L)), cull: false, bounds: caja, mat: E.mat({ name: 'tienda palos', uniforms: { uV }, vert: CUERDA_V, surf: PALO }) }));
  return { root, pon(t, { viento: v = .15, suelta = 0 } = {}) { uV[0] = t; uV[1] = v; uV[2] = suelta; } };
}
