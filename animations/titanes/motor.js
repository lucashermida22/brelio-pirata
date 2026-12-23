// Puente con el motor de «Noche de Selecciones»: three guarda la escena, los huesos y los materiales; la imagen la revela la
// tubería del otro motor con sus propios shaders (engine/glsl.js), en el mismo orden: opacos → oclusión → niebla y halos →
// transparencias → TAA con reescalado → profundidad de campo → desenfoque de movimiento → bloom y destellos → revelado.
// De la casa: la tinta (contorno dibujado), los rayos de sol entre siluetas y el fotograma de impacto.
import * as G from '../selecciones/engine/glsl.js';
import { makeLens } from './cine.js';
import { testigo } from '../../app/versus/ritmo.js';

const cambia = (s, a, b) => { if (!s.includes(a)) throw new Error('motor: el shader de Selecciones ha cambiado (' + a.slice(0, 40) + ')'); return s.replace(a, b); };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const F = (s) => `in vec2 uv; layout(location=0) out vec4 o;\n${s}`;

// ---- sombras: penumbra según lo lejos que esté quien la proyecta (PCSS del motor), dentro del trozo de three. Solo la usan
// los materiales marcados con SEL, así que el resto de animaciones no se entera ----
const SOMBRA = `#if defined( SEL ) && defined( SHADOWMAP_TYPE_PCF )
  const vec2 SVD[8]=vec2[8](vec2(.17678,0.),vec2(-.2258,.2068),vec2(.0345,-.3937),vec2(.2843,.3712),vec2(-.5231,-.0927),vec2(.4954,-.3143),vec2(-.1655,.6155),vec2(-.3152,-.6076));
  float getShadow( sampler2DShadow sm, vec2 sz, float k, float bias, float radius, vec4 c ){
    c.xyz/=c.w; c.z+=bias; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.) return 1.;
    // el número de fotograma viaja en los decimales del radio, para que el TAA promedie el ruido
    float fr=fract(radius)*64., a=6.2832*fract(interleavedGradientNoise(gl_FragCoord.xy)+fr*.618034), cs=cos(a), sn=sin(a); mat2 R=mat2(cs,sn,-sn,cs); vec2 px=1./sz;
    float b0=0.,b1=0.,b2=0.,b3=0.; for(int i=0;i<8;i+=2){ vec2 q=c.xy+R*SVD[i]*px*11.; b0+=1.-texture(sm,vec3(q,c.z)); b1+=1.-texture(sm,vec3(q,c.z-.004)); b2+=1.-texture(sm,vec3(q,c.z-.02)); b3+=1.-texture(sm,vec3(q,c.z-.08)); }
    if(b0<.01) return 1.; float pen=1.5+(b1*1.8+b2*3.2+b3*3.)/b0, s=0.; for(int i=0;i<8;i++) s+=texture(sm,vec3(c.xy+R*SVD[i]*px*pen*1.7,c.z-.0002)); return mix(1.,s*.125,k); }
#elif defined( SHADOWMAP_TYPE_PCF )`;
function parcheSombra(T) { const C = T.ShaderChunk, k = 'shadowmap_pars_fragment'; if (C[k].includes('defined( SEL )')) return true; const i = C[k].indexOf('float getShadow( sampler2DShadow'), j = i < 0 ? -1 : C[k].lastIndexOf('#if defined( SHADOWMAP_TYPE_PCF )', i); if (j < 0) return false; C[k] = C[k].slice(0, j) + SOMBRA + C[k].slice(j + '#if defined( SHADOWMAP_TYPE_PCF )'.length); return true; }

// ---- pasadas propias ----
const VEL = F(`uniform sampler2D uDepth; uniform mat4 uIVP,uVPn,uVPp; uniform vec3 uCam; void main(){ float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; vec4 w=uIVP*vec4(uv*2.-1.,d*2.-1.,1.); vec3 p=w.xyz/w.w; if(d>=1.) p=uCam+normalize(p-uCam)*1e5; vec4 a=uVPn*vec4(p,1.),b=uVPp*vec4(p,1.); vec2 v=(a.xy/a.w-b.xy/b.w)*.5; o=vec4(b.w>0.?clamp(v,-1.,1.):vec2(0.),0.,1.); }`);
const VELV = `in vec3 position; uniform mat4 uM,uMp,uVPn,uVPp,uVPj;
#ifdef PIEL
in vec4 skinIndex,skinWeight; uniform mat4 uB[17],uBp[17];
#endif
out vec4 vC,vP; void main(){ vec4 p=vec4(position,1.),q=p;
#ifdef PIEL
 ivec4 i=ivec4(skinIndex); vec4 w=skinWeight; p=(uB[i.x]*w.x+uB[i.y]*w.y+uB[i.z]*w.z+uB[i.w]*w.w)*q; q=(uBp[i.x]*w.x+uBp[i.y]*w.y+uBp[i.z]*w.z+uBp[i.w]*w.w)*q;
#endif
 p=uM*p; q=uMp*q; vC=uVPn*p; vP=uVPp*q; gl_Position=uVPj*p; }`;
