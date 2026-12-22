// Haces de luz en la niebla: cada haz es un cono; el fragmento integra la luz a lo largo del rayo de la cámara,
// recorta con la profundidad de la escena (sin cortes duros) y pone motas de polvo. Un solo dibujo para todos.
const SEG = 14, BL = 1;

function cones(n) {
  const v = SEG * 2 + 2, P = new Float32Array(n * v * 3), U = new Float32Array(n * v * 2), I = new Uint32Array(n * SEG * 12); let p = 0, q = 0;
  for (let i = 0; i < n; i++) {
    const b = i * v;
    for (let r = 0; r < 2; r++) for (let k = 0; k < SEG; k++) { const a = k / SEG * Math.PI * 2; P.set([Math.cos(a), Math.sin(a), r], p * 3); U[p * 2] = i; p++; }
    P.set([0, 0, 0], p * 3); U[p++ * 2] = i; P.set([0, 0, 1], p * 3); U[p++ * 2] = i;
    for (let k = 0; k < SEG; k++) { const k1 = (k + 1) % SEG; for (const x of [k, k1, SEG + k1, k, SEG + k1, SEG + k, k1, k, SEG * 2, SEG + k, SEG + k1, SEG * 2 + 1]) I[q++] = b + x; }
  }
  return { position: P, normal: new Float32Array(P.length), uv2: U, index: I };
}

// beams(E, { count, steps }) → { root, set(i, { pos, dir, color, gain, angle (semiángulo, grados), len, r0 }), update }
export function buildBeams(E, { count = 32, steps = 7, dust = 1, name = 'haces' } = {}) {
  const D = new Float32Array(count * 12), data = E.tex({ width: 3, height: count, data: D, format: 'rgba32f' }, { filter: 'nearest', mips: false, wrap: 'clamp', srgb: false });
  const mat = E.mat({
    name, blend: 'add', unlit: true, side: 'back', depthTest: false, cast: false, color: [0, 0, 0], uniforms: { uB: data, uDust: dust }, defines: { STEPS: steps },
    glsl: `
#ifdef VERTEX
flat out vec4 bA,bD; flat out vec3 bC; flat out float bR;
#else
flat in vec4 bA,bD; flat in vec3 bC; flat in float bR;
#endif`,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ int i=int(aUV2.x+.5); bA=texelFetch(uB,ivec2(0,i),0); bD=texelFetch(uB,ivec2(1,i),0); vec4 c=texelFetch(uB,ivec2(2,i),0); bC=c.rgb; bR=c.a;
  if(dot(c.rgb,vec3(1.))<=1e-5){ P=vec3(0.,-9e4,0.); return; }
  vec3 d=bD.xyz,u=normalize(abs(d.y)<.99?cross(d,vec3(0,1,0)):cross(d,vec3(1,0,0))),v=cross(u,d); float L=bA.w,r=aPos.z<.5?bR*1.15:(bR+L*bD.w)*1.12; P=bA.xyz+d*(aPos.z<.5?-.02:L)+(u*aPos.x+v*aPos.y)*r; }`,
    surf: `void surf(inout Surface s){
  vec3 rd=vWP-uCam; float tF=length(rd); rd/=tF; float zF=1./gl_FragCoord.w, tS=texture(uLinZ,gl_FragCoord.xy*uRes.zw).r*tF/zF;   // hasta dónde llega el rayo sin chocar
  float z0=bR/bD.w; vec3 O=bA.xyz-bD.xyz*z0, q=uCam-O; float k2=bD.w*bD.w*1.21, a=dot(rd,bD.xyz), b=dot(q,bD.xyz), A=1.-a*a-k2*a*a, B=dot(q,rd)-a*b-k2*a*b, C=dot(q,q)-b*b-k2*b*b, h=B*B-A*C;
  if(h<=0.) discard; h=sqrt(h); float t0=(-B-h)/A,t1=(-B+h)/A; if(A<0.){ float x=t0; t0=t1; t1=x; if(b+a*t0<0.||t0<0.&&b<0.) { t0=max(t1,0.); t1=1e5; } else { t1=max(t0,t1); if(b+a*t1<z0) { t1=t0; } t0=0.; if(C>0.) discard; } }
  if(abs(a)>1e-4){ float p0=(z0-b)/a,p1=(z0+bA.w-b)/a; t0=max(t0,min(p0,p1)); t1=min(t1,max(p0,p1)); } t0=max(t0,.05); t1=min(t1,tS); if(t1<=t0) discard;
  float dt=(t1-t0)/float(STEPS), j=ign(gl_FragCoord.xy+uFrame*5.588), sum=0.;
  for(int i=0;i<STEPS;i++){ float t=t0+(float(i)+j)*dt; vec3 p=uCam+rd*t; float z=dot(p-O,bD.xyz), rr=length(p-O-bD.xyz*z)/(z*bD.w); float pr=exp(-rr*rr*3.2)*smoothstep(1.1,.75,rr);
    float n=noise(p*.22+vec3(uTime*.35,uTime*.06,-uTime*.2)); n=.45+n*1.1; if(uDust>0.) n*=.72+.56*noise(p*1.7+vec3(-uTime*.8,uTime*.3,0.)); float zz=z-z0; sum+=pr*n*z0*(z0+3.)/(z*(z+3.))*smoothstep(bA.w,bA.w*.35,zz)*(1.+2.*exp(-zz*1.5)); }
  float g=.55, c=dot(rd,-bD.xyz), hg=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.55+.35;
  s.albedo=vec3(0.); s.emissive=bC*sum*dt*hg; s.alpha=1.; }`,
  });
  const o = E.obj({ geo: cones(count), mat, order: 20, cull: false, static: true }); let dirty = true;
  const B = {
    root: o, count,
    set(i, b) {
      const k = i * 12; if (b.pos) D.set(b.pos, k); if (b.len !== undefined) D[k + 3] = b.len; else if (!D[k + 3]) D[k + 3] = 60;
      if (b.dir) { const l = Math.hypot(b.dir[0], b.dir[1], b.dir[2]) || 1; D[k + 4] = b.dir[0] / l; D[k + 5] = b.dir[1] / l; D[k + 6] = b.dir[2] / l; }
      if (b.angle !== undefined) D[k + 7] = Math.tan(b.angle * Math.PI / 180); else if (!D[k + 7]) D[k + 7] = .035;
      if (b.color || b.gain !== undefined) { const c = b.color || B._c?.[i] || [1, 1, 1], g = (b.gain ?? 1) * .02 * BL; (B._c ||= [])[i] = c; D[k + 8] = c[0] * g; D[k + 9] = c[1] * g; D[k + 10] = c[2] * g; }
      if (b.r0 !== undefined) D[k + 11] = b.r0; else if (!D[k + 11]) D[k + 11] = .12; dirty = true;
    },
    update() { if (dirty) { data.update({ width: 3, height: count, data: D }); dirty = false; } },
  };
  return B;
}
