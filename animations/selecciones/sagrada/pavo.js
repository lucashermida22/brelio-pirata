// El pavo capataz: plumas, piel, casco y chaleco pintados en el sombreador, y sus papeles (carpeta, libreta, multa y tarjeta roja).
//   const V = await creaPavo(E);  scene.add(V.root)
//   V.set({ pos, yaw, clip, t, clip2, t2, blend, scale, matrix, visible, objeto })   objeto: 'carpeta' | 'libreta' | 'multa' | 'tarjeta' | '' ; sin él, el del clip
// Modelo y movimientos: tools/sagrada_pavo.py. Canales del color de vértice, en la cabecera de ese archivo.
import { RUIDO } from '../ana/jinete.js';
import { m4, mulM, trs } from '../engine/math.js';
import { card, box, cylinder, merge, paint, transform } from '../engine/shapes.js';
const PACK = new URL('../assets/sagrada-pavo.pack', import.meta.url).href;

// ---- una pluma: x −1…1 a lo ancho, v 0…1 de la base a la punta ----
const PLUMA = `
float filo(float v,int k){ float a=k==1?.80:k==2?.55:k==3?.70:k==5?.2:.52,b=clamp((v-a)/(1.-a),0.,1.),e=k==1?3.:2.; float w=pow(max(1.-pow(b,e),0.),1./e); w*=k==1?mix(.42,1.,smoothstep(0.,.75,v)):k==2?mix(.75,1.,smoothstep(0.,.4,v)):mix(.55,1.,smoothstep(0.,.35,v)); return w; }`;
const PLUMAS_S = `void surf(inout Surface s){ int k=int(vCol.r*255./40.+.5); float x=vUV.x*2.-1.,v=vUV.y,az=vCol.g,to=vCol.b,ax=abs(x),w=filo(v,k);
 float barba=v*70.-ax*(k==1?16.:11.)+az*9.,fw=fwidth(barba),fino=1.-smoothstep(.35,1.1,fw); float hebra=noise(vec2(barba*1.3,az*40.+sign(x)*3.));
 float roto=smoothstep(.72,.9,noise(vec2(v*9.+az*31.,sign(x)*5.+az*17.)))*.16; s.alpha=ax<w*(1.-roto)-.07*hebra*fino?1.:0.; if(k==5) s.alpha=1.; if(s.alpha<.5) return;
 float raq=1.-smoothstep(.025,.055,ax*(k==0||k==4?1.:.8)/(1.05-v)*.55); vec3 V=normalize(uCam-vWP),n=normalize(s.normal); float ir=pow(1.-abs(dot(n,V)),1.),r1=fbm(vec2(v*7.+az*13.,x*1.6+az*29.));
 // brillo de bronce que vira de cobre a verde según se mira
 vec3 cob=vec3(.36,.150,.040),ver=vec3(.075,.155,.060),mor=vec3(.20,.055,.060); float gi=clamp(ir*1.5+.5*(az-.5)+.35*(r1-.5),0.,1.); vec3 tor=mix(mix(cob,ver,smoothstep(.15,.6,gi)),mor,smoothstep(.65,1.,gi));
 vec3 c; float met=.0,ro=.5; vec3 pardo=mix(vec3(.052,.032,.020),vec3(.115,.066,.034),to),beis=vec3(.50,.345,.20);
 if(k==0){ c=mix(pardo*.75,tor*.85,smoothstep(.35,.62,v)); met=.62*smoothstep(.35,.6,v); float ban=smoothstep(.80,.835,v+.03*ax*ax); c=mix(c,vec3(.008,.007,.007),ban); met*=1.-ban; float fil=smoothstep(.955,.975,v+.05*ax*ax); c=mix(c,pardo*1.7,fil*.8); ro=.40; }
 else if(k==1){ float o=sin(v*62.+5.*noise(vec2(x*3.+az*9.,v*7.))+az*6.); c=mix(vec3(.040,.022,.013),vec3(.23,.115,.050),smoothstep(-.2,.55,o)*(.6+.5*r1)); float ban=smoothstep(.735,.765,v)*(1.-smoothstep(.895,.92,v+.02*ax)); c=mix(c,mix(vec3(.010,.008,.007),tor*.35,.35),ban); c=mix(c,mix(beis,vec3(.60,.44,.28),az),smoothstep(.90,.925,v+.02*ax)); ro=.46; met=.15*ban; }
 else if(k==2){ float o=smoothstep(-.25,.25,sin(v*78.+x*5.+az*2.)); c=mix(vec3(.030,.025,.022),vec3(.66,.62,.54),o*(x*uLado(vOP)>0.?1.:.72)); ro=.5; }
 else if(k==3){ float o=smoothstep(-.3,.4,sin(v*66.+x*4.+az*4.+2.*noise(vec2(v*9.,x*3.)))); c=mix(vec3(.045,.030,.021),mix(vec3(.30,.20,.12),vec3(.52,.44,.34),smoothstep(-.1,.6,x)),o*.85); c=mix(c,tor*.55,.25); met=.12; ro=.46; }
 else if(k==4){ c=mix(pardo*1.1,tor*1.05,smoothstep(.25,.55,v)); met=.68*smoothstep(.3,.6,v); float ban=smoothstep(.74,.77,v)*(1.-smoothstep(.88,.905,v)); c=mix(c,vec3(.008),ban); met*=1.-ban; float p=smoothstep(.88,.905,v+.02*ax); c=mix(c,beis*.95,p); met*=1.-p; ro=.38; }
 else { c=vec3(.010,.009,.009); ro=.38; s.sheen=.1; }
 c*=1.+fino*.55*(hebra-.5); c*=mix(.62,1.,smoothstep(.0,.45,v)); if(k>0&&k<4) c=mix(c,vec3(.17,.12,.075),raq*.85); else c*=1.-.35*raq*(1.-step(.8,v));
 vec3 t=normalize(dFdx(vWP)*dFdy(barba)-dFdy(vWP)*dFdx(barba)+1e-7); s.normal=normalize(n+t*.22*fino*(hebra-.5)); s.albedo=max(c,vec3(.004)); s.metal=met; s.rough=ro+.10*(hebra-.5)*fino; s.sheen+=.18*(1.-met); s.sss=k==1||k==2?.35:.08; s.ao=vCol.a*mix(.45,1.,smoothstep(0.,.5,v)); }`;