const VELF = `in vec4 vC,vP; layout(location=0) out vec4 o; uniform sampler2D uDepth; uniform vec2 uNF; float lz(float d){ d=d*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }
void main(){ float z=lz(gl_FragCoord.z), s=lz(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r); if(abs(z-s)>.05+.035*s||vP.w<=0.) discard; o=vec4(clamp((vC.xy/vC.w-vP.xy/vP.w)*.5,-1.,1.),0.,1.); }`;
// rayos: el cielo encendido se arrastra desde el sol; las siluetas lo cortan
const RAYO0 = F(`uniform sampler2D uC,uZ; uniform vec2 uSol; uniform float uAs; void main(){ float z=texture(uZ,uv).r; vec3 c=min(texture(uC,uv).rgb,vec3(6.)); vec2 d=(uv-uSol)*vec2(uAs,1.); o=vec4(c*smoothstep(260.,420.,z)*exp(-dot(d,d)*2.6),1.); }`);
const RAYO1 = F(`uniform sampler2D uC; uniform vec2 uSol; uniform float uK,uFrame; void main(){ vec2 d=(uSol-uv)*uK/12.; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618034); vec3 s=vec3(0.); float w=0.,k=1.; for(int i=0;i<12;i++){ s+=texture(uC,uv+d*(float(i)+j)).rgb*k; w+=k; k*=.94; } o=vec4(s/w,1.); }`);
const SUMA = F(`uniform sampler2D uC,uR; uniform vec3 uK; void main(){ o=vec4(texture(uC,uv).rgb+texture(uR,uv).rgb*uK,1.); }`);
// ---- fotograma de impacto: se redibuja el plano como una viñeta ----
const IMPACTO = F(`uniform sampler2D uC,uDepth; uniform vec2 uNF,uOut,uP; uniform float uS; uniform int uM;
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); } float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float lz(vec2 u){ float d=texture(uDepth,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }
float lu(vec2 u){ return dot(texture(uC,u).rgb,vec3(.35,.5,.15)); }
// plumilla: trazos paralelos que tiemblan, engordan con la sombra y se levantan del papel
float pluma(vec2 p,float ang,float paso,float tono,float s){ float c=cos(ang),n=sin(ang); p=mat2(c,n,-n,c)*p; p.y+=(n2(vec2(p.x*.011,floor(p.y/paso)*3.1+s))-.5)*paso*1.1; float f=floor(p.y/paso), y=abs(fract(p.y/paso)-.5)*2.; float lar=n2(vec2(p.x*.02+f*17.3,f+s)); float w=tono*(.55+.75*n2(vec2(p.x*.035+f*5.,s)))*smoothstep(.22,.42,lar+tono*.35); return 1.-smoothstep(w-.18,w+.18,y); }
// púas: cuñas de tinta desde el borde hacia el golpe, de anchos y alcances desiguales
float puas(vec2 d,float N,float s,float r0,float r1){ float a=atan(d.y,d.x)/6.28318+.5, r=length(d), m=0.; for(int k=0;k<2;k++){ float x=a*N*(k==0?1.:1.73)+float(k)*.37, i=floor(x), f=fract(x)-.5, q=h1(i+s*7.+float(k)*91.), w=h1(i*3.1+s+float(k)*13.); float ri=mix(r0,r1,q)*(k==0?1.:1.18); if(w<.22) continue; float ab=(f-(h1(i*7.7+s)-.5)*.35), an=pow(max(0.,(r-ri)/(1.25-ri)),1.35)*(.16+.40*w); an*=1.+.16*(n2(vec2(r*46.,i+s))-.5); m=max(m,smoothstep(an+.006*N/40.,an-.012*N/40.,abs(ab))*step(ri,r)); } return m; }
void main(){ vec2 as=vec2(uOut.x/uOut.y,1.), px=1./uOut; float E=uOut.y/1080.; vec2 p=gl_FragCoord.xy/E;
 // el pulso de la mano: todo el dibujo tiembla un poco y cambia con la semilla
 vec2 u=uv+(vec2(n2(p*.021+uS*9.),n2(p*.021+uS*9.+40.))-.5)*px*E*9.+(vec2(n2(p*.13+uS),n2(p*.13-uS))-.5)*px*E*3.;
 float z=lz(u); bool cielo=z>uNF.y*.6; float L=0.,W=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float k=x==0&&y==0?2.:1.; L+=lu(u+vec2(x,y)*px*E*4.)*k; W+=k; } L/=W;
 // el tono se mide contra lo que lo rodea: así hay negros y luces en cualquier plano
 float M=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4,r=.05+.022*float(i); M+=lu(clamp(uv+vec2(cos(a),sin(a))*r/as,.01,.99)); } M/=12.; float t=L/(max(.12,M)*1.05);
 float e=0.; { vec2 q=px*E*2.6; float a=lz(u+vec2(q.x,0.)),b=lz(u-vec2(q.x,0.)),c=lz(u+vec2(0.,q.y)),d=lz(u-vec2(0.,q.y)); float mx=max(max(a,b),max(c,d)); e=max(smoothstep(.035,.09,(mx-z)/z),.8*smoothstep(.012,.035,max(abs(a+b-2.*z),abs(c+d-2.*z))/z)); }
 float tinta; if(cielo){ tinta=pluma(p,.12,15.,.34*(1.-smoothstep(.3,.95,t)),uS)*.9; } else { float cerca=1.-smoothstep(12.,90.,z); float so=1.-t+.22+.16*cerca; tinta=smoothstep(.47,.53,so+(n2(p*.07+uS)-.5)*.10); float med=smoothstep(.10,.47,so); float pl=pluma(p,.72,8.5,med*.9,uS); if(so>.33) pl=max(pl,pluma(p,-.62,9.5,(so-.33)*3.2,uS+4.)); tinta=max(tinta,pl); tinta=mix(tinta,1.-tinta*.96,e*step(.5,tinta)*.85); tinta=max(tinta,e*(1.-step(.5,tinta))); }
 vec2 d=(uv-uP)*as; float r=length(d); float pu=puas(d,46.,uS,.30,.95);
 float seca=smoothstep(.70,.80,n2(p*vec2(.9,.16)+uS))*.6*step(.35,n2(p*.05));      // pincel seco: la tinta no llena del todo
 // cerca del golpe el papel se come la tinta: la luz viene de ahí
 { float an=atan(d.y,d.x)/6.28318+.5, k=0.; for(int i=0;i<2;i++){ float x=an*(i==0?17.:29.), c=floor(x), f=abs(fract(x)-.5)*2.; k=max(k,(.05+.17*h1(c*3.+uS+float(i)*50.)*(i==0?1.:1.4))*pow(max(0.,1.-f),1.6)); } tinta*=smoothstep(-.002,.002,r-.022-k); }
 tinta=max(tinta,pu*(1.-seca)); tinta*=1.-.06*n2(p*.8);
 vec3 papel=vec3(.985,.968,.925)*(.975+.05*n2(p*.35)), negro=vec3(.018,.014,.017);
 if(uM==2){ vec3 q=papel; papel=negro; negro=q; } else if(uM==3){ papel=vec3(.80,.035,.025)*(.92+.14*n2(p*.02+uS)); }
 o=vec4(mix(papel,negro,clamp(tinta,0.,1.)),1.); }`);

