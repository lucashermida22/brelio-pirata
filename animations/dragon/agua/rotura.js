// La rotura del agua contra el dragón: trozos de agua blanca que salen despedidos, se deshacen en hebras y gotas y reciben el sol.
// Cada trozo es una estampa de assets/agua-salpica.webp (tools/agua_salpica.py) que vuela con la misma fórmula que los puntos de
// agua.js, así que el hueco, los puntos y los trozos cuadran. Hay de tres clases, de tamaños muy distintos: niebla fina que une a los
// demás, trozos espesos y hebras de gotas que el obturador estira. Se deshacen con la edad: lo fino se rompe antes que lo grueso. Se enchufa con creaAgua(..., { rotura: creaRotura(imagen) }).
const CADA = 2;          // un trozo por cada tantas celdas golpeadas
const TROZOS = /* wgsl */`
struct R { i0: u32, cada: u32, vive: f32, nada: f32 };
@group(1) @binding(0) var<uniform> r: R;
@group(1) @binding(1) var prof: texture_depth_2d;
@group(1) @binding(2) var luz: texture_3d<f32>;
@group(1) @binding(3) var hoja: texture_2d<f32>;
@group(1) @binding(4) var fino: sampler;
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f, @location(1) k: vec2f, @location(2) @interpolate(flat) eje: vec4f, @location(3) @interpolate(flat) sol: vec4f, @location(4) @interpolate(flat) l: vec4f, @location(5) @interpolate(flat) c: vec4f, @location(6) @interpolate(flat) sitio: vec3f, @location(7) @interpolate(flat) vel: vec3f, @location(8) @interpolate(flat) g: vec4f };      // g: clase (0 trozo, 1 niebla, 2 hebra), desenfoque, cuánto hay que ver detrás para no cortar, lejos de la cabeza del dragón
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  var o: V; o.p = vec4f(0., 0., -9., 1.); let i = (r.i0+ii)*r.cada;
  let h = h3(vec3u(i, 401u, 3u)); let g = h3(vec3u(i, 409u, 7u)); let ce = textureLoad(celdas, vec2i(vec2u(i & 255u, i >> 8u)), 0).xy; let tg = vec2f(textureDimensions(golpe));
  let s = mix(f.s.x, f.s.y, (f32(ce.y)+h.z)/tg.y); let x = mix(f.x.x, f.x.y, (f32(ce.x)+h.x)/tg.x);
  // los grandes frenan poco; los menudos, más (h.z de trozo() manda en el freno)
  let cl = h3(vec3u(i, 431u, 11u)); let clase = select(select(2u, 0u, cl.x < .2), 1u, cl.x < .05);
  let gordo = select(g.x*g.x*g.x, .15*g.x, clase == 2u); let q = trozo(x, (h.y-.5)*2.6, s, f.ojo.w, vec3f(h.xy, mix(.5, .05, gordo)), 1.);
  if (q.c == 0u || q.b <= 0. || q.b > r.vive || q.o <= 0.) { return o; }
  let c = f.vp*vec4f(q.p, 1.); if (c.w < 2.5) { return o; } let n = c.xy/c.w; if (any(abs(n) > vec2f(1.4))) { return o; }
  // cerca de las orillas del mapa de golpes salen cada vez menos: sin esto la salpicadura acaba en una raya vertical
  let xn = (f32(ce.x)+h.x)/tg.x; let orilla = .8*smoothstep(.16, .0, min(xn, 1.-xn)+(g.y-.5)*.16);
  let edad = q.b/r.vive; let crece = 1.-exp(-2.6*q.b); let mide = select(select(mix(.03, .17, g.x*g.x), mix(.12, .85, gordo), clase == 0u)*(.5+1.3*crece), mix(.8, 2.6, g.x)*(.5+1.6*crece), clase == 1u);
  // hacia dónde vuela en la imagen, y cuánto se estira mientras el obturador está abierto
  let dp = vec2f(textureDimensions(prof)); let asp = vec2f(dp.x/dp.y, 1.); let c1 = f.vp*vec4f(q.p+q.v*.03, 1.); var e = (c1.xy/max(c1.w, .5)-n)*asp; let L = length(e); let a = g.y*6.2832; let al = vec2f(cos(a), sin(a));
  let m = f.fis.w*2./f.tam.y/c.w; e = normalize(mix(al, e/max(L, 1e-5), select(smoothstep(.0, .45, L/(m*.9))*.85, 1., clase == 2u))+vec2f(1e-4, 0.));
  let corre = smoothstep(.15, 1.3, L/m); let ta = mide*m*select(1., mix(.45, .8, corre), clase == 2u); let largo = ta*(1.+min(L/.03*f.sol.w*.5/ta, array(1.6, 1.2, 8.)[clase])+select(.4, 3.*corre, clase == 2u));      // lo que viene de frente apenas se estira: gotas, no agujas
  let k = vec2f(f32(vi & 1u)*2.-1., f32(vi >> 1u)*2.-1.); let lado = vec2f(-e.y, e.x); let es = select(-1., 1., g.z > .5);
  o.p = vec4f((n+(lado*k.x*ta+e*k.y*largo)/asp)*c.w, c.z, c.w); o.k = k; let cu = h3(vec3u(i, 419u, 1u)); o.uv = (vec2f(floor(cu.x*4.), floor(cu.y*4.))+.5+vec2f(k.x*es, k.y)*.494)*.25;
  let v = normalize(q.p-f.ojo.xyz); let de = normalize(vec3f(f.vp[0].x, f.vp[1].x, f.vp[2].x)); let ar = normalize(vec3f(f.vp[0].y, f.vp[1].y, f.vp[2].y));
  o.eje = vec4f(e, es, cu.z); o.sol = vec4f(dot(f.sol.xyz, de), dot(f.sol.xyz, ar), -dot(f.sol.xyz, v), dot(f.sol.xyz, v));
  let li = textureSampleLevel(luz, fijo, aluz(q.p), 0.); o.l = vec4f(solAgua(q.p)*(exp(-li.x*.8)*.85+exp(-li.x*.2)*.15), .3+.7*exp(-li.y*.42), 0., 0.);
  // umbral: sube con la edad, y donde estorbaría a la cabeza del dragón
  let ojo = smoothstep(14., 5., c.w); if (clase == 0u && gordo > .35 && c.w > 13.) { o.p = vec4f(0., 0., -9., 1.); return o; }      // los grandes, solo cerca de la cámara y desenfocados
  let hv = f.cab.xyz-f.ojo.xyz; let hq = normalize(q.p-f.ojo.xyz); o.g = vec4f(f32(clase), ojo, mide*.9, smoothstep(1.5, 7.5, length(hv-hq*dot(hv, hq))));
  o.c = vec4f(mix(array(.06, .0, .10)[clase], .85, edad)+(g.z-.5)*.14+(1.-limpia(q.p))*.5+smoothstep(5., 2.5, c.w)*.6+orilla, mix(1., .8, edad)*select(1., mix(.3, 1., corre), clase == 2u), c.w, smoothstep(.12, .7, mide)); o.sitio = q.p; o.vel = q.v; return o;
}
@fragment fn fs(v: V) -> Sale {
  var t = textureSampleBias(hoja, fino, v.uv, select(v.g.y*2.6, 1.6, v.g.x > .5 && v.g.x < 1.5)); let z = textureLoad(prof, vec2i(v.p.xy), 0);
  let clase = u32(v.g.x+.5); let V0 = normalize(v.sitio-f.ojo.xyz); let c2 = f.vp*vec4f(v.sitio+V0*v.g.z, 1.); let roce = clamp((z-v.p.z)/(c2.z/c2.w-v.p.z), 0., 1.);
  let u = v.c.x+select(0., .3, f.cab.w > .5 && tapado(f.tor.w, z));      // delante de las alas, solo hebras y gotas
  // a los grandes les abre huecos otro trozo de la hoja, más menudo: de cerca se ven hebras y no copos
  let otro = (floor(vec2f(v.eje.w*4., fract(v.eje.w*7.)*4.))+.5+(fract(v.k*1.05+v.eje.w)-.5)*.62)*.25; let d = textureSampleGrad(hoja, fino, otro, dpdx(v.k)*.17, dpdy(v.k)*.17);
  let otro2 = (floor(vec2f(fract(v.eje.w*13.)*4., fract(v.eje.w*29.)*4.))+.5+(fract(v.k*2.3+v.eje.w*3.)-.5)*.62)*.25; let d2 = textureSampleGrad(hoja, fino, otro2, dpdx(v.k)*.36, dpdy(v.k)*.36).x;      // y otro más, para que lo grueso acabe en gotas
  t = vec4f(t.x*mix(1., clamp(.2+1.4*d.x, 0., 1.2)*clamp(.5+1.2*d2, 0., 1.2), v.c.w), mix(t.yz, t.yz*.55+d.yz*.45, v.c.w), 1.); let blando = array(.34, .5, .2)[clase]+v.g.y*.3; var a = smoothstep(u, u+blando+fwidth(t.x), t.x);
  if (u > 1. || tapado(v.p.z, z)) { discard; }
  if (clase == 1u) {      // niebla: ni borde ni relieve; solo une a los demás y se enciende a contraluz
    let r2 = dot(v.k, v.k); let ve = pow(max(1.-r2, 0.), 1.5)*(.12+1.9*t.x)*smoothstep(1., .5, u)*(1.-u)*.17*mix(.15, 1., v.g.w)*v.c.y*roce*smoothstep(3., 9., v.c.z); if (ve < .003) { discard; }
    let ga1 = .5; let fa = .35+.3*(1.-ga1*ga1)/pow(1.+ga1*ga1-2.*ga1*v.sol.w, 1.5); let cn = f.solc.rgb*v.l.x*fa+f.cielo.rgb*v.l.y*2.7; return saleM(vec4f(cn*ve, ve), v.p.xy/vec2f(textureDimensions(prof)), v.c.z, v.sitio, v.vel);
  }
  a *= roce; if (a < .008) { discard; }
  let q = (t.yz*2.-1.)*vec2f(v.eje.z, 1.); let e = v.eje.xy; let xy = (vec2f(-e.y, e.x)*q.x+e*q.y)*1.; let n = normalize(vec3f(xy, .7));
  let gr = smoothstep(u, u+.45, t.x);      // lo grueso es espuma blanca; lo fino, agua casi transparente
  let s = v.sol.xyz; let fr = max((dot(n, s)+.45)/1.45, 0.); let ga = .6; let tr = .3*(1.-ga*ga)/pow(1.+ga*ga-2.*ga*v.sol.w, 1.5); let br = pow(max(dot(n, normalize(s+vec3f(0., 0., 1.0001))), 0.), 70.);
  let c = f.solc.rgb*v.l.x*(fr*mix(.35, .95, gr)+tr*mix(1.5, .75, gr)+br*2.5) + f.cielo.rgb*v.l.y*(.85+.35*n.y)*mix(.7, 2.3, gr*mix(.6, 1., t.x));
  // agua, no papel: por dentro se ve lo de detrás y el brillo está en el borde
  let filo = a*(1.-smoothstep(u+blando*.5, u+blando*1.6, t.x)); let al = a*mix(.16, select(.5, .62, clase == 2u), gr)*v.c.y*mix(1., .5, v.g.y); let luce = f.solc.rgb*v.l.x*tr*1.4+f.cielo.rgb*v.l.y*.9; return saleM(vec4f(c*al+luce*filo*.2*v.c.y, al), v.p.xy/vec2f(textureDimensions(prof)), v.c.z, v.sitio, v.vel);
}`;

