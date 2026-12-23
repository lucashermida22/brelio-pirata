// Vuelo libre por un mundo de cubos hecho con tools/malla.mjs. WebGL2, sin dependencias. Los datos se leen de /datos/ (tools/sirve.mjs), nunca del repo.
import { Sombreado } from './sombreado.js'
import { Dragon, vuelta } from './dragon.js'
import { cubos } from './cubos.js'
import { convocados } from './convocados.js'
import { graba } from './graba.js'
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), lienzo = $('canvas'), gl = lienzo.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
const dato = $('#dato'); if (!gl) { dato.textContent = 'Este navegador no puede abrir WebGL2.'; throw Error('sin WebGL2') }
const GRABA = Q.has('graba'); let VER = +(Q.get('lejos') || (GRABA ? 600 : 420)); const FOTO = Q.get('foto') || (GRABA ? '41,99,1066,20,100,1080,45' : null)

// ---------- matrices (en columnas) ----------
const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s } return r }
const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]) }
const orto = (r, n, z) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (z - n), 0, 0, 0, -(z + n) / (z - n), 1])
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, pro = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const ejes = f => { const r = uni(cruz(f, [0, 1, 0])), u = cruz(r, f); return [r, u] }
const vista = f => { const [r, u] = ejes(f); return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]) }      // sin traslado: todo va relativo al ojo