const PIEL_S = `void surf(inout Surface s){ vec3 p=vOP; float w=1.-smoothstep(.0004,.0025,length(fwidth(p))); s.ao=vCol.a; float cab=smoothstep(.25,.38,vCol.r);
 if(cab<.5&&vCol.b<.5){ s.albedo=vec3(.022,.015,.011)*(.7+.6*noise(p*140.)); s.rough=.9; return; }
 if(vCol.b>.5){ vec2 q=vec2(atan(p.x-sign(p.x)*.088,p.z+.02)*2.2,p.y*(p.y<.034?0.:95.))+vec2(0.,p.y<.034?p.z*150.:0.); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float e=smoothstep(.36,.49,max(f.x,f.y)); float un=smoothstep(.0,.012,length(vec2(p.x-sign(p.x)*.088,p.z))-.106)*step(p.y,.03);
  vec3 c=mix(vec3(.40,.17,.125),vec3(.27,.135,.10),noise(p*60.)); c*=mix(1.,.42,e*mix(.5,1.,w)); c=mix(c,vec3(.33,.27,.22),smoothstep(.55,.8,fbm(p*40.))*.35*smoothstep(.1,.0,p.y)); c=mix(c,vec3(.050,.036,.028),un); s.albedo=c; s.rough=mix(.50,.35,un); s.normal=bulto(s.normal,p*420.,.18*w); s.sss=.2; s.clear=.12; return; }
 // cabeza y cuello pelados: celeste arriba, blanquecina en la coronilla, roja donde cuelga
 float ro=clamp((vCol.r-.4)/.6,0.,1.),m=fbm(p*70.),n1=noise(p*420.); vec3 az=mix(vec3(.17,.30,.46),vec3(.50,.58,.64),smoothstep(1.012,1.045,p.y+.012*m)); az=mix(az,vec3(.13,.20,.44),smoothstep(.022,.012,length(vec2(p.y-1.024,p.z-.150)))*.7); float k=smoothstep(.22,.62,ro+.45*(m-.5)); vec3 rj=mix(vec3(.50,.030,.026),vec3(.62,.105,.085),n1*.6+.4*m); rj=mix(rj,vec3(.66,.36,.34),smoothstep(.55,.80,noise(p*95.))*.45); vec3 c=mix(az,rj,k);
 c*=1.-.45*w*smoothstep(.55,.85,noise(p*vec3(260.,420.,260.))); c*=mix(.72,1.,s.ao); vec3 h=p*230.,ce=floor(h)+.2+.6*hash33(floor(h)); float pe=smoothstep(.26,.12,length(h-ce))*w*(1.-k*.8); c=mix(c,vec3(.03,.03,.035),pe*.55);
 float pi=vCol.g; vec3 cu=mix(vec3(.30,.20,.12),vec3(.62,.50,.34),smoothstep(.195,.228,p.z)); c=mix(c,cu,pi); s.albedo=c; s.normal=bulto(s.normal,p*620.,.34*w*(1.-pi)); s.normal=bulto(s.normal,p*210.,.22*(1.-pi)); s.rough=mix(mix(.52,.36,k),.34,pi)+.08*(n1-.5); s.sss=mix(.55,.15,pi); s.clear=mix(.10,.30,k)*(1.-pi)+.25*pi; }`;
