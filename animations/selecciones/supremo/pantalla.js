// El videomarcador roto: detrás del cristal se ven a la vez las otras animaciones de la app. Es un solo vídeo en rejilla (COLS × FILAS) sobre una sola textura.
import { m4 } from '../engine/math.js';
import { coloca } from '../memes/cosas.js';
export const COLS = 5, FILAS = 4;
const POSTER = new URL('../assets/supremo-pantalla.jpg', import.meta.url).href;

export async function createPantalla(E, { video, w = 21, h = 11.8 } = {}) {
  const im = new Image(); im.src = POSTER; await im.decode();
  const c = document.createElement('canvas'); c.width = 1600; c.height = 720; c.getContext('2d').drawImage(im, 0, 0, 1600, 720);
  const tx = E.tex(c, { mips: false, wrap: 'clamp', aniso: 1 }), a = w / 2, b = h / 2;
  const mat = E.mat({ name: 'pantalla rota', unlit: true, cast: false, side: 'double', uniforms: { uV: tx, uT: 0, uP: [.5, .5], uGan: 1.5 }, surf: `
void surf(inout Surface s){
  vec2 uv=vUV, asp=vec2(${(w / h).toFixed(3)},1.), p=uv*asp, o=uP*asp; float r=length(p-o), an=atan(p.y-o.y,p.x-o.x);
  // trozos de cristal: celdas de Voronoi, desplazadas un pelo
  vec2 g=p*6.; vec2 gi=floor(g); float d1=9.,d2=9.; vec2 id=gi; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 q=gi+vec2(x,y); vec2 e=q+.12+.76*vec2(hash21(q),hash21(q+31.7)); float d=distance(g,e); if(d<d1){ d2=d1; d1=d; id=q; } else d2=min(d2,d); }
  float h1=hash21(id*1.7+3.), h2=hash21(id*2.3+9.), roto=step(r,uT*7.); vec2 des=(vec2(h1,h2)-.5)*.018*roto;
  vec2 q=clamp(uv+des,0.,1.); vec3 c=texture(uV,q).rgb; c*=mix(1.,.72+.6*h1,roto);
  float px=fwidth(g.x)+.001, gri=1.-smoothstep(.018,.018+px*1.6,d2-d1); float ray=smoothstep(.985,1.,abs(cos(an*7.+1.7*sin(r*5.))))*smoothstep(1.1,.0,r);
  c=mix(c,vec3(.0),gri*roto); c+=vec3(.7,.9,1.2)*(gri*.25+ray*.35)*roto*smoothstep(.7,0.,r); c*=1.-smoothstep(.075,.055,r+.02*sin(an*9.))*roto*.96;
  vec2 cel=abs(fract(uv*vec2(${COLS}.,${FILAS}.))-.5); c*=1.-.9*smoothstep(.488,.494,max(cel.x,cel.y));
  c+=vec3(1.,.95,.8)*3.*exp(-uT*9.)*step(0.,uT)*exp(-r*2.); s.albedo=vec3(0.); s.emissive=pow(c,vec3(1.05))*uGan; }` });
  const root = E.obj({ geo: E.geo({ position: new Float32Array([-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint32Array([0, 1, 2, 0, 2, 3]) }), mat, cull: false }); let ult = -1;
  const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto'; v.src = video;
  return { root, mat, video: v,
    pon(pos, yaw, cab = 0) { root.matrix = coloca(m4(), pos, yaw, cab); },
    set(t, golpe) { mat.u.uT = Math.max(-1, t); if (golpe) mat.u.uP = golpe; if (v.readyState >= 2 && v.currentTime !== ult && v.videoWidth === tx.w) { ult = v.currentTime; tx.update(v); } },
    anda() { v.play().catch(() => {}); }, para() { v.pause(); }, dispose() { v.pause(); v.removeAttribute('src'); v.load(); } };
}
export const celda = (i) => [((i % COLS) + .5) / COLS, (Math.floor(i / COLS) + .5) / FILAS];      // centro de la animación i, en la pantalla (0..1, arriba-izquierda)
