// Estilo JoJo: último pase sobre la imagen ya revelada. Tinta en los contornos, tres tonos planos, tramas de puntos y rayado, colores imposibles y cielo de rayos.
// Vale para cualquier plano y cualquier mundo: const J = crearEstilo(E); await J.lista; en cada fotograma, J.pon(D.post, { k, paleta, caja, ... }).
//   caja [[x,y,z],[x,y,z]]: lo que queda dentro (en metros) guarda sus colores; lo demás se va a los tres de la paleta.
//   dibujado [[x,y,z],[x,y,z]]: lo que ya viene con tinta y sombras planas (el Mati 3D); se queda como está.
//   caras [[x,y,z,r]…]: esferas que se quedan sin tocar, para las fotos de los amigos.
const GLSL = `
uniform sampler2D uImg, uDepth; uniform vec2 uJit, uOut, uCentro; uniform mat4 uIVP; uniform vec3 uCam, uCaja0, uCaja1, uDib0, uDib1, uA, uB, uC, uR1, uR2; uniform vec4 uCara[12], uOnda, uPanel;
uniform float uT, uK, uLejos, uLineas, uSepia, uGiro, uNR, uFrio, uTinta, uLiso;
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec3 mundo(vec2 p,float d){ vec4 w=uIVP*vec4(vec3(p,d)*2.-1.,1.); return w.xyz/w.w; }
// 1/distancia: en una pared lisa es lineal en la pantalla, así que su segunda diferencia solo salta en los contornos
float inv(vec2 p){ float d=texture(uDepth,p).r; return 1./max(length(mundo(p,d)-uCam),.05); }
vec3 satura(vec3 c,float k){ return clamp(mix(vec3(lu(c)),c,k),0.,1.); }
void main(){
  float px=uOut.y/1080.; vec2 e=1./uOut, asp=vec2(uOut.x/uOut.y,1.), q=uv+uJit; vec3 cru=texture(uImg,uv).rgb;
  // viñeta inclinada: fuera no se pinta nada, y el borde va en negro
  if(uPanel.w>.5){ float x=uv.x+(uv.y-.5)*uPanel.z, b=5.*px*e.x, m=min(x-uPanel.x,uPanel.y-x); if(m<0.) discard; if(m<b*2.){ o=vec4(.03,.02,.05,1.); return; } }
  float d=texture(uDepth,q).r; vec3 W=mundo(q,d), rd=normalize(W-uCam); float z=length(W-uCam); bool cielo=d>=.999999||z>3500.;
  bool dib=!cielo&&all(greaterThan(W,uDib0))&&all(lessThan(W,uDib1));
  // manchas planas: de cuatro cuadrantes, la media del más liso. Es lo más caro del pase: solo donde se va a ver
  vec3 c=cru; if(!cielo&&!dib){
  vec3 a0=vec3(0.),a1=a0,a2=a0,a3=a0; float v0=0.,v1=0.,v2=0.,v3=0.; vec2 s=e*1.5*px;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec3 c=texture(uImg,uv+vec2(i,j)*s).rgb; float l=lu(c); l*=l;
    if(i<=0&&j<=0){ a0+=c; v0+=l; } if(i>=0&&j<=0){ a1+=c; v1+=l; } if(i<=0&&j>=0){ a2+=c; v2+=l; } if(i>=0&&j>=0){ a3+=c; v3+=l; } }
  a0/=9.; a1/=9.; a2/=9.; a3/=9.; v0=v0/9.-lu(a0)*lu(a0); v1=v1/9.-lu(a1)*lu(a1); v2=v2/9.-lu(a2)*lu(a2); v3=v3/9.-lu(a3)*lu(a3);
  c=a0; float v=v0; if(v1<v){ v=v1; c=a1; } if(v2<v){ v=v2; c=a2; } if(v3<v) c=a3; }
  float l=lu(c);
  // tinta
  float lw=1.35*px, i0=inv(q), sal=0.; vec2 dx=vec2(e.x*lw,0.),dy=vec2(0.,e.y*lw);
  float ix=inv(q-dx)+inv(q+dx)-2.*i0, iy=inv(q-dy)+inv(q+dy)-2.*i0, id=inv(q-dx-dy)+inv(q+dx+dy)-2.*i0, ie=inv(q-dx+dy)+inv(q+dx-dy)-2.*i0;
  sal=max(max(abs(ix),abs(iy)),max(abs(id),abs(ie)))/i0; float tz=cielo?.0:smoothstep(.018,.05,sal); if(cielo) tz=smoothstep(1.,3.,sal)*step(1./uLejos,(sal+1.)*i0);
  float gx=lu(texture(uImg,uv+dx).rgb)-lu(texture(uImg,uv-dx).rgb), gy=lu(texture(uImg,uv+dy).rgb)-lu(texture(uImg,uv-dy).rgb), tl=smoothstep(.13,.30,length(vec2(gx,gy)));
  bool suj=!cielo&&all(greaterThan(W,uCaja0))&&all(lessThan(W,uCaja1));
  vec2 fp=uv*uOut/px; float fino=smoothstep(500.,30.,z);
  mat2 g45=mat2(.7071,.7071,-.7071,.7071); vec2 t=g45*fp/8.5; float pun=length(fract(t)-.5), ray=abs(fract((fp.x+fp.y)/9.)-.5);
  vec3 r;
  if(dib){ r=satura(cru,1.12); tz=0.; suj=true; }      // el Mati 3D ya viene dibujado, con su tinta
  else if(suj){      // el protagonista: su color, en tres tonos, con la sombra rayada
    float n=l<.10?.42:l<.34?.80:1.12, som=smoothstep(.12,.05,l); vec3 k=satura(c/max(l,.02)*mix(l,l<.10?.055:l<.34?.26:.62,.62),1.55); r=k*mix(1.,n,.35)+uA*.10; r=mix(r,uB*.75+.06,smoothstep(.20,.05,ray)*smoothstep(.02,.05,l)*som*.8);
    tz=max(tz,tl*.75);
  } else {      // el resto: tres colores y trama de puntos entre uno y otro
    float p1=smoothstep(.02,.30,l), p2=smoothstep(.34,.82,l); r=mix(uA,uB,step(pun,p1*.74)); r=mix(r,uC,step(pun,p2*.74)); r=mix(r,mix(mix(uA,uB,p1),uC,p2),uLiso); r=mix(r,satura(c,1.6),.16); tz=max(tz,tl*.55*fino);
  }
  // cielo, y si hace falta todo lo que esté más lejos que uLejos: rayos desde uCentro
  vec2 u2=(uv-uCentro)*asp; float an=atan(u2.y,u2.x), rr=length(u2); bool fon=cielo||(!suj&&z>uLejos);
  if(fon){ float y=sin(an*uNR+uGiro), w=uNR*1.2*e.y/max(rr,.004); vec3 f=mix(uR1,uR2,smoothstep(-w,w,y)); float tr=smoothstep(.15,1.1,rr); f=mix(f,mix(f,uB,.55),step(pun,tr*.52)); r=f; if(!cielo) tz*=.0; }
  r=mix(r,vec3(.035,.015,.055),clamp(tz*uTinta,0.,1.));
  // rayas de velocidad desde el borde
  if(uLineas>0.){ float s1=floor(an*38.), h=h1(s1+floor(uT*14.)*17.), lg=mix(1.2,.42,h*uLineas); float ln=smoothstep(.5,.2,abs(fract(an*38.)-.5)*mix(3.,1.,smoothstep(lg,1.3,rr)))*step(lg,rr)*step(.45,h); if(!suj) r=mix(r,h>.75?vec3(1.):vec3(.04,.02,.07),ln*.9); }
  // la onda de ¡ZA WARUDO!: dentro, colores al revés; delante, un anillo de luz
  if(dib) {} else if(uOnda.w>0.){ vec3 P=cielo?uCam+rd*120.:W; float D=length(P-uOnda.xyz), an2=max(uOnda.w*.10,6.), x=(D-uOnda.w)/an2;
    if(x<0.){ vec3 n=1.-r; n=mix(n,vec3(lu(n))*vec3(.55,.75,1.25),.35); float fr=smoothstep(-2.5,-9.,x)*uFrio; r=mix(n,mix(vec3(.02,.03,.13),vec3(.62,.80,1.),pow(lu(r),.8)),fr); }
    float an3=exp(-x*x*5.); vec3 iris=.5+.5*cos(6.2831*(x*.8+vec3(0.,.33,.67))); r=mix(r,iris*1.2+.25,an3*.92); }
  else r=mix(r,mix(vec3(.02,.03,.13),vec3(.62,.80,1.),pow(lu(r),.8)),uFrio);
  // sepia de «continuará»: papel viejo, grano y bordes comidos
  if(uSepia>0.){ float m=pow(mix(l,lu(r),.6)*1.12,.72); vec3 p=mix(vec3(.13,.065,.025),vec3(.98,.82,.52),m); p*=.93+.10*h2(floor(fp/1.5)); vec2 b=abs(uv-.5)*2.; p*=1.-.45*pow(max(b.x,b.y),6.); r=mix(r,p,uSepia); }
  // las fotos de los amigos no se tocan
  if(!cielo) for(int i=0;i<12;i++) if(uCara[i].w>0.) r=mix(r,cru,smoothstep(uCara[i].w,uCara[i].w*.93,length(W-uCara[i].xyz)));
  // entra como una estrella que revienta desde uCentro
  if(uK<1.){ float R=uK*uK*2.6, pi=abs(fract(an*2.2282+.1)-.5)*2., bo=R*(.62+.55*pi); r=rr<bo?r:rr<bo+.035+.05*uK?vec3(1.):rr<bo+.05+.07*uK?vec3(.035,.015,.055):cru; }
  o=vec4(r,1.);
}`;
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// sombra, medio, luz y los dos rayos del cielo
export const PALETAS = [
  ['#2a0f57', '#c2328f', '#ff9d6e', '#ffd931', '#ff9a7c'],      // 0 · caída: morado, rosa y cielo amarillo
  ['#0d1f6b', '#12a594', '#c9f28a', '#35cdb4', '#a9e598'],      // 1 · pose: azules y verdes de menta
  ['#4a0a3d', '#f0386b', '#ffc247', '#ef3f6b', '#f4a94b'],      // 2 · fresa y naranja
  ['#24135e', '#1fb6d6', '#f1c8ff', '#35c6da', '#b27fca'],      // 3 · turquesa y lila
  ['#2b0a3a', '#f0831d', '#ffe9a0', '#f6891f', '#7c4a86'],      // 4 · naranja y ciruela
  ['#1c0740', '#8a2fb5', '#ffb23d', '#5d1f8e', '#b13a99'],      // 5 · Stand: violetas y oro
  ['#5a1405', '#f2922a', '#fff0a0', '#ffe03d', '#f7962b'],      // 6 · puñetazos: fuego
].map((p) => p.map(hx));