const DURO_S = `void surf(inout Surface s){ int k=int(vCol.r*255./20.+.5); vec3 p=vOP,q=p-uCasco; float w=1.-smoothstep(.0004,.0025,length(fwidth(p)));
 if(k==1){ vec3 c=vec3(.92,.50,.018); float ar=smoothstep(.70,.78,noise(q*vec3(60.,240.,60.)+7.))*.5,po=smoothstep(.45,.8,fbm(q*45.))*.55*smoothstep(-.2,1.,s.normal.y)+.35*smoothstep(.012,.0,q.y); c=mix(c,c*.62,ar*w); c=mix(c,vec3(.50,.42,.31),po*.55); s.rough=mix(.24,.62,clamp(po+.3*ar,0.,1.)); s.clear=.55*(1.-po);
  vec2 u=vec2(q.x/.074+.5,.5-(q.y-.0285)/.0185); if(q.z>.0&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec4 t=texture(uRotulo,u); c=mix(c,vec3(.012),t.r*(1.-.4*ar)); } s.albedo=c; return; }
 if(k==2){ s.albedo=vec3(.62,.34,.02); s.rough=.6; return; } if(k==3){ s.albedo=vec3(.020); s.rough=.75; s.normal=bulto(s.normal,p*900.,.3*w); return; }
 if(k==4){ float v=vUV.y,r=1.-v; float ir=smoothstep(.40,.375,r),pu=smoothstep(.205,.185,r); float a=vUV.x*6.2832; vec3 c=mix(vec3(.055,.030,.020),mix(vec3(.30,.115,.022),vec3(.13,.045,.010),smoothstep(.2,.4,r))*(.75+.5*noise(vec2(a*9.,r*8.))),ir); c=mix(c,vec3(.002),pu); s.albedo=c; s.rough=.035; s.clear=1.; s.sss=0.; s.ao=1.; return; }
 if(k==5){ s.albedo=vec3(.20,.29,.42)*(.7+.5*noise(p*500.)); s.normal=bulto(s.normal,p*700.,.4*w); s.rough=.5; s.sss=.4; s.clear=.15; return; }
 s.albedo=vec3(.030,.020,.014); s.rough=.9; }`;