// ---------- programas ----------
// Cada cara son 32 bytes en una textura (dos texeles) que el sombreador lee solo: seis vértices por cara, sin atributos.
const CARA = `uniform highp usampler2D Q;uniform int ini;vec3 aP,aU,aV;vec4 aT,aK,aL,aA;float aC,aH;int esq;
vec4 oct(uint v){return vec4(v&255u,(v>>8)&255u,(v>>16)&255u,v>>24);}float cor(uint v){return float(int(v<<16)>>16);}float bay(uint v,int d){return float(int(v<<(24-d))>>24);}
void lee(){int i=ini+gl_VertexID/6,k=gl_VertexID%6;esq=k<3?k:k==3?2:k==4?1:3;ivec2 c=ivec2((i&2047)*2,i>>11);uvec4 a=texelFetch(Q,c,0),b=texelFetch(Q,c+ivec2(1,0),0);
 aP=vec3(cor(a.x),cor(a.x>>16),cor(a.y));aU=vec3(bay(a.y,16),bay(a.y,24),bay(a.z,0));aV=vec3(bay(a.z,8),bay(a.z,16),bay(a.z,24));aT=oct(a.w);aC=float(b.x&65535u);vec4 y=oct(b.y),z=oct(b.z),w=oct(b.w);aK=vec4(float((b.x>>16)&255u),float(b.x>>24),y.xy);aL=vec4(y.zw,z.xy);aA=vec4(z.zw,w.xy);aH=float(b.w>>16);}
uniform vec3 base;uniform float seg;uniform highp vec3 ojo;vec2 e(){return vec2(float(esq&1),float(esq>>1));}
vec3 sitio(vec2 q,int fl){vec3 p=(aP+aU*q.x+aV*q.y)/64.;vec3 m=base+ojo;if((fl&8)!=0){float h=(q.y<.5?1.:0.);p.xz+=h*.045*vec2(sin(seg*1.7+(p.x+m.x)*.6+(p.z+m.z)*.9),cos(seg*1.3+(p.x+m.x)*.8));}if((fl&16)!=0){vec3 w=p+m;p+=.018*vec3(sin(seg*1.4+w.y+w.z*.7),sin(seg*1.1+w.x),cos(seg*1.2+w.y+w.x*.5));}return p+base;}
vec2 tex(vec2 q){vec2 s=(int(aK.w)&1)!=0?q.yx:q;return mix(aT.xy,aT.zw,s)/128.;}`
// Píxeles nítidos de cerca, con el borde suavizado a un píxel de pantalla: el filtro anisótropo del navegador los emborrona
const PIXEL = `vec4 pixel(sampler2DArray T,vec3 c){vec2 p=c.xy*16.,x=dFdx(c.xy),y=dFdy(c.xy),w=max(abs(x)+abs(y),1e-6)*16.,f=fract(p)-.5;p=floor(p)+.5+mix(clamp((abs(f)-.5)/w+.5,0.,.5)*sign(f),f,step(1.,w));return textureGrad(T,vec3(p/16.,c.z),x,y);}`
const LUZ = `uniform vec3 sol,colSol,colCielo,colBruma;uniform float bruma,nether;
const float PI=3.14159;float azar(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 cielo(vec3 d){if(nether>.5)return colBruma;float y=max(d.y,0.),h=exp(-y*3.4);vec3 c=mix(vec3(.045,.17,.66),vec3(.30,.56,.98),h);float s=max(dot(d,sol),0.);return c+vec3(1.,.72,.42)*(.22*pow(s,18.)+.35*pow(s,160.))*(.4+.6*h);}
vec3 tono(vec3 c){c*=.86;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));return clamp(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.22),0.,1.);}
vec3 lejos(vec3 c,vec3 d,float t){float f=1.-exp(-pow(t*bruma,2.2));return mix(c,nether>.5?colBruma:cielo(normalize(vec3(d.x,abs(d.y)*.25+.02,d.z))),f);}`
function programa(v, f) {
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) } return { p, u }
}
const SOMBRA = programa(CARA + `uniform mat4 M;out vec3 vT;void main(){lee();int fl=int(aK.w);vec2 q=e();vT=vec3(tex(q),aC);gl_Position=M*vec4(sitio(q,fl),1.);}`, `uniform sampler2DArray T;in vec3 vT;void main(){if(texture(T,vT).a<.4)discard;}`)
const MUNDO = programa(CARA + `uniform mat4 M;uniform mat4 MS[2];out vec3 vT,vW;out vec2 vQ;out vec3 vS0,vS1;flat out vec3 vK,vN;flat out vec4 vL,vA;flat out int vF;
void main(){lee();int fl=int(aK.w);vec2 q=e();vec3 w=sitio(q,fl);vT=vec3(tex(q),aC);vQ=q;vK=pow(aK.rgb/255.,vec3(2.2));vN=normalize(cross(aV,aU));vL=aL;vA=aA;vF=fl;vW=w;vec3 s=w+vN*.06;vS0=(MS[0]*vec4(s,1.)).xyz*.5+.5;vS1=(MS[1]*vec4(s+vN*.25,1.)).xyz*.5+.5;gl_Position=M*vec4(w,1.);}`, LUZ + `
uniform sampler2DArray T;uniform sampler2DShadow S0,S1;uniform float seg,pase;uniform vec3 ojo;in vec3 vT,vW;in vec2 vQ;in vec3 vS0,vS1;flat in vec3 vK,vN;flat in vec4 vL,vA;flat in int vF;out vec4 o;
${PIXEL}
float som(sampler2DShadow S,vec3 p,float r){float s=0.;for(int i=0;i<4;i++)s+=texture(S,vec3(p.xy+(vec2(i&1,i>>1)-.5)*r,p.z));return s*.25;}
float bil(vec4 c){return mix(mix(c.x,c.y,vQ.x),mix(c.z,c.w,vQ.x),vQ.y);}
float ond(vec2 p){return sin(p.x*.9+seg*1.1)*.5+sin(p.y*1.3-seg*.9+p.x*.4)*.35+sin((p.x+p.y)*2.7+seg*1.9)*.2+sin(p.x*4.1-p.y*3.3+seg*2.3)*.1;}
void main(){vec4 t=pixel(T,vT);float lod=textureQueryLodX();if((vF&32)!=0&&pase<.5){float a=t.a*(1.+lod*.22);a=clamp((a-.5)/max(fwidth(a),.0001)+.5,0.,1.);if(a<.03)discard;t.a=a;}else if(pase<.5)t.a=1.;
 vec3 al=t.rgb*vK,n=vN;vec4 ci=floor(vL/16.),la=vL-ci*16.;float c=bil(ci)/15.,l=bil(la)/15.,ao=bil(vA)/255.;ao=ao*ao*.55+ao*.45;float d=length(vW);vec3 dir=vW/d;
 float sh=0.;if(nether<.5){vec2 b=abs(vS0.xy-.5);float k=max(b.x,b.y);sh=k<.47?som(S0,vS0,1./2048.):0.;vec2 b1=abs(vS1.xy-.5);float k1=max(b1.x,b1.y);float s1=k1<.49?som(S1,vS1,1./2048.):smoothstep(.8,.95,c);sh=k<.43?sh:mix(sh,s1,k<.47?smoothstep(.43,.47,k):1.);}
 float nl=max(dot(n,sol),0.);if((vF&24)!=0)nl=mix(nl,.62,(vF&8)!=0?1.:.45);float cc=pow(c,1.7);
 vec3 amb=colCielo*cc*(.62+.38*n.y)*ao+vec3(.24,.27,.14)*cc*(.5-.5*n.y)*ao;vec3 lam=vec3(1.,.60,.30)*(l*l*l*2.1+l*.22)*(.35+.65*ao);
 vec3 E=amb+lam+colSol*nl*sh+vec3(.018,.02,.028)*ao;if(nether>.5)E+=vec3(.42,.27,.24)*(.72+.2*n.y+.1*abs(n.x))*ao;
 if((vF&4)!=0){vec3 w=vW+ojo;float a=.12;vec2 g=vec2(ond(w.xz+vec2(a,0.))-ond(w.xz-vec2(a,0.)),ond(w.xz+vec2(0.,a))-ond(w.xz-vec2(0.,a)));if(n.y>.5)n=normalize(vec3(-g.x*.16,1.,-g.y*.16));float F=.02+.98*pow(1.-max(dot(-dir,n),0.),5.);vec3 r=reflect(dir,n);r.y=abs(r.y);vec3 cu=vK*(colCielo*cc*.55+colSol*max(sol.y,0.)*sh*.22+lam)*(.62+.5*t.r);vec3 re=cielo(r)*cc;float sp=pow(max(dot(r,sol),0.),420.)*18.*sh;o=vec4(tono(lejos(mix(cu,re,F)+colSol*sp*.35,dir,d)),mix(.72,1.,clamp(F*1.5+sp,0.,1.)));return;}
 vec3 col=al*E;if((vF&2)!=0)col=max(col,al*al*1.15+al*.95);o=vec4(tono(lejos(col,dir,d)),pase<.5?t.a:max(t.a,.12));}`.replace('textureQueryLodX()', '.5*log2(max(max(dot(dFdx(vT.xy),dFdx(vT.xy)),dot(dFdy(vT.xy),dFdy(vT.xy)))*256.,1.))'))
