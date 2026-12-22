// Balón «Rodilla Pro»: 20 paneles curvos (un icosaedro retorcido), costura termosellada, micrograbado, rozaduras y humedad.
import { sphere } from '../engine/shapes.js';

function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 512); g.fillStyle = '#0b1d4d'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'italic 900 150px "Plus Jakarta Sans", Inter, "Arial Black", Arial, sans-serif'; g.fillText('LERELIO', 512, 225, 860); g.font = '700 44px "Plus Jakarta Sans", Inter, Arial, sans-serif'; g.fillText('RODILLA PRO · BALÓN OFICIAL', 512, 335, 700); g.font = '600 26px "Plus Jakarta Sans", Inter, Arial, sans-serif'; g.fillText('INFLAR 0,8 BAR · NO DAR DE CABEZA CON EL ESGUINCE', 512, 385, 640);
  g.save(); g.translate(512, 95); for (const a of [.785, -.785]) { g.save(); g.rotate(a); g.fillStyle = '#d3172a'; g.beginPath(); g.roundRect(-62, -21, 124, 42, 21); g.fill(); g.fillStyle = '#f7a9a9'; g.fillRect(-19, -17, 38, 34); g.restore(); } g.restore(); return c;
}

export function buildBall(E, { r = .11, detail = 1 } = {}) {
  const phi = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-1, 1]) V.push([0, a, b * phi], [a, b * phi, 0], [b * phi, 0, a]); const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, N = V.map(n), F = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (a, b) => N[a][0] * N[b][0] + N[a][1] * N[b][1] + N[a][2] * N[b][2]; if (d(i, j) > .4 && d(j, k) > .4 && d(i, k) > .4) F.push(n([0, 1, 2].map((q) => N[i][q] + N[j][q] + N[k][q]))); }
  const arr = (L) => new Float32Array(L.flatMap((v) => [...v, 0])), mat = E.mat({
    name: 'balón', roughness: .4, uniforms: { uV: arr(N), uF: arr(F), uDec: E.tex(decal(), { srgb: true, wrap: 'clamp', aniso: 16 }), uWet: .5, uDirt: .5 },
    glsl: `
vec4 panel(vec3 d){ for(int i=0;i<12;i++){ vec3 a=uV[i].xyz; float c=dot(d,a); if(c>.72){ float k=.62*smoothstep(.80,1.,c); float s=sin(k),q=cos(k); d=d*q+cross(a,d)*s+a*c*(1.-q); } }   // remolino en cada vértice: paneles curvos
  float m1=-2.,m2=-2.; int id=0; for(int i=0;i<20;i++){ float c=dot(d,uF[i].xyz); if(c>m1){ m2=m1; m1=c; id=i; } else if(c>m2) m2=c; } return vec4((m1-m2)*.72,m1,float(id),0.); }
float hgt(vec3 d){ float e=panel(d).x; return smoothstep(.0,.022,e)*.9+.1*smoothstep(.02,.09,e); }`,
    surf: `void surf(inout Surface s){ vec3 d=normalize(vOP); vec4 p=panel(d); float px=length(fwidth(d)); float e=.0035; vec3 t=normalize(abs(d.y)<.9?cross(d,vec3(0,1,0)):cross(d,vec3(1,0,0))),b=cross(d,t);
  vec3 no=d; if(p.x<.11){ float h0=hgt(d),ht=hgt(normalize(d+t*e)),hb=hgt(normalize(d+b*e)); no-=(t*(ht-h0)+b*(hb-h0))/e*.026; }
  float fade=clamp(1.-px*70.,0.,1.); vec2 q=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*62.; vec2 g=vec2(q.x*cos(q.y/62.),q.y); vec2 c=fract(g+vec2(0.,step(1.,mod(floor(g.x),2.))*.5))-.5; float dim=smoothstep(.42,.18,length(c)); no+=(t*c.x+b*c.y)*dim*.16*fade; // granulado
  mat3 M=mat3(uModel3()); 
  int id=int(p.z+.5); 
  vec3 col=vec3(.80,.81,.82); int k=id-(id/5)*5; vec3 blue=vec3(.010,.055,.32),red=vec3(.52,.012,.025),gold=vec3(.75,.42,.05); float core=smoothstep(.094,.099,p.x), line=smoothstep(.066,.070,p.x)-smoothstep(.080,.084,p.x);
  vec3 cc=k==0||k==3?blue:k==1?red:vec3(.62,.64,.67); float ha=smoothstep(.30,.24,length(fract(g*.5)-.5)); col=mix(col,cc,core*(k==2||k==4?.35*ha:1.)); col=mix(col,k==1?blue:gold,line*(k==2||k==4?0.:1.));
  if(d.z>.3){ vec4 T=textureLod(uDec,vec2(d.x*.78+.5,-d.y*1.56+.5),log2(max(px*1024.*.78,1.))); col=mix(col,vec3(.80,.81,.82),step(.62,d.z)*smoothstep(.70,.78,d.z)); if(abs(d.x)<.64&&abs(d.y)<.32) col=mix(col,T.rgb/max(T.a,.01),T.a*smoothstep(.55,.62,d.z)); }
  float seam=1.-smoothstep(.002,.011,p.x); col=mix(col,vec3(.045,.047,.05),seam*.85);
  float f=fbm(d*5.+3.),f2=fbm(d*21.); float dirt=uDirt*(smoothstep(.52,.78,f*.7+f2*.35)*.55+seam*.4); vec3 mud=mix(vec3(.10,.075,.035),vec3(.05,.10,.02),smoothstep(.4,.6,fbm(d*3.))); col=mix(col,mud,clamp(dirt,0.,.8)); float scr=smoothstep(.72,.80,noise(d*vec3(9.,90.,30.)))*smoothstep(.5,.7,f); col*=1.-scr*.25*uDirt;
  float dr=0.; vec3 w=d*34.; vec3 ci=floor(w); vec3 rn=hash33(ci); float dd=length(fract(w)-.25-.5*rn); float R=.10+.20*rn.x; if(rn.z>.55&&uWet>0.){ dr=smoothstep(R,R*.75,dd)*fade*uWet; no+=normalize((fract(w)-.25-.5*rn)+1e-4)*dr*.55*smoothstep(0.,R,dd); }
  s.albedo=col; s.rough=mix(.38+.18*f2+.25*dirt,.06,dr); s.rough=mix(s.rough,.7,seam); s.clear=.35*(1.-dirt)*(1.-seam)+dr*.6; s.ao=1.-seam*.5; s.metal=0.; s.normal=normalize(M*normalize(no)); }`.replace('mat3 M=mat3(uModel3());', 'vec3 X=dFdx(vWP),Y=dFdy(vWP),x=dFdx(vOP),y=dFdy(vOP); mat3 M=mat3(X,Y,cross(X,Y))*inverse(mat3(x,y,cross(x,y))); if(!(abs(M[0][0])<1e4)) M=mat3(1.);'),
  });
  const o = E.obj({ geo: sphere(r, 40 * detail + 8, 24 * detail + 8), mat }), m = new Float32Array(16), pos = [0, r, 0]; let q = [0, 0, 0, 1], sq = [1, 1, 1];
  const put = () => { const [x, y, z, w] = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + w * z); m[2] = 2 * (x * z - w * y); m[4] = 2 * (x * y - w * z); m[5] = 1 - 2 * (x * x + z * z); m[6] = 2 * (y * z + w * x); m[8] = 2 * (x * z + w * y); m[9] = 2 * (y * z - w * x); m[10] = 1 - 2 * (x * x + y * y); m[12] = pos[0]; m[13] = pos[1]; m[14] = pos[2]; m[15] = 1; o.matrix = m; };
  put();
  // set(pos, cuaternio o ángulo de giro) · spin(pos, eje, ángulo) para no montar cuaternios fuera
  const B = { root: o, r, mat, set(p, k) { if (p) { pos[0] = p[0]; pos[1] = p[1]; pos[2] = p[2]; } if (typeof k === 'number') { B.spin(pos, [.93, .12, .35], k); return; } if (k) q = k; put(); }, spin(p, a, w) { const l = Math.hypot(a[0], a[1], a[2]) || 1, s = Math.sin(w / 2) / l; q = [a[0] * s, a[1] * s, a[2] * s, Math.cos(w / 2)]; pos[0] = p[0]; pos[1] = p[1]; pos[2] = p[2]; put(); }, update() {} };
  return B;
}
