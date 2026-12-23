// «Vuelta a la base»: un círculo de luz con marcas de sendero y nudos scouts, y una columna que sube. Dibujo nuestro.
//   const B = buildBase(E); B.pon(v)      v: segundos desde que empieza (a 1,25 s sale disparada hacia arriba)
import { clamp, smooth } from '../engine/math.js';
import { grid, cylinder } from '../engine/shapes.js';
export function buildBase(E) {
  const root = E.group(), u = { uV: 0, uK: 0 }, plano = E.mat({ name: 'base', unlit: true, blend: 'add', side: 'double', cast: false, uniforms: u, surf: `void surf(inout Surface s){ vec2 q=(vUV.xy-.5)*2.; float r=length(q),a=atan(q.y,q.x),w=fwidth(r)*1.2+.002; float e=0.;
    #define ARO(R,g) (1.-smoothstep(g,g+w,abs(r-(R))))
    e+=ARO(.95,.008)+ARO(.88,.004)+ARO(.42,.006); float n=12.,k=floor((a+uV*.6)/6.2832*n),f=fract((a+uV*.6)/6.2832*n)-.5; vec2 p=vec2(f*r*6.2832/n,r-.66); float fl=max(abs(p.x)*1.0+(p.y-.02)*.55-.055,-(p.y+.08)); if(mod(k,2.)<.5) e+=1.-smoothstep(.0,.010,abs(max(fl,p.y-.12))-.006); else e+=1.-smoothstep(.004,.012,abs(length(p)-.055))+1.-smoothstep(.010,.018,length(p));
    float t=(a-uV*1.1); e+=ARO(.50+.035*sin(t*8.),.006)+ARO(.50-.035*sin(t*8.),.006); e+=.35*exp(-r*r*3.)*(.7+.3*sin(uV*9.)); s.albedo=vec3(.45,.95,1.9)*e*1.7*uK*smoothstep(1.,.96,r); s.alpha=1.; }` });
  const uC = { uV: 0, uK: 0 }, columna = E.mat({ name: 'base-columna', unlit: true, blend: 'add', side: 'double', cast: false, uniforms: uC, surf: `void surf(inout Surface s){ float y=vUV.y,x=vUV.x; float h=pow(1.-y,1.6),r=noise(vec2(x*26.,y*3.-uV*5.))*.6+noise(vec2(x*61.,y*7.-uV*9.))*.4; vec3 v=normalize(uCam-vWP); float b=abs(dot(normalize(vN),v)); s.albedo=vec3(.30,.80,1.9)*(h*(.25+r*r*1.6)*smoothstep(0.,.75,b))*uK; s.alpha=1.; }` });
  const a = E.obj({ geo: E.geo(grid(2, 2, (x, y) => [(x - .5) * 2.6, 0, (y - .5) * 2.6])), mat: plano, cull: false }), g = cylinder(.80, .80, 1, 48, false), b = E.obj({ geo: E.geo(g), mat: columna, cull: false }); b.pos = [0, .5, 0]; const G = E.group(); G.add(b); root.add(a, G);
  return { root, pon(v) { const k = smooth(0, .3, v), s = smooth(1.15, 1.45, v); plano.u.uV = columna.u.uV = v; plano.u.uK = k * (1 + 2.5 * s); columna.u.uK = k * (.55 + 5 * s); G.scale = [1 - .35 * s, 1 + 3 * clamp(v / .9) * 2 + 30 * s, 1 - .35 * s]; G.dirty = true; } };
}