const CIELO = programa(`out vec2 v;void main(){v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(v,.99999,1.);}`, LUZ + `uniform vec3 F,R,U,ojo;uniform float seg;in vec2 v;out vec4 o;
float nube(vec2 c){vec2 i=floor(c/4.),f=fract(c/4.);f=f*f*(3.-2.*f);float a=mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);return step(.60,a*.8+azar(c)*.2);}
void main(){vec3 d=normalize(F+R*v.x+U*v.y);vec3 c=cielo(d);if(nether<.5){vec3 sx=normalize(cross(sol,vec3(0,1,0))),sy=cross(sx,sol);vec2 q=vec2(dot(d,sx),dot(d,sy))/max(dot(d,sol),.001);if(dot(d,sol)>0.&&max(abs(q.x),abs(q.y))<.052)c=vec3(9.,7.8,5.6);
 float h=232.-ojo.y,s=sign(h);if(d.y*s>.012){float gr=7.,t0=h/d.y,t1=(h+gr*s)/d.y;float a=0.,luz=1.;for(int i=0;i<7;i++){float t=mix(t0,t1,float(i)/6.);vec2 p=(ojo.xz+d.xz*t+vec2(seg*1.1,0.))/14.;if(nube(floor(p))>.5){a=1.;luz=i==0?(s>0.?.80:1.06):.94+.1*float(i)/6.;break;}}
  float fa=exp(-t0*.0011);c=mix(c,vec3(1.25,1.28,1.34)*luz,a*.88*fa);}}o=vec4(tono(c),1.);}`)