/** imagen: ImageBitmap de agua-salpica.webp. Devuelve lo que creaAgua espera en `rotura`. */
export const creaRotura = (imagen) => async ({ dev, COMUN, wgsl, g0, grupos, objetivos, luz }) => {
  const U = GPUTextureUsage, niveles = 6, tex = dev.createTexture({ size: [imagen.width, imagen.height], format: 'rgba8unorm', mipLevelCount: niveles, usage: U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT });
  for (let i = 0; i < niveles; i++) {      // las copias pequeñas se hacen aquí; más allá de 6 se mezclarían los trozos vecinos
    const w = imagen.width >> i, h = imagen.height >> i, b = i ? await createImageBitmap(imagen, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) : imagen;
    dev.queue.copyExternalImageToTexture({ source: b }, { texture: tex, mipLevel: i }, [w, h]);
  }
  const TODO = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, e = (binding, o) => ({ binding, visibility: TODO, ...o });
  const g1 = dev.createBindGroupLayout({ entries: [e(0, { buffer: {} }), e(1, { texture: { sampleType: 'depth' } }), e(2, { texture: { viewDimension: '3d' } }), e(3, { texture: {} }), e(4, { sampler: {} })] });
  const mod = dev.createShaderModule({ code: COMUN + wgsl + TROZOS }), uni = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), fino = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });
  const pipe = await dev.createRenderPipelineAsync({ layout: dev.createPipelineLayout({ bindGroupLayouts: [g0, g1, ...grupos] }), vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: objetivos }, primitive: { topology: 'triangle-strip' } });
  let n = 0;
  return {
    /** Celdas golpeadas que se ven, de `a` a `b`, y cuántos segundos dura cada trozo. */
    prepara(a, b, vive) { const i0 = Math.ceil(a / CADA); n = Math.max(0, Math.floor((b - 1) / CADA) - i0 + 1); const u = new ArrayBuffer(16); new Uint32Array(u).set([i0, CADA]); new Float32Array(u, 8).set([vive, 0]); dev.queue.writeBuffer(uni, 0, u); },
    dibuja(r, prof) { if (!n) return; r.setPipeline(pipe); r.setBindGroup(1, dev.createBindGroup({ layout: g1, entries: [{ binding: 0, resource: { buffer: uni } }, { binding: 1, resource: prof }, { binding: 2, resource: luz.createView() }, { binding: 3, resource: tex.createView() }, { binding: 4, resource: fino }] })); r.draw(4, n); },
    destruye() { tex.destroy(); uni.destroy(); },
  };
};
