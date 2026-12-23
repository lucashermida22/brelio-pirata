// El marcador del juego malo. Se queda puesto encima de la imagen buena hasta que el cielo se rompe, y entonces salta en trozos.
import * as T from 'three';
import { CUELGUE, ESCAMAS, CIELO } from './guion.js';
const AN = 1920, AL = 1080, NX = 48, NY = 27;
export function marcador() {
  const c = document.createElement('canvas'); c.width = AN; c.height = AL; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = true;
  const g = new T.PlaneGeometry(1, 1), I = new T.InstancedBufferGeometry(); I.index = g.index; I.setAttribute('position', g.attributes.position); I.setAttribute('uv', g.attributes.uv); const s = new Float32Array(NX * NY * 4); for (let i = 0; i < NX * NY; i++) s.set([i % NX, Math.floor(i / NX), Math.sin(i * 91.7) * .5 + .5, Math.sin(i * 37.3 + 2) * .5 + .5], i * 4); I.setAttribute('sitio', new T.InstancedBufferAttribute(s, 4)); I.instanceCount = NX * NY;
  const M = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: t }, k: { value: 0 } },
    vertexShader: `attribute vec4 sitio; uniform float k; varying vec2 u; varying float f; void main(){ vec2 n=vec2(${NX}.,${NY}.); vec2 m=(sitio.xy+.5)/n; u=(sitio.xy+uv)/n; float r=max(k-distance(m,vec2(.5,.45))*.12,0.); f=r; vec2 p=position.xy/n; float a=r*(sitio.z-.5)*22.; p.y*=${(AL / AN).toFixed(4)}; p=mat2(cos(a),sin(a),-sin(a),cos(a))*p*max(1.-r*1.3,0.); p.y/=${(AL / AN).toFixed(4)}; vec2 d=normalize(m-vec2(.5,.45)); m+=d*r*(.35+sitio.w*.9)+vec2(0.,.35*r-1.2*r*r); gl_Position=vec4((m+p)*2.-1.,0.,1.); }`,
    fragmentShader: 'precision highp float; uniform sampler2D t; varying vec2 u; varying float f; void main(){ vec4 c=texture2D(t,u); gl_FragColor=vec4(c.rgb+vec3(1.,.6,.2)*c.a*smoothstep(0.,.08,f)*.8,c.a); }' });
  const e = new T.Scene(), o = new T.Mesh(I, M); o.frustumCulled = false; e.add(o); const ca = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const letra = (s, a, b, q, color, borde = '#000', al = 'left') => { x.font = `900 ${q}px "FreeSans","Arial Black",sans-serif`; x.textAlign = al; x.lineJoin = 'round'; x.lineWidth = q * .2; x.strokeStyle = borde; x.strokeText(s, a, b); x.fillStyle = color; x.fillText(s, a, b); };
  const corazon = (a, b, q, lleno) => { x.save(); x.translate(a, b); x.scale(q, q); x.beginPath(); x.moveTo(0, 9); x.bezierCurveTo(-16, -2, -8, -13, 0, -5); x.bezierCurveTo(8, -13, 16, -2, 0, 9); x.fillStyle = lleno ? '#ff1f3d' : '#555'; x.fill(); x.lineWidth = 2.4; x.strokeStyle = '#000'; x.stroke(); x.restore(); };
  return { pinta(re, seg, s, W, H) {
    if (seg > CIELO + 1.4) return; x.clearRect(0, 0, AN, AL);
    [0, 1, 2].forEach((i) => corazon(80 + i * 82, 78, 2.9, i < 2)); letra(`PUNTOS ${String(100 + Math.floor(Math.min(seg, CUELGUE) * 9) * 10).padStart(6, '0')}`, 40, 178, 50, '#ffe600');
    letra('DRAGÓN 3D', AN / 2, 92, 74, '#ff7a00', '#5a1500', 'center'); letra(seg < CUELGUE ? `${[24, 19, 26, 17][Math.floor(seg * 4) % 4]} FPS` : '0 FPS', AN - 40, 76, 44, seg < CUELGUE ? '#38ff38' : '#ff3030', '#000', 'right');
    letra('VERSIÓN DE PRUEBA', AN - 40, AL - 42, 40, '#ffffff', '#000', 'right');
    if (seg < CUELGUE && Math.floor(seg * 4) % 2 === 0) letra('¡PULSA ESPACIO PARA VOLAR!', AN / 2, AL - 120, 56, '#ffffff', '#0033cc', 'center');
    if (seg >= CUELGUE + .12 && seg < ESCAMAS) { const w = 620, h = 190, a = (AN - w) / 2, b = AL * .66; x.fillStyle = '#c3c3c3'; x.fillRect(a, b, w, h); x.fillStyle = '#fff'; x.fillRect(a, b, w, 4); x.fillRect(a, b, 4, h); x.fillStyle = '#555'; x.fillRect(a, b + h - 4, w, 4); x.fillRect(a + w - 4, b, 4, h); x.fillStyle = '#000a80'; x.fillRect(a + 6, b + 6, w - 12, 42); x.font = '700 28px "Liberation Sans",sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('dragon3d.exe', a + 18, b + 37); x.fillStyle = '#111'; x.font = '400 34px "Liberation Sans",sans-serif'; x.textAlign = 'center'; x.fillText('El juego no responde', AN / 2, b + 122); }
    t.needsUpdate = true; M.uniforms.k.value = Math.max(0, seg - CIELO - .02) * 1.25; re.setRenderTarget(null); re.render(e, ca); } };
}