export function makeMotor(o) {
  try { return monta(o); } catch (e) { console.warn('motor de Selecciones:', e); const L = makeLens(o.T, o.g, o.q), n = () => {}; return { ink: n, streak: n, ...L, set: (...a) => L.set(...a), impacto: n, halo: n, exposicion: n, dispose: n, plan: true }; }
}

function monta({ T, g, q, U, sun, key, calm }) {
  if (globalThis.__sinMotor) throw new Error('apagado a mano');      // para comparar
  const R = g.renderer, comp = g.composer, { scene, cam } = g, hi = !q.mob; if (!comp || !R.extensions.has('EXT_color_buffer_float')) throw new Error('sin coma flotante');
  // el composer de siempre se queda vacío: solo presta su sitio en el bucle
  comp.multisampling = 0; const setSize0 = comp.setSize.bind(comp), render0 = comp.render, pases0 = comp.passes.slice(); setSize0(8, 8, false); R.setSize(g.W, g.H, false); comp.passes.length = 0;

  // ---- superficies ----
  const rt = (w, h, { type = T.HalfFloatType, format = T.RGBAFormat, near = 0, depth = null } = {}) => { const f = near ? T.NearestFilter : T.LinearFilter, t = new T.WebGLRenderTarget(w, h, { type, format, minFilter: f, magFilter: f, depthBuffer: !!depth, depthTexture: depth, generateMipmaps: false, stencilBuffer: false }); t.texture.colorSpace = T.NoColorSpace; return t; };
  const FL = R.extensions.has('OES_texture_float_linear');      // con profundidad suavizada, el borde entre nítido y borroso no sale a bloques
  let I = null, B = null, escala = hi ? .85 : .75; const suelta = (S) => { if (S) Object.values(S).flat().forEach((v) => v && v.dispose && v.dispose()); };
  function entra(w, h) { suelta(I); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), dep = new T.DepthTexture(w, h, T.UnsignedIntType); dep.minFilter = dep.magFilter = T.NearestFilter; I = { col: rt(w, h, { depth: dep }), fog: rt(w, h), vel: rt(w, h, { near: 1, format: T.RGFormat }), z: rt(hw, hh, { near: !FL, type: T.FloatType, format: T.RedFormat }), dep }; if (hi) { I.ao = rt(hw, hh, { type: T.UnsignedByteType, format: T.RedFormat, near: 1 }); I.ao2 = rt(hw, hh, { type: T.UnsignedByteType, format: T.RedFormat }); } // las transparencias pintan sobre la niebla, pero con la profundidad de los opacos: misma textura, otra superficie
    const tr = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthTexture: dep, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); tr.texture = I.fog.texture; I.tras = tr; [I.col, I.fog, tr].forEach((x) => R.initRenderTarget(x)); I.w = w; I.h = h; }
  function sale(w, h) { suelta(B); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); B = { h0: rt(w, h), h1: rt(w, h), mb: rt(w, h), dof: rt(hw, hh), dp: rt(hw, hh), dn: [], up: [], fin: rt(w, h, { type: T.UnsignedByteType }) }; let a = hw, b = hh; for (let i = 0; i < 6 && Math.min(a, b) >= 6; i++) { B.dn.push(rt(a, b)); if (i) B.up.push(rt(B.dn[i - 1].width, B.dn[i - 1].height)); a = Math.ceil(a / 2); b = Math.ceil(b / 2); } const s = B.dn[1]; B.s0 = rt(s.width, s.height); B.s1 = rt(s.width, s.height); if (hi) { B.r0 = rt(s.width, s.height); B.r1 = rt(s.width, s.height); B.sum = rt(w, h); } B.w = w; B.h = h; hist = 0; }

  // ---- pasadas a pantalla completa ----
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); const qs = new T.Scene(), qc = new T.Camera(), qm = new T.Mesh(tri); qm.frustumCulled = false; qs.add(qm); qs.matrixWorldAutoUpdate = false;
  const HEAD = G.HEAD.split('\n').slice(1).join('\n'), P = {}; let quads = [];
  const pasa = (n, frag, defs = {}) => { const us = {}; for (const m of frag.matchAll(/uniform\s+(?:highp\s+)?\w+\s+([^;]+);/g)) m[1].replace(/\/\*.*?\*\//g, '').split(',').forEach((x) => { us[x.trim().replace(/\[.*/, '')] = { value: null }; }); const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: HEAD + G.FSV, fragmentShader: HEAD + frag, uniforms: us, defines: defs, depthTest: false, depthWrite: false, blending: T.NoBlending }); P[n] = m; quads.push(m); };
  const full = (n, dst, us) => { const m = P[n]; for (const k in us) if (m.uniforms[k]) m.uniforms[k].value = us[k]; qm.material = m; R.setRenderTarget(dst); R.render(qs, qc); };
  // la niebla del motor, y encima la tinta: se dibuja antes que el humo y la sangre, así lo que hay detrás no se calca delante. El alfa sale a cero: lo que pinten después las transparencias queda apuntado ahí
  let fog = cambia(G.FOG, 'uniform float uAOK;', 'uniform float uAOK,uInk,uJ; uniform vec2 uNF; float ig(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } float lz(vec2 u){ float d=texture(uDepth,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }');
  fog = cambia(fog, ' float od=fogOD(uCam', ` if(uInk>0.&&!sky){ vec2 Rz=vec2(textureSize(uDepth,0)); float z=lz(uv); if(z<170.){ float gw=Rz.y/1080.*(1.25+.9*smoothstep(60.,4.,z)); vec2 px=vec2(max(1.,gw))/Rz, wb=(vec2(ig(floor(uv*Rz/9.)+floor(uJ/5.)*7.),ig(floor(uv*Rz/11.)+floor(uJ/5.)*13.))-.5)*px*.7, q0=uv+wb;
        float a=lz(q0+vec2(px.x,0.)),b=lz(q0-vec2(px.x,0.)),dd=lz(q0+vec2(0.,px.y)),e=lz(q0-vec2(0.,px.y)),g=lz(q0+px),h=lz(q0-px); float m=max(max(max(a,b),max(dd,e)),max(g,h)); float sil=smoothstep(.035,.09,(m-z)/z), cr=smoothstep(.006,.022,max(abs(a+b-2.*z),max(abs(dd+e-2.*z),abs(g+h-2.*z)))/z)*.6; float fino=smoothstep(.03,.12,(max(max(min(a,b),min(dd,e)),min(g,h))-z)/z); /* cables y puntas: un pelo no se perfila, se lo comería la tinta */ float k=max(sil,cr)*(1.-fino)*(1.-smoothstep(60.,170.,z)*.8)*clamp(gw,.8,1.)*uInk; c.rgb=mix(c.rgb,c.rgb*.10+vec3(.012,.004,.004),k*.86); } }
 float od=fogOD(uCam`);
  fog = cambia(fog, 'o=vec4(c.rgb,1.)', 'o=vec4(c.rgb,0.)');
  // la oclusión crece con la distancia: aquí conviven un puño y un cuerpo de cincuenta metros
  const ao = cambia(G.AO.replaceAll('uAOP.x', '(uAOP.x*(.35+.055*z))'), 'if(z>300.)', 'if(z>220.)');
  // el TAA olvida antes donde ha pintado una transparencia (sangre, estelas, humo)
  const taa = cambia(G.TAA, 'float a=mix(uBlend,.22,clamp(sp/40.,0.,1.));', 'float a=mix(uBlend,.22,clamp(sp/40.,0.,1.)); a=max(a,.55*smoothstep(.04,.6,texelFetch(uC,ip,0).a));');
  // al mezclar el desenfoque manda la profundidad a tamaño completo: si no, el contorno de quien está a foco sale a bloques
  const mb = cambia(cambia(G.MBLUR, 'uniform vec2 uOut;', 'uniform vec2 uOut,uNF; uniform sampler2D uDepth; float cocF(vec2 t){ vec2 S=vec2(textureSize(uDepth,0)),p=t*S-.5,f=fract(p); ivec2 b=ivec2(floor(p)),E=ivec2(S)-1; vec4 d; for(int i=0;i<4;i++) d[i]=texelFetch(uDepth,clamp(b+ivec2(i&1,i>>1),ivec2(0),E),0).r*2.-1.; vec4 z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)), k=clamp(abs(uD.y*(z-uD.x)/z),0.,uD.z); return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y); }'), 'c=mix(c,d.rgb', 'k=min(k,cocF(t)); c=mix(c,d.rgb');
  pasa('linz', G.LINZ, { DS: 2 }); if (hi) { pasa('ao', ao); pasa('aob', G.AOBLUR); } pasa('fog', fog); pasa('vel', VEL); pasa('taa', taa); pasa('dof', G.DOF, { DOFN: hi ? 40 : 22 }); pasa('mb', mb, { MBN: hi ? 10 : 6 }); pasa('down', G.DOWN); pasa('up', G.UP); pasa('streak', G.STREAK); { // la onda del golpe: el aire se deforma en un aro que se abre
    const i = G.FINAL.indexOf('void main(){'), cu = G.FINAL.slice(i).replace(/\buv\b/g, 'uw').replace('void main(){', 'void main(){ vec2 uw=uv; if(uOnda.w>0.){ vec2 as=vec2(uOut.x/uOut.y,1.), e=(uv-uOnda.xy)*as; float r=length(e), k=(r-uOnda.z)/.045; uw-=e/max(r,1e-3)/as*uOnda.w*k*exp(-k*k*.5)*1.65; }'); pasa('fin', cambia(G.FINAL.slice(0, i), 'uniform float uBar,uBN;', 'uniform float uBar,uBN; uniform vec4 uOnda;') + cu); } pasa('imp', IMPACTO); if (hi) { pasa('r0', RAYO0); pasa('r1', RAYO1); pasa('sum', SUMA); }
  const blanco = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanco.needsUpdate = true;

  // ---- velocidad propia de lo que se mueve: huesos y piezas rígidas ----
  const velS = new T.Scene(), fichas = new Map(), I4 = new T.Matrix4(); velS.matrixWorldAutoUpdate = false; const VU = { uVPn: { value: new T.Matrix4() }, uVPp: { value: new T.Matrix4() }, uVPj: { value: new T.Matrix4() }, uDepth: { value: null }, uNF: { value: new T.Vector2() } };
  const ficha = (m) => { const sk = m.isSkinnedMesh, u = { ...VU, uM: { value: new T.Matrix4() }, uMp: { value: new T.Matrix4() } }; if (sk) { u.uB = { value: new Float32Array(272) }; u.uBp = { value: new Float32Array(272) }; } const p = new T.Mesh(m.geometry, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: HEAD + VELV, fragmentShader: HEAD + VELF, uniforms: u, defines: sk ? { PIEL: '' } : {}, depthTest: false, depthWrite: false, blending: T.NoBlending, side: T.DoubleSide })); p.frustumCulled = false; p.matrixAutoUpdate = false; velS.add(p); const f = { m, p, u, sk, v: -9 }; fichas.set(m, f); return f; };
  const mide = new T.Vector3(), vistos = new Map(); let n = 0, vivos = [];
  // recorre lo visible: marca materiales nuevos para la sombra buena y apunta lo que se mueve
  const recorre = () => { vistos.clear(); vivos = []; const gig = []; scene.traverseVisible((m) => { if (!m.isMesh || !m.material) return; const L = Array.isArray(m.material) ? m.material : [m.material];
      if (pcss) L.forEach((x) => { if (x && x.isMeshStandardMaterial && !(x.defines && 'SEL' in x.defines)) { x.defines = { ...(x.defines || {}), SEL: '' }; x.needsUpdate = true; } });
      if (!hi || m.isInstancedMesh || !m.geometry.attributes.position || L.some((x) => !x || x.isShaderMaterial || x.transparent)) return;
      if (m.isSkinnedMesh) { if (m.skeleton.bones.length > 17) return; const c = vistos.get(m.skeleton) || 0; if (c > 1) return; vistos.set(m.skeleton, c + 1); const e = m.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]); if (s > 8) { gig.push([mide.set(e[12], e[13] + s, e[14]).distanceTo(cam.position), m]); return; } vivos.push(m); }
      else { const f = fichas.get(m), e = m.matrixWorld.elements; if (f && f.v === n - 1) { const a = f.u.uM.value.elements; let mv = false; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - e[i]) > 1e-5) { mv = true; break; } if (!mv && !f.on) { f.v = n; return; } vivos.push(m); } else if (!f || f.v !== n) vivos.push(m); } });
    gig.sort((a, b) => a[0] - b[0]).slice(0, 5).forEach(([d, m]) => { if (d < 95) vivos.push(m); }); if (vivos.length > 140) vivos.length = 140; };
  const velocidades = () => { fichas.forEach((f) => { f.p.visible = false; }); vivos.forEach((m) => { const f = fichas.get(m) || ficha(m), nuevo = f.v !== n - 1, u = f.u; f.p.geometry = m.geometry; const e = u.uM.value.elements, w = m.matrixWorld.elements; let mv = f.sk; if (!nuevo) { u.uMp.value.copy(u.uM.value); if (f.sk) u.uBp.value.set(u.uB.value); }
      if (f.sk) { u.uM.value.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse); u.uB.value.set(m.skeleton.boneMatrices.subarray(0, 272)); if (!f.bind) f.bind = m.bindMatrix.equals(I4); } else { if (!nuevo) for (let i = 0; i < 16; i++) if (Math.abs(e[i] - w[i]) > 1e-5) { mv = true; break; } u.uM.value.copy(m.matrixWorld); }
      if (nuevo) { u.uMp.value.copy(u.uM.value); if (f.sk) u.uBp.value.set(u.uB.value); } f.v = n; f.on = mv; f.p.visible = mv && !(f.sk && !f.bind); });
    if (n % 240 === 0) fichas.forEach((f, m) => { if (f.v < n - 240) { velS.remove(f.p); fichas.delete(m); } }); };

  // ---- estado ----
  const pcss = hi && parcheSombra(T), VPj = new T.Matrix4(), VPn = new T.Matrix4(), VPp = new T.Matrix4(), IVP = new T.Matrix4(), last = new T.Vector3(), dir = new T.Vector3(), ld = new T.Vector3(), sp = new T.Vector3(), sz = new T.Vector2(), jit = new T.Vector2(), NF = new T.Vector2(), GP = new Float32Array(24), GC = new Float32Array(24), HL = Array.from({ length: 6 }, () => null);
  const S = { foco: 10, ap: 0, ink: 1, streak: .05, exp: 1, imp: 0, ix: .5, iy: .5, is: 1, shut: 0 }; let hist = 0, primera = true, lt = 0, lf = 0, media = 0, nf = 0, antes = 0, muerto = false, cortado = false, camP = new T.Vector3();
  const rad = [key, sun].filter(Boolean).map((l) => [l, Math.max(1, Math.round(l.shadow.radius))]);
  // el gancho: lo primero que dibuja three después de los opacos. Aquí se hacen oclusión, niebla y tinta, y se cambia de superficie
  const gancho = new T.Mesh(tri, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, colorWrite: false, vertexShader: 'void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' })); gancho.frustumCulled = false; gancho.renderOrder = -1e6; gancho.userData.sinReflejo = true; scene.add(gancho); let tocado = false;
  const entre = () => { const ac = R.autoClear; R.autoClear = false; tocado = true; const ty = Math.tan(cam.fov * Math.PI / 360), f = n % 64;
    full('linz', I.z, { uDepth: I.dep, uNF: NF }); if (hi) { full('ao', I.ao, { uZ: I.z.texture, uProj: new T.Vector4(ty * I.w / I.h, ty, 0, 0), uFrame: f, uAOP: AOP }); full('aob', I.ao2, { uA: I.ao.texture, uZ: I.z.texture }); }
    let ng = 0; HL.forEach((h) => { if (!h) return; GP.set(h.p, ng * 4); GC.set(h.c, ng * 4); ng++; });
    full('fog', I.fog, { uC: I.col.texture, uDepth: I.dep, uAOt: hi ? I.ao2.texture : blanco, uIVP: IVP, uCam: camP, uFogC: FOGC, uFogP: FOGP, uGP: GP, uGC: GC, uNG: ng, uAOK: hi ? .9 : 0, uFar: 100, uInk: S.ink, uJ: n % 64, uNF: NF }); R.setRenderTarget(I.tras); R.autoClear = ac; };
  gancho.onBeforeRender = (r, s, c) => { if (c === cam && R.getRenderTarget() === I?.col) entre(); };
  const AOP = new T.Vector2(1, 1.7), FOGC = new T.Vector4(.46, .15, .055, 0), FOGP = new T.Vector4(.004, .10, -30, 0), UNO = new T.Vector3(1, 1, 1), LIFT = new T.Vector3(.004, .001, .003), UD = new T.Vector4(), UG = new T.Vector4(), UG2 = new T.Vector4(), OND = new T.Vector4(), UGS = new T.Vector2(.22, 1.03), UFL = new T.Vector4(), RK = new T.Vector3(), SOL = new T.Vector2(), T2 = [0, 1, 2].map(() => new T.Vector2());
  // el color de cada tramo, como el LOOK por zonas de Selecciones: tinte, sombras, contraste, saturación, exposición y niebla
  let halo = 1;      // fuerza de los rayos de sol (lens.rayos)
  const MIRADAS = { choque: [], calle: [[.80, 1.0, 1.12], [.0, .015, .027], .40, .84, 1.16, .0024, [.13, .13, .135]], muro: [[.92, 1, 1.13], [.0, .013, .030], .40, .96, 1.14, .0016, [.22, .13, .12]], llano: [[.97, 1, 1.07], [.002, .005, .016], .44, .90, 1.02, .0021, [.40, .14, .07]], boca: [[1.06, .92, .9], [.012, .0, .002], .36, 1.05, 1.0, .001, [.3, .08, .05]], silencio: [[.84, .95, 1.18], [.0, .008, .02], .55, .5, .9, .002, [.2, .12, .12]], siega: [[1, .97, 1.02], [.002, .002, .010], .60, .98, .90, .0030, [.44, .16, .07]], noche: [[.74, .86, 1.24], [.0, .005, .022], .55, .86, .86, .003, [.16, .07, .10]], bestia: [[.98, .97, 1.05], [.003, .004, .014], .46, 1.02, .98, .0026, [.36, .12, .07]], triunfo: [[1.05, 1, .95], [.006, .003, .004], .28, 1.05, 1.04, .0034, [.46, .17, .07]] }; let mir = '';
  const v2 = (x, y) => T2[0].set(x, y);

  const util = testigo();
  function pinta() {
    if (muerto) return; const w = performance.now(), dt = w - antes; antes = w; R.getDrawingBufferSize(sz); const W = Math.max(16, sz.x), H = Math.max(16, sz.y);
    // resolución interna según lo que tarde cada fotograma; se cambia en los cortes, para que no se note
    if (!window.__noAdapt && dt < 200) { media += (dt - media) * .06; nf++; if ((cortado && nf > 25) || (nf > 40 && media > 30)) { if (media > 19) { const piso = hi ? .5 : .45, r = util.mira(media, escala, w, escala <= piso); /* si bajar no sirve (ahorro de batería: 30 fps fijos), se queda nítido */ if (r === undefined) escala = Math.max(piso, escala * (media > 28 ? .72 : .86)); else if (r) escala = r; } else { util.bien(); if (media < 13.5) escala = Math.min(1, escala / .86); } nf = 0; } } cortado = false;
    if (!B || B.w !== W || B.h !== H) sale(W, H); const iw = Math.max(16, Math.round(W * escala)), ih = Math.max(16, Math.round(H * escala)); if (!I || I.w !== iw || I.h !== ih) entra(iw, ih);
    n++; const i = n % 16 + 1, jx = halton(i, 2) - .5, jy = halton(i, 3) - .5, p = cam.projectionMatrix.elements, p8 = p[8], p9 = p[9]; cam.updateMatrixWorld(); camP.setFromMatrixPosition(cam.matrixWorld); NF.set(cam.near, cam.far);
    VPn.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (!hist) VPp.copy(VPn); p[8] -= 2 * jx / iw; p[9] -= 2 * jy / ih; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); VPj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); IVP.copy(VPj).invert();
    rad.forEach(([l, r]) => { l.shadow.radius = r + (n % 64) / 64 * .999; }); recorre();
    const px = U.px.value; U.px.value = px * ih / H; const ac = R.autoClear; R.autoClear = true; tocado = false; R.setRenderTarget(I.col); R.render(scene, cam); if (!tocado) entre(); U.px.value = px; R.autoClear = false;
    p[8] = p8; p[9] = p9; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    full('vel', I.vel, { uDepth: I.dep, uIVP: IVP, uVPn: VPn, uVPp: VPp, uCam: camP }); if (hi) { velocidades(); VU.uVPn.value.copy(VPn); VU.uVPp.value.copy(VPp); VU.uVPj.value.copy(VPj); VU.uDepth.value = I.dep; VU.uNF.value.copy(NF); R.setRenderTarget(I.vel); R.render(velS, qc); }
    const dst = n & 1 ? B.h0 : B.h1, his = n & 1 ? B.h1 : B.h0; full('taa', dst, { uC: I.fog.texture, uV: I.vel.texture, uDepth: I.dep, uH: his.texture, uJit: jit.set(jx, jy), uIn: v2(iw, ih), uOut: sz, uBlend: hist ? Math.max(.1, 1 / (hist + 1)) : 1 }); hist = Math.min(99, hist + 1); VPp.copy(VPn);
    let img = dst; const dof = S.ap > 0, sh = S.shut, zt = I.z.texture; UD.set(S.foco || 1, dof ? S.ap * B.dof.height : 0, Math.max(3, B.dof.height * .022), 1);
    if (dof) { full('down', B.dp, { uC: dst.texture, uPx: v2(.5 / W, .5 / H), uFirst: 0 }); full('dof', B.dof, { uC: B.dp.texture, uZ: zt, uD: UD, uPx: v2(1 / B.dof.width, 1 / B.dof.height) }); }
    if (dof || sh > 0) { full('mb', B.mb, { uC: dst.texture, uV: I.vel.texture, uDf: dof ? B.dof.texture : blanco, uZ: zt, uD: UD, uShut: sh, uUseD: dof ? 1 : 0, uFrame: n % 64, uOut: sz, uNF: NF, uDepth: I.dep }); img = B.mb; }
    // rayos de sol entre las siluetas
    if (hi) { sp.copy(sun.position).sub(sun.target.position).normalize(); const fr = Math.max(0, sp.dot(dir)); sp.multiplyScalar(400).add(camP).project(cam); const k = fr > .25 && Math.abs(sp.x) < 2.2 && Math.abs(sp.y) < 2.2 ? Math.min(1, (fr - .25) * 2.5) * (1 - Math.min(1, Math.max(0, Math.max(Math.abs(sp.x), Math.abs(sp.y)) - 1.2))) : 0;
      if (k > .02) { SOL.set(sp.x * .5 + .5, sp.y * .5 + .5); full('r0', B.r0, { uC: img.texture, uZ: zt, uSol: SOL, uAs: W / H }); full('r1', B.r1, { uC: B.r0.texture, uSol: SOL, uK: .55, uFrame: n % 64 }); full('r1', B.r0, { uC: B.r1.texture, uSol: SOL, uK: .3, uFrame: (n + 7) % 64 }); full('sum', B.sum, { uC: img.texture, uR: B.r0.texture, uK: RK.set(.27, .20, .14).multiplyScalar(k * halo) }); img = B.sum; } }
    let s = img; B.dn.forEach((d, j) => { full('down', d, { uC: s.texture, uPx: v2(1 / s.width, 1 / s.height), uFirst: j ? 0 : 1 }); s = d; }); for (let j = B.dn.length - 1; j > 0; j--) { const u = B.up[j - 1]; full('up', u, { uC: s.texture, uP: B.dn[j - 1].texture, uPx: v2(1 / s.width, 1 / s.height), uK: 1 }); s = u; }
    let st = B.dn[1]; if (S.streak > 0) [[1.5, 4], [5, 0], [14, 0]].forEach(([k, th], j) => { const d = j % 2 ? B.s1 : B.s0; full('streak', d, { uC: st.texture, uStep: k, uTh: th, uPx: v2(1 / d.width, 1 / d.height) }); st = d; });
    const ca = g.post.ca ? g.post.ca.offset.x * 9 : .008, mo = globalThis.__impacto || S.imp, im = mo > 0; UG.set(1.24 * S.exp * (S.mex || 1), .095, .5, .028); UG2.set(ca, 0, .35, S.streak * 2.4);
    full('fin', im ? B.fin : null, { uC: img.texture, uB: s.texture, uS: st.texture, uG: UG, uG2: UG2, uTint: UNO, uLift: LIFT, uGS: UGS, uFrame: n % 1024, uOut: sz, uFlash: UFL, uBar: 0, uBN: 1 / B.dn.length, uOnda: OND });
    if (im) full('imp', null, { uC: B.fin.texture, uDepth: I.dep, uNF: NF, uOut: sz, uP: v2(S.ix, S.iy), uS: S.is, uM: mo });
    R.setRenderTarget(null); R.autoClear = ac;
  }
  comp.render = pinta; comp.setSize = () => {};

  return {
    // corte de plano o salto grande: el TAA y el desenfoque olvidan lo anterior
    set(c, t, k = 1) { c.updateMatrixWorld(); c.getWorldDirection(dir); const dt = Math.max(1 / 240, Math.abs(t - lt)); if (primera || last.distanceTo(c.position) > Math.max(1.2, 95 * dt) || ld.dot(dir) < Math.cos(Math.min(.5, 9 * dt)) || Math.abs(lf - c.fov) > 6) { hist = 0; cortado = true; } S.shut = calm ? 0 : k * Math.min(1.4, .8 / 48 / dt); last.copy(c.position); ld.copy(dir); lt = t; lf = c.fov; primera = false; },
    focus(d, a = 0) { S.foco = d; S.ap = a; }, ink(k) { S.ink = k; }, streak(k) { S.streak = k; }, exposicion(k) { S.exp = k; },
    rayos(k) { halo = k; }, mirada(k) { if (k === mir || !MIRADAS[k]) return; mir = k; const [t = [1, 1, 1], l = [.004, .001, .003], c = .22, s = 1.03, e = 1, d = .004, f = [.46, .15, .055]] = MIRADAS[k]; UNO.set(...t); LIFT.set(...l); UGS.set(c, s); S.mex = e; FOGP.x = d; FOGC.set(...f, 0); },
    impacto(m, x = .5, y = .5, s = 1) { S.imp = calm ? 0 : m; S.ix = x; S.iy = y; S.is = s; },
    // onda expansiva en pantalla: [x, y, radio, fuerza] o nada
    onda(o) { o && !calm ? OND.set(...o) : OND.set(0, 0, 0, 0); },
    // luz que se queda en el aire: posición del mundo, color lineal [r,g,b] y radio del núcleo. Sin color se apaga
    halo(i, p, c, r = 2) { HL[i] = c ? { p: p.isVector3 ? [p.x, p.y, p.z, r] : [...p, r], c: [...c, 0] } : null; },
    get escala() { return escala; }, set escala(k) { escala = k; },
    dispose() { if (muerto) return; muerto = true; suelta(I); suelta(B); quads.forEach((m) => m.dispose()); tri.dispose(); blanco.dispose(); fichas.clear(); rad.forEach(([l, r]) => { l.shadow.radius = r; }); comp.passes.push(...pases0); comp.setSize = setSize0; comp.render = render0; },
  };
}