export function crearEstilo(E) {
  const F = E.filtro(GLSL), CA = new Float32Array(48), nada = [[1e9, 1e9, 1e9], [1e9, 1e9, 1e9]];
  return {
    filtro: F, lista: E.compile([F.programa()]),
    // k 0…1 lo hace entrar (estrella desde `centro`, en fracción de pantalla con el 0 abajo a la izquierda)
    pon(post, { k = 1, paleta = 0, caja = nada, dibujado = nada, caras = [], centro = [.5, .55], rayos = 14, giro = 0, lejos = 1e9, lineas = 0, sepia = 0, onda = null, frio = 0, tinta = 1, liso = 0, panel = null } = {}) {
      if (k <= 0) { post.filtro = null; return; } const p = PALETAS[((paleta % PALETAS.length) + PALETAS.length) % PALETAS.length]; CA.fill(0); caras.slice(0, 12).forEach((c, i) => { CA[i * 4] = c[0]; CA[i * 4 + 1] = c[1]; CA[i * 4 + 2] = c[2]; CA[i * 4 + 3] = c[3] || .17; });
      Object.assign(F.u, { uK: k, uA: p[0], uB: p[1], uC: p[2], uR1: p[3], uR2: p[4], uCaja0: caja[0], uCaja1: caja[1], uDib0: dibujado[0], uDib1: dibujado[1], uCara: CA, uCentro: centro, uNR: rayos, uGiro: giro, uLejos: lejos, uLineas: lineas, uSepia: sepia, uOnda: onda ? [...onda[0], onda[1]] : [0, 0, 0, 0], uFrio: frio, uTinta: tinta, uLiso: liso, uPanel: panel ? [...panel, 1] : [0, 1, 0, 0] });
      F.lienzo = !!panel; post.filtro = F; post.grain = 0; post.ca = 0; post.vignette = .1; post.exposure = (post.exposure ?? 1) * 1.12;
    },
  };
}