const F = { SOMBRA, MUNDO, CIELO }

// ---------- mundo ----------
const base = 'datos/', info = Object.fromEntries((await Promise.all(['normal', 'nether'].map(d => fetch(base + d + '.json').then(r => r.ok ? r.json() : null).catch(() => null)))).filter(Boolean).map(i => [i.dim, i]))
const sitios = await fetch(base + 'sitios.json').then(r => r.ok ? r.json() : []).catch(() => [])
if (!info.normal && !info.nether) { dato.textContent = 'No encuentro el mundo en /datos/.'; throw Error('sin datos') }
const tex = new Uint8Array(await (await fetch(base + 'texturas.bin')).arrayBuffer()), capas = tex.length / 1024
// el color de los agujeros se rellena con el medio, para que de lejos no salgan bordes negros
for (let c = 0; c < capas; c++) { let s = [0, 0, 0], n = 0; for (let i = c * 1024; i < c * 1024 + 1024; i += 4) if (tex[i + 3] > 12) { for (let k = 0; k < 3; k++) s[k] += tex[i + k]; n++ } if (n && n < 256) for (let i = c * 1024; i < c * 1024 + 1024; i += 4) if (tex[i + 3] <= 12) for (let k = 0; k < 3; k++) tex[i + k] = s[k] / n }
const SUELTAS = 96; let suelta1 = capas; const capaNueva = q => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, suelta1, 16, 16, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); return suelta1++ }      // para figuras
const T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.SRGB8_ALPHA8, 16, 16, capas + SUELTAS); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 16, 16, capas, gl.RGBA, gl.UNSIGNED_BYTE, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8)
const LS = 2048, sombras = [70, 340].map(r => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, LS, LS); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f, r, c: null, M: null, losas: -1 } })
let dim = info.normal ? 'normal' : 'nether', vivas = new Map(), pidiendo = 0, cuenta = 0
const ANCHO = 2048
const lee = async l => new Response((await fetch(base + l.f)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
const extras = [], puestas = new Map()      // grupos que se mueven, y losas cambiadas por otra
/** Losa suelta, fuera del reparto: { l, g, b, d }. pone(f, losa) la dibuja en lugar de la del fichero f. */
const losa = async l => { const q = { l, g: [], b: null }; q.d = await lee(l); sube(q, q.d); return q }, pone = (f, q) => { if (q) puestas.set(f, q); else puestas.delete(f); cuenta++ }
async function trae(l) {
  const q = { l, g: [], b: null }; vivas.set(l.f, q); pidiendo++
  try { const d = await lee(l); if (vivas.get(l.f) !== q) return; sube(q, d) } catch (e) { console.error(e); vivas.delete(l.f) } finally { pidiendo-- }
}
function sube(q, d) {
    const l = q.l, filas = Math.ceil(d.byteLength / 32 / ANCHO), p = new Uint32Array(filas * ANCHO * 8); p.set(new Uint32Array(d)); q.b = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.b); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, ANCHO * 2, filas); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ANCHO * 2, filas, gl.RGBA_INTEGER, gl.UNSIGNED_INT, p); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    let o = 0; q.g = l.g.map(g => { const r = { ...g, o, b: q.b }; o += g.n + g.nt; return r }); cuenta++
}
const suelta = q => { gl.deleteTexture(q.b); vivas.delete(q.l.f); cuenta++ }
const dl = l => { const g = l.g[0], x = Math.floor(g.x / 128) * 128, z = Math.floor(g.z / 128) * 128; return Math.hypot(Math.max(x - C.p[0], 0, C.p[0] - x - 128), Math.max(z - C.p[2], 0, C.p[2] - z - 128)) }
let faltan = 1; function reparte() { const ls = info[dim].losas.map(l => [dl(l), l]).filter(q => q[0] < VER).sort((a, b) => a[0] - b[0]); for (const q of vivas.values()) if (q.b && dl(q.l) > VER + 100) suelta(q); faltan = 0; for (const [, l] of ls) { const q = vivas.get(l.f); if (!q) { if (pidiendo < 4) trae(l); faltan++ } else if (!q.b) faltan++ } }

