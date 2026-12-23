// Sangre líquida: las gotas no se dibujan sueltas. Primero se acumulan en un campo (normales, distancia y espesor) y
// después una sola pasada las funde en una superficie con volumen, brillo y profundidad. Cada chorro es un hilo de gotas
// con velocidades distintas: sale unido, se estira y se rompe solo, como en una salpicadura de verdad.
export function makeBlood({ T, g, scene, cam, q, sun }) {
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, PHI = 2.399963;
  const bs = new T.Scene(), rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), K = q.mob ? .45 : .6;
  const BLEND = { transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation };
  const frag = 'varying vec2 vQ; varying vec4 vR; varying float vZ; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float w=(1.-r); w*=w*1.35; vec2 n=vR.xy*vQ.x+vR.zw*vQ.y; gl_FragColor=vec4(n*w,vZ*w,w); }';
  const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], all = [];
  function burst(n, { speed = 6, up = 0, grav = 0, drag = 2, size = 1, flat = 0, life = 1.4, cone = 0, floor = -40, emit = 0, per = 14 }) { size *= .56; speed *= .82; cone = cone + (1 - cone) * .3;
    const st = Math.max(3, Math.round(n * 1.7 / per)), N = st * per, A = new Float32Array(N * 4), B = new Float32Array(N * 4), ge = new T.InstancedBufferGeometry();
    for (let j = 0; j < st; j++) { const y = 1 - 2 * (j + .5) / st, r = Math.sqrt(1 - y * y), a = j * PHI, sj = rnd(j + 3), dl = rnd(j * 3 + 9);
      for (let i = 0; i < per; i++) { const k = j * per + i, u = (i + rnd(k) * .7) / per; A.set([Math.cos(a) * r, y * (1 - flat), Math.sin(a) * r, u], k * 4); B.set([sj, rnd(k + 71), dl, rnd(k + 311)], k * 4); } }
    ge.setAttribute('position', new T.Float32BufferAttribute(quad, 3)); ge.setIndex([0, 1, 2, 0, 2, 3]); ge.setAttribute('A', new T.InstancedBufferAttribute(A, 4)); ge.setAttribute('B', new T.InstancedBufferAttribute(B, 4)); ge.instanceCount = N;
    const u = { uT: { value: -1 }, uO: { value: new T.Vector3() }, uD: { value: new T.Vector3(0, 1, 0) }, uCone: { value: cone }, uV: { value: new T.Vector4(speed, up, grav, drag) }, uS: { value: size }, uL: { value: life }, uE: { value: emit }, uFan: { value: new T.Vector4(0, 1, 0, 0) } };
    const m = new T.Mesh(ge, new T.ShaderMaterial({ ...BLEND, uniforms: u, fragmentShader: frag, vertexShader: `attribute vec4 A,B; uniform float uT,uS,uL,uE,uCone; uniform vec3 uO,uD; uniform vec4 uV,uFan; varying vec2 vQ; varying vec4 vR; varying float vZ;
      void main(){ vQ=position.xy; gl_Position=vec4(2.,2.,2.,1.); vR=vec4(0.); vZ=0.; float tt=uT-B.z*uE, l=uL*(.6+.4*B.y), k=tt/l; if(k<=0.||k>=1.) return;
        vec3 d=normalize(mix(A.xyz,uD,uCone)+A.xyz*.001); float u=A.w; vec3 wob=vec3(sin(u*9.+B.x*40.),sin(u*7.+B.x*70.),sin(u*8.+B.x*20.))*.07*u; if(uFan.w>0.) d=normalize(d-uFan.xyz*dot(d,uFan.xyz)*uFan.w+1e-4); d+=wob+(vec3(B.y,B.w,fract(B.y*7.))-.5)*.09*smoothstep(.1,.6,k);
        float v0=uV.x*(.35+.8*B.x)*(.12+1.08*u)*(1.+.22*sin(B.z*uE*17.)), ex=exp(-uV.w*tt), dr=(1.-ex)/uV.w, uy=uV.y*(.3+.7*B.x)*u; vec3 p=uO+d*v0*dr; p.y+=uy*dr-uV.z*tt*tt*.5; float gnd=0.; vec3 ve=d*v0*ex; ve.y+=uy*ex-uV.z*tt; if(p.y<${floor.toFixed(2)}){ p.y=${floor.toFixed(2)}; ve*=.1; gnd=1.; }
        float gap=uV.x*(.35+.8*B.x)*dr/${per.toFixed(1)}, R=uS*.34*(.3+.95*B.y*B.y*B.y+.45*smoothstep(.82,1.,u)+.35*(1.-smoothstep(0.,.3,u)))*smoothstep(0.,.05,tt)*(1.-smoothstep(.5,1.,k)*.92);
        vec4 v=viewMatrix*vec4(p,1.); float jo=1.-smoothstep(.30,.72,k+B.w*.22); R*=mix(.42,1.,jo); R=min(R,-v.z*mix(.0062,.013,jo))*smoothstep(1.5,7.,-v.z); if(uS<.3&&-v.z<4.) return; vec3 vv=(viewMatrix*vec4(ve,0.)).xyz; float sp=length(vv)+1e-4; vec2 a=length(vv.xy)>1e-3?normalize(vv.xy):vec2(0.,1.); float fs=length(vv.xy)/sp;
        float join=jo; float L=R*(1.+fs*min(4.2,gap/R*1.6)*join+fs*(.35+min(2.6,sp*(.05+.12*B.w*B.w)))), W=R*(1.-.48*fs*join-.12*fs); if(gnd>.5){ a=vec2(1.,0.); L=R*1.5; W=R*.32; } vec2 b=vec2(-a.y,a.x);
        if(-v.z<.4) return; vec2 o=a*position.x*L+b*position.y*W; v.xy+=o; vR=vec4(a*.8,b); vZ=-v.z-R*.4; gl_Position=projectionMatrix*v; }` }));
    m.frustumCulled = false; m.visible = false; bs.add(m); const h = { t: u.uT, o: u.uO, d: u.uD, m, cone: u.uCone,
      // abanico: aplasta el chorro en el plano del corte (n: normal del plano, k 0..1)
      abanico(n, k = .8) { u.uFan.value.set(n.x, n.y, n.z, k); }, k(x) { u.uS.value = size * x; u.uV.value.x = speed * Math.sqrt(x); } }; all.push(h); return h;
  }
  // gotas y regueros sobre el objetivo
  const LN = 150, LA = new Float32Array(LN * 4), LB = new Float32Array(LN * 4); { let i = 0; for (let c = 0; c < 6; c++) { const a = rnd(c + 40) * 6.283, cx = Math.cos(a) * (.72 + rnd(c + 5) * .4), cy = Math.sin(a) * (.6 + rnd(c + 8) * .45); for (let k = 0; k < 25; k++, i++) { const e = rnd(i + 900) * 6.283, f = Math.pow(rnd(i + 1300), 1.7) * .62, big = k < 3; LA.set([cx + Math.cos(e) * f * (big ? .25 : 1), cy + Math.sin(e) * f * (big ? .25 : 1), big ? .03 + rnd(i) * .022 : .004 + Math.pow(rnd(i + 77), 4) * .024, k % 6 === 4 ? 1 : 0], i * 4); LB.set([e, rnd(i + 21), c / 6, 0], i * 4); } } }
  const lg = new T.InstancedBufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(quad, 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.setAttribute('A', new T.InstancedBufferAttribute(LA, 4)); lg.setAttribute('B', new T.InstancedBufferAttribute(LB, 4)); lg.instanceCount = LN;
  const lu = { uK: { value: 0 }, uF: { value: 1 }, uAs: { value: 1 } }, lens = new T.Mesh(lg, new T.ShaderMaterial({ ...BLEND, uniforms: lu, fragmentShader: frag, vertexShader: `attribute vec4 A,B; uniform float uK,uF,uAs; varying vec2 vQ; varying vec4 vR; varying float vZ;
      void main(){ vQ=position.xy; vZ=.16; vR=vec4(1.,0.,0.,1.); vec2 c=A.xy; c.x*=uF; float s=A.z*smoothstep(0.,.35,uK-B.z*.25)*(.75+.25*uK); vec2 a=vec2(cos(B.x),sin(B.x)), b=vec2(-a.y,a.x); float L=1.+B.y*1.1; c.y-=(1.-uK)*(.05+.35*B.y*step(.03,A.z)); if(A.w>.5){ a=vec2(0.,1.); b=vec2(-1.,0.); L=3.+(1.-uK)*14.; s*=.6; }
        vR=vec4(a,b); vec2 o=a*position.x*s*L+b*position.y*s; gl_Position=vec4(c+vec2(o.x/uAs,o.y),0.,1.); }` })); lens.frustumCulled = false; lens.visible = false; bs.add(lens);
  // la pasada que la convierte en líquido
  const cu = { tF: { value: rt.texture }, uPx: { value: new T.Vector2() }, uSun: { value: new T.Vector3(0, .4, -1) }, uP: { value: null }, uUp: { value: new T.Vector3(0, 1, 0) }, uSo: { value: 0 } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: true, depthTest: true, uniforms: cu, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D tF; uniform vec2 uPx; uniform float uSo; uniform vec3 uSun,uUp; uniform mat4 uP; varying vec2 v;
      void main(){ vec4 c=texture2D(tF,v)*.4; vec4 x0=texture2D(tF,v+vec2(uPx.x,0.)),x1=texture2D(tF,v-vec2(uPx.x,0.)),y0=texture2D(tF,v+vec2(0.,uPx.y)),y1=texture2D(tF,v-vec2(0.,uPx.y)); c+=(x0+x1+y0+y1)*.15; float f=c.a; if(f<.16) discard;
        float aa=clamp(fwidth(f)*.8,.01,.12), al=smoothstep(.3-aa,.3+aa,f); if(al<.02) discard; float z=c.b/f; vec2 n=c.rg/f; vec2 gr=vec2(x1.a-x0.a,y1.a-y0.a); float rim=1.-smoothstep(.3,.95,f); n=n*1.35*(1.-rim*.5)+normalize(gr+1e-5)*rim*.72*min(1.,length(gr)*14.);
        float l=dot(n,n); if(l>.94) n*=sqrt(.94/l); vec3 N=vec3(n,sqrt(max(.05,1.-dot(n,n)))), V=vec3(0.,0.,1.), L=normalize(uSun), H=normalize(L+V), H2=normalize(vec3(-.45,.75,.55)+V); float up=dot(N,uUp)*.5+.5, fr=.035+.965*pow(1.-N.z,5.);
        float th=clamp((f-.3)*.75,0.,1.); vec3 col=mix(vec3(.27,.007,.007),vec3(.06,.001,.003),pow(th,.6)); col*=.45+.8*up; col+=vec3(.42,.02,.008)*pow(max(0.,dot(N,L)),2.)*(.6-th*.45);
        vec3 R=reflect(-V,N); float ry=dot(R,uUp); vec3 sky=mix(vec3(.1,.03,.02),mix(vec3(1.5,.75,.36),vec3(.55,.34,.34),smoothstep(.1,.8,ry)),smoothstep(-.15,.12,ry)); float bri=1.-.8*smoothstep(.15,.9,th); col+=sky*vec3(1.,.5,.42)*fr*.17*bri; col+=vec3(1.8,1.,.75)*bri*(smoothstep(.972,.992,dot(N,H2))*.045+pow(max(0.,dot(N,H)),140.)*.2);
        if(uSo>0.){ vec3 ir=.5+.5*cos(6.283*(vec3(0.,.33,.67)+N.z*1.6+N.x*.5)); col=mix(vec3(.62,.80,.95),vec3(1.),fr)*(.55+.5*up)+ir*.28+vec3(1.4)*smoothstep(.96,.99,dot(N,H2)); al*=.35+.65*smoothstep(.95,.35,N.z); }      // espuma: el huevo de la limpieza
        vec4 p=uP*vec4(0.,0.,-z,1.); gl_FragDepth=clamp(p.z/p.w*.5+.5,0.,1.); gl_FragColor=vec4(col,al); }` })); m.frustumCulled = false; m.renderOrder = 32; m.visible = false; scene.add(m);
  const old = new T.Color(), up = new T.Vector3(), sz = new T.Vector2();
  // nace una vez cargado: compila sin parones
  const ready = () => { const v = all.map((b) => b.m.visible); all.forEach((b) => { b.m.visible = true; }); lens.visible = m.visible = true; try { g.renderer.compile(bs, cam); g.renderer.compile(scene, cam); } catch (e) { /* nada */ } all.forEach((b, i) => { b.m.visible = v[i]; }); lens.visible = m.visible = false; };
  return { burst, ready, soap(k) { cu.uSo.value = k; }, lens(k, flip) { k *= .45; lu.uK.value = k; lu.uF.value = flip ? -1 : 1; lens.visible = k > .01; },
    render() {
      const R = g.renderer, on = lens.visible || all.some((b) => b.m.visible && b.t.value >= 0); m.visible = on; if (!on) return;
      R.getDrawingBufferSize(sz); const w = Math.max(4, Math.round(sz.x * K)), h = Math.max(4, Math.round(sz.y * K)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); cu.uPx.value.set(1.1 / w, 1.1 / h); lu.uAs.value = w / h; cam.updateMatrixWorld(); cu.uP.value = cam.projectionMatrix; cu.uSun.value.copy(sun).transformDirection(cam.matrixWorldInverse); cu.uUp.value.copy(up.set(0, 1, 0)).transformDirection(cam.matrixWorldInverse);
      const t = R.getRenderTarget(), a = R.getClearAlpha(), ac = R.autoClear; R.getClearColor(old); R.setRenderTarget(rt); R.setClearColor(0, 0); R.autoClear = true; R.clear(true, false, false); R.render(bs, cam); R.setRenderTarget(t); R.setClearColor(old, a); R.autoClear = ac;
    },
    dispose() { rt.dispose(); all.forEach((b) => b.m.geometry.dispose()); lg.dispose(); } };
}