const CHALECO_S = `void surf(inout Surface s){ vec3 p=vOP; float w=1.-smoothstep(.0006,.003,length(fwidth(p))),ax=abs(p.x); s.ao=vCol.a; vec3 c=vCol.r>.5?vec3(1.,.155,.008):vec3(.55,.10,.012); float b=p.y+.10*(p.z+.02);
 float h=max(smoothstep(.0145,.0132,abs(b-.520)),smoothstep(.0145,.0132,abs(b-.600))),v=smoothstep(.0145,.0132,abs(ax-.082))*step(.60,b)*step(.0,p.y),cin=vCol.r>.5?max(h,v):0.,rib=vCol.r>.5?max(max(smoothstep(.0205,.0192,abs(b-.520)),smoothstep(.0205,.0192,abs(b-.600))),smoothstep(.0205,.0192,abs(ax-.082))*step(.60,b)):0.;
 vec2 g=p.xy*520.; float ma=mix(.8,(.55+.45*step(.35,fract(g.x+.5*floor(g.y)))*step(.3,fract(g.y))),w); c*=mix(.85,1.,ma); c=mix(c,vec3(.80,.85,.02),(rib-cin)*.95); float su=smoothstep(.50,.78,fbm(p*22.+3.)); c=mix(c,c*vec3(.55,.52,.50),su*.55);
 s.emissive=c*.10*(1.-cin); s.sheen=.15; s.rough=.72; s.normal=bulto(s.normal,p*45.,.20); if(cin>.0){ vec3 V=normalize(uCam-vWP); float re=pow(max(dot(s.normal,V),0.),3.); vec2 z=p.xy*340.; float ro=mix(1.,.8+.2*step(.12,abs(fract(z.x+z.y)-.5))*step(.12,abs(fract(z.x-z.y)-.5)),w); vec3 pl=vec3(.56,.58,.60)*ro; c=mix(c,pl*(1.-.3*su),cin); s.rough=mix(s.rough,.34,cin); s.metal=.55*cin; s.emissive=mix(s.emissive,vec3(.05,.052,.056)*re,cin); }
 if(ax<.0062&&p.z>.08&&vCol.r>.5){ c=mix(vec3(.04),vec3(.35),step(.5,fract(p.y*170.))); s.metal=.4; s.rough=.4; } s.albedo=c; }`;