// ---------- cámara ----------
const C = { p: [60, 150, 1040], g: 0, i: -.2, f: 70, vel: 24, v: [0, 0, 0] }
const mira = (p, o) => { const d = uni([o[0] - p[0], o[1] - p[1], o[2] - p[2]]); C.p = [...p]; C.g = Math.atan2(d[0], d[2]); C.i = Math.asin(d[1]); C.v = [0, 0, 0] }, frente = () => [Math.sin(C.g) * Math.cos(C.i), Math.sin(C.i), Math.cos(C.g) * Math.cos(C.i)]
function ve(s) { const d = s.dim || 'normal'; if (d !== dim && info[d]) { [...vivas.values()].forEach(q => q.b ? suelta(q) : vivas.delete(q.l.f)); dim = d } mira(s.desde, s.hacia); C.f = s.f || 70 }
for (const s of sitios) { if (!info[s.dim || 'normal']) continue; const b = document.createElement('button'); b.textContent = s.nombre; b.onclick = () => { ve(s); b.blur() }; $('#sitios').append(b) }
if (sitios.length) ve(sitios.find(s => s.nombre === Q.get('sitio')) || sitios[0]); if (FOTO) { document.body.classList.add('foto'); if (FOTO.includes(',')) { const n = FOTO.split(',').map(Number); ve({ dim: Q.get('dim') || 'normal', desde: n.slice(0, 3), hacia: n.slice(3, 6), f: n[6] }) } }
const te = new Set(); addEventListener('keydown', e => { te.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault() }); addEventListener('keyup', e => te.delete(e.code)); addEventListener('blur', () => te.clear())
let arr = null; lienzo.onclick = () => lienzo.requestPointerLock?.()?.catch?.(() => {}); document.addEventListener('pointerlockchange', () => document.body.classList.toggle('volando', document.pointerLockElement === lienzo))
const gira = (x, y) => { C.g -= x * .0022; C.i = Math.max(-1.55, Math.min(1.55, C.i - y * .0022)) }; addEventListener('mousemove', e => { if (document.pointerLockElement === lienzo) gira(e.movementX, e.movementY) })
lienzo.addEventListener('touchstart', e => { arr = e.touches[0] }); lienzo.addEventListener('touchmove', e => { const t = e.touches[0]; gira((arr.clientX - t.clientX) * -2, (arr.clientY - t.clientY) * -2); arr = t; e.preventDefault() }, { passive: false })
addEventListener('wheel', e => { C.vel = Math.max(4, Math.min(160, C.vel * Math.exp(-e.deltaY * .002))) })
function mueve(dt) { const f = frente(), r = uni(cruz(f, [0, 1, 0])), q = [0, 0, 0], s = (v, k) => v.forEach((x, i) => { q[i] += x * k }); if (te.has('KeyW') || te.has('ArrowUp')) s(f, 1); if (te.has('KeyS') || te.has('ArrowDown')) s(f, -1); if (te.has('KeyD') || te.has('ArrowRight')) s(r, 1); if (te.has('KeyA') || te.has('ArrowLeft')) s(r, -1); if (te.has('Space')) q[1]++; if (te.has('ShiftLeft') || te.has('ShiftRight')) q[1]--; const l = Math.hypot(...q) || 1, k = 1 - Math.exp(-dt * 7); for (let i = 0; i < 3; i++) { C.v[i] += (q[i] / l * C.vel - C.v[i]) * k; C.p[i] += C.v[i] * dt } }