// ---- papeles ----
export function lienzo(E, w, h, pinta) { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); return c; }
const FU = '"Arial Black","Helvetica Neue",Impact,Arial,sans-serif', tex = (E, w, h, f, o) => E.tex(lienzo(E, w, h, f), { wrap: 'clamp', ...o });
const PAPEL = `void surf(inout Surface s){ vec4 t=texture(uMap,vUV); if(!gl_FrontFacing) t.rgb=vec3(.72,.70,.64); s.albedo=t.rgb*(.94+.08*noise(vWP*300.)); s.rough=.86; s.sss=.4; s.ao=1.; }`;
function papeles(E) {
  const raya = (g, x, y, w, c = '#8a8f98') => { g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); for (let i = 0; i <= w; i += 6) g.lineTo(x + i, y + Math.sin(i * .9 + y) * 4 * Math.sin(i * .13 + y)); g.stroke(); };
  const multa = tex(E, 512, 704, (g, w, h) => { g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, 178); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 132px ${FU}`; g.fillText('MULTA', w / 2, 138, 470); g.fillStyle = '#1b1d22'; g.font = `900 58px ${FU}`; g.fillText('SIN CASCO', w / 2, 262, 460); g.lineWidth = 4; for (let i = 0; i < 4; i++) raya(g, 50, 322 + i * 44, 410 - (i % 2) * 90, '#26407e'); g.font = `900 92px ${FU}`; g.fillText('144 €', w / 2, 580, 440); g.save(); g.translate(372, 640); g.rotate(-.18); g.strokeStyle = g.fillStyle = '#1f7a3a'; g.lineWidth = 7; g.strokeRect(-112, -34, 224, 62); g.font = `900 40px ${FU}`; g.fillText('CAPATAZ', 0, 12, 206); g.restore(); });
  const hoja = tex(E, 384, 512, (g, w, h) => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1d22'; g.textAlign = 'center'; g.font = `900 42px ${FU}`; g.fillText('PLAZO DE OBRA', w / 2, 66, 350); g.lineWidth = 3; g.textAlign = 'left'; g.font = `700 32px ${FU}`; ['1926', '1976', '2026', '2170'].forEach((a, i) => { const y = 136 + i * 62; g.fillStyle = '#1b1d22'; g.fillText(a, 60, y); if (i < 3) { g.strokeStyle = '#c4161c'; g.lineWidth = 6; g.beginPath(); g.moveTo(48, y - 10); g.lineTo(168, y - 14); g.stroke(); } g.lineWidth = 3; raya(g, 196, y - 8, 140); }); raya(g, 60, 400, 260); raya(g, 60, 440, 200); });
  const m = E.mat({ name: 'capataz-carpeta', side: 'double', surf: `void surf(inout Surface s){ s.albedo=vCol.rgb*vCol.rgb*(.8+.4*noise(vOP*160.)); s.rough=vCol.a>.7?.55:.28; s.metal=vCol.a>.7?0.:.9; }` }), pap = (t) => E.mat({ name: 'capataz-papel', side: 'double', map: t, surf: PAPEL });
  const pz = (g, c, a, x = 0, y = 0, z = 0, r = [0, 0, 0]) => transform(paint(g, c, a), trs(m4(), [x, y, z], r, [1, 1, 1])), madera = [.52, .34, .17], metal = [.75, .76, .78];
  const tabla = E.geo(merge([pz(box(.150, .205, .005), madera, 1), pz(box(.062, .016, .012), metal, .5, 0, .096, .005), pz(cylinder(.006, .006, .060, 10), metal, .5, 0, .104, .008, [0, 0, Math.PI / 2])])), rosa = E.geo(merge([pz(box(.128, .170, .014), [.93, .87, .60], 1), pz(box(.130, .022, .018), [.62, .08, .07], 1, 0, .080, 0)]));
  const boli = E.geo(merge([pz(cylinder(.0032, .0038, .105, 10), [.05, .16, .55], 1), pz(cylinder(.0006, .0030, .014, 10), metal, .5, 0, -.0590), pz(cylinder(.0039, .0039, .030, 10), [.03, .05, .2], 1, 0, .046)]));
  const grupo = (...L) => { const g = E.group(); g.add(...L); g.visible = false; return g; }, ho = (w, h, t, z) => E.obj({ geo: E.geo(card(w, h, 4, 4)), mat: pap(t), pos: [0, 0, z] });
  return { carpeta: grupo(E.obj({ geo: tabla, mat: m }), ho(.132, .176, hoja, .0045)), libreta: grupo(E.obj({ geo: rosa, mat: m }), ho(.124, .150, multa, .0085)), boli: grupo(E.obj({ geo: boli, mat: m })), multa: grupo(ho(.190, .261, multa, 0)), h0: grupo(ho(.190, .261, multa, 0)), h1: grupo(ho(.190, .261, multa, 0)), h2: grupo(ho(.190, .261, multa, 0)), tarjeta: grupo(E.obj({ geo: E.geo(box(.105, .150, .003)), mat: E.mat({ name: 'tarjeta', color: [.80, .008, .012], rough: .34, emissive: [.03, 0, 0] }) })) };
}

const V3 = [1, 1, 1], ejeY = [0, 0, 0];
export async function creaPavo(E) {
  const P = await E.pack(PACK), X = P.extras, info = X.clips, root = E.group(), rot = tex(E, 512, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 104px ${FU}`; g.fillText('CAPATAZ', w / 2, h / 2 + 6, 500); }, { srgb: false });
  const M = {
    piel: E.mat({ name: 'pavo-piel', glsl: RUIDO, surf: PIEL_S }), duro: E.mat({ name: 'pavo-duro', side: 'double', glsl: RUIDO, uniforms: { uCasco: X.casco, uRotulo: rot }, surf: DURO_S }), chaleco: E.mat({ name: 'pavo-chaleco', side: 'double', glsl: RUIDO, surf: CHALECO_S }),
    plumas: E.mat({ name: 'pavo-plumas', side: 'double', alphaTest: .5, glsl: RUIDO + PLUMA + 'float uLado(vec3 p){ return sign(p.x); }', surf: PLUMAS_S }),
  };
  const crew = E.crew(P, { count: 1, meshes: Object.entries(M).map(([geo, mat]) => ({ geo, mat })) }), PA = papeles(E), A = m4(), B = m4(), C = m4(); root.add(crew, ...Object.values(PA));
  // dónde va cada papel: hueso, sitio y giro respecto a él (en reposo, las alas se abren a los lados)
  const EN = { carpeta: ['torax', [.030, .015, .262], [-.16, 0, .06]], abierta: ['torax', [.020, .010, .315], [-.85, 0, 0]], libreta: ['torax', [.015, .030, .335], [-.75, 0, 0]], boli: ['manoD', [-.255, -.030, .012], [0, 0, 1.15]], multa: ['manoD', [-.300, 0, 0], null], tarjeta: ['manoD', [-.335, -.012, 0], [0, 0, Math.PI / 2]] };
  let est = { clip: 'mira', t: 0 };
  const NUL = [0, 0, 0], UNO = [1, 1, 1], vuelo = [0, 0, 0], giro = [0, 0, 0];
  const coloca = (o, k) => {
    const [h, p, r] = EN[k]; crew.joint(0, h, A); trs(B, p, r || NUL, UNO);
    if (!r) { mulM(C, A, B); crew.joint(0, 'torax', A); A[12] = C[12]; A[13] = C[13]; A[14] = C[14]; B[12] = 0; B[13] = -.115; B[14] = .015; }      // cuelga de la punta del ala, de frente
    mulM(o._m || (o._m = m4()), A, B); o.dirty = true; o.visible = true;
  };
  // la hoja n de «multas»: en el ala hasta que golpea; luego vuela 1,5 m hacia su multado dando tumbos
  const hoja = (n, t) => {
    const g = info.multas.golpes[n], a = info.multas.giro[n], o = PA['h' + n]; if (t < g - .10) return; if (t < g + .03) return coloca(o, 'multa');
    const k = Math.min(1, (t - g - .03) / .55), d = .52 + 1.5 * (1 - (1 - k) * (1 - k)), y = .74 + .55 * Math.sin(k * Math.PI * .62), v = 1 - k; vuelo[0] = Math.sin(a) * d; vuelo[1] = y; vuelo[2] = Math.cos(a) * d; giro[0] = v * 5 * k; giro[1] = a + v * k * 9; giro[2] = .12 * (n - 1);
    if (est.matrix) A.set(est.matrix); else { const e = est.scale ?? 1; V3[0] = V3[1] = V3[2] = e; ejeY[1] = est.yaw || 0; trs(A, est.pos || NUL, ejeY, V3); } trs(B, vuelo, giro, UNO); mulM(o._m || (o._m = m4()), A, B); o.dirty = true; o.visible = true;
  };
  return {
    root, crew, info, P, papeles: PA, dur: Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.dur])),
    set(s) { est = s; crew.set(0, { clip2: null, blend: 0, ...s }); },
    joint: (n, o = m4()) => crew.joint(0, n, o),
    flush() {
      const c = est.clip2 && est.blend > .5 ? est.clip2 : est.clip, t = c === est.clip ? est.t : est.t2, ob = est.visible === false ? '' : est.objeto ?? info[c].prop ?? ''; for (const o of Object.values(PA)) o.visible = false;
      if (ob === 'carpeta') coloca(PA.carpeta, c === 'cierra' && t < info.cierra.clac ? 'abierta' : 'carpeta'); if (ob === 'libreta' || ob === 'multa') coloca(PA.libreta, 'libreta'); if (ob === 'libreta' || (ob === 'multa' && t < info.multa.arranca - .15)) coloca(PA.boli, 'boli'); if (ob === 'multa' && t >= info.multa.arranca) coloca(PA.multa, 'multa'); if (ob === 'multas') { coloca(PA.libreta, 'libreta'); if (t < .5) coloca(PA.boli, 'boli'); for (let n = 0; n < 3; n++) hoja(n, t); } if (ob === 'tarjeta' && t > .22) coloca(PA.tarjeta, 'tarjeta');
      crew.flush();
    },
  };
}