// ---------- pintar ----------
const SOL = uni([-.52, .62, .42]), hoja = (P, tx = true) => { gl.useProgram(P.p); const u = P.u; if (u.T && tx) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T); gl.uniform1i(u.T, 0) } if (u.sol) { const n = dim === 'nether'; gl.uniform3fv(u.sol, SOL); gl.uniform3f(u.colSol, 2.7, 2.25, 1.62); gl.uniform3f(u.colCielo, .62, .80, 1.12); gl.uniform3fv(u.colBruma, n ? [.13, .028, .022] : [.6, .8, 1]); gl.uniform1f(u.bruma, n ? 1 / 150 : 1 / (VER * 1.25)); gl.uniform1f(u.nether, n ? 1 : 0) } return u }
function* visibles(M, o) { yield* extras.filter(g => !g.fuera && g.n + g.nt); for (const [f, q0] of vivas) for (const g of (puestas.get(f) || q0).g) { const x = g.x - o[0], y0 = g.y0 - o[1], y1 = g.y1 - o[1], z = g.z - o[2]; let f = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 8; i++) { const a = x + (i & 1) * 32, b = i & 2 ? y1 : y0, c = z + (i >> 2) * 32, w = M[3] * a + M[7] * b + M[11] * c + M[15]; for (let e = 0; e < 3; e++) { const v = M[e] * a + M[4 + e] * b + M[8 + e] * c + M[12 + e]; if (v < -w) f[e * 2]++; if (v > w) f[e * 2 + 1]++ } } if (f.every(v => v < 8)) yield g } }
// tramos de un grupo cuyas orientaciones se ven (bits: 0 a 5 orientación, 6 torcidas, 7 plantas, 8 hojas tapadas por hojas)
function* tramos(g, mira) { let a = 0, i0 = -1; const N = g.nd.length; for (let i = 0; i <= N; i++) { if (i < N && !g.nd[i]) continue; const si = i < N && mira >> i & 1; if (si && i0 < 0) i0 = a; if (!si && i0 >= 0) { yield [i0, a - i0]; i0 = -1 } if (i < N) a += g.nd[i] } }
/** Qué se ve de un grupo desde un punto: orientaciones, y de cerca también plantas y hojas de dentro */
const seVe = (g, o) => { const l = Math.hypot(Math.max(g.x - o[0], 0, o[0] - g.x - 32), Math.max(g.z - o[2], 0, o[2] - g.z - 32)); return 64 | (l < 140 ? 128 : 0) | (l < 64 ? 256 : 0) | (o[1] < g.y1 ? 1 : 0) | (o[1] > g.y0 ? 2 : 0) | (o[2] < g.z + 32 ? 4 : 0) | (o[2] > g.z ? 8 : 0) | (o[0] < g.x + 32 ? 16 : 0) | (o[0] > g.x ? 32 : 0) }
const HACIA_SOL = s => 64 | (s[1] < 0 ? 1 : 2) | (s[2] < 0 ? 4 : 8) | (s[0] < 0 ? 16 : 32)
/** Pinta q caras de un grupo desde la d. Llama antes a empieza(u) cada vez que cambies de programa. */
let puesta = null; const empieza = u => { puesta = null; gl.uniform1i(u.Q, 15); gl.bindVertexArray(vacio) }, vacio = gl.createVertexArray()
const caja = (u, g, o, d, q) => { if (puesta !== g.b) { puesta = g.b; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, g.b) } gl.uniform3f(u.base, g.x - o[0], -o[1], g.z - o[2]); gl.uniform1i(u.ini, g.o); gl.drawArrays(gl.TRIANGLES, d * 6, q * 6) }
const mover = (B, o, q) => mul(B, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0] - q[0], o[1] - q[1], o[2] - q[2], 1]))
let caras = 0, aspecto = Q.get('aspecto') || 'suave', hora = Q.get('hora') || 'tarde'
let S = null; try { S = new Sombreado({ gl, T, CARA, programa, visibles, tramos, seVe, HACIA_SOL, empieza, caja, SOMBRA, mul, persp, orto, vista, ejes, mover, pro, uni, PIXEL, LADO: +(Q.get('sombras') || (GRABA ? 4096 : 2048)) }) } catch (e) { console.error(e); aspecto = 'sin' }
function pinta(seg, quieta) { if (aspecto === 'sin') pintaSimple(seg); else S.pinta({ seg, quieta, C, VER, nether: dim === 'nether', aspecto, hora, cuenta, f: frente(), escala, w: lienzo.clientWidth, h: lienzo.clientHeight }) }
let escala = +(Q.get('escala') || 1)
function pintaSimple(seg) {
  const e = Math.min(devicePixelRatio || 1, +(Q.get('escala') || 1.5)), w = Math.round(lienzo.clientWidth * e), h = Math.round(lienzo.clientHeight * e); if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h }
  const f = frente(), V = vista(f), [R, U] = ejes(f), P = persp(C.f * Math.PI / 180, w / h, .1, VER * 1.7), M = mul(P, V), o = C.p; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.disable(gl.BLEND)
  if (dim === 'normal') { const u = hoja(SOMBRA); gl.uniform1f(u.seg, seg); gl.uniform3fv(u.ojo, o); empieza(u); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2)
    sombras.forEach((s, k) => { const c = [0, 1, 2].map(i => o[i] + f[i] * s.r * .62), pas = Math.hypot(...c.map((v, i) => v - (s.c?.[i] ?? 1e9))); if (k && pas < 24 && s.losas === cuenta) return
      const L = SOL.map(v => -v), VS = vista(L), [r, up] = ejes(L), t = 2 * s.r / LS, a = Math.round(pro(c, r) / t) * t, b = Math.round(pro(c, up) / t) * t, d = pro(c, L); s.c = c; s.losas = cuenta; s.q = [0, 1, 2].map(i => r[i] * a + up[i] * b + L[i] * d); s.B = mul(orto(s.r, -600, 600), VS)
      const m = mover(s.B, o, s.q); gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, LS, LS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.M, false, m); for (const g of visibles(m, o)) for (const [d, q] of tramos(g, HACIA_SOL(SOL) | (k ? 0 : 128))) caja(u, g, o, d, q) }); gl.disable(gl.POLYGON_OFFSET_FILL) }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT)
  const u = hoja(MUNDO); gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.ojo, o); gl.uniform1f(u.seg, seg); sombras.forEach((s, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(u['S' + i], 1 + i) }); gl.uniformMatrix4fv(u.MS, false, Float32Array.from(sombras.flatMap(s => [...(s.B ? mover(s.B, o, s.q) : M)])))
  const v = [...visibles(M, o)], de = g => Math.hypot(g.x + 16 - o[0], (g.y0 + g.y1) / 2 - o[1], g.z + 16 - o[2]); v.forEach(g => { g.d = de(g) }); v.sort((a, b) => a.d - b.d); caras = 0
  empieza(u); gl.uniform1f(u.pase, 0); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const g of v) for (const [d, q] of tramos(g, seVe(g, o))) { caja(u, g, o, d, q); caras += q } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
  const c = hoja(CIELO, false), tf = Math.tan(C.f * Math.PI / 360); gl.uniform3fv(c.F, f); gl.uniform3fv(c.R, R.map(q => q * tf * w / h)); gl.uniform3fv(c.U, U.map(q => q * tf)); gl.uniform3fv(c.ojo, o); gl.uniform1f(c.seg, seg); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(vacio); gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.useProgram(MUNDO.p); empieza(u); gl.uniform1f(u.pase, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); for (const g of v.reverse()) if (g.nt) { caja(u, g, o, g.n, g.nt); caras += g.nt } gl.disable(gl.BLEND)
}
for (const [grupo, ops, pon] of [['Aspecto', [['suave', 'Suave'], ['calido', 'Cálido'], ['sin', 'Sin shaders']], v => { aspecto = S ? v : 'sin' }], ['Hora', [['dia', 'Mediodía'], ['tarde', 'Atardecer'], ['noche', 'Noche']], v => { hora = v }]]) { const d = document.createElement('span'); d.className = 'grupo'; for (const [v, t] of ops) { const b = document.createElement('button'); b.textContent = t; b.className = v === aspecto || v === hora ? 'puesto' : ''; b.onclick = () => { pon(v); d.querySelectorAll('button').forEach(q => { q.className = q === b ? 'puesto' : '' }); b.blur() }; d.append(b) } $('#luces').append(d) }
// el dragón, si está en los datos: da vueltas alrededor del sitio en el que estés
let D = null, centro = null, conDragon = null; if (S) conDragon = Dragon.trae(base + 'dragon.glb', S).then(d => { D = d; if (!d) return; const b = document.createElement('button'); b.textContent = 'Dragón'; b.onclick = () => { b.classList.toggle('puesto'); S.dragon = S.dragon ? null : D; b.blur(); if (S.dragon) { const s = sitios.reduce((a, q) => { const k = Math.hypot(q.hacia[0] - C.p[0], q.hacia[2] - C.p[2]); return k < a[0] ? [k, q] : a }, [1e9, null])[1]; centro = s ? [s.hacia[0], s.hacia[1] + 22, s.hacia[2]] : [C.p[0], C.p[1], C.p[2] + 60]; D.vivo = false } }; $('#luces').append(b) }).catch(e => console.error(e))
const vuela = t => { if (S?.dragon && dim === 'normal') { const q = vuelta(centro, 62, t); D.pon(q.mezclas, q.M) } }
window.volar = { get S() { return S }, get D() { return D }, vuelta, C, ve, mira, pinta, gl, base, extras, capaNueva, losa, pone, cubos, convocados, listo: () => !faltan && !pidiendo, reparte }
if (FOTO) { dato.textContent = ''; const t = setInterval(() => { reparte(); if (!faltan && !pidiendo) { clearInterval(t); if (!Q.get('video') && !GRABA) for (let i = 0; i < +(Q.get('pasadas') || 2); i++) { pinta(3, true); gl.finish() } window.listo = true; if (GRABA) conDragon.then(() => graba(volar, Q, lienzo)).catch(e => { console.error(e); document.title = `Error: ${e.message}` }) } }, 200) }
else { let ant = performance.now(), n = 0, t0 = ant, r0 = 0; const cua = t => { requestAnimationFrame(cua); if (t - ant < 7) return; const dt = Math.min(.1, (t - ant) / 1000); ant = t; mueve(dt); if (t - r0 > 250) { r0 = t; reparte() } vuela(t / 1000); pinta(t / 1000); n++; if (t - t0 > 500) { dato.textContent = `${Math.round(n * 1000 / (t - t0))} fps   x ${Math.round(C.p[0])}  y ${Math.round(C.p[1])}  z ${Math.round(C.p[2])}${faltan ? '   cargando…' : ''}`; if (!faltan && document.hasFocus() && n * 1000 / (t - t0) < 57) { if (escala > .62) escala = Math.max(.6, escala - .1); else if (VER > 220) VER -= 40 } n = 0; t0 = t } }; requestAnimationFrame(cua) }
